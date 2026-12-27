// PATCH /api/settings: names, the game's title, the time zone, the school break switch, the food
// notes module and the label under each trip size.

import type { OkResponse } from "../../shared/api.ts";
import { TRIP_TIER_IDS } from "../../content/trips.ts";
import { isTimeZone } from "../../shared/family.ts";
import { fail } from "../errors.ts";
import type { RouteDef } from "../policy.ts";
import { BadRequest, bool, onlyKeys, readBody, text } from "../validate.ts";

export const settingsRoutes: RouteDef[] = [
  {
    method: "PATCH",
    path: "/settings",
    access: ["parent"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["gameTitle", "heroName", "dragonName", "timezone", "schoolBreak", "foodNotes", "tierLabels"]);
      const sets: string[] = [];
      const vals: (string | number)[] = [];
      if (b.gameTitle !== undefined) { sets.push("game_title = ?"); vals.push(text(b.gameTitle, "The title", 40)); }
      if (b.heroName !== undefined) { sets.push("hero_name = ?"); vals.push(text(b.heroName, "The hero's name", 40)); }
      if (b.dragonName !== undefined) { sets.push("dragon_name = ?"); vals.push(text(b.dragonName, "The dragon's name", 40)); }
      if (b.timezone !== undefined) {
        const tz = text(b.timezone, "The time zone", 64);
        if (!isTimeZone(tz)) throw new BadRequest("That isn't a time zone. Try one like America/Chicago.");
        sets.push("timezone = ?");
        vals.push(tz);
      }
      if (b.schoolBreak !== undefined) { sets.push("school_break = ?"); vals.push(bool(b.schoolBreak, "School break") ? 1 : 0); }
      if (b.foodNotes !== undefined) { sets.push("food_notes = ?"); vals.push(bool(b.foodNotes, "Food field notes") ? 1 : 0); }
      if (b.tierLabels !== undefined) {
        if (typeof b.tierLabels !== "object" || b.tierLabels === null || Array.isArray(b.tierLabels)) throw new BadRequest("Send the trip labels as day, weekend and big.");
        const labels = b.tierLabels as Record<string, unknown>;
        onlyKeys(labels, TRIP_TIER_IDS);
        for (const tier of TRIP_TIER_IDS) {
          const v = labels[tier];
          if (v === undefined) continue;
          sets.push(`tier_${tier}_label = ?`);
          vals.push(typeof v === "string" && v.trim() === "" ? "" : text(v, "The trip label", 60));
        }
      }
      if (sets.length === 0) return fail(c, 400, "bad_request", "Nothing to change.");
      const update = await c.env.DB.prepare(`UPDATE settings SET ${sets.join(", ")}, rev = rev + 1 WHERE id = 1`).bind(...vals).run();
      if (!update.meta.changes) return fail(c, 409, "not_set_up", "Set up the family first: npm run seed.");
      return c.json<OkResponse>({ ok: true, message: "Saved." });
    },
  },
];
