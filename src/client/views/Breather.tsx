// The 64-second breather. Finishing it sends the breather quest (if it's on); leaving early
// costs nothing. Reduced motion stops the orb growing (styles.css).
import { useEffect, useRef, useState } from "preact/hooks";
import { BREATHER } from "../../content/voice.ts";

export const Breather = ({ onDone, onLeave }: { onDone: () => void; onLeave: () => void }) => {
  const [left, setLeft] = useState<number>(BREATHER.seconds);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    back.current?.focus();
    const timer = setInterval(() => setLeft((n) => n - 1), 1000);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onLeave();
    window.addEventListener("keydown", esc);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", esc);
    };
  }, [onLeave]);

  useEffect(() => {
    if (left === 0) onDone();
  }, [left, onDone]);

  const elapsed = BREATHER.seconds - Math.max(0, left);
  return (
    <div id="rest" role="dialog" aria-modal="true" aria-label="Breather">
      <h2>{BREATHER.title}</h2>
      <div id="orb" aria-hidden="true">{elapsed % (BREATHER.phase * 2) < BREATHER.phase ? BREATHER.in : BREATHER.out}</div>
      <p id="left">{left > 0 ? `${left} seconds. No rush.` : "Done. Stay as long as you like."}</p>
      <button ref={back} type="button" onClick={onLeave}>
        Head back
      </button>
    </div>
  );
};
