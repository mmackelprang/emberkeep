# Privacy

EmberKeep is for one family, and nobody else. This page says plainly what is stored and who can see it. Share it with every adult in the family.

## Who runs it

Whoever deploys EmberKeep (the "owner") controls the Cloudflare account and the database, so they could technically read everything in it. Tell the parents that plainly. Cloudflare hosts the data under its own terms.

## What is stored

- Names as you enter them, a role for each person, and a hash of each personal link and session (never the link itself)
- Quests, completions, rewards, claims, cards picked, sticker positions, trips and the wish list
- Messages and memes (140 characters each)
- Food field notes, only if the optional module is turned on

There is no email address, location, photo, birthday or health record, unless someone types one into a quest name. Please don't.

## Who sees what

| | Hero | Parents | Grandparents |
|---|---|---|---|
| Private quests | Yes | Yes | **Never**, not even counts or stickers |
| Shared quests | Yes | Yes | Only as conversation starters |
| Levels, skills, dragon, story | Yes | Yes | Yes |
| Messages and memes | Yes | **All of them** | Their own, and the meme exam |
| Food field notes | Yes | Yes | **Never** |

The server builds a separate answer for each role, so private things never leave it for a grandparent's device. Making a quest private later also hides its past entries.

## What never happens

- No analytics, ads, trackers or third-party scripts. Fonts are self-hosted.
- No sign-up and no public pages. Signed-out visitors see only "Ask your family for your link." Search engines are told not to index it.
- No AI services or outside APIs receive family data.
- Server logs record method, route, status and duration. They never record names, message text, links or cookies.

## In this public repository

The code is public, but **no family's details are**. Each family's names, places, quests, rewards and trips live only in their gitignored `family/` folder and their own database. A pre-commit hook blocks commits that contain words the family has listed as private.
