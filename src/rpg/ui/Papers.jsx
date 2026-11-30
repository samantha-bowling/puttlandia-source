import { useEffect, useMemo, useState } from "react";
import { LockedCard } from "@/components/game/world/cards";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { withRibbonCut } from "@/lib/ministry-record";
import { paperSets } from "@/lib/papers";
import { useSave } from "@/lib/player-store";
import { fillSlot } from "@/lib/slots";
import { soundFX } from "@/lib/sound";
import { worldState } from "@/lib/world";
import { isPlaying } from "@/rpg/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { TYPE } from "@/rpg/ui/Deliveries";
import { useLayerWorld } from "@/rpg/ui/world-read";
import { COLOR, VAR } from "@/design/tokens";

// Survey papers on the map (docs/design/m3a-ground.md 4.4, milestone 3 step 3.6; the canvas, ProvGateNone): the slot
// "world.gate". A locked toll gate's card shows both keys: the stars, as ever, and the survey papers a finished
// chapter of the Census issues. For a player not in the layer it is today's card, word for word.

const STAR = "M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z";

export function GateCard({ gate, stars = 0, onBack, lang }) {
  const state = useMinistryState();
  if (!gate) return null;
  if (!isPlaying(state)) {
    return <LockedCard eyebrow={t("worldLocked", lang)} title={gate.name} line={tf("worldLockedSub", lang, { total: gate.unlockStars, n: gate.starsNeeded })} />;
  }
  const have = Math.max(0, Math.floor(Number(stars) || 0));
  return (
    <div className="flex flex-col gap-3 pb-2" data-testid="papers-gate">
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("worldLocked", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{gate.name}</h2>
      </div>
      <p className="text-read font-bold leading-snug">{tf("papersGateLine", lang, { total: gate.unlockStars, have })}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col items-start gap-1 rounded-2xl bg-white p-3 shadow-lip">
          <svg width="28" height="28" viewBox="0 0 24 24" fill={COLOR.gold} strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true" style={{ stroke: VAR.ink }}>
            <path d={STAR} />
          </svg>
          <span className="font-display text-label font-bold">{tf("papersStarsOf", lang, { have, total: gate.unlockStars })}</span>
          <span className="text-note font-bold leading-snug text-dim">{t("papersStarsAny", lang)}</span>
        </div>
        <div className="flex flex-col items-start gap-1 rounded-2xl bg-white p-3 shadow-lip">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 3h11l3 3v15H5z" strokeWidth="1.8" style={{ fill: VAR.news, stroke: VAR.ink }} />
            <path d="M4 13h16" stroke={COLOR.popDeep} strokeWidth="3" />
          </svg>
          <span className="font-display text-label font-bold">{t("papersSurveyTitle", lang)}</span>
          <span className="text-note font-bold leading-snug text-dim">{t("papersGateNone", lang)}</span>
        </div>
      </div>
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-12 self-center px-4 font-display text-label font-bold text-ink">
          {t("papersBack", lang)}
        </button>
      )}
    </div>
  );
}

// --- Which set went where ---------------------------------------------------------------------------------------

// The province whose chapter issues each set (quests/data.js, finish.mark).
export const CHAPTER_PROVINCE = Object.freeze({
  "volume-one:atoll": "pink-beak-atoll",
  "volume-one:fondant": "fondant-hills",
  "volume-one:canton": "windmill-canton",
  "volume-one:dairy": "lunar-dairy",
});

const nameOf = (province) => province?.shortName || province?.name || "";

// The sets held, in the order they were filed, each with the chapter it came from and where it went: `how` is
// "opened" (the gate it opened) or null (good for the next unsurveyed province). `world` is worldState's output.
export function setsOnRecord(sets, world) {
  const all = world?.all || [];
  return sets.map((set, i) => {
    const n = i + 1;
    const chapter = all.find((p) => p.id === CHAPTER_PROVINCE[set.mark]);
    const spent = all.find((p) => p.paperSet === n && p.openedBy === "papers") || null;
    return {
      n,
      mark: set.mark,
      chapter: nameOf(chapter),
      province: spent ? { id: spent.id, name: nameOf(spent), firstHole: spent.pois?.[0]?.id || null } : null,
      how: spent ? "opened" : null,
    };
  });
}

export function usePaperSets() {
  const save = useSave();
  const world = useLayerWorld();
  return useMemo(() => setsOnRecord(paperSets(save), world), [save, world]);
}

const shortDay = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

// The line for a set: where it went, dated by the ribbon when the record has it.
function whereLine(set, ribbons, lang) {
  if (set.how === "opened") {
    const day = ribbons?.[set.province.id];
    return day ? tf("papersOpened", lang, { province: set.province.name, day: shortDay(day) }) : tf("papersOpenedBare", lang, { province: set.province.name });
  }
  return t("papersWaiting", lang);
}

