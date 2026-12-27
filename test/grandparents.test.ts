// Milestone 4: the grandparents' page, conversation starters, messages and meme exams.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GrandparentState, HeroState, ParentState, StateResponse } from "../src/shared/api.ts";
import { ROUTES } from "../src/worker/app.ts";
import { addPerson, call, family, json, randomId, signIn } from "./helpers.ts";

let f: Awaited<ReturnType<typeof family>>;
beforeEach(async () => {
  f = await family();
});
afterEach(() => vi.useRealTimers());

const state = async <T extends StateResponse>(cookie: string) => json<T>(await call("GET", "/api/state", { cookie }));
const approveAll = async () => {
  for (const w of (await state<ParentState>(f.parentA)).waiting) await call("POST", `/api/completions/${w.id}/approve`, { cookie: f.parentA });
};

const MARKER = "Quokkaberry";

describe("privacy for grandparents", () => {
  it("never returns private quests, food notes or parents' messages from any endpoint", async () => {
    // A private quest, finished and approved, so it has feed entries.
    await call("POST", "/api/quests", { cookie: f.parentA, body: { name: `${MARKER} private quest`, skill: "vit", kind: "side", private: true } });
    const priv = (await state<ParentState>(f.parentA)).quests.find((q) => q.name.startsWith(MARKER));
    if (!priv) throw new Error("quest not added");
    await call("POST", "/api/completions", { cookie: f.hero, body: { questId: priv.id } });
    // A private quest that was mastered, with its own feed entry.
    await call("POST", "/api/quests", { cookie: f.parentA, body: { name: `${MARKER} mastered quest`, skill: "calm", kind: "side", private: true } });
    const mastered = (await state<ParentState>(f.parentA)).quests.find((q) => q.name.includes("mastered"));
    if (!mastered) throw new Error("quest not added");
    for (let i = 0; i < 20; i++)
      await env.DB.prepare("INSERT INTO completions (quest_id, day, status, skill, xp, embers, sent_at, decided_at) VALUES (?, ?, 'approved', 'calm', 10, 3, 'x', 'x')").bind(mastered.id, `2025-03-${i + 1}`).run();
    expect((await call("POST", `/api/quests/${mastered.id}/master`, { cookie: f.parentA })).status).toBe(200);
    await approveAll();
    // A food note (with the module on, so parents and the hero do get notes) and a parent's message.
    expect((await call("PATCH", "/api/settings", { cookie: f.parentA, body: { foodNotes: true } })).status).toBe(200);
    await env.DB.prepare("INSERT INTO food_notes (food, did, notes, verdict, created_at) VALUES (?, 'looked', ?, 'not_today', 'x')").bind(`${MARKER} soup`, `${MARKER} notes`).run();
    await call("POST", "/api/messages", { cookie: f.parentA, body: { text: `${MARKER} from a parent` } });
    // Something for every grandparent route to act on.
    await call("POST", "/api/memes", { cookie: f.hero, body: { text: "A cat in a box" } });
    expect(await env.DB.prepare("SELECT count(*) AS n FROM feed WHERE body LIKE ?").bind(`%${MARKER}%`).first("n")).toBeGreaterThan(0);

    // Every route, as a grandparent, with ids that exist, plus state with and without an ETag.
    const seen: string[] = [];
    for (const r of ROUTES) {
      for (const id of [1, 2, 3, priv.id, mastered.id]) {
        const path = `/api${r.path.replace(":id", String(id))}`;
        const body = r.method === "GET" ? undefined : { text: "hello", questId: priv.id, rewardId: 1, requestId: randomId(), name: "x", cost: 1 };
        const res = await call(r.method, path, { cookie: f.grandparent, body });
        seen.push(`${r.method} ${path} ${res.status} ${await res.text()} ${[...res.headers].join(" ")}`);
      }
    }
    const all = seen.join("\n");
    expect(all).not.toContain(MARKER);
    // And the check is real: a parent does see the marker.
    expect(JSON.stringify(await state(f.parentA))).toContain(MARKER);
  });

  it("making a quest private hides its earlier feed entries too", async () => {
    await call("POST", "/api/completions", { cookie: f.hero, body: { questId: 2 } }); // "Side quest", shared
    await approveAll();
    const before = await state<GrandparentState>(f.grandparent);
    expect(before.feed.map((e) => e.text)).toContain('Finished "Side quest"');
    await call("PATCH", "/api/quests/2", { cookie: f.parentA, body: { private: true } });
    const after = await state<GrandparentState>(f.grandparent);
    expect(after.feed.map((e) => e.text)).not.toContain('Finished "Side quest"');
    // Sharing it again brings the history back; parents always see it.
    expect((await state<ParentState>(f.parentA)).feed.map((e) => e.text)).toContain('Finished "Side quest"');
  });

  it("never shows grandparents a parents-only entry", async () => {
    const hero = (await env.DB.prepare("SELECT id FROM people WHERE role = 'hero'").first<number>("id")) ?? 0;
    await call("POST", `/api/people/${hero}/link`, { cookie: f.parentA });
    expect((await state<ParentState>(f.parentA)).feed.map((e) => e.kind)).toContain("link_replaced");
    expect((await state<GrandparentState>(f.grandparent)).feed).toEqual([]);
  });

  it("shows conversation starters for shared progress", async () => {
    await call("POST", "/api/completions", { cookie: f.hero, body: { questId: 2 } });
    await approveAll();
    const g = await state<GrandparentState>(f.grandparent);
    expect(g.feed[0]).toMatchObject({ kind: "quest", text: 'Finished "Side quest"', ask: expect.any(String) });
    expect(g.feed[0]?.ask.length).toBeGreaterThan(5);
  });
});

