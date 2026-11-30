"use client";

import { Search } from "lucide-react";
import type { SortOrder } from "@/lib/filterLeads";

type Props = {
  keyword: string;
  onKeywordChange: (keyword: string) => void;
  shown: number; // leads left after filtering
  total: number; // leads loaded for this tab
  sort: SortOrder;
  onSortChange: (sort: SortOrder) => void;
};

export default function LeadToolbar({ keyword, onKeywordChange, shown, total, sort, onSortChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 shadow-sm">
      <div className="relative min-w-48 flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          placeholder="Filter by keyword…"
          aria-label="Filter by keyword"
          className="w-full rounded-md border border-zinc-300 py-1.5 pl-8 pr-3 focus:border-blue-600 focus:outline-none"
        />
      </div>

      <span className="text-zinc-500">
        Showing {shown} of {total}
      </span>

      <label className="flex items-center gap-2 text-zinc-500">
        Sort
        <select
          value={sort}
          // e.target.value is a plain string; we know it's one of our two options.
          onChange={(e) => onSortChange(e.target.value as SortOrder)}
          className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-zinc-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </select>
      </label>
    </div>
  );
}
