// GET /api/state: everything this person's screens need, built separately for each role from an
// allowlist. Never build one response and delete fields (docs/SPEC.md section 3).
// ETag = person + rev + the hero's day, so screens also refresh at the hero's midnight.

import type { GrandparentState, HeroQuest, HeroState, Me, ParentState, StateResponse } from "../../shared/api.ts";
import { isSkill, progressView, readSettings, readTotals, today, type Settings, type Totals } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { canSend, dayNumber, payout, questListed, type QuestKind } from "../../shared/rules.ts";
import { boardQuery, masteredQuery, notesQuery, overridesQuery, picksQuery, toBoard, toCards, toNotes, toStickers, toTrips, tripsQuery } from "../collection.ts";
import { allMessages, feedFor, memesQuery, grandparentMessages, toFeed, toMemes, toMessages } from "../feed.ts";

type DB = D1Database;

const heroState = async (db: DB, me: Me, s: Settings, t: Totals, day: string): Promise<HeroState> => {
  const [quests, rewards, claims, picks, messages, memes, overrides, mastered, board, trips, notes] = await db.batch([
    db.prepare(
      `SELECT q.id, q.name, q.skill, q.kind, q.slug,
        (SELECT c.status FROM completions c WHERE c.quest_id = q.id AND c.day = ? AND c.status <> 'returned' LIMIT 1) AS today
       FROM quests q WHERE q.active = 1 AND q.mastered_at IS NULL ORDER BY q.id`,
    ).bind(day),
    db.prepare("SELECT id, name, cost FROM rewards WHERE active = 1 ORDER BY cost, id"),
    db.prepare("SELECT id, name FROM claims WHERE given_at IS NULL ORDER BY id"),
    picksQuery(db),
    allMessages(db),
    memesQuery(db),
    overridesQuery(db),
    masteredQuery(db),
    boardQuery(db),
    tripsQuery(db, day),
    notesQuery(db),
  ]);
  const stickers = toStickers(t, mastered?.results ?? []);
  type QRow = { id: number; name: string; skill: string; kind: QuestKind; slug: string | null; today: "sent" | "approved" | null };
  const rows = (quests?.results ?? []) as QRow[];
  const listed = rows.filter((q) => isSkill(q.skill) && questListed(q.kind, day, s.schoolBreak));
  const breather = rows.find((q) => q.slug === "breather");
  return {
    role: "hero",
    me,
    title: s.gameTitle,
    heroName: s.heroName,
    dragonName: s.dragonName,
    dragonSkin: s.dragonSkin,
    day,
    progress: progressView(t),
    embers: t.balance,
    quests: listed.map((q): HeroQuest => ({ id: q.id, name: q.name, skill: q.skill as HeroQuest["skill"], kind: q.kind, embers: payout(q.kind).embers, today: q.today })),
    breatherQuest: breather !== undefined && canSend(breather.today ? [breather.today] : []),
    rewards: (rewards?.results ?? []) as HeroState["rewards"],
    claimsWaiting: (claims?.results ?? []) as HeroState["claimsWaiting"],
    cards: toCards(t, picks?.results ?? [], overrides?.results ?? []),
    stickers,
    board: toBoard(board?.results ?? [], stickers),
    trips: toTrips(s, t, trips?.results ?? []),
    notes: s.foodNotes ? toNotes(notes?.results ?? []) : null,
    messages: toMessages(messages?.results ?? []),
    memes: toMemes(memes?.results ?? []),
  };
};

