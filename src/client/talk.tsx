// Messages and meme exams, shared by the hero, parent and grandparent screens.
import type { MemeView, MessageView } from "../shared/api.ts";
import { MEME_VERDICTS } from "../content/voice.ts";
import { send, type Result } from "./net.ts";
import { Alert, useForm } from "./parts.tsx";

type After = (r: Result) => Promise<void>;
const VERDICTS = Object.entries(MEME_VERDICTS) as [keyof typeof MEME_VERDICTS, string][];

export const Messages = ({ list, title = "Messages" }: { list: MessageView[]; title?: string }) =>
  list.length ? (
    <section>
      <h2>{title}</h2>
      {list.map((m) => (
        <div class="row" key={m.id}>
          <div>
            <b>{m.from}</b>
            <p>{m.text}</p>
          </div>
        </div>
      ))}
    </section>
  ) : null;

/** A short form that keeps its text when sending fails. */
export const TextForm = (p: { id: string; label: string; placeholder: string; button: string; path: string; after: After }) => {
  const f = useForm({ text: "" });
  const go = async () => {
    f.setBusy(true);
    const r = await send("POST", p.path, { text: f.values.text });
    f.setBusy(false);
    if (r.ok) f.setValues({ text: "" });
    f.setError(r.ok ? null : r.message);
    await p.after(r);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <label for={p.id}>{p.label}</label>
      <input id={p.id} placeholder={p.placeholder} maxLength={140} required {...f.field("text")} />
      <Alert text={f.error} />
      <button class="go" disabled={f.busy}>
        {p.button}
      </button>
    </form>
  );
};

const verdictText = (m: MemeView) => (m.verdict ? MEME_VERDICTS[m.verdict] : null);

/** who: "hero" marks guesses, "grandparent" guesses, "parent" only watches. */
export const Memes = ({ list, who, after }: { list: MemeView[]; who: "hero" | "parent" | "grandparent"; after: After }) => (
  <>
    {list.map((m) => (
      <div class="row" key={m.id}>
        <div>
          <p>
            <b>{m.text}</b>
          </p>
          {m.guess ? (
            <p>
              {m.guessedBy ?? "A grandparent"} guessed: {m.guess}
            </p>
          ) : null}
          {m.verdict ? (
            <p>
              <b>Verdict: {verdictText(m)}</b>
            </p>
          ) : who === "hero" ? (
            m.guess ? (
              <div class="acts">
                {VERDICTS.map(([v, label]) => (
                  <button type="button" key={v} onClick={() => void send("POST", `/memes/${m.id}/verdict`, { verdict: v }).then(after)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <p class="small">Waiting for a guess</p>
            )
          ) : who === "grandparent" && !m.guess ? (
            <TextForm id={`guess${m.id}`} label="What does it mean?" placeholder="Your best theory" button="Send guess" path={`/memes/${m.id}/guess`} after={after} />
          ) : (
            <p class="small">{m.guess ? "Waiting for the verdict" : "Waiting for a guess"}</p>
          )}
        </div>
      </div>
    ))}
  </>
);
