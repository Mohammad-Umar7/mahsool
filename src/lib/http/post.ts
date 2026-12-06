/** POST JSON to one of our API routes and read the `{ ok, ... }` answer. */
export type ApiAnswer<T> = ({ ok: true } & T) | { ok: false; error: string; [key: string]: unknown };

export async function postJson<T extends Record<string, unknown>>(url: string, body: unknown): Promise<ApiAnswer<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as ApiAnswer<T>;
    return data;
  } catch {
    return { ok: false, error: "network" };
  }
}
