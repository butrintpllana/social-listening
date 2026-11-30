"use client";

import { VIEWS, type View } from "@/lib/leads";

const LABELS: Record<View, string> = {
  review: "To review",
  approved: "Approved",
  contacted: "Contacted",
  rejected: "Rejected",
  do_not_contact: "Do not contact",
  filtered: "Filtered out",
};

type Props = {
  view: View;
  counts: Record<View, number> | null; // null until the first load finishes
  onChange: (view: View) => void;
};

export default function LeadTabs({ view, counts, onChange }: Props) {
  return (
    // overflow-x-auto: on a narrow screen the tabs scroll sideways instead of breaking the layout.
    <nav className="flex gap-1 overflow-x-auto border-b border-zinc-200">
      {VIEWS.map((v) => {
        const active = v === view;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-current={active ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 ${
              active
                ? "border-blue-600 font-medium text-blue-600"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {LABELS[v]}
            <span
              className={`ml-1.5 rounded-full px-2 py-0.5 text-xs ${
                active ? "bg-blue-50 text-blue-700" : "bg-zinc-200/60 text-zinc-600"
              }`}
            >
              {counts ? counts[v] : "–"}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