const parentState = async (db: DB, me: Me, s: Settings, t: Totals, day: string): Promise<ParentState> => {
  const [waiting, claims, quests, rewards, feed, messages, memes, picks, overrides, trips, notes] = await db.batch([
    db.prepare("SELECT c.id, q.name AS questName, q.skill, c.day FROM completions c JOIN quests q ON q.id = c.quest_id WHERE c.status = 'sent' ORDER BY c.sent_at, c.id"),
    db.prepare("SELECT id, name, claimed_at AS claimedAt FROM claims WHERE given_at IS NULL ORDER BY id"),
    db.prepare(
      `SELECT q.id, q.name, q.skill, q.kind, q.private, q.active, q.mastered_at IS NOT NULL AS mastered, q.slug = 'breather' AS breather,
        (SELECT count(*) FROM completions c WHERE c.quest_id = q.id AND c.status = 'approved') AS approvals
       FROM quests q ORDER BY q.mastered_at IS NOT NULL, q.id`,
    ),
    db.prepare("SELECT id, name, cost FROM rewards WHERE active = 1 ORDER BY cost, id"),
    feedFor(db, "parent"),
    allMessages(db),
    memesQuery(db),
    picksQuery(db),
    overridesQuery(db),
    tripsQuery(db, day),
    notesQuery(db),
  ]);
  type W = { id: number; questName: string; skill: string; day: string };
  type Q = { id: number; name: string; skill: string; kind: QuestKind; private: number; active: number; mastered: number; breather: number | null; approvals: number };
  return {
    role: "parent",
    me,
    title: s.gameTitle,
    dragonSkin: s.dragonSkin,
    settings: {
      seeded: s.seeded, gameTitle: s.gameTitle, heroName: s.heroName, dragonName: s.dragonName, timezone: s.timezone, schoolBreak: s.schoolBreak,
      foodNotes: s.foodNotes, tierLabels: s.tierLabels,
    },
    day,
    progress: progressView(t),
    embers: t.balance,
    waiting: ((waiting?.results ?? []) as W[]).filter((w) => isSkill(w.skill)).map((w) => ({ ...w, skill: w.skill as HeroQuest["skill"], today: w.day === day })),
    claimsToGive: (claims?.results ?? []) as ParentState["claimsToGive"],
    quests: ((quests?.results ?? []) as Q[]).filter((q) => isSkill(q.skill)).map((q) => ({
      id: q.id, name: q.name, skill: q.skill as HeroQuest["skill"], kind: q.kind, private: q.private === 1, active: q.active === 1,
      approvals: q.approvals, mastered: q.mastered === 1, breather: q.breather === 1,
    })),
    rewards: (rewards?.results ?? []) as ParentState["rewards"],
    feed: toFeed(feed?.results ?? []),
    messages: toMessages(messages?.results ?? []),
    memes: toMemes(memes?.results ?? []),
    cards: toCards(t, picks?.results ?? [], overrides?.results ?? []),
    trips: toTrips(s, t, trips?.results ?? []),
    notes: s.foodNotes ? toNotes(notes?.results ?? []) : null,
  };
};

// Grandparents: progress, shared feed entries, memes and the grandparents' messages. No quest list, ever,
// and never food notes (docs/SPEC.md section 2).
const grandparentState = async (db: DB, me: Me, s: Settings, t: Totals, day: string): Promise<GrandparentState> => {
  const [feed, memes, messages, trips] = await db.batch([feedFor(db, "grandparent"), memesQuery(db), grandparentMessages(db), tripsQuery(db, day)]);
  return {
    role: "grandparent",
    me,
    title: s.gameTitle,
    heroName: s.heroName,
    dragonName: s.dragonName,
    dragonSkin: s.dragonSkin,
    dayNumber: s.startedOn ? Math.max(1, dayNumber(s.startedOn, day)) : 1,
    progress: progressView(t),
    feed: toFeed(feed?.results ?? []),
    memes: toMemes(memes?.results ?? []),
    messages: toMessages(messages?.results ?? []),
    trips: toTrips(s, t, trips?.results ?? []),
  };
};

export const stateRoutes: RouteDef[] = [
  {
    method: "GET",
    path: "/state",
    access: "signed-in",
    handler: async (c) => {
      const person = c.get("person");
      if (!person) throw new Error("guard let a signed-out request through");
      const s = await readSettings(c.env.DB);
      const day = today(s);
      const etag = `"${person.id}-${s.rev}-${day}"`;
      if (c.req.header("If-None-Match") === etag) {
        c.header("ETag", etag);
        return c.body(null, 304);
      }
      const me: Me = { id: person.id, name: person.name, role: person.role };
      const t = await readTotals(c.env.DB);
      const body: StateResponse =
        person.role === "hero" ? await heroState(c.env.DB, me, s, t, day)
        : person.role === "parent" ? await parentState(c.env.DB, me, s, t, day)
        : await grandparentState(c.env.DB, me, s, t, day);
      c.header("ETag", etag);
      return c.json(body);
    },
  },
];
