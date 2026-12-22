// The canyon scene behind the dragon, ported from the prototype. Generated from constants, so it
// may go into innerHTML (docs/RULES.md).

import { shard } from "./cards.ts";
import { drawDragon, type SkinId, type Stage } from "./dragon.ts";

const cactus = (x: number, y: number, k: number, c: string) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M-9 0V-120a9 9 0 0 1 18 0V-52h14V-84a7 7 0 0 1 14 0V-40q0 6-6 6H9V0ZM-9 -40H-30q-6 0-6-6V-78a7 7 0 0 1 14 0V-56H-9Z" fill="${c}"/>`;

const STARS: readonly (readonly [number, number])[] = [[80, 60], [190, 120], [300, 40], [410, 90], [640, 34], [760, 80], [900, 50], [1010, 130], [1120, 70], [540, 70]];
const CRYSTALS = [[250, 496, 9, 34, -14], [272, 498, 12, 52, 4], [296, 498, 8, 28, 18], [928, 494, 9, 30, -12], [950, 496, 12, 46, 8]] as const;
const POS = { x: [345, 320, 300, 290], y: [166, 132, 106, 92], w: [510, 560, 600, 620], h: [344, 378, 405, 418] } as const;

/** The whole scene as one SVG string, with the dragon placed for its stage. */
export const drawScene = (skin: SkinId, stage: Stage): string =>
  `<svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#2c1540"/><stop offset=".45" stop-color="#8c2f57"/><stop offset=".8" stop-color="#f08a54"/></linearGradient><linearGradient id="ms" x2="0" y2="1"><stop stop-color="#a5433f"/><stop offset="1" stop-color="#5e2342"/></linearGradient></defs><rect width="1200" height="560" fill="url(#sky)"/>${STARS.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${1.5 + (i % 3)}" fill="#ffe9d6" opacity=".8"/>`).join("")}<circle cx="826" cy="330" r="130" fill="#ffc37a" opacity=".18"/><circle cx="826" cy="330" r="104" fill="#ffc37a"/><path d="M0 380H60L84 280H250L276 350H400L430 390H760L784 340H880L900 260H1060L1084 330H1200V560H0Z" fill="#c25b4c" opacity=".75"/><path d="M0 430H40L70 340H180L196 380H330L352 440H880L910 370H1000L1016 330H1130L1160 420H1200V560H0Z" fill="url(#ms)"/><path d="M70 340H180M66 362H190M1016 330H1130M910 372H1000M1010 352H1140" stroke="#e98a5e" stroke-width="4" opacity=".6"/>${cactus(160, 486, 1.1, "#331735")}${cactus(1050, 490, 1.35, "#331735")}${cactus(958, 476, .6, "#4b1f41")}<path d="M0 492Q180 460 330 484T640 488 940 482 1200 474V560H0Z" fill="#2a122e"/><path d="M0 492Q180 460 330 484T640 488 940 482 1200 474" stroke="#b0506a" stroke-width="3" fill="none"/>${CRYSTALS.map(([x, y, w, h, a]) => shard(x, y, w, h, a, ["#8ff0e0", "#2a9c97", "#e2fff8"])).join("")}${drawDragon(skin, stage, `x="${POS.x[stage]}" y="${POS.y[stage]}" width="${POS.w[stage]}" height="${POS.h[stage]}"`)}</svg>`;
