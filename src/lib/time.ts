const DAY_MS = 24 * 60 * 60 * 1000;

// Biggest unit first, so 70 days becomes "2 months ago", not "10 weeks ago".
const UNITS: [name: string, seconds: number][] = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

// "3 days ago", "1 month ago", "just now". Months are counted as 30 days, which is close enough here.
// `now` is a timestamp in milliseconds, passed in by the caller (see filterLeads.ts for why).
export function timeAgo(date: Date, now: number): string {
  const seconds = (now - date.getTime()) / 1000;

  for (const [name, size] of UNITS) {
    const count = Math.floor(seconds / size);
    if (count >= 1) return `${count} ${name}${count === 1 ? "" : "s"} ago`;
  }
  return "just now";
}

// How many days ago a date was (can be a decimal, e.g. 30.5).
export function daysSince(date: Date, now: number): number {
  return (now - date.getTime()) / DAY_MS;
}
