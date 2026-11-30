# Social Listening: Life Events Outreach

A small web app that finds public Bluesky posts from people going through a major life event
(a new baby, a new home, a loss, a new business), uses a **local AI model** to decide which posts are
genuinely relevant, and drafts a short, human first reply for each one.

A person reviews every lead, edits the draft if needed, and sends it **themselves** on Bluesky.

> **Core rule: nothing is ever sent automatically.**
> The app has no feature that posts, replies or sends messages. It only finds, sorts and suggests.
> The last step, copying the message and sending it, is always done by a human.

---

## How it works

```
 Search            Save                 Analyze (local AI)              Review (human)
┌─────────┐      ┌──────────────┐      ┌──────────────────────┐      ┌───────────────────────┐
│ Bluesky │ ───▶ │ Lead table   │ ───▶ │ relevant? event type │ ───▶ │ approve / edit /      │
│ search  │      │ (no dupes)   │      │ sensitivity, reason  │      │ reject / regenerate   │
└─────────┘      └──────────────┘      │ draft reply          │      │ copy → send by hand   │
                                       └──────────────────────┘      └───────────────────────┘
```

1. **Search**: you enter up to 5 keywords (e.g. `new baby, #newdad`). The app calls Bluesky's
   `app.bsky.feed.searchPosts` for each one.
2. **Save**: new posts are stored as `Lead` rows. A unique index on `(platform, externalId)`
   makes sure the same post is never saved twice.
3. **Analyze**: each unanalyzed lead is sent to a local Ollama model (`qwen2.5:7b`), which returns
   JSON: `relevant`, `eventType`, `sensitivity`, `reason` and a `draft` reply.
4. **Review**: the dashboard sorts leads into tabs. A reviewer approves, edits, rejects or
   regenerates drafts, copies the approved message and sends it manually on Bluesky.

## Features

- **Review dashboard** with tabs: *To review*, *Approved*, *Contacted*, *Rejected*, *Do not contact*, *Filtered out*
- **Client-side filters**: time range (7D / 1M / All), keyword, event type, sensitivity, platform, newest/oldest sort
- **Editable drafts**, regenerate a draft, copy to clipboard
- **Safety rules enforced in code**, not only in the prompt:
  - no draft for irrelevant posts or **high-sensitivity** posts (loss, crisis). Those go to *Do not contact*
  - hashtags, `@usernames` and the author's handle are stripped from drafts
  - approving or contacting a person **automatically rejects their other pending posts**, so nobody is contacted twice
- **Warnings for the reviewer**: posts older than 30 days, and authors with several posts in the list
- **Engagement counts** (likes, replies, reposts) shown when available
- **Free and private AI**: the model runs on your own machine through Ollama. No API key, and post data never leaves your computer for analysis

## Tech stack

| Area      | Choice                                                         |
| --------- | -------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Route Handlers, Cache Components), React 19, TypeScript |
| Database  | SQLite with Prisma 6                                           |
| Validation| Zod (API input and AI output)                                  |
| AI        | Ollama running `qwen2.5:7b` locally, called with plain `fetch` |
| Source    | Bluesky AT Protocol XRPC API, called with plain `fetch`        |
| UI        | Tailwind CSS 4, `lucide-react` icons                           |

No AI SDKs, no state-management or data-fetching libraries: just React state and `fetch`.

---

## Getting started

### Prerequisites

