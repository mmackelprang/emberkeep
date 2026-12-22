import { useEffect, useState } from "preact/hooks";
import type { MetaResponse } from "../shared/api.ts";

type Load = { state: "loading" } | { state: "ready"; meta: MetaResponse } | { state: "failed" };

export function App() {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    fetch("/api/meta")
      .then((r) => (r.ok ? (r.json() as Promise<MetaResponse>) : Promise.reject(new Error(String(r.status)))))
      .then((meta) => {
        document.title = meta.title;
        setLoad({ state: "ready", meta });
      })
      .catch(() => setLoad({ state: "failed" }));
  }, []);

  if (load.state === "loading") return <p>Loading.</p>;
  if (load.state === "failed") return <p>Couldn't reach the server. Try again in a minute.</p>;
  return (
    <>
      <h1>{load.meta.title}</h1>
      <p>Skeleton running. Database has {load.meta.migrations} migration(s) applied.</p>
    </>
  );
}
