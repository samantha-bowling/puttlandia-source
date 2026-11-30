import { useEffect, useMemo, useRef, useState } from "react";
import { useWideScreen } from "@/design/desk";
import { useDeviceReducedMotion } from "@/design/hooks";
import { dayKey, localHour } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { LENGTH, PROVINCE, calledTime, deal, emptyCount, outcomeOf, passesBy, truthOf, withMark, withRubOut } from "@/rpg/customs/turns";
import { chapterAwaits, customOpen } from "@/rpg/customs/chapter";
import { CustomNotYet } from "@/rpg/ui/customs/not-yet";
import { isPlaying } from "@/rpg/runtime";
import { getState, useMinistryState } from "@/rpg/store";
import { CustomShell, HowKey, OrderOfProceedings, closeCustom, closeOnLeave, feeLine, finishCustom, openCustom, playedBefore, useOpenCustom } from "@/rpg/ui/customs/frame";
import { Tallies } from "@/rpg/ui/customs/CensusStrip";
import { COLOR, VAR } from "@/design/tokens";

// Windmill Canton: Counting the Turns (docs/design/m3b-customs.md 3; milestone 3, step 3.8b; the customs canvas,
// TurnsOpen to TurnsCall). Started from the Turn Counter (the key in her speech bubble, "Open the book") or the
// chalkboard stood at the foot of the great mill; played over the district (slot "district.overlay"). The object is
// the Turn Counter's field book: the peg's window at the top (the great mill's sails, the brass peg, its bell and
// lamp), the day's column below, tallies in gates of five, Rub out; at 75 seconds "Time", and the time called.

const MINT = COLOR.turfDark;
const PAPER = "#FFFDF4";
const GRAPHITE = VAR.ink;
const PEN = COLOR.pen;
const SEPIA = "#6B4A2B";
const CUSTODIAN = `local:${PROVINCE}:turn-counter`;
const SIGN = "turns-board";

export const openTurns = ({ chapter = false } = {}) => openCustom(PROVINCE, { chapter });

const BRIEF_STEPS = [1, 2, 3].map((n) => [`turnBriefStep${n}Head`, `turnBriefStep${n}`]);
const windWords = (wind, lang) => t(`turnWind_${wind}`, lang);

// --- The called time in words: "Eleven minutes and a half past the noon bell" ---
function numberWords(n, lang) {
  const ones = t("turnNumbers", lang).split(",");
  const tens = t("turnTens", lang).split(",");
  if (n < ones.length) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? `-${ones[n % 10]}` : "");
  return String(n);
}
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export function timeWords(marks, hour, lang) {
  const { minutes, quarter, bell } = calledTime(marks, hour);
  const bellWords = t(`turnBell_${bell}`, lang);
  const q = quarter ? t(`turnAnd_${quarter}`, lang) : "";
  if (minutes === 0 && quarter === 0) return tf("turnTimeOnBell", lang, { bell: bellWords });
  if (minutes === 0) return tf("turnTimeQuarters", lang, { q: t(`turnOnly_${quarter}`, lang), bell: bellWords });
  if (minutes === 1) return tf("turnTimeMinute", lang, { q, bell: bellWords });
  return tf("turnTimeMinutes", lang, { n: cap(numberWords(minutes, lang)), q, bell: bellWords });
}

// Canton Time (owner, 2026-11-14): the player's called time, chalked for the rest of the day, in their game only.
export function cantonTime(state, lang, day = dayKey()) {
  const record = state?.customs?.[PROVINCE];
  if (!record?.call || record.day !== day) return null;
  return timeWords(record.call - 1, localHour(), lang);
}

// --- Where it starts ---

// The key in the Turn Counter's speech bubble (slot "town.bubbleKeys").
export function TurnsKey({ person, lang }) {
  const state = useMinistryState();
  const now = useOpenCustom();
  if (!isPlaying(state) || now || person !== CUSTODIAN) return null;
  // Before the chapter reaches the custom: a line pointing back to its greeter, where the key would be.
  if (!customOpen(state.quests, PROVINCE)) return <CustomNotYet province={PROVINCE} quests={state.quests} testid="turns-not-yet" lang={lang} />;
  return (
    <button type="button" data-testid="turns-key" onClick={() => openTurns({ chapter: chapterAwaits(state.quests, PROVINCE) })} className="pointer-events-auto flex min-h-12 w-full items-center gap-2.5 rounded-full bg-paper py-1 pl-4 pr-4 text-left text-speech font-extrabold shadow-lip ring-2 ring-ink">
      <span className="min-w-0 flex-1 truncate">{t("turnOpen", lang)}</span>
      <BookIcon />
    </button>
  );
}

function BookIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z" />
      <path d="M6 3v18M10 8l1 6M13 8l-.5 6M9 13l5-3" />
    </svg>
  );
}

// The Turn Counter's word when tapped (an offer, lowest priority): the day's wind, or Canton Time once it is called.
export function turnsOffers(state, lang = "en") {
  if (!isPlaying(state) || !customOpen(state.quests, PROVINCE)) return [];
  const day = dayKey();
  const called = cantonTime(state, lang, day);
  const turns = state.customs?.[PROVINCE]?.extra || 0;
  const text = called ? tf("turnCantonTime", lang, { time: called }) : (state.customs?.[PROVINCE]?.n || 0) >= 10 ? tf("turnKnown", lang, { turns: turns.toLocaleString("en-GB") }) : t(`turnWindLine_${deal(day).wind}`, lang);
  return [{ id: `custom-pointer:${PROVINCE}:${day}${called ? ":called" : ""}`, to: CUSTODIAN, text, low: true }];
}

// --- The custom over the district ---
export function TurnsHost({ errands, lang }) {
  const now = useOpenCustom();
  const state = useMinistryState();
  const playing = isPlaying(state);
  // The sign stands once the chapter has reached the custom (and for good after).
  const signed = playing && customOpen(state.quests, PROVINCE);
  // The Turn Counter's chalkboard at the foot of the great mill: tap it to open the book.
  useEffect(() => {
    if (!signed) return undefined;
    setPlaced("custom-signs-canton", [{ id: SIGN, place: PROVINCE, spot: "landmark", nudge: 3, asset: "signpost-0bf523", height: 1.1, tap: true }]);
    const off = onPlacedTap((id, source) => source === "custom-signs-canton" && id === SIGN && !getOpen() && openTurns({ chapter: chapterAwaits(getState().quests, PROVINCE) }));
    return () => {
      off?.();
      setPlaced("custom-signs-canton", []);
    };
  }, [signed]);
  if (!now || now.province !== PROVINCE || !playing) return null;
  return <Turns key={`${now.day}|${now.chapter}`} day={now.day} errands={errands} chapter={now.chapter} first={!playedBefore(state, PROVINCE)} lang={lang} />;
}
let openNow = null;
const getOpen = () => openNow;

