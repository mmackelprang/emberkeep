// Small fetch wrappers. Text from the server is rendered as text by Preact, never as HTML.
import type { StateResponse } from "../shared/api.ts";

export type Loaded = { kind: "signed-in"; state: StateResponse } | { kind: "signed-out" } | { kind: "offline" };

const json = { "Content-Type": "application/json" };

export const exchangeToken = async (token: string): Promise<boolean> => {
  const res = await fetch("/api/session", { method: "POST", headers: json, body: JSON.stringify({ token }), credentials: "same-origin" });
  return res.ok;
};

export const loadState = async (): Promise<Loaded> => {
  try {
    const res = await fetch("/api/state", { credentials: "same-origin" });
    if (res.status === 401) return { kind: "signed-out" };
    if (!res.ok) return { kind: "offline" };
    return { kind: "signed-in", state: (await res.json()) as StateResponse };
  } catch {
    return { kind: "offline" };
  }
};

export const signOut = async (): Promise<void> => {
  await fetch("/api/session", { method: "DELETE", credentials: "same-origin" });
};
