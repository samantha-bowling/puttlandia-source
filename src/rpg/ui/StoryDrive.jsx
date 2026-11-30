import { useEffect, useRef, useSyncExternalStore } from "react";
import { useNavigate } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { BellRing, Cake, DoorClosed, LifeBuoy, Navigation, Package, Soup, X } from "lucide-react";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { fillSlot } from "@/lib/slots";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { getSave } from "@/lib/player-store";
import { usePuttlandiaSession } from "@/lib/player-session";
import { focusMainAction } from "@/components/game/ui";
import ModelStage from "@/components/game/ModelStage";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { Said, SpeakerPortrait, portraitOf } from "@/design/scene";
import { COLOR } from "@/design/tokens";
import { grassJostle, levelsOf } from "@/rpg/car/stats";
import { trackOf } from "@/rpg/tracks";
import { JOSTLE, jostleNext, levelOf } from "@/rpg/pastimes/deliveries";
import {
  CARGO_MODELS,
  aboardOf,
  alongDue,
  alongLine,
  arrive,
  carFull,
  courseOf,
  fromLock,
  driveOf,
  drivesDue,
  jostled,
  markSaid,
  marshalDone,
  outOf,
  packStep,
  packed,
  progressOf,
  registerDriveQuests,
  roadsideDue,
  setDown,
  setOff,
  startLine,
  unitsOf,
} from "@/rpg/pastimes/story-drives";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { speakerName } from "@/rpg/ui/Scene";
import { photoOf } from "@/rpg/portraits";
import { isAt, placeWords, targetOf } from "@/rpg/ui/Rides";
import { waterById } from "@/lib/waters";
import { devConsole } from "@/rpg/dev-volumes";

// Story drives' screens (docs/design/m8-volume-two.md 3, 4 and 11; the canvas "Ministry Permits: Volume Two", row 1
// and row 2): the start slip (a consignment note in the paper look, one gold Set off), the map's drive card (a manila
// luggage tag docked at the bottom on a phone, a tall tag docked top left on a computer, never over the road ahead),
// the level meter for cargo carried level, the passengers' words, the set-down key, and the marshal's strip (along the
// top on a phone, a list of the stops down the left edge on a computer). The rules are
// src/rpg/pastimes/story-drives.js; the ducks and the flags are drawn by the map (src/game/overworld/pack.js).
//
// No chapter offers a drive yet (milestone 8, PR 5 adds the chapters): a slip is opened with `openStartSlip`, which
// only a chapter step, or the development console (window.ministryDrives), calls. With nothing aboard, nothing here
// draws.

const TYPE = { fontFamily: "'Courier Prime', 'Courier New', ui-monospace, monospace" };
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
// How near the car must be to a water stop (the Duckway's middle bridge) to have arrived, as a delivery's yard.
const ARRIVE_REACH = 12;
const RIVER = "duckway";
const CARGO_ICONS = { "trophy-cake": Cake, "cow-bell": BellRing, "sluice-gate": DoorClosed, buoys: LifeBuoy, "chili-pots": Soup };

// --- A little shared state between the slip, the map's overlay, its card and its moment ---

const live = { slip: null, said: null, arrived: null, marshal: null, version: 0, listeners: new Set() };
function bump(patch) {
  Object.assign(live, patch);
  live.version += 1;
  for (const listener of [...live.listeners]) listener();
}
function useLive() {
  useSyncExternalStore(
    (listener) => {
      live.listeners.add(listener);
      return () => live.listeners.delete(listener);
    },
    () => live.version,
    () => 0
  );
  return live;
}

// Open a drive's start slip: `{ id, quest, step }`, the drive and the chapter step it is for. For PR 5's chapter steps
// (and the development console). Nothing opens for an unknown drive.
export function openStartSlip({ id, quest, step }) {
  if (!driveOf(id)) return false;
  bump({ slip: { id, quest, step } });
  return true;
}

// A chapter just moved onto a drive (PR 5, m8 3.2): its start slip, at the scene (or the talk) before it. `events` are
// the quest engine's ({ type: "step", quest, step }); a step that is one drive or an `all` of drives opens the first
// still to do. Nothing for a player with something in the car already: the slip says so when they set off.
export function slipForEvents(events) {
  for (const event of events || []) {
    // A step moved on to a drive, or a quest begun on one (the yearly race, begun by the Lock Keeper's offer: m8 2.8).
    if (event?.type !== "step" && event?.type !== "started") continue;
    const state = getState();
    const due = drivesDue(state, event.quest);
    const step = event.step || state?.quests?.[event.quest]?.step;
    if (due.length && step) return openStartSlip({ id: due[0], quest: event.quest, step });
  }
  return false;
}
// The slip for whatever drive a chapter waits for now (the Docket's Set off, a drive's arrival with another to go).
export function slipForQuest(questId) {
  const state = getState();
  const due = drivesDue(state, questId);
  const step = state?.quests?.[questId]?.step;
  return due.length && step ? openStartSlip({ id: due[0], quest: questId, step }) : false;
}