function Turns({ errands, chapter, first, day, lang }) {
  useEffect(() => closeOnLeave(PROVINCE), []);
  const { calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const wide = useWideScreen();
  const dealt = useMemo(() => deal(day), [day]);
  const truth = truthOf(dealt);
  const [phase, setPhase] = useState(first ? "brief" : "ready"); // brief | ready | count | time | verdict
  const [how, setHow] = useState(false);
  const [count, setCount] = useState(emptyCount);
  const [secs, setSecs] = useState(0);
  const [end, setEnd] = useState(null);
  const [heard, setHeard] = useState("");
  const clock = useRef({ base: 0, from: 0 });
  const rung = useRef(0);
  const close = closeCustom;

  useEffect(() => {
    openNow = PROVINCE;
    return () => {
      openNow = null;
    };
  }, []);

  // The clock: runs only while counting and the Order of Proceedings is not open again.
  const running = phase === "count" && !how;
  // The great mill itself (step 3.10): framed, its real sails turned pass by pass. Null until it is ready (or if
  // the scene has no stage), and the drawn window stands in.
  const stage = useMillStage(errands, phase !== "brief" && !how);
  useEffect(() => {
    if (stage) stage.turn(sailAngle(dealt, secs));
  }, [stage, dealt, secs]);
  useEffect(() => {
    if (!running) return undefined;
    clock.current.from = performance.now();
    let frame = 0;
    const tick = () => {
      const s = Math.min(LENGTH, clock.current.base + (performance.now() - clock.current.from) / 1000);
      setSecs(s);
      if (s >= LENGTH) {
        clock.current.base = LENGTH;
        setPhase("time");
        soundFX.playPaper("bookClose");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      clock.current.base = Math.min(LENGTH, clock.current.base + (performance.now() - clock.current.from) / 1000);
    };
  }, [running]);

  // Each sail past the peg: the creak and the bell, the lamp, a buzz, and "Past the peg" for a screen reader.
  const passed = passesBy(dealt, secs);
  useEffect(() => {
    if (phase !== "count" || passed <= rung.current) return;
    rung.current = passed;
    soundFX.playPaper("creak");
    buzz(BUZZ.step);
    // Alternate a full stop so the same words are announced again for each pass.
    setHeard((h) => (h === t("turnPast", lang) ? `${t("turnPast", lang)}.` : t("turnPast", lang)));
  }, [passed, phase, lang]);

  // Marks go through refs, so two taps between frames both count (a gust is quick).
  const countRef = useRef(count);
  countRef.current = count;
  const secsRef = useRef(secs);
  secsRef.current = secs;
  const mark = () => {
    if (phase !== "count" || how) return;
    const next = withMark(countRef.current, secsRef.current);
    countRef.current = next;
    setCount(next);
    const gate = next.marks.length % 5 === 0;
    soundFX.playPaper(gate ? "gate" : "scratch");
    buzz(gate ? BUZZ.gate : BUZZ.tally);
  };
  const rubOut = () => {
    if (phase !== "count" && phase !== "time") return;
    const next = withRubOut(countRef.current);
    countRef.current = next;
    setCount(next);
    soundFX.playPaper("brush");
  };
  const call = () => {
    const outcome = outcomeOf(dealt, countRef.current);
    const marks = countRef.current.marks.length;
    const had = getState().customs?.[PROVINCE]?.extra || 0;
    // The called time is kept one up, so a count of nought is still a count (Canton Time reads it back one down).
    const out = finishCustom({ province: PROVINCE, outcome, extra: had + marks, call: marks + 1, chapter });
    soundFX.playPaper("stamp");
    setEnd({ outcome, marks, time: timeWords(marks, localHour(), lang), ...out });
    setPhase("verdict");
  };

  // Space or Enter marks with a keyboard, anywhere in the book while counting.
  const pageRef = useRef(null);
  useEffect(() => {
    if (phase === "count") pageRef.current?.focus();
  }, [phase]);

  // What the Turn Counter says now: the moment's line while counting.
  const inGust = dealt.gusts.some((g) => secs >= g - 0.2 && secs < g + 2.6);
  const inLull = secs >= dealt.lull.from && secs < dealt.lull.to;
  const teasing = dealt.tease && secs >= dealt.tease.at - 0.4 && secs < dealt.tease.at + 2.2;
  const pigeoning = Math.abs(secs - dealt.pigeon) < 1.6;
  const line =
    phase === "brief" || phase === "ready"
      ? t("turnReadyLine", lang)
      : phase === "time"
        ? `${t("turnTimeLine", lang)} ${t("turnCallLine", lang)}`
        : pigeoning
          ? t("turnPigeonLine", lang)
          : teasing
            ? t("turnTeaseLine", lang)
            : inGust
              ? t("turnGustLine", lang)
              : inLull
                ? t("turnLullLine", lang)
                : t("turnCountLine", lang);

  const briefing = phase === "brief" || how;
  const left =
    phase === "verdict" && end ? (
      <TurnsVerdict count={count} truth={truth} end={end} calm={calm} lang={lang} />
    ) : briefing ? (
      <div className="rounded-tile bg-white px-4 py-3 shadow-lip">
        <OrderOfProceedings why={chapter ? null : tf("turnBriefWhy", lang, { wind: windWords(dealt.wind, lang) })} steps={BRIEF_STEPS} promise="turnBriefPromise" lang={lang} />
      </div>
    ) : (
      <div className="flex flex-col gap-2">
        {stage ? <MillPeg stage={stage} dealt={dealt} secs={secs} calm={calm} running={phase === "count"} lang={lang} /> : <PegWindow dealt={dealt} secs={secs} calm={calm} running={phase === "count"} lang={lang} />}
        <FieldBook dealt={dealt} count={count} phase={phase} calm={calm} onMark={mark} onRubOut={rubOut} onHow={() => setHow(true)} pageRef={pageRef} lang={lang} />
      </div>
    );

  const right = briefing ? (
    <div className="mt-auto flex flex-col gap-3">
      <button
        type="button"
        data-autofocus
        data-testid={how ? "turns-back" : "turns-open"}
        onClick={() => (how ? setHow(false) : setPhase("ready"))}
        className="btn btn-primary w-full"
      >
        {how ? t("customBack", lang) : t("turnOpen", lang)}
      </button>
    </div>
  ) : phase === "verdict" ? (
    <div className="mt-auto flex flex-col gap-3">
      <button type="button" data-autofocus onClick={close} className="btn btn-primary w-full" data-testid="turns-lovely">
        {t("customLovely", lang)}
      </button>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <p className="m-0 min-h-[44px] rounded-tile bg-white px-3.5 py-2 text-note font-bold leading-snug shadow-lip" data-testid="turns-said">
        <span className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-dim">{t("turnCounter", lang)}</span>
        {line}
        {phase !== "ready" && (
          <span className="mt-1 block border-t border-dashed pt-1 text-[14px] font-normal text-dim" style={{ borderColor: "#CDBFA0" }}>
            <span className="mr-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">{t("customNext", lang)}</span>
            {phase === "time" ? t("turnNextCall", lang) : tf("turnNextCount", lang, { n: count.marks.length })}
          </span>
        )}
      </p>
      <span aria-live="polite" className="sr-only" data-testid="turns-heard" data-passes={passed}>
        {heard}
      </span>
      {phase === "ready" ? (
        <button type="button" data-autofocus onClick={() => setPhase("count")} className="btn btn-primary w-full" data-testid="turns-start">
          {t("turnStart", lang)}
        </button>
      ) : phase === "time" ? (
        <button type="button" data-autofocus onClick={call} className="btn btn-primary w-full" data-testid="turns-call">
          {t("turnCall", lang)}
        </button>
      ) : null}
    </div>
  );

  return <CustomShell wide={wide} title={t("turnTitle", lang)} where={t("turnWhere", lang)} onClose={close} left={left} right={right} lang={lang} testid="turns" maxHeight={stage ? "52dvh" : "80dvh"} />;
}

// --- The peg's window: the great mill's sails turning past the brass peg ---

// The sails' angle at `t` (degrees; a sail is at the peg at every multiple of 90): each pass brings the next sail up,
// evenly between passes, and the lull's tease stops just short and creaks before it goes over (or backs off).
export function sailAngle(dealt, t) {
  const p = dealt.passes;
  if (!p.length) return 0;
  if (t <= p[0]) return 90 * (t / p[0]);
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1];
    const b = p[k];
    if (t > b) continue;
    const base = 90 * k;
    const tease = dealt.tease;
    if (tease && tease.at > a && tease.at < b) {
      if (t <= tease.at) return base + 90 * 0.92 * ((t - a) / (tease.at - a));
      if (t <= tease.at + 1.4) return base + 90 * 0.94;
      if (tease.over) return base + 90 * (0.94 + 0.06 * Math.min(1, (t - tease.at - 1.4) / Math.max(0.05, b - tease.at - 1.4)));
      if (t <= tease.at + 2.2) return base + 90 * (0.94 - 0.2 * ((t - tease.at - 1.4) / 0.8));
      return base + 90 * (0.74 + 0.26 * ((t - tease.at - 2.2) / Math.max(0.05, b - tease.at - 2.2)));
    }
    return base + 90 * ((t - a) / (b - a));
  }
  const last = p.at(-1);
  const gap = p.length > 1 ? last - p.at(-2) : 1.6;
  return 90 * p.length + 90 * ((t - last) / gap);
}