const RIBBON = COLOR.popDeep;
const PEN = COLOR.pen;
const GREEN = "#2F6B3A";

// --- The passport's endorsement page (the canvas, ProvPapers) -----------------------------------------------------

// Each set a slip of paper with the ribbon down its edge: which chapter issued it, and where it went or that it is
// waiting, in the Clerk's hand or the office's green type. The Clerk signs the foot.
export function PapersPage({ lang }) {
  const state = useMinistryState();
  const sets = usePaperSets();
  return (
    <section aria-label={t("papersSurveyTitle", lang)} data-testid="papers-page" className="relative flex flex-col gap-3 rounded-md p-4" style={{ background: "linear-gradient(170deg, #FBF6E8, #F2EAD3)", boxShadow: "inset 0 0 0 1px rgba(27,47,94,0.15)" }}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="m-0 font-news text-note font-extrabold uppercase tracking-[0.16em] text-pen">{t("papersSurveyTitle", lang)}</h3>
        <span className="text-[10px] uppercase tracking-[0.12em] text-dim" style={TYPE}>
          {t("papersPageLabel", lang)}
        </span>
      </div>
      {sets.length ? (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {sets.map((set, i) => (
            <li
              key={set.mark}
              data-testid="papers-set"
              className="relative flex flex-col gap-1 overflow-hidden rounded-sm bg-letter py-2.5 pl-5 pr-3"
              style={{ transform: `rotate(${i % 2 ? 0.6 : -0.5}deg)`, boxShadow: "0 2px 0 rgba(31,27,77,0.12), inset 0 0 0 1px #E2D6B8" }}
            >
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ background: RIBBON }} />
              <span className="text-fine font-bold uppercase tracking-[0.06em] text-ink" style={TYPE}>
                {tf("papersSetOf", lang, { n: set.n, province: set.chapter })}
              </span>
              {set.how ? (
                <span className="font-hand text-head font-bold leading-tight" style={{ color: PEN }}>
                  {whereLine(set, state?.ribbons, lang)}
                </span>
              ) : (
                <span className="text-[14px] font-bold leading-snug" style={{ ...TYPE, color: GREEN }}>
                  {whereLine(set, state?.ribbons, lang)}
                </span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="m-0 text-[14px] font-bold leading-snug text-ink" style={TYPE}>
          {t("papersNoSets", lang)}
        </p>
      )}
      <div className="flex items-end justify-between gap-3 border-t border-dashed pt-2" style={{ borderColor: "#8DA5C4" }}>
        <p className="m-0 font-news text-read font-bold italic leading-snug">{t("papersFoot", lang)}</p>
        <span className="shrink-0 -rotate-3 font-hand text-key font-bold leading-none" style={{ color: PEN }}>
          {t("papersClerk", lang)}
        </span>
      </div>
    </section>
  );
}

// --- The chapter's closing page: one line on what its papers did ------------------------------------------------

export function ChapterPapersLine({ mark, lang }) {
  const sets = usePaperSets();
  const set = sets.find((one) => one.mark === mark);
  if (!set) return null;
  const line = set.how ? tf("papersIssued", lang, { province: set.province.name }) : `${t("papersIssuedBare", lang)} ${t("papersWaiting", lang)}`;
  return (
    <p data-testid="papers-issued" className="relative m-0 flex items-center gap-3 overflow-hidden rounded-sm bg-letter py-2.5 pl-5 pr-3 text-read font-bold leading-snug text-ink" style={{ ...TYPE, boxShadow: "inset 0 0 0 1px #E2D6B8" }}>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ background: RIBBON }} />
      {line}
    </p>
  );
}

// --- The ribbon at a gate papers opened (the canvas, ProvGateRibbon) ----------------------------------------------

// The first gate papers opened whose ribbon has not been cut, or null.
export function ribbonDue(world, ribbons, cut = null) {
  return (world?.all || []).find((p) => p.openedBy === "papers" && p.state === "open" && !ribbons?.[p.id] && !cut?.has(p.id)) || null;
}

// Ribbons cut this visit: once cut it never comes back, even for a province whose id the record cannot keep.
const cutThisVisit = new Set();

let ribbonLive = null;
const ribbonListeners = new Set();
const setRibbon = (next) => {
  ribbonLive = next;
  for (const listener of ribbonListeners) listener();
};
function useRibbon() {
  const [, bump] = useState(0);
  useEffect(() => {
    const listener = () => bump((n) => n + 1);
    ribbonListeners.add(listener);
    return () => ribbonListeners.delete(listener);
  }, []);
  return ribbonLive;
}

// On the map (slot "world.overlay"): when a gate papers opened has its ribbon still uncut, the cut goes in the record
// (once, the day it is first seen) and the map's moment card is the ribbon until the player drives in or says later.
export function RibbonWatch({ world }) {
  const state = useMinistryState();
  const live = useRibbon();
  const due = isPlaying(state) ? ribbonDue(world, state?.ribbons, cutThisVisit) : null;
  useEffect(() => {
    if (live || !due) return;
    const day = dayKey();
    cutThisVisit.add(due.id);
    updateState((record) => withRibbonCut(record, due.id, day));
    buzz(BUZZ.snip);
    setRibbon({ id: due.id, name: nameOf(due), firstHole: due.pois?.[0]?.id || null, day });
    soundFX.playPaper("scissors");
  }, [live, due]);
  useEffect(() => {
    if (!live) return undefined;
    return fillSlot("world.moment", { id: "ministry-ribbon", Component: RibbonCard });
  }, [Boolean(live)]);
  // Leaving the map puts the ribbon away: it is cut, and the passport keeps the day.
  useEffect(() => () => setRibbon(null), []);
  return null;
}

function RibbonCard({ errands, lang }) {
  const live = useRibbon();
  if (!live) return null;
  const close = () => setRibbon(null);
  const driveIn = () => {
    if (live.firstHole) errands?.drive?.({ kind: "poi", id: live.firstHole });
    close();
  };
  return (
    <section data-testid="papers-ribbon" className="flex flex-col gap-3 pb-1">
      <RibbonPicture name={live.name} />
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("papersSurveyTitle", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{tf("papersRibbonTitle", lang, { province: live.name })}</h2>
        <p className="sr-only">{tf("papersRibbonCut", lang, { province: live.name })}</p>
      </div>
      <div className="relative -rotate-[0.8deg] overflow-hidden rounded-sm bg-letter py-2.5 pl-5 pr-3" style={{ boxShadow: "0 3px 0 rgba(31,27,77,0.12), inset 0 0 0 1px #E2D6B8" }}>
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ background: RIBBON }} />
        <span className="block text-[11px] font-bold uppercase tracking-[0.1em] text-dim" style={TYPE}>
          {t("papersOffice", lang)}
        </span>
        <span className="block text-read font-bold leading-snug text-ink" style={TYPE}>
          {tf("papersRibbon", lang, { date: shortDay(live.day) })}
        </span>
        <span className="mt-1 block font-hand text-[23px] font-bold leading-tight" style={{ color: PEN }}>
          {t("papersCartographer", lang)}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2.5">
        <button type="button" data-autofocus onClick={driveIn} className="btn btn-primary" data-testid="papers-drive-in">
          {t("papersDriveIn", lang)}
        </button>
        <button type="button" onClick={close} className="min-h-12 px-4 font-display text-label font-bold text-ink">
          {t("papersLater", lang)}
        </button>
      </div>
    </section>
  );
}

