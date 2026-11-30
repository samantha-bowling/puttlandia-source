import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { hashString } from "@/game/rng";
import { t, tf } from "@/lib/i18n";
import { setAimGuide } from "@/lib/hole-aids";
import { useSave } from "@/lib/player-store";
import { dayKey } from "@/lib/clock";
import { carriedOf, changeView, hasShown, isDispensation, markShown } from "@/rpg/permits/index";
import { chargesLeft, allowance, worksOn } from "@/rpg/permits/dispensations";
import { rangeOf, spiritLevelGuide, surveyOf, watchOf } from "@/rpg/permits/survey";
import { progressOf } from "@/rpg/progress";
import { updateState, useMinistryState } from "@/rpg/store";
import { TYPE } from "@/rpg/ui/Deliveries";
import { focusMain } from "@/rpg/ui/focus";
import { PermitIcon, Stubs, openPermits } from "@/rpg/ui/Permits";
import { ChampionCard, teeCardOf } from "@/rpg/ui/ChampionTee";
import { COLOR, VAR } from "@/design/tokens";

// The survey permits on a hole (docs/rpg-design.md 7.2, milestone 3 step 3.3; the canvas, row 12): the slot "hole.tee".
// Before the first putt, the carried permits sit in a laminated strip under the stroke count, with Change, and the
// Ordnance Survey's key; after it, only their labels stay (the Pocket Watch's countdown, the Rangefinder's distance).
// The Spirit Level draws its line on the turf while aiming, through main's aim guide (src/lib/hole-aids.js). Every
// reading is taken from a copy of the world: nothing here touches the ball.

const PAPER = {
  "spirit-level": COLOR.tint.mint,
  "pocket-watch": COLOR.tint.butter,
  "ordnance-survey": COLOR.tint.lilac,
  rangefinder: COLOR.tint.sky,
  "mulligan-voucher": "#FFF3C9",
  "water-wings": "#D7E8FF",
  "gimme-ribbon": COLOR.tint.lilac,
  "preferred-lie": "#C9F0DF",
};

