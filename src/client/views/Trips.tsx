// Trips: the hero builds a wish list; parents edit the list (docs/SPEC.md section 2) and see the
// wishes. Ported from the prototype.
import { useState } from "preact/hooks";
import type { HeroState, ParentState } from "../../shared/api.ts";
import { send, type Result } from "../net.ts";
import { Alert } from "../parts.tsx";
import { AddTrip, TripList } from "../trips.tsx";

export const Trips = ({ s, refresh }: { s: HeroState | ParentState; refresh: () => Promise<void> }) => {
  const [say, setSay] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const hero = s.role === "hero";
  const after = async (r: Result) => {
    setSay(r.ok ? r.message : null);
    setProblem(r.ok ? null : r.message);
    await refresh();
  };
  const act = (method: "PUT" | "DELETE", path: string) => void send(method, path).then(after);
  return (
    <div class="wrap">
      <h1>Trips</h1>
      {say ? <p class="status" role="status">{say}</p> : null}
      <Alert text={problem} />
      <p>
        {hero
          ? "Every approved quest counts toward all three, and progress never goes down. Add the ones you want to your wish list."
          : "Every approved quest counts toward all three, and progress never goes down. Edit the list to match what you want to offer; check hours and prices before promising a date."}
      </p>
      <TripList trips={s.trips} mode={hero ? "hero" : "editor"} act={act} />
      {hero ? null : <AddTrip after={after} />}
    </div>
  );
};
