// The core loop: the hero sends a quest, a parent approves it or sends it back.
// Every write is one statement or one batch, so double taps, two parents at once and retries
// never pay twice (docs/SPEC.md section 5).

import { SKILLS, type SkillId } from "../../content/skills.ts";
import { STORY_PARTS } from "../../content/story.ts";
import { TRIP_TIER_IDS, TRIP_TIERS } from "../../content/trips.ts";
import { ADULT_SAYS, ASK, HERO_SAYS } from "../../content/voice.ts";
import type { OkResponse } from "../../shared/api.ts";
import { canSend, dragonStage, payout, questListed, skillLevel, STAGE_NAMES, storyPartsUnlocked, totalLevel, type CompletionStatus, type QuestKind } from "../../shared/rules.ts";
import { fail } from "../errors.ts";
import { bumpRev, readSettings, readTotals, today } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { idParam, int, readBody } from "../validate.ts";
import type { Context } from "hono";
import type { AppEnv } from "../types.ts";


interface QuestRow { id: number; kind: QuestKind; active: number; mastered_at: string | null }

/** Sends a quest for today, if it can be. Shared by "Done" and the breather. */
const send = async (c: Context<AppEnv>, questId: number): Promise<Response> => {
  const db = c.env.DB;
  const s = await readSettings(db);
  const day = today(s);
  const q = await db.prepare("SELECT id, kind, active, mastered_at FROM quests WHERE id = ?").bind(questId).first<QuestRow>();
  if (!q || q.active !== 1 || q.mastered_at !== null || !questListed(q.kind, day, s.schoolBreak))
    return fail(c, 409, "not_today", "That quest isn't on today's list.");
  const existing = await db.prepare("SELECT status FROM completions WHERE quest_id = ? AND day = ?").bind(questId, day).all<{ status: CompletionStatus }>();
  if (!canSend(existing.results.map((r) => r.status))) return c.json<OkResponse>({ ok: true, message: HERO_SAYS.sent }); // a double tap: already sent
  const now = new Date().toISOString();
  await db.batch([
    // The one_per_day index stops a race between two taps; the loser does nothing.
    db.prepare("INSERT INTO completions (quest_id, day, sent_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(questId, day, now),
    bumpRev(db),
  ]);
  return c.json<OkResponse>({ ok: true, message: HERO_SAYS.sent });
};

interface PendingRow { id: number; status: CompletionStatus; quest_id: number; name: string; skill: SkillId; kind: QuestKind }

export const completionRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/completions",
    access: ["hero"],
    handler: async (c) => {
      const body = await readBody(c);
      return send(c, int(body.questId, "The quest", 1, 999_999_999));
    },
  },
  {
    method: "POST",
    path: "/breather",
    access: ["hero"],
    handler: async (c) => {
      // Finishing the 64 seconds sends the breather quest if it's on and unsent today.
      // Leaving early never calls this, and costs nothing.
      const q = await c.env.DB.prepare("SELECT id FROM quests WHERE slug = 'breather' AND active = 1 AND mastered_at IS NULL").first<{ id: number }>();
      if (!q) return c.json<OkResponse>({ ok: true });
      const res = await send(c, q.id);
      return res.status === 409 ? c.json<OkResponse>({ ok: true }) : res;
    },
  },
  {
    method: "POST",
    path: "/completions/:id/approve",
    access: ["parent"],
    handler: async (c) => {
      const db = c.env.DB;
      const id = idParam(c.req.param("id"));
      const me = c.get("person");
      if (id === null || !me) return fail(c, 404, "not_found", "No such quest.");
      const row = await db.prepare("SELECT c.id, c.status, c.quest_id, q.name, q.skill, q.kind FROM completions c JOIN quests q ON q.id = c.quest_id WHERE c.id = ?").bind(id).first<PendingRow>();
      if (!row) return fail(c, 404, "not_found", "No such quest.");
      if (row.status !== "sent") return c.json<OkResponse>({ ok: true, message: ADULT_SAYS.approved }); // already decided: no second payment

      const s = await readSettings(db);
      const before = await readTotals(db);
      const pay = payout(row.kind);
      const decidedAt = new Date().toISOString();
      // Feed rows only land if THIS request made the update.
      const mine = "EXISTS (SELECT 1 FROM completions WHERE id = ? AND status = 'approved' AND decided_at = ? AND decided_by = ?)";
      const feed = (kind: string, questId: number | null, text: string, ask: string) =>
        db.prepare(`INSERT INTO feed (kind, quest_id, body, ask, created_at) SELECT ?, ?, ?, ?, ? WHERE ${mine}`).bind(kind, questId, text, ask, decidedAt, id, decidedAt, me.id);

      const xpAfter = { ...before.xp, [row.skill]: before.xp[row.skill] + pay.xp };
      const stepsAfter = before.steps + 1;
      const levelUp = skillLevel(xpAfter[row.skill]) > skillLevel(before.xp[row.skill]);
      const newParts = STORY_PARTS.slice(storyPartsUnlocked(before.steps), storyPartsUnlocked(stepsAfter));
      const stageAfter = dragonStage(totalLevel(xpAfter));
      const stageUp = stageAfter > dragonStage(totalLevel(before.xp));
      const skillName = SKILLS[row.skill].name;

      const [update] = await db.batch([
        db.prepare("UPDATE completions SET status = 'approved', skill = ?, xp = ?, embers = ?, decided_at = ?, decided_by = ? WHERE id = ? AND status = 'sent'")
          .bind(row.skill, pay.xp, pay.embers, decidedAt, me.id, id),
        // Stored for every quest; a private quest's entries are filtered out at read time by its current flag.
        feed("quest", row.quest_id, `Finished "${row.name}"`, SKILLS[row.skill].ask),
        ...(levelUp ? [feed("level", null, `${skillName} reached level ${skillLevel(xpAfter[row.skill])}`, ASK.level(skillName))] : []),
        ...newParts.map((p) => feed("story", null, `Reached the story part "${p.title}"`, ASK.story)),
        ...(stageUp ? [feed("stage", null, `${s.dragonName} reached a new form: ${STAGE_NAMES[stageAfter]}`, ASK.stage(s.dragonName))] : []),
        ...TRIP_TIER_IDS.filter((t) => TRIP_TIERS[t].steps === stepsAfter).map((t) => feed("trip_unlocked", null, `Unlocked: ${TRIP_TIERS[t].name.toLowerCase()}`, ASK.trip)),
        bumpRev(db),
      ]);
      const paid = (update?.meta.changes ?? 0) === 1;
      return c.json<OkResponse>({ ok: true, message: paid && levelUp ? ADULT_SAYS.approvedLevel : ADULT_SAYS.approved });
    },
  },
  {
    method: "POST",
    path: "/completions/:id/return",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      const me = c.get("person");
      if (id === null || !me) return fail(c, 404, "not_found", "No such quest.");
      // Sending back costs nothing, and the hero can send it again the same day.
      const [update] = await c.env.DB.batch([
        c.env.DB.prepare("UPDATE completions SET status = 'returned', decided_at = ?, decided_by = ? WHERE id = ? AND status = 'sent'").bind(new Date().toISOString(), me.id, id),
        bumpRev(c.env.DB),
      ]);
      if (!update?.meta.changes && !(await c.env.DB.prepare("SELECT 1 FROM completions WHERE id = ?").bind(id).first())) return fail(c, 404, "not_found", "No such quest.");
      return c.json<OkResponse>({ ok: true, message: ADULT_SAYS.returned });
    },
  },
];