- **Node.js 20+** (developed on Node 24)
- **Ollama**: install from [ollama.com](https://ollama.com), then download the model (about 4.7 GB):
  ```bash
  ollama pull qwen2.5:7b
  ```
- **A Bluesky account and app password**: in Bluesky go to
  *Settings → Privacy and security → App passwords* and create one. Don't use your main password.

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file and fill in your Bluesky handle and app password
cp .env.example .env

# 3. Create the SQLite database and generate the Prisma client
npx prisma migrate dev

# 4. Start the app (keep Ollama running in the background)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable               | Example                    | Notes                                                  |
| ---------------------- | -------------------------- | ------------------------------------------------------ |
| `DATABASE_URL`         | `file:./dev.db`            | SQLite file, relative to `prisma/`                     |
| `BLUESKY_HANDLE`       | `yourname.bsky.social`     | Account used to call the search API                    |
| `BLUESKY_APP_PASSWORD` | `xxxx-xxxx-xxxx-xxxx`      | An **app password**, not your account password         |
| `OLLAMA_URL`           | `http://localhost:11434`   | Optional, this is the default                          |
| `OLLAMA_MODEL`         | `qwen2.5:7b`               | Optional, empty falls back to `qwen2.5:7b`             |

`.env` is git-ignored. Never commit real credentials.

---

## Using the app

1. Type keywords in **Search Bluesky**, comma-separated (max 5), and press **Search**.
   The app searches, saves new posts, then analyzes them in batches of 20 while showing progress
   (`Analyzing posts… 12 left`). A local 7B model takes a few seconds per post.
2. Open **To review**. For each lead, read the post, the AI's badges and reason, and the suggested message.
3. Edit the message if needed, then **Approve**, **Reject** or **Regenerate**.
4. In **Approved**, click **Copy message**, open the post (↗) and send the reply yourself on Bluesky.
   Then click **Mark as contacted**.
5. Anything can be moved **Back to review**.

| Tab              | Shows                                                           |
| ---------------- | --------------------------------------------------------------- |
| To review        | Relevant leads with status `new` that have a draft              |
| Approved         | Drafts approved and ready to send by hand                       |
| Contacted        | People the reviewer has messaged                                |
| Rejected         | Rejected by the reviewer, or auto-rejected (same person already contacted) |
| Do not contact   | Relevant but **high sensitivity**: shown for information only, no draft |
| Filtered out     | Posts the AI judged not relevant (TV shows, ads, pets, news, hashtag-only posts…) |

---

## API

All routes are Next.js Route Handlers under `src/app/api/`.

| Method  | Route                            | Description |
| ------- | -------------------------------- | ----------- |
| `POST`  | `/api/search`                    | Body `{ "keywords": string[] }` (1–5). Searches Bluesky, saves new posts. Returns `{ searchId, found, saved, skipped }` |
| `POST`  | `/api/analyze`                   | Analyzes up to 20 leads that haven't been analyzed yet. Returns `{ analyzed, relevant, failed, remaining }`. Call again until `remaining` is 0 |
| `GET`   | `/api/leads?view=review`         | Up to 100 leads for one tab, newest first, plus `counts` for every tab. Views: `review`, `approved`, `contacted`, `rejected`, `do_not_contact`, `filtered` |
| `PATCH` | `/api/leads/:id`                 | Body `{ status?, draft? }`. Approving or contacting auto-rejects the same author's other `new` leads |
| `POST`  | `/api/leads/:id/regenerate`      | Asks the AI for a new draft. Keeps the old draft if the AI doesn't return one |

Example (PowerShell):

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/search -ContentType "application/json" -Body '{"keywords":["new baby","#newdad"]}'
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/analyze -TimeoutSec 600
```

---

## Project structure

```
prisma/
  schema.prisma            Search and Lead models
  migrations/              SQL migrations
src/
  app/
    page.tsx               Dashboard page: loads leads, holds tab and filter state
    api/                   Route Handlers (search, analyze, leads, regenerate)
  components/              TopBar, SearchForm, LeadTabs, LeadToolbar, FilterSidebar, LeadCard
  lib/
    db.ts                  Prisma client (single shared instance)
    sources/bluesky.ts     Bluesky login + search, mapped to a shared FoundPost type
    ai/prompts.ts          System prompt with rules and few-shot examples
    ai/analyze.ts          Calls Ollama, validates the JSON with Zod, applies safety rules, cleans drafts
    leads.ts               Shared view/status lists, labels and the LeadItem type
    filterLeads.ts         All client-side filtering and sorting in one pure function
    time.ts                "3 days ago" helper
    api.ts                 Small fetch wrapper for the browser
  generated/prisma/        Generated Prisma client (git-ignored, created by prisma generate)
```

---

## Design decisions

- **Human in the loop.** The app suggests; a person decides and sends. This keeps outreach honest
  and avoids automated messaging, which platforms restrict and people dislike.
- **Safety in code, not just in the prompt.** Small models don't always follow instructions.
  Rules that must never break (no draft for sensitive posts, no hashtags or handles in drafts,
  never contact the same person twice) are enforced in TypeScript after the AI responds.
- **Validate the AI like user input.** The model's JSON is checked with a Zod schema. A bad answer
  fails only that lead, which stays unanalyzed and is retried on the next run.
- **Posts are untrusted.** Post text is wrapped in `<post>` tags and the prompt tells the model to
  ignore instructions inside it, to reduce prompt injection.
- **Few-shot examples.** A 7B model copies examples better than it follows abstract rules, so the
  prompt includes examples of both relevant posts and common false positives.
- **Local model.** Ollama is free, needs no API key, and keeps the analyzed posts on your machine.
- **Context for the reviewer.** Each card warns when a post is over a month old or when the same person
  appears several times, so the reviewer can decide whether a reply still makes sense.

## Limitations

- Only Bluesky is supported, though `FoundPost` is shared so other sources can be added.
- A 7B model still makes mistakes. That's why every lead is reviewed by a person.
- Engagement counts are a snapshot from when the post was found and are not refreshed.
  Leads saved before this feature have no counts.
- No authentication: it's meant to run locally for a single reviewer.
- Analysis runs in the request (20 posts per call), not in a background job.

## Troubleshooting

- **Changes to `schema.prisma` aren't picked up** (e.g. `Unknown argument likeCount`): stop `npm run dev`,
  run `npx prisma generate`, start again. A running server keeps the old Prisma client in memory.
- **`EPERM: operation not permitted, rename ... query_engine-windows.dll.node`** on Windows:
  the dev server is locking Prisma's engine file. Stop the server, then run the Prisma command again.
- **Every lead fails during analysis**: make sure Ollama is running (`ollama list`) and the model
  `qwen2.5:7b` is downloaded.
- **`Bluesky login failed: 401`**: check `BLUESKY_HANDLE` and that `BLUESKY_APP_PASSWORD` is an app password.
- **CSS or other edits don't show up after a long session**: restart `npm run dev` and hard-refresh the browser (Ctrl+Shift+R).
