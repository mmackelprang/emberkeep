// The five skills. Same for every family.

export const SKILLS = {
  vit: { name: "Vitality", blurb: "Take care of yourself", ask: "Which quest was hardest today?" },
  ord: { name: "Order", blurb: "Home and chores", ask: "Which chore is secretly not that bad?" },
  lore: { name: "Lore", blurb: "School", ask: "What was the most interesting thing at school this week?" },
  calm: { name: "Calm", blurb: "Steady your fire", ask: "What helps you stay calm?" },
  heart: { name: "Heart", blurb: "Look out for others", ask: "What happened, and how did the other person react?" },
} as const;

export type SkillId = keyof typeof SKILLS;
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];

/** A mastered private quest's sticker never names the quest (docs/SPEC.md section 3). */
export const privateMasteredLabel = (skill: SkillId) => `${SKILLS[skill].name} habit`;
