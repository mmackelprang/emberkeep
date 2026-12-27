// The hero's collection: picking cards, switching dragon, and the sticker board (milestone 5).

import { CARD_ORDER, cardById } from "../../content/cards.ts";
import { SKIN_IDS } from "../../content/dragon.ts";
import { ASK } from "../../content/voice.ts";
import type { OkResponse } from "../../shared/api.ts";
import { STEPS_PER_PICK } from "../../shared/rules.ts";
import { cardName, masteredQuery, overridesQuery, picksQuery, toCards, toStickers } from "../collection.ts";
import { fail } from "../errors.ts";
import { bumpRev, readTotals } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { BadRequest, oneOf, onlyKeys, readBody, text } from "../validate.ts";

/** Picks earned, worked out inside SQL so a stale reading can't over-pick: floor(steps / 6), capped. */
const EARNED_SQL = `min((SELECT count(*) FROM completions WHERE status = 'approved') / ${STEPS_PER_PICK}, ${CARD_ORDER.length})`;
const BOARD_MAX = 400;

const num = (v: unknown, what: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new BadRequest(`${what} must be a number from ${min} to ${max}.`);
  return Math.round(v * 100) / 100;
};

export const collectionRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/cards",
    access: ["hero"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["cardId"]);
      const cardId = text(b.cardId, "The card", 40);
      const db = c.env.DB;
      const [t, [picks, overrides]] = await Promise.all([readTotals(db), db.batch([picksQuery(db), overridesQuery(db)])]);
      const view = toCards(t, picks?.results ?? [], overrides?.results ?? []);
      const card = cardById(cardId);
      if (!card || !view.offer.includes(cardId)) return fail(c, 409, "not_offered", "That card isn't one of the choices right now.");
      const name = cardName(card.id, card.name, view.overrides);
      const now = new Date().toISOString();
      // The same guard on both statements: fewer picks used than earned, and the card not owned yet.
      // A batch runs as one transaction, so the feed entry lands only with the pick it describes. Two
      // tabs racing for the same pick both compute the same pick_no; the primary key stops the second.
      const guard = `(SELECT count(*) FROM card_picks) < ${EARNED_SQL} AND NOT EXISTS (SELECT 1 FROM card_picks WHERE card_id = ?)`;
      const [, pick] = await db.batch([
        db.prepare(`INSERT INTO feed (kind, body, ask, created_at) SELECT 'card', ?, ?, ? WHERE ${guard}`)
          .bind(`Collected the ${name} card`, ASK.card(name, card.kind === "dragon"), now, cardId),
        db.prepare(`INSERT INTO card_picks (pick_no, card_id, picked_at) SELECT (SELECT count(*) FROM card_picks) + 1, ?, ? WHERE ${guard} ON CONFLICT DO NOTHING`)
          .bind(cardId, now, cardId),
        bumpRev(db),
      ]);
      if (!pick?.meta.changes) return fail(c, 409, "no_pick", "No card to pick right now. Finish a few more quests.");
      return c.json<OkResponse>({ ok: true, message: `${name} joined your collection.` });
    },
  },
  {
    method: "PUT",
    path: "/dragon",
    access: ["hero"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["skin"]);
      const skin = oneOf(b.skin, SKIN_IDS, "The dragon");
      // Only a dragon the hero owns: the starter, or a picked dragon card (card id = skin id).
      const update = await c.env.DB.prepare(
        "UPDATE settings SET dragon_skin = ?, rev = rev + 1 WHERE id = 1 AND (? = 'agate' OR EXISTS (SELECT 1 FROM card_picks WHERE card_id = ?))",
      ).bind(skin, skin, skin).run();
      if (!update.meta.changes) return fail(c, 409, "not_owned", "You haven't found that dragon yet.");
      return c.json<OkResponse>({ ok: true, message: "Fine. I'll wear this one." });
    },
  },
  {
    method: "PUT",
    path: "/board",
    access: ["hero"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["stickers"]);
      if (!Array.isArray(b.stickers) || b.stickers.length > BOARD_MAX) throw new BadRequest("Send the stickers as a list.");
      const db = c.env.DB;
      const [t, [mastered]] = await Promise.all([readTotals(db), db.batch([masteredQuery(db)])]);
      const owned = new Set(toStickers(t, mastered?.results ?? []).map((s) => s.id));
      const seen = new Set<string>();
      const spots = (b.stickers as unknown[]).map((raw) => {
        if (typeof raw !== "object" || raw === null) throw new BadRequest("Each sticker needs an id and a position.");
        const r = raw as Record<string, unknown>;
        onlyKeys(r, ["id", "x", "y", "angle"]);
        const id = text(r.id, "The sticker", 40);
        if (!owned.has(id)) throw new BadRequest("That sticker isn't yours yet.");
        if (seen.has(id)) throw new BadRequest("A sticker can only be in one place.");
        seen.add(id);
        return { id, x: num(r.x, "Across", 0, 100), y: num(r.y, "Down", 0, 100), angle: num(r.angle ?? 0, "The tilt", -45, 45) };
      });
      // Last write wins: replace the whole board in one transaction.
      await db.batch([
        db.prepare("DELETE FROM board"),
        ...spots.map((s) => db.prepare("INSERT INTO board (sticker_id, x, y, angle) VALUES (?, ?, ?, ?)").bind(s.id, s.x, s.y, s.angle)),
        bumpRev(db),
      ]);
      return c.json<OkResponse>({ ok: true });
    },
  },
];
