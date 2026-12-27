// Milestone 5: cards, dragon switching, the sticker board, trips, the wish list and food notes.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { CARD_ORDER } from "../src/content/cards.ts";
import type { GrandparentState, HeroState, ParentState, StateResponse } from "../src/shared/api.ts";
import { call, family, json } from "./helpers.ts";

let f: Awaited<ReturnType<typeof family>>;
beforeEach(async () => {
  f = await family();
});

const state = async <T extends StateResponse>(cookie: string) => json<T>(await call("GET", "/api/state", { cookie }));

let day = 0;
/** Adds approved completions straight to the database: n steps of 10 XP in one skill. */
const approve = async (n: number, questId = 2, skill = "heart") => {
  for (let i = 0; i < n; i++) {
    day++;
    const d = new Date(Date.UTC(2020, 0, 1) + day * 86_400_000).toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO completions (quest_id, day, status, skill, xp, embers, sent_at, decided_at) VALUES (?, ?, 'approved', ?, 10, 3, 'x', 'x')")
      .bind(questId, d, skill)
      .run();
  }
};
const count = async (sql: string) => (await env.DB.prepare(sql).first<number>("n")) ?? 0;

describe("cards", () => {
  it("offers nothing before six steps, then the next three in the fixed order", async () => {
    await approve(5);
    let s = await state<HeroState>(f.hero);
    expect(s.cards).toMatchObject({ owned: ["agate"], offer: [], picksAvailable: 0, nextPickIn: 1 });
    expect((await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: CARD_ORDER[0] } })).status).toBe(409);
    await approve(1);
    s = await state<HeroState>(f.hero);
    expect(s.cards).toMatchObject({ offer: CARD_ORDER.slice(0, 3), picksAvailable: 1, nextPickIn: 6 });
  });

  it("picks one of the offered cards, records it for the feed, and then has no pick left", async () => {
    await approve(6);
    const res = await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "turq" } });
    expect(res.status).toBe(200);
    expect((await json<{ message: string }>(res)).message).toBe("Turquoise joined your collection.");
    const s = await state<HeroState>(f.hero);
    expect(s.cards).toMatchObject({ owned: ["agate", "turq"], offer: [], picksAvailable: 0 });
    const gp = await state<GrandparentState>(f.grandparent);
    expect(gp.feed.map((e) => e.text)).toContain("Collected the Turquoise card");
    expect((await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "amethyst" } })).status).toBe(409);
  });

  it("refuses a card that isn't offered", async () => {
    await approve(6);
    const res = await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "opal" } });
    expect([res.status, (await json<{ error: string }>(res)).error]).toEqual([409, "not_offered"]);
    expect((await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "nonsense" } })).status).toBe(409);
    expect((await call("POST", "/api/cards", { cookie: f.hero, body: {} })).status).toBe(400);
  });

  it("can't exceed the picks earned, even with two tabs open", async () => {
    await approve(6);
    const results = await Promise.all(["turq", "amethyst", "dpquartz", "turq"].map((cardId) => call("POST", "/api/cards", { cookie: f.hero, body: { cardId } })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await count("SELECT count(*) AS n FROM card_picks")).toBe(1);
    expect(await count("SELECT count(*) AS n FROM feed WHERE kind = 'card'")).toBe(1);
  });

  it("uses the family's own card name in the message and the feed", async () => {
    await env.DB.prepare("INSERT INTO card_overrides (card_id, name, note) VALUES ('turq', 'Local blue rock', NULL)").run();
    await approve(6);
    await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "turq" } });
    expect(await env.DB.prepare("SELECT body FROM feed WHERE kind = 'card'").first("body")).toBe("Collected the Local blue rock card");
    expect((await state<HeroState>(f.hero)).cards.overrides).toEqual([{ id: "turq", name: "Local blue rock", note: null }]);
  });

  it("offers nothing more once every card is owned", async () => {
    await approve(110);
    for (const [i, id] of CARD_ORDER.entries()) await env.DB.prepare("INSERT INTO card_picks (pick_no, card_id, picked_at) VALUES (?, ?, 'x')").bind(i + 1, id).run();
    expect((await state<HeroState>(f.hero)).cards).toMatchObject({ offer: [], picksAvailable: 0, nextPickIn: null });
  });

  it("lets parents see the collection, read-only", async () => {
    await approve(6);
    await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "turq" } });
    expect((await state<ParentState>(f.parentA)).cards.owned).toEqual(["agate", "turq"]);
  });
});

