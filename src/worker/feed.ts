// Reading the feed, messages and memes. Each reader lists the kinds or rows it may show, so a
// new kind stays hidden until someone decides who sees it (SPEC-REVIEW item 11).

import type { FeedEntry, MemeVerdict, MemeView, MessageView } from "../shared/api.ts";

type DB = D1Database;

/** Kinds grandparents may see. Quest and mastered entries also need the quest to be shared now. */
export const SHARED_KINDS = ["quest", "card", "story", "level", "stage", "trip_unlocked", "wish", "mastered"] as const;
/** Parents see everything a grandparent does, plus parents-only kinds. */
export const PARENT_KINDS = [...SHARED_KINDS, "link_replaced"] as const;

const FEED_LIMIT = 20;
const MEME_LIMIT = 10;
const MESSAGE_LIMIT = 20;

interface FeedRow { id: number; kind: string; body: string; ask: string; created_at: string }
const toEntry = (r: FeedRow): FeedEntry => ({ id: r.id, kind: r.kind, text: r.body, ask: r.ask, at: r.created_at });

const placeholders = (n: number) => Array.from({ length: n }, () => "?").join(", ");

/**
 * The feed for one audience. Entries about a quest are checked against the quest's CURRENT
 * private flag, so making a quest private hides its history too (docs/SPEC.md section 3).
 */
export const feedFor = (db: DB, audience: "parent" | "grandparent") => {
  const kinds: readonly string[] = audience === "parent" ? PARENT_KINDS : SHARED_KINDS;
  const privacy = audience === "parent" ? "" : "AND (f.quest_id IS NULL OR q.private = 0)";
  return db
    .prepare(
      `SELECT f.id, f.kind, f.body, f.ask, f.created_at FROM feed f LEFT JOIN quests q ON q.id = f.quest_id
       WHERE f.kind IN (${placeholders(kinds.length)}) ${privacy}
       ORDER BY f.created_at DESC, f.id DESC LIMIT ${FEED_LIMIT}`,
    )
    .bind(...kinds);
};
export const toFeed = (rows: unknown[]): FeedEntry[] => (rows as FeedRow[]).map(toEntry);

interface MemeRow { id: number; body: string; guess: string | null; guessed_by: string | null; verdict: MemeVerdict | null; created_at: string }
export const memesQuery = (db: DB) =>
  db.prepare(
    `SELECT m.id, m.body, m.guess, p.name AS guessed_by, m.verdict, m.created_at FROM memes m LEFT JOIN people p ON p.id = m.guessed_by
     ORDER BY m.created_at DESC, m.id DESC LIMIT ${MEME_LIMIT}`,
  );
export const toMemes = (rows: unknown[]): MemeView[] =>
  (rows as MemeRow[]).map((r) => ({ id: r.id, text: r.body, guess: r.guess, guessedBy: r.guessed_by, verdict: r.verdict, at: r.created_at }));

interface MessageRow { id: number; from_name: string; body: string; created_at: string }
const MESSAGE_SELECT = "SELECT m.id, p.name AS from_name, m.body, m.created_at FROM messages m JOIN people p ON p.id = m.person_id";
/** Every message, newest first: for the hero and for parents (HANDOFF milestone 4). */
export const allMessages = (db: DB) => db.prepare(`${MESSAGE_SELECT} ORDER BY m.created_at DESC, m.id DESC LIMIT ${MESSAGE_LIMIT}`);
/** Only what this person sent: a grandparent never reads the parents' messages. */
export const sentBy = (db: DB, personId: number) =>
  db.prepare(`${MESSAGE_SELECT} WHERE m.person_id = ? ORDER BY m.created_at DESC, m.id DESC LIMIT ${MESSAGE_LIMIT}`).bind(personId);
export const toMessages = (rows: unknown[]): MessageView[] =>
  (rows as MessageRow[]).map((r) => ({ id: r.id, from: r.from_name, text: r.body, at: r.created_at }));
