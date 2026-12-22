// The optional food field notes module (settings.food_notes, off by default).
// Exploring, never eating: all four ways count the same, and notes earn nothing (docs/RULES.md 4).

export const FOOD_DID = { looked: "Looked at it", touched: "Touched it", smelled: "Smelled it", tasted: "Tasted it" } as const;
export const FOOD_VERDICTS = { return: "Would return", suspicious: "Suspicious, but interesting", not_today: "Not today", banned: "Banned from the canyon" } as const;
