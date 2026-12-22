// Game rules (docs/SPEC.md section 4). Pure functions, no I/O. The server is the authority:
// it calls these with values it read from the database; the client never sends XP, embers,
// dates or roles.

import { CARD_ORDER } from "../content/cards.ts";
import { SKILL_IDS, type SkillId } from "../content/skills.ts";
import { levelSticker, type Sticker } from "../content/stickers.ts";
import { STORY_PARTS } from "../content/story.ts";
import { TRIP_TIERS, type TripTier } from "../content/trips.ts";

export type QuestKind = "day" | "school" | "side";
export type CompletionStatus = "sent" | "approved" | "returned";

// ---- Payouts -------------------------------------------------------------------------------

export const XP_PER_QUEST = 10;

/** What an approved completion pays. Stored on the completion at approval time. */
export const payout = (kind: QuestKind): { xp: number; embers: number } => ({
  xp: XP_PER_QUEST,
  embers: kind === "side" ? 3 : 2,
});

// ---- Levels and the dragon -----------------------------------------------------------------

/** XP needed to leave level n (n >= 1). */
export const xpToLeave = (n: number): number => 25 * n * (n + 1);

/** Skill level from total XP in that skill. Everyone starts at level 1. */
export const skillLevel = (xp: number): number => {
  let level = 1;
  while (xp >= xpToLeave(level)) level++;
  return level;
};

export type SkillXp = Readonly<Record<SkillId, number>>;

/** Levels gained across all five skills. */
export const levelsGained = (xp: SkillXp): number => SKILL_IDS.reduce((sum, s) => sum + skillLevel(xp[s]) - 1, 0);

/** 1 + the sum of (skill level - 1). */
export const totalLevel = (xp: SkillXp): number => 1 + levelsGained(xp);

export const STAGE_NAMES = ["Wyrmling", "Drake", "Guardian", "Ancient"] as const;
/** Total level at which each stage starts. */
export const STAGE_FROM = [1, 5, 16, 32] as const;
export type StageIndex = 0 | 1 | 2 | 3;

export const dragonStage = (total: number): StageIndex => (total >= 32 ? 3 : total >= 16 ? 2 : total >= 5 ? 1 : 0);

// ---- Stickers ------------------------------------------------------------------------------

/** One sticker per level gained, in order. Mastered-quest stickers are added by the caller. */
export const levelStickers = (xp: SkillXp): Sticker[] =>
  Array.from({ length: levelsGained(xp) }, (_, i) => levelSticker(i + 1));

// ---- Cards ---------------------------------------------------------------------------------

export const STEPS_PER_PICK = 6;
export const CARDS_OFFERED = 3;

/** Picks earned so far. Capped at the number of cards there are to pick. */
export const picksEarned = (steps: number): number => Math.min(Math.floor(steps / STEPS_PER_PICK), CARD_ORDER.length);

/**
 * The cards to choose from right now. Empty when no pick is available or every card is owned.
 * `owned` includes the starter card; `picksUsed` is the number of card_picks rows.
 */
export const cardOffer = (steps: number, picksUsed: number, owned: readonly string[]): string[] => {
  if (picksEarned(steps) - picksUsed < 1) return [];
  return CARD_ORDER.filter((id) => !owned.includes(id)).slice(0, CARDS_OFFERED);
};

// ---- Story and trips -----------------------------------------------------------------------

/** How many story parts are unlocked. */
export const storyPartsUnlocked = (steps: number): number => STORY_PARTS.filter((p) => steps >= p.steps).length;

export const tripUnlocked = (tier: TripTier, steps: number): boolean => steps >= TRIP_TIERS[tier].steps;

/** Steps still needed for a tier; 0 once unlocked. Steps are never spent. */
export const stepsToTrip = (tier: TripTier, steps: number): number => Math.max(0, TRIP_TIERS[tier].steps - steps);

// ---- Mastery -------------------------------------------------------------------------------

export const MASTERY_APPROVALS = 20;
export const canMaster = (approvals: number): boolean => approvals >= MASTERY_APPROVALS;

// ---- Embers --------------------------------------------------------------------------------

/** Embers paid minus the cost of claims. Never below zero. */
export const emberBalance = (paid: number, claimed: number): number => Math.max(0, paid - claimed);

/** Whether a reward can be claimed. A refusal changes nothing. */
export const canClaim = (balance: number, cost: number): boolean => cost > 0 && balance >= cost;

// ---- Days ----------------------------------------------------------------------------------

/** The hero's calendar day, YYYY-MM-DD, for an instant, in their IANA time zone. */
export const heroDay = (timeZone: string, at: Date): string => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

/** 0 = Sunday ... 6 = Saturday, for a YYYY-MM-DD day. */
export const weekday = (day: string): number => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)).getUTCDay();
};

/** School days are Monday to Friday, unless the family has switched on school break. */
export const isSchoolDay = (day: string, schoolBreak: boolean): boolean => {
  const wd = weekday(day);
  return !schoolBreak && wd >= 1 && wd <= 5;
};

/** Whether a quest of this kind is listed for the hero on this day. */
export const questListed = (kind: QuestKind, day: string, schoolBreak: boolean): boolean =>
  kind !== "school" || isSchoolDay(day, schoolBreak);

/**
 * One completion per quest per day, counting sent and approved. After a return, the quest can
 * be sent again. `today` holds the statuses of that quest's completions on the day.
 */
export const canSend = (today: readonly CompletionStatus[]): boolean => !today.some((s) => s === "sent" || s === "approved");

/** Days since the family started, counting the first day as day 1 (SPEC-REVIEW item 12). */
export const dayNumber = (startedOn: string, today: string): number =>
  Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startedOn}T00:00:00Z`)) / 86_400_000) + 1;
