import { NextResponse } from "next/server";
import { searchBluesky } from "@/lib/sources/bluesky";


export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "new baby";
  const keywords = q.split(",").map((k) => k.trim()).filter(Boolean);

  const posts = await searchBluesky(keywords, 10);
  return NextResponse.json({ count: posts.length, posts });
}