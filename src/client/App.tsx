import { useCallback, useEffect, useState } from "preact/hooks";
import type { StateResponse } from "../shared/api.ts";
import { exchangeToken } from "./api.ts";
import { takeJoinToken } from "./join.ts";
import { useGame } from "./useGame.ts";
import { Grandparents } from "./views/Grandparents.tsx";
import { Parents } from "./views/Parents.tsx";
import { Quests } from "./views/Quests.tsx";

type Tab = { hash: string; label: string };
// Cards, Stickers and Trips arrive in milestone 5.
const TABS: Record<StateResponse["role"], Tab[]> = {
  hero: [{ hash: "#quests", label: "Quests" }],
  parent: [{ hash: "#parents", label: "Parents" }],
  grandparent: [{ hash: "#grandparents", label: "Family" }],
};

const SignedOut = () => (
  <main class="center">
    <p>Ask your family for your link.</p>
  </main>
);

const Game = ({ onSignedOut }: { onSignedOut: () => void }) => {
  const { state, stale, refresh } = useGame(onSignedOut);
  if (!state) return <main class="center"><p>{stale ? "Couldn't reach the server. Trying again." : "Loading."}</p></main>;
  const tabs = TABS[state.role];
  return (
    <>
      <nav aria-label="Views">
        {tabs.map((t, i) => (
          <a key={t.hash} href={t.hash} class={i === 0 ? "on" : ""} aria-current={i === 0 ? "page" : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {stale ? <div class="stale" role="status">Offline. Showing what we had; changes may not save.</div> : null}
      <main id="app">
        {state.role === "hero" ? <Quests s={state} refresh={refresh} /> : state.role === "parent" ? <Parents s={state} refresh={refresh} /> : <Grandparents s={state} refresh={refresh} />}
      </main>
    </>
  );
};

export function App() {
  const [phase, setPhase] = useState<"joining" | "in" | "out">("joining");
  const signedOut = useCallback(() => setPhase("out"), []);

  useEffect(() => {
    const token = takeJoinToken(location, history);
    if (!token) return setPhase("in");
    void exchangeToken(token).catch(() => false).then(() => setPhase("in"));
  }, []);

  if (phase === "joining") return <main class="center"><p>Loading.</p></main>;
  if (phase === "out") return <SignedOut />;
  return <Game onSignedOut={signedOut} />;
}
