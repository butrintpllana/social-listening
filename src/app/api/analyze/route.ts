import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzePost, RateLimitError } from "@/lib/ai/analyze";

// Analyzes leads the AI hasn't looked at yet (relevant is still null).
// 10 at a time, to keep each request short and stay under the AI provider's rate limit.
export async function POST() {
  const leads = await db.lead.findMany({
    where: { relevant: null },
    orderBy: { postedAt: "desc" },
    take: 10,
  });

  let analyzed = 0;
  let relevant = 0;
  let failed = 0;
  let rateLimited = false;
  let retryAfterSeconds = 0;

  for (const lead of leads) {
    try {
      const result = await analyzePost(lead);

      await db.lead.update({
        where: { id: lead.id },
        data: {
          relevant: result.relevant,
          eventType: result.eventType,
          sensitivity: result.sensitivity,
          aiReason: result.reason,
          draft: result.draft,
        },
      });

      analyzed++;
      if (result.relevant) relevant++;
    } catch (error) {
      // Rate limit: every next request would fail too, so stop the batch now.
      // The remaining leads keep relevant = null and are picked up next time.
      if (error instanceof RateLimitError) {
        rateLimited = true;
        retryAfterSeconds = error.retryAfterSeconds;
        break;
      }
      // Any other error: one bad answer shouldn't stop the whole batch.
      console.error(`Analysis failed for lead ${lead.id}:`, error);
      failed++;
    }
  }

  // A rate limit is a normal, expected situation on a free AI plan, so we answer 200
  // and tell the client how long to wait. Leads analyzed before the limit are already saved.
  return NextResponse.json({
    analyzed,
    relevant,
    failed,
    remaining: await db.lead.count({ where: { relevant: null } }),
    rateLimited,
    retryAfterSeconds,
  });
}
