"use client";

import type { FilterGroup, Filters } from "@/lib/filterLeads";
import { EVENT_LABELS, SENSITIVITY_LABELS } from "@/lib/leads";

// The checkboxes, as data. Each value matches what is stored in the database.
const GROUPS: { group: FilterGroup; title: string; options: { value: string; label: string }[] }[] = [
  {
    group: "eventType",
    title: "Event type",
    options: ["new_baby", "new_home", "loss", "new_business"].map((v) => ({ value: v, label: EVENT_LABELS[v] })),
  },
  {
    group: "sensitivity",
    title: "Sensitivity",
    options: ["low", "medium", "high"].map((v) => ({ value: v, label: SENSITIVITY_LABELS[v] })),
  },
  {
    group: "platform",
    title: "Platform",
    options: [{ value: "bluesky", label: "Bluesky" }],
  },
];

type Props = {
  hidden: Filters["hidden"];
  onToggle: (group: FilterGroup, value: string) => void;
  onReset: () => void;
};

export default function FilterSidebar({ hidden, onToggle, onReset }: Props) {
  return (
    <aside className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-zinc-900">Filters</h2>
        <button type="button" onClick={onReset} className="text-xs text-blue-600 hover:underline">
          Reset filters
        </button>
      </div>

      {GROUPS.map(({ group, title, options }) => (
        <fieldset key={group} className="mt-5">
          <legend className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{title}</legend>
          <div className="mt-2 space-y-1.5">
            {options.map((option) => (
              <label key={option.value} className="flex cursor-pointer items-center gap-2 text-zinc-700">
                <input
                  type="checkbox"
                  // Checked = not in the hidden list.
                  checked={!hidden[group].includes(option.value)}
                  onChange={() => onToggle(group, option.value)}
                  className="h-4 w-4 accent-blue-600"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </aside>
  );
}