describe("day N", () => {
  it("counts days since the game started, in the hero's time zone", async () => {
    await env.DB.prepare("UPDATE settings SET started_on = '2026-03-01', timezone = 'America/Los_Angeles'").run();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-03T06:00:00Z")); // still 2 March in Los Angeles
    expect((await state<GrandparentState>(f.grandparent)).dayNumber).toBe(2);
    vi.setSystemTime(new Date("2026-03-03T09:00:00Z")); // 3 March there
    expect((await state<GrandparentState>(f.grandparent)).dayNumber).toBe(3);
  });
});

describe("messages", () => {
  it("parents and grandparents send; the hero and parents read every one", async () => {
    expect((await call("POST", "/api/messages", { cookie: f.grandparent, body: { text: "Tell me about the goose." } })).status).toBe(201);
    expect((await call("POST", "/api/messages", { cookie: f.parentB, body: { text: "Proud of you." } })).status).toBe(201);
    const hero = await state<HeroState>(f.hero);
    expect(hero.messages.map((m) => m.text)).toEqual(["Proud of you.", "Tell me about the goose."]);
    expect(hero.messages[1]?.from).toMatch(/grandparent/);
    expect((await state<ParentState>(f.parentA)).messages).toHaveLength(2);
  });

  it("grandparents read each other's messages, never the parents'", async () => {
    const other = await signIn(await addPerson("grandparent"));
    await call("POST", "/api/messages", { cookie: f.grandparent, body: { text: "Mine" } });
    await call("POST", "/api/messages", { cookie: other, body: { text: "Theirs" } });
    await call("POST", "/api/messages", { cookie: f.parentA, body: { text: "From a parent" } });
    expect((await state<GrandparentState>(f.grandparent)).messages.map((m) => m.text)).toEqual(["Theirs", "Mine"]);
    expect((await state<GrandparentState>(other)).messages.map((m) => m.text)).toEqual(["Theirs", "Mine"]);
  });

  it("the sender is whoever is signed in, and text is capped at 140", async () => {
    expect((await call("POST", "/api/messages", { cookie: f.grandparent, body: { text: "x", from: "Someone else" } })).status).toBe(400);
    expect((await call("POST", "/api/messages", { cookie: f.grandparent, body: { text: "x".repeat(141) } })).status).toBe(400);
  });
});

