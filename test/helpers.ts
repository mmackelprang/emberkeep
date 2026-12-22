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

interface CallOptions { body?: unknown; cookie?: string | null; origin?: string | null; ip?: string; headers?: Record<string, string> }

export const call = (method: string, path: string, o: CallOptions = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (o.origin !== null) headers.set("Origin", o.origin ?? ORIGIN);
  if (o.cookie) headers.set("Cookie", o.cookie);
  if (o.ip) headers.set("CF-Connecting-IP", o.ip);
  for (const [k, v] of Object.entries(o.headers ?? {})) headers.set(k, v);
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

import { parseFamily, seedStatements } from "../src/shared/family.ts";

/** Seeds a small family. Quest ids: 1 daily (ord), 2 side (heart), 3 school (lore), 4 breather (calm side). */
export const seedFamily = async (extra: Record<string, unknown> = {}) => {
  const f = parseFamily({
    timezone: "UTC",
    quests: [
      { name: "Daily quest", skill: "ord", kind: "day", private: false },
      { name: "Side quest", skill: "heart", kind: "side", private: false },
      { name: "School quest", skill: "lore", kind: "school", private: false },
      { slug: "breather", name: "Breather quest", skill: "calm", kind: "side", private: false },
    ],
    rewards: [{ name: "Small reward", cost: 3 }, { name: "Big reward", cost: 50 }],
    trips: [],
    ...extra,
  });
  await env.DB.batch(seedStatements(f, new Date(), new Date().toISOString().slice(0, 10)).map((s) => env.DB.prepare(s)));
};

export const json = async <T>(res: Response): Promise<T> => (await res.json()) as T;

/** A hero, two parents and a grandparent, signed in, in a seeded family. */
export const family = async () => {
  await freshDb();
  await seedFamily();
  const hero = await addPerson("hero");
  const parentA = await addPerson("parent");
  const parentB = await addPerson("parent");
  const grandparent = await addPerson("grandparent");
  return {
    hero: await signIn(hero),
    parentA: await signIn(parentA),
    parentB: await signIn(parentB),
    grandparent: await signIn(grandparent),
  };
};

export const randomId = () => crypto.randomUUID().replaceAll("-", "");
