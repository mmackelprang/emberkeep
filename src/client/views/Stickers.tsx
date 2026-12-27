// The sticker board: drag to move, tap to tilt, arrow keys and Delete with a keyboard. Ported from
// the prototype. The whole board is saved after each change (PUT /api/board, last write wins).
import { useEffect, useRef, useState } from "preact/hooks";
import { LEVEL_STICKERS } from "../../content/stickers.ts";
import type { BoardSpot, HeroState, StickerView } from "../../shared/api.ts";
import { send } from "../net.ts";
import { Alert } from "../parts.tsx";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const STEP = 3;
const KEYS: Record<string, readonly [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
const ART: Readonly<Record<string, string>> = Object.fromEntries(LEVEL_STICKERS.filter((s) => s.art).map((s) => [s.id, s.art ?? ""]));

/** Stays inside the board, as in the prototype. */
const place = (x: number, y: number) => ({ x: clamp(x, 6, 94), y: clamp(y, 8, 92) });
const tilt = (a: number) => (a >= 16 ? -16 : a + 8);

const Face = ({ s }: { s: StickerView }) => {
  const art = ART[s.id];
  return (
    <span class={s.mastered ? "st m" : "st"}>
      {/* Generated art from our own constants, the allowed use of innerHTML (docs/RULES.md). */}
      {/* eslint-disable-next-line no-restricted-syntax */}
      {art ? <svg viewBox="100 -4 106 66" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} /> : null}
      {s.label}
      {s.mastered ? (
        <>
          <br />
          mastered
        </>
      ) : null}
    </span>
  );
};

interface Drag { id: string; x: number; y: number; ox: number; oy: number; moved: boolean; rect: DOMRect }

export const Stickers = ({ s, refresh }: { s: HeroState; refresh: () => Promise<void> }) => {
  const [spots, setSpots] = useState<BoardSpot[]>(s.board);
  const [problem, setProblem] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pending = useRef(false);
  const latest = useRef(spots);
  latest.current = spots;
  const serverBoard = JSON.stringify(s.board);

  // Take the server's board when it changes elsewhere, unless a change of ours is still on its way.
  useEffect(() => {
    if (!pending.current && !drag.current) setSpots(s.board);
  }, [serverBoard]);

  const save = async (next: BoardSpot[]) => {
    setSpots(next);
    pending.current = true;
    const r = await send("PUT", "/board", { stickers: next });
    pending.current = false;
    setProblem(r.ok ? null : r.message);
    await refresh();
  };

  const owned = (id: string) => s.stickers.find((x) => x.id === id);
  const onBoard = spots.filter((b) => owned(b.id));
  const tray = s.stickers.filter((x) => !spots.some((b) => b.id === x.id));

  const update = (id: string, change: (b: BoardSpot) => BoardSpot) => spots.map((b) => (b.id === id ? change(b) : b));

  const down = (e: PointerEvent, b: BoardSpot) => {
    const rect = board.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { id: b.id, x: e.clientX, y: e.clientY, ox: b.x, oy: b.y, moved: false, rect };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    if (!d.moved) return;
    const p = place(d.ox + (dx / d.rect.width) * 100, d.oy + (dy / d.rect.height) * 100);
    const next = latest.current.map((b) => (b.id === d.id ? { ...b, ...p } : b));
    latest.current = next;
    setSpots(next);
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (e.type === "pointercancel" && !d.moved) return;
    // A tap tilts; a drag drops where it is.
    const cur = latest.current;
    void save(d.moved ? cur : cur.map((b) => (b.id === d.id ? { ...b, angle: tilt(b.angle) } : b)));
  };
  const key = (e: KeyboardEvent, b: BoardSpot) => {
    const m = KEYS[e.key];
    if (m) {
      e.preventDefault();
      void save(update(b.id, (x) => ({ ...x, ...place(x.x + m[0], x.y + m[1]) })));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      void save(spots.filter((x) => x.id !== b.id));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      void save(update(b.id, (x) => ({ ...x, angle: tilt(x.angle) })));
    }
  };

  return (
    <div class="wrap">
      <h1>Stickers</h1>
      <Alert text={problem} />
      <p>Every skill level earns one. Drag to move, tap to tilt. With a keyboard, use the arrow keys, and Delete to peel one off.</p>
      <div id="board" ref={board}>
        {onBoard.map((b) => {
          const st = owned(b.id);
          if (!st) return null;
          return (
            <button
              type="button"
              key={b.id}
              class="stk"
              aria-label={`${st.label}. Arrow keys move it, Enter tilts it, Delete peels it off.`}
              style={{ left: `${b.x}%`, top: `${b.y}%`, "--a": `${b.angle}deg` }}
              onPointerDown={(e) => down(e, b)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onKeyDown={(e) => key(e, b)}
            >
              <Face s={st} />
            </button>
          );
        })}
      </div>
      <section>
        <div class="tray">
          {tray.length ? (
            tray.map((st) => (
              <button type="button" key={st.id} aria-label={`Put ${st.label} on the board`} onClick={() => void save([...spots, { id: st.id, x: 50, y: 55, angle: -4 }])}>
                <Face s={st} />
              </button>
            ))
          ) : s.stickers.length ? (
            <p>Every sticker you own is on the board.</p>
          ) : (
            <p>No stickers yet. The first one comes with the first skill level.</p>
          )}
        </div>
        {onBoard.length ? (
          <p class="peel">
            <button type="button" onClick={() => void save([])}>Peel them all off</button>
          </p>
        ) : null}
      </section>
    </div>
  );
};
