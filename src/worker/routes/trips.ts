// Trips (parents and grandparents edit the list), the hero's wish list, and food field notes.

import { FOOD_DID, FOOD_VERDICTS } from "../../content/food.ts";
import { TRIP_TIER_IDS } from "../../content/trips.ts";
import { ASK } from "../../content/voice.ts";
import type { FoodDid, FoodVerdict, OkResponse } from "../../shared/api.ts";
import { fail } from "../errors.ts";
import { bumpRev, readSettings } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { BadRequest, idParam, oneOf, onlyKeys, readBody, text } from "../validate.ts";

/** Optional text: missing or blank is "". */
const optionalText = (v: unknown, what: string, max: number): string => (v === undefined || (typeof v === "string" && v.trim() === "") ? "" : text(v, what, max));

/** A real calendar date, YYYY-MM-DD, or null. */
const optionalDay = (v: unknown): string | null => {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`)) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v)
    throw new BadRequest("The end date must be a date like 2027-06-30.");
  return v;
};

export const tripRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/trips",
    access: ["parent", "grandparent"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["tier", "name", "details", "endsOn"]);
      const tier = oneOf(b.tier, TRIP_TIER_IDS, "The size");
      const name = text(b.name, "The trip");
      const details = optionalText(b.details, "The details", 140);
      const endsOn = optionalDay(b.endsOn);
      await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO trips (tier, name, details, ends_on) VALUES (?, ?, ?, ?)").bind(tier, name, details, endsOn),
        bumpRev(c.env.DB),
      ]);
      return c.json<OkResponse>({ ok: true, message: "Trip added." });
    },
  },
  {
    method: "DELETE",
    path: "/trips/:id",
    access: ["parent", "grandparent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such trip.");
      // Keep the row; take it off the list and off the wish list.
      const [update] = await c.env.DB.batch([
        c.env.DB.prepare("UPDATE trips SET active = 0 WHERE id = ? AND active = 1").bind(id),
        c.env.DB.prepare("DELETE FROM wishes WHERE trip_id = ?").bind(id),
        bumpRev(c.env.DB),
      ]);
      if (!update?.meta.changes) return fail(c, 404, "not_found", "No such trip.");
      return c.json<OkResponse>({ ok: true, message: "Trip removed." });
    },
  },
  {
    method: "PUT",
    path: "/wishes/:id",
    access: ["hero"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such trip.");
      const now = new Date().toISOString();
      const db = c.env.DB;
      // Same guard on both: the trip is on the list and not wished yet. The feed entry lands only
      // with the wish it describes (the batch is one transaction), so a double tap writes one.
      const guard = "t.id = ? AND t.active = 1 AND NOT EXISTS (SELECT 1 FROM wishes WHERE trip_id = t.id)";
      const trip = await db.prepare("SELECT name FROM trips WHERE id = ? AND active = 1").bind(id).first<{ name: string }>();
      if (!trip) return fail(c, 404, "not_found", "No such trip.");
      await db.batch([
        db.prepare(`INSERT INTO feed (kind, body, ask, created_at) SELECT 'wish', 'Added "' || t.name || '" to the wish list', ?, ? FROM trips t WHERE ${guard}`)
          .bind(ASK.wish(trip.name), now, id),
        db.prepare(`INSERT INTO wishes (trip_id, created_at) SELECT t.id, ? FROM trips t WHERE ${guard}`).bind(now, id),
        bumpRev(db),
      ]);
      return c.json<OkResponse>({ ok: true, message: "On the list. I have opinions about this one." });
    },
  },
  {
    method: "DELETE",
    path: "/wishes/:id",
    access: ["hero"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such trip.");
      await c.env.DB.batch([c.env.DB.prepare("DELETE FROM wishes WHERE trip_id = ?").bind(id), bumpRev(c.env.DB)]);
      return c.json<OkResponse>({ ok: true, message: "Off the list. No hard feelings." });
    },
  },
  {
    method: "POST",
    path: "/notes",
    access: ["hero"],
    handler: async (c) => {
      // The module is off by default; when off, this endpoint doesn't exist for anyone (SPEC section 10).
      const s = await readSettings(c.env.DB);
      if (!s.foodNotes) return fail(c, 404, "not_found", "Nothing here.");
      const b = await readBody(c);
      onlyKeys(b, ["food", "did", "notes", "verdict"]);
      const food = text(b.food, "The specimen", 60);
      const did = oneOf(b.did, Object.keys(FOOD_DID) as FoodDid[], "What you did");
      const notes = optionalText(b.notes, "What it is like", 140);
      const verdict = oneOf(b.verdict, Object.keys(FOOD_VERDICTS) as FoodVerdict[], "The verdict");
      // Notes earn nothing and make no feed entry: only the hero and parents ever see them (rules 3 and 4).
      await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO food_notes (food, did, notes, verdict, created_at) VALUES (?, ?, ?, ?, ?)").bind(food, did, notes, verdict, new Date().toISOString()),
        bumpRev(c.env.DB),
      ]);
      return c.json<OkResponse>({ ok: true, message: "Report filed. The canyon thanks you for your science." });
    },
  },
];