// --- Places, in words and on the map ---

// A drive's place on the map: Puttington's gate, a province's first open green, or one of a river's bridges.
export function riverBridges(errands, water) {
  const line = errands?.waterLine?.(water);
  const stops = (errands?.waterStops?.() || []).filter((stop) => stop.water === water && stop.kind === "bridge");
  if (!line) return stops;
  return stops.map((stop) => ({ ...stop, s: alongLine(line, stop.park.x, stop.park.z).s })).sort((a, b) => a.s - b.s);
}
export function middleBridge(errands, water) {
  const bridges = riverBridges(errands, water);
  return bridges.length ? bridges[Math.floor((bridges.length - 1) / 2)] : null;
}
const inTown = (place) => Boolean(place?.building) || place?.district === "puttington";
export function mapTarget(place, { world, errands }) {
  if (!place) return null;
  if (place.water) {
    const stop = middleBridge(errands, place.water);
    return stop ? { kind: "water", id: stop.id } : null;
  }
  if (inTown(place)) return { kind: "town" };
  return targetOf(place.district, world);
}
function atPlace(place, { near, at, errands }) {
  if (!place || !at) return false;
  if (place.water) {
    const stop = middleBridge(errands, place.water);
    return Boolean(stop && Math.hypot(stop.park.x - at.x, stop.park.z - at.z) < ARRIVE_REACH);
  }
  if (inTown(place)) return near?.kind === "town";
  return isAt(place.district, { near, at, errands });
}
export function placeName(place, lang) {
  if (!place) return "";
  if (place.water) return t(waterById(place.water)?.name || `fishWater_hazard_${place.water}`, lang);
  if (inTown(place)) return t("rideTown", lang);
  return placeWords(place.district, lang);
}

// ---------------------------------------------------------------------------------------------------------------
// The start slip (slot "app.overlay"): a consignment note, who speaks at the start, and one gold Set off
// ---------------------------------------------------------------------------------------------------------------

export function StoryDriveHost({ lang }) {
  useLive();
  const slip = live.slip;
  if (!slip) return null;
  return <StartSlip key={`${slip.id}|${slip.quest}|${slip.step}`} slip={slip} onClose={() => bump({ slip: null })} lang={lang} />;
}

// The note itself: where from and to, what or who, and the cargo's care note. Typed in Courier on letter paper.
function Consignment({ drive, lang }) {
  return (
    <div data-testid="drive-note" className="flex -rotate-1 flex-col gap-2 rounded-paper bg-letter px-4 pb-3.5 pt-4 text-ink shadow-paper">
      <div className="flex items-baseline justify-between gap-3 text-fine font-bold uppercase tracking-[0.05em]" style={TYPE}>
        <span>{placeName(drive.from, lang)}</span>
        {drive.kind === "cargo" && drive.level && <span className="text-pop-deep">{t("delivFragile", lang)}</span>}
      </div>
      {drive.kind === "cargo" && (
        <span className="text-head font-bold leading-tight" style={NEWS}>
          {t(`drvCargo_${drive.cargo}`, lang)}
        </span>
      )}
      <span className={cn("font-bold leading-tight", drive.kind === "cargo" ? "text-read" : "text-head")} style={drive.kind === "cargo" ? TYPE : NEWS}>
        {tf("rideTo", lang, { place: placeName(drive.to, lang) })}
      </span>
      {drive.kind === "passengers" && <Aboard drive={drive} lang={lang} />}
      {drive.kind === "cargo" && drive.level && <p className="m-0 border-t-[1.5px] border-dashed border-dash pt-2 text-read font-bold text-dim">{t("drvLevelNote", lang)}</p>}
    </div>
  );
}

