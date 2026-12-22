// GET /api/completed: the list of approved quests, newest first, a page at a time.
// The hero and parents see every one. Grandparents see only quests that are shared now, the
// same rule as the feed (docs/SPEC.md section 3). Parents also see who approved each one.

import type { CompletedQuest, CompletedResponse } from "../../shared/api.ts";
import { isSkill } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { BadRequest } from "../validate.ts";

export const PAGE = 30;

interface Row { id: number; quest_name: string; skill: string; day: string; xp: number; embers: number; approved_by: string | null }

export const completedRoutes: RouteDef[] = [
  {
    method: "GET",
    path: "/completed",
    access: "signed-in",
    handler: async (c) => {
      const person = c.get("person");
      if (!person) throw new Error("guard let a signed-out request through");
      const raw = c.req.query("before");
      const before = raw === undefined ? Number.MAX_SAFE_INTEGER : Number(raw);
      if (!Number.isSafeInteger(before) || before < 1) throw new BadRequest("That page doesn't exist.");
      const grandparent = person.role === "grandparent";
      const rows = await c.env.DB.prepare(
        `SELECT c.id, q.name AS quest_name, c.skill, c.day, c.xp, c.embers, p.name AS approved_by
         FROM completions c JOIN quests q ON q.id = c.quest_id LEFT JOIN people p ON p.id = c.decided_by
         WHERE c.status = 'approved' AND c.id < ? ${grandparent ? "AND q.private = 0" : ""}
         ORDER BY c.id DESC LIMIT ?`,
      )
        .bind(before, PAGE + 1)
        .all<Row>();
      const items = rows.results.slice(0, PAGE).filter((r) => isSkill(r.skill)).map((r): CompletedQuest => {
        const item: CompletedQuest = { id: r.id, questName: r.quest_name, skill: r.skill as CompletedQuest["skill"], day: r.day, xp: r.xp, embers: r.embers };
        if (person.role === "parent" && r.approved_by) item.approvedBy = r.approved_by;
        return item;
      });
      return c.json<CompletedResponse>({ items, more: rows.results.length > PAGE, privateHidden: grandparent });
    },
  },
];
