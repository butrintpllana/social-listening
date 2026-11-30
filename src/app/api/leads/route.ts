import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma";
import { VIEWS, type View } from "@/lib/leads";

// Each tab in the UI is one Prisma "where" filter.
const VIEW_FILTERS: Record<View, Prisma.LeadWhereInput> = {
  review: { relevant: true, status: "new", draft: { not: null } },
  approved: { status: "approved" },
  contacted: { status: "contacted" },
  rejected: { status: "rejected" },
  do_not_contact: { relevant: true, sensitivity: "high" },
  filtered: { relevant: false },
};

// ?view= is optional (defaults to "review") but must be one of the known views.
const ViewParam = z.enum(VIEWS).default("review");

export async function GET(request: Request) {
  const param = new URL(request.url).searchParams.get("view");
  // .get() returns null when missing; Zod's .default() only applies to undefined.
  const parsed = ViewParam.safeParse(param ?? undefined);

  if (!parsed.success) {
    return NextResponse.json(
      { error: `Unknown view. Use one of: ${VIEWS.join(", ")}` },
      { status: 400 }
    );
  }

  const view = parsed.data;

  const leads = await db.lead.findMany({
    where: VIEW_FILTERS[view],
    orderBy: { postedAt: "desc" },
    take: 100,
  });

  // How many relevant leads each author has, e.g. [{ platform, author, _count: 2 }].
  // One query for the whole page instead of one query per lead.
  const perAuthor = await db.lead.groupBy({
    by: ["platform", "author"],
    where: { relevant: true, author: { in: leads.map((l) => l.author) } },
    _count: true,
  });

  const leadsWithOthers = leads.map((lead) => {
    const group = perAuthor.find((g) => g.platform === lead.platform && g.author === lead.author);
    const total = group?._count ?? 0;
    // "Other" posts: don't count this lead itself if it is one of the relevant ones.
    return { ...lead, otherPostsFromAuthor: total - (lead.relevant ? 1 : 0) };
  });

  // Count every view at the same time, so the tabs can show numbers.
  const countList = await Promise.all(
    VIEWS.map((v) => db.lead.count({ where: VIEW_FILTERS[v] }))
  );
  // Turn [3, 1, 0, ...] into { review: 3, approved: 1, contacted: 0, ... }
  const counts = Object.fromEntries(VIEWS.map((v, i) => [v, countList[i]]));

  return NextResponse.json({ leads: leadsWithOthers, counts });
}
