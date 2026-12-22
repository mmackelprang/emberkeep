# Self-hosting

> Written ahead of the code. The commands below become real as milestones land (seed and invite in milestones 1 and 2, the deploy workflow in milestone 6). This page is checked end to end in milestone 6.

EmberKeep runs on one free Cloudflare account per family: a Worker serves the site and API, and a D1 database holds the family's data. A handful of people uses a small fraction of the free plan (December 2026: 100,000 Worker requests a day, and 5 million rows read and 100,000 rows written a day in D1). Check Cloudflare's pricing pages for current limits.

## What you need

- A computer with Node.js 22.18 or newer and git
- A free Cloudflare account, with two-factor sign-in turned on
- Optionally, a GitHub account, to deploy through GitHub Actions with your own approval step

## 1. Prepare your family file

```sh
git clone https://github.com/mmackelprang/emberkeep.git
cd emberkeep
cp -r family.example family
git config core.hooksPath .githooks
npm ci
```

Edit `family/family.json` (see [CUSTOMIZING.md](CUSTOMIZING.md)). Try it locally with `npm run dev`.

## 2. Create the database

```sh
npx wrangler login
npx wrangler d1 create emberkeep
```

Put the database id it prints into `wrangler.jsonc` in **your own fork or a local copy**. Don't open a pull request with your database id.

## 3. Deploy and seed

```sh
npx wrangler d1 migrations apply emberkeep --remote
npm run seed -- --remote --yes --file family/family.json
npm run deploy
```

Seeding only runs on an empty database: it refuses if the database already has settings or quests. It prints counts, never names.

## 4. Invite your family

Run once per person, and send each link privately (in person, or in a private message):

```sh
SITE=https://emberkeep.<your-account>.workers.dev
npm run invite -- --remote --yes --site $SITE --role hero --name "Hero"
npm run invite -- --remote --yes --site $SITE --role parent --name "Parent A"
npm run invite -- --remote --yes --site $SITE --role grandparent --name "Grandma"
```

Each prints `https://<your-site>/#join=<token>` once. Only a hash is stored. Use the names people will see in the app; they live only in your database. To try it locally first, leave out `--remote --yes --site`; links then point at `http://localhost:5173`. For the hero, open the link on their tablet and bookmark the page after it signs in.

## Backups

Export the database monthly and before every migration, and keep the file somewhere private:

```sh
npx wrangler d1 export emberkeep --remote --output backups/emberkeep-$(date +%F).sql
```

`backups/` and `*.sql` exports are gitignored. Never commit them or upload them anywhere public. Practise a restore once into a scratch database, so you know it works.

## Deleting everything

One documented command (added in milestone 6) wipes the family's data. Deleting the D1 database and the Worker in the Cloudflare dashboard removes everything for good.

## Deploying through GitHub (optional)

Create a `production` environment in your repository that requires your approval, and store a Cloudflare API token there, limited to this Worker and database. Pull request CI never needs Cloudflare secrets.

## Your own domain

The free `*.workers.dev` address works. A custom domain is optional, but the evening parent email may need a domain onboarded to Cloudflare Email Service.
