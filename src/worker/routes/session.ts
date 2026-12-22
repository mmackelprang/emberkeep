// POST /api/session swaps a personal link token for a session cookie. DELETE signs out.

import { sha256Hex, isTokenShape } from "../../shared/tokens.ts";
import { fail } from "../errors.ts";
import type { RouteDef } from "../policy.ts";
import { endSession, startSession } from "../session.ts";

const ATTEMPTS_PER_MINUTE = 10;
const INVALID = ["invalid_link", "That link doesn't work. Ask your family for a new one."] as const;

export const sessionRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/session",
    access: "anyone",
    handler: async (c) => {
      const now = new Date();
      const minute = now.toISOString().slice(0, 16);
      const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
      const bucket = `${await sha256Hex(ip)}:${minute}`;
      const [, counted] = await c.env.DB.batch<{ count: number }>([
        c.env.DB.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now.toISOString()),
        c.env.DB.prepare(
          "INSERT INTO rate_limits (bucket, count, expires_at) VALUES (?, 1, ?) ON CONFLICT (bucket) DO UPDATE SET count = count + 1 RETURNING count",
        ).bind(bucket, new Date(now.getTime() + 120_000).toISOString()),
      ]);
      if ((counted?.results[0]?.count ?? 0) > ATTEMPTS_PER_MINUTE) return fail(c, 429, "slow_down", "Too many tries. Wait a minute and try again.");

      const body: unknown = await c.req.json().catch(() => null);
      const token = typeof body === "object" && body !== null && "token" in body ? body.token : undefined;
      // Every invalid token gets the same answer, whatever the reason.
      if (!isTokenShape(token)) return fail(c, 401, ...INVALID);
      const person = await c.env.DB.prepare("SELECT id FROM people WHERE link_hash = ? AND active = 1").bind(await sha256Hex(token)).first<{ id: number }>();
      if (!person) return fail(c, 401, ...INVALID);
      await startSession(c, person.id);
      return c.json({ ok: true });
    },
  },
  {
    method: "DELETE",
    path: "/session",
    access: "signed-in",
    handler: async (c) => {
      await endSession(c);
      return c.json({ ok: true });
    },
  },
];