// The stage at the great mill (step 3.10): once the mill's model is in, the camera stands back from the sails so their
// whole circle sits above the book, and the game turns them. Hands back { turn(degrees), peg() } (peg: where the top of
// the sails' circle is on screen), or null. Everything is given back when it ends.
const STAND_BACK = 5.4; // the sails' reach times this
function useMillStage(errands, active) {
  const [stage, setStage] = useState(null);
  useEffect(() => {
    const kit = errands?.stage;
    if (!active || !kit) return undefined;
    let tries = 0;
    let timer = 0;
    let done = false;
    let took = false;
    const take = () => {
      if (done) return;
      const part = kit.sailsAt();
      if (!part) {
        if (tries++ < 40) timer = setTimeout(take, 250);
        return;
      }
      took = true;
      // A word with the Turn Counter still on gives the camera up first (review, 3.10).
      errands.endTalk?.();
      const dist = part.reach * STAND_BACK;
      kit.frame({ pos: { x: part.x + part.face.x * dist, y: part.y + 1.5, z: part.z + part.face.z * dist }, look: { x: part.x, y: part.y - part.reach * 1.35, z: part.z } });
      errands.clear?.(true);
      setStage({
        // The sails turn clockwise as seen from the front: a quarter turn a pass.
        turn: (degrees) => kit.sails((-degrees * Math.PI) / 180),
        peg: () => errands.screenOf?.(part.x + part.face.x * 0.4, part.z + part.face.z * 0.4, part.y + part.reach * 1.02) || null,
      });
    };
    take();
    return () => {
      done = true;
      clearTimeout(timer);
      // Given back only if taken: a stage that never came must not wipe someone else's frame (review, 3.10).
      if (took) {
        kit.sails(null);
        kit.frame(null);
        errands.clear?.(false);
      }
      setStage(null);
    };
  }, [errands, active]);
  return stage;
}

