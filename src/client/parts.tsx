// Pieces shared by several screens.
import type { TargetedEvent } from "preact";
import { useState } from "preact/hooks";
import { SKILLS } from "../content/skills.ts";
import { CHAPTERS } from "../content/story.ts";
import { drawScene } from "../content/scene.ts";
import type { SkinId } from "../content/dragon.ts";
import type { ProgressView } from "../shared/api.ts";
import { STAGE_NAMES } from "../shared/rules.ts";

export const Scene = (p: { skin: SkinId; progress: ProgressView; dragonName: string; say: string; embers?: number }) => (
  <div class="scene">
    {/* Generated art from our own constants: the one allowed use of innerHTML (docs/RULES.md). */}
    {/* eslint-disable-next-line no-restricted-syntax */}
    <div class="scene-art" dangerouslySetInnerHTML={{ __html: drawScene(p.skin, p.progress.stage) }} />
    {p.say ? <div class="bub" role="status">{p.say}</div> : null}
    <div class="hud">
      <div>
        <b>{p.dragonName}</b>
        {STAGE_NAMES[p.progress.stage]}
      </div>
      <div>
        <b>Level {p.progress.totalLevel}</b>
        {p.embers === undefined ? null : `${p.embers} embers`}
      </div>
    </div>
  </div>
);

export const Skills = ({ progress }: { progress: ProgressView }) => (
  <div class="skills">
    {progress.skills.map((s) => (
      <div key={s.id}>
        <h3>
          <span>{SKILLS[s.id].name}</span>
          <span>{s.level}</span>
        </h3>
        <div class="bar" role="progressbar" aria-label={`${SKILLS[s.id].name} level ${s.level}`} aria-valuemin={0} aria-valuemax={s.span} aria-valuenow={s.into}>
          <i style={{ width: `${(s.into / s.span) * 100}%` }} />
        </div>
        <span class="small">
          {SKILLS[s.id].blurb}. {s.span - s.into} XP to go
        </span>
      </div>
    ))}
  </div>
);

export const Story = ({ progress }: { progress: ProgressView }) => {
  const chapter = CHAPTERS[0];
  if (!chapter) return null;
  const unlocked = chapter.parts.slice(0, progress.storyUnlocked);
  const current = unlocked.at(-1);
  const next = chapter.parts[progress.storyUnlocked];
  const last = chapter.parts.at(-1)?.steps ?? 1;
  return (
    <section class="story">
      <h2>{chapter.title}</h2>
      {current ? (
        <>
          <h3>{current.title}</h3>
          <p>{current.text}</p>
        </>
      ) : (
        <p>{chapter.teaser}</p>
      )}
      <div class="bar" aria-hidden="true">
        <i style={{ width: `${Math.min(100, (progress.steps / last) * 100)}%` }} />
      </div>
      <p class="small">{next ? `Next part in ${next.steps - progress.steps} quests` : chapter.done}</p>
      {unlocked.length > 1 ? (
        <details>
          <summary>Earlier parts</summary>
          {unlocked.slice(0, -1).map((p) => (
            <div key={p.steps}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </div>
          ))}
        </details>
      ) : null}
    </section>
  );
};

/** A form that keeps what was typed when a send fails, and says so. */
export const useForm = <T extends Record<string, string | boolean>>(initial: T) => {
  const [values, setValues] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (name: keyof T & string) => ({
    value: String(values[name]),
    onInput: (e: TargetedEvent<HTMLInputElement | HTMLSelectElement>) => setValues({ ...values, [name]: e.currentTarget.value }),
  });
  return { values, setValues, error, setError, busy, setBusy, field };
};

export const Alert = ({ text }: { text: string | null }) => (text ? <p class="alert" role="alert">{text}</p> : null);
