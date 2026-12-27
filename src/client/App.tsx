import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { StateResponse } from "../shared/api.ts";
import { exchangeToken } from "./api.ts";
import { takeJoinToken } from "./join.ts";
import { useGame } from "./useGame.ts";
import { Cards } from "./views/Cards.tsx";
import { Grandparents } from "./views/Grandparents.tsx";
import { Parents } from "./views/Parents.tsx";
import { Quests } from "./views/Quests.tsx";
import { Stickers } from "./views/Stickers.tsx";
import { Trips } from "./views/Trips.tsx";

type Tab = { hash: string; label: string };
const TABS: Record<StateResponse["role"], Tab[]> = {
  hero: [{ hash: "#quests", label: "Quests" }, { hash: "#cards", label: "Cards" }, { hash: "#stickers", label: "Stickers" }, { hash: "#trips", label: "Trips" }],
  parent: [{ hash: "#parents", label: "Parents" }, { hash: "#cards", label: "Cards" }, { hash: "#trips", label: "Trips" }],
  grandparent: [{ hash: "#grandparents", label: "Family" }],
};

/** The current tab from location.hash; the first tab when the hash names none of this role's. */
const useTab = (tabs: Tab[]): string => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return tabs.find((t) => t.hash === hash)?.hash ?? tabs[0]?.hash ?? "";
};

const View = ({ tab, state, refresh }: { tab: string; state: StateResponse; refresh: () => Promise<void> }) => {
  if (state.role === "grandparent") return <Grandparents s={state} refresh={refresh} />;
  if (tab === "#cards") return <Cards s={state} refresh={refresh} />;
  if (tab === "#trips") return <Trips s={state} refresh={refresh} />;
  if (state.role === "parent") return <Parents s={state} refresh={refresh} />;
  if (tab === "#stickers") return <Stickers s={state} refresh={refresh} />;
  return <Quests s={state} refresh={refresh} />;
};

const SignedOut = () => (
  <main class="center">
    <p>Ask your family for your link.</p>
  </main>
);

const Game = ({ onSignedOut }: { onSignedOut: () => void }) => {
  const { state, stale, refresh } = useGame(onSignedOut);
  if (!state) return <main class="center"><p>{stale ? "Couldn't reach the server. Trying again." : "Loading."}</p></main>;
  return <Shell state={state} stale={stale} refresh={refresh} />;
};

const Shell = ({ state, stale, refresh }: { state: StateResponse; stale: boolean; refresh: () => Promise<void> }) => {
  const tabs = TABS[state.role];
  const tab = useTab(tabs);
  // Switching tabs checks for news at once (a 304 when nothing changed), rather than waiting for the poll.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    void refresh();
  }, [tab]);
  return (
    <>
      <nav aria-label="Views">
        {tabs.map((t) => (
          <a key={t.hash} href={t.hash} class={t.hash === tab ? "on" : ""} aria-current={t.hash === tab ? "page" : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {stale ? <div class="stale" role="status">Offline. Showing what we had; changes may not save.</div> : null}
      <main id="app">
        <View tab={tab} state={state} refresh={refresh} />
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