export function HoleTee({ engineRef, strokes = 0, moving = false, entering = false, hole, mode, practice = false, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const progress = progressOf(state);
  // Dispensations (step 3.4) show only where they work: never the entry hole, the tester pack, a draft or practice.
  const dispOn = worksOn({ mode, practice });
  const carried = useMemo(() => carriedOf(state, save, progressOf(state)).filter((id) => dispOn || !isDispensation(id)), [state, save, dispOn]);
  const today = dayKey();
  const changeTo = useMemo(() => changeView(state, save, { progress: progressOf(state), today }), [state, save, today]);
  const has = (id) => carried.includes(id);
  const spirit = has("spirit-level");
  const watch = has("pocket-watch");
  const range = has("rangefinder");
  const survey = has("ordnance-survey");
  const [reading, setReading] = useState({ watch: null, range: null });
  const [surveying, setSurveying] = useState(false);
  const fresh = strokes === 0 && !moving;

  // The Spirit Level's line, while it is carried.
  useEffect(() => (spirit ? setAimGuide("ministry-spirit-level", spiritLevelGuide) : undefined), [spirit]);

  // The labels, read from a copy of the world a few times a second.
  useEffect(() => {
    if (!watch && !range) return undefined;
    const read = () => {
      const world = engineRef?.current?.worldCopy?.();
      if (!world) return;
      setReading({ watch: watch ? watchOf(world) : null, range: range ? rangeOf(world) : null });
    };
    read();
    const id = setInterval(read, 250);
    return () => clearInterval(id);
  }, [engineRef, watch, range]);

  // The Ordnance Survey opens by itself once, on the first hole after it is issued; after that it is a key.
  useEffect(() => {
    if (!survey || !fresh || hasShown(state, "ordnance-survey")) return;
    setSurveying(true);
    updateState((current) => markShown(current, "ordnance-survey"));
  }, [survey, fresh, state]);

  if (!carried.length || mode === "entry") return null;
  const champion = teeCardOf(state, { hole, mode, practice, strokes, moving, entering }, lang);
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+76px)] z-hud flex flex-col items-center gap-2 px-4" data-testid="hole-tee">
        {fresh && (
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full py-1.5 pl-3 pr-1.5" style={{ background: "linear-gradient(180deg, #24508F, #1B3F75)", boxShadow: "0 4px 0 #0F2A55" }}>
            <span className="mr-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: COLOR.tint.sky }}>
              {t("permTeeCarried", lang)}
            </span>
            {carried.map((id) => {
              const name = t(`permName_${id.replace(/-/g, "_")}`, lang);
              if (!isDispensation(id)) {
                return (
                  <span key={id} role="img" aria-label={name} className="flex h-9 w-9 items-center justify-center rounded-lg text-ink" style={{ background: PAPER[id] }}>
                    <PermitIcon id={id} size={24} />
                  </span>
                );
              }
              // A dispensation: its stubs for the day, greyed when they are used ("Back at dawn").
              const left = chargesLeft(save, id, { progress, today });
              const of = allowance(progress);
              const status = left ? tf("dispLeftOf", lang, { n: left, of }) : t("dispDawn", lang);
              return (
                <span key={id} role="img" aria-label={`${name}, ${status}`} className={`relative flex h-9 w-9 items-center justify-center rounded-lg text-ink ${left ? "" : "opacity-55 grayscale"}`} style={{ background: PAPER[id] }} data-testid={`tee-disp-${id}`}>
                  <PermitIcon id={id} size={24} />
                  <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 flex -translate-x-1/2 rounded-full bg-white px-[3px] py-[2px]">
                    <Stubs left={left} of={of} size="sm" label="" />
                  </span>
                </span>
              );
            })}
            {survey && (
              <button type="button" onClick={() => setSurveying(true)} className="h-9 rounded-full bg-tint-lilac px-3 text-note font-extrabold text-ink">
                {t("permTeeSurvey", lang)}
              </button>
            )}
            {changeTo && (
              <button type="button" onClick={() => openPermits(changeTo)} className="h-9 rounded-full bg-white px-3 text-note font-extrabold text-ink">
                {t("permTeeChange", lang)}
              </button>
            )}
          </div>
        )}
        {(reading.watch || reading.range !== null) && (
          <div className="flex flex-wrap justify-center gap-2" role="status">
            {reading.watch && (
              <span
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-note font-extrabold text-white"
                style={{ background: "rgba(31,27,77,0.85)" }}
                aria-label={tf(reading.watch.open ? "permWatchSayOpen" : "permWatchSay", lang, { what: t(reading.watch.kind === "gate" ? "permWatchGate" : "permWatchWindmill", lang), n: reading.watch.seconds })}
              >
                <PermitIcon id="pocket-watch" size={18} />
                <span aria-hidden="true">
                  {t(reading.watch.kind === "gate" ? "permWatchGate" : "permWatchWindmill", lang)}: {reading.watch.open ? t("permWatchOpen", lang) : tf("permWatchIn", lang, { n: reading.watch.seconds })}
                </span>
              </span>
            )}
            {reading.range !== null && reading.range !== undefined && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-note font-extrabold text-white" style={{ background: "rgba(31,27,77,0.85)" }}>
                <PermitIcon id="rangefinder" size={18} />
                {tf("permRange", lang, { n: reading.range.toFixed(1) })}
              </span>
            )}
          </div>
        )}
        {/* Milestone 7: the champion's card on their championship's tee, in this column's stack (src/rpg/ui/ChampionTee.jsx). */}
        {champion && <ChampionCard card={champion} lang={lang} />}
        {spirit && fresh && <span className="sr-only">{t("permGuideSay", lang)}</span>}
      </div>
      {surveying && <SurveySheet hole={hole} ball={engineRef?.current?.worldCopy?.()?.ball} onClose={() => setSurveying(false)} lang={lang} />}
    </>
  );
}

