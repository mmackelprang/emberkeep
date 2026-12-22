#!/usr/bin/env node
// Adds a person and prints their personal link ONCE. Only a hash of the link is stored.
//
//   npm run invite -- --role parent --name "Parent A"                       local database
//   npm run invite -- --role hero --name "Hero" --remote --yes --site https://your-site.example
//
// The owner runs this. Agents never create invite links (docs/RULES.md).
// Send each link privately. Anyone holding it can sign in as that person.
// Needs Node 22.18+ (imports the TypeScript sources directly).

import { spawnSync } from "node:child_process";
import { cleanName, inviteStatement, isRole, ROLES } from "../src/shared/people.ts";
import { joinLink, newToken, sha256Hex } from "../src/shared/tokens.ts";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const remote = args.includes("--remote");
const role = opt("--role");
const name = cleanName(opt("--name"));
const site = opt("--site") ?? (remote ? undefined : "http://localhost:5173");

const problems = [];
if (!isRole(role)) problems.push(`--role must be one of ${ROLES.join(", ")}`);
if (!name) problems.push("--name must be 1 to 40 characters");
if (!site || !/^https?:\/\/[^/\s]+/.test(site)) problems.push("--site must be the site's address, such as https://emberkeep.example.workers.dev");
if (remote && !args.includes("--yes")) problems.push("--remote changes the production database: add --yes if you mean it");
if (problems.length) {
  console.error(`invite:\n- ${problems.join("\n- ")}`);
  process.exit(2);
}

const token = newToken();
const sql = inviteStatement(role, name, await sha256Hex(token), new Date());
const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", remote ? "--remote" : "--local", "--command", sql], {
  encoding: "utf8",
  env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
});
if (r.status !== 0) {
  const why = /one_hero|UNIQUE constraint failed: people.role/.test(r.stderr + r.stdout)
    ? "there is already an active hero. To give the hero a new link, use Replace link on the Parents page."
    : "wrangler failed. Have the migrations been applied?";
  console.error(`invite: ${why}`);
  process.exit(1);
}
console.log(`\nPersonal link for this ${role} (shown once, send it privately):\n\n  ${joinLink(site, token)}\n`);
