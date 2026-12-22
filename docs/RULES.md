# Rules for agents and contributors

EmberKeep is a family game. One kid (the "hero") finishes real-life quests, parents approve them, and grandparents or other relatives follow along from wherever they live. Read `docs/HANDOFF.md` and `docs/SPEC.md` too. `prototype/` shows the intended look and behavior.

This repository is public and reusable by any family. Each family's own details live only in their gitignored `family/` folder and in their own production database.

## Never break these

1. **The hero never loses anything.** No XP loss, streaks, expiring rewards, timers on quests or "you missed a day" messages. A quest that is sent back costs nothing.
2. **Nothing random.** No loot boxes, mystery packs or duplicate cards. The hero sees the choices and picks.
3. **Private means the server doesn't send it.** Private quests and food notes must never appear in any response to a grandparent, including counts by quest, feed text, stickers, errors and emails. Hiding them in the browser is not enough.
4. **Food is exploring, never eating.** No amounts, calories, weights, streaks, targets, photos or charts. Looking, touching, smelling and tasting earn exactly the same. Field notes earn nothing.
5. **Nothing about the hero's body, size or weight.** Anywhere.
6. **Quests say what to do**, not what to stop.
7. **No strangers, no tracking.** No sign-up, public pages, analytics, ads, third-party scripts or AI calls with family data. Self-host the fonts.
8. **No personal information in the repo.** No real names, places, address, school, diagnosis, health or eating details in code, tests, fixtures, commits, issues, pull requests, logs or CI output. Use "Hero", "Parent A", "Grandma". Real names live only in the production database; a family's quests, rewards, trips and time zone live only in `family/` (gitignored) and the database. The pre-commit hook (`git config core.hooksPath .githooks`) and `npm run privacy` enforce this against `family/family.json`'s `privateTerms`.

If a request conflicts with one of these, stop and ask the owner.

## Working here

- TypeScript in strict mode. Cloudflare Workers, Hono, D1, Preact, Vite, Vitest. Ask before adding a runtime dependency.
- Game rules are pure functions in `src/shared/rules.ts` with no I/O. The server is the authority; the client never sends XP, embers, a date or a role.
- **Content versus data.** Cards, stickers, story and dragon art are code content in `src/content/`. Quests, rewards, trips, the game title, names and the time zone are *data*: seeded from `family/family.json` (or `family.example/family.json`) and edited in the app afterwards. Never hard-code a family's quests, rewards or trips.
- The in-game title is the `game_title` setting, never a literal in a component.
- Check Cloudflare's current docs before writing config or bindings. Don't rely on memory for Wrangler, D1 or Email Service.
- Schema changes are new files in `migrations/`. Never edit a migration that has shipped.
- Every endpoint needs a test for each role: allowed, forbidden, and signed out.
- Render text as text. No `innerHTML` with anything a person typed. The dragon and card art, which we generate ourselves, are the only exception.
- Player-facing copy is dry, short and a little odd. Never cute, never preachy. The hero is not a little kid.
- Before a pull request: `npm run check` (lint, types, tests, privacy) passes, and you have looked at any changed screen at 800x1280, 1280x800 and 375x812.
- One milestone per pull request. Stop for the owner's review after each.

## Needs the owner's review, never auto-merge

Auth and sessions, role filtering, migrations, deploy workflows, dependency additions, and anything touching the rules above.

Agents don't deploy to production, touch the production database or Cloudflare credentials, or create invite links.
