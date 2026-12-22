// The grandparents' page. Milestone 3 shows progress only; milestone 4 adds conversation
// starters, messages and the meme exam.
import type { GrandparentState } from "../../shared/api.ts";
import { Scene, Skills, Story } from "../parts.tsx";

export const Grandparents = ({ s }: { s: GrandparentState }) => (
  <>
    <Scene skin={s.dragonSkin} progress={s.progress} dragonName={s.dragonName} say="" />
    <div class="wrap">
      <h1>How {s.heroName} is doing</h1>
      <p>{s.progress.steps} quests finished. Private quests are never named here.</p>
      <Skills progress={s.progress} />
      <Story progress={s.progress} />
    </div>
  </>
);
