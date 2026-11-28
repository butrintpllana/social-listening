import { z } from "zod";
import { ANALYZE_SYSTEM_PROMPT } from "./prompts";



const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL || "qwen2.5:7b";

const AnalysisSchema = z.object({
  relevant: z.boolean(),
  eventType: z.enum(["new_baby", "new_home", "loss", "new_business", "other", "none"]),
  sensitivity: z.enum(["low", "medium", "high"]),
  reason: z.string(),
  draft: z.string().nullable(),
});

export type Analysis = z.infer<typeof AnalysisSchema>;

export async function analyzePost(post: {
  author: string;
  body: string;
  postedAt: Date;
}): Promise<Analysis> {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      stream: false,        // wait for the full answer instead of word by word
      format: "json",       // forces the model to reply with valid JSON
      options: { temperature: 0.2 }, // lower = more consistent decisions
      messages: [
        { role: "system", content: ANALYZE_SYSTEM_PROMPT },
        {
          role: "user",
          // The post goes inside tags so the AI clearly sees where it starts and ends.
          content: `Posted on: ${post.postedAt.toISOString()}
Author: ${post.author}

<post>
${post.body}
</post>`,
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama request failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  const analysis = AnalysisSchema.parse(JSON.parse(data.message.content));

  // Safety rule enforced in CODE, not just in the prompt:
  // never keep a draft for irrelevant or highly sensitive posts.
  if (!analysis.relevant || analysis.sensitivity === "high") {
    analysis.draft = null;
  }

  return analysis;
}