describe("switching dragon", () => {
  it("only to a dragon the hero owns, and everyone sees the change", async () => {
    expect((await call("PUT", "/api/dragon", { cookie: f.hero, body: { skin: "amethyst" } })).status).toBe(409);
    expect((await call("PUT", "/api/dragon", { cookie: f.hero, body: { skin: "plaid" } })).status).toBe(400);
    await approve(12);
    await call("POST", "/api/cards", { cookie: f.hero, body: { cardId: "amethyst" } });
    expect((await call("PUT", "/api/dragon", { cookie: f.hero, body: { skin: "amethyst" } })).status).toBe(200);
    expect((await state<HeroState>(f.hero)).dragonSkin).toBe("amethyst");
    expect((await state<GrandparentState>(f.grandparent)).dragonSkin).toBe("amethyst");
    expect((await call("PUT", "/api/dragon", { cookie: f.hero, body: { skin: "agate" } })).status).toBe(200);
  });
});

describe("the sticker board", () => {
  it("holds only stickers the hero owns, in range, once each", async () => {
    const put = (stickers: unknown) => call("PUT", "/api/board", { cookie: f.hero, body: { stickers } });
    expect((await put([{ id: "goose", x: 50, y: 50, angle: 0 }])).status).toBe(400);
    await approve(5); // Heart reaches level 2: the first sticker
    expect((await state<HeroState>(f.hero)).stickers).toEqual([{ id: "goose", label: "Unlicensed goose", mastered: false }]);
    expect((await put([{ id: "goose", x: 120, y: 50, angle: 0 }])).status).toBe(400);
    expect((await put([{ id: "goose", x: 50, y: 50 }, { id: "goose", x: 10, y: 10 }])).status).toBe(400);
    expect((await put("goose")).status).toBe(400);
    expect((await put([{ id: "goose", x: 40.123, y: 55, angle: -8 }])).status).toBe(200);
    expect((await state<HeroState>(f.hero)).board).toEqual([{ id: "goose", x: 40.12, y: 55, angle: -8 }]);
    expect((await put([])).status).toBe(200);
    expect((await state<HeroState>(f.hero)).board).toEqual([]);
  });

  it("names a mastered quest's sticker by its current private flag", async () => {
    await approve(20, 1, "ord");
    expect((await call("POST", "/api/quests/1/master", { cookie: f.parentA })).status).toBe(200);
    const label = async () => (await state<HeroState>(f.hero)).stickers.find((s) => s.mastered);
    expect(await label()).toEqual({ id: "quest:1", label: "Daily quest", mastered: true });
    await env.DB.prepare("UPDATE quests SET private = 1 WHERE id = 1").run();
    expect(await label()).toEqual({ id: "quest:1", label: "Order habit", mastered: true });
    expect((await call("PUT", "/api/board", { cookie: f.hero, body: { stickers: [{ id: "quest:1", x: 30, y: 30, angle: 0 }] } })).status).toBe(200);
  });

  it("is never sent to parents or grandparents", async () => {
    await approve(5);
    expect(await state(f.parentA)).not.toHaveProperty("board");
    expect(await state(f.grandparent)).not.toHaveProperty("stickers");
  });
});

describe("trips", () => {
  it("parents and grandparents edit the list; everyone sees it", async () => {
    expect((await call("POST", "/api/trips", { cookie: f.grandparent, body: { tier: "day", name: "Aquarium", details: "The big tank" } })).status).toBe(200);
    expect((await call("POST", "/api/trips", { cookie: f.parentA, body: { tier: "big", name: "Mountains" } })).status).toBe(200);
    const hero = await state<HeroState>(f.hero);
    expect(hero.trips.trips.map((t) => [t.tier, t.name, t.details])).toEqual([["day", "Aquarium", "The big tank"], ["big", "Mountains", ""]]);
    const id = hero.trips.trips[0]?.id;
    expect((await call("DELETE", `/api/trips/${id}`, { cookie: f.parentA })).status).toBe(200);
    expect((await call("DELETE", `/api/trips/${id}`, { cookie: f.parentA })).status).toBe(404);
    expect((await state<GrandparentState>(f.grandparent)).trips.trips.map((t) => t.name)).toEqual(["Mountains"]);
  });

  it("hides a dated trip after its date passes", async () => {
    const add = (name: string, endsOn: string) => call("POST", "/api/trips", { cookie: f.parentA, body: { tier: "day", name, endsOn } });
    const today = (await state<HeroState>(f.hero)).day;
    expect((await add("Past fair", "2000-01-01")).status).toBe(200);
    expect((await add("Today's fair", today)).status).toBe(200);
    expect((await add("Future fair", "2999-12-31")).status).toBe(200);
    expect((await state<HeroState>(f.hero)).trips.trips.map((t) => t.name)).toEqual(["Today's fair", "Future fair"]);
    expect((await add("Bad date", "2027-02-30")).status).toBe(400);
    expect((await add("Bad date", "next week")).status).toBe(400);
  });

  it("shows each trip size's progress and the family's label", async () => {
    await approve(130);
    await call("PATCH", "/api/settings", { cookie: f.parentA, body: { tierLabels: { day: "Close to home" } } });
    const tiers = (await state<HeroState>(f.hero)).trips.tiers;
    expect(tiers.map((t) => [t.id, t.label, t.unlocked, t.toGo])).toEqual([["day", "Close to home", true, 0], ["weekend", "", false, 110], ["big", "", false, 350]]);
    expect((await call("PATCH", "/api/settings", { cookie: f.parentA, body: { tierLabels: { tiny: "x" } } })).status).toBe(400);
  });
});

