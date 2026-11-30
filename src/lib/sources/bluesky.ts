import type { FoundPost } from "./types";


const BASE_URL = "https://bsky.social/xrpc";

let accessToken: string | null = null;


async function login(): Promise<string> {
  const identifier = process.env.BLUESKY_HANDLE;
  const password = process.env.BLUESKY_APP_PASSWORD;

  if (!identifier || !password) {
    throw new Error("BLUESKY_HANDLE and BLUESKY_APP_PASSWORD must be set in .env");
  }

  const res = await fetch(`${BASE_URL}/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });

  if (!res.ok) {
    throw new Error(`Bluesky login failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return data.accessJwt;
}

async function getToken(forceNew = false): Promise<string> {
  if (!accessToken || forceNew) {
    accessToken = await login();
  }
  return accessToken;
}


type BlueskyPost = {
  uri: string; // looks like "at://did:plc:abc123/app.bsky.feed.post/3kxyz"
  author: { handle: string };
  record: { text?: string; createdAt?: string };
  indexedAt: string;
  likeCount?: number;
  replyCount?: number;
  repostCount?: number;
};

async function searchOneKeyword(query: string, limit: number): Promise<BlueskyPost[]> {
  const params = new URLSearchParams({
    q: query,         
    limit: String(limit),
    sort: "latest",    
    lang: "en",    
  });
  const url = `${BASE_URL}/app.bsky.feed.searchPosts?${params}`;

  let res = await fetch(url, {
    headers: { Authorization: `Bearer ${await getToken()}` },
  });


  if (res.status === 400 || res.status === 401) {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getToken(true)}` },
    });
  }

  if (!res.ok) {
    throw new Error(`Bluesky search failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return data.posts ?? [];
}




function toFoundPost(post: BlueskyPost): FoundPost {
  // The last part of the uri is the post ID used in the web link.
  const postId = post.uri.split("/").pop();

  return {
    platform: "bluesky",
    externalId: post.uri,
    author: post.author.handle,
    title: null,
    body: post.record.text ?? "",
    url: `https://bsky.app/profile/${post.author.handle}/post/${postId}`,
    community: null,
    postedAt: new Date(post.record.createdAt ?? post.indexedAt),
    // ?? null: store "unknown" instead of undefined if Bluesky leaves a number out.
    likeCount: post.likeCount ?? null,
    replyCount: post.replyCount ?? null,
    repostCount: post.repostCount ?? null,
  };
}


export async function searchBluesky(
  keywords: string[],
  limitPerKeyword = 25
): Promise<FoundPost[]> {
  const results = new Map<string, FoundPost>();

  for (const keyword of keywords) {
    const posts = await searchOneKeyword(keyword, limitPerKeyword);

    for (const post of posts) {
      const found = toFoundPost(post);
      if (found.body.trim()) {
        results.set(found.externalId, found);
      }
    }
  }

  return [...results.values()];
}