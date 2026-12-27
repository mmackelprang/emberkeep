// Walks every route as every role and signed out. Adding a route without an entry in EXPECTED
// fails this test, so no route ships without a decision about who may call it.
import { beforeEach, describe, expect, it } from "vitest";
import { app, ROUTES } from "../src/worker/app.ts";
import { addPerson, call, freshDb, signIn, type TestPerson } from "./helpers.ts";

type Who = "hero" | "parent" | "grandparent" | "signed-out";
const ALL: readonly Who[] = ["hero", "parent", "grandparent", "signed-out"];
const SIGNED_IN: readonly Who[] = ["hero", "parent", "grandparent"];

/** Who may call each route. This is the table to update when adding a route. */
const EXPECTED: Record<string, readonly Who[]> = {
  "POST /api/session": ALL,
  "DELETE /api/session": SIGNED_IN,
  "GET /api/state": SIGNED_IN,
  "GET /api/completed": SIGNED_IN,
  "POST /api/completions": ["hero"],
  "POST /api/breather": ["hero"],
  "POST /api/completions/:id/approve": ["parent"],
  "POST /api/completions/:id/return": ["parent"],
  "POST /api/quests": ["parent"],
  "PATCH /api/quests/:id": ["parent"],
  "POST /api/quests/:id/master": ["parent"],
  "POST /api/rewards": ["parent"],
  "DELETE /api/rewards/:id": ["parent"],
  "POST /api/claims": ["hero"],
  "POST /api/claims/:id/given": ["parent"],
  "PATCH /api/settings": ["parent"],
  "POST /api/messages": ["parent", "grandparent"],
  "POST /api/memes": ["hero"],
  "POST /api/memes/:id/guess": ["grandparent"],
  "POST /api/memes/:id/verdict": ["hero"],
  "GET /api/people": ["parent"],
  "POST /api/people/:id/link": ["parent"],
  "DELETE /api/people/:id": ["parent"],
  "POST /api/cards": ["hero"],
  "PUT /api/dragon": ["hero"],
  "PUT /api/board": ["hero"],
  "POST /api/trips": ["parent", "grandparent"],
  "DELETE /api/trips/:id": ["parent", "grandparent"],
  "PUT /api/wishes/:id": ["hero"],
  "DELETE /api/wishes/:id": ["hero"],
  "POST /api/notes": ["hero"],
};

const key = (method: string, path: string) => `${method} ${path.startsWith("/api") ? path : `/api${path}`}`;

describe("route table", () => {
  it("has an EXPECTED entry for every route the app serves, and no extras", () => {
    const served = app.routes.filter((r) => r.method !== "ALL").map((r) => key(r.method, r.path));
    expect([...new Set(served)].sort()).toEqual(Object.keys(EXPECTED).sort());
    expect(ROUTES.map((r) => key(r.method, r.path)).sort()).toEqual(Object.keys(EXPECTED).sort());
  });
});

describe.each(ROUTES.map((r) => [key(r.method, r.path), r] as const))("%s", (name, r) => {
  let people: Record<Exclude<Who, "signed-out">, TestPerson>;
  let cookies: Record<Who, string | null>;
  let target: TestPerson;

  beforeEach(async () => {
    await freshDb();
    people = { hero: await addPerson("hero"), parent: await addPerson("parent"), grandparent: await addPerson("grandparent") };
    target = await addPerson("grandparent");
    cookies = {
      hero: await signIn(people.hero),
      parent: await signIn(people.parent),
      grandparent: await signIn(people.grandparent),
      "signed-out": null,
    };
  });

  for (const who of ALL)
    it(`as ${who}`, async () => {
      const allowed = EXPECTED[name]?.includes(who) ?? false;
      const path = "/api" + r.path.replace(":id", String(target.id));
      const res = await call(r.method, path, r.method === "GET" ? { cookie: cookies[who] } : { cookie: cookies[who], body: {} });
      // The guard refuses with these codes; a route's own errors (such as a bad body) don't count.
      const body = (await res.json()) as { error?: string };
      if (allowed) expect(["signed_out", "forbidden"]).not.toContain(body.error);
      else expect([res.status, body.error]).toEqual(who === "signed-out" ? [401, "signed_out"] : [403, "forbidden"]);
    });
});
