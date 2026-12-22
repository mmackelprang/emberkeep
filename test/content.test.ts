// Content integrity: unique ids, and nothing missing or dangling.
import { describe, expect, it } from "vitest";
import { CARD_ORDER, CARDS, MINERAL_ART, STARTER_CARD, cardById } from "../src/content/cards.ts";
import { SKIN_IDS, SKINS } from "../src/content/dragon.ts";
import { SKILL_IDS } from "../src/content/skills.ts";
import { LEVEL_STICKERS, QUEST_STICKER_PREFIX } from "../src/content/stickers.ts";
import { CHAPTERS, STORY_PARTS } from "../src/content/story.ts";
import { DRAGON_LINES } from "../src/content/voice.ts";

const dupes = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe("cards", () => {
  it("have unique ids", () => {
    expect(dupes(CARDS.map((c) => c.id))).toEqual([]);
  });

  it("are all offered exactly once, except the starter, and the order names no missing card", () => {
    expect(dupes([...CARD_ORDER])).toEqual([]);
    expect(CARD_ORDER.filter((id) => !cardById(id))).toEqual([]);
    expect(CARD_ORDER).not.toContain(STARTER_CARD);
    const offered = new Set([STARTER_CARD, ...CARD_ORDER]);
    expect(CARDS.filter((c) => !offered.has(c.id)).map((c) => c.id)).toEqual([]);
  });

  it("has a dragon card for every skin, and art for every mineral", () => {
    for (const skin of SKIN_IDS) expect(CARDS.find((c) => c.skin === skin)?.kind).toBe("dragon");
    for (const c of CARDS.filter((c) => c.kind === "mineral")) expect(MINERAL_ART[c.id]).toMatch(/^<(g|path) /);
    expect(cardById(STARTER_CARD)?.skin).toBe("agate");
  });

  it("keep names and notes short", () => {
    for (const c of CARDS) {
      expect(c.name.length).toBeLessThanOrEqual(40);
      expect(c.note.length).toBeLessThanOrEqual(140);
    }
  });

  it("names a real skin on every dragon card", () => {
    for (const c of CARDS.filter((c) => c.kind === "dragon")) expect(c.skin && SKINS[c.skin]).toBeTruthy();
  });
});

describe("stickers", () => {
  it("have unique ids that can't collide with quest or level stickers", () => {
    const ids = LEVEL_STICKERS.map((s) => s.id);
    expect(dupes(ids)).toEqual([]);
    expect(ids.filter((id) => id.startsWith(QUEST_STICKER_PREFIX) || id.startsWith("level:"))).toEqual([]);
  });
});

describe("story", () => {
  it("unlocks in strictly increasing steps, with unique titles", () => {
    const steps = STORY_PARTS.map((p) => p.steps);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(dupes(steps.map(String))).toEqual([]);
    expect(dupes(STORY_PARTS.map((p) => p.title))).toEqual([]);
    expect(CHAPTERS.length).toBeGreaterThanOrEqual(1);
  });
});

describe("voice and skills", () => {
  it("has dragon lines and five skills", () => {
    expect(DRAGON_LINES.length).toBeGreaterThan(0);
    expect(SKILL_IDS).toEqual(["vit", "ord", "lore", "calm", "heart"]);
  });
});
