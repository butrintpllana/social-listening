import type { LeadItem } from "./leads";

export type TimeRange = "7d" | "1m" | "all";
export type SortOrder = "newest" | "oldest";

// The lead fields the sidebar checkboxes filter on.
export const FILTER_GROUPS = ["eventType", "sensitivity", "platform"] as const;
export type FilterGroup = (typeof FILTER_GROUPS)[number];

export type Filters = {
  range: TimeRange;
  keyword: string;
  sort: SortOrder;
  // We store the UNCHECKED values. Empty lists = everything checked.
  // This way a lead with a value that has no checkbox (e.g. eventType "none"
  // in the Filtered out tab) is never hidden by accident.
  hidden: Record<FilterGroup, string[]>;
};

export const DEFAULT_FILTERS: Filters = {
  range: "all",
  keyword: "",
  sort: "newest",
  hidden: { eventType: [], sensitivity: [], platform: [] },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<TimeRange, number> = { "7d": 7, "1m": 30, all: Infinity };

// All client-side filtering and sorting in one place.
// `now` is passed in (not read here) because Next.js prerenders the page on the server,
// and reading the clock during render would freeze that time into the HTML. It also makes testing easy.
export function filterLeads(leads: LeadItem[], filters: Filters, now: number): LeadItem[] {
  const keyword = filters.keyword.trim().toLowerCase();
  const maxAgeMs = RANGE_DAYS[filters.range] * DAY_MS; // Infinity for "all"
  const time = (lead: LeadItem) => new Date(lead.postedAt).getTime();

  return (
    leads
      // 1. Time range
      .filter((lead) => now - time(lead) <= maxAgeMs)
      // 2. Keyword in the post text, ignoring upper/lower case
      .filter((lead) => keyword === "" || lead.body.toLowerCase().includes(keyword))
      // 3. Checkboxes: hide the lead if its value is one of the unchecked ones
      .filter((lead) => FILTER_GROUPS.every((group) => !filters.hidden[group].includes(lead[group] ?? "")))
      // 4. Sort by post date. filter() already made a new array, so sort() doesn't change the original.
      .sort((a, b) => (filters.sort === "newest" ? time(b) - time(a) : time(a) - time(b)))
  );
}
