import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { searchBluesky } from "@/lib/sources/bluesky";

// What a valid request looks like: 1 to 5 non-empty keywords.
// The limit of 5 keeps us well inside Bluesky's rate limits.
const SearchRequest = z.object({
  keywords: z.array(z.string().trim().min(1)).min(1).max(5),
});

export async function POST(request: Request) {
  // 1. Check the input
  const body = await request.json().catch(() => null);
  const parsed = SearchRequest.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Send 1 to 5 keywords, e.g. { "keywords": ["new baby"] }' },
      { status: 400 }
    );
  }

  const { keywords } = parsed.data;

  try {
    // 2. Remember this search
    const search = await db.search.create({
      data: { keywords: keywords.join(", ") },
    });

    // 3. Ask Bluesky
    const posts = await searchBluesky(keywords);

    // 4. Save only posts we don't already have
    let saved = 0;
    let skipped = 0;

    for (const post of posts) {
      const existing = await db.lead.findUnique({
        where: {
          platform_externalId: {
            platform: post.platform,
            externalId: post.externalId,
          },
        },
      });

      if (existing) {
        skipped++;
        continue;
      }

      // FoundPost has the same field names as the Lead table,
      // so we can pass it straight in and just add the searchId.
      await db.lead.create({
        data: { ...post, searchId: search.id },
      });
      saved++;
    }

    return NextResponse.json({
      searchId: search.id,
      found: posts.length,
      saved,
      skipped,
    });
  } catch (error) {
    console.error("Search failed:", error);
    return NextResponse.json(
      { error: "Search failed. Check the server logs." },
      { status: 500 }
    );
  }
}