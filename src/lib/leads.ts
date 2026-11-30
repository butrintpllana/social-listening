// Shared by the API (for validation) and the UI (for tabs and types),
// so the list of views and statuses is written down only once.

export const VIEWS = [
  "review",
  "approved",
  "contacted",
  "rejected",
  "do_not_contact",
  "filtered",
] as const;

// "as const" lets TypeScript turn the array into a union type:
// "review" | "approved" | ... | "filtered"
export type View = (typeof VIEWS)[number];

// Human-readable names, used by the card badges and the filter sidebar.
export const EVENT_LABELS: Record<string, string> = {
  new_baby: "New baby",
  new_home: "New home",
  loss: "Loss",
  new_business: "New business",
  other: "Other",
  none: "None",
};

export const SENSITIVITY_LABELS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const STATUSES =["new", "approved", "rejected", "contacted"] as const;
export type LeadStatus = (typeof STATUSES)[number];

// A lead as the browser receives it. JSON has no Date type,
// so dates arrive as ISO strings like "2026-11-28T10:15:00.000Z".
export type LeadItem = {
  id: number;
  platform: string;
  externalId: string;
  author: string;
  title: string | null;
  body: string;
  url: string;
  community: string | null;
  postedAt: string;
  likeCount: number | null;
  replyCount: number | null;
  repostCount: number | null;
  relevant: boolean | null;
  eventType: string | null;
  sensitivity: string | null;
  aiReason: string | null;
  draft: string | null;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
  otherPostsFromAuthor: number; // added by GET /api/leads, not a database column
};