// The brass peg and its lamp, pinned to the top of the real sails' circle; a pass rings and flicks the lamp.
function MillPeg({ stage, dealt, secs, calm, running, lang }) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const p = stage.peg();
      setAt((was) => (p && (!was || Math.abs(was.x - p.x) > 0.5 || Math.abs(was.y - p.y) > 0.5) ? { x: p.x, y: p.y } : was));
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [stage]);
  const since = secs - (dealt.passes.filter((x) => x <= secs).at(-1) ?? -9);
  const lamp = running && since >= 0 && since < 0.3;
  return (
    <>
      <p className="sr-only">{t("turnMill", lang)}</p>
      {at && (
        <svg aria-hidden="true" width="40" height="48" viewBox="0 0 40 48" className="pointer-events-none fixed z-[1]" style={{ left: at.x - 20, top: at.y - 46 }}>
          {lamp && !calm && <circle cx="20" cy="12" r="13" fill="#FFE27A" opacity="0.6" />}
          <circle cx="20" cy="12" r="7" fill={lamp ? "#FFE27A" : "#FFF2C2"} strokeWidth="2" style={{ stroke: GRAPHITE }} />
          <path d="M20 22v6" strokeWidth="2.2" style={{ stroke: GRAPHITE }} />
          <path d="M12 28h16l-8 16z" fill={COLOR.gold} strokeWidth="2" strokeLinejoin="round" style={{ stroke: GRAPHITE }} />
        </svg>
      )}
    </>
  );
}

