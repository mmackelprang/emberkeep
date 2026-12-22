// People management for parents: list, replace a link, remove access (SPEC-REVIEW items 8 and 9).

import { joinLink, newToken, sha256Hex } from "../../shared/tokens.ts";
import { fail } from "../errors.ts";
import type { RouteDef } from "../policy.ts";
import type { PeopleResponse, LinkResponse } from "../../shared/api.ts";

const idParam = (raw: string | undefined): number | null => (raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null);
const BUMP_REV = "UPDATE settings SET rev = rev + 1 WHERE id = 1";

export const peopleRoutes: RouteDef[] = [
  {
    method: "GET",
    path: "/people",
    access: ["parent"],
    handler: async (c) => {
      const rows = await c.env.DB.prepare("SELECT id, role, name FROM people WHERE active = 1 ORDER BY id").all<PeopleResponse["people"][number]>();
      return c.json<PeopleResponse>({ people: rows.results });
    },
  },
  {
    method: "POST",
    path: "/people/:id/link",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such person.");
      const token = newToken();
      const [updated] = await c.env.DB.batch([
        c.env.DB.prepare("UPDATE people SET link_hash = ? WHERE id = ? AND active = 1").bind(await sha256Hex(token), id),
        // Replacing a link ends every session that person had, on every device.
        c.env.DB.prepare("DELETE FROM sessions WHERE person_id = ? AND EXISTS (SELECT 1 FROM people WHERE id = ? AND active = 1)").bind(id, id),
        // Recorded for parents only (SPEC-REVIEW item 9). Feed readers list the kinds they show,
        // and only the parents' view lists link_replaced.
        c.env.DB.prepare(
          `INSERT INTO feed (kind, body, ask, created_at)
           SELECT 'link_replaced', me.name || ' replaced ' || them.name || '''s link', '', ?
           FROM people me, people them WHERE me.id = ? AND them.id = ? AND them.active = 1`,
        ).bind(new Date().toISOString(), c.get("person")?.id ?? 0, id),
        c.env.DB.prepare(BUMP_REV),
      ]);
      if (!updated?.meta.changes) return fail(c, 404, "not_found", "No such person.");
      // Returned once and never stored. The token is in the fragment, so it never reaches logs.
      return c.json<LinkResponse>({ link: joinLink(new URL(c.req.url).origin, token) });
    },
  },
  {
    method: "DELETE",
    path: "/people/:id",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      const me = c.get("person");
      if (id === null) return fail(c, 404, "not_found", "No such person.");
      if (id === me?.id) return fail(c, 409, "not_yourself", "You can't remove yourself. Ask the other parent.");
      const target = await c.env.DB.prepare("SELECT role FROM people WHERE id = ? AND active = 1").bind(id).first<{ role: string }>();
      if (!target) return fail(c, 404, "not_found", "No such person.");
      if (target.role === "hero") return fail(c, 409, "not_the_hero", "The hero can't be removed. Replace their link instead.");
      // Removing another parent always leaves this one, so there is always a parent.
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE people SET active = 0 WHERE id = ? AND role <> 'hero'").bind(id),
        c.env.DB.prepare("DELETE FROM sessions WHERE person_id = ?").bind(id),
        c.env.DB.prepare(BUMP_REV),
      ]);
      return c.json({ ok: true });
    },
  },
];
