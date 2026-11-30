"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { api } from "@/lib/api";

type SearchResult = { searchId: number; found: number; saved: number; skipped: number };
type AnalyzeResult = { analyzed: number; relevant: number; failed: number; remaining: number };

export default function SearchForm({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");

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

    try {
      // 1. Find posts and save the new ones.
      setProgress("Searching Bluesky…");
      const search = await api<SearchResult>("/api/search", "POST", { keywords });

      // 2. Let the AI analyze them, 20 per request, until nothing is left.
      setProgress("Analyzing posts…");
      let relevant = 0;
      let result: AnalyzeResult;
      do {
        result = await api<AnalyzeResult>("/api/analyze", "POST");
        relevant += result.relevant;
        setProgress(`Analyzing posts… ${result.remaining} left`);
        // analyzed === 0 means a whole batch failed: stop instead of looping forever.
      } while (result.remaining > 0 && result.analyzed > 0);

      setSummary(`Found ${search.found} posts · ${search.saved} new · ${relevant} relevant`);
      onDone(); // tell the page to reload the list and counts
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      // Runs after success and after an error.
      setBusy(false);
      setProgress("");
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
      {summary && <p className="mt-3 text-green-700">{summary}</p>}
      {error && <p className="mt-3 text-red-600">{error}</p>}
    </form>
  );
}
