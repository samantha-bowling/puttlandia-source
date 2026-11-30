import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The roadside sign on a phone (owner, 2026-11-30; the canvas "Puttlandia Map: Mobile Driving and Rowing", boards 2
// and 3): the same sign as the computer's title card (src/design/cinema.jsx, look "sign"), but standing behind the
// map's card at the bottom of the screen instead of over the middle of the road.
//   up      it springs up from behind the card, its posts going down behind it
//   tucked  it sinks until only its name shows over the card, and stays there while the card is small
//   hidden  out of sight behind the card (the card is open, or there is no sign yet)
// A tap on the tucked name brings the whole sign up again; a tap on the whole sign tucks it. Calm camera and reduced
// motion: no spring (`.road-peek` in src/index.css), the sign simply moves.
// `sign`: { key, name, motto, band } (src/lib/province-mottos.js, signFor). `raised`: the moment is on (the map's
// stage holds it for its seconds); afterwards the sign tucks. `room`: the card is small enough to peek behind (the
// pill or the driving card); otherwise the sign keeps out of sight. `bottom`: px from the bottom of the screen to
// the card's top edge.
// `sign.eyebrow`: the line under the name (the map's "Now entering"; a district's "District · Sunny", src/routes/district.$districtId.jsx).
export default function RoadSignPeek({ sign, raised, room, bottom, lang }) {
  const [phase, setPhase] = useState("hidden");
  const [lifted, setLifted] = useState(false); // raised again by a tap, after the moment
  const [down, setDown] = useState(false); // tucked by a tap while the moment was still on
  const boardRef = useRef(null);
  const nameRef = useRef(null);
  const [size, setSize] = useState({ board: 0, name: 0 });

  // A new sign starts out of sight, then comes up on the next frame so it rises rather than appears.
  useEffect(() => {
    setLifted(false);
    setDown(false);
    if (!sign) return undefined;
    setPhase("hidden");
    const id = requestAnimationFrame(() => setPhase("ready"));
    return () => cancelAnimationFrame(id);
  }, [sign?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // A sign raised by a tap stands for as long as the moment would, then tucks again.
  useEffect(() => {
    if (!lifted) return undefined;
    const id = setTimeout(() => setLifted(false), 2500);
    return () => clearTimeout(id);
  }, [lifted]);

  // How tall the board is, and how much of it the name takes from the top (the part left showing when tucked).
  useLayoutEffect(() => {
    const board = boardRef.current;
    const name = nameRef.current;
    if (!board || !name) return;
    const top = board.getBoundingClientRect().top;
    setSize({ board: board.offsetHeight, name: Math.round(name.getBoundingClientRect().bottom - top) + 6 });
  }, [sign?.key, lang]);

  if (!sign) return null;
  const shown = phase === "hidden" || !room ? "hidden" : (raised && !down) || lifted ? "up" : "tucked";
  // The posts are 26px and go 16px down behind the card; the board stands on them.
  const POSTS = 26;
  const offset = shown === "up" ? 0 : shown === "tucked" ? Math.max(0, size.board - size.name) + POSTS - 16 : size.board + POSTS + 24;
  const tap = () => {
    setLifted(shown === "tucked");
    setDown(shown === "up");
  };
  return (
    <div
      data-testid="road-sign-peek"
      data-phase={shown}
      style={{ bottom: `${Math.max(0, bottom - 16)}px`, transform: `translateY(${offset}px)` }}
      // Clear of the keys standing bottom right over the card (the map's camera keys, a district's photo key): seen
      // overlapping them on a phone, 2026-11-30.
      className={cn("road-peek pointer-events-none absolute inset-x-0 z-sign flex justify-center pl-5 pr-[4.75rem]", shown === "hidden" && "opacity-0")}
    >
      <button
        type="button"
        onClick={tap}
        tabIndex={shown === "tucked" ? 0 : -1}
        aria-hidden={shown === "tucked" ? undefined : "true"}
        aria-label={tf("signRaise", lang, { name: sign.name })}
        className={cn("flex max-w-[22rem] flex-col items-center text-center", shown !== "hidden" && "pointer-events-auto")}
      >
        <span ref={boardRef} className="block overflow-hidden rounded-tile border-4 border-ink bg-paper shadow-lip-ink">
          <span className="block h-2" style={{ background: sign.band || "currentColor" }} />
          <span className="block px-6 pb-2 pt-1.5">
            <span ref={nameRef} className="block font-display text-title font-bold leading-tight text-ink">
              {sign.name}
            </span>
            <span className="block text-fine font-extrabold uppercase tracking-[0.18em] text-dim">{sign.eyebrow || t("signNowEntering", lang)}</span>
            {sign.motto && <span className="block text-note font-bold text-ink">{sign.motto}</span>}
          </span>
        </span>
        <span aria-hidden="true" className="flex w-[60%] justify-between" style={{ height: POSTS }}>
          <span className="block h-full w-2 bg-ink" />
          <span className="block h-full w-2 bg-ink" />
        </span>
      </button>
    </div>
  );
}
