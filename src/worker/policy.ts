// Every API route is declared here with who may call it (docs/SPEC.md sections 2 and 6).
// The guard enforces it, and test/routes.test.ts walks every route as every role and signed
// out, and fails if a route has no entry in its expected table.

import type { Handler, MiddlewareHandler } from "hono";
import type { Role } from "../shared/people.ts";
import { fail, SIGNED_OUT_MESSAGE } from "./errors.ts";
import type { AppEnv } from "./types.ts";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
/** "anyone" includes signed-out visitors. */
export type Access = "anyone" | "signed-in" | readonly Role[];

export interface RouteDef {
  method: Method;
  /** Path under /api, such as "/people/:id/link" */
  path: string;
  access: Access;
  handler: Handler<AppEnv>;
}

export const allows = (access: Access, role: Role | null): boolean =>
  access === "anyone" || (role !== null && (access === "signed-in" || access.includes(role)));

export const guard = (access: Access): MiddlewareHandler<AppEnv> => async (c, next) => {
  if (access === "anyone") return next();
  const person = c.get("person");
  if (!person) return fail(c, 401, "signed_out", SIGNED_OUT_MESSAGE);
  if (!allows(access, person.role)) return fail(c, 403, "forbidden", "That isn't something you can do here.");
  return next();
};
