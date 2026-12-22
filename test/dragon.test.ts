// dragon.ts renders all 8 skins at all 4 stages without errors. Byte-for-byte equality with
// the prototype is checked by scripts/compare-art.mjs (part of npm run check).
import { describe, expect, it } from "vitest";
import { drawDragon, SKIN_IDS, STAGES } from "../src/content/dragon.ts";

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe("drawDragon", () => {
  it("has 8 skins and 4 stages", () => {
    expect(SKIN_IDS).toHaveLength(8);
    expect(STAGES).toHaveLength(4);
  });

  for (const skin of SKIN_IDS)
    for (const stage of STAGES)
      it(`renders ${skin} at stage ${stage}`, () => {
        const svg = drawDragon(skin, stage);
        expect(svg.startsWith('<svg viewBox="0 -20 800 540"')).toBe(true);
        expect(svg.endsWith("</svg>")).toBe(true);
        expect(svg).not.toMatch(/NaN|undefined|Infinity|ID\)/);
        expect(count(svg, /<g[ >]/g)).toBe(count(svg, /<\/g>/g));
        expect(svg).toContain(`url(#B_${skin}${stage})`);
      });

  it("draws different stages differently, and the same call the same way", () => {
    expect(drawDragon("agate", 0)).not.toBe(drawDragon("agate", 3));
    expect(drawDragon("opal", 1)).toBe(drawDragon("opal", 1));
  });
});