// The road, the signpost with the province's name, the ribbon snipped through with its ends fallen, and the scissors.
function RibbonPicture({ name }) {
  const sign = name.length > 16 ? `${name.slice(0, 15)}…` : name;
  return (
    <svg aria-hidden="true" viewBox="0 0 330 120" className="block h-auto w-full rounded-xl" style={{ background: "#DCEFD6" }}>
      <path d="M130 120 L150 40 H180 L200 120 Z" fill="#E9DFC4" />
      <path d="M165 50 v8 M165 72 v10 M165 96 v14" strokeWidth="3" strokeLinecap="round" style={{ stroke: VAR.letter }} />
      <path d="M100 74 V46 M230 74 V46" strokeWidth="4" strokeLinecap="round" style={{ stroke: VAR.ink }} />
      <path d="M102 54 C125 60 140 58 158 64 L150 92" fill="none" stroke={RIBBON} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M228 54 C205 60 190 58 172 64 L184 90" fill="none" stroke={RIBBON} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(222 22)">
        <path d="M14 0 V58" stroke="#7A5530" strokeWidth="4" />
        <path d="M0 6 H88 L98 16 L88 26 H0 Z" strokeWidth="2" strokeLinejoin="round" style={{ fill: VAR.letter, stroke: VAR.ink }} />
        <text x="45" y="20" textAnchor="middle" fontSize="9" fontWeight="800" fontFamily="Newsreader, Georgia, serif" style={{ fill: VAR.ink }}>
          {sign}
        </text>
      </g>
      <g transform="translate(48 70) rotate(-24)">
        <circle cx="0" cy="0" r="7" fill="none" strokeWidth="3" style={{ stroke: VAR.ink }} />
        <circle cx="0" cy="18" r="7" fill="none" strokeWidth="3" style={{ stroke: VAR.ink }} />
        <path d="M6 3 L44 16 M6 15 L44 2" stroke="#8D939C" strokeWidth="4" strokeLinecap="round" />
        <circle cx="25" cy="9" r="2.4" style={{ fill: VAR.ink }} />
      </g>
    </svg>
  );
}
