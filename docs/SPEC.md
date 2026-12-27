# Specification

EmberKeep: one family per deployment. Words in `code` are identifiers.

Where this and the prototype disagree, this wins. For copy, layout and art, the prototype wins.

## 1. Words

| Word | Meaning |
|---|---|
| Hero | The kid playing. Exactly one. |
| Quest | A real-life thing to do. Kinds: `day`, `school` (Monday to Friday, unless on school break), `side`. |
| Completion | One quest done on one day. `sent`, then `approved` or `returned`. |
| Steps | The number of approved completions, ever. Drives cards, story and trips. |
| Embers | Spending money for small rewards. |
| Private | Seen by the hero and parents only. |

## 2. Who can do what

| | Hero | Parent | Grandparent |
|---|---|---|---|
| See quests | Active ones | All | Never the list of quests to do; shared ones through the feed and the completed list |
| Mark a quest done | Yes | No | No |
| Approve or send back | No | Yes | No |
| Edit quests, rewards, names, game title, school break | No | Yes | No |
| Claim a reward | Yes | Marks it given | No |
| Pick cards, switch dragon, move stickers | Yes | No | No |
| See level, skills, steps, dragon, story | Yes | Yes | Yes |
| Trips: edit the list | No | Yes | Yes |
| Trips: wish list | Edits | Sees | Sees |
| Send a message to the hero | No | Yes | Yes |
| Memes | Asks and marks | Sees | Guesses |
| Food field notes | Writes | Sees | **Never** |
| Conversation starters | No | Yes | Yes, shared ones |
| Replace a person's link | No | Yes | No |

The owner (whoever deploys it) runs the database, so they could technically read everything. The parents should be told that plainly.

## 3. Privacy rules

- Build a separate response for each role from an allowlist. Don't build one response and delete fields.
- A feed entry about a quest stores `quest_id`. Filter at read time by the quest's *current* `private` flag, so making it private hides its history.
- A mastered private quest makes a sticker named for its skill, such as "Vitality habit", with no quest name.
- Skill levels include private quests. That's intended: grandparents see that Vitality went up, not why.
- Emails say how many quests are waiting. They never name one.
- Logs hold method, route pattern, status and duration. No bodies, names, query strings or tokens.

## 4. Game rules

Approved `day` and `school` quests pay 10 XP and 2 embers. Approved `side` quests pay 10 XP and 3 embers. The amounts are stored on the completion when it is approved, so later rule changes never alter the past.

Skills: `vit` Vitality, `ord` Order, `lore` Lore, `calm` Calm, `heart` Heart.

- **Skill level:** the XP needed to *leave* level `n` is `25 * n * (n + 1)`. Everyone starts at level 1.
- **Total level:** 1 + the sum of (skill level - 1) over the five skills.
- **Dragon stage:** Wyrmling from total level 1, Drake from 5, Guardian from 16, Ancient from 32.
- **Card picks earned:** `floor(steps / 6)`. The hero chooses from the next three not yet owned, in the fixed order in the prototype's `ORDER`. The hero starts with the Fire Agate dragon, which isn't a pick.
- **Stickers:** one for each skill level gained, in the order of `STK`, plus one for each mastered quest.
- **Story parts:** unlock at 5, 20, 45, 80 and 120 steps.
- **Trips:** day at 120 steps, weekend at 240, big at 480. Steps are never spent.
- **Mastery:** at 20 approvals, a parent may master a quest. It leaves the hero's list for good and becomes a sticker.
- **Ember balance:** embers paid minus the cost of claims. Never below zero.
- **One completion per quest per day**, counting `sent` and `approved`. After `returned`, the hero may send it again.
- **Day:** worked out on the server in the `timezone` setting (an IANA name such as `America/Chicago`, set from `family/family.json` at seeding; `UTC` if unset). A completion belongs to the day it was sent, even if it's approved later.
- **Breather:** finishing the 64 seconds sends the breather quest if it's active and unsent today. Leaving early costs nothing. The breather is always available, whether or not that quest is on.

### Test table

