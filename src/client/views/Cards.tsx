// Cards: pick one every six quests, switch dragon, and see how the dragon grows. Parents see it
// read-only. Ported from the prototype.
import { useState } from "preact/hooks";
import { CARDS, MINERAL_ART, type Card } from "../../content/cards.ts";
import { drawDragon, type SkinId } from "../../content/dragon.ts";
import type { CardText, HeroState, ParentState } from "../../shared/api.ts";
import { STAGE_FROM, STAGE_NAMES, STEPS_PER_PICK } from "../../shared/rules.ts";
import { send } from "../net.ts";
import { Alert } from "../parts.tsx";

const KIND_LABEL = { mineral: "Mineral", dragon: "Dragon" } as const;

/** A card with the family's own name or note, if they set one. */
const withText = (card: Card, overrides: readonly CardText[]): Card => {
  const o = overrides.find((x) => x.id === card.id);
  return { ...card, name: o?.name ?? card.name, note: o?.note ?? card.note };
};

/** Card art: generated from our own constants, the allowed use of innerHTML (docs/RULES.md). */
const art = (card: Card): string =>
  card.skin
    ? drawDragon(card.skin, 3).replace('viewBox="0 -20 800 540"', 'viewBox="330 10 390 312" preserveAspectRatio="xMidYMid slice"')
    : `<svg viewBox="0 0 200 172" aria-hidden="true">${MINERAL_ART[card.id] ?? ""}</svg>`;

const CardFace = ({ card, children }: { card: Card; children?: preact.ComponentChildren }) => (
  <div class="tc" style={{ "--g": card.background, "--r": card.skin ? "#2aa79b" : "#c98148" }}>
    {/* eslint-disable-next-line no-restricted-syntax */}
    <div class="art" dangerouslySetInnerHTML={{ __html: art(card) }} />
    <h3>{card.name}</h3>
    <p class="k">{KIND_LABEL[card.kind]}</p>
    <p>{card.note}</p>
    {children}
  </div>
);

export const Cards = ({ s, refresh }: { s: HeroState | ParentState; refresh: () => Promise<void> }) => {
  const [say, setSay] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hero = s.role === "hero";
  const { cards } = s;
  const skin: SkinId = s.dragonSkin;
  const all = CARDS.map((c) => withText(c, cards.overrides));
  const owned = cards.owned.map((id) => all.find((c) => c.id === id)).filter((c): c is Card => c !== undefined);
  const offer = cards.offer.map((id) => all.find((c) => c.id === id)).filter((c): c is Card => c !== undefined);
  const missing = all.filter((c) => !cards.owned.includes(c.id));
  const dragonName = hero ? s.dragonName : s.settings.dragonName;

  const act = async (method: "POST" | "PUT", path: string, body: unknown) => {
    setBusy(true);
    const r = await send(method, path, body);
    setBusy(false);
    setSay(r.ok ? r.message : null);
    setProblem(r.ok ? null : r.message);
    await refresh();
  };

  return (
    <div class="wrap">
      <h1>Cards</h1>
      {say ? <p class="status" role="status">{say}</p> : null}
      <Alert text={problem} />
      <p>
        {owned.length} of {all.length} collected. {hero ? "You pick" : `${s.settings.heroName} picks`} a card every {STEPS_PER_PICK} quests. No duplicates, no mystery packs.
      </p>
      {hero && offer.length ? (
        <section>
          <h2>Pick one. The others will be back.</h2>
          <div class="deck">
            {offer.map((c) => (
              <CardFace key={c.id} card={c}>
                <button type="button" disabled={busy} onClick={() => void act("POST", "/cards", { cardId: c.id })}>Take this one</button>
              </CardFace>
            ))}
          </div>
        </section>
      ) : cards.nextPickIn !== null ? (
        <p class="small">{cards.picksAvailable > 0 && !hero ? `${cards.picksAvailable} pick waiting.` : `Next pick in ${cards.nextPickIn} quests.`}</p>
      ) : null}
      <section>
        <h2>{hero ? "Your collection" : "The collection"}</h2>
        <div class="deck">
          {owned.map((c) => (
            <CardFace key={c.id} card={c}>
              {hero && c.skin ? (
                <button type="button" class={skin === c.skin ? "on" : ""} aria-pressed={skin === c.skin} disabled={busy} onClick={() => void act("PUT", "/dragon", { skin: c.skin })}>
                  {skin === c.skin ? "With you now" : "Travel with this one"}
                </button>
              ) : null}
            </CardFace>
          ))}
          {missing.map((c) => (
            <div class="lock" key={c.id}>
              <span>
                {KIND_LABEL[c.kind]}
                <br />
                Not found yet
              </span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>How {dragonName} grows</h2>
        <div class="grow">
          {STAGE_NAMES.map((name, i) => (
            <div key={name} class={s.progress.stage === i ? "on" : ""}>
              {/* eslint-disable-next-line no-restricted-syntax */}
              <div dangerouslySetInnerHTML={{ __html: drawDragon(skin, i as 0 | 1 | 2 | 3) }} />
              <b>{name}</b>
              <br />
              <span class="small">Level {STAGE_FROM[i]}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
