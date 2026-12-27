# Customizing EmberKeep for your family

Everything specific to your family lives in two places, and neither is in git:

1. **`family/family.json`** on the computer of whoever sets the site up. It's gitignored. It seeds a new database once.
2. **The production database.** After seeding, parents change everything from the Parents tab.

The code (cards, stickers, story, dragon art, game rules) is the same for every family.

## Set up your family file

```sh
cp -r family.example family
git config core.hooksPath .githooks   # turns on the privacy check before each commit
```

Then edit `family/family.json`, and load it into your local database with `npm run seed` (it checks the file first and lists every problem it finds):

| Field | What it is |
|---|---|
| `gameTitle` | What the game is called on every screen. Default `EmberKeep`. Parents can change it later. |
| `heroName`, `dragonName` | Shown in the game. Parents can change them later. |
| `timezone` | The hero's IANA time zone, such as `America/Chicago` or `Europe/London`. "Today" is worked out here, wherever other relatives live. |
| `quests` | Starting quests. Each has `name`, `skill` (`vit`, `ord`, `lore`, `calm` or `heart`), `kind` (`day`, `school` or `side`), `private` (true or false) and optionally `active: false`. Exactly one should have `"slug": "breather"`. |
| `rewards` | `name` and `cost` in embers (1 to 999). |
| `tripTiers` | Labels for the three tiers, such as "Close to home". |
| `trips` | `tier` (`day`, `weekend` or `big`), `name`, `details`, and optionally `endsOn` (`YYYY-MM-DD`) for events that end, so they disappear afterwards. |
| `cardNames`, `cardNotes` | Optional overrides for card names and blurbs by card id, to add local trivia. |
| `privateTerms` | Words that must never be committed: real names, your town, school, nearby venues. The pre-commit hook and `npm run privacy` refuse any commit that contains one. |

## Writing good quests

- **Say what to do, not what to stop.** "Use my indoor voice", not "Stop yelling".
- **Keep daily quests to three or four.** Side quests are optional extras.
- **Make it private when in doubt.** Private quests still count toward skills, but grandparents never see their names. Anything about hygiene, health or feelings should usually be private.
- **Nothing about bodies.** No quests about weight, size or how much to eat. If you use the optional food module, it's about exploring (looking, touching, smelling, tasting), and all four earn the same.
- **Master, don't delete.** Once a habit sticks (20 approvals), master it. It becomes a sticker.

## Rewards and embers

Daily and school quests pay 2 embers, and side quests pay 3. A reward costing 12 to 20 embers works out to a few days of effort. Rewards that are time together ("pick dinner", "an extra chapter at bedtime") tend to work better than things.

## Trips

Trips are what grandparents and the hero look forward to together. Unlock thresholds are 120, 240 and 480 approved quests, and they never go down. Put several ideas in each tier so the hero has a real choice.

## Optional modules

- **Food field notes** (`settings.food_notes`, off by default; a parent turns it on under Settings). The hero writes reviews of foods they explored ("Suspicious, but interesting"). Notes earn nothing and are never shown to grandparents.
- **Evening email to parents** (optional). It needs Cloudflare Email Service, and it only ever says how many quests are waiting.

## Keeping your details out of git

- `family/` is in `.gitignore`. Don't move files out of it into the repo.
- Turn on the hook: `git config core.hooksPath .githooks`.
- Run `npm run privacy` (or `node scripts/privacy-check.mjs`) to scan every tracked file.
- Don't put real names, places or health details in issues, pull requests or commit messages either.
