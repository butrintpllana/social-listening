import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { STATUSES } from "@/lib/leads";

// Both fields are optional: the UI can change the status, the draft, or both.
const UpdateLead = z.object({
  status: z.enum(STATUSES).optional(),
  draft: z.string().trim().min(1).optional(),
});

// RouteContext is a type Next.js generates from the folder name ([id]).
// In this Next.js version params is a Promise, so it must be awaited.
export async function PATCH(request: Request, ctx: RouteContext<"/api/leads/[id]">) {
  const { id } = await ctx.params;
  const leadId = Number(id);

  if (!Number.isInteger(leadId)) {
    return NextResponse.json({ error: "Invalid lead id" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateLead.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Send { status?: "new" | "approved" | "rejected" | "contacted", draft?: string }' },
      { status: 400 }
    );
  }

  const existing = await db.lead.findUnique({ where: { id: leadId } });
  if (!existing) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const lead = await db.lead.update({
    where: { id: leadId },
    data: parsed.data,
  });

  const { status } = parsed.data;
  if (status === "approved" || status === "contacted") {
    // Reject this person's other posts still waiting for review, so the same person is never contacted twice.
    await db.lead.updateMany({
      where: { platform: lead.platform, author: lead.author, status: "new", id: { not: lead.id } },
      data: { status: "rejected" },
    });
  }

  return NextResponse.json(lead);
}
