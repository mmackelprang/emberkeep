// No token, cookie value or name is ever logged (docs/SPEC.md section 3).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LinkResponse } from "../src/shared/api.ts";
import { addPerson, call, freshDb, signIn } from "./helpers.ts";

beforeEach(freshDb);
afterEach(() => vi.restoreAllMocks());

it("logs only method, route, status and duration", async () => {
  const parent = await addPerson("parent", "Secretname Parent");
  const hero = await addPerson("hero", "Secretname Hero");
  const lines: string[] = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, level).mockImplementation((...a: unknown[]) => void lines.push(a.map(String).join(" ")));

  const cookie = await signIn(parent);
  await call("GET", "/api/state", { cookie });
  await call("GET", "/api/people", { cookie });
  const link = ((await (await call("POST", `/api/people/${hero.id}/link`, { cookie })).json()) as LinkResponse).link;
  await call("POST", "/api/session", { body: { token: "wrong" } });
  await call("GET", "/api/state?token=" + hero.token, { cookie });
  await call("DELETE", "/api/session", { cookie });

  const out = lines.join("\n");
  expect(lines.length).toBeGreaterThan(0);
  for (const secret of [parent.token, hero.token, cookie.split("=")[1] ?? "", link.split("#join=")[1] ?? "", "Secretname"])
    expect(out).not.toContain(secret);
  for (const line of lines) expect(Object.keys(JSON.parse(line) as object).sort()).toEqual(["method", "ms", "route", "status"]);
});
