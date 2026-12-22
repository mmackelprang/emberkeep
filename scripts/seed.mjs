#!/usr/bin/env node
// Seeds an EMPTY database from a family file. Never overwrites: refuses if the database
// already has settings or quests.
//
//   npm run seed                                   local database, family/family.json
//                                                  (or family.example/family.json if absent)
//   npm run seed -- --file path/to/family.json     another file
//   npm run seed -- --remote --yes                 the production database (owner only)
//
// It prints counts, never names: nothing from the family file reaches logs.
// Needs Node 22.18+ (imports the TypeScript sources directly).

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FamilyFileError, parseFamily, seedStatements } from "../src/shared/family.ts";
import { heroDay } from "../src/shared/rules.ts";

const args = process.argv.slice(2);
const remote = args.includes("--remote");
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : undefined;
const file = fileArg ?? (existsSync("family/family.json") ? "family/family.json" : "family.example/family.json");

if (remote && !args.includes("--yes")) {
  console.error("seed: --remote writes to the production database. Add --yes if you mean it. Agents never do this.");
  process.exit(2);
}

let family;
try {
  family = parseFamily(JSON.parse(readFileSync(file, "utf8")));
} catch (e) {
  console.error(e instanceof FamilyFileError ? `seed: ${file}: ${e.message}` : `seed: cannot read ${file}: ${e.message}`);
  process.exit(1);
}

const wrangler = (...extra) => {
  const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", remote ? "--remote" : "--local", ...extra], {
    encoding: "utf8",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
  if (r.status !== 0) {
    console.error(`seed: wrangler failed (exit ${r.status}). Have the migrations been applied? Try: npm run db:migrate:local`);
    process.exit(1);
  }
  return r.stdout;
};

const counts = JSON.parse(wrangler("--json", "--command", "SELECT (SELECT count(*) FROM settings) AS settings, (SELECT count(*) FROM quests) AS quests"));
const row = counts[0]?.results?.[0] ?? {};
if (row.settings > 0 || row.quests > 0) {
  console.error("seed: this database already has a family. Seeding never overwrites; nothing changed.");
  process.exit(1);
}

const now = new Date();
const sql = seedStatements(family, now, heroDay(family.timezone, now)).join("\n") + "\n";
const dir = mkdtempSync(join(tmpdir(), "emberkeep-seed-"));
try {
  const path = join(dir, "seed.sql");
  writeFileSync(path, sql, { mode: 0o600 });
  wrangler("--file", path);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`seed: ${remote ? "remote" : "local"} database seeded from ${file}: ${family.quests.length} quests, ${family.rewards.length} rewards, ${family.trips.length} trips.`);
