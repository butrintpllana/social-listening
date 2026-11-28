import { NextResponse } from "next/server";
import { db } from "@/lib/db";


export async function GET() {
  const leads = await db.lead.findMany({
    orderBy: { postedAt: "desc" },
    take: 100,
  });

  return NextResponse.json(leads);
}