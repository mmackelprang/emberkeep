// Trips: progress toward each size, the list, and the wish list. The hero wishes; parents and
// grandparents edit the list and see the wishes. Ported from the prototype's tripList.
import type { TargetedEvent } from "preact";
import { TRIP_TIER_IDS, TRIP_TIERS, type TripTier } from "../content/trips.ts";
import type { TripView, TripsView } from "../shared/api.ts";
import { send, type Result } from "./net.ts";
import { Alert, useForm } from "./parts.tsx";

export const TripList = ({ trips, mode, act }: { trips: TripsView; mode: "hero" | "editor"; act: (method: "PUT" | "DELETE", path: string) => void }) => (
  <>
    {trips.tiers.map((tier) => {
      const list = trips.trips.filter((t) => t.tier === tier.id);
      return (
        <section key={tier.id}>
          <h2>{tier.name}</h2>
          <p>
            {tier.label ? `${tier.label}. ` : ""}
            {tier.unlocked ? <b>Unlocked. Pick one together.</b> : `${tier.toGo} quests to go.`}
          </p>
          <div class="bar" role="progressbar" aria-label={`${tier.name} progress`} aria-valuemin={0} aria-valuemax={tier.steps} aria-valuenow={tier.steps - tier.toGo}>
            <i style={{ width: `${Math.min(100, ((tier.steps - tier.toGo) / tier.steps) * 100)}%` }} />
          </div>
          <div class="trips">
            {list.map((t) => (
              <TripCard key={t.id} t={t} mode={mode} act={act} />
            ))}
          </div>
          {list.length ? null : <p class="small">Nothing on this list yet.</p>}
        </section>
      );
    })}
  </>
);

const until = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

const TripCard = ({ t, mode, act }: { t: TripView; mode: "hero" | "editor"; act: (method: "PUT" | "DELETE", path: string) => void }) => (
  <div class="trip">
    <h3>{t.name}</h3>
    {t.details ? <p>{t.details}</p> : null}
    {t.endsOn ? <p class="small">Until {until(t.endsOn)}</p> : null}
    {mode === "hero" ? (
      <button type="button" class={t.wished ? "go" : ""} aria-pressed={t.wished} onClick={() => act(t.wished ? "DELETE" : "PUT", `/wishes/${t.id}`)}>
        {t.wished ? "On my wish list" : "Add to wish list"}
      </button>
    ) : (
      <>
        {t.wished ? <p><b>On the wish list</b></p> : null}
        <button type="button" aria-label={`Remove ${t.name}`} onClick={() => act("DELETE", `/trips/${t.id}`)}>Remove</button>
      </>
    )}
  </div>
);

export const AddTrip = ({ after }: { after: (r: Result) => Promise<void> }) => {
  const f = useForm({ name: "", details: "", tier: "day" as string, endsOn: "" });
  const submit = async (e: TargetedEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!f.values.name.trim()) return;
    f.setBusy(true);
    const r = await send("POST", "/trips", { ...f.values, tier: f.values.tier as TripTier, endsOn: f.values.endsOn || null });
    f.setBusy(false);
    f.setError(r.ok ? null : r.message);
    if (r.ok) f.setValues({ name: "", details: "", tier: f.values.tier, endsOn: "" });
    await after(r);
  };
  return (
    <section>
      <h2>Add a trip</h2>
      <form onSubmit={(e) => void submit(e)}>
        <label for="tn">Trip</label>
        <input id="tn" maxLength={140} required placeholder="Beach day" {...f.field("name")} />
        <label for="tx">Details</label>
        <input id="tx" maxLength={140} placeholder="What makes it good?" {...f.field("details")} />
        <label for="tt">Size</label>
        <select id="tt" {...f.field("tier")}>
          {TRIP_TIER_IDS.map((t) => (
            <option key={t} value={t}>{TRIP_TIERS[t].name}</option>
          ))}
        </select>
        <label for="te">Last day, for a dated event (optional)</label>
        <input id="te" type="date" {...f.field("endsOn")} />
        <Alert text={f.error} />
        <button class="go" disabled={f.busy}>Add trip</button>
      </form>
    </section>
  );
};
