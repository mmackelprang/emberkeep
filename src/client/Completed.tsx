// The completed quests list: closed until opened, then loaded a page at a time.
// What it holds depends on who is signed in (GET /api/completed).
import { useState } from "preact/hooks";
import { SKILLS } from "../content/skills.ts";
import type { CompletedQuest, CompletedResponse } from "../shared/api.ts";

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export const Completed = ({ count }: { count: number }) => {
  const [items, setItems] = useState<CompletedQuest[] | null>(null);
  const [more, setMore] = useState(false);
  const [privateHidden, setPrivateHidden] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = async (before?: number) => {
    try {
      const res = await fetch(`/api/completed${before ? `?before=${before}` : ""}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(String(res.status));
      const page = (await res.json()) as CompletedResponse;
      setItems((prev) => [...(before ? (prev ?? []) : []), ...page.items]);
      setMore(page.more);
      setPrivateHidden(page.privateHidden);
      setProblem(null);
    } catch {
      setProblem("Couldn't load the list. Try again.");
    }
  };

  // Group by day, keeping newest first.
  const days: [string, CompletedQuest[]][] = [];
  for (const q of items ?? []) {
    const last = days.at(-1);
    if (last && last[0] === q.day) last[1].push(q);
    else days.push([q.day, [q]]);
  }

  return (
    <section>
      <details class="story" onToggle={(e) => e.currentTarget.open && items === null && void load()}>
        <summary>Completed quests ({count})</summary>
        {problem ? <p class="alert" role="alert">{problem}</p> : null}
        {items === null && !problem ? <p>Loading.</p> : null}
        {privateHidden ? <p class="small">Private quests are counted but not listed here.</p> : null}
        {items?.length === 0 ? <p>Nothing to show yet.</p> : null}
        {days.map(([day, list]) => (
          <div key={day}>
            <h3>{dayLabel(day)}</h3>
            {list.map((q) => (
              <div class="row" key={q.id}>
                <div>
                  <p>{q.questName}</p>
                  <p class="small">
                    {SKILLS[q.skill].name}, {q.xp} XP, {q.embers} embers{q.approvedBy ? `. Approved by ${q.approvedBy}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ))}
        {more ? (
          <button type="button" onClick={() => void load(items?.at(-1)?.id)}>
            Show more
          </button>
        ) : null}
      </details>
    </section>
  );
};
