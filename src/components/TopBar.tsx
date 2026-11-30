"use client";

import type { TimeRange } from "@/lib/filterLeads";

const RANGES: { value: TimeRange; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "1m", label: "1M" },
  { value: "all", label: "All" },
];

type Props = {
  range: TimeRange;
  onRangeChange: (range: TimeRange) => void;
};

export default function TopBar({ range, onRangeChange }: Props) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Project</p>
          <h1 className="text-lg font-semibold text-zinc-900">Life events outreach</h1>
        </div>

        {/* A segmented control: three buttons that look like one. */}
        <div role="group" aria-label="Time range" className="flex rounded-md border border-zinc-200 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => onRangeChange(r.value)}
              aria-pressed={range === r.value}
              className={`rounded px-3 py-1 text-xs font-medium ${
                range === r.value ? "bg-blue-600 text-white" : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
