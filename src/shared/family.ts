// The family file (family/family.json, or family.example/family.json): validation and the SQL
// that seeds an empty database from it. Pure: no I/O. scripts/seed.mjs does the I/O.
// Quests, rewards and trips are family data, never code (docs/RULES.md).

import { cardById } from "../content/cards.ts";
import { SKILL_IDS, type SkillId } from "../content/skills.ts";
import { TRIP_TIER_IDS, type TripTier } from "../content/trips.ts";
import type { QuestKind } from "./rules.ts";

export interface FamilyQuest {
  name: string;
  skill: SkillId;
  kind: QuestKind;
  private: boolean;
  active: boolean;
  slug: "breather" | null;
}
export interface FamilyReward { name: string; cost: number }
export interface FamilyTrip { tier: TripTier; name: string; details: string; endsOn: string | null }

export interface Family {
  gameTitle: string;
  heroName: string;
  dragonName: string;
  timezone: string;
  quests: FamilyQuest[];
  rewards: FamilyReward[];
  tripTiers: Record<TripTier, string>;
  trips: FamilyTrip[];
  cardNames: Record<string, string>;
  cardNotes: Record<string, string>;
}

export class FamilyFileError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`family file has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
    this.name = "FamilyFileError";
    this.problems = problems;
  }
}

const KINDS: readonly QuestKind[] = ["day", "school", "side"];
// eslint-disable-next-line no-control-regex -- the point is to reject control characters
const CONTROL = /[\u0000-\u001f\u007f]/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export const isTimeZone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz.length > 0;
  } catch {
    return false;
  }
};

const isDay = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Validates parsed JSON. Throws FamilyFileError listing every problem. Ignores unknown keys ($comment, privateTerms). */
export const parseFamily = (raw: unknown): Family => {
  const problems: string[] = [];
  const obj = isRecord(raw) ? raw : (problems.push("the file must be a JSON object"), {});

  const text = (where: string, v: unknown, max: number, { optional = false, min = 1 } = {}): string => {
    if (v === undefined && optional) return "";
    if (typeof v !== "string") { problems.push(`${where} must be text`); return ""; }
    const t = v.trim();
    if (t.length < min || t.length > max) problems.push(`${where} must be ${min} to ${max} characters`);
    if (CONTROL.test(t)) problems.push(`${where} must not contain control characters`);
    return t;
  };
  const bool = (where: string, v: unknown, dflt: boolean): boolean => {
    if (v === undefined) return dflt;
    if (typeof v !== "boolean") { problems.push(`${where} must be true or false`); return dflt; }
    return v;
  };
  const list = (where: string, v: unknown, max: number): unknown[] => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) { problems.push(`${where} must be a list`); return []; }
    if (v.length > max) problems.push(`${where} may have at most ${max} entries`);
    return v;
  };

  const gameTitle = text("gameTitle", obj.gameTitle ?? "EmberKeep", 40);
  const heroName = text("heroName", obj.heroName ?? "Hero", 40);
  const dragonName = text("dragonName", obj.dragonName ?? "Vesper", 40);
  const timezone = text("timezone", obj.timezone ?? "UTC", 64);
  if (timezone && !isTimeZone(timezone)) problems.push(`timezone "${timezone}" is not an IANA time zone such as America/Chicago`);

  const quests = list("quests", obj.quests, 100).map((q, i): FamilyQuest => {
    const w = `quests[${i}]`;
    const r = isRecord(q) ? q : (problems.push(`${w} must be an object`), {});
    const skill = r.skill as SkillId;
    if (!SKILL_IDS.includes(skill)) problems.push(`${w}.skill must be one of ${SKILL_IDS.join(", ")}`);
    const kind = r.kind as QuestKind;
    if (!KINDS.includes(kind)) problems.push(`${w}.kind must be one of ${KINDS.join(", ")}`);
    if (r.slug !== undefined && r.slug !== "breather") problems.push(`${w}.slug may only be "breather"`);
    return {
      name: text(`${w}.name`, r.name, 140),
      skill,
      kind,
      private: bool(`${w}.private`, r.private, true),
      active: bool(`${w}.active`, r.active, true),
      slug: r.slug === "breather" ? "breather" : null,
    };
  });
  if (quests.length === 0) problems.push("quests must list at least one quest");
  const breathers = quests.filter((q) => q.slug === "breather").length;
  if (breathers !== 1) problems.push(`exactly one quest must have "slug": "breather" (found ${breathers})`);

  const rewards = list("rewards", obj.rewards, 100).map((x, i): FamilyReward => {
    const w = `rewards[${i}]`;
    const r = isRecord(x) ? x : (problems.push(`${w} must be an object`), {});
    const cost = r.cost;
    if (typeof cost !== "number" || !Number.isInteger(cost) || cost < 1 || cost > 999) problems.push(`${w}.cost must be a whole number from 1 to 999`);
    return { name: text(`${w}.name`, r.name, 140), cost: typeof cost === "number" ? cost : 0 };
  });

  const tiers = isRecord(obj.tripTiers) ? obj.tripTiers : obj.tripTiers === undefined ? {} : (problems.push("tripTiers must be an object"), {});
  const tripTiers = Object.fromEntries(TRIP_TIER_IDS.map((t) => [t, text(`tripTiers.${t}`, tiers[t], 60, { optional: true, min: 0 })])) as Record<TripTier, string>;

  const trips = list("trips", obj.trips, 200).map((x, i): FamilyTrip => {
    const w = `trips[${i}]`;
    const r = isRecord(x) ? x : (problems.push(`${w} must be an object`), {});
    const tier = r.tier as TripTier;
    if (!TRIP_TIER_IDS.includes(tier)) problems.push(`${w}.tier must be one of ${TRIP_TIER_IDS.join(", ")}`);
    let endsOn: string | null = null;
    if (r.endsOn !== undefined) {
      if (typeof r.endsOn !== "string" || !isDay(r.endsOn)) problems.push(`${w}.endsOn must be a date like 2027-02-14`);
      else endsOn = r.endsOn;
    }
    return { tier, name: text(`${w}.name`, r.name, 140), details: text(`${w}.details`, r.details, 140, { optional: true, min: 0 }), endsOn };
  });

  const overrides = (key: "cardNames" | "cardNotes", max: number): Record<string, string> => {
    const v = obj[key];
    if (v === undefined) return {};
    if (!isRecord(v)) { problems.push(`${key} must be an object of card id to text`); return {}; }
    return Object.fromEntries(Object.entries(v).map(([id, t]) => {
      if (!cardById(id)) problems.push(`${key}.${id}: there is no card with that id`);
      return [id, text(`${key}.${id}`, t, max)];
    }));
  };
  const cardNames = overrides("cardNames", 40);
  const cardNotes = overrides("cardNotes", 140);

  if (problems.length) throw new FamilyFileError(problems);
  return { gameTitle, heroName, dragonName, timezone, quests, rewards, tripTiers, trips, cardNames, cardNotes };
};

// ---- SQL -----------------------------------------------------------------------------------

const lit = (v: string | number | boolean | null): string =>
  v === null ? "NULL" : typeof v === "boolean" ? (v ? "1" : "0") : typeof v === "number" ? String(v) : `'${v.replaceAll("'", "''")}'`;

