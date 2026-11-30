"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { api } from "@/lib/api";

type SearchResult = { searchId: number; found: number; saved: number; skipped: number };
type AnalyzeResult = {
  analyzed: number;
  relevant: number;
  failed: number;
  remaining: number;
  rateLimited: boolean;
  retryAfterSeconds: number;
};

// How many rate-limit pauses in a row we accept before giving up.
const MAX_RATE_LIMIT_WAITS = 10;

export default function SearchForm({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [summary, setSummary] = useState("");
  const [failedTotal, setFailedTotal] = useState(0);
  const [error, setError] = useState("");

  // Shows a countdown, one second at a time, and resolves when it reaches zero.
  async function waitWithCountdown(seconds: number) {
    for (let s = seconds; s > 0; s--) {
      setProgress(`AI rate limit reached. Continuing automatically in ${s} s…`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop the browser from reloading the page

    // "new baby, #newdad" -> ["new baby", "#newdad"]
    const keywords = text
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);

    if (keywords.length === 0) {
      setError("Enter at least one keyword.");
      return;
    }

    setBusy(true);
    setError("");
    setSummary("");
    setFailedTotal(0);

    try {
      // 1. Find posts and save the new ones.
      setProgress("Searching Bluesky…");
      const search = await api<SearchResult>("/api/search", "POST", { keywords });

      // 2. Let the AI analyze them, one batch per request, until nothing is left.
      setProgress("Analyzing posts…");
      let relevant = 0;
      let failed = 0;
      let waitsInARow = 0;

      while (true) {
        const result = await api<AnalyzeResult>("/api/analyze", "POST");
        relevant += result.relevant;
        failed += result.failed;

        // Free AI plans limit requests per minute: wait as long as the server says, then go on.
        if (result.rateLimited) {
          if (waitsInARow === MAX_RATE_LIMIT_WAITS) {
            throw new Error(
              `The AI is still rate-limited after ${MAX_RATE_LIMIT_WAITS} pauses. ` +
                `${result.remaining} posts are not analyzed yet. Wait a few minutes and run the search again.`
            );
          }
          waitsInARow++;
          await waitWithCountdown(result.retryAfterSeconds + 1); // +1 s safety margin
          continue; // ask for the next batch
        }

        waitsInARow = 0; // a normal answer resets the counter
        setProgress(`Analyzing posts… ${result.remaining} left`);

        // Done, or a whole batch failed (analyzed === 0): stop instead of looping forever.
        if (result.remaining === 0 || result.analyzed === 0) break;
      }

      setSummary(`Found ${search.found} posts · ${search.saved} new · ${relevant} relevant`);
      setFailedTotal(failed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      // Runs after success and after an error.
      setBusy(false);
      setProgress("");
      // Reload even after an error: leads analyzed before it are already saved.
      onDone();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-zinc-200 bg-white px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="keywords" className="font-medium text-zinc-700">
          Search Bluesky
        </label>

        {/* The icon sits inside the input: the wrapper is "relative", the icon "absolute". */}
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="keywords"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="new baby, #newdad (comma-separated, max 5)"
            className="w-full rounded-md border border-zinc-300 py-2 pl-9 pr-3 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Working…" : "Search"}
        </button>
      </div>

      {progress && <p className="mt-3 text-zinc-600">{progress}</p>}
      {summary && (
        <p className="mt-3 text-green-700">
          {summary}
          {/* Failures are never hidden: shown in amber next to the summary. */}
          {failedTotal > 0 && <span className="text-amber-700"> · {failedTotal} failed</span>}
        </p>
      )}
      {error && <p className="mt-3 text-red-600">{error}</p>}
    </form>
  );
}
