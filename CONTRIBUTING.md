# Contributing

Thanks for helping. EmberKeep is meant to be safe for kids and easy for any family to run.

1. **Read [docs/RULES.md](docs/RULES.md) first.** The "Never break these" list isn't negotiable: a pull request that adds streaks, randomness, body-related content or tracking won't be merged.
2. **No personal information**, yours or anyone's, in code, tests, fixtures, commits, issues or pull requests. Use "Hero", "Parent A" and "Grandma". Turn on the privacy hook: `git config core.hooksPath .githooks`.
3. **One change per pull request**, linked to an issue. Milestones are tracked as issues.
4. **Before opening a pull request:** `npm run check` passes (lint, types, tests and the privacy scan), and you've looked at any changed screen at 800x1280, 1280x800 and 375x812.
5. **Ask before adding a runtime dependency.**
6. Auth, sessions, role filtering, migrations, deploy workflows and dependency changes always get the owner's review. They are never auto-merged.

## Adding content

- **Cards, stickers and story** are code content in `src/content/` (from milestone 1). Ids must be unique; tests check this.
- **Quests, rewards and trips** are not code. They belong in each family's own `family/family.json` and database. Improvements to the generic examples go in `family.example/family.json`.
- Copy is dry, short and a little odd. Never cute, never preachy.

## Reporting a security problem

See [SECURITY.md](SECURITY.md). Please don't open a public issue for it.
