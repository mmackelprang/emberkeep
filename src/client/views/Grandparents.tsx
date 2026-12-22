// The grandparents' page, ported from the prototype: progress, things to ask about, the meme
// exam, the story and a message form. Trips arrive in milestone 5.
import { useState } from "preact/hooks";
import type { GrandparentState } from "../../shared/api.ts";
import type { Result } from "../net.ts";
import { Scene, Skills, Story } from "../parts.tsx";
import { Memes, Messages, TextForm } from "../talk.tsx";
import { Completed } from "../Completed.tsx";

export const Grandparents = ({ s, refresh }: { s: GrandparentState; refresh: () => Promise<void> }) => {
  const [say, setSay] = useState<string | null>(null);
  const after = async (r: Result) => {
    if (r.ok) setSay(r.message);
    await refresh();
  };
  return (
    <>
      <Scene skin={s.dragonSkin} progress={s.progress} dragonName={s.dragonName} say="" />
      <div class="wrap">
        <h1>How {s.heroName} is doing</h1>
        {say ? <p class="status" role="status">{say}</p> : null}
        <p>
          Day {s.dayNumber}, {s.progress.steps} quests finished. Private quests are never named here.
        </p>
        <Skills progress={s.progress} />
        <div class="cols">
          <div>
            <section>
              <h2>Things to ask about</h2>
              {s.feed.length ? (
                s.feed.slice(0, 6).map((e) => (
                  <div class="row" key={e.id}>
                    <div>
                      <h3>{e.ask}</h3>
                      <p class="small">{e.text}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p>Nothing yet. Say hello instead.</p>
              )}
            </section>
            <section>
              <h2>Your meme exam</h2>
              {s.memes.length ? <Memes list={s.memes} who="grandparent" after={after} /> : <p>No exam yet. Enjoy the peace.</p>}
            </section>
            <Completed count={s.progress.steps} />
          </div>
          <div>
            <Story progress={s.progress} />
            <section>
              <h2>Send a message</h2>
              <TextForm id="msg" label={`Message to ${s.heroName}`} placeholder="Tell me about the goose." button="Send" path="/messages" after={after} />
            </section>
            <Messages list={s.messages} title="From the grandparents" />
          </div>
        </div>
      </div>
    </>
  );
};
