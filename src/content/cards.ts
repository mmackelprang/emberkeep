// Cards: 10 minerals and 8 dragons, ported from the prototype. Same for every family.
// A family may override a card's name or note (family.json cardNames/cardNotes, stored in
// the card_overrides table) to add local trivia. Mineral art must match the prototype byte
// for byte (scripts/compare-art.mjs).

import { SKINS, type SkinId } from "./dragon.ts";

export type CardKind = "mineral" | "dragon";

export interface Card {
  id: string;
  name: string;
  kind: CardKind;
  /** One line of dry trivia. Facts are unverified until milestone 6. */
  note: string;
  /** CSS background for the art panel */
  background: string;
  /** Dragon cards: the skin they unlock */
  skin?: SkinId;
}

type Colors = readonly string[];
const c = (cs: Colors, i: number): string => {
  const v = cs[i];
  if (v === undefined) throw new Error(`card art: no colour ${i}`);
  return v;
};

// Mineral art, generated from constants (allowed into innerHTML, docs/RULES.md).
export const shard = (x: number, y: number, w: number, h: number, a: number, cs: Colors) =>
  `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-w} 0V${-h}L0 ${-h - w * 1.3}V0Z" fill="${c(cs, 0)}"/><path d="M0 0V${-h - w * 1.3}L${w} ${-h}V0Z" fill="${c(cs, 1)}"/><path d="M${-w * .35} 0V${-h - w * .8}L${w * .3} ${-h - w * .85}V0Z" fill="${c(cs, 2)}" opacity=".6"/></g>`;

