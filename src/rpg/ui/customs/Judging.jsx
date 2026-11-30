import { useEffect, useMemo, useState } from "react";
import { useWideScreen } from "@/design/desk";
import { Said } from "@/design/scene";
import { useDeviceReducedMotion } from "@/design/hooks";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { setPlaced } from "@/lib/placed";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { BAKES, CLASSES, PLACES, PROVINCE, allPinned, deal, emptyRun, feudRanking, nextStepOf, noteOf, outcomeOf, pin, withFork } from "@/rpg/customs/judging";
import { chapterAwaits, customOpen } from "@/rpg/customs/chapter";
import { CustomNotYet } from "@/rpg/ui/customs/not-yet";
import { personName } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { CustomShell, HowKey, OrderOfProceedings, closeCustom, closeOnLeave, feeLine, finishCustom, openCustom, playedBefore, useOpenCustom } from "@/rpg/ui/customs/frame";
import { Rosette } from "@/rpg/ui/Rosette";
import { speakerName } from "@/dialogue/engine";
import { townResidents } from "@/people/registry";
import { COLOR, VAR } from "@/design/tokens";

// Fondant Hills: The Judging (docs/design/m3b-customs.md 2; milestone 3, step 3.8a; the customs canvas, JudgOpen to
// JudgVerdict). Starts from the bandstand (its business card, slot "business.scene.fondant-hills.bandstand": the Head
// Judge's line and Take the forks), then plays over the district (slot "district.overlay"): the four bakes stood out
// by the bandstand (placed things), the camera on them, and the judge's card, the forks and the rosettes as the object.
// Ends in the custom frame's three beats: the verdict, its name, the fee.

const SPOT = "v1-fondant-bake";
const PINK = COLOR.popDeep;
const CARD = VAR.paper;
const keyOf = (id) => id.replace(/-/g, "_");

// The Head Judge, in their own voice (docs/voices.md).
const HEAD_JUDGE = "local:fondant-hills:head-judge";

// A baker's name to say.
function bakerName(key, lang) {
  const known = personName(key, lang);
  if (known) return known;
  try {
    const found = townResidents(dayKey(), { max: 999 }).find((p) => p.key === key);
    if (found) return speakerName(found, (k) => t(k, lang));
  } catch {
    // Not out today.
  }
  return t("sideNeighbour", lang);
}

const classWords = (cls, lang) => t(`judgClass_${keyOf(cls)}`, lang);
const bakeWords = (bake, lang) => t(`judgBake_${keyOf(bake)}`, lang);

// Open the Judging over Fondant Hills (from the bandstand's card; the chapter's step will open it the same way).
export const openJudging = ({ chapter = false } = {}) => openCustom(PROVINCE, { chapter });

// --- The briefing: the Head Judge's Order of Proceedings (the customs canvas, JudgBrief) ---
// Before a first judging (until one is finished), and again from the card's How it works key. `why`: the story line
// (dropped in the chapter, whose scene card has already said why).
const BRIEF_STEPS = [1, 2, 3].map((n) => [`judgBriefStep${n}Head`, `judgBriefStep${n}`]);
function JudgingBrief({ cls, why = true, lang }) {
  return <OrderOfProceedings why={why ? tf("judgBriefWhy", lang, { cls: classWords(cls, lang) }) : null} steps={BRIEF_STEPS} promise="judgBriefPromise" lang={lang} />;
}

// Whether the player has finished a judging yet: until then the bandstand gives the briefing first.
const judgedBefore = (state) => playedBefore(state, PROVINCE);

