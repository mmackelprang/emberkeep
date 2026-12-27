// Reading the game from the database. XP, embers and steps are never stored as running totals:
// they are added up from completions and claims (docs/SPEC.md section 5).

import { SKIN_IDS, type SkinId } from "../content/dragon.ts";
import { SKILL_IDS, type SkillId } from "../content/skills.ts";
import type { TripTier } from "../content/trips.ts";
import type { ProgressView } from "../shared/api.ts";
import { DEFAULT_GAME_TITLE } from "../shared/defaults.ts";
import { dragonStage, emberBalance, heroDay, skillLevel, storyPartsUnlocked, totalLevel, xpToLeave, type SkillXp } from "../shared/rules.ts";

type DB = D1Database;

export interface Settings {
  seeded: boolean;
  rev: number;
  timezone: string;
  gameTitle: string;
  heroName: string;
  dragonName: string;
  dragonSkin: SkinId;
  schoolBreak: boolean;
  startedOn: string;
  /** The optional food field notes module (SPEC section 10), off by default. */
  foodNotes: boolean;
  tierLabels: Record<TripTier, string>;
}

interface SettingsRow {
  started_on: string; rev: number; timezone: string; game_title: string; hero_name: string; dragon_name: string; dragon_skin: string; school_break: number;
  food_notes: number; tier_day_label: string; tier_weekend_label: string; tier_big_label: string;
}

export const readSettings = async (db: DB): Promise<Settings> => {
  const r = await db.prepare("SELECT started_on, rev, timezone, game_title, hero_name, dragon_name, dragon_skin, school_break, food_notes, tier_day_label, tier_weekend_label, tier_big_label FROM settings WHERE id = 1").first<SettingsRow>();
  return {
    seeded: r !== null,
    rev: r?.rev ?? 0,
    timezone: r?.timezone ?? "UTC",
    gameTitle: r?.game_title ?? DEFAULT_GAME_TITLE,
    heroName: r?.hero_name ?? "Hero",
    dragonName: r?.dragon_name ?? "Vesper",
    dragonSkin: SKIN_IDS.find((s) => s === r?.dragon_skin) ?? "agate",
    schoolBreak: r?.school_break === 1,
    startedOn: r?.started_on ?? "",
    foodNotes: r?.food_notes === 1,
    tierLabels: { day: r?.tier_day_label ?? "", weekend: r?.tier_weekend_label ?? "", big: r?.tier_big_label ?? "" },
  };
};

export const today = (s: Settings, now = new Date()) => heroDay(s.timezone, now);

export interface Totals { xp: SkillXp; steps: number; embersPaid: number; claimed: number; balance: number }

export const readTotals = async (db: DB): Promise<Totals> => {
  const [bySkill, paid, claims] = await db.batch([
    db.prepare("SELECT skill, sum(xp) AS xp FROM completions WHERE status = 'approved' GROUP BY skill"),
    db.prepare("SELECT count(*) AS steps, coalesce(sum(embers), 0) AS embers FROM completions WHERE status = 'approved'"),
    db.prepare("SELECT coalesce(sum(cost), 0) AS claimed FROM claims"),
  ]);
  const xp = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Record<SkillId, number>;
  for (const row of (bySkill?.results ?? []) as { skill: string; xp: number }[]) if (row.skill in xp) xp[row.skill as SkillId] = row.xp;
  const p = (paid?.results[0] ?? { steps: 0, embers: 0 }) as { steps: number; embers: number };
  const claimed = ((claims?.results[0] ?? { claimed: 0 }) as { claimed: number }).claimed;
  return { xp, steps: p.steps, embersPaid: p.embers, claimed, balance: emberBalance(p.embers, claimed) };
};

export const progressView = (t: Totals): ProgressView => {
  const total = totalLevel(t.xp);
  return {
    skills: SKILL_IDS.map((id) => {
      const xp = t.xp[id], level = skillLevel(xp), floor = xpToLeave(level - 1);
      return { id, xp, level, into: xp - floor, span: xpToLeave(level) - floor };
    }),
    totalLevel: total,
    stage: dragonStage(total),
    steps: t.steps,
    storyUnlocked: storyPartsUnlocked(t.steps),
  };
};

/** Every change adds one to settings.rev in the same batch, so polling clients notice. */
export const bumpRev = (db: DB) => db.prepare("UPDATE settings SET rev = rev + 1 WHERE id = 1");

export const isSkill = (v: string): v is SkillId => (SKILL_IDS as string[]).includes(v);
