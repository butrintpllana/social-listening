// Small fetch wrapper for the browser: sends JSON, reads JSON,
// and turns a non-2xx response into an Error with the server's message.
export async function api<T>(
  url: string,
  method: "GET" | "POST" | "PATCH" = "GET",
  body?: unknown
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  // .catch: if the response isn't JSON (e.g. a crash page), use null instead of throwing here.
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }

  return data as T;
}
