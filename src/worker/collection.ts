// Reading cards, stickers, the board, trips and food notes (milestone 5). Queries are returned as
// statements so the state builder can batch them; the to* functions shape the rows.

import { CARD_ORDER, STARTER_CARD } from "../content/cards.ts";
import { privateMasteredLabel } from "../content/skills.ts";
import { QUEST_STICKER_PREFIX } from "../content/stickers.ts";
import { TRIP_TIERS, TRIP_TIER_IDS } from "../content/trips.ts";
import type { BoardSpot, CardText, CardsView, FoodNoteView, StickerView, TripView, TripsView } from "../shared/api.ts";
import { cardOffer, levelStickers, picksEarned, STEPS_PER_PICK, stepsToTrip, tripUnlocked } from "../shared/rules.ts";
import type { Settings, Totals } from "./game.ts";
import { isSkill } from "./game.ts";

type DB = D1Database;

const NOTE_LIMIT = 20;

// ---- Cards ---------------------------------------------------------------------------------

export const picksQuery = (db: DB) => db.prepare("SELECT card_id FROM card_picks ORDER BY pick_no");
export const overridesQuery = (db: DB) => db.prepare("SELECT card_id AS id, name, note FROM card_overrides ORDER BY card_id");

export const ownedCards = (pickRows: unknown[]): string[] => [STARTER_CARD, ...(pickRows as { card_id: string }[]).map((r) => r.card_id)];

export const toCards = (t: Totals, pickRows: unknown[], overrideRows: unknown[]): CardsView => {
  const owned = ownedCards(pickRows);
  const used = owned.length - 1;
  const allOwned = CARD_ORDER.every((id) => owned.includes(id));
  return {
    owned,
    offer: cardOffer(t.steps, used, owned),
    picksAvailable: allOwned ? 0 : Math.max(0, picksEarned(t.steps) - used),
    nextPickIn: allOwned ? null : STEPS_PER_PICK - (t.steps % STEPS_PER_PICK),
    overrides: overrideRows as CardText[],
  };
};

/** The name a family sees for a card: its override, or the built-in one. */
export const cardName = (id: string, builtIn: string, overrides: readonly CardText[]): string =>
  overrides.find((o) => o.id === id)?.name ?? builtIn;

// ---- Stickers ------------------------------------------------------------------------------

export const masteredQuery = (db: DB) =>
  db.prepare("SELECT id, name, skill, private FROM quests WHERE mastered_at IS NOT NULL ORDER BY mastered_at, id");

/**
 * Stickers the hero owns: one per level gained, then one per mastered quest. A mastered quest's
 * label follows the quest's CURRENT private flag (SPEC-REVIEW item 3): private shows its skill only.
 */
export const toStickers = (t: Totals, masteredRows: unknown[]): StickerView[] => [
  ...levelStickers(t.xp).map((s): StickerView => ({ id: s.id, label: s.label, mastered: false })),
  ...(masteredRows as { id: number; name: string; skill: string; private: number }[])
    .filter((q) => isSkill(q.skill))
    .map((q): StickerView => ({
      id: `${QUEST_STICKER_PREFIX}${q.id}`,
      label: q.private === 1 && isSkill(q.skill) ? privateMasteredLabel(q.skill) : q.name,
      mastered: true,
    })),
];

export const boardQuery = (db: DB) => db.prepare("SELECT sticker_id AS id, x, y, angle FROM board ORDER BY rowid");

/** Board spots for stickers the hero still owns. */
export const toBoard = (rows: unknown[], stickers: readonly StickerView[]): BoardSpot[] =>
  (rows as BoardSpot[]).filter((b) => stickers.some((s) => s.id === b.id));

// ---- Trips ---------------------------------------------------------------------------------

/** Active trips that haven't ended yet (a dated trip disappears the day after `ends_on`), with wishes. */
export const tripsQuery = (db: DB, day: string) =>
  db
    .prepare(
      `SELECT t.id, t.tier, t.name, t.details, t.ends_on, w.trip_id IS NOT NULL AS wished
       FROM trips t LEFT JOIN wishes w ON w.trip_id = t.id
       WHERE t.active = 1 AND (t.ends_on IS NULL OR t.ends_on >= ?) ORDER BY t.id`,
    )
    .bind(day);

type TripRow = { id: number; tier: string; name: string; details: string; ends_on: string | null; wished: number };

export const toTrips = (s: Settings, t: Totals, rows: unknown[]): TripsView => ({
  tiers: TRIP_TIER_IDS.map((id) => ({
    id,
    name: TRIP_TIERS[id].name,
    label: s.tierLabels[id],
    steps: TRIP_TIERS[id].steps,
    unlocked: tripUnlocked(id, t.steps),
    toGo: stepsToTrip(id, t.steps),
  })),
  trips: (rows as TripRow[])
    .filter((r) => (TRIP_TIER_IDS as string[]).includes(r.tier))
    .map((r): TripView => ({ id: r.id, tier: r.tier as TripView["tier"], name: r.name, details: r.details, endsOn: r.ends_on, wished: r.wished === 1 })),
});

// ---- Food field notes ----------------------------------------------------------------------

export const notesQuery = (db: DB) =>
  db.prepare(`SELECT id, food, did, notes, verdict, created_at AS at FROM food_notes ORDER BY created_at DESC, id DESC LIMIT ${NOTE_LIMIT}`);
export const toNotes = (rows: unknown[]): FoodNoteView[] => rows as FoodNoteView[];
