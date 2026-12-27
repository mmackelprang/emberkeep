// The hero's Quests screen, ported from the prototype.
import { useCallback, useState } from "preact/hooks";
import { SKILLS } from "../../content/skills.ts";
import { DRAGON_LINES } from "../../content/voice.ts";
import type { HeroQuest, HeroState } from "../../shared/api.ts";
import { requestId, send } from "../net.ts";
import { Scene, Skills, Story } from "../parts.tsx";
import { Breather } from "./Breather.tsx";
import { Completed } from "../Completed.tsx";
import { Memes, Messages, TextForm } from "../talk.tsx";
import { NoteForm, NoteList } from "../notes.tsx";

const QuestRow = ({ q, onDone, busy }: { q: HeroQuest; onDone: (id: number) => void; busy: boolean }) => (
  <div class={`row ${q.today === "approved" ? "done" : ""}`}>
    <div>
      <h3>{q.name}</h3>
      <p class="small">
        {SKILLS[q.skill].name}, 10 XP, {q.embers} embers
      </p>
    </div>
    {q.today === "approved" ? (
      <b>Approved</b>
    ) : q.today === "sent" ? (
      <button type="button" disabled>
        Waiting for a parent
      </button>
    ) : (
      <button type="button" class="go" disabled={busy} onClick={() => onDone(q.id)}>
        Done
      </button>
    )}
  </div>
);

export const Quests = ({ s, refresh }: { s: HeroState; refresh: () => Promise<void> }) => {
  const [say, setSay] = useState<string | null>(null);
  const [line, setLine] = useState(0);
  const [busy, setBusy] = useState(false);
  const [resting, setResting] = useState(false);

  const act = async (run: () => ReturnType<typeof send>) => {
    setBusy(true);
    const r = await run();
    setSay(r.message ?? null);
    setBusy(false);
    await refresh();
  };

  const finishBreather = useCallback(() => {
    setResting(false);
    void act(() => send("POST", "/breather")).then(() => setSay("That was a good one. Same time tomorrow, maybe."));
  }, []);
  const leaveBreather = useCallback(() => setResting(false), []);

  const today = s.quests.filter((q) => q.kind !== "side");
  const side = s.quests.filter((q) => q.kind === "side");
  const done = (id: number) => void act(() => send("POST", "/completions", { questId: id }));

  return (
    <>
      <Scene skin={s.dragonSkin} progress={s.progress} dragonName={s.dragonName} embers={s.embers} say={say ?? DRAGON_LINES[line % DRAGON_LINES.length] ?? ""} />
      <div class="wrap">
        {s.cards.picksAvailable > 0 ? (
          <div class="row pick">
            <div>
              <h3>You have a card to pick</h3>
            </div>
            <a href="#cards">Choose it</a>
          </div>
        ) : null}
        <Skills progress={s.progress} />
        <div class="cols">
          <div>
            <section>
              <h2>Today</h2>
              {today.length ? today.map((q) => <QuestRow key={q.id} q={q} onDone={done} busy={busy} />) : <p>Nothing on the list today.</p>}
            </section>
            <section>
              <h2>Side quests</h2>
              <p class="small">Pick any, or none.</p>
              {side.map((q) => (
                <QuestRow key={q.id} q={q} onDone={done} busy={busy} />
              ))}
            </section>
            <Completed count={s.progress.steps} />
          </div>
          <div>
            <section class="acts">
              <button type="button" onClick={() => setResting(true)}>
                Take a breather
              </button>
              <button type="button" onClick={() => { setSay(null); setLine((n) => n + 1); }}>
                Talk to {s.dragonName}
              </button>
            </section>
            <Story progress={s.progress} />
            <section>
              <h2>Spend embers</h2>
              {s.rewards.length ? null : <p>No rewards yet. Ask a parent to add some.</p>}
              {s.rewards.map((r) => (
                <div class="row" key={r.id}>
                  <div>{r.name}</div>
                  <button type="button" disabled={busy || s.embers < r.cost} onClick={() => void act(() => send("POST", "/claims", { rewardId: r.id, requestId: requestId() }))}>
                    {r.cost} embers
                  </button>
                </div>
              ))}
              {s.claimsWaiting.length ? (
                <p class="small">Waiting to be handed over: {s.claimsWaiting.map((c) => c.name).join(", ")}.</p>
              ) : null}
            </section>
            <Messages list={s.messages.slice(0, 3)} />
            <section>
              <h2>Meme exam</h2>
              <p>Describe a meme. Your grandparents guess what it means. You mark their work.</p>
              <Memes list={s.memes.slice(0, 5)} who="hero" after={async (r) => { setSay(r.message); await refresh(); }} />
              <TextForm id="meme" label="New question" placeholder="What is in the meme?" button="Send it" path="/memes" after={async (r) => { setSay(r.ok ? r.message : null); await refresh(); }} />
            </section>
            {s.notes ? (
              <section>
                <h2>Field notes: food</h2>
                <p>{s.dragonName} is reviewing human food and needs a second opinion. "Not today" is a perfectly good finding.</p>
                <NoteList notes={s.notes} />
                <NoteForm after={async (r) => { setSay(r.ok ? r.message : null); await refresh(); }} />
              </section>
            ) : null}
          </div>
        </div>
      </div>
      {resting ? <Breather onDone={finishBreather} onLeave={leaveBreather} /> : null}
    </>
  );
};
