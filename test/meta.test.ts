import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { MetaResponse } from "../src/shared/api.ts";

const get = (path: string) => exports.default.fetch(new Request(`https://example.test${path}`));

describe("GET /api/meta", () => {
  it("reads the game title from D1, with the default before a family is set up", async () => {
    const res = await get("/api/meta");
    expect(res.status).toBe(200);
    const body = await res.json<MetaResponse>();
    expect(body.title).toBe("EmberKeep");
    expect(body.migrations).toBeGreaterThanOrEqual(1);
  });

  it("returns whatever title the settings row holds", async () => {
    await env.DB.prepare("INSERT INTO settings (id, game_title, started_on) VALUES (1, ?, '2026-01-01')")
      .bind("Test Title")
      .run();
    const body = await (await get("/api/meta")).json<MetaResponse>();
    expect(body.title).toBe("Test Title");
  });

  it("sets the privacy headers on API responses", async () => {
    const res = await get("/api/meta");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("answers unknown API routes with the standard error shape", async () => {
    const res = await get("/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found", message: "Nothing here." });
  });
});
