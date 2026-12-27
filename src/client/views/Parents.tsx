// The Parents screen, ported from the prototype: approvals, quests, rewards, settings, people.
// Neutral voice. Every form keeps what was typed if saving fails.
import type { TargetedEvent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { SKILL_IDS, SKILLS, type SkillId } from "../../content/skills.ts";
import { TRIP_TIER_IDS, TRIP_TIERS } from "../../content/trips.ts";
import type { LinkResponse, Me, ParentQuest, ParentState, PeopleResponse } from "../../shared/api.ts";
import type { QuestKind } from "../../shared/rules.ts";
import { send, type Result } from "../net.ts";
import { Alert, useForm } from "../parts.tsx";
import { Memes, Messages, TextForm } from "../talk.tsx";
import { Completed } from "../Completed.tsx";
import { NoteList } from "../notes.tsx";

type Refresh = () => Promise<void>;
const KIND_LABEL: Record<QuestKind, string> = { day: "Daily", school: "School days", side: "Side" };
const submit = (fn: () => void) => (e: TargetedEvent<HTMLFormElement>) => {
  e.preventDefault();
  fn();
};

const SkillSelect = (p: { value: string; onInput: (e: TargetedEvent<HTMLSelectElement>) => void; id: string }) => (
  <select id={p.id} value={p.value} onInput={p.onInput}>
    {SKILL_IDS.map((k) => (
      <option key={k} value={k}>
        {SKILLS[k].name}: {SKILLS[k].blurb.toLowerCase()}
      </option>
    ))}
  </select>
);
const KindSelect = (p: { value: string; onInput: (e: TargetedEvent<HTMLSelectElement>) => void; id: string }) => (
  <select id={p.id} value={p.value} onInput={p.onInput}>
    <option value="side">Side quest</option>
    <option value="day">Daily</option>
    <option value="school">School days</option>
  </select>
);

const QuestEditor = ({ q, done }: { q: ParentQuest; done: (r: Result) => void }) => {
  const f = useForm({ name: q.name, skill: q.skill as string, kind: q.kind as string });
  const id = `q${q.id}`;
  const save = async () => {
    f.setBusy(true);
    const r = await send("PATCH", `/quests/${q.id}`, { name: f.values.name, skill: f.values.skill as SkillId, kind: f.values.kind as QuestKind });
    f.setBusy(false);
    if (r.ok) done(r);
    else f.setError(r.message);
  };
  return (
    <form onSubmit={submit(() => void save())}>
      <label for={`${id}n`}>Quest</label>
      <input id={`${id}n`} maxLength={140} required {...f.field("name")} />
      <label for={`${id}s`}>Skill</label>
      <SkillSelect id={`${id}s`} {...f.field("skill")} />
      <label for={`${id}k`}>How often</label>
      <KindSelect id={`${id}k`} {...f.field("kind")} />
      <Alert text={f.error} />
      <div class="acts">
        <button class="go" disabled={f.busy}>Save</button>
        <button type="button" onClick={() => done({ ok: true, message: null, data: null })}>Cancel</button>
      </div>
    </form>
  );
};

const AddQuest = ({ after }: { after: (r: Result) => Promise<void> }) => {
  const blank = { name: "", skill: "ord", kind: "side", private: true };
  const f = useForm<{ name: string; skill: string; kind: string; private: boolean }>(blank);
  const add = async () => {
    f.setBusy(true);
    const r = await send("POST", "/quests", { name: f.values.name, skill: f.values.skill, kind: f.values.kind, private: f.values.private });
    f.setBusy(false);
    if (r.ok) {
      f.setValues(blank);
      f.setError(null);
    } else f.setError(r.message);
    await after(r);
  };
  return (
    <section>
      <h2>Add a quest</h2>
      <form onSubmit={submit(() => void add())}>
        <label for="qn">Say what to do, not what to stop</label>
        <input id="qn" placeholder="Load the dishwasher after dinner" maxLength={140} required {...f.field("name")} />
        <label for="qs">Skill</label>
        <SkillSelect id="qs" {...f.field("skill")} />
        <label for="qk">How often</label>
        <KindSelect id="qk" {...f.field("kind")} />
        <label class="check">
          <input type="checkbox" checked={f.values.private} onChange={(e) => f.setValues({ ...f.values, private: e.currentTarget.checked })} />
          Private (only parents and the hero see it)
        </label>
        <Alert text={f.error} />
        <button class="go" disabled={f.busy}>Add quest</button>
      </form>
    </section>
  );
};

const Rewards = ({ s, after }: { s: ParentState; after: (r: Result) => Promise<void> }) => {
  const f = useForm({ name: "", cost: "15" });
  const add = async () => {
    f.setBusy(true);
    const r = await send("POST", "/rewards", { name: f.values.name, cost: Number(f.values.cost) });
    f.setBusy(false);
    if (r.ok) f.setValues({ name: "", cost: "15" });
    f.setError(r.ok ? null : r.message);
    await after(r);
  };
  return (
    <section>
      <h2>Rewards</h2>
      {s.rewards.map((r) => (
        <div class="row" key={r.id}>
          <div>
            {r.name}
            <p class="small">{r.cost} embers</p>
          </div>
          <button type="button" aria-label={`Remove ${r.name}`} onClick={() => void send("DELETE", `/rewards/${r.id}`).then((res) => { f.setError(res.ok ? null : res.message); return after(res); })}>
            Remove
          </button>
        </div>
      ))}
      <form onSubmit={submit(() => void add())}>
        <label for="rn">Reward</label>
        <input id="rn" placeholder="Choose the family movie" maxLength={140} required {...f.field("name")} />
        <label for="rp">Cost in embers</label>
        <input id="rp" type="number" min={1} max={999} required {...f.field("cost")} />
        <Alert text={f.error} />
        <button class="go" disabled={f.busy}>Add reward</button>
      </form>
    </section>
  );
};

const Settings = ({ s, after }: { s: ParentState; after: (r: Result) => Promise<void> }) => {
  const f = useForm({ gameTitle: s.settings.gameTitle, heroName: s.settings.heroName, dragonName: s.settings.dragonName, timezone: s.settings.timezone });
  const save = async () => {
    f.setBusy(true);
    const r = await send("PATCH", "/settings", f.values);
    f.setBusy(false);
    f.setError(r.ok ? null : r.message);
    await after(r);
  };
  if (!s.settings.seeded) return <section><h2>Settings</h2><p>Set up the family first with <code>npm run seed</code>.</p></section>;
  return (
    <section>
      <h2>Settings</h2>
      <form onSubmit={submit(() => void save())}>
        <label for="st">Game title (the hero may want to rename it)</label>
        <input id="st" maxLength={40} required {...f.field("gameTitle")} />
        <label for="sh">Hero name (a nickname is best)</label>
        <input id="sh" maxLength={40} required {...f.field("heroName")} />
        <label for="sd">Dragon name</label>
        <input id="sd" maxLength={40} required {...f.field("dragonName")} />
        <label for="sz">Time zone (where the hero lives)</label>
        <input id="sz" maxLength={64} required {...f.field("timezone")} />
        <Alert text={f.error} />
        <button disabled={f.busy}>Save settings</button>
      </form>
      <label class="check">
        <input type="checkbox" checked={s.settings.schoolBreak} onChange={(e) => void send("PATCH", "/settings", { schoolBreak: e.currentTarget.checked }).then((r) => { f.setError(r.ok ? null : r.message); return after(r); })} />
        School break (school-day quests are hidden)
      </label>
      <label class="check">
        <input type="checkbox" checked={s.settings.foodNotes} onChange={(e) => void send("PATCH", "/settings", { foodNotes: e.currentTarget.checked }).then((r) => { f.setError(r.ok ? null : r.message); return after(r); })} />
        Food field notes (optional; never shown to grandparents)
      </label>
      <TierLabels s={s} after={after} />
    </section>
  );
};

const TierLabels = ({ s, after }: { s: ParentState; after: (r: Result) => Promise<void> }) => {
  const f = useForm({ day: s.settings.tierLabels.day, weekend: s.settings.tierLabels.weekend, big: s.settings.tierLabels.big });
  const save = async () => {
    f.setBusy(true);
    const r = await send("PATCH", "/settings", { tierLabels: f.values });
    f.setBusy(false);
    f.setError(r.ok ? null : r.message);
    await after(r);
  };
  return (
    <form onSubmit={submit(() => void save())}>
      <h3>Trip sizes</h3>
      <p class="small">A short line under each size, such as "Close to home".</p>
      {TRIP_TIER_IDS.map((t) => (
        <div key={t}>
          <label for={`tl-${t}`}>{TRIP_TIERS[t].name}</label>
          <input id={`tl-${t}`} maxLength={60} {...f.field(t)} />
        </div>
      ))}
      <Alert text={f.error} />
      <button disabled={f.busy}>Save trip sizes</button>
    </form>
  );
};

const People = ({ me, after }: { me: Me; after: (r: Result) => Promise<void> }) => {
  const [people, setPeople] = useState<Me[] | null>(null);
  const [link, setLink] = useState<{ name: string; link: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    const res = await fetch("/api/people", { credentials: "same-origin" }).catch(() => null);
    if (res?.ok) setPeople(((await res.json()) as PeopleResponse).people);
  };
  useEffect(() => void load(), []);
  const replace = async (p: Me) => {
    if (!confirm(`Replace ${p.name}'s link? Their old link and every device signed in with it stop working.`)) return;
    const r = await send("POST", `/people/${p.id}/link`);
    if (r.ok) setLink({ name: p.name, link: (r.data as LinkResponse).link });
    setError(r.ok ? null : r.message);
    await after(r);
  };
  const remove = async (p: Me) => {
    if (!confirm(`Remove ${p.name}? They won't be able to sign in.`)) return;
    const r = await send("DELETE", `/people/${p.id}`);
    setError(r.ok ? null : r.message);
    await load();
    await after(r);
  };
  return (
    <section>
      <h2>People</h2>
      {link ? (
        <div class="status" role="status">
          <p>
            New link for {link.name}. It is shown once. Send it privately:
          </p>
          <p class="link-out">{link.link}</p>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(link.link)}>Copy link</button>{" "}
          <button type="button" onClick={() => setLink(null)}>Done</button>
        </div>
      ) : null}
      <Alert text={error} />
      {(people ?? []).map((p) => (
        <div class="row" key={p.id}>
          <div>
            <h3>{p.name}</h3>
            <p class="small">{p.role === "grandparent" ? "Grandparent" : p.role === "hero" ? "Hero" : "Parent"}{p.id === me.id ? ", you" : ""}</p>
          </div>
          <div class="acts">
            <button type="button" onClick={() => void replace(p)}>Replace link</button>
            {p.id !== me.id && p.role !== "hero" ? <button type="button" onClick={() => void remove(p)}>Remove</button> : null}
          </div>
        </div>
      ))}
    </section>
  );
};

