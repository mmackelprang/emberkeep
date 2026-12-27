// The core loop (milestone 3): send, approve or send back, embers and rewards, never paying twice.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HeroState, OkResponse, ParentState, StateResponse } from "../src/shared/api.ts";
import { call, family, json, randomId } from "./helpers.ts";

let f: Awaited<ReturnType<typeof family>>;
beforeEach(async () => {
  f = await family();
});
afterEach(() => vi.useRealTimers());

const state = async <T extends StateResponse>(cookie: string) => json<T>(await call("GET", "/api/state", { cookie }));
const hero = () => state<HeroState>(f.hero);
const parent = (cookie = f.parentA) => state<ParentState>(cookie);
const send = (questId: number) => call("POST", "/api/completions", { cookie: f.hero, body: { questId } });
const approve = (id: number, cookie = f.parentA) => call("POST", `/api/completions/${id}/approve`, { cookie });
const waitingId = async () => {
  const w = (await parent()).waiting[0];
  if (!w) throw new Error("nothing waiting");
  return w.id;
};

describe("send and approve", () => {
  it("hero sends, parent approves, and XP and embers show on both screens", async () => {
    expect((await send(1)).status).toBe(200);
    expect((await hero()).quests.find((q) => q.id === 1)?.today).toBe("sent");
    expect((await parent()).waiting.map((w) => w.questName)).toEqual(["Daily quest"]);

    expect((await approve(await waitingId())).status).toBe(200);
    const h = await hero();
    const p = await parent();
    expect(h.quests.find((q) => q.id === 1)?.today).toBe("approved");
    expect(h.progress.skills.find((s) => s.id === "ord")?.xp).toBe(10);
    expect([h.embers, p.embers]).toEqual([2, 2]);
    expect([h.progress.steps, p.progress.steps]).toEqual([1, 1]);
    expect(p.waiting).toEqual([]);
  });

  it("pays 3 embers for a side quest", async () => {
    await send(2);
    await approve(await waitingId());
    expect((await hero()).embers).toBe(3);
  });

  it("a double tap sends once", async () => {
    await Promise.all([send(1), send(1), send(1)]);
    expect((await parent()).waiting).toHaveLength(1);
  });

  it("two parents approving at once, and retries, pay once", async () => {
    await send(1);
    const id = await waitingId();
    const results = await Promise.all([approve(id, f.parentA), approve(id, f.parentB), approve(id, f.parentA)]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    await approve(id); // a later retry
    const h = await hero();
    expect([h.embers, h.progress.steps]).toEqual([2, 1]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM feed WHERE kind = 'quest'").first("n")).toBe(1);
  });

  it("sending back costs nothing, and the quest can be sent again that day", async () => {
    await send(1);
    expect((await call("POST", `/api/completions/${await waitingId()}/return`, { cookie: f.parentA })).status).toBe(200);
    let h = await hero();
    expect(h.quests.find((q) => q.id === 1)?.today).toBeNull();
    expect([h.embers, h.progress.steps]).toEqual([0, 0]);
    await send(1);
    await approve(await waitingId());
    h = await hero();
    expect([h.embers, h.progress.steps]).toEqual([2, 1]);
  });

  it("a return after approval changes nothing", async () => {
    await send(1);
    const id = await waitingId();
    await approve(id);
    await call("POST", `/api/completions/${id}/return`, { cookie: f.parentB });
    expect((await hero()).embers).toBe(2);
  });

  it("won't send a paused, mastered or unknown quest", async () => {
    await call("PATCH", "/api/quests/1", { cookie: f.parentA, body: { active: false } });
    expect((await send(1)).status).toBe(409);
    expect((await send(999)).status).toBe(409);
    expect((await call("POST", "/api/completions", { cookie: f.hero, body: { questId: "1" } })).status).toBe(400);
  });

  it("writes level-up and story feed entries once, when they happen", async () => {
    for (let i = 0; i < 5; i++) {
      await env.DB.prepare("INSERT INTO completions (quest_id, day, sent_at) VALUES (1, ?, '2026-01-01T00:00:00Z')").bind(`2026-01-0${i + 1}`).run();
      await approve(await waitingId());
    }
    const kinds = (await env.DB.prepare("SELECT kind, body FROM feed ORDER BY id").all<{ kind: string; body: string }>()).results;
    expect(kinds.filter((k) => k.kind === "level").map((k) => k.body)).toEqual(["Order reached level 2"]);
    expect(kinds.filter((k) => k.kind === "story")).toHaveLength(1);
  });
});

describe("school days", () => {
  it("lists school quests Monday to Friday, not on Saturday or during school break", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-14T12:00:00Z")); // Saturday
    expect((await hero()).quests.map((q) => q.id)).not.toContain(3);
    expect((await send(3)).status).toBe(409);
    vi.setSystemTime(new Date("2026-03-16T12:00:00Z")); // Monday
    expect((await hero()).quests.map((q) => q.id)).toContain(3);
    await call("PATCH", "/api/settings", { cookie: f.parentA, body: { schoolBreak: true } });
    expect((await hero()).quests.map((q) => q.id)).not.toContain(3);
  });
});

describe("the breather", () => {
  it("finishing sends the breather quest once; it is optional", async () => {
    expect((await hero()).breatherQuest).toBe(true);
    await call("POST", "/api/breather", { cookie: f.hero });
    await call("POST", "/api/breather", { cookie: f.hero });
    expect((await parent()).waiting.map((w) => w.questName)).toEqual(["Breather quest"]);
    expect((await hero()).breatherQuest).toBe(false);
  });

  it("does nothing, and fails nothing, when the breather quest is off", async () => {
    await call("PATCH", "/api/quests/4", { cookie: f.parentA, body: { active: false } });
    expect((await call("POST", "/api/breather", { cookie: f.hero })).status).toBe(200);
    expect((await parent()).waiting).toEqual([]);
  });
});

describe("embers and rewards", () => {
  const earn = async (times: number) => {
    for (let i = 0; i < times; i++) {
      await env.DB.prepare("INSERT INTO completions (quest_id, day, sent_at) VALUES (2, ?, '2026-01-01T00:00:00Z')").bind(`2025-01-${String(i + 1).padStart(2, "0")}`).run();
      await approve(await waitingId());
    }
  };
  const claim = (rewardId: number, requestId = randomId()) => call("POST", "/api/claims", { cookie: f.hero, body: { rewardId, requestId } });

  it("refuses a reward the balance doesn't cover, and the balance stays", async () => {
    await earn(1); // 3 embers
    const res = await claim(2); // costs 50
    expect(res.status).toBe(409);
    expect((await hero()).embers).toBe(3);
  });

  it("a retried claim spends once", async () => {
    await earn(2); // 6 embers
    const id = randomId();
    await Promise.all([claim(1, id), claim(1, id)]);
    await claim(1, id);
    expect((await hero()).embers).toBe(3);
    expect((await parent()).claimsToGive).toHaveLength(1);
  });

  it("two tabs can't overspend", async () => {
    await earn(1); // 3 embers, reward costs 3
    const results = await Promise.all([claim(1), claim(1)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await hero()).embers).toBe(0);
  });

  it("a parent marks a claim given, and removed rewards disappear", async () => {
    await earn(1);
    await claim(1);
    const c = (await parent()).claimsToGive[0];
    await call("POST", `/api/claims/${c?.id}/given`, { cookie: f.parentA });
    expect((await parent()).claimsToGive).toEqual([]);
    await call("DELETE", "/api/rewards/1", { cookie: f.parentA });
    expect((await hero()).rewards.map((r) => r.name)).toEqual(["Big reward"]);
  });

  it("adds rewards with a cost from 1 to 999", async () => {
    expect((await call("POST", "/api/rewards", { cookie: f.parentA, body: { name: "New", cost: 7 } })).status).toBe(201);
    expect((await call("POST", "/api/rewards", { cookie: f.parentA, body: { name: "Bad", cost: 0 } })).status).toBe(400);
    expect((await hero()).rewards.map((r) => r.name)).toContain("New");
  });
});

describe("quests", () => {
  it("parents add quests, private by default, and capped at 140 characters", async () => {
    expect((await call("POST", "/api/quests", { cookie: f.parentA, body: { name: "Feed the cat", skill: "heart", kind: "day" } })).status).toBe(201);
    const q = (await parent()).quests.find((x) => x.name === "Feed the cat");
    expect(q).toMatchObject({ private: true, active: true, approvals: 0 });
    const long = await call("POST", "/api/quests", { cookie: f.parentA, body: { name: "x".repeat(141), skill: "heart", kind: "day" } });
    expect(long.status).toBe(400);
    expect(await long.json()).toMatchObject({ error: "bad_request" });
  });

  it("mastery needs 20 approvals, then the quest leaves the hero's list for good", async () => {
    expect((await call("POST", "/api/quests/1/master", { cookie: f.parentA })).status).toBe(409);
    for (let i = 0; i < 20; i++)
      await env.DB.prepare("INSERT INTO completions (quest_id, day, status, skill, xp, embers, sent_at, decided_at) VALUES (1, ?, 'approved', 'ord', 10, 2, 'x', 'x')").bind(`2025-02-${i + 1}`).run();
    expect((await call("POST", "/api/quests/1/master", { cookie: f.parentA })).status).toBe(200);
    expect((await hero()).quests.map((q) => q.id)).not.toContain(1);
    expect((await call("PATCH", "/api/quests/1", { cookie: f.parentA, body: { active: true } })).status).toBe(404);
  });
});

describe("settings and polling", () => {
  it("changes the game title everywhere", async () => {
    await call("PATCH", "/api/settings", { cookie: f.parentA, body: { gameTitle: "Dragon Club" } });
    expect((await hero()).title).toBe("Dragon Club");
    expect((await state(f.grandparent)).title).toBe("Dragon Club");
    expect((await call("PATCH", "/api/settings", { cookie: f.parentA, body: { timezone: "Nowhere/Land" } })).status).toBe(400);
  });

  it("answers 304 until something changes", async () => {
    const first = await call("GET", "/api/state", { cookie: f.hero });
    const etag = first.headers.get("ETag") ?? "";
    expect(etag).toMatch(/^"\d+-\d+-\d{4}-\d{2}-\d{2}"$/);
    const again = await call("GET", "/api/state", { cookie: f.hero, headers: { "If-None-Match": etag } });
    expect(again.status).toBe(304);
    await send(1);
    const changed = await call("GET", "/api/state", { cookie: f.hero, headers: { "If-None-Match": etag } });
    expect(changed.status).toBe(200);
    expect(changed.headers.get("ETag")).not.toBe(etag);
  });

  it("returns OK messages in the dragon's voice for the hero", async () => {
    expect(await json<OkResponse>(await send(1))).toMatchObject({ ok: true, message: expect.stringMatching(/impressive/) });
  });
});

describe("grandparents", () => {
  it("never get a quest list, waiting list, rewards, cards, stickers or food notes", async () => {
    await send(1);
    const g = await state(f.grandparent);
    expect(Object.keys(g).sort()).toEqual(["dayNumber", "dragonName", "dragonSkin", "feed", "heroName", "me", "memes", "messages", "progress", "role", "title", "trips"]);
  });
});
