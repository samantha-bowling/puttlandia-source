import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { trackOf } from "@/rpg/tracks";
import { papersOf } from "@/lib/papers";
import { RaceCards, settleRaces } from "@/rpg/ui/Rivals";
import { useNavigate } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, ChevronRight, ChevronUp, Navigation } from "lucide-react";
import { dayKey, daysBetween } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { t, tf } from "@/lib/i18n";
import { updateSave } from "@/lib/player-store";
import { withDayClaim, withGained } from "@/lib/save";
import { getChosenCar } from "@/lib/garage";
import { PART, grassJostle, levelsOf, parcelsFor } from "@/rpg/car/stats";
import { fillSlot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { useSpokenLine } from "@/lib/voices";
import { Said } from "@/design/scene";
import { provinceShortName, worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { getSave } from "@/lib/player-store";
import { focusMain } from "@/rpg/ui/focus";
import { DeskPanel, DeskStage, useWideScreen } from "@/design/desk";
import { speakerName } from "@/rpg/ui/Scene";
import { useMinistryState as useMinistry, getState, updateState } from "@/rpg/store";
import { DELIVERY_PAY } from "@/economy/sources";
import {
  JOSTLE,
  arrivesAt,
  bestToday,
  dealRound,
  deliver,
  drove,
  finish,
  goodTimeFor,
  jostleNext,
  legsFor,
  levelOf,
  needsFloor,
  prologueRound,
  prologueWaits,
  roundOf,
  roundsOpen,
  settleOld,
  signFor,
} from "@/rpg/pastimes/deliveries";
import { isPlaying } from "@/rpg/runtime";
import { souvenirFor } from "@/rpg/gifts";
import { withSouvenir } from "@/lib/ministry-record";
import { outOf as storyDrive } from "@/rpg/pastimes/story-drives";
import { COLOR } from "@/design/tokens";
import { useLeadKey } from "@/rpg/ui/lead-key";
import { devConsole } from "@/rpg/dev-volumes";

// Deliveries' screens (docs/rpg-design.md 9; the mockups of 2026-11-12, "a courier's kit", row 10 of the second round):
// the round signed for at the Post Office on a clipboard's carbon-copy manifest, typed in Courier Prime; luggage tags
// over the stops on the map; the fragile thing's spirit level; a stop signed for and rubber-stamped; and the pay in a
// wage packet with the class as a postage stamp. The rules are src/rpg/pastimes/deliveries.js.

const COURIER = "keeper:post";
export const TYPE = { fontFamily: "'Courier Prime', 'Courier New', ui-monospace, monospace" };
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };
const RED = "#C8322B";
const PEN = COLOR.pen;

// Courier Prime is the manifest's alone: fetched the first time a manifest is drawn, never for a player who does not
// play the layer.
let fontAsked = false;
// Whether this frame's move was the game's, not the player's: any drive the map does for them, or a jump no car could
// drive in a frame (the coach setting them down). The car's top speed is TOP_SPEED in src/game/overworld/car.js, not
// imported (it would bring the map's engine into the layer's own file); tests/deliveries.test.js keeps the two equal.
export const CAR_TOP_SPEED = 40;
export function notDrivenByHand(at, was, dt) {
  if (at?.auto) return true;
  if (!was || !at) return false;
  return Math.hypot(at.x - was.x, at.z - was.z) > Math.max(12, CAR_TOP_SPEED * Math.max(dt, 0) * 2);
}

export function useTypewriter() {
  useEffect(() => {
    if (fontAsked || typeof document === "undefined") return;
    fontAsked = true;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap";
    document.head.appendChild(link);
  }, []);
}

// --- Words for a stop ---

export function whereOf(target, lang) {
  if (target?.kind === "town") return t("delivTown", lang);
  if (target?.kind === "yard") return t("delivGate", lang);
  const [province, index] = String(target?.id || "").split(":");
  return tf("delivHole", lang, { province: provinceShortName(province) || province, n: Number(index) + 1 });
}
const whoOf = (stop, lang) => t(`delivWho_${stop.who}`, lang);
const whatOf = (stop, lang) => t(`delivWhat_${stop.who}`, lang);
const roundNo = (round) => `${String(round.day).slice(5).replace("-", "")}-${round.no}`;

// The places the car can reach for a round: every open hole's stop, and Puttington.
export function placesFrom(world) {
  const out = [{ kind: "town" }];
  for (const province of world?.provinces || []) {
    if (province.state !== "open" || !Array.isArray(province.pois)) continue;
    for (const poi of province.pois) if (!poi.boss && poi.state === "open") out.push({ kind: "poi", id: poi.id });
  }
  return out;
}

// --- A little shared state between the map's overlay, its card and its moment ---

const live = { moment: null, slip: null, next: null, listeners: new Set() };
function setLive(patch) {
  Object.assign(live, patch);
  for (const listener of [...live.listeners]) listener();
}
function useLive() {
  return useSyncExternalStore(
    (listener) => {
      live.listeners.add(listener);
      return () => live.listeners.delete(listener);
    },
    () => live.version,
    () => 0
  );
}
live.version = 0;
const bump = (patch) => setLive({ ...patch, version: live.version + 1 });
// For scripted checks on a development server only (as window.ministryMoments): show a pay slip or a moment.
if (import.meta.env?.DEV && devConsole()) window.ministryDeliveries = { bump };

// --- The clipboard ---

function Clip() {
  return (
    <svg width="112" height="44" viewBox="0 0 120 46" aria-hidden="true" className="absolute left-1/2 top-[-14px] -translate-x-1/2 drop-shadow-[0_3px_2px_rgba(31,27,77,0.35)]">
      <path d="M14 18h92a8 8 0 0 1 8 8v12H6V26a8 8 0 0 1 8-8z" fill="#C7CCD4" stroke="#6E7480" strokeWidth="2" />
      <path d="M40 18V10a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v8" fill="none" stroke="#6E7480" strokeWidth="5" />
      <path d="M40 18V10a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v8" fill="none" stroke="#E6E9EE" strokeWidth="2" />
      <rect x="12" y="24" width="96" height="4" rx="2" fill="#EEF0F3" />
    </svg>
  );
}

function Stamp({ children, rot = -9, colour = RED, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex flex-col items-center rounded-md px-2 py-0.5 text-[15px] font-bold uppercase tracking-[1.5px] opacity-90 mix-blend-multiply animate-pop-in", className)}
      style={{ ...TYPE, border: `3px double ${colour}`, color: colour, transform: `rotate(${rot}deg)` }}
    >
      {children}
    </span>
  );
}

function ManifestRow({ stop, round, next, onPick, lang }) {
  const done = round.done.includes(stop.n);
  const now = next === stop.n && !done;
  return (
    <li
      className="grid min-h-[46px] grid-cols-[22px_1fr_56px] items-center gap-x-2 border-b border-[#C9D5E8] roomy:grid-cols-[26px_1fr_64px]"
      style={now ? { background: "linear-gradient(transparent 8%, rgba(255,214,51,0.55) 8% 88%, transparent 88%)" } : undefined}
    >
      <span className="text-[15px] font-bold" style={TYPE}>
        {stop.n}
      </span>
      {onPick && !done ? (
        <button type="button" onClick={() => onPick(stop.n)} aria-label={tf("delivTagLabel", lang, { n: stop.n, who: whoOf(stop, lang), where: whereOf(stop.target, lang) })} className="flex min-w-0 flex-col text-left">
          <RowText stop={stop} done={done} lang={lang} />
        </button>
      ) : (
        <span className="flex min-w-0 flex-col">
          <RowText stop={stop} done={done} lang={lang} />
        </span>
      )}
      <span className="flex h-10 items-end justify-center self-end border-b-[1.5px] border-ink pb-0.5">
        {done && (
          <span className="inline-block -rotate-[4deg] max-w-full truncate whitespace-nowrap text-speech roomy:text-[22px] font-bold leading-none" style={{ ...HAND, color: PEN }} aria-label={tf("delivSignedBy", lang, { who: whoOf(stop, lang) })}>
            {whoOf(stop, lang).replace(/^(Mrs|Mr|Dr|The|Captain|Great-Aunt)\s+/, "")}
          </span>
        )}
      </span>
    </li>
  );
}

function RowText({ stop, done, lang }) {
  const strike = done ? { textDecoration: "line-through", textDecorationThickness: 2, textDecorationColor: "rgba(42,63,143,0.6)" } : undefined;
  return (
    <>
      <span className="text-[15px] font-bold leading-tight" style={{ ...TYPE, ...strike }}>
        {whoOf(stop, lang)}
        {stop.fragile && (
          <span className="ml-1.5 inline-flex items-center whitespace-nowrap px-1 text-[11px] font-bold tracking-[1px]" style={{ ...TYPE, border: `2px solid ${RED}`, color: RED }}>
            ↑ {t("delivFragile", lang).toUpperCase()}
          </span>
        )}
      </span>
      {/* Two lines before an address is cut short (mobile review R7). */}
      <span className="line-clamp-2 text-[12.5px] leading-snug text-[#3D3A63]" style={{ ...TYPE, ...strike }}>
        {whereOf(stop.target, lang)}
      </span>
    </>
  );
}

// The manifest: a clipboard with a carbon-copy sheet. `next` is highlighted; `onPick(n)` makes a stop the next.
export function Manifest({ round, next, onPick, footer = true, extra, compact = false, lang }) {
  useTypewriter();
  return (
    <div
      className="relative rounded-2xl px-3 pb-3.5 pt-[30px] shadow-[0_10px_24px_rgba(31,27,77,0.35),inset_0_0_0_1px_rgba(110,70,30,0.35)]"
      style={{ background: "linear-gradient(160deg, #D2A566, #C99A5B 55%, #B98A4E)" }}
    >
      <Clip />
      <div aria-hidden="true" className="absolute bottom-1.5 left-5 right-2 top-10 rotate-[1.6deg] rounded-sm bg-[#F6C9D0]" />
      <div aria-hidden="true" className="absolute bottom-2 left-4 right-3 top-9 rotate-[0.8deg] rounded-sm bg-[#F8EBA8]" />
      <article className={cn("relative rounded-sm bg-white text-ink shadow-[0_1px_2px_rgba(31,27,77,0.2)]", compact ? "px-3.5 pb-1.5 pt-2.5" : "px-4 pb-3 pt-3.5")}>
        <header className="flex flex-wrap items-end justify-between gap-x-2 border-b-[3px] border-double border-ink pb-1.5">
          <span className="flex flex-col">
            <span className="text-[11px] font-extrabold uppercase tracking-[1.6px]" style={NEWS}>
              {t("delivOffice", lang)}
            </span>
            <span className="text-[20px] font-extrabold uppercase leading-tight tracking-[0.6px]" style={NEWS}>
              {t("delivManifest", lang)}
            </span>
          </span>
          <span className="ml-auto flex flex-col items-end whitespace-nowrap text-[11.5px] leading-snug" style={TYPE}>
            <span className="font-bold">{tf("delivNo", lang, { no: roundNo(round) })}</span>
            <span>{t("delivCopy", lang)}</span>
          </span>
        </header>
        <div className="grid grid-cols-[22px_1fr_56px] gap-x-2 pb-0.5 pt-1.5 roomy:grid-cols-[26px_1fr_64px] text-[10.5px] font-extrabold uppercase tracking-[1.2px] text-[#3D3A63]" style={NEWS}>
          <span>{t("delivColNo", lang)}</span>
          <span>{t("delivColWho", lang)}</span>
          <span className="text-center">{t("delivColSigned", lang)}</span>
        </div>
        <ol className="m-0 list-none p-0">
          {round.stops.map((stop) => (
            <ManifestRow key={stop.n} stop={stop} round={round} next={next} onPick={onPick} lang={lang} />
          ))}
        </ol>
        {footer && (
          <p className="mt-2.5 flex justify-between text-[12px] text-[#3D3A63]" style={TYPE}>
            <span>{round.prologue ? "" : t("delivPays", lang)}</span>
            <span className="shrink-0 whitespace-nowrap pl-2">{t("delivForm", lang)}</span>
          </p>
        )}
        {extra}
      </article>
    </div>
  );
}

// --- At the Post Office (slot "post.letters") ---

// A round left from another day is settled when the Post Office next opens; the note says what it paid, or null. Run by the
// Ministry's fold (src/rpg/ui/PostFold.jsx), which is drawn whenever the Post Office opens, closed or not.
export function useSettleOldRound(lang) {
  const today = dayKey();
  const [note, setNote] = useState(null);
  useEffect(() => {
    // Settled inside the change, on the record as it is stored now, never on this tab's last copy: a tab that slept
    // would otherwise put that copy back over another tab's quests and Ledger (review of 2026-11-25, R5).
    let old = null;
    updateState((current) => {
      old = settleOld(current, today);
      return old ? old.state : current;
    });
    if (!old || !old.coins) return;
    // Its own day slot, sharing the day's base with a finished round's (src/economy/sources.js); not written at all
    // once the day is paid, and the note only when it was (review, 2026-11-13).
    const slotOf = (save, source) => save?.claim_days?.[`${source}:${old.day.slice(0, 7)}`]?.[Number(old.day.slice(8, 10)) - 1] || 0;
    const had = slotOf(getSave(), "delivery_part");
    updateSave((save) => (slotOf(save, "delivery") ? save : withDayClaim(save, "delivery_part", old.day, old.coins)));
    if (!had && slotOf(getSave(), "delivery_part")) setNote(tf("delivOldPaid", lang, { coins: old.coins, parcels: old.parcels }));
  }, [today, lang]);
  return note;
}

export function PostOfficeRound({ onClose, lang }) {
  const state = useMinistry();
  const today = dayKey();
  if (!isPlaying(state) || !roundsOpen(state)) return null;
  return (
    <section data-testid="deliveries-post" className="flex flex-col gap-3">
      <PostOfficeOffer state={state} today={today} onClose={onClose} lang={lang} />
    </section>
  );
}

// The round the counter offers today: the deal, and whether it is on offer (not out yet, not done for the day). Shared by
// the counter and the Ministry's fold at the Post Office (src/rpg/ui/PostFold.jsx), which puts the Courier's line on the
// counter slip while it is (mobile review R6).
function useDeal(state, today) {
  const out = roundOf(state, today);
  const best = bestToday(state, today);
  const prologue = prologueWaits(state) && !out;
  const seed = getSave()?.device || "";
  // The places a round can go: the map's own data, without the map (src/lib/world.js).
  const progress = useWorldProgress();
  const world = useMemo(() => {
    try {
      return worldState(progress, { papers: papersOf(getSave()) });
    } catch {
      return { provinces: [] };
    }
  }, [progress]);
  const deal = useMemo(() => {
    if (prologue) return prologueRound(today);
    if (!world) return null;
    // The Boot's parcels, and the kei van's one more (step 3.5).
    const parcels = parcelsFor(levelsOf(getSave()), getChosenCar());
    return dealRound({ seed, day: today, n: state.deliveries?.day === today ? state.deliveries.n : 0, places: placesFrom(world), parcels });
  }, [prologue, world, seed, today, state.deliveries]);
  const offered = isPlaying(state) && roundsOpen(state) && !out && Boolean(deal) && (prologue || best < 2);
  return { out, best, prologue, deal, offered, world };
}

// The Courier's line while a round is on offer, or null: what the counter slip says (said there, in the Post Office
// keeper's voice).
export function useCourierOffer(lang) {
  const state = useMinistry();
  const { best, prologue, offered } = useDeal(state, dayKey());
  if (!offered) return null;
  return t(prologue ? "delivPrologueLine" : best >= 0 ? "delivAgain" : "delivOutLine", lang);
}

function PostOfficeOffer({ state, today, onClose, lang }) {
  const navigate = useNavigate();
  const wide = useWideScreen();
  const [reading, setReading] = useState(false);
  const { out, best, prologue, deal, world } = useDeal(state, today);
  // The Courier's line is on the counter slip (useCourierOffer); on a computer the manifest's panel repeats it in print.
  const courierLine = t(prologue ? "delivPrologueLine" : best >= 0 ? "delivAgain" : "delivOutLine", lang);
  // On a computer the offer is one white line that opens the manifest's own panel, so only a round under way asks for the
  // gold there.
  const lead = useLeadKey("deliveries", 5, Boolean(out) || (Boolean(deal) && !wide && (prologue || best < 2)));

  const goToMap = () => {
    onClose?.();
    navigate({ to: "/world" });
  };
  if (out) {
    return (
      <>
        <Manifest round={out} lang={lang} />
        <button type="button" onClick={goToMap} className={cn("btn mb-1", lead ? "btn-primary" : "btn-secondary")}>
          {tf("delivCount", lang, { done: out.done.length, all: out.stops.length })}
        </button>
      </>
    );
  }
  if (!prologue && best >= 2) return <p className="rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">{t("delivDoneToday", lang)}</p>;
  // A chapter's story drive is in the car (one thing at a time, src/rpg/pastimes/story-drives.js): the counter says so.
  if (deal && storyDrive(state)) return <p data-testid="drive-car-full" className="rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">{t("drvCarFull", lang)}</p>;
  if (!deal) return world ? <p className="rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">{t("delivNone", lang)}</p> : null;
  const sign = () => {
    const next = updateState((current) => signFor(current, { today, round: deal, target: 0 }) || current);
    if (roundOf(next, today)) goToMap();
  };
  const driverLines = (
    <div className="mt-2 grid grid-cols-2 gap-2.5 text-[12px]" style={TYPE}>
      <span className="flex flex-col">
        <span className="text-[#3D3A63]">{t("delivDriver", lang)}</span>
        <span className="h-6 border-b-[1.5px] border-ink" />
      </span>
      <span className="flex flex-col">
        <span className="text-[#3D3A63]">{t("delivOut", lang)}</span>
        <span className="flex h-6 items-end border-b-[1.5px] border-ink text-[14px] font-bold">{today.slice(5).replace("-", " / ")}</span>
      </span>
    </div>
  );
  // On a computer (C17, the owner, 2026-11-16): one line in the Post Office's dialog, and the manifest opens as its own
  // card over it, as the franking counter does: the clipboard on the left, the Courier and the keys on the right.
  if (wide) {
    return (
      <>
        <button type="button" data-testid="deliveries-open" onClick={() => setReading(true)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-3 text-left shadow-lip">
          <span className="flex flex-col">
            <b className="text-read">{t("delivDeskLine", lang)}</b>
            <span className="text-note font-bold text-dim">{tf(deal.stops.length === 1 ? "delivDeskSubOne" : "delivDeskSub", lang, { n: deal.stops.length })}</span>
          </span>
          <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} className="shrink-0" />
        </button>
        {reading && (
          <DeskPanel
            onClose={() => setReading(false)}
            title={t("delivManifest", lang)}
            lang={lang}
            testid="deliveries-desk"
            scrimStyle={{ background: "rgba(31,27,77,0.9)" }}
            left={
              <div className="w-[480px] max-w-full">
                <Manifest round={{ ...deal, done: [] }} lang={lang} extra={driverLines} />
              </div>
            }
            panel={
              <>
                <div className="flex items-center gap-3 pr-14">
                  <span className="flex flex-col">
                    <b className="text-name font-display">{speakerName(COURIER, lang)}</b>
                    <span className="text-note font-bold text-dim">{t("delivOffice", lang)}</span>
                  </span>
                </div>
                {/* voice: said on the counter slip (useCourierOffer, src/rpg/ui/PostFold.jsx); here in print */}
                <p className="rounded-[16px_16px_16px_4px] bg-white px-4 py-3 text-speech font-bold leading-snug shadow-lip">{courierLine}</p>
                <div className="mt-2 flex flex-col gap-3">
                  <button type="button" data-autofocus onClick={sign} data-testid="deliveries-sign" className="btn btn-primary">
                    {t("delivSign", lang)}
                  </button>
                  <button type="button" onClick={() => setReading(false)} className="btn btn-secondary mb-1">
                    {t("delivNotToday", lang)}
                  </button>
                </div>
              </>
            }
          />
        )}
      </>
    );
  }
  // On a phone the Courier's line is on the counter slip above (mobile review R6), not a card of its own here.
  return (
    <>
      <Manifest
        round={{ ...deal, done: [] }}
        lang={lang}
        extra={driverLines}
      />
      <button type="button" data-autofocus={lead || undefined} onClick={sign} data-testid="deliveries-sign" className={cn("btn", lead ? "btn-primary" : "btn-secondary")}>
        {t("delivSign", lang)}
      </button>
      <button type="button" onClick={onClose} className="btn btn-secondary mb-1">
        {t("delivNotToday", lang)}
      </button>
    </>
  );
}

// --- On the map: the overlay (slot "world.overlay") runs the round; it fills the card and the moment slots ---

function nearestUndone(round, errands, from) {
  let best = null;
  for (const stop of round.stops) {
    if (round.done.includes(stop.n)) continue;
    const at = errands.whereIs(stop.target);
    // The fragile item is suggested last, as dealt; the player may still pick it sooner on the manifest.
    const d = (stop.fragile ? 1e6 : 0) + (at && from ? Math.hypot(at.x - from.x, at.z - from.z) : 1e5);
    if (!best || d < best.d) best = { n: stop.n, d };
  }
  return best?.n || null;
}

export function MapRound({ errands, near, looking, lang }) {
  const state = useMinistry();
  const today = dayKey();
  const round = roundOf(state, today);
  useLive();
  // The card and the moment slots, filled while there is a round (and a moment) on the map.
  useEffect(() => {
    if (!round) return undefined;
    return fillSlot("world.card", { id: "ministry-deliveries", Component: RoundCard });
  }, [Boolean(round)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!live.moment) return undefined;
    return fillSlot("world.moment", { id: "ministry-deliveries", Component: MomentCard });
  }, [Boolean(live.moment)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => bump({ moment: null, next: null }), []);

  // The good-time target, set the first time the round is on the map: from where the car is, nearest stop first.
  useEffect(() => {
    if (!round || round.target || !errands) return;
    const secs = goodTimeFor(legsFor(round, errands, errands.motion()).filter(Number.isFinite));
    updateState((current) => {
      const r = roundOf(current, today);
      return r && !r.target ? { ...current, deliveries: { ...current.deliveries, round: { ...r, target: Math.max(30, secs) } } } : current;
    });
  }, [round, errands, today]);

  // Each frame: the road time, the fragile thing's level, and arriving at a stop.
  const motionRef = useRef({ last: null, jostle: 0, secs: 0, worst: 0, saved: 0, level: 0 });
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!round || !errands) return undefined;
    let raf = 0;
    let prev = performance.now();
    const m = motionRef.current;
    // How much grass jostles the fragile thing, from the Tyres (step 3.5).
    m.grass = grassJostle(levelsOf(getSave()));
    // The Driving knack settles a jostle faster.
    m.knack = trackOf(getState().ledger, "driving").step;
    const tick = (now) => {
      const dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      const at = errands.motion();
      if (at) {
        const was = m.last;
        const turn = was ? Math.atan2(Math.sin(at.heading - was.heading), Math.cos(at.heading - was.heading)) / Math.max(dt, 1e-3) : 0;
        const braking = was ? Math.max(0, (was.speed - at.speed) / Math.max(dt, 1e-3)) : 0;
        m.jostle = jostleNext(m.jostle, { dt, lateral: at.speed * turn, braking, offRoad: at.offRoad, speed: at.speed, auto: at.auto && at.gentle, grass: m.grass, knack: m.knack });
        const lv = levelOf(m.jostle);
        if (lv !== m.level) {
          m.level = lv;
          setLevel(lv);
        }
        m.worst = Math.max(m.worst, lv);
        if (at.speed > 0.5 || at.auto) m.secs += dt;
        // Only driving yourself is in good time (the owner, 2026-11-12): any drive the game does marks the round, the
        // layer's gentle "Drive me there" or the map's own (its signs, fast travel's "Drive there"), and so does being
        // set down by the coach (review, 2026-11-13).
        if (notDrivenByHand(at, was, dt)) m.helped = true;
        // How the last leg went decides what "On to No. 03" does: drive on, or hand the wheel back.
        if (at.auto && !live.auto) live.auto = true;
        // The player has the wheel when the car speeds up on its own power (coasting in after a drive only slows it).
        else if (live.auto && !at.auto && was && !was.auto && at.speed > 1.5 && at.speed > was.speed + 0.05) live.auto = false;
        m.last = at;
        // Saved now and then, so a closed tab loses little.
        m.saved += dt;
        if (m.saved > 3) flush();
        // Arriving at a yard (the Welcome Gate) is by distance; holes and town by what the map says is near.
        const r = roundOf(getState(), today);
        if (r && !live.moment && at.speed < 3) {
          for (const stop of r.stops) {
            if (r.done.includes(stop.n)) continue;
            let here = false;
            if (stop.target.kind === "yard") {
              const spot = errands.whereIs(stop.target);
              here = spot && Math.hypot(spot.x - at.x, spot.z - at.z) < 9;
            } else here = arrivesAt(near, stop.target);
            if (here) {
              arrive(stop);
              break;
            }
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const flush = () => {
      const fresh = motionRef.current;
      if (!fresh.secs && !fresh.worst && !fresh.helped) return;
      const secs = fresh.secs;
      const worst = fresh.worst;
      const helped = fresh.helped;
      fresh.secs = 0;
      fresh.helped = false;
      fresh.saved = 0;
      updateState((current) => drove(current, { today, secs, level: worst, helped }));
    };
    const arrive = (stop) => {
      flush();
      updateState((current) => deliver(current, { today, n: stop.n }) || current);
      const fresh = roundOf(getState(), today);
      bump({ moment: { stop, round: fresh }, next: fresh ? nearestUndone(fresh, errands, errands.motion()) : null });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      flush();
    };
  }, [Boolean(round), errands, near, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // The next stop: chosen on the manifest, else the nearest left.
  useEffect(() => {
    if (round && errands && (!live.next || round.done.includes(live.next))) bump({ next: nearestUndone(round, errands, errands.motion()) });
  }, [round, errands]);

  const fragileAboard = round?.stops.some((s) => s.fragile && !round.done.includes(s.n));
  if (!round || !errands) return live.slip ? <PaySlip lang={lang} /> : null;
  return (
    <>
      {!looking && <StopTags round={round} errands={errands} next={live.next} lang={lang} />}
      {fragileAboard && !looking && <SpiritLevel level={level} jostle={motionRef.current.jostle} what={whatOf(round.stops.find((s) => s.fragile), lang)} lang={lang} />}
      {live.slip && <PaySlip lang={lang} />}
    </>
  );
}

// How far a second tag at one green is moved, in pixels: along, and up.
const TAG_SHIFT = { x: 34, y: 10 };
// Luggage tags over the stops still to go, placed each frame.
function StopTags({ round, errands, next, lang }) {
  const refs = useRef({});
  useEffect(() => {
    let raf = 0;
    const place = () => {
      // Two stops at one green (a front place and its back place) would hang their tags in one spot: each after the
      // first there is moved a little along and up.
      const atSpot = new Map();
      for (const stop of round.stops) {
        const el = refs.current[stop.n];
        if (!el) continue;
        const spot = errands.whereIs(stop.target);
        const at = spot && errands.screenOf(spot.x, spot.z);
        if (!at || !at.visible) {
          el.style.visibility = "hidden";
          continue;
        }
        const key = `${spot.x.toFixed(1)}|${spot.z.toFixed(1)}`;
        const shift = atSpot.get(key) || 0;
        if (!round.done.includes(stop.n)) atSpot.set(key, shift + 1);
        el.style.visibility = "visible";
        el.style.transform = `translate(${Math.round(at.x - el.offsetWidth / 2 + shift * TAG_SHIFT.x)}px, ${Math.round(at.y - el.offsetHeight - shift * TAG_SHIFT.y)}px)`;
      }
      raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [round, errands]);
  return (
    <div aria-label={t("delivMapLabel", lang)} role="group" className="pointer-events-none absolute inset-0 z-bubble overflow-hidden">
      {round.stops
        .filter((stop) => !round.done.includes(stop.n))
        .map((stop) => (
          <span key={stop.n} ref={(el) => (refs.current[stop.n] = el)} style={{ visibility: "hidden" }} className="absolute left-0 top-0 flex flex-col items-center" aria-label={tf("delivTagLabel", lang, { n: stop.n, who: whoOf(stop, lang), where: whereOf(stop.target, lang) })}>
            <span
              className={cn("relative flex items-center gap-1 py-1 pl-[22px] pr-2.5 text-[15px] font-bold", next === stop.n && "outline outline-[3px] outline-offset-2 outline-ink")}
              style={{ ...TYPE, background: next === stop.n ? "#FFD84A" : "#E8CB91", clipPath: "polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 70%, 0 30%)", color: stop.fragile ? RED : undefined }}
            >
              <span className="absolute left-2 top-1/2 h-[7px] w-[7px] -translate-y-1/2 rounded-full bg-white" />
              {stop.n}
              {stop.fragile && "↑"}
            </span>
            <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true">
              <path d="M9 0 C 4 8, 14 12, 9 22" stroke="#7A5530" strokeWidth="2" fill="none" />
            </svg>
          </span>
        ))}
    </div>
  );
}

// The fragile thing's spirit level: the bubble drifts with the jostling.
function SpiritLevel({ level, jostle, what, lang }) {
  const bubble = useRef(null);
  useEffect(() => {
    let raf = 0;
    let phase = 0;
    const move = () => {
      phase += 0.12;
      const el = bubble.current;
      if (el) {
        const j = Math.min(1, (jostle || 0) / JOSTLE.rattled);
        el.style.left = `${50 + Math.sin(phase) * j * 34}%`;
      }
      raf = requestAnimationFrame(move);
    };
    raf = requestAnimationFrame(move);
    return () => cancelAnimationFrame(raf);
  }, [jostle]);
  // A thin pill centred under the top bar, so a phone keeps the road in view: how it's riding, and the vial. The item
  // itself is named for screen readers only (on a phone its name would be cut short).
  return (
    <div
      role="meter"
      aria-label={`${tf("delivLevelOf", lang, { what, level: t(`delivLevel_${level}`, lang) })}. ${t(`delivLevelNote_${level}`, lang)}`}
      aria-valuemin={0}
      aria-valuemax={2}
      aria-valuenow={level}
      className="pointer-events-none absolute left-1/2 top-[max(7rem,calc(env(safe-area-inset-top)+6rem))] z-hud flex w-[150px] -translate-x-1/2 flex-col items-center gap-1 rounded-xl px-2.5 pb-2 pt-1 shadow-[0_3px_0_#A8761A,0_6px_14px_rgba(31,27,77,0.22)]"
      style={{ background: "linear-gradient(#F4C64A, #E2A92A)" }}
    >
      <span className={cn("text-[13px] font-extrabold leading-tight", level === 2 && "text-[#8A1F1A]")}>{t(`delivLevel_${level}`, lang)}</span>
      <span className="relative h-[16px] w-full overflow-hidden rounded-full shadow-[inset_0_2px_3px_rgba(31,27,77,0.35),inset_0_-1px_0_rgba(255,255,255,0.5)]" style={{ background: "linear-gradient(#E7F4B8, #C7E27A 60%, #B2D35F)" }}>
        <span className="absolute bottom-[2px] left-[41%] top-[2px] w-[2px] bg-ink/55" />
        <span className="absolute bottom-[2px] left-[59%] top-[2px] w-[2px] bg-ink/55" />
        <span ref={bubble} className="absolute top-1/2 h-[10px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_1px_2px_rgba(31,27,77,0.3)]" style={{ left: "50%", background: "radial-gradient(circle at 35% 35%, #FFFFFF, #F4FBE0 60%, #DDEDA8)" }} />
      </span>
    </div>
  );
}

// "Drive me there": gentle, and never in good time (the owner, 2026-11-12). The round is marked as the button is
// pressed, not only by how the car moves, since a stop past the roads is reached by the delegation's coach.
function driveFor(errands, target) {
  updateState((current) => drove(current, { today: dayKey(), helped: true }));
  live.auto = true;
  errands.drive(target, { gentle: true });
}

// The round's card on the map (slot "world.card"): the clipboard and the drive to the next stop. Once the car moves
// it folds to one luggage tag (the next stop and how many are done), so a phone keeps the road in view; a tap opens it.
function RoundCard({ errands, tucked = false, lang }) {
  const state = useMinistry();
  useLive();
  const today = dayKey();
  const round = roundOf(state, today);
  const [open, setOpen] = useState(() => !tucked && !round?.done.length && !round?.secs);
  // Folds when the car starts moving; stays open while parked so a stop can be picked.
  useEffect(() => {
    if (!open || !errands) return undefined;
    const id = setInterval(() => {
      if ((errands.motion()?.speed || 0) > 1.5) setOpen(false);
    }, 250);
    return () => clearInterval(id);
  }, [open, errands]);
  if (!round) return null;
  const next = round.stops.find((s) => s.n === live.next && !round.done.includes(s.n)) || round.stops.find((s) => !round.done.includes(s.n));
  const drive = () => {
    setOpen(false);
    if (next) driveFor(errands, next.target);
  };
  if (!open && next) {
    return (
      <section data-testid="deliveries-card" data-folded="true" className="flex items-stretch gap-2.5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={tf("delivOpen", lang, { n: next.n, who: whoOf(next, lang), where: whereOf(next.target, lang) })}
          className="relative flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-7 pr-3 text-left text-ink shadow-[0_3px_0_rgba(110,70,30,0.45)]"
          style={{ background: "#E8CB91", clipPath: "polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 70%, 0 30%)" }}
        >
          <span aria-hidden="true" className="absolute left-2.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-white shadow-[inset_0_0_0_2px_#B88A4E]" />
          <span className="rounded-sm bg-[#FFD84A] px-1.5 py-0.5 text-[17px] font-bold outline outline-2 outline-ink" style={{ ...TYPE, color: next.fragile ? RED : undefined }}>
            {next.n}
            {next.fragile && "↑"}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-bold leading-tight" style={TYPE}>
              {whoOf(next, lang)}
            </span>
            <span className="truncate text-[12px] leading-snug text-manila-ink" style={TYPE}>
              {whereOf(next.target, lang)}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end text-[11px] font-bold leading-tight text-manila-ink" style={TYPE}>
            {round.done.length}/{round.stops.length}
            <ChevronUp aria-hidden="true" size={18} strokeWidth={2.6} />
          </span>
        </button>
        <button type="button" onClick={drive} className="btn btn-primary w-auto shrink-0 px-4">
          <Navigation aria-hidden="true" size={18} strokeWidth={2.6} className="fill-current" />
          {t("delivDrive", lang)}
        </button>
      </section>
    );
  }
  return (
    <section data-testid="deliveries-card" className="flex flex-col gap-3">
      <div className="relative">
        <Manifest round={round} next={next?.n} onPick={(n) => bump({ next: n })} footer={false} compact lang={lang} />
        {(round.done.length > 0 || round.secs > 0) && (
          <button type="button" onClick={() => setOpen(false)} aria-label={t("delivFold", lang)} className="absolute right-2 top-1 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink shadow-lip">
            <ChevronDown aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
        )}
      </div>
      {next && (
        <button type="button" onClick={drive} className="btn btn-primary mb-1">
          <Navigation aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
          {next.fragile ? t("delivDriveGently", lang) : tf("delivDriveTo", lang, { n: next.n })}
        </button>
      )}
      <span className="-mt-1 text-center text-note font-bold text-dim">{t("delivSteer", lang)}</span>
    </section>
  );
}

// A stop delivered (slot "world.moment"): signed for and stamped, with a word from whoever it was for.
function MomentCard({ errands, lang }) {
  useLive();
  const moment = live.moment;
  const today = dayKey();
  if (!moment) return null;
  const { stop } = moment;
  const round = roundOf(getState(), today) || moment.round;
  const all = round && round.done.length >= round.stops.length;
  const worst = round?.worst ?? 0;
  const line = stop.fragile && worst ? t(`deliv${worst === 2 ? "Rattled" : "Bruised"}_${stop.who}`, lang) : t(`delivThanks_${stop.who}`, lang);
  const next = round?.stops.find((s) => s.n === live.next && !round.done.includes(s.n));
  const done = () => {
    // Finished against the round's own day, so a last parcel delivered just before the day turns still finishes
    // (yesterday's at most: an older one is settled at the Post Office). Nothing to finish closes the card all the same.
    const day = moment.round?.day && daysBetween(moment.round.day, today) <= 1 ? moment.round.day : today;
    // Finished inside the change, on the record as it is stored now (review of 2026-11-25, R5), with the day's
    // souvenir (step 3.7): from the round's last founding province, one a day, kept to give away.
    // A round dealt before back places had a pin (`needsFloor`: on or before BACK_LEGS_FIXED, with a back place on it)
    // had its good time worked out without their legs: it is judged against the longer of its own and the good time
    // worked out now from Puttington's gate with every leg. Nothing is stored; later rounds are judged as they are.
    let out = null;
    let kept = null;
    updateState((current) => {
      const round = roundOf(current, day);
      const floor = errands && needsFloor(round) ? goodTimeFor(legsFor(round, errands, errands.whereIs({ kind: "town" })).filter(Number.isFinite)) : 0;
      out = finish(current, { today: day, floor });
      if (!out) return current;
      const souvenir = souvenirFor(out.state.deliveries?.round);
      kept = souvenir && !out.state.souvenirs?.[day] ? souvenir : null;
      return kept ? withSouvenir(out.state, { day, gift: kept }) : out.state;
    });
    if (!out) {
      bump({ moment: null });
      return;
    }
    let paid = 0;
    if (out.claims.length) {
      updateSave((save) =>
        out.claims.reduce((next, [source, coins]) => {
          const after = withDayClaim(next, source, day, coins);
          if (after !== next) paid += coins;
          return after;
        }, save)
      );
    }
    // Spare parts for the bench (step 3.5): the day's first round, and the day's first First class.
    if (out.parts > 0) updateSave((save) => withGained(save, PART, out.parts));
    reportFact(out.fact.kind, out.fact.data);
    // A rival's race on the day's round (milestone 6, step 6.8): its seconds against theirs, once a day per rival.
    const finished = getState().deliveries?.round;
    const races = settleRaces(finished ? { secs: finished.secs, target: out.goodTime, helped: Boolean(finished.helped) } : null, day);
    bump({ moment: null, slip: { ...out, paid, round, races, souvenir: kept, parts: out.parts || 0 } });
  };
  return (
    <section data-testid="deliveries-moment" className="relative flex flex-col gap-3">
      {stop.fragile ? (
        <FragileTag stop={stop} worst={worst} lang={lang} />
      ) : (
        <div className="relative rounded-sm bg-white px-3.5 pb-1.5 pt-1 text-ink shadow-[0_3px_0_rgba(31,27,77,0.18),0_6px_14px_rgba(31,27,77,0.18)]">
          <ol className="m-0 list-none p-0 [&>li]:border-b-0">
            <ManifestRow stop={stop} round={round} lang={lang} />
          </ol>
          <span className="pointer-events-none absolute -top-5 right-3">
            <Stamp rot={-8} className="bg-white/85">
              {t("delivDelivered", lang)}
              <span className="text-[11px] tracking-[1px]">{new Date().toTimeString().slice(0, 5)}</span>
            </Stamp>
          </span>
        </div>
      )}
      <Said who={`recipient:${stop.who}`} text={line} className="rounded-tile bg-white px-3.5 py-2.5 text-read font-bold leading-snug shadow-lip">
        <b>{whoOf(stop, lang)}:</b>{" "}
      </Said>
      {all ? (
        <button type="button" data-autofocus onClick={done} className="btn btn-primary mb-1">
          {t("delivFinish", lang)}
        </button>
      ) : (
        <button
          type="button"
          data-autofocus
          onClick={() => {
            bump({ moment: null });
            if (next && live.auto && errands) driveFor(errands, next.target);
          }}
          className="btn btn-primary mb-1"
        >
          {next ? tf("delivOnTo", lang, { n: next.n }) : t("delivLovely", lang)}
        </button>
      )}
    </section>
  );
}

function FragileTag({ stop, worst, lang }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative ml-4 mt-2 self-start">
        <div
          className="relative w-[230px] -rotate-3 py-2 pl-8 pr-2.5 shadow-[0_3px_0_rgba(31,27,77,0.25)]"
          style={{ background: "#E8CB91", clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 70%, 0 30%)", border: `2px dashed ${RED}` }}
        >
          <span className="absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white shadow-[inset_0_0_0_3px_#B88A4E]" />
          <span className="absolute right-2 top-1.5 text-[13px] font-bold" style={TYPE}>
            {stop.n}
          </span>
          {[whoOf(stop, lang), whereOf(stop.target, lang), whatOf(stop, lang)].map((line) => (
            <span key={line} className="block text-[20px] font-bold leading-[1.05] text-ink" style={HAND}>
              {line}
            </span>
          ))}
        </div>
        <span className="absolute -right-16 -top-11">
          <Stamp rot={12} colour={worst ? "#B5651D" : COLOR.turfDark} className="bg-white/85">
            {t(`delivTravelled_${worst}`, lang)}
          </Stamp>
        </span>
      </div>
      <ul aria-label={t(`delivTravelled_${worst}`, lang)} className="m-0 flex list-none flex-col gap-0.5 rounded-xl bg-white p-2 shadow-lip">
        {[0, 1, 2].map((i) => (
          <li key={i} className={cn("flex justify-between gap-2.5 rounded-lg px-2.5 py-1 text-[13.5px]", i === worst && "bg-[rgba(255,214,51,0.5)] font-bold")} style={TYPE}>
            <span>{t(`delivTravelled_${i}`, lang)}</span>
            <span>{t(`delivTravelledNote_${i}`, lang)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The pay: a wage packet, the class as a postage stamp, the driver's copy behind.
function PostageStamp({ cls, lang }) {
  const colour = cls === 2 ? "#2A6FDB" : "#C8322B";
  return (
    <div role="img" aria-label={t(`delivClass_${cls}`, lang)} className="h-[113px] w-24 rotate-6 p-[7px] drop-shadow-[0_4px_4px_rgba(31,27,77,0.3)]" style={{ background: `radial-gradient(circle at 6px 6px, transparent 4.5px, ${colour} 5px) -6px -6px / 12px 12px` }}>
      <div className="flex h-full w-full flex-col items-center justify-between border-2 border-white px-1 py-1.5 text-white" style={{ background: colour }}>
        <span className="text-[9px] font-extrabold tracking-[1.4px]" style={NEWS}>
          {t("delivStampNation", lang)}
        </span>
        <span className="font-display text-[34px] font-bold leading-none">{t(`delivStamp_${cls}`, lang)}</span>
        <span className="text-[9px] font-bold uppercase tracking-[1px]" style={TYPE}>
          {t(`delivClass_${cls}`, lang)}
        </span>
      </div>
    </div>
  );
}

// What a day pays by its best class (0 Delivered, 1 Second, 2 First).
const DAY_PAY = [DELIVERY_PAY.delivered, DELIVERY_PAY.second, DELIVERY_PAY.first];

function PaySlip({ lang }) {
  useLive();
  const state = useMinistry();
  const wide = useWideScreen();
  const slip = live.slip;
  if (!slip) return null;
  const { cls, paid, judged, round } = slip;
  // A round that earns no upgrade pays nothing new (the owner's call, 2026-11-12): the slip says what the day stands at.
  const standing = !paid && !round?.prologue;
  const dayPay = DAY_PAY[bestToday(state, round?.day || dayKey())] || 0;
  const close = () => bump({ slip: null });
  const best = cls == null ? null : cls;
  const papers = (
    <>
      <div className="w-full max-w-[400px] -rotate-3 opacity-95">
        <Manifest round={round} footer={false} compact lang={lang} />
      </div>
      <article
        className="relative -mt-36 h-[290px] w-full max-w-[380px] rotate-2 rounded-md px-5 py-5 shadow-[0_16px_30px_rgba(15,12,40,0.45),inset_0_0_0_1px_rgba(110,70,30,0.35)]"
        style={{ background: "linear-gradient(170deg, #D9B57A, #C89B5B)" }}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[70px] rounded-t-md" style={{ background: "linear-gradient(170deg, #E2C18A, #D2A867)", clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
        {best != null && best > 0 && (
          <div className="absolute right-4 top-4">
            <PostageStamp cls={best} lang={lang} />
          </div>
        )}
        <div className="absolute left-5 right-32 top-[84px] flex flex-col gap-0.5">
          <span className="text-[12px] font-bold uppercase tracking-[1.4px] text-manila-ink" style={TYPE}>
            {t("delivOffice", lang)} · {t("delivWages", lang)}
          </span>
          <span className="text-[26px] font-bold leading-[1.05]" style={{ ...HAND, color: PEN }}>
            {round?.prologue ? t("delivPrologueDone", lang) : standing ? t("delivNoUpgrade", lang) : t("delivWagesNote", lang)}
          </span>
        </div>
        <div className="absolute inset-x-5 bottom-5 flex items-center justify-between rounded bg-white/85 px-3.5 py-2.5 shadow-[inset_0_0_0_2px_rgba(110,70,30,0.35)]">
          <span className="flex flex-col">
            <span className="text-[12px] font-bold tracking-[1.2px]" style={TYPE}>
              {t(standing ? "delivStands" : "delivPaid", lang).toUpperCase()}
            </span>
            <span className="font-display text-[30px] font-bold leading-none">{tf("delivCoins", lang, { n: standing ? dayPay : paid })}</span>
          </span>
          {!round?.prologue && (
            <span className="flex flex-col items-end text-[12px] leading-snug" style={TYPE}>
              <span>
                {t("delivInTime", lang)}: {t(judged.inTime ? "delivYes" : "delivNotQuite", lang)}
              </span>
              {judged.fragile && <span>{t(`delivTravelled_${judged.worst}`, lang)}</span>}
              <span className="font-bold">{t(`delivClass_${cls}`, lang)}</span>
            </span>
          )}
        </div>
      </article>
      {slip.parts ? (
        <p data-testid="deliveries-parts" className="m-0 w-full max-w-[400px] rounded-card bg-paper px-4 py-3 text-center text-read font-bold leading-snug text-ink shadow-lip">
          {slip.parts > 1 ? tf("delivPartsMany", lang, { n: slip.parts }) : t("delivPartsOne", lang)}
        </p>
      ) : null}
      {slip.souvenir ? (
        <p data-testid="deliveries-souvenir" className="m-0 w-full max-w-[400px] rounded-card bg-paper px-4 py-3 text-center text-read font-bold leading-snug text-ink shadow-lip">
          {tf("giftSouvenir", lang, { item: t(`gift_${slip.souvenir}`, lang) })}
        </p>
      ) : null}
      {slip.races?.length ? (
        <div className="w-full max-w-[400px]">
          <RaceCards matches={slip.races} lang={lang} />
        </div>
      ) : null}
      <p className="m-0 text-center text-note font-bold text-white">{t("delivDawn", lang)}</p>
    </>
  );
  const races = slip.races?.length ? (
    <div className="w-full max-w-[400px]">
      <RaceCards matches={slip.races} lang={lang} />
    </div>
  ) : null;
  const dawn = <p className="m-0 text-center text-note font-bold text-white">{t("delivDawn", lang)}</p>;
  // On a computer (C17, the owner, 2026-11-16): one object up close, its key underneath.
  if (wide) {
    return (
      <DeskStage
        onClose={close}
        title={t("delivComplete", lang)}
        lang={lang}
        testid="deliveries-slip"
        width={460}
        keys={
          <button type="button" data-autofocus onClick={close} className="btn btn-primary">
            {t("delivLovely", lang)}
          </button>
        }
      >
        <div className="flex flex-col items-center gap-4 pt-2">{papers}</div>
        {races}
        {dawn}
      </DeskStage>
    );
  }
  return (
    // A real dialog (review, 2026-11-13): focus moves to "Lovely" and stays inside, and Escape closes it.
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusMain}
          data-testid="deliveries-slip"
          className="pointer-events-auto fixed inset-0 z-dialog flex flex-col items-center justify-end gap-4 bg-[linear-gradient(rgba(31,27,77,0.5),rgba(31,27,77,0.6)_45%,rgba(31,27,77,0.9)_75%)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-16 outline-none"
        >
      <Dialog.Title className="sr-only">{t("delivComplete", lang)}</Dialog.Title>
      {papers}
      {races}
      {dawn}
      <button type="button" data-autofocus onClick={close} className="btn btn-primary w-full max-w-[400px]">
        {t("delivLovely", lang)}
      </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