// --- The start: at the bandstand ---
export function BandstandJudge({ onClose, lang }) {
  const state = useMinistryState();
  if (!isPlaying(state)) return null;
  // Before the chapter reaches the custom: the crier has the order of the day.
  if (!customOpen(state.quests, PROVINCE)) return <CustomNotYet province={PROVINCE} quests={state.quests} testid="judging-not-yet" lang={lang} />;
  // The chapter's run while its custom step is open (m3b 2.4): the Open Bake, with the feud's two bakes.
  const chapter = chapterAwaits(state.quests, PROVINCE);
  const dealt = deal(dayKey(), { chapter });
  const first = !judgedBefore(state);
  return (
    <section data-testid="judging-start" className="flex flex-col gap-3 rounded-tile bg-paper px-4 py-3 text-ink shadow-lip">
      <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("judgHeadJudge", lang)}</span>
      {first ? <JudgingBrief cls={dealt.cls} why={!chapter} lang={lang} /> : <p className="m-0 text-read font-bold leading-snug">{tf("judgOpenLine", lang, { cls: classWords(dealt.cls, lang) })}</p>}
      <button
        type="button"
        data-autofocus
        data-testid="judging-take"
        onClick={() => {
          onClose?.();
          openJudging({ chapter });
        }}
        className="btn btn-primary w-full"
      >
        {t("judgTake", lang)}
      </button>
    </section>
  );
}

// --- The custom over the district ---
export function JudgingHost({ errands, lang }) {
  const now = useOpenCustom();
  const state = useMinistryState();
  if (!now || now.province !== PROVINCE || !isPlaying(state)) return null;
  return <Judging key={`${now.day}|${now.chapter}`} day={now.day} errands={errands} chapter={now.chapter} lang={lang} />;
}

