// GET /api/state: everything this person's screens need. Each role's response is built from an
// allowlist (docs/SPEC.md section 3). Milestone 2 has only the person and the title; milestone 3
// adds the game.

import type { StateResponse } from "../../shared/api.ts";
import { DEFAULT_GAME_TITLE } from "../../shared/defaults.ts";
import type { RouteDef } from "../policy.ts";

export const stateRoutes: RouteDef[] = [
  {
    method: "GET",
    path: "/state",
    access: "signed-in",
    handler: async (c) => {
      const person = c.get("person");
      if (!person) throw new Error("guard let a signed-out request through");
      const title = (await c.env.DB.prepare("SELECT game_title FROM settings WHERE id = 1").first<string>("game_title")) ?? DEFAULT_GAME_TITLE;
      return c.json<StateResponse>({ me: { id: person.id, name: person.name, role: person.role }, title });
    },
  },
];
