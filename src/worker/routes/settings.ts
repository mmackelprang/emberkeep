// PATCH /api/settings: names, the game's title, the time zone and the school break switch.

import type { OkResponse } from "../../shared/api.ts";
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
      onlyKeys(b, ["gameTitle", "heroName", "dragonName", "timezone", "schoolBreak"]);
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
      if (sets.length === 0) return fail(c, 400, "bad_request", "Nothing to change.");
      const update = await c.env.DB.prepare(`UPDATE settings SET ${sets.join(", ")}, rev = rev + 1 WHERE id = 1`).bind(...vals).run();
      if (!update.meta.changes) return fail(c, 409, "not_set_up", "Set up the family first: npm run seed.");
      return c.json<OkResponse>({ ok: true, message: "Saved." });
    },
  },
];