function Judging({ errands, chapter, day, lang }) {
  useEffect(() => closeOnLeave(PROVINCE), []);
  const { calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const wide = useWideScreen();
  const dealt = useMemo(() => deal(day, { chapter }), [day, chapter]);
  const [run, setRun] = useState(emptyRun);
  const [picked, setPicked] = useState(null);
  const [phase, setPhase] = useState("test"); // test | award | verdict
  const [secs, setSecs] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [said, setSaid] = useState({ line: "", n: 0 }); // `n` so the same words said again are heard again
  const [end, setEnd] = useState(null); // { outcome, paid, topped, isNew }
  // The Order of Proceedings, again (How it works): the clock waits while it is open.
  const [brief, setBrief] = useState(false);
  const close = closeCustom;

  // The bakes stood out by the bandstand, and the camera on them; both handed back on the way out.
  useEffect(() => {
    setPlaced(
      "custom",
      dealt.entries.map((entry) => ({ id: `bake-${entry.n}`, place: PROVINCE, spot: SPOT, nudge: entry.n * 2, asset: BAKES[entry.bake].asset, height: BAKES[entry.bake].height || 0.55, ...(BAKES[entry.bake].params ? { params: { model: BAKES[entry.bake].params } } : {}) }))
    );
    return () => setPlaced("custom", []);
  }, [dealt, errands]);

  // The clock the emergency keeps (never one the player can lose to).
  useEffect(() => {
    if (phase !== "test" || brief) return undefined;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase, brief]);
  const em = dealt.emergency;
  const happened = secs >= em.at;
  const settled = happened && !run.saved && secs >= em.at + 12;
  const struck = happened && !run.saved && !settled;

  const say = (line) => setSaid((last) => ({ line, n: last.n + 1 }));
  const fork = (forkId) => {
    if (picked == null) return say(t("judgPick", lang));
    const next = withFork(dealt, run, { n: picked, fork: forkId, happened: forkId === "emergency" ? struck : false });
    if (next === run) return;
    setRun(next);
    soundFX.playPaper("ting");
    buzz(BUZZ.fork);
    say(t(noteOf(dealt.entries[picked], forkId), lang));
  };
  const thinkDown = () => {
    if (picked == null || run.tests[picked].includes("think")) return fork("think");
    setThinking(true);
  };
  const thinkUp = () => {
    if (!thinking) return;
    setThinking(false);
    fork("think");
  };
  const award = (place) => {
    if (picked == null) return say(t("judgPick", lang));
    setRun(pin(run, { n: picked, place }));
    soundFX.playPaper("pin");
    buzz(BUZZ.pin);
    say(tf("judgPinned", lang, { place: t(`judgPlaceSaid_${PLACES[place]}`, lang), bake: bakeWords(dealt.entries[picked].bake, lang) }));
  };
  const read = () => {
    if (!allPinned(run)) return;
    const outcome = outcomeOf(dealt, run);
    const out = finishCustom({ province: PROVINCE, outcome, feud: feudRanking(dealt, run), chapter });
    soundFX.playPaper("stamp");
    setEnd({ outcome, ...out });
    setPhase("verdict");
  };

  const briefing = brief && phase !== "verdict";
  const step = nextStepOf(dealt, run, { phase, struck });
  const left =
    phase === "verdict" && end ? (
      <Verdict dealt={dealt} run={run} end={end} calm={calm} lang={lang} />
    ) : briefing ? (
      <div className="rounded-tile bg-white px-4 py-3 shadow-lip">
        <JudgingBrief cls={dealt.cls} why={!chapter} lang={lang} />
      </div>
    ) : (
      <JudgesCard dealt={dealt} run={run} picked={picked} setPicked={setPicked} thinking={thinking} calm={calm} struck={struck} settled={settled} onHow={() => setBrief(true)} lang={lang} />
    );
  const right = briefing ? (
    <div className="mt-auto flex flex-col gap-3">
      <button type="button" data-autofocus onClick={() => setBrief(false)} className="btn btn-primary w-full" data-testid="judging-back">
        {t("customBack", lang)}
      </button>
    </div>
  ) : phase === "verdict" ? (
      <div className="mt-auto flex flex-col gap-3">
        <button type="button" data-autofocus onClick={close} className="btn btn-primary w-full" data-testid="judging-lovely">
          {t("customLovely", lang)}
        </button>
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <p aria-live="polite" className="m-0 min-h-[44px] rounded-tile bg-white px-3.5 py-2 text-note font-bold leading-snug shadow-lip" data-testid="judging-said">
          <span className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-dim">{t("judgHeadJudge", lang)}</span>
          <Said as="span" who={HEAD_JUDGE} text={said.line || t(phase === "award" ? "judgPinLine" : "judgForksLine", lang)} say={said.n} />
          {/* The next step follows the Order of Proceedings, so nobody is lost mid-way (the customs canvas, JudgKey). */}
          <span data-testid="judging-next" className="mt-1 block border-t border-dashed pt-1 text-[14px] font-normal text-dim" style={{ borderColor: "#CDBFA0" }}>
            <span className="mr-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">{t("customNext", lang)}</span>
            {tf(step.key, lang, { n: step.n })}
          </span>
        </p>
        {phase === "test" ? (
          <>
            <Napkin>
              <ForkKey id="taste" onClick={() => fork("taste")} used={picked != null && run.tests[picked].includes("taste")} lang={lang} />
              <ForkKey id="think" onPointerDown={thinkDown} onPointerUp={thinkUp} onPointerLeave={thinkUp} onKeyDown={(event) => (event.key === " " || event.key === "Enter") && (event.preventDefault(), !event.repeat && (thinking ? thinkUp() : thinkDown()))} used={picked != null && run.tests[picked].includes("think")} pressed={thinking} lang={lang} />
              <ForkKey id="emergency" onClick={() => fork("emergency")} glow={struck} disabled={!struck} lang={lang} />
            </Napkin>
            <button type="button" data-autofocus onClick={() => (setPhase("award"), say(""))} className="btn btn-primary w-full" data-testid="judging-award">
              {t("judgAward", lang)}
            </button>
          </>
        ) : (
          <>
            <div role="group" aria-label={t("judgAward", lang)} className="flex justify-between gap-2 rounded-tile px-2 py-2" style={{ background: "#F3E7CF" }}>
              {PLACES.map((place, i) => {
                const where = run.rosettes.indexOf(i);
                return (
                  <button key={place} type="button" onClick={() => award(i)} aria-label={t(`judgPlaceSaid_${place}`, lang)} className={cn("flex min-h-[64px] flex-1 items-center justify-center rounded-xl", where >= 0 && "opacity-40")} data-testid={`rosette-${place}`}>
                    <Rosette place={place} short={t(`judgPlace_${place}`, lang)} size={40} />
                  </button>
                );
              })}
            </div>
            <button type="button" data-autofocus disabled={!allPinned(run)} onClick={read} className="btn btn-primary w-full" data-testid="judging-read">
              {allPinned(run) ? t("judgRead", lang) : run.rosettes.filter((p) => p == null).length === 1 ? t("judgPinOne", lang) : tf("judgPinMany", lang, { n: run.rosettes.filter((p) => p == null).length })}
            </button>
          </>
        )}
      </div>
    );

  return <CustomShell wide={wide} title={t("judgTitle", lang)} where={t("judgWhere", lang)} onClose={close} left={left} right={right} lang={lang} testid="judging" />;
}

// The napkin the forks lie on: linen with a pink check border.
function Napkin({ children }) {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-tile p-2" style={{ background: "#FFFFFF", boxShadow: `inset 0 0 0 6px #FFD6E5, inset 0 0 0 8px ${PINK}` }}>
      {children}
    </div>
  );
}

