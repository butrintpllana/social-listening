import { z } from "zod";
import { ANALYZE_SYSTEM_PROMPT } from "./prompts";

// One OpenAI-compatible client. The same code works with Ollama locally (the defaults below)
// and with Groq in production (set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL in Vercel).
const LLM_BASE_URL = process.env.LLM_BASE_URL || "http://localhost:11434/v1";
const LLM_API_KEY = process.env.LLM_API_KEY || "ollama"; // Ollama ignores the key, but the header must exist
const LLM_MODEL = process.env.LLM_MODEL || "qwen2.5:7b";

// gpt-oss models are reasoning models: "low" effort uses far fewer tokens, so we hit the rate limit less often.
const EXTRA_OPTIONS = LLM_MODEL.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};

// A separate error type, so the analyze route can recognise a rate limit and stop the batch.
// It carries how long the provider asked us to wait.
export class RateLimitError extends Error {
  retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("AI rate limit reached, try again in a minute");
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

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
  const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: LLM_MODEL,
      temperature: 0.2, // lower = more consistent decisions
      response_format: { type: "json_object" }, // forces the model to reply with valid JSON
      ...EXTRA_OPTIONS, // { reasoning_effort: "low" } for gpt-oss, nothing for other models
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

  // 429 = Too Many Requests: the free Groq tier limits requests per minute.
  if (res.status === 429) {
    // "retry-after" says how many seconds to wait. If it's missing or not a number, wait 20 s.
    const retryAfter = Number(res.headers.get("retry-after"));
    throw new RateLimitError(retryAfter > 0 ? Math.ceil(retryAfter) : 20);
  }

  if (!res.ok) {
    throw new Error(`AI request failed: ${res.status} ${await res.text()}`);
  }

  // OpenAI-style response: the model's text is in choices[0].message.content
  const data = await res.json();
  const analysis = AnalysisSchema.parse(JSON.parse(data.choices[0].message.content));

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
