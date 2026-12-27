// Response shapes shared by the Worker and the browser. Each role gets its own shape, built on
// the server from an allowlist (docs/SPEC.md section 3).
import type { SkinId } from "../content/dragon.ts";
import type { SkillId } from "../content/skills.ts";
import type { Role } from "./people.ts";
import type { TripTier } from "../content/trips.ts";
import type { QuestKind, StageIndex } from "./rules.ts";

export interface ErrorResponse {
  error: string;
  message: string;
}

export interface OkResponse {
  ok: true;
  /** What happened, in plain words (the dragon's voice for the hero). */
  message?: string;
}

export interface Me {
  id: number;
  name: string;
  role: Role;
}

export interface SkillView {
  id: SkillId;
  xp: number;
  level: number;
  /** XP earned inside the current level, and the size of the level */
  into: number;
  span: number;
}

export interface ProgressView {
  skills: SkillView[];
  totalLevel: number;
  stage: StageIndex;
  steps: number;
  storyUnlocked: number;
}

export interface RewardView {
  id: number;
  name: string;
  cost: number;
}

export interface HeroQuest {
  id: number;
  name: string;
  skill: SkillId;
  kind: QuestKind;
  embers: number;
  today: "sent" | "approved" | null;
}

/** A feed entry: what happened, and a question to ask the hero about it. */
export interface FeedEntry { id: number; kind: string; text: string; ask: string; at: string }

export type MemeVerdict = "correct" | "close" | "no";
export interface MemeView { id: number; text: string; guess: string | null; guessedBy: string | null; verdict: MemeVerdict | null; at: string }

export interface MessageView { id: number; from: string; text: string; at: string }

/** A family's own name or note for a card, replacing the built-in one (card_overrides). */
export interface CardText { id: string; name: string | null; note: string | null }

export interface CardsView {
  /** Card ids the hero owns, the starter first, then in the order picked. */
  owned: string[];
  /** The three (or fewer) cards to choose from now; empty when no pick is available. */
  offer: string[];
  picksAvailable: number;
  /** Approved quests until the next pick, or null once every card is owned. */
  nextPickIn: number | null;
  overrides: CardText[];
}

/** A sticker the hero owns. Mastered private quests show only their skill (SPEC-REVIEW item 3). */
export interface StickerView { id: string; label: string; mastered: boolean }
export interface BoardSpot { id: string; x: number; y: number; angle: number }

export interface TripView { id: number; tier: TripTier; name: string; details: string; endsOn: string | null; wished: boolean }
export interface TripTierView { id: TripTier; name: string; label: string; steps: number; unlocked: boolean; toGo: number }
export interface TripsView { tiers: TripTierView[]; trips: TripView[] }

export type FoodDid = "looked" | "touched" | "smelled" | "tasted";
export type FoodVerdict = "return" | "suspicious" | "not_today" | "banned";
export interface FoodNoteView { id: number; food: string; did: FoodDid; notes: string; verdict: FoodVerdict; at: string }

export interface HeroState {
  role: "hero";
  me: Me;
  title: string;
  heroName: string;
  dragonName: string;
  dragonSkin: SkinId;
  day: string;
  progress: ProgressView;
  embers: number;
  quests: HeroQuest[];
  /** The breather quest is on and can still be sent today */
  breatherQuest: boolean;
  rewards: RewardView[];
  claimsWaiting: { id: number; name: string }[];
  cards: CardsView;
  stickers: StickerView[];
  /** Positions of stickers on the board; only stickers the hero owns. */
  board: BoardSpot[];
  trips: TripsView;
  /** Food field notes, or null when the module is off (settings.food_notes). */
  notes: FoodNoteView[] | null;
  messages: MessageView[];
  memes: MemeView[];
}

export interface ParentQuest {
  id: number;
  name: string;
  skill: SkillId;
  kind: QuestKind;
  private: boolean;
  active: boolean;
  approvals: number;
  mastered: boolean;
  breather: boolean;
}

export interface WaitingCompletion {
  id: number;
  questName: string;
  skill: SkillId;
  day: string;
  today: boolean;
}

export interface SettingsView {
  seeded: boolean;
  gameTitle: string;
  heroName: string;
  dragonName: string;
  timezone: string;
  schoolBreak: boolean;
  foodNotes: boolean;
  tierLabels: Record<TripTier, string>;
}

export interface ParentState {
  role: "parent";
  me: Me;
  title: string;
  dragonSkin: SkinId;
  settings: SettingsView;
  day: string;
  progress: ProgressView;
  embers: number;
  waiting: WaitingCompletion[];
  claimsToGive: { id: number; name: string; claimedAt: string }[];
  quests: ParentQuest[];
  rewards: RewardView[];
  /** Every kind, including parents-only ones such as link_replaced. */
  feed: FeedEntry[];
  messages: MessageView[];
  memes: MemeView[];
  cards: CardsView;
  trips: TripsView;
  /** Food field notes, or null when the module is off. */
  notes: FoodNoteView[] | null;
}

export interface GrandparentState {
  role: "grandparent";
  me: Me;
  title: string;
  heroName: string;
  dragonName: string;
  dragonSkin: SkinId;
  /** Day N since the game started, in the hero's time zone (SPEC-REVIEW item 12). */
  dayNumber: number;
  progress: ProgressView;
  /** Shared entries only: quest entries follow the quest's current private flag. */
  feed: FeedEntry[];
  memes: MemeView[];
  /** Messages from every grandparent, never the parents'. */
  messages: MessageView[];
  /** Trips and the hero's wish list. Never food notes (docs/RULES.md rule 3). */
  trips: TripsView;
}

export type StateResponse = HeroState | ParentState | GrandparentState;

/** One approved quest, for the completed list. */
export interface CompletedQuest {
  id: number;
  questName: string;
  skill: SkillId;
  /** The hero's day it was done, YYYY-MM-DD. */
  day: string;
  xp: number;
  embers: number;
  /** Parents only: who approved it. */
  approvedBy?: string;
}

/** GET /api/completed: newest first, a page at a time. Pass the last id as ?before= for more. */
export interface CompletedResponse {
  items: CompletedQuest[];
  more: boolean;
  /** Grandparents: private quests are counted elsewhere but never listed. */
  privateHidden: boolean;
}

export interface PeopleResponse {
  people: Me[];
}

export interface LinkResponse {
  /** The new personal link. Shown once; never stored. */
  link: string;
}
