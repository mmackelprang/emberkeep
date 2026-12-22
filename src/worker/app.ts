import { Hono } from "hono";
import { routePath } from "hono/route";
import { fail } from "./errors.ts";
import { guard, type RouteDef } from "./policy.ts";
import { peopleRoutes } from "./routes/people.ts";
import { sessionRoutes } from "./routes/session.ts";
import { stateRoutes } from "./routes/state.ts";
import { loadSession } from "./session.ts";
import type { AppEnv } from "./types.ts";

export const ROUTES: readonly RouteDef[] = [...sessionRoutes, ...stateRoutes, ...peopleRoutes];

export const app = new Hono<AppEnv>().basePath("/api");

// Logs hold method, route pattern, status and duration. Never bodies, names, query strings,
// tokens or cookies (docs/SPEC.md section 3).
app.use("*", async (c, next) => {
  const started = Date.now();
  await next();
  console.log(JSON.stringify({ method: c.req.method, route: routePath(c, -1), status: c.res.status, ms: Date.now() - started }));
});

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "private, no-store");
  c.header("X-Robots-Tag", "noindex");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Content-Type-Options", "nosniff");
});

// Reject changes whose Origin isn't the site's own.
app.use("*", async (c, next) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && c.req.header("Origin") !== new URL(c.req.url).origin)
    return fail(c, 403, "bad_origin", "That request didn't come from this site.");
  return next();
});

app.use("*", loadSession);

for (const r of ROUTES) app.on(r.method, r.path, guard(r.access), r.handler);

app.notFound((c) => fail(c, 404, "not_found", "Nothing here."));

// Never echo the error: it could hold family data. Log only route and status.
app.onError((_err, c) => {
  console.error(JSON.stringify({ method: c.req.method, route: routePath(c, -1), status: 500 }));
  return fail(c, 500, "server", "Something went wrong. Try again.");
});
