// Sessions (docs/SPEC.md section 7). The cookie holds a random id; the database holds only its
// hash. 180 days, renewed on use (at most once a day, to keep writes down).

import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { isRole } from "../shared/people.ts";
import { isTokenShape, newToken, sha256Hex } from "../shared/tokens.ts";
import type { AppEnv } from "./types.ts";

export const COOKIE = "ek"; // sent as __Host-ek
const DAY_MS = 86_400_000;
export const SESSION_DAYS = 180;

const cookieOptions = { prefix: "host", httpOnly: true, secure: true, sameSite: "Lax", path: "/", maxAge: SESSION_DAYS * 86_400 } as const;

const expiry = (now: number) => new Date(now + SESSION_DAYS * DAY_MS).toISOString();

export const startSession = async (c: Context<AppEnv>, personId: number): Promise<void> => {
  const id = newToken();
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM sessions WHERE person_id = ? AND expires_at <= ?").bind(personId, new Date(now).toISOString()),
    c.env.DB.prepare("INSERT INTO sessions (id_hash, person_id, expires_at) VALUES (?, ?, ?)").bind(await sha256Hex(id), personId, expiry(now)),
  ]);
  setCookie(c, COOKIE, id, cookieOptions);
};

export const endSession = async (c: Context<AppEnv>): Promise<void> => {
  const hash = c.get("sessionHash");
  if (hash) await c.env.DB.prepare("DELETE FROM sessions WHERE id_hash = ?").bind(hash).run();
  deleteCookie(c, COOKIE, cookieOptions);
};

interface SessionRow { id: number; role: string; name: string; expires_at: string }

export const loadSession = createMiddleware<AppEnv>(async (c, next) => {
  c.set("person", null);
  c.set("sessionHash", null);
  const id = getCookie(c, COOKIE, "host");
  if (isTokenShape(id)) {
    const hash = await sha256Hex(id);
    const now = Date.now();
    const row = await c.env.DB.prepare(
      "SELECT p.id, p.role, p.name, s.expires_at FROM sessions s JOIN people p ON p.id = s.person_id WHERE s.id_hash = ? AND s.expires_at > ? AND p.active = 1",
    ).bind(hash, new Date(now).toISOString()).first<SessionRow>();
    if (row && isRole(row.role)) {
      c.set("person", { id: row.id, role: row.role, name: row.name });
      c.set("sessionHash", hash);
      if (Date.parse(row.expires_at) < now + (SESSION_DAYS - 1) * DAY_MS) {
        await c.env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE id_hash = ?").bind(expiry(now), hash).run();
        setCookie(c, COOKIE, id, cookieOptions);
      }
    }
  }
  await next();
});
