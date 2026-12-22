# Build handoff

Status: December 2026. A clickable prototype exists (`prototype/`). Production code is being built milestone by milestone. Quests, rewards and trips are drafts that each family edits, so they are data, not code.

## Start here (for an agent session)

> Read docs/RULES.md, docs/HANDOFF.md and docs/SPEC.md, then open prototype/index.html in a browser and click through all six views. Read docs/SPEC-REVIEW.md for open spec questions. Work on the next open milestone issue in one pull request, and stop for the owner's review.

## What we're building

A website that four or five family members share. The hero uses it in a tablet's built-in browser (low-cost tablets are the baseline). Parents approve quests from their phones. Grandparents and other relatives see progress, send messages and get things to talk about.

It should stay useful for months to years, so quests, story, cards and trips must be easy to add without touching game logic.

## Decisions already made

| Decision | Why |
|---|---|
| Plain website, no installed app or push | Some tablet browsers don't support installing web apps or web push. Treat both as unavailable. |
| Personal links, no passwords | Easy for a kid and for grandparents. A parent or the owner can replace a lost link. |
| Cloudflare Workers and D1 | The free plan is far more than one family needs. No server to maintain. |
| Preact instead of the prototype's string templates | JSX escapes text by default, which matters because people type into this. |
| Polling, no WebSockets | A handful of people. Thirty seconds is fast enough. |
| One family per deployment | No tenancy, no accounts, much less to get wrong. |
| Server decides the day, in the hero's time zone | Family members are in different time zones. |
| Family content lives outside git | `family/` is gitignored; the database holds the rest. The repo stays public and reusable. |
| The game title is a setting | The hero may rename the game. |

## What's in the repository

| Path | What it is |
|---|---|
| `docs/RULES.md` | Rules for every agent session and contributor |
| `docs/SPEC.md` | Roles, game rules, data, API, security, screens |
| `docs/SPEC-REVIEW.md` | Contradictions and gaps found before coding, with proposed answers |
| `migrations/0001_init.sql` | Starting schema |
| `prototype/index.html` | Working prototype: all screens, copy, story, cards and example quests |
| `prototype/dragon.js` | The dragon generator. Port this; don't redraw it. |
| `family.example/` | Template for a family's own content. Copy to `family/`. |

The prototype is a reference, not a base. It keeps everything in one browser, shows every role to everyone, and has sample progress. Don't migrate its saved data.

## Milestones

Each is one pull request and one GitHub issue. The hero and a parent can play for real after milestone 3.

### 0. Skeleton
Vite, Preact, Hono on Workers, D1 binding, migrations, Vitest, lint and types. CI on pull requests.
- [ ] The agent instructions file at the repo root points every session to `docs/RULES.md`
- [ ] `npm run dev` serves a page that reads a value from local D1
- [ ] `npm run check` runs lint, types, tests and the privacy check, locally and in CI
- [ ] CI for pull requests has no Cloudflare secrets

### 1. Game rules and content
`src/shared/rules.ts` plus typed content files in `src/content/` for cards, stickers and story, copied from the prototype. A seed script loads quests, rewards and trips from `family/family.json` (falling back to `family.example/family.json`).
- [ ] Every row of the test table in SPEC section 4 is a test
- [ ] Content has unique ids, and a test fails on a duplicate or a missing card
- [ ] `dragon.ts` renders all 8 skins at all 4 stages without errors
- [ ] No quest, reward or trip is hard-coded outside the example file and test fixtures

### 2. People, links and roles
Invite script, session exchange, middleware, and role checks on every route.
- [ ] A link signs in the right person and the token leaves the address bar
- [ ] Reissuing a link kills the old link and its sessions
- [ ] A test walks every route as every role and signed out, and fails if a route has no entry
- [ ] No token or cookie value is ever logged

### 3. The core loop
Quests view, parent approvals, quest and reward editing, embers, breather, school days, game title setting.
- [ ] The hero marks a quest done, a parent approves it, and XP and embers update on both screens within 30 seconds
- [ ] Double taps, two parents approving at once, and retries never pay twice
- [ ] Sending back costs nothing, and the quest can be done again that day
- [ ] A dropped connection keeps what was typed and says it wasn't saved
- [ ] Works on a real low-end tablet browser

### 4. Grandparents
Their view, conversation starters, messages, meme exams.
- [ ] A test seeds private quests and food notes with a marker word, calls every endpoint as a grandparent, and never finds it
- [ ] Making a quest private hides its earlier feed entries too
- [ ] Parents can see every message and meme

### 5. Collection and trips
Cards, dragon switching, growth, sticker board, story, trips, wish list, field notes.
- [ ] Card picks can't exceed what's earned, even with two tabs open
- [ ] Stickers move by touch, mouse and keyboard
- [ ] Trips with a date disappear after it passes
- [ ] All screens match the prototype at the three sizes in docs/RULES.md

### 6. Ready for families
Production deploy workflow, backup and restore, full accessibility pass, optional parent email, self-hosting guide verified end to end.
- [ ] A restore from a backup has actually been done once
- [ ] Deploys need the owner's approval in GitHub
- [ ] Facts on the cards have been checked against a reliable geological source
- [ ] A family's own quests, rewards and trips have been signed off by its parents (done privately, per deployment)

### Later
Chapter two, which must be ready before the hero reaches 120 quests. More cards. A second hero is out of scope.

## Known gaps

- **Card facts are unverified.** The mineral blurbs came from general knowledge. Check each against a reliable source before launch.
- **Trip details go stale.** Check hours, prices and booking rules before anyone promises a trip.
- **Tablet behavior is untested.** Test early: sign-in surviving a restart, sticker dragging, and dragon drawing speed.
- **Free plan limits change.** Confirm current Workers, D1 and Email Service limits during milestone 0.