function PegWindow({ dealt, secs, calm, running, lang }) {
  const angle = sailAngle(dealt, secs);
  const since = secs - (dealt.passes.filter((x) => x <= secs).at(-1) ?? -9);
  const lamp = running && since >= 0 && since < 0.3;
  // The pigeon rides round once: a full turn of the circle in three seconds, past the peg at its moment.
  const pigeonAt = secs - dealt.pigeon;
  const pigeon = running && Math.abs(pigeonAt) < 1.5 ? (pigeonAt / 1.5) * 180 : null;
  const cx = 160;
  const cy = 116;
  return (
    <div role="img" aria-label={t("turnMill", lang)} className="relative overflow-hidden rounded-tile" style={{ background: COLOR.tint.sky, height: 150 }}>
      <svg viewBox="0 0 320 150" width="100%" height="150" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <path d="M0 128q80-18 160-6t160-4V150H0z" fill="#BCD98E" />
        {/* The mill's cap and tower behind the sails. */}
        <path d={`M${cx - 26} 150 L${cx - 18} ${cy + 6} L${cx + 18} ${cy + 6} L${cx + 26} 150Z`} fill="#EFE6D2" strokeWidth="2" style={{ stroke: GRAPHITE }} />
        <path d={`M${cx - 22} ${cy + 8} Q${cx} ${cy - 18} ${cx + 22} ${cy + 8}Z`} fill={MINT} strokeWidth="2" style={{ stroke: GRAPHITE }} />
        <g transform={`rotate(${angle.toFixed(2)} ${cx} ${cy})`}>
          {[0, 90, 180, 270].map((a) => (
            <g key={a} transform={`rotate(${a} ${cx} ${cy})`}>
              <rect x={cx - 2.5} y={cy - 78} width="5" height="78" fill="#6B4A2B" />
              <rect x={cx + 2.5} y={cy - 74} width="16" height="60" strokeWidth="1.4" style={{ stroke: GRAPHITE, fill: VAR.paper }} />
              <path d={`M${cx + 2.5} ${cy - 62}h16M${cx + 2.5} ${cy - 50}h16M${cx + 2.5} ${cy - 38}h16M${cx + 2.5} ${cy - 26}h16`} strokeOpacity="0.3" strokeWidth="1" style={{ stroke: GRAPHITE }} />
            </g>
          ))}
          {pigeon != null && (
            <g transform={`rotate(${pigeon.toFixed(1)} ${cx} ${cy})`}>
              <ellipse cx={cx} cy={cy - 66} rx="7" ry="5" fill="#9AA0B4" strokeWidth="1.2" style={{ stroke: GRAPHITE }} />
              <circle cx={cx + 5} cy={cy - 70} r="3" fill="#9AA0B4" strokeWidth="1.2" style={{ stroke: GRAPHITE }} />
            </g>
          )}
        </g>
        <circle cx={cx} cy={cy} r="7" fill="#6B4A2B" strokeWidth="2" style={{ stroke: GRAPHITE }} />
        {/* The brass peg at the top of the circle, its bell and its lamp. */}
        <path d={`M${cx} ${cy - 82} l-6 -10h12z`} fill={COLOR.gold} strokeWidth="1.4" style={{ stroke: GRAPHITE }} />
        <circle cx={cx} cy={cy - 98} r="5.5" fill={lamp ? "#FFE27A" : "#FFF2C2"} strokeWidth="1.4" style={{ stroke: GRAPHITE }} />
        {lamp && !calm && <circle cx={cx} cy={cy - 98} r="12" fill="#FFE27A" opacity="0.55" />}
      </svg>
    </div>
  );
}

// --- The field book: the day's column, tallies in gates of five, Rub out ---
function FieldBook({ dealt, count, phase, calm, onMark, onRubOut, onHow, pageRef, lang }) {
  const n = count.marks.length;
  const counting = phase === "count";
  return (
    <div className="relative rounded-[6px] p-1.5 pl-3" style={{ background: "#7FA394" }}>
      <span aria-hidden="true" className="absolute bottom-1.5 left-1 top-1.5 w-1.5 rounded" style={{ background: MINT }} />
      <div className="rounded-[3px] px-3 pb-2 pt-2" style={{ background: PAPER, backgroundImage: "repeating-linear-gradient(transparent 0 27px, #CDEFE2 27px 28px)" }}>
        <div className="flex items-center justify-between gap-2 border-b-2 pb-1" style={{ borderColor: MINT }}>
          <span className="min-w-0 font-news text-[11px] font-extrabold uppercase tracking-[1px] min-[380px]:tracking-[1.4px]">{t("turnBook", lang)}</span>
          {phase === "ready" ? (
            <HowKey onClick={onHow} lang={lang} />
          ) : (
            <button type="button" onClick={onRubOut} disabled={!n || !(counting || phase === "time")} data-testid="turns-rubout" className="flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[14px] font-extrabold shadow-lip disabled:opacity-40">
              <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true">
                <rect x="1" y="2" width="16" height="6" rx="1" fill={COLOR.gold} strokeWidth="1.2" style={{ stroke: GRAPHITE }} />
                <rect x="17" y="2" width="8" height="6" rx="2" fill="#F7B6C8" strokeWidth="1.2" style={{ stroke: GRAPHITE }} />
              </svg>
              {t("turnRubOut", lang)}
            </button>
          )}
        </div>
        <p className="m-0 mt-1 font-news text-speech font-extrabold" style={{ color: PEN }}>
          {tf("turnColumn", lang, { wind: windWords(dealt.wind, lang) })}
        </p>
        {/* The page is the target: tap anywhere to mark (Space or Enter with a keyboard). */}
        <button
          ref={pageRef}
          type="button"
          disabled={!counting}
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse" || event.button === 0) {
              event.preventDefault();
              onMark();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              // A held key marks once, not dozens of times (review, 3.8).
              if (!event.repeat) onMark();
            }
          }}
          aria-label={tf("turnPage", lang, { n })}
          data-testid="turns-page"
          className={cn("mt-1 flex min-h-[150px] w-full flex-col items-start justify-start touch-none select-none rounded-md text-left outline-offset-2", counting && "cursor-pointer")}
        >
          <TallyRows n={n} calm={calm} />
          {phase === "time" && (
            <span className="mt-1 block w-fit border-t-2 pt-0.5 font-hand text-[26px] font-bold leading-none" style={{ color: PEN, borderColor: PEN }}>
              {n}
            </span>
          )}
        </button>
        <p className="m-0 border-t pt-1 font-news text-[11px] italic text-dim" style={{ borderColor: "#CDEFE2" }}>
          {t("turnFoot", lang)}
        </p>
      </div>
    </div>
  );
}

