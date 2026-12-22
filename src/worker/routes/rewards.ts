// Rewards (parents) and claims (the hero spends embers; a parent marks it given).

import type { OkResponse } from "../../shared/api.ts";
import { HERO_SAYS } from "../../content/voice.ts";
import { fail } from "../errors.ts";
import { bumpRev } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { idParam, int, onlyKeys, readBody, requestId, text } from "../validate.ts";

const BALANCE = "(SELECT coalesce(sum(embers), 0) FROM completions WHERE status = 'approved') - (SELECT coalesce(sum(cost), 0) FROM claims)";

export const rewardRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/rewards",
    access: ["parent"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["name", "cost"]);
      const name = text(b.name, "The reward");
      const cost = int(b.cost, "The cost", 1, 999);
      await c.env.DB.batch([c.env.DB.prepare("INSERT INTO rewards (name, cost) VALUES (?, ?)").bind(name, cost), bumpRev(c.env.DB)]);
      return c.json<OkResponse>({ ok: true, message: "Reward added." }, 201);
    },
  },
  {
    method: "DELETE",
    path: "/rewards/:id",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such reward.");
      // Removed rewards stay for the claims that copied them (SPEC-REVIEW item 7).
      const [update] = await c.env.DB.batch([c.env.DB.prepare("UPDATE rewards SET active = 0 WHERE id = ? AND active = 1").bind(id), bumpRev(c.env.DB)]);
      if (!update?.meta.changes) return fail(c, 404, "not_found", "No such reward.");
      return c.json<OkResponse>({ ok: true, message: "Reward removed." });
    },
  },
  {
    method: "POST",
    path: "/claims",
    access: ["hero"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["rewardId", "requestId"]);
      const rewardId = int(b.rewardId, "The reward", 1, 999_999_999);
      const req = requestId(b.requestId);
      // One statement: it only inserts if the balance covers the cost, so two tabs can't overspend.
      // A retry with the same request id does nothing.
      const [insert] = await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO claims (reward_id, name, cost, claimed_at, request_id)
           SELECT r.id, r.name, r.cost, ?, ? FROM rewards r WHERE r.id = ? AND r.active = 1 AND ${BALANCE} >= r.cost
           ON CONFLICT DO NOTHING`,
        ).bind(new Date().toISOString(), req, rewardId),
        bumpRev(c.env.DB),
      ]);
      if (insert?.meta.changes) return c.json<OkResponse>({ ok: true, message: HERO_SAYS.claimed });
      if (await c.env.DB.prepare("SELECT 1 FROM claims WHERE request_id = ?").bind(req).first()) return c.json<OkResponse>({ ok: true, message: HERO_SAYS.claimed });
      return fail(c, 409, "not_enough", "Not enough embers yet. I counted twice.");
    },
  },
  {
    method: "POST",
    path: "/claims/:id/given",
    access: ["parent"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such reward.");
      await c.env.DB.batch([c.env.DB.prepare("UPDATE claims SET given_at = ? WHERE id = ? AND given_at IS NULL").bind(new Date().toISOString(), id), bumpRev(c.env.DB)]);
      return c.json<OkResponse>({ ok: true, message: "Marked as given." });
    },
  },
];