| Input | Expected |
|---|---|
| Skill XP 0, 49 | level 1 |
| Skill XP 50, 149 | level 2 |
| Skill XP 150 | level 3 |
| Skill XP 300 | level 4 |
| Skill XP 500 | level 5 |
| All five skills at 50 XP | total level 6, stage Drake, 5 stickers |
| Four skills at 50 XP, one at 0 | total level 5, stage Drake |
| Three skills at 50 XP, two at 0 | total level 4, stage Wyrmling |
| Steps 5, 6, 11, 12 | picks earned 0, 1, 1, 2 |
| Steps 102 or more | 17 picks, all 18 cards owned, no further picks offered |
| Steps 119, 120 | day trip locked, unlocked |
| Balance 14, reward costs 15 | refused, balance still 14 |
| Time zone `America/Los_Angeles`: quest sent 11:30 pm there, which is 2:30 am in New York | belongs to the Los Angeles day |
| `school` quest on a Saturday, or during school break | not listed |

## 5. Data

See `migrations/0001_init.sql`. XP, embers and steps are never stored as running totals; add them up from `completions` and `claims`. One family's rows are few enough that this stays cheap for years.

Do these in a single SQL statement or a D1 batch, so that a race can't pay twice:

- **Approve:** `UPDATE completions SET status='approved', ... WHERE id=? AND status='sent'`. If no row changed, return the current state as a success. The feed entries, which depend on that update, go in the same batch.
- **Claim:** `INSERT INTO claims ... SELECT ... WHERE` the balance covers the cost.
- **Pick:** insert with the next `pick_no` only if fewer picks are used than earned. The primary key and the unique card id stop the rest.

## 6. API

JSON under `/api`. Validate every body with a schema and cap text at 140 characters. Errors look like `{ "error": "code", "message": "plain words" }`.

| Method and path | Who | Does |
|---|---|---|
| `POST /api/session` | anyone | Swaps a link token for a session cookie |
| `DELETE /api/session` | signed in | Signs out |
| `GET /api/state` | signed in | Everything this person's screens need. Supports `If-None-Match`, returning 304 when nothing changed. |
| `POST /api/completions` | hero | `{ questId }`. Sending twice the same day is harmless |
| `POST /api/breather` | hero | Finishing the 64 seconds sends the breather quest, if it is on and unsent today. Leaving early never calls it |
| `POST /api/completions/:id/approve`, `/return` | parent | Deciding twice, or two parents at once, pays once. Sending back costs nothing |
| `POST /api/quests`, `PATCH /api/quests/:id` | parent | Create; edit, pause, make private |
| `POST /api/quests/:id/master` | parent | Only after 20 approvals |
| `POST /api/rewards`, `DELETE /api/rewards/:id` | parent | `{ name, cost }`, cost 1 to 999. Removing keeps the row for past claims |
| `POST /api/claims` | hero | `{ rewardId, requestId }`. Only if the balance covers it; a retry with the same `requestId` spends once |
| `POST /api/claims/:id/given` | parent | |
| `POST /api/cards` | hero | `{ cardId }`, must be one of the three offered (409 `not_offered`). The pick and its `card` feed entry share one guarded batch, so two tabs never pick more than earned (409 `no_pick`) |
| `PUT /api/dragon` | hero | `{ skin }`, must be owned: the starter or a picked dragon card (409 `not_owned`) |
| `PUT /api/board` | hero | `{ stickers: [{ id, x, y, angle }] }`: all sticker positions, last write wins. Only stickers the hero owns, each once; `x` and `y` 0 to 100, `angle` -45 to 45 |
| `POST /api/notes` | hero | `{ food, did, notes?, verdict }`. Only while `food_notes` is on; otherwise 404 for everyone. Earns nothing and writes no feed entry |
| `POST /api/memes` | hero | `{ text }` |
| `POST /api/memes/:id/guess` | grandparent | `{ text }`. The first guess wins and locks the meme; a later one gets 409 |
| `POST /api/memes/:id/verdict` | hero | `{ verdict }`: `correct`, `close` or `no`, once, after a guess. Writes a `meme` feed entry (owner, 2026-12-22) |
| `GET /api/completed` | signed in | Approved quests, newest first, 30 a page (`?before=<id>` for more). Hero and parents see all, and parents see who approved. Grandparents see only quests that are shared now (owner, 2026-12-22) |
| `POST /api/messages` | parent, grandparent | `{ text }`. The sender is whoever is signed in. The hero and parents read every message; grandparents read every grandparent's message, never the parents' (owner, 2026-12-22) |
| `POST /api/trips`, `DELETE /api/trips/:id` | parent, grandparent | `{ tier, name, details?, endsOn? }`. A trip with `endsOn` drops off every list the day after. Removing keeps the row and clears its wish |
| `PUT /api/wishes/:id`, `DELETE /api/wishes/:id` | hero | `:id` is the trip. Adding writes one `wish` feed entry, however many times it is tapped |
| `PATCH /api/settings` | parent | Names, game title, time zone, school break, `foodNotes`, and `tierLabels` (`day`, `weekend`, `big`, up to 60 characters each) |
| `GET /api/people` | parent | Active people: id, name, role |
| `POST /api/people/:id/link` | parent | Replaces a link and returns the new one once |
| `DELETE /api/people/:id` | parent | Removes someone's access. Not yourself, not the hero (SPEC-REVIEW item 8) |

