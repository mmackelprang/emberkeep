// Every row of the test table in docs/SPEC.md section 4, plus the rules around it.
import { describe, expect, it } from "vitest";
import { CARD_ORDER, CARDS, STARTER_CARD } from "../src/content/cards.ts";
import type { SkillId } from "../src/content/skills.ts";
import {
  canClaim, canMaster, canSend, cardOffer, dayNumber, dragonStage, emberBalance, heroDay, isSchoolDay,
  levelStickers, payout, picksEarned, questListed, skillLevel, STAGE_NAMES, storyPartsUnlocked,
  stepsToTrip, totalLevel, tripUnlocked, type SkillXp,
} from "../src/shared/rules.ts";

const xp = (...v: [number, number, number, number, number]): SkillXp => {
  const ids: SkillId[] = ["vit", "ord", "lore", "calm", "heart"];
  return Object.fromEntries(ids.map((id, i) => [id, v[i]])) as SkillXp;
};
const stageName = (x: SkillXp) => STAGE_NAMES[dragonStage(totalLevel(x))];

describe("SPEC section 4 test table", () => {
  it.each([[0, 1], [49, 1], [50, 2], [149, 2], [150, 3], [300, 4], [500, 5]])("skill XP %i is level %i", (x, level) => {
    expect(skillLevel(x)).toBe(level);
  });

  it("all five skills at 50 XP: total level 6, stage Drake, 5 stickers", () => {
    const x = xp(50, 50, 50, 50, 50);
    expect(totalLevel(x)).toBe(6);
    expect(stageName(x)).toBe("Drake");
    expect(levelStickers(x)).toHaveLength(5);
  });

  it("four skills at 50 XP, one at 0: total level 5, stage Drake", () => {
    const x = xp(50, 50, 50, 50, 0);
    expect(totalLevel(x)).toBe(5);
    expect(stageName(x)).toBe("Drake");
  });

  it("three skills at 50 XP, two at 0: total level 4, stage Wyrmling", () => {
    const x = xp(50, 50, 50, 0, 0);
    expect(totalLevel(x)).toBe(4);
    expect(stageName(x)).toBe("Wyrmling");
  });

  it("steps 5, 6, 11, 12 earn 0, 1, 1, 2 picks", () => {
    expect([5, 6, 11, 12].map(picksEarned)).toEqual([0, 1, 1, 2]);
  });

  it("steps 102 or more: 17 picks, all 18 cards owned, no further picks offered", () => {
    expect(picksEarned(102)).toBe(17);
    expect(picksEarned(500)).toBe(17);
    const owned = [STARTER_CARD, ...CARD_ORDER];
    expect(owned).toHaveLength(18);
    expect(new Set(owned).size).toBe(CARDS.length);
    expect(cardOffer(102, 17, owned)).toEqual([]);
    expect(cardOffer(1000, 17, owned)).toEqual([]);
  });

  it("steps 119 and 120: day trip locked, then unlocked", () => {
    expect(tripUnlocked("day", 119)).toBe(false);
    expect(tripUnlocked("day", 120)).toBe(true);
  });

  it("balance 14, reward costs 15: refused, balance still 14", () => {
    const balance = emberBalance(14, 0);
    expect(canClaim(balance, 15)).toBe(false);
    expect(balance).toBe(14);
  });

  it("quest sent 11:30 pm in Los Angeles (2:30 am in New York) belongs to the Los Angeles day", () => {
    const sent = new Date("2026-03-11T06:30:00Z"); // 23:30 PDT on the 10th, 02:30 EDT on the 11th
    expect(heroDay("America/Los_Angeles", sent)).toBe("2026-03-10");
    expect(heroDay("America/New_York", sent)).toBe("2026-03-11");
  });

  it("a school quest on a Saturday, or during school break, is not listed", () => {
    expect(questListed("school", "2026-03-14", false)).toBe(false); // Saturday
    expect(questListed("school", "2026-03-16", true)).toBe(false); // Monday, on break
    expect(questListed("school", "2026-03-16", false)).toBe(true);
    expect(questListed("day", "2026-03-14", true)).toBe(true);
    expect(questListed("side", "2026-03-14", true)).toBe(true);
  });
});

describe("other rules", () => {
  it("pays 10 XP, and 2 embers for day and school quests, 3 for side quests", () => {
    expect(payout("day")).toEqual({ xp: 10, embers: 2 });
    expect(payout("school")).toEqual({ xp: 10, embers: 2 });
    expect(payout("side")).toEqual({ xp: 10, embers: 3 });
  });

  it("stages start at total levels 1, 5, 16 and 32", () => {
    expect([1, 4, 5, 15, 16, 31, 32, 99].map(dragonStage)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it("offers the next three unowned cards in the fixed order, only when a pick is free", () => {
    expect(cardOffer(5, 0, [STARTER_CARD])).toEqual([]);
    expect(cardOffer(6, 0, [STARTER_CARD])).toEqual(CARD_ORDER.slice(0, 3));
    expect(cardOffer(12, 1, [STARTER_CARD, "amethyst"])).toEqual(["turq", "dpquartz", "fireagate"]);
    expect(cardOffer(12, 2, [STARTER_CARD, "turq", "amethyst"])).toEqual([]);
  });

  it("keeps giving a sticker for every level after the written list runs out", () => {
    const stickers = levelStickers(xp(5000, 5000, 5000, 5000, 5000)); // level 14 each: 65 levels gained
    expect(stickers).toHaveLength(65);
    expect(new Set(stickers.map((s) => s.id)).size).toBe(65);
    expect(stickers[12]?.id).toBe("level:13");
  });

  it("unlocks story parts at 5, 20, 45, 80 and 120 steps", () => {
    expect([4, 5, 19, 20, 45, 80, 119, 120, 999].map(storyPartsUnlocked)).toEqual([0, 1, 1, 2, 3, 4, 4, 5, 5]);
  });

  it("trip tiers unlock at 120, 240 and 480 steps, and steps are never spent", () => {
    expect(tripUnlocked("weekend", 239)).toBe(false);
    expect(tripUnlocked("weekend", 240)).toBe(true);
    expect(tripUnlocked("big", 480)).toBe(true);
    expect(stepsToTrip("big", 100)).toBe(380);
    expect(stepsToTrip("day", 500)).toBe(0);
  });

  it("allows mastery at 20 approvals", () => {
    expect(canMaster(19)).toBe(false);
    expect(canMaster(20)).toBe(true);
  });

  it("never shows a negative ember balance", () => {
    expect(emberBalance(10, 25)).toBe(0);
    expect(canClaim(15, 15)).toBe(true);
  });

  it("allows one completion per quest per day, again after a return", () => {
    expect(canSend([])).toBe(true);
    expect(canSend(["sent"])).toBe(false);
    expect(canSend(["approved"])).toBe(false);
    expect(canSend(["returned"])).toBe(true);
    expect(canSend(["returned", "sent"])).toBe(false);
  });

  it("knows Monday to Friday are school days unless on break", () => {
    expect(isSchoolDay("2026-03-13", false)).toBe(true); // Friday
    expect(isSchoolDay("2026-03-15", false)).toBe(false); // Sunday
  });

  it("counts the first day as day 1", () => {
    expect(dayNumber("2026-03-01", "2026-03-01")).toBe(1);
    expect(dayNumber("2026-03-01", "2026-04-01")).toBe(32);
  });
});
