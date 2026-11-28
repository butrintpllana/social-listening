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

// Small models don't always follow the prompt, so we strip hashtags, @usernames and the author's handle in code.
function cleanDraft(draft: string, author: string): string {
  // The full handle ("sam.bsky.social") and its first part ("sam"), as whole words, ignoring case.
  const names = [author, author.split(".")[0]]
    .filter(Boolean)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); // escape regex characters like "."

  let text = draft
    .replace(/#\w+/g, "") // #hashtags
    .replace(/@[\w-]+(\.[\w-]+)*/g, ""); // @usernames, including dots inside like @sam.bsky.social

  for (const name of names) {
    text = text.replace(new RegExp(`\\b${name}\\b`, "gi"), "");
  }

  return text
    .replace(/\s+([,.!?;:])/g, "$1") // "chaos ," -> "chaos,"
    .replace(/[,;:]([.!?])/g, "$1") // "chaos,." -> "chaos." (left over after a removed name)
    .replace(/\s{2,}/g, " ") // double spaces -> one space
    .trim();
}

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

  // If cleaning leaves nothing (the draft was only hashtags), store null instead of "".
  if (analysis.draft !== null) {
    analysis.draft = cleanDraft(analysis.draft, post.author) || null;
  }

  return analysis;
}