Each change adds one to `settings.rev`, in the same batch. Use role plus `rev` plus the hero's current day as the ETag, so the screen also refreshes at midnight. The client polls every 30 seconds while visible, again on focus, and right after its own changes.

## 7. Sign-in and security

1. `npm run invite -- --role parent --name "Parent A"` makes 32 random bytes and stores only their SHA-256 hash. It prints `https://<site>/#join=<token>` once.
2. The page reads the token from the fragment, posts it to `/api/session`, and clears the address bar with `history.replaceState`. Fragments never reach server logs.
3. The server sets a random session id in a cookie: `__Host-` prefix, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 180 days, renewed on use. It stores only the hash.
4. Links can be used again until replaced, because tablets lose cookies. Replacing a link ends that person's sessions.

Also required:

- Reject changes whose `Origin` isn't the site's own.
- Rate-limit `/api/session`. Invalid tokens all get the same answer.
- Content security policy with `default-src 'self'`, no inline script and `frame-ancestors 'none'`. Inline styles may be needed for the bars and sticker positions; prefer setting them from script.
- `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store` on `/api`, with ETags handled by the app.
- The signed-out page says only "Ask your family for your link."

## 8. Screens

Port them from the prototype. The hero gets Quests, Cards, Stickers and Trips. A parent gets Parents, plus read-only Cards and a Trips tab where they edit the list and see the wish list (SPEC-REVIEW item 19). A grandparent gets one page, trips included. Drop the sample-progress bar, "Start a new game" and "Skip to tomorrow".

- Portrait tablet at 800x1280 is the main target. Nothing scrolls sideways at 360 pixels.
- Touch targets at least 44 pixels, body text at least 16 pixels, visible focus, WCAG AA contrast.
- Respect reduced motion. No sound, flashing, or confetti that can't be turned off.
- Keep every control in the same place from day to day. Predictable beats clever.
- Say what happened in plain words after each action, in the dragon's voice for the hero and neutrally for adults.
- Aim for under 200 KB of compressed JavaScript and a first screen within 3 seconds on the tablet. Cache the drawn dragon by skin and stage.

## 9. Operations

- **Environments:** local and production. Production deploys from `main` through a GitHub environment that needs the owner's approval. The Cloudflare token is limited to this Worker and database and lives only in that environment.
- **Backups:** the owner exports the database monthly and before every migration, and keeps the file private. Never commit it or upload it as a CI artifact.
- **Email (optional):** a scheduled job at 7 pm in the hero's time zone sends parents "3 quests are waiting" when there are any. As of December 2026, Cloudflare's docs say that on the Workers Free plan Email Sending only goes to verified destination addresses in your account, which is free on every plan, and that the sender domain must be onboarded to Email Service. Confirm before building it.
- **Deleting it all:** one documented command that wipes the family's data.

## 10. Content, data and configuration

- **The game title** is the `game_title` setting (default `EmberKeep`). Every screen, the page `<title>` and emails read it. Parents can change it, so the hero can rename the game.
- **Code content** (`src/content/`): cards and their art, sticker names, story, dragon lines, trip tier thresholds. Same for every family. A family may override card names and blurbs (`cardNames`, `cardNotes`) to add local trivia.
- **Family data** (database, seeded once): quests, rewards, trips, trip tier labels, hero and dragon names, game title, time zone. `npm run seed` validates it (`src/shared/family.ts`) and loads it into an empty database; `family.example/family.json` is the generic default. Trip tier labels live in `settings` and card name and note overrides in `card_overrides` (migration 0002). After seeding, parents edit everything in the app. Seeding never overwrites a database that already has quests.
- **`family/` is gitignored.** It also holds `privateTerms`, a list of words (names, town, school, nearby venues) that the pre-commit hook and `npm run privacy` refuse to let into git.
- **Food field notes are an optional module**, controlled by the `food_notes` setting (off by default). When off, the Field notes section and `POST /api/notes` are absent for everyone. Rules 3 and 4 in `docs/RULES.md` apply whenever it is on.