function ForkKey({ id, used, glow, pressed, disabled, lang, ...events }) {
  const name = t(`judgFork${id[0].toUpperCase()}${id.slice(1)}`, lang);
  return (
    <button
      type="button"
      aria-pressed={id === "think" ? Boolean(pressed) : undefined}
      aria-label={used ? tf("judgForkUsed", lang, { fork: name }) : `${name}. ${t(`judgFork${id[0].toUpperCase()}${id.slice(1)}Does`, lang)}`}
      disabled={disabled}
      data-testid={`fork-${id}`}
      className={cn("flex min-h-[64px] touch-none select-none flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 font-display text-read font-bold disabled:opacity-40", glow ? "bg-tint-butter ring-2 ring-gold-lip" : "bg-transparent", pressed && "bg-[#F3E7CF]", used && "opacity-60")}
      {...events}
    >
      <svg width="16" height="38" viewBox="0 0 16 38" aria-hidden="true">
        <path d="M3 2v10M8 2v10M13 2v10M3 12q5 6 10 0M8 15v21" stroke="#8A8FA3" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
      {name}
    </button>
  );
}

// The judge's card: heavy cream card, pink ruled lines, a row an entry with its notes and its rosette.
function JudgesCard({ dealt, run, picked, setPicked, thinking, calm, struck, settled, onHow, lang }) {
  const { emergency } = dealt;
  return (
    <article aria-label={t("judgCard", lang)} className="relative rounded-paper px-4 pb-3 pt-3 text-ink" style={{ background: CARD, boxShadow: "0 6px 16px rgba(31,27,77,0.18)" }}>
      <div className="flex justify-between border-b-[2.5px] border-double pb-1 font-news text-[11px] font-extrabold uppercase tracking-[1.4px]" style={{ borderColor: PINK }}>
        <span>{t("judgShow", lang)}</span>
        <span aria-hidden="true" className="hidden min-[380px]:inline" style={{ color: PINK }}>
          {t("judgCard", lang)}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="m-0 font-news text-read font-extrabold">{tf("judgClass", lang, { n: CLASSES.indexOf(dealt.cls) + 1, name: classWords(dealt.cls, lang) })}</p>
        <HowKey onClick={onHow} lang={lang} />
      </div>
      <ol className="m-0 mt-1 list-none p-0">
        {dealt.entries.map((entry) => {
          const tests = run.tests[entry.n];
          const notes = tests.map((forkId) => t(noteOf(entry, forkId), lang));
          if (entry.n === emergency.n && struck) notes.push(tf(`judgHappens_${emergency.kind}`, lang, { bake: bakeWords(entry.bake, lang).toLowerCase() }));
          if (entry.n === emergency.n && settled) notes.push(t(`judgSettled_${emergency.kind}`, lang));
          const place = run.rosettes[entry.n];
          const name = tf("judgEntry", lang, { bake: bakeWords(entry.bake, lang), baker: bakerName(entry.baker, lang) });
          const squash = picked === entry.n && thinking && !calm;
          return (
            <li key={entry.n} className="border-b" style={{ borderColor: "#F0C5D3" }}>
              <button
                type="button"
                aria-pressed={picked === entry.n}
                aria-label={tf("judgEntrySaid", lang, { n: entry.n + 1, bake: bakeWords(entry.bake, lang), baker: bakerName(entry.baker, lang), notes: notes.join(" ") || t("judgUntested", lang) })}
                onClick={() => setPicked(entry.n)}
                data-testid={`entry-${entry.n}`}
                className={cn("flex min-h-[52px] w-full items-start gap-2.5 rounded-lg px-1 py-1.5 text-left", picked === entry.n && "bg-[#FFE9F0]", entry.n === emergency.n && struck && !calm && "motion-safe:animate-pulse")}
              >
                <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-note font-bold">
                  {entry.n + 1}
                </span>
                <span aria-hidden="true" className="flex min-w-0 flex-1 flex-col">
                  <span className={cn("text-note font-extrabold leading-tight transition-transform", squash && "scale-y-90")}>{name}</span>
                  {notes.map((note) => (
                    <span key={note} className="font-hand text-[18px] font-bold leading-tight" style={{ color: COLOR.pen }}>
                      {note}
                    </span>
                  ))}
                </span>
                {place != null && <Rosette place={PLACES[place]} short={t(`judgPlace_${PLACES[place]}`, lang)} size={28} rotate={-6} />}
              </button>
            </li>
          );
        })}
      </ol>
      <span aria-hidden="true" className="absolute bottom-1.5 right-2 h-2.5 w-2 rounded-full opacity-40" style={{ background: "#C0392B" }} />
    </article>
  );
}