export const Parents = ({ s, refresh }: { s: ParentState; refresh: Refresh }) => {
  const [say, setSay] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  // Forms show their own errors next to what was typed; this only reports successes.
  const after = async (r: Result) => {
    setSay(r.ok ? r.message : null);
    if (r.ok) setProblem(null);
    await refresh();
  };
  // One-tap actions (Approve, Pause...) have no form, so their errors show at the top.
  const act = (method: "POST" | "PATCH", path: string, body?: unknown) =>
    void send(method, path, body).then((r) => {
      setProblem(r.ok ? null : r.message);
      return after(r);
    });

  return (
    <div class="wrap">
      <h1>Parents</h1>
      <p>Approve quests in a few seconds a day. "Talk first" sends one back with nothing lost.</p>
      {say ? <p class="status" role="status">{say}</p> : null}
      <Alert text={problem} />
      <div class="cols">
        <div>
          <section>
            <h2>Waiting for you</h2>
            {s.waiting.map((w) => (
              <div class="row" key={`c${w.id}`}>
                <div>
                  <h3>{w.questName}</h3>
                  <p class="small">{w.today ? "Today" : "Earlier"}</p>
                </div>
                <div class="acts">
                  <button type="button" class="go" onClick={() => act("POST", `/completions/${w.id}/approve`)}>Approve</button>
                  <button type="button" onClick={() => act("POST", `/completions/${w.id}/return`)}>Talk first</button>
                </div>
              </div>
            ))}
            {s.claimsToGive.map((c) => (
              <div class="row" key={`r${c.id}`}>
                <div>
                  <h3>{c.name}</h3>
                  <p class="small">Reward earned</p>
                </div>
                <button type="button" onClick={() => act("POST", `/claims/${c.id}/given`)}>Given</button>
              </div>
            ))}
            {s.waiting.length + s.claimsToGive.length ? null : <p>All caught up.</p>}
          </section>
          <section>
            <h2>Quests</h2>
            <p class="small">Keep daily quests to three or four. After 20 completions a quest can become a mastered sticker.</p>
            {s.quests.map((q) =>
              editing === q.id ? (
                <div class="row" key={q.id}>
                  <div>
                    <QuestEditor q={q} done={(r) => { setEditing(null); void after(r); }} />
                  </div>
                </div>
              ) : (
                <div class={`row ${q.mastered ? "done" : ""}`} key={q.id}>
                  <div>
                    <h3>{q.name}</h3>
                    <p>
                      <span class="tag">{SKILLS[q.skill].name}</span>
                      <span class="tag">{KIND_LABEL[q.kind]}</span>
                      <span class="tag">{q.private ? "Private" : "Shared"}</span>
                      {q.breather ? <span class="tag">Breather</span> : null}{" "}
                      <span class="small">{q.mastered ? "Mastered" : `${q.approvals} done${q.active ? "" : ", paused"}`}</span>
                    </p>
                  </div>
                  {q.mastered ? null : (
                    <div class="acts">
                      {q.approvals >= 20 ? <button type="button" class="go" onClick={() => act("POST", `/quests/${q.id}/master`)}>Mastered</button> : null}
                      <button type="button" onClick={() => act("PATCH", `/quests/${q.id}`, { private: !q.private })}>{q.private ? "Share" : "Make private"}</button>
                      <button type="button" onClick={() => act("PATCH", `/quests/${q.id}`, { active: !q.active })}>{q.active ? "Pause" : "Turn on"}</button>
                      <button type="button" onClick={() => setEditing(q.id)}>Edit</button>
                    </div>
                  )}
                </div>
              ),
            )}
          </section>
          <Completed count={s.progress.steps} />
        </div>
        <div>
          <section>
            <h2>Things to ask about</h2>
            {s.feed.length ? (
              s.feed.slice(0, 6).map((e) => (
                <div class="row" key={e.id}>
                  <div>
                    {e.ask ? <h3>{e.ask}</h3> : null}
                    <p class="small">{e.text}</p>
                  </div>
                </div>
              ))
            ) : (
              <p>Nothing yet.</p>
            )}
          </section>
          <section>
            <h2>Send a message</h2>
            <TextForm id="pmsg" label={`Message to ${s.settings.heroName}`} placeholder="Proud of you today." button="Send" path="/messages" after={after} />
          </section>
          <Messages list={s.messages} title="All messages" />
          {s.notes ? (
            <section>
              <h2>Food field notes</h2>
              <p class="small">Looking, touching and smelling count as much as tasting. Praise the curiosity, not the bite, and let "no thanks" be the end of it.</p>
              {s.notes.length ? <NoteList notes={s.notes} /> : <p>No reports yet.</p>}
            </section>
          ) : null}
          {s.memes.length ? (
            <section>
              <h2>Meme exams</h2>
              <Memes list={s.memes} who="parent" after={after} />
            </section>
          ) : null}
          <AddQuest after={after} />
          <Rewards s={s} after={after} />
          <Settings s={s} after={after} />
          <People me={s.me} after={after} />
        </div>
      </div>
    </div>
  );
};
