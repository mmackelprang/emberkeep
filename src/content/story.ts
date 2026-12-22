// Story: chapter one, ported from the prototype. Parts unlock at a number of steps
// (approved quests, ever). Chapter two must exist before the hero reaches 120 steps.

export interface StoryPart {
  steps: number;
  title: string;
  text: string;
}

export interface Chapter {
  title: string;
  /** Shown before the first part unlocks */
  teaser: string;
  /** Shown after the last part unlocks */
  done: string;
  parts: readonly StoryPart[];
}

export const CHAPTERS: readonly Chapter[] = [
  {
    title: "Chapter one: The Static",
    teaser: "Something is wrong in the canyon. It used to be so quiet.",
    done: "Chapter complete. Chapter two is on the way.",
    parts: [
      { steps: 5, title: "The canyon goes quiet", text: 'You find a dragon asleep under a red cliff, half covered in crystals. It opens one eye. "You\'re early," it says, and won\'t explain.' },
      { steps: 20, title: "The Static", text: "Something is spreading through the canyon: a grey hiss that scrambles words and makes everyone snap at each other. Your dragon calls it the Static. It gets louder when people do." },
      { steps: 45, title: "The archive", text: "Under the cliff is a library carved into turquoise. Half the shelves are blank, because the Static eats anything nobody looks after. You start with one shelf." },
      { steps: 80, title: "A bad day", text: 'The Static gets into camp and you both say things you don\'t mean. Your dragon leaves. At dusk it comes back. "I was wrong about the map," it says. "Your turn."' },
      { steps: 120, title: "Keeper of the canyon", text: "You stand in the middle of the noise and speak quietly. For the first time, the Static has to lean in to hear. Then it stops. The dragon bows. It is extremely smug about it." },
    ],
  },
];

/** Every story part in unlock order, across chapters. */
export const STORY_PARTS: readonly StoryPart[] = CHAPTERS.flatMap((ch) => ch.parts);