// The verdict: the card read out, the first prize's rosette, the name, the Head Judge's line, the fee.
function Verdict({ dealt, run, end, calm, lang }) {
  const first = dealt.entries[run.rosettes.indexOf(0)];
  const fee = feeLine(end, { fee: "judgFee", again: "judgAgain" }, lang);
  return (
    <article aria-label={t("judgOutcome_" + end.outcome, lang)} data-testid="judging-verdict" className={cn("relative rotate-1 rounded-paper px-4 pb-3.5 pt-4 text-ink", !calm && "motion-safe:animate-pop-in")} style={{ background: CARD, boxShadow: "0 10px 26px rgba(31,27,77,0.35)" }}>
      <p className="m-0 font-hand text-[18px] font-bold leading-tight" style={{ color: PINK }}>
        {t("judgCrier", lang)}: {t("judgCrierLine", lang)}
      </p>
      <div className="mt-2 flex justify-between border-b-[2.5px] border-double pb-1 font-news text-[11px] font-extrabold uppercase tracking-[1.4px]" style={{ borderColor: PINK }}>
        <span>{tf("judgClass", lang, { n: CLASSES.indexOf(dealt.cls) + 1, name: classWords(dealt.cls, lang) })}</span>
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <Rosette place="first" short={t("judgPlace_first", lang)} label={t("judgPlaceSaid_first", lang)} size={52} rotate={-8} />
        <div className="flex flex-col">
          <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("judgPlaceSaid_first", lang)}</span>
          <span className="text-read font-extrabold leading-tight">{tf("judgEntry", lang, { bake: bakeWords(first.bake, lang), baker: bakerName(first.baker, lang) })}</span>
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-news text-[26px] font-extrabold leading-tight" data-testid="judging-outcome">
          {t(`judgOutcome_${end.outcome}`, lang)}
        </span>
        {end.isNew && (
          <span className="inline-block -rotate-6 font-hand text-[20px] font-bold" style={{ color: PINK }}>
            {t("customNew", lang)}
          </span>
        )}
      </div>
      <p className="m-0 mt-2 text-read leading-snug">
        {tf(`judgSays_${end.outcome}`, lang, { cls: classWords(dealt.cls, lang) })}
        <span className="block text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("judgHeadJudge", lang)}</span>
      </p>
      <div className="mt-3 flex items-baseline justify-between border-t pt-2" style={{ borderColor: "#F0C5D3" }}>
        <span className="font-hand text-head font-bold" style={{ color: COLOR.pen }} data-testid="judging-fee">
          {fee}
        </span>
      </div>
    </article>
  );
}

// The Head Judge's word elsewhere in the Hills: where the bake is judged (an offer, lowest priority).
export function judgingOffers(state, lang = "en") {
  if (!isPlaying(state) || !customOpen(state.quests, PROVINCE)) return [];
  const known = (state.customs?.[PROVINCE]?.n || 0) >= 10;
  // Once a day: the offer's id carries the day, and each offer is said once.
  return [{ id: `custom-pointer:${PROVINCE}:${dayKey()}`, to: HEAD_JUDGE, text: t(known ? "judgKnown" : "judgPointer", lang), low: true }];
}

