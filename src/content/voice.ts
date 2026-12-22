// The dragon's voice and conversation starters. Dry, short, a little odd. Never cute, never preachy.

/** Things the dragon says when the hero taps "Talk to <dragon>". */
export const DRAGON_LINES: readonly string[] = [
  "I counted the stars. Some of them were planes.",
  "I am not lost. The canyon moved.",
  "A goose looked at me today. I have not recovered.",
  "I would explain the lore, but we only have six hours.",
  "I found a rock. His name is Kevin. He is doing well.",
  "You may proceed. I was going to nap regardless.",
  "Broccoli is a tiny tree. I feel enormous.",
];

/** Feedback after actions, in the dragon's voice for the hero. */
export const HERO_SAYS = {
  sent: "Noted. I will be over here, looking impressive.",
  claimed: "Claimed. Your parents have been informed by dragon.",
} as const;

/** Neutral feedback for adults. */
export const ADULT_SAYS = {
  approved: "Approved.",
  approvedLevel: "Approved. New level, new sticker.",
  returned: "Sent back. Nothing was lost.",
} as const;

/** Conversation starters for feed entries that aren't about a quest. */
export const ASK = {
  level: (skill: string) => `${skill} went up a level. What are you proudest of?`,
  story: "What just happened in the story?",
  stage: (dragon: string) => `What does ${dragon} look like now?`,
  trip: "Which trip should we plan?",
  wish: (trip: string) => `Why did you pick "${trip}"?`,
  card: (name: string, isDragon: boolean) => (isDragon ? `What is the ${name} like?` : `What is special about ${name.toLowerCase()}?`),
  meme: "Can you explain that meme again, slowly?",
} as const;

/** Breather: 64 seconds, in for 4, out for 4. */
export const BREATHER = { seconds: 64, phase: 4, title: "Canyon breather", in: "In", out: "Out" } as const;

/** Meme verdicts the hero can give. */
export const MEME_VERDICTS = { correct: "Correct", close: "So close", no: "Absolutely not" } as const;
