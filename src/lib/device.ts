"use client";

// Anonymous device id: lets us rate-limit reports and pair check-in with check-out
// without accounts. Stored only in this browser; the server stores a salted hash.
const KEY = "gp.device";

export function getDeviceId(): string {
  let id = window.localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(KEY, id);
  }
  return id;
}

/** POST JSON helper that always sends the device id. Throws on non-2xx with the server message. */
export async function postJson<T = unknown>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, deviceId: getDeviceId() }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}