// Tallies in rows of three gates, as written down the column.
function TallyRows({ n, calm, height = 30 }) {
  const rows = [];
  for (let i = 0; i < n; i += 15) rows.push(Math.min(15, n - i));
  if (!rows.length) rows.push(0);
  return (
    <span className="flex flex-col gap-1" aria-hidden="true">
      {rows.map((k, i) => (
        <span key={i} className={cn("block", !calm && i === rows.length - 1 && "motion-safe:animate-pop-in")}>
          <Tallies n={k} height={height} />
        </span>
      ))}
    </span>
  );
}

// --- The time called: the verdict ---
function TurnsVerdict({ count, truth, end, calm, lang }) {
  const fee = feeLine(end, { fee: "turnFee", again: "turnAgain" }, lang);
  return (
    <article aria-label={t(`turnOutcome_${end.outcome}`, lang)} data-testid="turns-verdict" className={cn("relative -rotate-1 rounded-paper px-4 pb-3.5 pt-4 text-ink", !calm && "motion-safe:animate-pop-in")} style={{ background: PAPER, boxShadow: "0 10px 26px rgba(31,27,77,0.35)" }}>
      <div className="border-b-2 pb-1 font-news text-[11px] font-extrabold uppercase tracking-[1.4px]" style={{ borderColor: MINT }}>
        {t("turnByYourCount", lang)}
      </div>
      <p className="m-0 mt-1.5 font-news text-key font-extrabold leading-tight" style={{ color: PEN }} data-testid="turns-time">
        {end.time}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 border-y py-2" style={{ borderColor: "#CDEFE2" }}>
        <div className="flex flex-col">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-dim">{tf("turnTotal", lang, { n: count.marks.length })}</span>
          <TallyRows n={count.marks.length} calm height={24} />
        </div>
        <div className="flex flex-col">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: SEPIA }}>
            {t("turnCounterShort", lang)}: {truth}
          </span>
          <span style={{ filter: "sepia(1) saturate(3) hue-rotate(-10deg)" }}>
            <TallyRows n={truth} calm height={24} />
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-news text-key font-extrabold leading-tight" data-testid="turns-outcome">
          {t(`turnOutcome_${end.outcome}`, lang)}
        </span>
        {end.isNew && <span className="inline-block -rotate-6 font-hand text-[20px] font-bold" style={{ color: MINT }}>{t("customNew", lang)}</span>}
      </div>
      <p className="m-0 mt-2 text-read leading-snug">
        {t(`turnSays_${end.outcome}`, lang)}
        <span className="block text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("turnCounter", lang)}</span>
      </p>
      <p className="m-0 mt-3 border-t pt-2 font-hand text-head font-bold" style={{ color: PEN, borderColor: "#CDEFE2" }} data-testid="turns-fee">
        {fee}
      </p>
    </article>
  );
}
