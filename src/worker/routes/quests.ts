// Parents create, edit, pause, share or make private, and master quests.

import { SKILL_IDS } from "../../content/skills.ts";
import type { OkResponse } from "../../shared/api.ts";
import { MASTERY_APPROVALS, type QuestKind } from "../../shared/rules.ts";
import { fail } from "../errors.ts";
import { bumpRev } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { bool, idParam, onlyKeys, oneOf, readBody, text } from "../validate.ts";

const KINDS: readonly QuestKind[] = ["day", "school", "side"];

export const questRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/quests",
    access: ["parent"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["name", "skill", "kind", "private"]);
      const name = text(b.name, "The quest");
      const skill = oneOf(b.skill, SKILL_IDS, "The skill");
      const kind = oneOf(b.kind, KINDS, "How often");
      // New quests are private until a parent shares them.
      const priv = b.private === undefined ? true : bool(b.private, "Private");
      await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO quests (name, skill, kind, private, created_at) VALUES (?, ?, ?, ?, ?)").bind(name, skill, kind, priv ? 1 : 0, new Date().toISOString()),
        bumpRev(c.env.DB),
      ]);
      return c.json<OkResponse>({ ok: true, message: "Quest added." }, 201);
    },
  },
  {
    method: "PATCH",
    path: "/quests/:id",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such quest.");
      const b = await readBody(c);
      onlyKeys(b, ["name", "skill", "kind", "private", "active"]);
      const sets: string[] = [];
      const vals: (string | number)[] = [];
      if (b.name !== undefined) { sets.push("name = ?"); vals.push(text(b.name, "The quest")); }
      if (b.skill !== undefined) { sets.push("skill = ?"); vals.push(oneOf(b.skill, SKILL_IDS, "The skill")); }
      if (b.kind !== undefined) { sets.push("kind = ?"); vals.push(oneOf(b.kind, KINDS, "How often")); }
      if (b.private !== undefined) { sets.push("private = ?"); vals.push(bool(b.private, "Private") ? 1 : 0); }
      if (b.active !== undefined) { sets.push("active = ?"); vals.push(bool(b.active, "On") ? 1 : 0); }
      if (sets.length === 0) return fail(c, 400, "bad_request", "Nothing to change.");
      const [update] = await c.env.DB.batch([
        c.env.DB.prepare(`UPDATE quests SET ${sets.join(", ")} WHERE id = ? AND mastered_at IS NULL`).bind(...vals, id),
        bumpRev(c.env.DB),
      ]);
      if (!update?.meta.changes) return fail(c, 404, "not_found", "No such quest, or it has been mastered.");
      return c.json<OkResponse>({ ok: true, message: "Saved." });
    },
  },
  {
    method: "POST",
    path: "/quests/:id/master",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such quest.");
      const now = new Date().toISOString();
      // Leaves the hero's list for good and becomes a sticker. Only after 20 approvals.
      const [update] = await c.env.DB.batch([
        c.env.DB.prepare(
          `UPDATE quests SET mastered_at = ?, active = 0 WHERE id = ? AND mastered_at IS NULL
           AND (SELECT count(*) FROM completions WHERE quest_id = ? AND status = 'approved') >= ?`,
        ).bind(now, id, id, MASTERY_APPROVALS),
        c.env.DB.prepare(
          "INSERT INTO feed (kind, quest_id, body, ask, created_at) SELECT 'mastered', id, 'Mastered \"' || name || '\"', 'How did you make that one stick?', ? FROM quests WHERE id = ? AND mastered_at = ?",
        ).bind(now, id, now),
        bumpRev(c.env.DB),
      ]);
      if (!update?.meta.changes) return fail(c, 409, "not_yet", `A quest can be mastered after ${MASTERY_APPROVALS} approvals.`);
      return c.json<OkResponse>({ ok: true, message: "Mastered. It's a sticker now." });
    },
  },
];
