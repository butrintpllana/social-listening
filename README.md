# Social Listening Outreach Agent

A web app that finds public Bluesky posts about life events (a new baby, a new home, a loss, a new business). An AI model filters out noise, rates how sensitive each post is, and drafts a short, human first message. A person reviews every lead, edits the draft if needed and sends it themselves. **Nothing is ever sent automatically.**

- **Live demo:** https://social-listening-jade.vercel.app (password-protected: any username, password is in my submission email)
- **Demo video:** https://www.youtube.com/watch?v=D67_ZvXD-2I

## How it works

```
Search Bluesky → Save new posts → AI analysis → Human review → Copy and send manually
 (keywords)       (no duplicates)  (relevant? event type,  (approve / edit /
                                    sensitivity, draft)     reject / regenerate)
```

Each lead is in one of these review states:

| State          | Meaning                                                                  |
| -------------- | ------------------------------------------------------------------------ |
| To review      | Relevant posts with a draft, waiting for a person                        |
| Approved       | Draft approved, ready to copy and send by hand                           |
| Contacted      | The reviewer has sent the message                                        |
| Rejected       | Rejected by the reviewer, or auto-rejected because that person was already contacted |
| Do not contact | Relevant but high sensitivity (e.g. loss). Shown for information, no draft |
| Filtered out   | The AI judged the post not relevant (ads, TV shows, pets, news…)          |

## Key decisions

- **Bluesky official API instead of Reddit.** Reddit now requires manual approval for API access.
- **OpenAI-compatible AI client.** The same code runs a local Ollama model or Groq, chosen by environment variables.
- **No draft for high-sensitivity posts, enforced in code**, not only in the prompt.
- **Every AI answer is validated with Zod**, and `cleanDraft` removes hashtags and @usernames from drafts.
- **Automatic waiting on AI rate limits.** On a 429 the app waits as long as the provider asks, then continues and shows a failed count.
- **Reviewer warnings** for posts older than 30 days and for the same person appearing several times. Approving one person auto-rejects their other pending posts.
- **Basic Auth password gate** on the whole app (pages and API).

## Tech stack

Next.js 16 (App Router, TypeScript) · Tailwind CSS · Prisma 6 · Postgres on Neon · Groq (`openai/gpt-oss-120b`) · Vercel

## Run locally

**Prerequisites:** Node.js 20+, a [Neon](https://neon.tech) Postgres database, a Bluesky app password (Settings → Privacy and security → App passwords), and a Groq API key, or [Ollama](https://ollama.com) for local AI (`ollama pull qwen2.5:7b`).

```bash
git clone <repo-url>
cd social-listening
npm install
cp .env.example .env      # then fill it in
npx prisma migrate dev
npm run dev               # http://localhost:3000
```

| Variable               | What it's for                                                                 |
| ---------------------- | ----------------------------------------------------------------------------- |
| `DATABASE_URL`         | Neon Postgres pooled connection, used by the app                              |
| `DIRECT_URL`           | Neon Postgres direct connection, used by Prisma migrations                    |
| `BLUESKY_HANDLE`       | Bluesky account used to call the search API (e.g. `yourname.bsky.social`)     |
| `BLUESKY_APP_PASSWORD` | A Bluesky **app password**, not your account password                         |
| `LLM_BASE_URL`         | OpenAI-compatible endpoint, e.g. `https://api.groq.com/openai/v1`. Empty = local Ollama |
| `LLM_API_KEY`          | API key for that endpoint (e.g. Groq). Not needed for Ollama                  |
| `LLM_MODEL`            | Model name, e.g. `openai/gpt-oss-120b`. Empty = `qwen2.5:7b`                  |
| `APP_PASSWORD`         | Password for the Basic Auth gate (any username). Empty = no password, for local use |

## Project structure

```
prisma/                 Database schema (Search, Lead) and migrations
src/
  proxy.ts              Basic Auth password gate for every request
  app/api/              Route handlers: search, analyze, leads, leads/[id], leads/[id]/regenerate
  components/           Dashboard UI: search form, tabs, filters, lead cards
  lib/sources/          Bluesky login and search, mapped to a shared post type
  lib/ai/               Prompt, AI client, Zod validation, safety rules, cleanDraft, rate-limit handling
```

## What I'd build next

- More platforms, starting with Mastodon (the shared post type is ready for it).
- Scheduled searches, so new leads arrive without pressing Search.
- Team accounts with an audit trail of who approved and contacted whom.
