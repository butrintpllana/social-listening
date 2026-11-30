"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Heart, MessageCircle, Repeat2, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { EVENT_LABELS, SENSITIVITY_LABELS, type LeadItem, type LeadStatus } from "@/lib/leads";
import { daysSince, timeAgo } from "@/lib/time";

// Coloured left edge of the card. Anything else (null, unknown) gets grey.
const BORDER_COLORS: Record<string, string> = {
  low: "border-l-green-500",
  medium: "border-l-amber-500",
  high: "border-l-red-500",
};

const SENSITIVITY_BADGES: Record<string, string> = {
  low: "bg-green-50 text-green-700 border-green-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  high: "bg-red-50 text-red-700 border-red-200",
};

const BADGE = "rounded-full border px-2 py-0.5 text-xs";
const ICON_BUTTON =
  "flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800";

type Props = {
  lead: LeadItem;
  infoOnly: boolean; // true in "Do not contact" and "Filtered out": no draft, no buttons
  now: number; // when the list was loaded, used for "3 days ago" and "Old post"
  onChanged: () => void; // tells the page to reload the list and counts
};

export default function LeadCard({ lead, infoOnly, now, onChanged }: Props) {
  // A local copy of the draft, so the reviewer can edit it before approving.
  const [draft, setDraft] = useState(lead.draft ?? "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  // Runs one API call, with the same busy / error handling for every button.
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (status: LeadStatus) =>
    run(() => api(`/api/leads/${lead.id}`, "PATCH", { status }));

  const approve = () =>
    run(() => api(`/api/leads/${lead.id}`, "PATCH", { status: "approved", draft }));

  const regenerate = () => run(() => api(`/api/leads/${lead.id}/regenerate`, "POST"));

  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000); // hide "Copied" after 2 seconds
    } catch {
      setError("Couldn't copy. Select the text and copy it by hand.");
    }
  }

  const showDraft = !infoOnly && lead.draft !== null;
  const canEdit = lead.status === "new"; // after approval the text is fixed

  const postedDate = new Date(lead.postedAt);
  const fullDate = postedDate.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const isOld = daysSince(postedDate, now) > 30;
  const others = lead.otherPostsFromAuthor;
  // Old leads were saved before we stored engagement, so all three are null.
  const hasEngagement = lead.likeCount !== null || lead.replyCount !== null || lead.repostCount !== null;

  return (
    <article
      className={`flex flex-col gap-3 rounded-lg border border-l-4 border-zinc-200 bg-white p-5 shadow-sm ${
        BORDER_COLORS[lead.sensitivity ?? ""] ?? "border-l-zinc-300"
      }`}
    >
      {/* Header: avatar, author, platform + age, icon buttons */}
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-semibold text-zinc-600"
        >
          {lead.author.charAt(0).toUpperCase()}
        </div>

        {/* min-w-0 lets "truncate" work inside a flex row (long handles get "…") */}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-zinc-900">{lead.author}</p>
          <p className="text-xs text-zinc-500">
            <span className="capitalize">{lead.platform}</span> ·{" "}
            <time dateTime={lead.postedAt} title={fullDate}>
              {timeAgo(postedDate, now)}
            </time>
          </p>
        </div>

        <div className="flex gap-1.5">
          <a
            href={lead.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open post"
            aria-label="Open post"
            className={ICON_BUTTON}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          {showDraft && (
            <button
              type="button"
              onClick={copy}
              title={copied ? "Copied" : "Copy message"}
              aria-label="Copy message"
              className={ICON_BUTTON}
            >
              {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* The post itself. whitespace-pre-line keeps the author's line breaks. */}
      <p className="whitespace-pre-line rounded-md bg-zinc-50 px-4 py-3 leading-relaxed text-zinc-800">
        {lead.body}
      </p>

      {/* AI decision */}
      <div className="flex flex-wrap items-center gap-2">
        {lead.eventType && (
          <span className={`${BADGE} border-zinc-200 bg-zinc-50 text-zinc-700`}>
            {EVENT_LABELS[lead.eventType] ?? lead.eventType}
          </span>
        )}
        {lead.sensitivity && (
          <span className={`${BADGE} ${SENSITIVITY_BADGES[lead.sensitivity] ?? ""}`}>
            {SENSITIVITY_LABELS[lead.sensitivity] ?? lead.sensitivity} sensitivity
          </span>
        )}
        {isOld && <span className={`${BADGE} border-amber-200 bg-amber-50 text-amber-700`}>Old post</span>}
      </div>

      {lead.aiReason && <p className="text-xs text-zinc-500">AI: {lead.aiReason}</p>}

      {hasEngagement && (
        <div className="flex gap-4 text-xs text-zinc-500">
          <Stat icon={Heart} label="Likes" value={lead.likeCount} />
          <Stat icon={MessageCircle} label="Replies" value={lead.replyCount} />
          <Stat icon={Repeat2} label="Reposts" value={lead.repostCount} />
        </div>
      )}

      {/* Warnings for the reviewer. Not shown in the info-only tabs, where nobody gets a message. */}
      {!infoOnly && isOld && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This post is over a month old. A reply may feel out of place.
        </p>
      )}
      {!infoOnly && others > 0 && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This person has {others} other {others === 1 ? "post" : "posts"} in the list. Message them only once.
        </p>
      )}

      {/* Draft and actions. mt-auto pushes this block to the bottom of the card. */}
      {!infoOnly && (
        <div className="mt-auto space-y-3 border-t border-zinc-100 pt-4">
          {showDraft && (
            <div>
              <label htmlFor={`draft-${lead.id}`} className="text-xs font-medium text-zinc-600">
                Suggested message
              </label>
              <textarea
                id={`draft-${lead.id}`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                readOnly={!canEdit}
                rows={3}
                className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 leading-relaxed focus:border-blue-600 focus:outline-none read-only:bg-zinc-50"
              />
              {lead.status === "approved" && (
                <p className="mt-1 text-xs text-zinc-500">
                  Copy the message and send it yourself on Bluesky. This app never sends anything.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {lead.status === "new" && (
              <>
                <Button onClick={approve} disabled={busy || !draft.trim()} primary>
                  Approve
                </Button>
                <Button onClick={() => setStatus("rejected")} disabled={busy}>
                  Reject
                </Button>
                <Button onClick={regenerate} disabled={busy}>
                  {busy ? "Working…" : "Regenerate"}
                </Button>
              </>
            )}

            {lead.status === "approved" && (
              <>
                <Button onClick={copy} disabled={busy} primary>
                  {copied ? "Copied" : "Copy message"}
                </Button>
                <Button onClick={() => setStatus("contacted")} disabled={busy}>
                  Mark as contacted
                </Button>
                <Button onClick={() => setStatus("new")} disabled={busy}>
                  Back to review
                </Button>
              </>
            )}

            {(lead.status === "contacted" || lead.status === "rejected") && (
              <Button onClick={() => setStatus("new")} disabled={busy}>
                Back to review
              </Button>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-red-600">{error}</p>}
    </article>
  );
}

// One engagement number with its icon. "?? 0": if one count is missing, show 0.
function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number | null }) {
  return (
    <span className="flex items-center gap-1" title={label}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}:</span>
      {value ?? 0}
    </span>
  );
}

// One button style for the whole card. "primary" = blue, otherwise outlined.
function Button({
  children,
  onClick,
  disabled,
  primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md px-3 py-1.5 font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
        primary
          ? "bg-blue-600 text-white hover:bg-blue-700"
          : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
      }`}
    >
      {children}
    </button>
  );
}
