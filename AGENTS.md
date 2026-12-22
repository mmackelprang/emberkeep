# Agent instructions

Every session, before doing anything else, read **[docs/RULES.md](docs/RULES.md)**. It is binding. Then read `docs/HANDOFF.md` and `docs/SPEC.md`, and `docs/SPEC-REVIEW.md` for the open questions.

- One milestone per pull request. Stop for the owner's review after each.
- Never deploy, touch Cloudflare credentials or the production database, or create invite links.
- Never commit anything from `family/` (gitignored), and never write real names, places or health details anywhere in the repo, issues or pull requests. `npm run privacy` checks this.
- Quests, rewards and trips are data seeded from `family/family.json` (or `family.example/family.json`). Never hard-code them.
- The game title is the `game_title` setting, never a literal.