// The passengers, each with their photograph and the card's note under their name (the delegation's).
function Aboard({ drive, stacked = false, lang }) {
  return (
    <ul className={cn("m-0 flex list-none gap-2.5 p-0", stacked && "flex-col gap-2")}>
      {drive.who.map((who) => {
        const photo = photoOf(who);
        return (
          <li key={who} className="flex min-w-0 flex-1 items-center gap-2 rounded-tile bg-paper p-2">
            <span aria-hidden="true" className="h-9 w-9 flex-none overflow-hidden rounded-full bg-tint-sky">
              {photo && <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />}
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-display text-read leading-tight">{speakerName(who, lang)}</b>
              {drive.notes?.[who] && <span className="text-note font-bold leading-tight text-dim">{t(drive.notes[who], lang)}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Someone speaking a drive's line, with their photograph beside the bubble.
function SpeakerLine({ who, line, testid, live: polite = false, lang }) {
  const photo = photoOf(who);
  return (
    <div data-testid={testid} className="flex items-end gap-2.5">
      {who && (
        <span aria-hidden="true" className="h-16 w-14 flex-none overflow-hidden rounded-tile bg-tint-blush">
          {photo && <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />}
        </span>
      )}
      <Said live={polite} who={who} text={t(line, lang)} className="m-0 flex flex-1 flex-col rounded-[18px_18px_18px_4px] bg-white px-3.5 py-2.5 text-speech font-bold leading-snug shadow-lip">
        {who && <span className="font-display text-read font-bold text-pop-deep">{speakerName(who, lang)}</span>}
      </Said>
    </div>
  );
}

function StartSlip({ slip, onClose, lang }) {
  const navigate = useNavigate();
  const wide = useWideScreen();
  const state = useMinistryState();
  const drive = driveOf(slip.id);
  const today = dayKey();
  const full = carFull(state, today);
  const start = startLine(slip.id);
  const go = () => {
    let ok = false;
    updateState((current) => {
      const next = setOff(current, { id: slip.id, quest: slip.quest, step: slip.step, today: dayKey() });
      ok = Boolean(next);
      return next || current;
    });
    if (!ok) return;
    soundFX.playPaper("stamp");
    buzz(BUZZ.pin);
    onClose();
    navigate({ to: "/world" });
  };
  const keys = (
    <div className="mt-auto grid gap-2.5 pt-1">
      {full ? (
        <p data-testid="drive-car-full" className="m-0 rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">
          {t("drvCarFull", lang)}
        </p>
      ) : (
        <button type="button" data-autofocus data-testid="drive-set-off" onClick={go} className="btn btn-primary">
          {t("drvSetOff", lang)}
        </button>
      )}
    </div>
  );
  const note = <Consignment drive={drive} lang={lang} />;
  const said = start ? <SpeakerLine who={start.who} line={start.line} testid="drive-start-line" lang={lang} /> : null;
  if (wide)
    return (
      <DeskPanel
        open
        onClose={onClose}
        title={placeName(drive.from, lang)}
        lang={lang}
        testid="drive-slip"
        panelWidth={420}
        /* Over the business's own desk it was opened from (the Records Office's, for the chili): the stack layer. */
        stacked
        left={
          <div className="flex w-[460px] max-w-full flex-col items-center gap-6">
            {start?.who && <SpeakerPortrait body={photoOf(start.who)} name={speakerName(start.who, lang)} place={placeName(drive.from, lang)} />}
            <div className="w-full">{note}</div>
          </div>
        }
        panel={
          <>
            <DeskPanelHead eyebrow={placeName(drive.from, lang)} title={drive.kind === "cargo" ? t(`drvCargo_${drive.cargo}`, lang) : tf("rideTo", lang, { place: placeName(drive.to, lang) })} />
            {start && <Said who={start.who} text={t(start.line, lang)} className="m-0 rounded-[16px_16px_16px_4px] bg-white px-4 py-3 text-speech font-bold leading-snug shadow-lip" />}
            {keys}
          </>
        }
      />
    );
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-stack animate-fade-in" style={{ background: "rgba(31,27,77,0.6)" }} />
        <Dialog.Content data-testid="drive-slip" aria-describedby={undefined} onOpenAutoFocus={focusMainAction} className="fixed inset-x-0 bottom-0 z-stack mx-auto flex max-h-[92vh] max-w-[460px] flex-col gap-3.5 overflow-y-auto rounded-t-sheet bg-paper px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-ink outline-none [&>*]:shrink-0">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="m-0 rounded-full bg-ink px-3 py-1.5 font-display text-read font-bold text-paper">{placeName(drive.from, lang)}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
          </div>
          {note}
          {said}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The level meter: Level, Jostled, Rattled (the deliveries' levels and words), the worst so far marked
// ---------------------------------------------------------------------------------------------------------------

const LEVEL_FILL = ["bg-turf", "bg-gold", "bg-pop"];
export function LevelMeter({ level, worst, jostle = 0, still = false, lang }) {
  const bubble = useRef(null);
  // The vial's bubble drifts with the jostling; with reduced motion it is not drawn, and the word says it.
  useEffect(() => {
    if (still) return undefined;
    let raf = 0;
    let phase = 0;
    const move = () => {
      phase += 0.12;
      const el = bubble.current;
      if (el) el.style.left = `${50 + Math.sin(phase) * Math.min(1, (jostle || 0) / JOSTLE.rattled) * 34}%`;
      raf = requestAnimationFrame(move);
    };
    raf = requestAnimationFrame(move);
    return () => cancelAnimationFrame(raf);
  }, [jostle, still]);
  const word = (i) => t(`delivLevel_${i}`, lang);
  return (
    <div role="meter" data-testid="drive-level" data-level={level} aria-label={`${word(level)}. ${t(`delivLevelNote_${worst}`, lang)}`} aria-valuemin={0} aria-valuemax={2} aria-valuenow={level} className="flex flex-col gap-1.5">
      {!still && (
        <span aria-hidden="true" className="relative h-3.5 w-full overflow-hidden rounded-full bg-tint-mint shadow-[inset_0_2px_3px_rgba(31,27,77,0.3)]">
          <span className="absolute bottom-0.5 left-[41%] top-0.5 w-0.5 bg-ink/50" />
          <span className="absolute bottom-0.5 left-[59%] top-0.5 w-0.5 bg-ink/50" />
          <span ref={bubble} className="absolute top-1/2 h-2 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-lip" style={{ left: "50%" }} />
        </span>
      )}
      <span aria-hidden="true" className="grid grid-cols-3 gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("h-3 rounded-full outline outline-2", i === level ? `${LEVEL_FILL[i]} outline-ink/25` : i <= worst ? "bg-paper outline-manila-ink/60" : "bg-paper outline-manila-ink/20")} />
        ))}
      </span>
      <span aria-hidden="true" className="grid grid-cols-3 text-note font-extrabold text-manila-ink">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn(i === 1 && "text-center", i === 2 && "text-right", i === level && "text-ink underline decoration-2 underline-offset-2")}>
            {word(i)}
          </span>
        ))}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// On the map (slot "world.overlay"): the drive's clock, its meter, its words, the marshal's pack, and arriving
// ---------------------------------------------------------------------------------------------------------------

export function MapDrive({ errands, near, world, looking, lang }) {
  const state = useMinistryState();
  const { accessibility } = usePuttlandiaSession();
  const still = Boolean(accessibility?.reducedMotion);
  useLive();
  const out = isPlaying(state) ? outOf(state) : null;
  const drive = out ? driveOf(out.id) : null;
  const nearRef = useRef(near);
  nearRef.current = near;
  const ctx = useRef({ world, lang });
  ctx.current = { world, lang };

  useEffect(() => {
    if (!out) return undefined;
    return fillSlot("world.card", { id: "ministry-drives", Component: DriveCard });
  }, [Boolean(out)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!live.arrived) return undefined;
    return fillSlot("world.moment", { id: "ministry-drives", Component: DriveArrived });
  }, [Boolean(live.arrived)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => bump({ said: null, marshal: null, level: 0, jostle: 0 }), []);

  // Each frame while a drive is aboard: the jostle and the level, the words on the way, the ducks, and arriving.
  useEffect(() => {
    if (!out || !drive || !errands) return undefined;
    const r = { lockAt: 0, last: null, jostle: 0, level: 0, worst: out.worst || 0, start: errands.motion(), end: null, saved: 0, done: false };
    r.grass = grassJostle(levelsOf(getSave()));
    r.knack = trackOf(getState().ledger, "driving").step;
    // The marshal's course, from the river's line and its bridges; the pack where it was left.
    let course = [];
    let pack = out.pack ? { ...out.pack, t: [...out.pack.t] } : { s: 0, k: 0, t: [0, 0, 0] };
    let waiting = false;
    if (drive.kind === "marshal") {
      const points = fromLock(errands.waterLine?.(RIVER) || null);
      course = points ? courseOf({ points, bridges: riverBridges(errands, RIVER).map((b) => ({ id: b.id, x: b.park.x, z: b.park.z })) }) : [];
      r.points = points;
      const full = errands.waterLine?.(RIVER) || null;
      r.lockAt = full && points ? alongLine(full, points[0].x, points[0].z).s : 0;
    }
    const placeEnd = () => {
      const target = mapTarget(drive.to, { world: ctx.current.world, errands });
      return target ? errands.whereIs(target) : null;
    };
    r.end = drive.kind === "marshal" ? null : placeEnd();
    const flush = () => {
      r.saved = 0;
      if (drive.kind === "marshal") updateState((current) => packed(current, pack));
      if (r.worst > (outOf(getState())?.worst || 0)) updateState((current) => jostled(current, r.worst));
    };
    let raf = 0;
    let prev = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      const at = errands.motion();
      if (at && !r.done) {
        const was = r.last;
        if (drive.kind === "cargo" && drive.level) {
          const turn = was ? Math.atan2(Math.sin(at.heading - was.heading), Math.cos(at.heading - was.heading)) / Math.max(dt, 1e-3) : 0;
          const braking = was ? Math.max(0, (was.speed - at.speed) / Math.max(dt, 1e-3)) : 0;
          // The deliveries' own jostle: the same motion, the Tyres' grass number, the Driving knack's smoothness.
          r.jostle = jostleNext(r.jostle, { dt, lateral: at.speed * turn, braking, offRoad: at.offRoad, speed: at.speed, auto: at.auto && at.gentle, grass: r.grass, knack: r.knack });
          const lv = levelOf(r.jostle);
          if (lv !== r.level || lv > r.worst) {
            r.level = lv;
            r.worst = Math.max(r.worst, lv);
            bump({ level: lv, worst: r.worst, jostle: r.jostle });
          } else if (Math.abs((live.jostle || 0) - r.jostle) > 0.15) bump({ jostle: r.jostle });
        }
        if (drive.kind === "marshal" && r.points && course.length) {
          const carS = alongLine(r.points, at.x, at.z).s;
          const step = packStep(pack, { dt, carS, course });
          pack = step.pack;
          waiting = step.waiting;
          // The engine measures from where the river rises; the course from the lock (r.lockAt along).
          errands.pack?.({ water: RIVER, at: r.lockAt + pack.s, flags: course.map((c) => r.lockAt + c.s), waiting });
          const k = roadsideDue(course, { carS, said: outOf(getState())?.said || 0 });
          if (k >= 0) {
            updateState((current) => markSaid(current, k));
            bump({ said: { who: course[k].who, line: course[k].line, key: `${out.id}|${k}` } });
          }
          if (Math.abs((live.marshal?.pack ?? -1) - pack.s) > 2 || live.marshal?.waiting !== waiting) bump({ marshal: { course, pack: pack.s, car: carS, waiting } });
          // Pulled up at the Atoll, or at the Duckway's own stop by the lagoon (the last bridge's): the course's end is
          // just past it, so a marshal who stops on that bridge with the ducks in is there too (the read-through,
          // 2026-11-24: parked on it, the drive did not end until the car went on to the Atoll's hole).
          const stopped = at.speed < 3 && (atPlace(drive.to, { near: nearRef.current, at, errands }) || nearRef.current?.kind === "water");
          if (marshalDone(pack, { carS, course, arrived: stopped })) finish();
        } else if (drive.kind !== "marshal") {
          if (!r.end) r.end = placeEnd();
          // The along lines, spread by the distance gone, never over another.
          const i = alongDue(outOf(getState()), progressOf({ start: r.start, at, end: r.end }));
          if (i >= 0 && !live.arrived) {
            updateState((current) => markSaid(current, i));
            const line = drive.lines.along[i];
            bump({ said: { who: drive.by?.[line] || null, line, key: `${out.id}|${i}` } });
          }
          if (at.speed < 3 && atPlace(drive.to, { near: nearRef.current, at, errands })) finish();
        }
        // A story drive is never timed: being driven there counts for nothing either way (only the meter reads the motion).
        r.last = at;
        r.saved += dt;
        if (r.saved > 3) flush();
      }
      raf = requestAnimationFrame(tick);
    };
    const finish = () => {
      if (r.done) return;
      r.done = true;
      flush();
      let result = null;
      updateState((current) => {
        result = arrive(current);
        return result ? result.state : current;
      });
      if (!result) return;
      errands.pack?.(null);
      soundFX.playPaper("stamp");
      buzz(BUZZ.pin);
      reportFact(result.fact.kind, result.fact.data);
      bump({ arrived: result, said: null, marshal: null });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      flush();
      errands.pack?.(null);
    };
  }, [out?.id, out?.at, out?.quest, errands]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!out || !drive || !errands || looking) return null;
  // The marshal's strip, and anyone at the bank: drawn over the map, clear of the road ahead.
  return (
    <>
      {drive.kind === "marshal" && <MarshalStrip lang={lang} />}
      {drive.kind === "marshal" && live.said && <RoadsideBubble lang={lang} />}
      {drive.kind === "cargo" && drive.level && <span className="sr-only" role="status">{t(`delivLevel_${live.level || 0}`, lang)}</span>}
      {still && <span hidden data-testid="drive-still" />}
    </>
  );
}

// "Drive me there", gently: the deliveries' own key, the drive's place as its end.
function driveThere(errands, world, drive) {
  const target = mapTarget(drive.to, { world, errands });
  if (target) errands.drive(target, { gentle: true });
}

function putDown() {
  updateState((current) => setDown(current));
  soundFX.playPaper("tear");
  bump({ said: null, marshal: null });
}

// The cargo on its card: the model on a computer (the tall tag, design 11), its icon on a phone.
function CargoPicture({ cargo, large }) {
  const Icon = CARGO_ICONS[cargo] || Package;
  const tile = <Icon aria-hidden="true" size={large ? 72 : 36} strokeWidth={2} className="text-manila-ink" />;
  const model = CARGO_MODELS[cargo];
  if (!large || !model) return <span className={cn("flex flex-none items-center justify-center rounded-tile bg-paper", large ? "h-44 w-full" : "h-[76px] w-[76px]")}>{tile}</span>;
  return (
    <span className="flex h-44 w-full items-center justify-center overflow-hidden rounded-tile bg-paper">
      <ModelStage asset={model.asset} params={model.params || null} className="h-full w-full" style={{ width: "100%", height: 176 }} fallback={tile} />
    </span>
  );
}

// The drive's card on the map (slot "world.card"): a manila tag with what is aboard, where to, the level meter, the
// words on the way, and one way to set it down. On a computer it docks top left, under the map's way back.
function DriveCard({ errands, world, tucked = false, lang }) {
  const state = useMinistryState();
  const wide = useWideScreen();
  const { accessibility } = usePuttlandiaSession();
  useLive();
  const out = outOf(state);
  const drive = aboardOf(state);
  if (!out || !drive) return null;
  if (drive.kind === "marshal") return <MarshalBadge wide={wide} lang={lang} />;
  const level = live.level || 0;
  const worst = Math.max(out.worst || 0, live.worst || 0);
  const said = live.said;
  const passengers = drive.kind === "passengers";
  const setDownKey = (
    <button type="button" data-testid="drive-set-down" onClick={putDown} className="btn btn-secondary">
      {t(out.id === "v2-delegation" ? "drvDropBack" : passengers ? "rideLetOut" : "drvSetDown", lang)}
    </button>
  );
  const ring = <span aria-hidden="true" className={cn("absolute -top-2.5 h-5 w-5 rounded-full border-[3px] border-[#C9AE76] bg-paper", wide ? "right-6" : "left-6")} />;
  const words = said ? <SpeakerLine key={said.key} who={said.who} line={said.line} testid="drive-said" live lang={lang} /> : null;
  if (tucked && !wide) {
    return (
      <section data-testid="drive-card" data-folded="true" className="relative flex items-center gap-2.5 rounded-tile bg-manila px-3 py-2 shadow-[0_4px_0_#C9AE76]">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-fine font-bold uppercase tracking-[0.04em] text-manila-ink" style={TYPE}>
            {passengers ? drive.who.map((who) => speakerName(who, lang)).join(" · ") : t(`drvCargo_${drive.cargo}`, lang)}
          </span>
          <b className="truncate font-display text-read">{tf("rideTo", lang, { place: placeName(drive.to, lang) })}</b>
        </span>
        {drive.level && <span className="flex-none rounded-full bg-paper px-2.5 py-1 text-note font-extrabold">{t(`delivLevel_${level}`, lang)}</span>}
      </section>
    );
  }
  const tag = (
    <section data-testid="drive-card" aria-label={tf("rideTo", lang, { place: placeName(drive.to, lang) })} className={cn("relative flex flex-col gap-3 rounded-card bg-manila p-3.5 text-ink shadow-[0_6px_0_#C9AE76]", wide && "gap-4 p-[18px]")}>
      {ring}
      <span className="text-fine font-bold uppercase tracking-[0.04em] text-manila-ink" style={TYPE}>
        {placeName(drive.from, lang)} → {placeName(drive.to, lang)}
      </span>
      {passengers ? (
        // On a phone, while one of them speaks, the bubble names them and the list steps back, so the tag stays low.
        !wide && said ? null : <Aboard drive={drive} stacked={wide} lang={lang} />
      ) : (
        <div className={cn("flex gap-3", wide ? "flex-col" : "items-center")}>
          <CargoPicture cargo={drive.cargo} large={wide} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {drive.level && (
              <span className="text-fine font-bold uppercase tracking-[0.04em] text-pop-deep" style={TYPE}>
                {t("delivFragile", lang)}
              </span>
            )}
            <b className={cn("font-display leading-tight", wide ? "text-head" : "text-name")}>{t(`drvCargo_${drive.cargo}`, lang)}</b>
            <span className="text-read font-bold text-manila-ink">{tf("rideTo", lang, { place: placeName(drive.to, lang) })}</span>
            {drive.level && <span className="text-note font-bold text-manila-ink">{t("drvLevelNote", lang)}</span>}
          </span>
        </div>
      )}
      {drive.kind === "cargo" && drive.level && <LevelMeter level={level} worst={worst} jostle={live.jostle || 0} still={Boolean(accessibility?.reducedMotion)} lang={lang} />}
      {passengers && words}
      <button type="button" data-main onClick={() => driveThere(errands, world, drive)} className="btn btn-primary">
        <Navigation aria-hidden="true" size={20} strokeWidth={2.6} className="fill-current" />
        {t("rideDriveMe", lang)}
      </button>
      {setDownKey}
    </section>
  );
  if (!wide) return tag;
  // On a computer: the tall tag top left, under the top bar's keys, so the road ahead (the middle of the screen) stays
  // clear. (A fixed child of the docked card's corner, so the map's own card gives way as it does for a round.)
  return (
    <div data-testid="drive-card-desk" className="fixed left-6 top-[calc(max(0.75rem,env(safe-area-inset-top))+9.25rem)] z-hud flex max-h-[calc(100vh-11rem)] w-[320px] flex-col gap-3 overflow-y-auto pt-2.5">
      {tag}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The marshal's drive: the strip of the course, the badge, and whoever is on the bank
// ---------------------------------------------------------------------------------------------------------------

const stopName = (stop, lang) =>
  stop.kind === "lock" ? t("fishWater_windmill-canton_millstream", lang) : stop.kind === "lagoon" ? t("fishWater_pink-beak-atoll_lagoon", lang) : stop.who ? speakerName(stop.who, lang) : "";

function MarshalStrip({ lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  useLive();
  const m = live.marshal;
  if (!m?.course?.length) return null;
  const { course } = m;
  const last = course.length - 1;
  const ducks = unitsOf(m.pack, course);
  const car = unitsOf(m.car, course);
  const said = outOf(state)?.said || 0;
  const label = `${t("fishWater_hazard_duckway", lang)}: ${stopName(course[Math.min(last, Math.round(ducks))], lang)}`;
  if (wide) {
    return (
      <aside data-testid="marshal-strip" aria-label={label} className="pointer-events-auto fixed bottom-6 left-6 top-[calc(max(0.75rem,env(safe-area-inset-top))+9.25rem)] z-hud flex w-[280px] flex-col gap-3.5 overflow-y-auto rounded-card bg-paper p-[18px] shadow-lip">
        <span className="text-fine font-bold uppercase tracking-[0.05em] text-dim" style={TYPE}>
          {t("drvMarshal", lang)}
        </span>
        <b className="font-display text-head">{t("fishWater_hazard_duckway", lang)}</b>
        <ol className="m-0 flex flex-1 list-none flex-col p-0">
          {course.map((stop, k) => {
            const here = Math.round(ducks) === k;
            const passed = ducks >= k;
            return (
              <li key={stop.id} className="flex min-h-16 items-start gap-3">
                <span aria-hidden="true" className="flex flex-col items-center self-stretch">
                  <span className={cn("flex-none", stop.kind === "lagoon" ? "rounded" : "rounded-full", here ? "h-6 w-6 border-[3px] border-ink bg-gold" : passed ? "h-5 w-5 bg-pen" : "h-5 w-5 border-[3px] border-[#7FC7E8] bg-paper")} />
                  {k < last && <span className={cn("w-1.5 flex-1", ducks > k ? "bg-pen" : "bg-[#7FC7E8]")} />}
                </span>
                <span className="flex min-w-0 flex-col pb-2">
                  <span className={cn("text-read font-extrabold", !passed && "text-dim")}>{stopName(stop, lang) || "·"}</span>
                  {said & (1 << k) && stop.line ? <span className="text-note font-bold text-dim">{t(stop.line, lang)}</span> : null}
                  {Math.round(car) === k && <span className="text-note font-extrabold text-turf-dark">{t("drvMarshal", lang)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <button type="button" data-testid="drive-set-down" onClick={putDown} className="btn btn-secondary">
          {t("drvLeaveRace", lang)}
        </button>
      </aside>
    );
  }
  return (
    <div data-testid="marshal-strip" role="img" aria-label={label} className="pointer-events-none fixed inset-x-[4.75rem] top-[calc(max(0.75rem,env(safe-area-inset-top))+5.25rem)] z-hud mx-auto flex max-w-[460px] flex-col gap-1.5 rounded-card bg-paper px-3 pb-2.5 pt-2 shadow-lip">
      <b className="font-display text-read">{t("fishWater_hazard_duckway", lang)}</b>
      <span className="relative block h-8">
        <span className="absolute inset-x-2.5 top-3 h-2 rounded-full bg-[#7FC7E8]" />
        <span className="absolute left-2.5 top-3 h-2 rounded-full bg-pen" style={{ width: `calc((100% - 1.25rem) * ${Math.max(0, Math.min(last, ducks)) / Math.max(1, last)})` }} />
        {course.map((stop, k) => (
          <span key={stop.id} className={cn("absolute top-1.5 h-5 w-5 -translate-x-1/2 border-[3px] border-paper", stop.kind === "lagoon" ? "rounded border-pop bg-paper" : "rounded-full", stop.kind !== "lagoon" && (ducks >= k ? "bg-pen" : "border-[#7FC7E8] bg-paper"))} style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${k / Math.max(1, last)})` }} />
        ))}
        {/* the ducks, on one gold dot, and the car beside them */}
        <span className="absolute top-1 h-6 w-6 -translate-x-1/2 rounded-full border-[3px] border-ink bg-gold" style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${Math.max(0, Math.min(last, ducks)) / Math.max(1, last)})` }} />
        <span className="absolute top-[22px] h-2.5 w-4 -translate-x-1/2 rounded bg-white outline outline-2 outline-ink" style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${Math.max(0, Math.min(last, car)) / Math.max(1, last)})` }} />
      </span>
      <span className="truncate text-center text-note font-extrabold">{stopName(course[Math.min(last, Math.round(ducks))], lang)}</span>
    </div>
  );
}

// The marshal's badge (slot "world.card"), as the canvas draws it: the citizen's portrait in the sash, "Marshal", and
// "Keep them company" under it, on manila like the drive card. A badge, not a control: nothing on it is pressed. Under
// it, the way to leave the race (nothing lost: the drive picks up from the lock later).
function MarshalBadge({ wide, lang }) {
  const photo = portraitOf(getSettings().citizen || null);
  // On a computer the list down the left edge has the badge's words and the way to leave.
  if (wide) return null;
  return (
    <section data-testid="marshal-badge" className="flex flex-col gap-2.5">
      <div className="relative flex items-center gap-3 rounded-card bg-manila p-2.5 pr-4 text-ink shadow-[0_4px_0_#C9AE76]">
        <span aria-hidden="true" className="relative h-14 w-14 flex-none overflow-hidden rounded-full border-[3px] border-paper bg-paper">
          {photo && <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />}
          {/* the regulation sash, across the shoulder */}
          <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full">
            <path d="M8 34 L40 58 L50 54 L16 28 Z" fill={COLOR.gold} />
          </svg>
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="font-display text-name leading-tight">{t("drvMarshalName", lang)}</b>
          <span className="text-note font-extrabold text-manila-ink">{t("drvMarshal", lang)}</span>
        </span>
      </div>
      <button type="button" data-testid="drive-set-down" onClick={putDown} className="btn btn-secondary">
        {t("drvLeaveRace", lang)}
      </button>
    </section>
  );
}

// Whoever stands at the bank, saying their line as the car passes (once each).
// A line stays up long enough to read and hear, then goes, so it never sits over the cards at the next bridge (the
// read-through, 2026-11-24: the East Miller's start line stayed up the whole way).
const ROADSIDE_MS = 9000;
function RoadsideBubble({ lang }) {
  const wide = useWideScreen();
  useLive();
  const said = live.said;
  const key = said?.key || null;
  useEffect(() => {
    if (!key) return undefined;
    const timer = setTimeout(() => {
      if (live.said?.key === key) bump({ said: null });
    }, ROADSIDE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  if (!said) return null;
  return (
    <div className={cn("pointer-events-auto fixed z-hud", wide ? "left-[328px] top-[calc(max(0.75rem,env(safe-area-inset-top))+9.25rem)] w-[380px]" : "inset-x-3.5 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+9.5rem)] mx-auto max-w-[420px]")}>
      <SpeakerLine key={said.key} who={said.who} line={said.line} testid="drive-roadside" live lang={lang} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Arrived (slot "world.moment"): the arrival line, and on
// ---------------------------------------------------------------------------------------------------------------

// Whether a drive's arrival card is up on the map: another moment waiting at the same place (the Long Table) holds back
// until it is put away, so the two never stack (the read-through, 2026-11-24).
export function useDriveArrived() {
  useLive();
  return Boolean(live.arrived);
}

function DriveArrived({ lang }) {
  useLive();
  const a = live.arrived;
  if (!a) return null;
  // Another drive to go for the same chapter (an `all` of two): its slip, once this one is put away.
  const close = () => {
    const quest = a.fact?.data?.chapter;
    bump({ arrived: null });
    if (quest && drivesDue(getState(), quest).length) slipForQuest(quest);
  };
  return (
    <section data-testid="drive-arrived" className="flex flex-col gap-3">
      {a.say ? <SpeakerLine who={a.say.who} line={a.say.line} testid="drive-arrive-line" lang={lang} /> : null}
      <button type="button" data-main data-autofocus onClick={close} className="btn btn-primary">
        {t("close", lang)}
      </button>
    </section>
  );
}

// For scripted checks on a development server only (as window.ministryRides): open a slip, set off, the record.
if (import.meta.env?.DEV && devConsole()) {
  window.ministryDrives = { openStartSlip, slipForQuest, getState, updateState, setOff, setDown, bump, live, registerDriveQuests };
}