const ART = {
  cluster: (cs: Colors) => shard(70, 142, 13, 48, -32, cs) + shard(136, 142, 14, 52, 30, cs) + shard(86, 146, 16, 72, -13, cs) + shard(118, 146, 15, 66, 14, cs) + shard(102, 150, 18, 88, 0, cs) + `<path d="M40 150q20-20 60-14t62 14q-20 12-62 12t-60-12z" fill="#5b4148"/>`,
  plates: (cs: Colors) => ([[60, 92, -18, 30], [128, 80, 24, 34], [94, 108, 6, 40], [140, 120, -10, 26], [62, 128, 14, 24]] as const).map(([x, y, a, s]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-s} ${-s * .7}L${-s * .7} ${-s}H${s * .7}L${s} ${-s * .7}V${s * .7}L${s * .7} ${s}H${-s * .7}L${-s} ${s * .7}Z" fill="${c(cs, 0)}"/><path d="M${-s * .7} ${-s * .7}H${s * .7}L${-s * .7} ${s * .7}Z" fill="${c(cs, 2)}" opacity=".6"/><path d="M${-s} ${s * .7}L${-s * .7} ${s}H${s * .7}L${s} ${s * .7}V${s * .95}L${s * .7} ${s * 1.2}H${-s * .7}L${-s} ${s * .95}Z" fill="${c(cs, 1)}"/></g>`).join(""),
  bands: (cs: Colors) => [1, .84, .68, .52, .37, .22].map((k, i) => `<path transform="translate(100 86) scale(${k})" d="M-78 6C-80-40-34-62 6-56S82-34 78 10 34 60-10 58-76 44-78 6Z" fill="${c(cs, i % cs.length)}"/>`).join("") + '<path d="M44 58q24-24 58-22" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".5"/>',
  nodule: (cs: Colors) => `<path d="M30 98C26 52 66 28 104 32s72 28 66 68-44 48-76 44-60-18-64-46z" fill="${c(cs, 0)}"/><path d="M96 144c34 4 70-6 74-44 4-30-20-58-50-66 24 30 22 82-24 110z" fill="${c(cs, 1)}"/>${cs[3] ? `<path d="M32 88l34 12 20-28 30 20 18-40M66 100l12 40M116 92l10 34 42-10M86 72l-8-36" stroke="${cs[3]}" stroke-width="4" fill="none"/>` : ""}<path d="M56 64q18-20 46-20" stroke="${c(cs, 2)}" stroke-width="8" stroke-linecap="round" fill="none" opacity=".75"/>`,
  point: (cs: Colors) => `<g transform="rotate(24 100 86)"><path d="M100 14L132 46V126L100 158L68 126V46Z" fill="${c(cs, 0)}"/><path d="M100 14L132 46V126L100 158Z" fill="${c(cs, 1)}"/><path d="M100 14L112 50V122L100 158L86 122V50Z" fill="${c(cs, 2)}" opacity=".75"/></g>`,
  melon: (cs: Colors) => `<g transform="rotate(16 100 86)"><path d="M66 24h68v124H66z" fill="${c(cs, 0)}"/><path d="M78 24h44v124H78z" fill="${c(cs, 1)}"/><path d="M90 24h12v124H90z" fill="${c(cs, 2)}" opacity=".7"/><path d="M66 24l14-12h40l14 12z" fill="#fff" opacity=".7"/><path d="M72 24v124M128 24v124" stroke="#1d5b46" stroke-width="2"/></g>`,
} as const;

type ArtKind = keyof typeof ART;

const MINERALS: readonly (readonly [id: string, name: string, art: ArtKind, colors: Colors, background: string, note: string])[] = [
  ["amethystm", "Amethyst", "cluster", ["#b58be0", "#6d3fa3", "#e6cffa"], "#2f1b45", "Purple quartz. The colour comes from a little iron and a lot of patience."],
  ["fireagate", "Fire agate", "bands", ["#7a2c18", "#e06a2b", "#f2b23e", "#4f9a5e", "#b23a2a", "#ffd98a"], "#371816", "Super-thin iron layers split the light. It is a rock with a lighting budget."],
  ["turq", "Turquoise", "nodule", ["#4cc3ba", "#24898a", "#c3f2e6", "#6b4a33"], "#173b44", "The blue comes from copper. People have traded it for thousands of years."],
  ["wulf", "Wulfenite", "plates", ["#f0872a", "#a84a12", "#ffd27a"], "#40200f", "Grows in thin orange windows, for no reason we respect."],
  ["wood", "Petrified wood", "bands", ["#5a3526", "#c9793f", "#e9b070", "#9c3f2c", "#f0d3a0", "#6f4a3a"], "#2d2030", "A tree that turned to quartz over 200 million years ago. Committed to the bit."],
  ["tear", "Apache tear", "nodule", ["#3a3440", "#17141c", "#a79fb5"], "#6a4256", "Obsidian, a volcanic glass. Looks black until you hold it up to the sun."],
  ["azur", "Azurite", "cluster", ["#4f7fe8", "#1c3fa0", "#b5cdfb"], "#141f45", "Copper again, but blue. Give it long enough and it can turn into malachite."],
  ["mala", "Malachite", "bands", ["#0f6b4d", "#2fa877", "#0b4d3a", "#58cf9c", "#1a8260", "#8fe6bd"], "#10302c", "Green copper mineral with stripes. Was once ground up for paint."],
  ["dpquartz", "Double-point quartz", "point", ["#dbe7ee", "#8fa6b8", "#ffffff"], "#2d3a4f", "Not a diamond. A quartz crystal with two points and excellent marketing."],
  ["tour", "Watermelon tourmaline", "melon", ["#3f9b6d", "#ee6f9b", "#ffd0de"], "#33203c", "Pink and green in one crystal. Do not eat."],
];

/** Mineral art SVG bodies by card id (no <svg> wrapper; viewBox 0 0 200 172). */
export const MINERAL_ART: Readonly<Record<string, string>> = Object.fromEntries(
  MINERALS.map(([id, , kind, colors]) => [id, ART[kind](colors)]),
);

const DRAGON_NOTES: Readonly<Record<SkinId, string>> = {
  agate: "Your first dragon. Runs warm. Denies stealing the blanket.",
  amethyst: 'Extremely calm. Has been called "a lamp" and took it well.',
  turquoise: "Collects shiny things. Calls it research.",
  obsidian: "Silent. Dramatic. Afraid of one specific pigeon.",
  azurite: "Reads the whole manual, then does it differently.",
  wulfenite: "Wakes up at full volume. Is working on that.",
  rose: "Kind to everyone. Remembers everything.",
  opal: "Changes color depending on who asked.",
};

export const CARDS: readonly Card[] = [
  ...MINERALS.map(([id, name, , , background, note]): Card => ({ id, name, kind: "mineral", note, background })),
  ...(Object.keys(DRAGON_NOTES) as SkinId[]).map((skin): Card => ({
    id: skin,
    name: `${SKINS[skin].n} dragon`,
    kind: "dragon",
    note: DRAGON_NOTES[skin],
    background: `linear-gradient(${SKINS[skin].d},${SKINS[skin].w})`,
    skin,
  })),
];

/** Every hero starts with this dragon. It is not a pick. */
export const STARTER_CARD = "agate";

/** The fixed order cards are offered in, three at a time. Every card except the starter, once. */
export const CARD_ORDER: readonly string[] = ["turq", "amethyst", "dpquartz", "fireagate", "obsidian", "wulf", "tear", "turquoise", "tour", "amethystm", "azurite", "wood", "mala", "wulfenite", "azur", "rose", "opal"];

export const cardById = (id: string): Card | undefined => CARDS.find((card) => card.id === id);
