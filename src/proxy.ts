import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

// Password protection for the whole app (pages and API routes) with HTTP Basic Auth.
// Why: the live app uses a free AI quota and real data (public posts and draft messages),
// so it shouldn't be open to everyone on the internet.
// In Next.js 16 this file is called proxy.ts (it used to be middleware.ts).
export function proxy(request: NextRequest) {
  const expected = process.env.APP_PASSWORD;

  // No password configured (e.g. local development): let every request through.
  if (!expected) return NextResponse.next();

  // The browser sends "Authorization: Basic <base64 of username:password>".
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = Buffer.from(header.slice("Basic ".length), "base64").toString();
    const password = decoded.slice(decoded.indexOf(":") + 1); // any username is accepted
    if (safeEqual(password, expected)) return NextResponse.next();
  }

  // 401 + WWW-Authenticate makes the browser show its built-in login box.
  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Social listening", charset="UTF-8"' },
  });
}

// Compares in constant time, so an attacker can't guess the password from how fast we answer.
// timingSafeEqual needs two buffers of the same length, so we compare SHA-256 hashes (always 32 bytes).
function safeEqual(a: string, b: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export const config = {
  // Every path (pages and /api) except Next.js build files and the favicon,
  // so the login box isn't asked for CSS, JavaScript or images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
