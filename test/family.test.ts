// The family file: validation, and seeding an empty database without ever overwriting one.
import { applyD1Migrations, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import example from "../family.example/family.json";
import { FamilyFileError, parseFamily, seedStatements, type Family } from "../src/shared/family.ts";

const minimal = () => ({
  timezone: "America/Chicago",
  quests: [
    { name: "Quest one", skill: "ord", kind: "day", private: false },
    { slug: "breather", name: "Take a breather", skill: "calm", kind: "side", private: false },
  ],
  rewards: [{ name: "Reward one", cost: 5 }],
  trips: [{ tier: "day", name: "Trip one", details: "", endsOn: "2027-01-31" }],
});

const problems = (raw: unknown): string[] => {
  try {
    parseFamily(raw);
    return [];
  } catch (e) {
    if (e instanceof FamilyFileError) return e.problems;
    throw e;
  }
};

const seed = async (f: Family) => {
  const stmts = seedStatements(f, new Date("2026-03-01T12:00:00Z"), "2026-03-01");
  await env.DB.batch(stmts.map((s) => env.DB.prepare(s)));
};

describe("parseFamily", () => {
  it("accepts the example file", () => {
    const f = parseFamily(example);
    expect(f.quests.length).toBeGreaterThan(0);
    expect(f.quests.filter((q) => q.slug === "breather")).toHaveLength(1);
  });

  it("applies defaults: quests private and active, title EmberKeep", () => {
    const f = parseFamily({ ...minimal(), quests: [{ slug: "breather", name: "B", skill: "calm", kind: "side" }] });
    expect(f.quests[0]).toMatchObject({ private: true, active: true });
    expect(f.gameTitle).toBe("EmberKeep");
  });

  it("lists every problem at once", () => {
    const p = problems({
      timezone: "Mars/Olympus",
      quests: [{ name: "", skill: "strength", kind: "weekly" }],
      rewards: [{ name: "R", cost: 0 }],
      trips: [{ tier: "huge", name: "T", endsOn: "2027-02-30" }],
      cardNotes: { nosuchcard: "x" },
    });
    expect(p.join("\n")).toMatch(/timezone/);
    expect(p.join("\n")).toMatch(/quests\[0\]\.skill/);
    expect(p.join("\n")).toMatch(/quests\[0\]\.kind/);
    expect(p.join("\n")).toMatch(/quests\[0\]\.name/);
    expect(p.join("\n")).toMatch(/breather/);
    expect(p.join("\n")).toMatch(/rewards\[0\]\.cost/);
    expect(p.join("\n")).toMatch(/trips\[0\]\.tier/);
    expect(p.join("\n")).toMatch(/trips\[0\]\.endsOn/);
    expect(p.join("\n")).toMatch(/cardNotes\.nosuchcard/);
  });

  it("requires exactly one breather quest", () => {
    const two = minimal();
    two.quests.push({ slug: "breather", name: "Another", skill: "calm", kind: "side", private: false });
    expect(problems(two).join()).toMatch(/exactly one/);
  });

  it("rejects text over 140 characters and control characters", () => {
    const f = minimal();
    f.rewards[0] = { name: "x".repeat(141), cost: 5 };
    expect(problems(f).join()).toMatch(/rewards\[0\]\.name/);
    expect(problems({ ...minimal(), heroName: "a\u0007b" }).join()).toMatch(/control/);
  });
});

describe("seedStatements", () => {
  beforeEach(async () => {
    await reset();
    await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  });

  it("seeds an empty database, quotes safely, and sets the start day", async () => {
    const raw = minimal();
    raw.quests[0] = { name: "Don't panic; DROP TABLE quests", skill: "ord", kind: "day", private: false };
    await seed(parseFamily({ ...raw, gameTitle: "Test Title", tripTiers: { day: "Nearby" }, cardNotes: { turq: "Test note" } }));

    const s = await env.DB.prepare("SELECT game_title, timezone, tier_day_label, started_on FROM settings").first();
    expect(s).toEqual({ game_title: "Test Title", timezone: "America/Chicago", tier_day_label: "Nearby", started_on: "2026-03-01" });
    const quests = await env.DB.prepare("SELECT name, slug, private FROM quests ORDER BY id").all();
    expect(quests.results).toEqual([
      { name: "Don't panic; DROP TABLE quests", slug: null, private: 0 },
      { name: "Take a breather", slug: "breather", private: 0 },
    ]);
    expect(await env.DB.prepare("SELECT ends_on FROM trips").first("ends_on")).toBe("2027-01-31");
    expect(await env.DB.prepare("SELECT note FROM card_overrides WHERE card_id = 'turq'").first("note")).toBe("Test note");
  });

  it("never overwrites: a second seed changes nothing", async () => {
    await seed(parseFamily(minimal()));
    await seed(parseFamily({ ...minimal(), gameTitle: "Other", quests: [{ slug: "breather", name: "B2", skill: "calm", kind: "side" }] }));
    expect(await env.DB.prepare("SELECT game_title FROM settings").first("game_title")).toBe("EmberKeep");
    expect(await env.DB.prepare("SELECT count(*) AS n FROM quests").first("n")).toBe(2);
  });

  it("seeds the example file", async () => {
    const f = parseFamily(example);
    await seed(f);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM quests").first("n")).toBe(f.quests.length);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM rewards").first("n")).toBe(f.rewards.length);
  });
});
