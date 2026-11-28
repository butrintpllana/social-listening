import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzePost } from "@/lib/ai/analyze";

// Analyzes leads the AI hasn't looked at yet (relevant is still null).
// 20 at a time, to keep each request short and predictable.
export async function POST() {
  const leads = await db.lead.findMany({
    where: { relevant: null },
    orderBy: { postedAt: "desc" },
    take: 20,
  });

  let analyzed = 0;
  let relevant = 0;
  let failed = 0;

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
      // One bad answer shouldn't stop the whole batch.
      console.error(`Analysis failed for lead ${lead.id}:`, error);
      failed++;
    }
  }

  return NextResponse.json({
    analyzed,
    relevant,
    failed,
    remaining: await db.lead.count({ where: { relevant: null } }),
  });
}
