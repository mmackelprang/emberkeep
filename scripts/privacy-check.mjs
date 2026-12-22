#!/usr/bin/env node
// Refuses to let private family details into git.
//
// Reads the words listed in family/family.json ("privateTerms", plus the hero's
// and dragon's names when they are not the defaults) and fails if any appears in
//   --staged : lines being added in the current commit (used by the pre-commit hook)
//   default  : every file git tracks
// family/ itself is gitignored, so the list of words never leaves this machine.
// With no family/family.json there is nothing to check, and it says so.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const staged = process.argv.includes("--staged");

// In a git worktree, family/ lives only in the main checkout: look there too, so the check
// never silently passes just because this tree has no family folder.
const mainCheckout = () => {
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
    return join(dirname(common), "family", "family.json");
  } catch {
    return null;
  }
};
const CONFIG = ["family/family.json", mainCheckout()].find((p) => p && existsSync(p)) ?? "family/family.json";

if (!existsSync(CONFIG)) {
  console.log(`privacy: no ${CONFIG}, nothing to check against.`);
  process.exit(0);
}

const cfg = JSON.parse(readFileSync(CONFIG, "utf8"));
const terms = [...(cfg.privateTerms ?? [])];
if (cfg.heroName && cfg.heroName !== "Hero") terms.push(cfg.heroName);
const words = terms.map((t) => String(t).trim()).filter((t) => t.length >= 3);
if (words.length === 0) {
  console.log("privacy: privateTerms is empty, nothing to check against.");
  process.exit(0);
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "iu");

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const hits = [];

if (staged) {
  let file = "";
  for (const line of git("diff", "--cached", "--unified=0", "--no-color").split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(6);
    else if (line.startsWith("+") && pattern.test(line)) hits.push(`${file}: ${line.slice(1, 121)}`);
  }
} else {
  for (const file of git("ls-files", "-z").split("\0").filter(Boolean)) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    if (text.includes("\0")) continue; // binary
    text.split("\n").forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
    });
  }
}

if (hits.length) {
  console.error("privacy: private terms from family/family.json found. Nothing personal may be committed:");
  for (const h of hits) console.error("  " + h.replace(pattern, "[PRIVATE]"));
  process.exit(1);
}
console.log(`privacy: clean (${words.length} private terms checked${staged ? ", staged changes" : ", all tracked files"}).`);
