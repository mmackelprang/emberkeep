#!/usr/bin/env node
// Proves the ported art matches the prototype byte for byte: the dragon (8 skins x 4
// stages) and the mineral card art. Run with `npm run compare-art`. Needs Node 22.18+
// (it imports the TypeScript sources directly).
import { readFileSync } from "node:fs";
import vm from "node:vm";

const { SKIN_IDS, drawDragon } = await import("../src/content/dragon.ts");
const { MINERAL_ART } = await import("../src/content/cards.ts");

const ctx = vm.createContext({});
vm.runInContext(readFileSync("prototype/dragon.js", "utf8") + ";globalThis.drawDragon=drawDragon;", ctx);
const html = readFileSync("prototype/index.html", "utf8");
const shard = html.match(/^const shard=.*$/m)[0];
const art = html.slice(html.indexOf("const art={"), html.indexOf("const CARDS=[")).trim();
const cards = html.slice(html.indexOf("const CARDS=["), html.indexOf("].map(a=>", html.indexOf("const CARDS=[")) + 1);
vm.runInContext(`${shard}\n${art}\n${cards};globalThis.protoArt=Object.fromEntries(CARDS.map(a=>[a[0],art[a[2]](a[3])]));`, ctx);

let bad = 0, n = 0;
for (const skin of SKIN_IDS)
  for (const st of [0, 1, 2, 3]) {
    n++;
    if (ctx.drawDragon(skin, st) !== drawDragon(skin, st)) { bad++; console.error(`dragon ${skin} stage ${st} differs`); }
  }
for (const [id, svg] of Object.entries(ctx.protoArt)) {
  n++;
  if (MINERAL_ART[id] !== svg) { bad++; console.error(`card art ${id} differs`); }
}
if (bad) { console.error(`compare-art: ${bad} of ${n} differ from the prototype`); process.exit(1); }
console.log(`compare-art: all ${n} renders match the prototype`);
