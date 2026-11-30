import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { getSave, updateSave, useSave } from "@/lib/player-store";
import { withCharge } from "@/lib/save";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { hasShown, markShown } from "@/rpg/permits/index";
import { GIMME_REACH, LIE_REACH, carriedDispensations, chargesLeft, mulliganPenalty, offersNow, waivedEntry, wingsApply, worksOn } from "@/rpg/permits/dispensations";
import { progressOf } from "@/rpg/progress";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { TYPE } from "@/rpg/ui/Deliveries";
import { PermitIcon } from "@/rpg/ui/Permits";
import { COLOR, VAR } from "@/design/tokens";

// Dispensations on the hole (docs/design/m3a-ground.md 2.2, milestone 3 step 3.4; the m3a canvas, Disp* boards): the
// slot "hole.overlay". One key at the bottom centre while one can be used, two taps (arm, then use), a fan when two can,
// and each one's paperwork: the Mulligan's torn ticket, the Gimme's tailor's tape, Preferred Lie's chalk circle, Water
// Wings' armband. The rules are src/rpg/permits/dispensations.js; the ball is only ever placed, through the round
// object's referee (src/game/engine.js), never pushed.

const INK = VAR.ink;
const TICKET = { mulligan: [COLOR.gold, COLOR.goldLip], gimme: [COLOR.tint.lilac, "#B9A9E8"], lie: ["#C9F0DF", "#7FCBAA"] };
const SHORT = { "mulligan-voucher": "dispMulligan", "water-wings": "dispWings", "gimme-ribbon": "dispGimme", "preferred-lie": "dispLie" };
const KEY_LABEL = { mulligan: "dispKeyMulligan", gimme: "dispKeyGimme", lie: "dispKeyLie" };
const BOTTOM = "calc(max(1rem, env(safe-area-inset-bottom)) + 64px)";

// The day's use: the charge, the fact, the tear.
function spend(id) {
  const today = dayKey();
  updateSave((save) => withCharge(save, id, today));
  reportFact("item.used", { item: id, how: "dispensation" });
}
function tear() {
  soundFX.playPaper("tear");
  buzz(BUZZ.tear);
}

// Still a charge left now, read from the save as it is (another tab or device may have used it).
const stillLeft = (id) => chargesLeft(getSave(), id, { progress: progressOf(getState()), today: dayKey() }) > 0;

