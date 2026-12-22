# EmberKeep

A small, private website that turns a kid's everyday habits into quests, collectible cards and a dragon that grows up alongside them. Parents approve quests from their phones. Grandparents and other relatives far away see progress, send messages and get real things to talk about.

One family runs its own copy on Cloudflare's free plan. No accounts, no app store, no ads, no tracking, and nobody outside the family can see anything.

> **Status: early development.** A clickable prototype works today (`prototype/index.html`). The real site is being built in milestones; see [docs/HANDOFF.md](docs/HANDOFF.md) and the [milestone issues](../../issues). Until milestone 3 lands there is nothing to deploy.

---

## Why it's built this way

EmberKeep follows a few promises that make it safe for a kid to use for years:

- **You never lose anything.** No streaks, no XP loss, no expiring rewards, no "you missed a day". A quest a parent sends back costs nothing.
- **Nothing random.** No loot boxes or mystery packs. The kid sees the choices and picks.
- **Private means private.** Quests a parent marks private never reach grandparents' screens, enforced by the server, not just hidden in the page.
- **Nothing about bodies.** No weight, size, calories or eating targets, anywhere.
- **No strangers.** No sign-up, public pages, analytics, third-party scripts or AI services touching family data.

The full list is in [docs/RULES.md](docs/RULES.md).

## How it plays

| Who | What they do |
|---|---|
| **Hero** (the kid, on a tablet) | Marks quests done, earns XP in five skills (Vitality, Order, Lore, Calm, Heart) and embers to spend on small rewards, picks a card every 6 approved quests, decorates a sticker board, unlocks story chapters and trips, and asks grandparents "meme exam" questions. |
| **Parents** (on their phones) | Approve a finished quest or send it back for a chat, at no cost. Edit quests, rewards, trips and names, and hand out rewards. |
| **Grandparents and relatives** | See levels, the dragon and the story, get conversation starters ("What kind thing did you do?"), send messages, guess memes, and plan trips the hero is working toward. |

Approved quests count toward three trip tiers: a day trip, a weekend trip and a big adventure. Progress never goes down.

## Try the prototype

The prototype is one HTML file that saves to your browser only. It shows every role on one device, with sample progress.

```sh
git clone https://github.com/mmackelprang/emberkeep.git
cd emberkeep
# then open prototype/index.html in a browser
```

## Run your own (once milestone 3 is done)

1. **Make it yours, privately.** Copy `family.example/` to `family/` and edit `family/family.json`: your quests, rewards, trips, time zone and game title. `family/` is gitignored. See [docs/CUSTOMIZING.md](docs/CUSTOMIZING.md).
2. **Develop locally:** `npm ci`, then `npm run dev`.
3. **Deploy** to your own free Cloudflare account and send each family member a personal link. See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).

## Development

Needs Node.js 22.18 or newer. No Cloudflare account is needed for local work.

```sh
npm ci
git config core.hooksPath .githooks   # privacy check before each commit
npm run dev                            # applies migrations to a local D1, then serves http://localhost:5173
npm run seed                           # loads family/family.json (or the example) into the empty local D1
npm run check                          # lint, types, tests and the privacy scan (what CI runs)
npm run build                          # production build into dist/
```

Local database state lives in `.wrangler/` (gitignored). Delete that folder, then `npm run dev` and `npm run seed`, to start over.

`npm run compare-art` proves the ported dragon and card art still match the prototype byte for byte (it is part of `npm run check`).

## Documentation

| Document | For |
|---|---|
| [docs/FAMILY-GUIDE.md](docs/FAMILY-GUIDE.md) | Everyone in the family: how to use it, role by role |
| [docs/CUSTOMIZING.md](docs/CUSTOMIZING.md) | Parents and the person setting it up: quests, rewards, trips, title, privacy |
| [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md) | The person deploying it: Cloudflare, links, backups, deleting everything |
| [docs/PRIVACY.md](docs/PRIVACY.md) | What is stored, who sees what, and what never leaves the family |
| [docs/SPEC.md](docs/SPEC.md) | The specification: roles, game rules, data, API, security, screens |
| [docs/SPEC-REVIEW.md](docs/SPEC-REVIEW.md) | Open questions in the spec and proposed answers |
| [docs/HANDOFF.md](docs/HANDOFF.md) | The build plan and milestones |
| [docs/RULES.md](docs/RULES.md) | Rules every contributor and coding agent follows |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |

## Tech

TypeScript, Preact and Vite in the browser. Hono on Cloudflare Workers with a D1 (SQLite) database on the server. Vitest for tests. One family per deployment.

## License

[MIT](LICENSE). The bundled fonts, when added, keep their own SIL Open Font License.
