import { useEffect, useState } from "preact/hooks";
import { exchangeToken, loadState, signOut, type Loaded } from "./api.ts";
import { takeJoinToken } from "./join.ts";

type View = { kind: "loading" } | Loaded;

export function App() {
  const [view, setView] = useState<View>({ kind: "loading" });

  useEffect(() => {
    const start = async () => {
      const token = takeJoinToken(location, history);
      if (token) await exchangeToken(token).catch(() => false);
      const loaded = await loadState();
      if (loaded.kind === "signed-in") document.title = loaded.state.title;
      setView(loaded);
    };
    void start();
  }, []);

  if (view.kind === "loading") return <p>Loading.</p>;
  if (view.kind === "offline") return <p>Couldn't reach the server. Try again in a minute.</p>;
  if (view.kind === "signed-out") return <p>Ask your family for your link.</p>;
  const { me, title } = view.state;
  return (
    <>
      <h1>{title}</h1>
      <p>
        Signed in as {me.name} ({me.role}).
      </p>
      <button type="button" onClick={() => void signOut().then(() => setView({ kind: "signed-out" }))}>
        Sign out on this device
      </button>
    </>
  );
}
