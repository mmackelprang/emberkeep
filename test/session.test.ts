// Sign-in by personal link, sessions, link replacement and removal (docs/SPEC.md section 7).
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { LinkResponse, StateResponse } from "../src/shared/api.ts";
import { addPerson, call, freshDb, sessionCookie, signIn } from "./helpers.ts";

beforeEach(freshDb);

const me = async (cookie: string | null) => {
  const res = await call("GET", "/api/state", { cookie });
  return res.status === 200 ? ((await res.json()) as StateResponse).me : res.status;
};

describe("signing in with a link", () => {
  it("signs in the right person", async () => {
    await addPerson("hero", "Hero");
    const parent = await addPerson("parent", "Parent A");
    expect(await me(await signIn(parent))).toEqual({ id: parent.id, name: "Parent A", role: "parent" });
  });

  it("sets a __Host- session cookie: HttpOnly, Secure, SameSite=Lax, Path=/, 180 days", async () => {
    const p = await addPerson("grandparent");
    const res = await call("POST", "/api/session", { body: { token: p.token } });
    const set = res.headers.get("Set-Cookie") ?? "";
    expect(set).toMatch(/^__Host-ek=[A-Za-z0-9_-]{43};/);
    expect(set).toMatch(/Max-Age=15552000/);
    expect(set).toMatch(/Path=\//);
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/Secure/);
    expect(set).toMatch(/SameSite=Lax/);
    expect(set).not.toMatch(/Domain=/);
  });

  it("stores only hashes of links and sessions", async () => {
    const p = await addPerson("parent");
    const cookie = await signIn(p);
    const dump = JSON.stringify([
      (await env.DB.prepare("SELECT * FROM people").all()).results,
      (await env.DB.prepare("SELECT * FROM sessions").all()).results,
    ]);
    expect(dump).not.toContain(p.token);
    expect(dump).not.toContain(cookie.split("=")[1]);
  });

  it("gives every invalid link the same answer", async () => {
    const removed = await addPerson("grandparent");
    await env.DB.prepare("UPDATE people SET active = 0 WHERE id = ?").bind(removed.id).run();
    const answers = await Promise.all(
      [{ token: "nope" }, { token: "A".repeat(43) }, { token: removed.token }, {}, "not json"].map(async (body, i) => {
        const res = await call("POST", "/api/session", { body, ip: `10.1.0.${i}` });
        return [res.status, await res.text()];
      }),
    );
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
    expect(answers[0]?.[0]).toBe(401);
  });

  it("lets a link be used again on another device until it is replaced", async () => {
    const p = await addPerson("hero");
    const a = await signIn(p);
    const b = await signIn(p);
    expect(a).not.toBe(b);
    expect(await me(a)).not.toBe(401);
    expect(await me(b)).not.toBe(401);
  });

  it("rate-limits sign-in attempts from one address", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await call("POST", "/api/session", { body: { token: "x" }, ip: "10.9.9.9" })).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
    // A different address isn't affected.
    expect((await call("POST", "/api/session", { body: { token: "x" }, ip: "10.9.9.8" })).status).toBe(401);
  });

  it("refuses an expired session", async () => {
    const p = await addPerson("parent");
    const cookie = await signIn(p);
    await env.DB.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
    expect(await me(cookie)).toBe(401);
  });

  it("renews a session that is a day or more old", async () => {
    const p = await addPerson("parent");
    const cookie = await signIn(p);
    const old = new Date(Date.now() + 100 * 86_400_000).toISOString();
    await env.DB.prepare("UPDATE sessions SET expires_at = ?").bind(old).run();
    const res = await call("GET", "/api/state", { cookie });
    expect(sessionCookie(res)).toBe(cookie);
    const now = await env.DB.prepare("SELECT expires_at FROM sessions").first<string>("expires_at");
    expect(Date.parse(now ?? "")).toBeGreaterThan(Date.parse(old));
  });

  it("signs out this device only", async () => {
    const p = await addPerson("hero");
    const a = await signIn(p);
    const b = await signIn(p);
    expect((await call("DELETE", "/api/session", { cookie: a })).status).toBe(200);
    expect(await me(a)).toBe(401);
    expect(await me(b)).not.toBe(401);
  });

  it("rejects changes from another origin, or with no origin", async () => {
    const p = await addPerson("parent");
    expect((await call("POST", "/api/session", { body: { token: p.token }, origin: "https://evil.example" })).status).toBe(403);
    expect((await call("POST", "/api/session", { body: { token: p.token }, origin: null })).status).toBe(403);
  });
});

describe("replacing a link", () => {
  it("kills the old link and all its sessions, and the new link works", async () => {
    const parent = await addPerson("parent");
    const hero = await addPerson("hero");
    const parentCookie = await signIn(parent);
    const heroCookie = await signIn(hero);

    const res = await call("POST", `/api/people/${hero.id}/link`, { cookie: parentCookie });
    expect(res.status).toBe(200);
    const { link } = (await res.json()) as LinkResponse;
    expect(link).toMatch(/^https:\/\/example\.test\/#join=[A-Za-z0-9_-]{43}$/);

    expect(await me(heroCookie)).toBe(401);
    expect((await call("POST", "/api/session", { body: { token: hero.token } })).status).toBe(401);
    const fresh = await signIn({ token: link.split("#join=")[1] ?? "" });
    expect(await me(fresh)).toMatchObject({ id: hero.id });
    expect(await me(parentCookie)).toMatchObject({ id: parent.id });
  });

  it("records the replacement in a parents-only feed entry (SPEC-REVIEW item 9)", async () => {
    const parent = await addPerson("parent", "Parent A");
    const hero = await addPerson("hero", "Hero");
    await call("POST", `/api/people/${hero.id}/link`, { cookie: await signIn(parent) });
    const rows = await env.DB.prepare("SELECT kind, body FROM feed").all<{ kind: string; body: string }>();
    expect(rows.results).toEqual([{ kind: "link_replaced", body: "Parent A replaced Hero's link" }]);
  });

  it("answers 404 for someone who doesn't exist", async () => {
    const cookie = await signIn(await addPerson("parent"));
    expect((await call("POST", "/api/people/9999/link", { cookie })).status).toBe(404);
    expect((await call("POST", "/api/people/abc/link", { cookie })).status).toBe(404);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM feed").first("n")).toBe(0);
  });
});

describe("removing someone", () => {
  it("ends their access at once", async () => {
    const cookie = await signIn(await addPerson("parent"));
    const gp = await addPerson("grandparent");
    const gpCookie = await signIn(gp);
    expect((await call("DELETE", `/api/people/${gp.id}`, { cookie })).status).toBe(200);
    expect(await me(gpCookie)).toBe(401);
    expect((await call("POST", "/api/session", { body: { token: gp.token } })).status).toBe(401);
  });

  it("won't remove yourself or the hero", async () => {
    const parent = await addPerson("parent");
    const hero = await addPerson("hero");
    const cookie = await signIn(parent);
    expect((await call("DELETE", `/api/people/${parent.id}`, { cookie })).status).toBe(409);
    expect((await call("DELETE", `/api/people/${hero.id}`, { cookie })).status).toBe(409);
  });

  it("lets one parent remove the other, which leaves a parent", async () => {
    const a = await addPerson("parent");
    const b = await addPerson("parent");
    const cookie = await signIn(a);
    expect((await call("DELETE", `/api/people/${b.id}`, { cookie })).status).toBe(200);
    expect(await me(cookie)).toMatchObject({ id: a.id });
  });
});