/** Every statement does nothing once settings exist, so seeding never overwrites a family. */
const ONLY_IF_EMPTY = "WHERE NOT EXISTS (SELECT 1 FROM settings)";

const insertRows = (table: string, cols: readonly string[], rows: readonly (readonly (string | number | boolean | null)[])[]): string[] =>
  rows.length === 0
    ? []
    : [`INSERT INTO ${table} (${cols.join(", ")}) SELECT * FROM (VALUES ${rows.map((r) => `(${r.map(lit).join(", ")})`).join(", ")}) ${ONLY_IF_EMPTY};`];

/**
 * SQL statements, one per line, that seed an empty database. `now` fixes created_at and the
 * start day (in the family's time zone). Settings go last: they mark the database as seeded.
 */
export const seedStatements = (f: Family, now: Date, startedOn: string): string[] => {
  const at = now.toISOString();
  const overrideIds = [...new Set([...Object.keys(f.cardNames), ...Object.keys(f.cardNotes)])];
  return [
    ...insertRows("quests", ["slug", "name", "skill", "kind", "private", "active", "created_at"],
      f.quests.map((q) => [q.slug, q.name, q.skill, q.kind, q.private, q.active, at])),
    ...insertRows("rewards", ["name", "cost"], f.rewards.map((r) => [r.name, r.cost])),
    ...insertRows("trips", ["tier", "name", "details", "ends_on"], f.trips.map((t) => [t.tier, t.name, t.details, t.endsOn])),
    ...insertRows("card_overrides", ["card_id", "name", "note"],
      overrideIds.map((id) => [id, f.cardNames[id] ?? null, f.cardNotes[id] ?? null])),
    `INSERT INTO settings (id, timezone, game_title, hero_name, dragon_name, tier_day_label, tier_weekend_label, tier_big_label, started_on) SELECT 1, ${[
      f.timezone, f.gameTitle, f.heroName, f.dragonName, f.tripTiers.day, f.tripTiers.weekend, f.tripTiers.big, startedOn,
    ].map(lit).join(", ")} ${ONLY_IF_EMPTY};`,
  ];
};
