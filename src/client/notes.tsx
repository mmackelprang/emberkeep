// Food field notes, the optional module (settings.food_notes). Exploring, never eating: all four
// ways count the same and notes earn nothing (docs/RULES.md rule 4). Never shown to grandparents.
import type { TargetedEvent } from "preact";
import { FOOD_DID, FOOD_VERDICTS } from "../content/food.ts";
import type { FoodNoteView } from "../shared/api.ts";
import { send, type Result } from "./net.ts";
import { Alert, useForm } from "./parts.tsx";

export const NoteList = ({ notes }: { notes: FoodNoteView[] }) => (
  <>
    {notes.map((n) => (
      <div class="row" key={n.id}>
        <div>
          <h3>{n.food}</h3>
          <p>
            {FOOD_DID[n.did]}. {n.notes ? `${n.notes} ` : ""}
            <b>{FOOD_VERDICTS[n.verdict]}</b>
          </p>
        </div>
      </div>
    ))}
  </>
);

export const NoteForm = ({ after }: { after: (r: Result) => Promise<void> }) => {
  const f = useForm({ food: "", did: "looked" as string, notes: "", verdict: "return" as string });
  const submit = async (e: TargetedEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!f.values.food.trim()) return;
    f.setBusy(true);
    const r = await send("POST", "/notes", f.values);
    f.setBusy(false);
    f.setError(r.ok ? null : r.message);
    if (r.ok) f.setValues({ food: "", did: f.values.did, notes: "", verdict: f.values.verdict });
    await after(r);
  };
  return (
    <form onSubmit={(e) => void submit(e)}>
      <label for="fn">Specimen</label>
      <input id="fn" maxLength={60} required placeholder="Snap pea" {...f.field("food")} />
      <label for="ff">What you did</label>
      <select id="ff" {...f.field("did")}>
        {Object.entries(FOOD_DID).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      <label for="fx">What it is like</label>
      <input id="fx" maxLength={140} placeholder="Crunchy. Suspiciously green." {...f.field("notes")} />
      <label for="fv">Verdict</label>
      <select id="fv" {...f.field("verdict")}>
        {Object.entries(FOOD_VERDICTS).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      <Alert text={f.error} />
      <button class="go" disabled={f.busy}>File the report</button>
    </form>
  );
};
