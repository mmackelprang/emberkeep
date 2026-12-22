// Polls GET /api/state: every 30 seconds while the page is visible, on focus, and right after
// this person's own changes. Uses the ETag so an unchanged state costs almost nothing.

import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { StateResponse } from "../shared/api.ts";

export const POLL_MS = 30_000;

export const useGame = (onSignedOut: () => void) => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [stale, setStale] = useState(false);
  const etag = useRef("");

  const refresh = useCallback(async () => {
    try {
      const headers: Record<string, string> = etag.current ? { "If-None-Match": etag.current } : {};
      const res = await fetch("/api/state", { credentials: "same-origin", headers });
      if (res.status === 304) return setStale(false);
      if (res.status === 401) return onSignedOut();
      if (!res.ok) return setStale(true);
      etag.current = res.headers.get("ETag") ?? "";
      const next = (await res.json()) as StateResponse;
      document.title = next.title;
      setState(next);
      setStale(false);
    } catch {
      setStale(true);
    }
  }, [onSignedOut]);

  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  return { state, stale, refresh };
};