// The Ordnance Survey: the hole as a survey sheet, before the first putt.
// The sheet is drawn at the size of the room it has (measured), cut to the hole's own shape and centred in that room,
// with its labels inside it (R5 of the mobile review, 2026-11-20).
function SurveySheet({ hole, ball, onClose, lang }) {
  // Measured through a callback ref: the dialog's portal draws the room a moment after this component mounts.
  const [room, setRoom] = useState(null);
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    if (!room) return undefined;
    const measure = () => {
      const { width, height } = room.getBoundingClientRect();
      if (width > 0 && height > 0) setSize((was) => (was && was.w === Math.floor(width) && was.h === Math.floor(height) ? was : { w: Math.floor(width), h: Math.floor(height) }));
    };
    measure();
    if (typeof ResizeObserver !== "function") return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(room);
    return () => watch.disconnect();
  }, [room]);
  const sheet = useMemo(() => (size ? surveyOf(hole, ball || hole?.tee, { width: size.w, height: size.h, fit: true }) : null), [hole, ball, size]);
  if (!hole) return null;
  const sheetNo = String((hashString(String(hole?.seed ?? hole?.name ?? "")) % 900) + 100);
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusMain}
          data-testid="survey-sheet"
          className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-dialog mx-auto flex max-w-[420px] flex-col gap-3 outline-none"
        >
          <div className="flex -rotate-1 items-center gap-2.5 rounded-paper px-3 py-2 text-ink shadow-paper" style={{ background: VAR.letter }}>
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <circle cx="17" cy="17" r="13" />
              <path d="M17 6l3 11-3 11-3-11z" fill={COLOR.popDeep} stroke="none" />
              <path d="M17 4v3M17 27v3M4 17h3M27 17h3" />
            </svg>
            <span className="flex flex-col">
              <Dialog.Title className="font-news text-read font-extrabold uppercase tracking-[0.06em]">{t("permSurveyTitle", lang)}</Dialog.Title>
              <span className="text-fine font-bold text-dim" style={TYPE}>
                {tf("permSurveySheet", lang, { n: sheetNo, par: hole?.par ?? "" })}
              </span>
            </span>
          </div>
          <div ref={setRoom} className="flex min-h-0 flex-1 items-center justify-center" data-testid="survey-room">
            {sheet && (
              <div className="relative overflow-hidden rounded-[6px]" style={{ width: sheet.width, height: sheet.height, background: "#F2EAD3", boxShadow: "inset 0 0 0 2px rgba(107,74,43,0.35)" }} data-testid="survey-paper">
                <svg role="img" aria-label={t("permSurveyMap", lang)} viewBox={`0 0 ${sheet.width} ${sheet.height}`} width={sheet.width} height={sheet.height} className="block">
                  <defs>
                    <pattern id="survey-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <path d="M0 0v6" stroke={COLOR.popDeep} strokeWidth="1.2" />
                    </pattern>
                  </defs>
                  {sheet.pads.map((p, i) => (
                    <rect key={`pad-${i}`} x={p.x} y={p.y} width={p.w} height={p.h} fill="#E6DCBC" stroke="#6B4A2B" strokeWidth="1.4" strokeDasharray="6 4" />
                  ))}
                  {sheet.water.map((w, i) => (
                    <rect key={`water-${i}`} x={w.x} y={w.y} width={w.w} height={w.h} fill="#A8C3E0" stroke={COLOR.pen} strokeWidth="1" />
                  ))}
                  {sheet.blocks.map((b, i) => (
                    <rect key={`block-${i}`} x={b.x} y={b.y} width={b.w} height={b.h} fill="url(#survey-hatch)" stroke={COLOR.popDeep} strokeWidth="1.6" />
                  ))}
                  {sheet.walls.map((w, i) => (
                    <line key={`wall-${i}`} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={COLOR.popDeep} strokeWidth="4" strokeLinecap="round" strokeDasharray={w.timed ? "6 5" : undefined} />
                  ))}
                  {sheet.obstacles.map((o, i) => (
                    <circle key={`obs-${i}`} cx={o.x} cy={o.y} r="11" fill="none" stroke={COLOR.pen} strokeWidth="2.2" strokeDasharray="4 3" />
                  ))}
                  {sheet.cup && (
                    <>
                      <circle cx={sheet.cup.x} cy={sheet.cup.y} r="8" stroke={COLOR.turfDark} strokeWidth="3" style={{ fill: VAR.ink }} />
                      <SurveyLabel at={sheet.labels.cup}>{t("permSurveyCup", lang)}</SurveyLabel>
                    </>
                  )}
                  {sheet.ball && (
                    <>
                      <circle cx={sheet.ball.x} cy={sheet.ball.y} r="7" fill="#FFFFFF" stroke={COLOR.turfDark} strokeWidth="3" />
                      <SurveyLabel at={sheet.labels.ball}>{t("permSurveyYou", lang)}</SurveyLabel>
                    </>
                  )}
                </svg>
              </div>
            )}
          </div>
          <p className="rounded-tile bg-paper px-3.5 py-2.5 text-note font-bold leading-snug text-ink shadow-lip">{t("permSurveyLine", lang)}</p>
          <Dialog.Close asChild>
            <button type="button" data-autofocus className="btn btn-primary">
              {t("permSurveyDone", lang)}
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A hand-written label on the sheet, on the side of its mark that has room, with a ring of paper round its letters so
// it reads over a wall or a pond.
function SurveyLabel({ at, children }) {
  if (!at) return null;
  return (
    <text x={at.x} y={at.y} textAnchor={at.anchor} fontFamily="Caveat, cursive" fontSize="22" fontWeight="700" fill={COLOR.turfDark} stroke="#F2EAD3" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
      {children}
    </text>
  );
}