export function HoleDispensations({ round, strokes = 0, moving = false, paused = false, mode, practice = false, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const settings = useSettings();
  const calm = Boolean(settings?.calmCamera);
  const today = dayKey();
  const on = worksOn({ mode, practice });
  const carried = useMemo(() => (on ? carriedDispensations(state, save, { progress: progressOf(state), today }) : []), [on, state, save, today]);
  const carriedRef = useRef(carried);
  carriedRef.current = carried;

  // The hole as it is: refreshed on the round's events, so the key follows the ball.
  const [tick, setTick] = useState(0);
  // Where the last stroke was struck from: where a Mulligan would put the ball back (its dashed ghost when armed).
  const struckFrom = useRef(null);
  useEffect(() => {
    if (!round) return undefined;
    const bump = () => setTick((n) => n + 1);
    const off = ["moving", "placed", "complete"].map((name) => round.onEvent(name, bump));
    off.push(
      round.onEvent("stroke", (_n, at) => {
        struckFrom.current = at && Number.isFinite(at.x) ? { x: at.x, z: at.z } : null;
        bump();
      }),
      round.onEvent("reset", () => {
        struckFrom.current = null;
        bump();
      })
    );
    return () => off.forEach((fn) => fn());
  }, [round]);

  const [note, setNote] = useState(null); // { text, kind, at? }
  const [said, setSaid] = useState("");
  const say = useCallback((text, kind, at = null) => {
    setNote({ text, kind, at, key: Date.now() });
    setSaid(text);
  }, []);
  useEffect(() => {
    if (!note) return undefined;
    const id = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(id);
  }, [note]);

  // Water Wings: by itself, on the first water penalty of the hole.
  useEffect(() => {
    if (!round || !on) return undefined;
    return round.onEvent("water", (event) => {
      const wings = carriedRef.current.find((one) => one.kind === "wings");
      if (!wings || !wingsApply(carriedRef.current, round.waived()) || !stillLeft(wings.id)) return;
      // The stroke whose penalty this was (physics has already counted the penalty: the count less one), kept on the
      // round so a Mulligan of the same stroke never strikes it off twice, however the screen is redrawn.
      const count = round.state()?.strokes;
      if (!round.waive(waivedEntry(wings.id, { stroke: Number.isFinite(count) ? count - 1 : null }))) return;
      spend(wings.id);
      soundFX.playPaper("stamp");
      buzz(BUZZ.stamp);
      say(t("dispWaived", lang), "wings", event && Number.isFinite(event.x) ? { x: event.x, z: event.z } : null);
    });
  }, [round, on, lang, say]);

  const [mode0, setMode0] = useState(null); // null | "fan" | { armed: offer } | { placing: offer }
  const live = round?.state?.() || null;
  const atRest = Boolean(live && !moving && !paused && !live.sunk && !live.moving);
  const offers = useMemo(
    () =>
      on && live
        ? offersNow(carried, { swung: live.strokes, atRest, canTakeBack: round.canTakeBack(), stroke: round.lastStroke?.() ?? undefined, ball: live.ballPos, cup: live.cupPos })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [on, carried, atRest, tick, strokes, live?.strokes]
  );

  // Putting (or the ball moving) disarms; nothing counts down.
  useEffect(() => {
    if (!atRest) setMode0(null);
  }, [atRest]);

  // The first time a carried one can be used, its tip, once per dispensation (the record's `shown`).
  const tipFor = offers.find((offer) => !hasShown(state, offer.id));
  const [tip, setTip] = useState(null);
  useEffect(() => {
    if (!tipFor || tip) return;
    setTip(tipFor.id);
    updateState((current) => markShown(current, tipFor.id));
  }, [tipFor, tip]);

  const use = useCallback(
    (offer) => {
      if (!stillLeft(offer.id)) return setMode0(null);
      if (offer.kind === "mulligan") {
        // Numbered as the card counts it, read before the take-back forgets the stroke.
        const card = round.lastStroke?.();
        const back = round.takeBack();
        if (!back) return setMode0(null);
        // A charge is spent only when the card takes the entry (a round already over takes none; review, 3.9).
        if (!round.waive(waivedEntry(offer.id, { penalty: mulliganPenalty(back, round.waived()) }))) return setMode0(null);
        spend(offer.id);
        tear();
        say(tf("dispStruck", lang, { n: card ?? back.stroke }), "mulligan");
      } else if (offer.kind === "gimme") {
        // Nothing is written on the card unless the ball can be walked in now (not paused, not moving, not holed).
        if (!round.canHoleOut?.({ reach: GIMME_REACH })) return setMode0(null);
        // The card's stroke is written before the ball is walked in, so the finished round counts it.
        if (!round.waive(waivedEntry(offer.id))) return setMode0(null);
        spend(offer.id);
        soundFX.playPaper("ratchet");
        buzz(BUZZ.ratchet);
        round.holeOut({ reach: GIMME_REACH });
      } else if (offer.kind === "lie") {
        return setMode0({ placing: offer });
      }
      setMode0(null);
      return undefined;
    },
    [round, lang, say]
  );

  // Keyboard: D opens the key's choice, Enter arms and uses, Escape cancels.
  useEffect(() => {
    if (!on || !offers.length || mode0?.placing) return undefined;
    const onKey = (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || "");
      if (typing) return;
      if ((event.key === "d" || event.key === "D") && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        setMode0((now) => (now ? null : offers.length > 1 ? "fan" : { armed: offers[0] }));
      } else if (event.key === "Escape" && mode0) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setMode0(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [on, offers, mode0]);

  if (!on || !carried.length || !round) return null;
  const placing = mode0?.placing;
  const armed = mode0?.armed && offers.find((offer) => offer.id === mode0.armed.id) ? mode0.armed : null;
  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">
        {said}
      </span>
      {note && <Note note={note} round={round} calm={calm} />}
      {placing && atRest && (
        <ChalkCircle
          round={round}
          lang={lang}
          onCancel={() => setMode0(null)}
          onPlace={(to) => {
            if (!stillLeft(placing.id) || !round.placeAt(to)) return;
            if (!round.waive(waivedEntry(placing.id))) return setMode0(null);
            spend(placing.id);
            soundFX.playPaper("stamp");
            buzz(BUZZ.snip);
            say(t("dispPlaced", lang), "lie");
            setMode0(null);
          }}
        />
      )}
      {armed?.kind === "gimme" && <Tape round={round} />}
      {armed?.kind === "mulligan" && struckFrom.current && <Ghost at={round.screenOf(struckFrom.current)} />}
      {!placing && offers.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 z-hud flex flex-col items-center gap-2 px-4" style={{ bottom: BOTTOM }} data-testid="disp-key">
          {tip && !armed && mode0 !== "fan" && (
            <p className="pointer-events-auto max-w-[320px] rounded-paper bg-paper px-3 py-2 text-note font-bold leading-snug text-ink shadow-paper" role="note">
              {tf("dispFirstTip", lang, { name: t(SHORT[tip], lang) })}
            </p>
          )}
          {armed ? (
            <Armed offer={armed} lang={lang} onUse={() => use(armed)} onCancel={() => setMode0(null)} />
          ) : (
            <>
              {mode0 === "fan" &&
                offers.map((offer, i) => (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => (offer.kind === "lie" ? use(offer) : setMode0({ armed: offer }))}
                    className="pointer-events-auto flex h-14 w-[200px] items-center gap-2.5 rounded-xl px-3.5 font-display text-[18px] font-bold text-ink"
                    style={{ background: TICKET[offer.kind][0], boxShadow: `0 5px 0 ${TICKET[offer.kind][1]}`, transform: `rotate(${i % 2 ? 3 : -4}deg)` }}
                  >
                    <PermitIcon id={offer.id} size={24} />
                    {keyText(offer, lang)}
                  </button>
                ))}
              <div className="flex items-center gap-2">
                <Key offers={offers} carried={carried} lang={lang} wobble={Boolean(tip) && !calm} onPress={() => (offers.length > 1 ? setMode0(mode0 === "fan" ? null : "fan") : offers[0].kind === "lie" ? use(offers[0]) : setMode0({ armed: offers[0] }))} />
                {mode0 === "fan" && (
                  <button type="button" onClick={() => setMode0(null)} aria-label={t("dispClose", lang)} className="pointer-events-auto flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white shadow-lip">
                    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M5 5 L15 15 M15 5 L5 15" strokeWidth="2.8" strokeLinecap="round" style={{ stroke: INK }} />
                    </svg>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

const keyText = (offer, lang) => (offer.kind === "gimme" ? tf("dispKeyGimme", lang, { m: offer.m.toFixed(1) }) : t(KEY_LABEL[offer.kind], lang));
const whatOf = (offer, lang) =>
  offer.kind === "mulligan" ? tf("dispSayMulligan", lang, { n: offer.stroke }) : offer.kind === "gimme" ? tf("dispSayGimme", lang, { m: offer.m.toFixed(1) }) : t("dispSayLie", lang);

// The key: a ticket with its stub, and the day's count.
function Key({ offers, carried, lang, wobble, onPress }) {
  const many = offers.length > 1;
  const one = offers[0];
  const left = carried.find((c) => c.id === one.id)?.left ?? 0;
  const label = many ? `${t("dispKeyMany", lang)}, ${tf("dispKeyChoose", lang, { n: offers.length })}` : tf("dispSayKey", lang, { name: t(SHORT[one.id], lang), n: left, what: whatOf(one, lang) });
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-keyshortcuts="D"
      data-testid="disp-key-button"
      className={`pointer-events-auto flex min-h-16 w-[220px] items-stretch rounded-xl bg-gold text-left text-ink ${wobble ? "animate-pop-in" : ""}`}
      style={{ boxShadow: `0 6px 0 ${COLOR.goldLip}` }}
    >
      <span className="flex w-[58px] shrink-0 items-center justify-center border-r-2 border-dashed" style={{ borderColor: "rgba(31,27,77,0.45)" }}>
        <PermitIcon id={many ? "mulligan-voucher" : one.id} size={28} />
      </span>
      <span className="flex flex-1 flex-col justify-center px-3 py-1.5">
        <span className="font-display text-name font-bold leading-tight">{many ? t("dispKeyMany", lang) : keyText(one, lang)}</span>
        <span className="text-fine font-bold uppercase" style={{ ...TYPE, color: "#6B4A2B" }}>
          {many ? tf("dispKeyChoose", lang, { n: offers.length }) : tf("dispToday", lang, { n: left })}
        </span>
      </span>
    </button>
  );
}

// Armed: the ticket half-torn, the question, and the two buttons. The second tap uses it; Keep playing disarms.
function Armed({ offer, lang, onUse, onCancel }) {
  const title = offer.kind === "mulligan" ? tf("dispArmMulligan", lang, { n: offer.stroke }) : t("dispArmGimme", lang);
  const useRef0 = useRef(null);
  useEffect(() => {
    useRef0.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      className="pointer-events-auto flex w-full max-w-[350px] flex-col gap-2.5 rounded-card bg-paper p-3 text-ink"
      style={{ boxShadow: "0 6px 0 rgb(var(--pl-lip)), 0 10px 24px rgba(31,27,77,0.25)" }}
      data-testid="disp-armed"
      role="group"
      aria-label={tf("dispSayArmed", lang, { what: whatOf(offer, lang).replace(/\.$/, "").toLowerCase() })}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-11 w-[54px] shrink-0 -rotate-6 items-center justify-center rounded-lg" style={{ background: TICKET[offer.kind][0], boxShadow: "3px 0 0 rgba(31,27,77,0.15)", clipPath: "polygon(0 0, 100% 0, 100% 40%, 88% 52%, 100% 64%, 100% 100%, 0 100%)" }}>
          <PermitIcon id={offer.id} size={26} />
        </span>
        <span className="font-display text-[20px] font-bold leading-tight">{title}</span>
      </div>
      <div className="grid grid-cols-[1.2fr_1fr] gap-2.5">
        <button ref={useRef0} type="button" onClick={onUse} className="h-[52px] rounded-2xl bg-gold font-display text-[18px] font-bold text-ink" style={{ boxShadow: `0 5px 0 ${COLOR.goldLip}` }} data-testid="disp-use">
          {t("dispTear", lang)}
        </button>
        <button type="button" onClick={onCancel} className="h-[52px] rounded-2xl bg-white font-display text-label font-bold text-ink" style={{ boxShadow: "0 5px 0 rgb(var(--pl-lip))" }}>
          {t("dispCancel", lang)}
        </button>
      </div>
    </div>
  );
}

// A short note under the stroke pill ("Stroke 3 struck off the card.", "Penalty waived"); Water Wings' armband bobs
// up where the ball went in.
function Note({ note, round, calm }) {
  const at = note.at ? round.screenOf(note.at) : null;
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+124px)] z-hud flex justify-center px-4" aria-hidden="true">
        <span className="-rotate-1 rounded-[6px] px-3 py-2 text-center text-note font-bold text-ink shadow-paper" style={{ ...TYPE, background: VAR.news }} data-testid="disp-note">
          {note.text}
        </span>
      </div>
      {at && (
        <svg aria-hidden="true" width="140" height="100" className={`pointer-events-none absolute z-hud ${calm ? "" : "animate-in fade-in slide-in-from-bottom-4 duration-500"}`} style={{ left: at.x - 70, top: at.y - 70 }}>
          <ellipse cx="70" cy="62" rx="40" ry="14" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          <ellipse cx="70" cy="62" rx="60" ry="22" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.6" />
          <g transform="translate(46 26) rotate(-12)">
            <rect x="0" y="0" width="22" height="30" rx="11" fill="#FF8A3D" strokeWidth="2" style={{ stroke: INK }} />
            <rect x="26" y="0" width="22" height="30" rx="11" fill="#FF8A3D" strokeWidth="2" style={{ stroke: INK }} />
            <rect x="20" y="12" width="8" height="6" strokeWidth="1.5" style={{ stroke: INK, fill: VAR.paper }} />
          </g>
        </svg>
      )}
    </>
  );
}

// The Mulligan armed: a dashed ghost where the ball would go back to.
function Ghost({ at }) {
  if (!at) return null;
  return (
    <svg aria-hidden="true" width="40" height="40" className="pointer-events-none absolute z-hud" style={{ left: at.x - 20, top: at.y - 20 }} data-testid="disp-ghost">
      <circle cx="20" cy="20" r="11" fill="rgba(255,255,255,0.4)" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="4 3" />
    </svg>
  );
}

// The Gimme Ribbon armed: a tailor's tape from the ball to the cup.
function Tape({ round }) {
  const live = round.state();
  const a = live ? round.screenOf(live.ballPos) : null;
  const b = live ? round.screenOf({ x: live.cupPos.x, z: live.cupPos.z }) : null;
  if (!a || !b) return null;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const ticks = Math.max(1, Math.floor(len / 6));
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-hud h-full w-full" data-testid="disp-tape">
      <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
        <rect x="0" y="-6" width={len} height="12" fill="#FFE27A" strokeWidth="1.5" style={{ stroke: INK }} />
        {Array.from({ length: ticks }, (_, i) => (
          <path key={i} d={`M${4 + i * 6} -6 v${i % 2 ? 5 : 8}`} strokeWidth="1" style={{ stroke: INK }} />
        ))}
      </g>
    </svg>
  );
}

// Preferred Lie: a chalk circle of a metre round the ball. A metre is only a few pixels on a phone's whole-hole view,
// so the circle is drawn twice: faintly on the course, and as a magnified chalk card above the buttons, turned as the
// camera sees the hole, where the ball's ghost is dragged (the arrows move it 10 cm). Mint where it may go, hatched
// pink where it may not. "Place it here" uses the charge; "Cancel" costs nothing.
const STEP = 0.1;
const CARD = 112; // the magnified circle's radius, in CSS pixels
function ChalkCircle({ round, lang, onCancel, onPlace }) {
  const start = useMemo(() => round.state()?.ballPos || null, [round]);
  const [to, setTo] = useState(() => (start ? { x: start.x, z: start.z } : null));
  const dragging = useRef(false);
  const placeRef = useRef(null);
  useEffect(() => {
    placeRef.current?.focus({ preventScroll: true });
  }, []);

  // How a metre along the course's x and z looks on screen, scaled so the circle fills the card: the card's map.
  const basis = useMemo(() => {
    if (!start) return null;
    const c = round.screenOf(start);
    const ex = round.screenOf({ x: start.x + 1, z: start.z });
    const ez = round.screenOf({ x: start.x, z: start.z + 1 });
    if (!c || !ex || !ez) return { ax: [CARD, 0], az: [0, CARD] };
    let ax = [ex.x - c.x, ex.y - c.y];
    let az = [ez.x - c.x, ez.y - c.y];
    const k = CARD / Math.max(1e-6, Math.hypot(...ax), Math.hypot(...az));
    ax = ax.map((v) => v * k);
    az = az.map((v) => v * k);
    return Math.abs(ax[0] * az[1] - ax[1] * az[0]) < 1 ? { ax: [CARD, 0], az: [0, CARD] } : { ax, az };
  }, [round, start]);
  const toCard = useCallback((p) => [CARD + (p.x - start.x) * basis.ax[0] + (p.z - start.z) * basis.az[0], CARD + (p.x - start.x) * basis.ax[1] + (p.z - start.z) * basis.az[1]], [start, basis]);
  const fromCard = useCallback(
    (u, v) => {
      const [a, b] = basis.ax;
      const [c, d] = basis.az;
      const det = a * d - b * c;
      const du = u - CARD;
      const dv = v - CARD;
      return { x: start.x + (d * du - c * dv) / det, z: start.z + (-b * du + a * dv) / det };
    },
    [start, basis]
  );

  const clamp = useCallback(
    (point) => {
      if (!point || !start) return null;
      const dx = point.x - start.x;
      const dz = point.z - start.z;
      const d = Math.hypot(dx, dz);
      const max = LIE_REACH - 0.01;
      return d <= max ? { x: point.x, z: point.z } : { x: start.x + (dx / d) * max, z: start.z + (dz / d) * max };
    },
    [start]
  );
  // Where it may not go, sampled every 10 cm.
  const nope = useMemo(() => {
    if (!start) return [];
    const out = [];
    for (let x = -LIE_REACH; x <= LIE_REACH + 1e-6; x += 0.1) {
      for (let z = -LIE_REACH; z <= LIE_REACH + 1e-6; z += 0.1) {
        if (Math.hypot(x, z) > LIE_REACH) continue;
        const at = { x: start.x + x, z: start.z + z };
        // "moving" is a passing state (the ball settling, a pause), not a place: the check at placing has the last word.
        const why = round.canPlace(at);
        if (why !== null && why !== "moving") out.push(at);
      }
    }
    return out;
  }, [round, start]);

  useEffect(() => {
    const onKey = (event) => {
      // The arrows move it 10 cm as the card shows it: up is up on the screen, whichever way the camera looks.
      const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (moves[event.key]) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const [du, dv] = moves[event.key];
        setTo((now) => {
          if (!now || !basis) return now;
          const [u, v] = toCard(now);
          return clamp(fromCard(u + du * STEP * CARD, v + dv * STEP * CARD));
        });
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [clamp, onCancel, toCard, fromCard, basis]);

  if (!start || !to || !basis) return null;
  const centre = round.screenOf(start);
  const ghost = round.screenOf(to);
  const problem = round.canPlace(to);
  const moved = Math.hypot(to.x - start.x, to.z - start.z) > 0.02;
  const ok = problem === null && moved;
  const ring = (fn) =>
    Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return fn({ x: start.x + Math.cos(a) * LIE_REACH, z: start.z + Math.sin(a) * LIE_REACH });
    }).filter(Boolean);
  const pathOf = (points) => points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ") + " Z";
  const onCourse = ring((p) => {
    const at = round.screenOf(p);
    return at ? [at.x, at.y] : null;
  });
  const onCard = ring(toCard);
  const cell = Math.max(3, Math.hypot(...basis.ax) * 0.1 + 1);
  const pointTo = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const span = CARD * 2 + 16;
    const next = clamp(fromCard(((event.clientX - rect.left) / rect.width) * span - 8, ((event.clientY - rect.top) / rect.height) * span - 8));
    if (next) setTo(next);
  };
  const [gx, gy] = toCard(to);
  return (
    <div className="pointer-events-none absolute inset-0 z-hud" data-testid="disp-lie">
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        {onCourse.length > 2 && <path d={pathOf(onCourse)} fill="rgba(189,240,220,0.5)" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 3" />}
        {centre && ghost && <circle cx={ghost.x} cy={ghost.y} r="5" fill="#FFFFFF" stroke={problem === null ? COLOR.turfDark : COLOR.popDeep} strokeWidth="2" />}
      </svg>
      <div className="absolute inset-x-0 flex flex-col items-center gap-2.5 px-4" style={{ bottom: BOTTOM }}>
        <svg
          viewBox={`-8 -8 ${CARD * 2 + 16} ${CARD * 2 + 16}`}
          width={CARD * 2 + 16}
          height={CARD * 2 + 16}
          className="pointer-events-auto max-w-full touch-none rounded-full"
          style={{ background: "#2E6B4F", boxShadow: "0 6px 0 #1E4A36, inset 0 0 0 3px rgba(255,255,255,0.25)" }}
          onPointerDown={(event) => {
            dragging.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            pointTo(event);
          }}
          onPointerMove={(event) => dragging.current && pointTo(event)}
          onPointerUp={() => {
            dragging.current = false;
          }}
          data-testid="disp-lie-card"
          role="img"
          aria-label={t("dispSayLieMove", lang)}
        >
          <defs>
            <pattern id="disp-nope" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="3" height="6" fill="rgba(255,138,173,0.85)" />
            </pattern>
          </defs>
          <path d={pathOf(onCard)} fill="rgba(189,240,220,0.35)" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="7 6" />
          {nope.map((at, i) => {
            const [u, v] = toCard(at);
            return <rect key={i} x={u - cell / 2} y={v - cell / 2} width={cell} height={cell} fill="url(#disp-nope)" />;
          })}
          <circle cx={CARD} cy={CARD} r="11" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="4 4" />
          <path d={`M${CARD} ${CARD} L${gx} ${gy}`} stroke="#FFFFFF" strokeWidth="2" strokeDasharray="2 4" />
          <circle cx={gx} cy={gy} r="12" fill="#FFFFFF" stroke={problem === null ? COLOR.turfDark : COLOR.popDeep} strokeWidth="3.5" />
        </svg>
        <p className="rounded-full bg-paper px-3.5 py-1.5 text-note font-extrabold text-ink" role="status">
          {problem !== null && moved ? t("dispPlaceNo", lang) : t("dispArmLie", lang)}
        </p>
        <div className="pointer-events-auto grid w-full max-w-[350px] grid-cols-[1.3fr_1fr] gap-2.5">
          <button
            ref={placeRef}
            type="button"
            disabled={!ok}
            onClick={() => ok && onPlace(to)}
            className="h-[52px] rounded-2xl font-display text-[18px] font-bold text-ink disabled:opacity-50"
            style={{ background: "#C9F0DF", boxShadow: "0 5px 0 #7FCBAA" }}
            data-testid="disp-place"
            data-problem={problem || ""}
          >
            {t("dispPlace", lang)}
          </button>
          <button type="button" onClick={onCancel} className="h-[52px] rounded-2xl bg-white font-display text-label font-bold text-ink" style={{ boxShadow: "0 5px 0 rgb(var(--pl-lip))" }}>
            {t("dispCancelLie", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
