// Sending changes. A failed send never throws away what the person typed: callers keep their
// form state and show the message (docs/HANDOFF.md milestone 3).

export type Result = { ok: true; message: string | null; data: unknown } | { ok: false; offline: boolean; message: string };

export const OFFLINE_MESSAGE = "Not saved: the connection dropped. What you typed is still here. Try again.";

export const send = async (method: "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<Result> => {
  try {
    const init: RequestInit = { method, credentials: "same-origin", headers: { "Content-Type": "application/json" } };
    if (body !== undefined) init.body = JSON.stringify(body);
    const res = await fetch(`/api${path}`, init);
    const data = (await res.json().catch(() => ({}))) as { message?: unknown };
    const message = typeof data.message === "string" ? data.message : null;
    if (res.ok) return { ok: true, message, data };
    return { ok: false, offline: false, message: message ?? "That didn't work. Try again." };
  } catch {
    return { ok: false, offline: true, message: OFFLINE_MESSAGE };
  }
};

/** A random id so a retried claim never spends twice. */
export const requestId = (): string => crypto.randomUUID().replaceAll("-", "");