describe("meme exams", () => {
  const ask = async () => {
    await call("POST", "/api/memes", { cookie: f.hero, body: { text: "A cat in a box" } });
    return (await state<HeroState>(f.hero)).memes[0]?.id ?? 0;
  };

  it("the hero asks, a grandparent guesses, the hero marks it, and parents see it all", async () => {
    const id = await ask();
    expect((await call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "correct" } })).status).toBe(409);
    expect((await call("POST", `/api/memes/${id}/guess`, { cookie: f.grandparent, body: { text: "Cats like boxes" } })).status).toBe(200);
    expect((await call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "close" } })).status).toBe(200);
    const p = await state<ParentState>(f.parentA);
    expect(p.memes[0]).toMatchObject({ text: "A cat in a box", guess: "Cats like boxes", verdict: "close", guessedBy: expect.stringMatching(/grandparent/) });
    expect((await state<GrandparentState>(f.grandparent)).memes[0]?.verdict).toBe("close");
    // The verdict is in the activity feed for everyone, with a question to ask about it.
    const entry = (await state<GrandparentState>(f.grandparent)).feed.find((e) => e.kind === "meme");
    expect(entry).toMatchObject({ text: "Marked a meme exam: So close", ask: expect.stringMatching(/meme/) });
  });

  it("two verdicts at once write one feed entry", async () => {
    const id = await ask();
    await call("POST", `/api/memes/${id}/guess`, { cookie: f.grandparent, body: { text: "Hmm" } });
    const results = await Promise.all([
      call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "correct" } }),
      call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "no" } }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM feed WHERE kind = 'meme'").first("n")).toBe(1);
  });

  it("the first guess wins, even when two arrive at once", async () => {
    const id = await ask();
    const other = await signIn(await addPerson("grandparent"));
    const results = await Promise.all([
      call("POST", `/api/memes/${id}/guess`, { cookie: f.grandparent, body: { text: "First" } }),
      call("POST", `/api/memes/${id}/guess`, { cookie: other, body: { text: "Second" } }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await env.DB.prepare("SELECT guess FROM memes WHERE id = ?").bind(id).first("guess")).toMatch(/First|Second/);
  });

  it("refuses an unknown verdict, and a second marking", async () => {
    const id = await ask();
    await call("POST", `/api/memes/${id}/guess`, { cookie: f.grandparent, body: { text: "Hmm" } });
    expect((await call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "maybe" } })).status).toBe(400);
    await call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "no" } });
    expect((await call("POST", `/api/memes/${id}/verdict`, { cookie: f.hero, body: { verdict: "correct" } })).status).toBe(409);
  });
});

describe("the completed quests list", () => {
  const completed = async (cookie: string, before?: number) =>
    json<import("../src/shared/api.ts").CompletedResponse>(await call("GET", `/api/completed${before ? `?before=${before}` : ""}`, { cookie }));
  const finish = async (questId: number) => {
    await call("POST", "/api/completions", { cookie: f.hero, body: { questId } });
    await approveAll();
  };

  it("lists approved quests newest first; parents also see who approved", async () => {
    await finish(1); // Daily quest, shared
    await finish(2); // Side quest, shared
    const hero = await completed(f.hero);
    expect(hero.items.map((i) => i.questName)).toEqual(["Side quest", "Daily quest"]);
    expect(hero.items[0]).toMatchObject({ skill: "heart", xp: 10, embers: 3 });
    expect(hero.items[0]?.approvedBy).toBeUndefined();
    expect((await completed(f.parentA)).items[0]?.approvedBy).toMatch(/parent/);
  });

  it("leaves out sent and returned quests", async () => {
    await call("POST", "/api/completions", { cookie: f.hero, body: { questId: 1 } });
    expect((await completed(f.hero)).items).toEqual([]);
  });

  it("shows grandparents only quests that are shared now", async () => {
    await finish(1);
    await finish(2);
    await call("PATCH", "/api/quests/2", { cookie: f.parentA, body: { private: true } });
    const g = await completed(f.grandparent);
    expect(g.items.map((i) => i.questName)).toEqual(["Daily quest"]);
    expect(g.privateHidden).toBe(true);
    expect(g.items[0]?.approvedBy).toBeUndefined();
    expect((await completed(f.hero)).items).toHaveLength(2);
  });

  it("pages 30 at a time", async () => {
    const rows = Array.from({ length: 35 }, (_, i) => `(1, '2025-04-${String((i % 28) + 1).padStart(2, "0")}-${i}', 'approved', 'ord', 10, 2, 'x', 'x')`);
    await env.DB.prepare(`INSERT INTO completions (quest_id, day, status, skill, xp, embers, sent_at, decided_at) VALUES ${rows.join(", ")}`).run();
    const first = await completed(f.hero);
    expect([first.items.length, first.more]).toEqual([30, true]);
    const second = await completed(f.hero, first.items.at(-1)?.id);
    expect([second.items.length, second.more]).toEqual([5, false]);
    expect((await call("GET", "/api/completed?before=abc", { cookie: f.hero })).status).toBe(400);
  });
});
