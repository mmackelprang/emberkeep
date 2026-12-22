// Test helpers: people with known links, signing in, and calling the API like a browser would.
import { applyD1Migrations, reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { inviteStatement, type Role } from "../src/shared/people.ts";
import { newToken, sha256Hex } from "../src/shared/tokens.ts";

export const ORIGIN = "https://example.test";

export const freshDb = async () => {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
};

export interface TestPerson { id: number; token: string; role: Role; name: string }

let n = 0;
export const addPerson = async (role: Role, name = `${role} ${++n}`): Promise<TestPerson> => {
  const token = newToken();
  await env.DB.prepare(inviteStatement(role, name, await sha256Hex(token), new Date())).run();
  const id = await env.DB.prepare("SELECT id FROM people WHERE name = ?").bind(name).first<number>("id");
  if (id === null) throw new Error("person not added");
  return { id, token, role, name };
};

interface CallOptions { body?: unknown; cookie?: string | null; origin?: string | null; ip?: string }

export const call = (method: string, path: string, o: CallOptions = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (o.origin !== null) headers.set("Origin", o.origin ?? ORIGIN);
  if (o.cookie) headers.set("Cookie", o.cookie);
  if (o.ip) headers.set("CF-Connecting-IP", o.ip);
  const init: RequestInit = { method, headers };
  if (o.body !== undefined) init.body = JSON.stringify(o.body);
  return exports.default.fetch(new Request(ORIGIN + path, init));
};

/** The `__Host-ek=<id>` pair from a response's Set-Cookie, or null. */
export const sessionCookie = (res: Response): string | null => /(__Host-ek=[^;]*)/.exec(res.headers.get("Set-Cookie") ?? "")?.[1] ?? null;

export const signIn = async (p: Pick<TestPerson, "token">, ip = `10.0.0.${++n % 250}`): Promise<string> => {
  const res = await call("POST", "/api/session", { body: { token: p.token }, ip });
  const cookie = sessionCookie(res);
  if (res.status !== 200 || !cookie) throw new Error(`sign-in failed: ${res.status}`);
  return cookie;
};
