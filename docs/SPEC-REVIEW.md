# Spec review: contradictions and gaps

Done before any production code, as `docs/HANDOFF.md` asks. Each item has a proposed answer. Items are tagged with the milestone that first needs them.

**Decided 2026-12-22: the owner approved every proposed answer below**, along with the defaults named in the milestone 2 and 3 pull requests. A later change to any of them is a new decision, recorded here.

## Contradictions

Built so far: items 1, 5 and 6 (milestone 1); items 8, 9 and 13 (milestone 2: removal, link replacement by either parent with a parents-only feed record, and a D1-based rate limit of 10 sign-in attempts a minute per address); items 2, 7, 14, 15, 16 and 18 (milestone 3); items 4, 10, 11 and 12 (milestone 4); items 3, 17 and 19 (milestone 5).

**Look and feel, 2026-12-26:** the parents and grandparents approved the overall look and feel shown in the milestone 4 walkthrough. New screens reuse it.

1. **Stickers run out before the dragon grows up (M1).** SPEC section 4 gives one sticker per skill level gained, "in the order of `STK`", and the prototype's `STK` has 12. Guardian needs total level 16, which is 15 levels gained, and Ancient needs 31. From the 13th level on there is no sticker to give, yet rule 1 says the hero never loses anything.
   *Proposed:* write at least 31 stickers (one per level up to Ancient), and after the list ends, repeat a generic "Level N" sticker so a level always pays one.

2. **`Cache-Control: no-store` versus `If-None-Match` (M3).** With `no-store`, the browser keeps no copy and won't send `If-None-Match` itself.
   *Proposed:* not a real conflict, but say so: the client stores the last ETag and body in memory and sends `If-None-Match` explicitly when it polls. Keep `no-store`.

3. **"Never send it" versus mastered stickers (M4).** A public quest's mastered sticker carries the quest name. If a parent later makes that quest private, the name stays on the board, and the board is visible wherever stickers show.
   *Proposed:* like the feed, resolve `quest:<id>` stickers at read time from the quest's *current* `private` flag. Private shows the skill name ("Vitality habit").

4. **The prototype's grandparent message form has a "From" picker (M4).** SPEC section 7 signs each person in individually, so the sender is known.
   *Proposed:* drop the picker; the sender is the signed-in person.

## Missing

5. **How starting quests, rewards and trips reach the database (M1).** The handoff says to copy starter quests into `src/content/`, but they are per-family drafts that parents haven't approved, and the repo is public.
   *Proposed (now in SPEC section 10):* a seed script loads them from `family/family.json` (gitignored) or `family.example/family.json` into an empty database. Nothing family-specific in `src/content/`.

6. **The breather quest needs `slug = 'breather'` (M1).** Section 4 refers to "the breather quest", and the schema has `quests.slug`, but nothing says how it gets set.
   *Proposed:* the family file marks it with `"slug": "breather"`. Seeding fails if no quest or more than one quest has that slug.

7. **Deleting a reward that has claims (M3).** `DELETE /api/rewards/:id`, but `claims.reward_id` references it.
   *Proposed:* deleting sets `rewards.active = 0`. Claims keep their copied name and cost, as the schema already intends.

8. **Removing a person (M2).** There is a way to replace a link but none to remove someone, such as a relative who should no longer have access.
   *Proposed:* `DELETE /api/people/:id` for parents sets `active = 0` and ends their sessions. A parent can't remove themselves or the last active parent.

9. **Which links a parent may replace (M2).** Section 2 says parents replace "a person's link". Can one parent replace the other parent's?
   *Proposed:* yes. Both parents are equally trusted, and it's how a lost phone gets fixed. Every replacement is recorded in the feed for parents only.

10. **Several grandparents, one meme guess (M4).** `memes.guess` holds one guess, but there may be two or more grandparents.
    *Proposed:* the first guess wins and locks the meme. Others see it and wait for the verdict. A separate `meme_guesses` table is a possible later change.

11. **Feed entry kinds (M3 and M4).** `feed.kind` has no list of values.
    *Proposed:* `quest`, `card`, `story`, `level`, `stage`, `trip_unlocked`, `wish`, `mastered`, `meme` (a meme verdict; owner, 2026-12-22), plus `link_replaced`, which only parents see. Every feed reader lists the kinds it shows, so a new kind is hidden until someone decides who sees it. Conversation prompts per skill come from code content, as in the prototype.

12. **"Day N" on the grandparents' page (M4).** The prototype counts days the app was opened. The schema has `settings.started_on`.
    *Proposed:* Day N = days since `started_on` in the hero's time zone, plus one. Nothing that could read as attendance.

13. **Rate limiting on `/api/session` (M2).** No mechanism is named. Cloudflare's Rate Limiting binding exists, but its docs (December 2026) don't say whether the free plan includes it, and its counts are per location.
    *Proposed:* try the binding (10 attempts per 60 seconds per IP). If it isn't on the free plan, use a small D1 table keyed by hashed IP and minute. Decide in M2 after checking.

14. **Fonts (M0 or M5).** Rule 7 says self-host. The prototype loads Atkinson Hyperlegible and Grenze from Google Fonts.
    *Proposed:* bundle both. Both are under the SIL Open Font License, so include their licence files. This is a dependency addition, so the owner reviews it.

15. **Inline styles under the CSP (M3).** Bars and sticker positions use `style="..."`.
    *Proposed:* set them from script through the CSSOM (`el.style.width`), which `style-src 'self'` allows. No `'unsafe-inline'`.

16. **School days are all-or-nothing (M3).** One `school_break` switch covers holidays, but single days off (teacher days, holidays) aren't covered.
    *Proposed:* fine for launch. A parent can flip the switch for a day. A calendar can come later.

17. **The food notes module is optional (M5).** Not every family wants it.
    *Proposed (now in SPEC section 10):* `settings.food_notes`, off by default.

18. **The game title (M3).** The owner asked for a single setting.
    *Proposed (now in the schema and SPEC section 10):* `settings.game_title`, editable by parents.

19. **A parent's Trips tab: read-only or editable? (M5)** SPEC section 8 says parents get "read-only Cards and Trips", but section 2 says parents edit the trips list.
    *Chosen while the owner was away (2026-12-26), open to change:* section 2 wins. The parents' Trips tab edits the list, like the grandparents' page; the wish list stays the hero's. Cards stay read-only.

## Checked and consistent

- Card numbers: 10 minerals plus 8 dragons is 18. The starting dragon isn't a pick, so `ORDER` has 17, and 102 steps give 17 picks, matching the test table.
- Skill level formula and total level match the prototype's `lvl` and `total`.
- The `one_per_day` partial unique index matches "one completion per quest per day, counting `sent` and `approved`".
