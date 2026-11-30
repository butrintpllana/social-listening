import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzePost, RateLimitError } from "@/lib/ai/analyze";

// Asks the AI for a fresh draft for one lead. Only draft and aiReason are saved;
// relevant / eventType / sensitivity keep their first decision.
export async function POST(_request: Request, ctx: RouteContext<"/api/leads/[id]/regenerate">) {
  const { id } = await ctx.params;
  const leadId = Number(id);

  if (!Number.isInteger(leadId)) {
    return NextResponse.json({ error: "Invalid lead id" }, { status: 400 });
  }

  const existing = await db.lead.findUnique({ where: { id: leadId } });
  if (!existing) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  let result;
  try {
    result = await analyzePost(existing);
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json(
        { error: `AI rate limit reached. Try again in ${error.retryAfterSeconds} s.` },
        { status: 429 }
      );
    }
    console.error(`Regenerate failed for lead ${leadId}:`, error);
    return NextResponse.json({ error: "The AI is not responding. Try again in a moment." }, { status: 502 });
  }

  // If the AI now returns no draft (it changed its mind), keep the old draft
  // instead of silently removing it from the review list.
  if (!result.draft) {
    return NextResponse.json(
      { error: "The AI didn't write a new draft this time. The old one is kept." },
      { status: 422 }
    );
  }

  const lead = await db.lead.update({
    where: { id: leadId },
    data: { draft: result.draft, aiReason: result.reason },
  });

  return NextResponse.json(lead);
}
