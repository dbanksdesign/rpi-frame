const OFFLINE = "Couldn't reach the frame. Check your phone is on the same WiFi, then try again.";

/** Calls the frame's API; throws an Error whose message is safe to show the user. */
export async function api<T = unknown>(
  url: string,
  init: RequestInit | undefined,
  failure: string,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error(OFFLINE);
  }
  const body = (await res.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (!res.ok) {
    const detail = typeof body?.error === 'string' ? body.error : null;
    throw new Error(detail && res.status < 500 ? detail : failure);
  }
  return body as T;
}

export function jsonInit(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}