describe("the wish list", () => {
  it("the hero edits it; parents and grandparents see it, with one feed entry per wish", async () => {
    await call("POST", "/api/trips", { cookie: f.parentA, body: { tier: "day", name: "Aquarium" } });
    const id = (await state<HeroState>(f.hero)).trips.trips[0]?.id;
    const results = await Promise.all([1, 2, 3].map(() => call("PUT", `/api/wishes/${id}`, { cookie: f.hero })));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await state<ParentState>(f.parentA)).trips.trips[0]?.wished).toBe(true);
    const gp = await state<GrandparentState>(f.grandparent);
    expect(gp.trips.trips[0]?.wished).toBe(true);
    expect(gp.feed.filter((e) => e.kind === "wish").map((e) => [e.text, e.ask])).toEqual([['Added "Aquarium" to the wish list', 'Why did you pick "Aquarium"?']]);
    expect((await call("DELETE", `/api/wishes/${id}`, { cookie: f.hero })).status).toBe(200);
    expect((await state<HeroState>(f.hero)).trips.trips[0]?.wished).toBe(false);
  });

  it("can't wish for a removed trip, and removing a trip takes it off the wish list", async () => {
    await call("POST", "/api/trips", { cookie: f.parentA, body: { tier: "day", name: "Aquarium" } });
    const id = (await state<HeroState>(f.hero)).trips.trips[0]?.id;
    await call("PUT", `/api/wishes/${id}`, { cookie: f.hero });
    await call("DELETE", `/api/trips/${id}`, { cookie: f.grandparent });
    expect(await count("SELECT count(*) AS n FROM wishes")).toBe(0);
    expect((await call("PUT", `/api/wishes/${id}`, { cookie: f.hero })).status).toBe(404);
  });
});

describe("food field notes", () => {
  const note = { food: "Snap pea", did: "smelled", notes: "Crunchy. Suspiciously green.", verdict: "suspicious" };

  it("don't exist while the module is off, which is the default", async () => {
    const res = await call("POST", "/api/notes", { cookie: f.hero, body: note });
    expect([res.status, (await json<{ error: string }>(res)).error]).toEqual([404, "not_found"]);
    expect((await state<HeroState>(f.hero)).notes).toBeNull();
    expect((await state<ParentState>(f.parentA)).notes).toBeNull();
  });

  it("the hero writes them, parents read them, grandparents never see them, and they earn nothing", async () => {
    await call("PATCH", "/api/settings", { cookie: f.parentA, body: { foodNotes: true } });
    expect((await state<ParentState>(f.parentA)).settings.foodNotes).toBe(true);
    const before = JSON.stringify((await state<HeroState>(f.hero)).progress);
    expect((await call("POST", "/api/notes", { cookie: f.hero, body: note })).status).toBe(200);
    expect((await state<HeroState>(f.hero)).notes?.map((n) => [n.food, n.did, n.verdict])).toEqual([["Snap pea", "smelled", "suspicious"]]);
    expect((await state<ParentState>(f.parentA)).notes?.[0]?.notes).toBe("Crunchy. Suspiciously green.");
    expect(JSON.stringify((await state<HeroState>(f.hero)).progress)).toBe(before);
    expect(await count("SELECT count(*) AS n FROM feed")).toBe(0);
    const gp = JSON.stringify(await state<GrandparentState>(f.grandparent));
    expect(gp).not.toContain("Snap pea");
    expect(gp).not.toContain("notes");
  });

  it("checks what's sent", async () => {
    await call("PATCH", "/api/settings", { cookie: f.parentA, body: { foodNotes: true } });
    expect((await call("POST", "/api/notes", { cookie: f.hero, body: { ...note, did: "ate" } })).status).toBe(400);
    expect((await call("POST", "/api/notes", { cookie: f.hero, body: { ...note, grams: 5 } })).status).toBe(400);
    expect((await call("POST", "/api/notes", { cookie: f.hero, body: { ...note, notes: undefined } })).status).toBe(200);
  });
});
