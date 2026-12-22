// Messages to the hero, and the meme exam (docs/SPEC.md section 2).

import type { OkResponse } from "../../shared/api.ts";
import { ASK, MEME_VERDICTS } from "../../content/voice.ts";
import { fail } from "../errors.ts";
import { bumpRev } from "../game.ts";
import type { RouteDef } from "../policy.ts";
import { idParam, onlyKeys, oneOf, readBody, text } from "../validate.ts";

const VERDICTS = Object.keys(MEME_VERDICTS) as (keyof typeof MEME_VERDICTS)[];

export const talkRoutes: RouteDef[] = [
  {
    method: "POST",
    path: "/messages",
    access: ["parent", "grandparent"],
    handler: async (c) => {
      const me = c.get("person");
      if (!me) throw new Error("guard let a signed-out request through");
      const b = await readBody(c);
      onlyKeys(b, ["text"]);
      // The sender is whoever is signed in: there is no "From" picker (SPEC-REVIEW item 4).
      const body = text(b.text, "The message");
      await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO messages (person_id, body, created_at) VALUES (?, ?, ?)").bind(me.id, body, new Date().toISOString()),
        bumpRev(c.env.DB),
      ]);
      return c.json<OkResponse>({ ok: true, message: "Message sent." }, 201);
    },
  },
  {
    method: "POST",
    path: "/memes",
    access: ["hero"],
    handler: async (c) => {
      const b = await readBody(c);
      onlyKeys(b, ["text"]);
      const body = text(b.text, "The meme");
      await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO memes (body, created_at) VALUES (?, ?)").bind(body, new Date().toISOString()),
        bumpRev(c.env.DB),
      ]);
      return c.json<OkResponse>({ ok: true, message: "Exam sent. They are not ready." }, 201);
    },
  },
  {
    method: "POST",
    path: "/memes/:id/guess",
    access: ["grandparent"],
    handler: async (c) => {
      const me = c.get("person");
      const id = idParam(c.req.param("id"));
      if (!me || id === null) return fail(c, 404, "not_found", "No such meme.");
      const b = await readBody(c);
      onlyKeys(b, ["text"]);
      const guess = text(b.text, "The guess");
      // The first guess wins and locks the meme (SPEC-REVIEW item 10).
      const [update] = await c.env.DB.batch([
        c.env.DB.prepare("UPDATE memes SET guess = ?, guessed_by = ? WHERE id = ? AND guess IS NULL").bind(guess, me.id, id),
        bumpRev(c.env.DB),
      ]);
      if (update?.meta.changes) return c.json<OkResponse>({ ok: true, message: "Guess sent. Good luck." });
      if (await c.env.DB.prepare("SELECT 1 FROM memes WHERE id = ?").bind(id).first()) return fail(c, 409, "already_guessed", "Someone already guessed this one. Wait for the verdict.");
      return fail(c, 404, "not_found", "No such meme.");
    },
  },
  {
    method: "POST",
    path: "/memes/:id/verdict",
    access: ["hero"],
    handler: async (c) => {
      const id = idParam(c.req.param("id"));
      if (id === null) return fail(c, 404, "not_found", "No such meme.");
      const b = await readBody(c);
      onlyKeys(b, ["verdict"]);
      const verdict = oneOf(b.verdict, VERDICTS, "The verdict");
      // The feed entry goes first, guarded by the same condition as the update, inside one
      // transaction: a second, racing verdict finds the meme already marked and writes nothing.
      const [, update] = await c.env.DB.batch([
        c.env.DB.prepare("INSERT INTO feed (kind, body, ask, created_at) SELECT 'meme', ?, ?, ? FROM memes WHERE id = ? AND guess IS NOT NULL AND verdict IS NULL")
          .bind(`Marked a meme exam: ${MEME_VERDICTS[verdict]}`, ASK.meme, new Date().toISOString(), id),
        c.env.DB.prepare("UPDATE memes SET verdict = ? WHERE id = ? AND guess IS NOT NULL AND verdict IS NULL").bind(verdict, id),
        bumpRev(c.env.DB),
      ]);
      if (!update?.meta.changes) {
        const m = await c.env.DB.prepare("SELECT guess, verdict FROM memes WHERE id = ?").bind(id).first<{ guess: string | null; verdict: string | null }>();
        if (!m) return fail(c, 404, "not_found", "No such meme.");
        return fail(c, 409, m.guess === null ? "no_guess_yet" : "already_marked", m.guess === null ? "Nobody has guessed yet." : "Already marked.");
      }
      return c.json<OkResponse>({ ok: true, message: "Verdict delivered." });
    },
  },
];
