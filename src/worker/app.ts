import { Hono } from "hono";
import { routePath } from "hono/route";
import type { ErrorResponse, MetaResponse } from "../shared/api.ts";
import { DEFAULT_GAME_TITLE } from "../shared/defaults.ts";

export const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "private, no-store");
  c.header("X-Robots-Tag", "noindex");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Content-Type-Options", "nosniff");
});

// Milestone 0: proves the Worker can read from D1. Safe for anyone: no family data.
app.get("/meta", async (c) => {
  const [settings, migrations] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT game_title FROM settings WHERE id = 1"),
    c.env.DB.prepare("SELECT count(*) AS n FROM d1_migrations"),
  ]);
  const title = (settings?.results[0] as { game_title?: string } | undefined)?.game_title ?? DEFAULT_GAME_TITLE;
  const n = (migrations?.results[0] as { n?: number } | undefined)?.n ?? 0;
  return c.json<MetaResponse>({ title, migrations: n });
});

app.notFound((c) => c.json<ErrorResponse>({ error: "not_found", message: "Nothing here." }, 404));

// Never echo the error: it could hold family data. Log only route and status (SPEC section 3).
app.onError((_err, c) => {
  console.error(JSON.stringify({ method: c.req.method, route: routePath(c, -1), status: 500 }));
  return c.json<ErrorResponse>({ error: "server", message: "Something went wrong. Try again." }, 500);
});
