// Response shapes shared by the Worker and the browser. Each role gets its own shape, built on
// the server from an allowlist (docs/SPEC.md section 3).
import type { SkinId } from "../content/dragon.ts";
import type { SkillId } from "../content/skills.ts";
import type { Role } from "./people.ts";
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
  picksAvailable: number;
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
}

export interface ParentState {
  role: "parent";
  me: Me;
  title: string;
  settings: SettingsView;
  day: string;
  progress: ProgressView;
  embers: number;
  waiting: WaitingCompletion[];
  claimsToGive: { id: number; name: string; claimedAt: string }[];
  quests: ParentQuest[];
  rewards: RewardView[];
}

export interface GrandparentState {
  role: "grandparent";
  me: Me;
  title: string;
  heroName: string;
  dragonName: string;
  dragonSkin: SkinId;
  progress: ProgressView;
}

export type StateResponse = HeroState | ParentState | GrandparentState;

export interface PeopleResponse {
  people: Me[];
}

export interface LinkResponse {
  /** The new personal link. Shown once; never stored. */
  link: string;
}
