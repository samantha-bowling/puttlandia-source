import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useMinistryConfig } from "@/lib/flags";
import { chatNudgeDue } from "@/rpg/conversation/nudge";
import { useDocket } from "@/rpg/ui/Docket";
import { trackOf } from "@/rpg/tracks";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, Navigation, X } from "lucide-react";
import { RIDE_PAY } from "@/economy/sources";
import { dayKey } from "@/lib/clock";
import { reportFacts } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { updateSave } from "@/lib/player-store";
import { useSpokenLine } from "@/lib/voices";
import { cn } from "@/lib/utils";
import { dayClaimed, withDayClaims, withGained } from "@/lib/save";
import { fillSlot } from "@/lib/slots";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { provinceShortName } from "@/lib/world";
import { greenIdOf } from "@/lib/green-ids";
import { getChosenCar } from "@/lib/garage";
import { focusMainAction } from "@/components/game/ui";
import ModelStage from "@/components/game/ModelStage";
import { personByKey } from "@/people/registry";
import { citizenParams } from "@/game/citizens";
import { DeskPanel, DeskPanelHead, DeskStage, useWideScreen } from "@/design/desk";
import { CounterSlip, Said, SpeakerPortrait } from "@/design/scene";
import { PART, grassJostle, levelsOf } from "@/rpg/car/stats";
import { jostleNext, levelOf } from "@/rpg/pastimes/deliveries";
import { waterById, waterOfStop, waterOpen } from "@/lib/waters";
import { FARE_PROVINCES, MERE, RIDE_CLAIMS, SCENIC_REACH, WELCOME_GATE, WISH_DUCKWAY, WRITTEN, PIRATE, along, arrive, drove, faresFor, faresOn, faresOpen, fortnight, metRides, outOf, ridesOf, ridesOpen, settleOld, take, voiceOf, wishFor } from "@/rpg/pastimes/rides";
import { progressOf } from "@/rpg/progress";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { getSave } from "@/lib/player-store";
import { speakerName } from "@/rpg/ui/Scene";
import { notDrivenByHand, placesFrom } from "@/rpg/ui/Deliveries";
import { useLayerProvinces, useLayerWorld } from "@/rpg/ui/world-read";
import { COLOR, VAR } from "@/design/tokens";
import { outOf as storyDrive } from "@/rpg/pastimes/story-drives";
import { devConsole } from "@/rpg/dev-volumes";

// Passenger rides' screens (docs/design/m5-pastimes.md 6; the boards "Rides and pulling over, on milestone 3's car",
// 2026-11-17): the cab rank by Puttington's road arch with the day's passenger waiting under the sign, the meter with
// its flag (pull it down: HIRED, and the drums start), the meter small on the map with the passenger's words, and
// the taxi log book with each passenger's remark in their own hand. The rules are src/rpg/pastimes/rides.js.

const SOURCE = "ministry-rides";
const INK = VAR.ink;
const SUN = COLOR.gold;
const PINK = COLOR.popDeep;
const STEEL = "#C9CDD6";
const PAPER = VAR.paper;
const PEN = COLOR.pen;
const TYPE = { fontFamily: "'Courier Prime', 'Courier New', ui-monospace, monospace" };
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };

// --- Where a fare goes, in words and on the map ---

export function placeWords(place, lang) {
  if (place === PUTTINGTON) return t("rideTown", lang);
  if (place === MERE) return t("fishWater_hazard_mere", lang);
  if (place === WELCOME_GATE) return t("rideGate", lang);
  return provinceShortName(place) || place;
}
// The map's target for a place: Puttington's gate, the Welcome Gate's yard, or the first open green of a province.
export function targetOf(place, world) {
  if (place === PUTTINGTON) return { kind: "town" };
  if (place === WELCOME_GATE) return { kind: "yard", id: WELCOME_GATE };
  // Hazard's Mere: its jetty.
  if (place === MERE) return { kind: "water", id: "mere-jetty" };
  return placesFrom(world).find((p) => p.kind === "poi" && String(p.id).startsWith(`${place}:`)) || null;
}
// Whether the car is at a place: by what the map says is near, or (the Welcome Gate's yard) by distance.
export function isAt(place, { near, at, errands }) {
  if (place === PUTTINGTON) return near?.kind === "town";
  if (place === MERE) return near?.kind === "water" && waterOfStop(near.id)?.id === "mere";
  if (place === WELCOME_GATE) {
    const spot = errands?.whereIs?.({ kind: "yard", id: WELCOME_GATE });
    return Boolean(spot && at && Math.hypot(spot.x - at.x, spot.z - at.z) < 9);
  }
  return (near?.kind === "poi" && String(near.id).startsWith(`${place}:`)) || (near?.kind === "district" && near.id === place);
}
// A passenger's name: a hand-written passenger by the name the town knows them by, everyone else as the town says.
export const passengerName = (who, lang) => (WRITTEN[who] ? t(`rideName_${voiceOf(who)}`, lang) : speakerName(who, lang));
const wishWords = (wish, lang) => (wish === WISH_DUCKWAY ? t("rideWishDuckway", lang) : tf("rideWishPlace", lang, { province: provinceShortName(String(wish).split(":")[0]) || wish }));

// The founding provinces open now (a fare's ends), and the player's progress (rides open at the Driving knack).
function useRideContext(state) {
  const world = useLayerWorld();
  const provinces = useLayerProvinces();
  return useMemo(() => {
    const open = (world.provinces || []).filter((p) => p.state === "open" && FARE_PROVINCES.includes(p.id)).map((p) => p.id);
    // Hazard's Mere, once it is open (the first frontier province): the Pirate Captain's fares go there.
    if (waterOpen(waterById("mere"), world.all || world.provinces || [])) open.push(MERE);
    return { world, open, progress: progressOf(state, { provinces }) };
  }, [world, provinces, state]);
}

// --- Paying a fare set down ---

// Sets the fare down inside the record's own update (`step(current)` gives arrive's or settleOld's result for the
// record as it is then, so another tab's changes are never written over), then pays: the day's slot, and only if
// that slot was written here, the Spare Part and the facts (another tab or device that set the same fare down has
// had them; review R-03, R-04). Returns what this device paid, with the result, or null.
function settle(step) {
  let result = null;
  updateState((current) => {
    result = step(current);
    return result ? result.state : current;
  });
  if (!result) return null;
  let coins = 0;
  let parts = 0;
  updateSave((save) => {
    // The Spare Part goes with the day's first fare only: neither of the day's slots claimed before this one.
    const day = result.claims[0]?.[1];
    const claimedBefore = RIDE_CLAIMS.some((source) => dayClaimed(save, source, day));
    const written = withDayClaims(save, result.claims);
    coins = written.paid.reduce((sum, [, , c]) => sum + c, 0);
    parts = coins > 0 && !claimedBefore ? result.parts : 0;
    return parts > 0 ? withGained(written.save, PART, parts) : written.save;
  });
  if (coins > 0) reportFacts(result.facts);
  return { ...result, coins, parts };
}

// A fare left in the car from an earlier day (the app closed mid-ride): settled as "Arrived" for its own day, once,
// as the screen opens. A fare still being driven when the day turns is not touched: it arrives on its own (R-02).
function useSettleOld(open) {
  useEffect(() => {
    const now = getState();
    const day = ridesOf(now)?.day;
    if (!outOf(now) || !day || day >= dayKey()) return;
    settle((current) => {
      const r = ridesOf(current);
      if (!outOf(current) || !r?.day || r.day >= dayKey()) return null;
      const done = settleOld(current, dayKey(), faresFor(current, r.day, open));
      return done.settled ? { ...done.settled, state: done.state } : null;
    });
  }, []);
}

// --- A little shared state between the map's overlay, its card and its moment ---

const live = { arrived: null, reply: null, said: null, listeners: new Set() };
function bump(patch) {
  Object.assign(live, patch);
  live.version = (live.version || 0) + 1;
  live.listeners.forEach((listener) => listener());
}
function useLive() {
  useSyncExternalStore(
    (listener) => {
      live.listeners.add(listener);
      return () => live.listeners.delete(listener);
    },
    () => live.version || 0,
    () => 0
  );
  return live;
}

// ---------------------------------------------------------------------------------------------------------------
// The meter
// ---------------------------------------------------------------------------------------------------------------

// The black enamel box (round 6, the owner 2026-11-20: the meter is the rank's counter): the flag up (FOR HIRE) or
// down (HIRED), the window saying the same or OFF DUTY once both fares are done, the drums (minutes and distance,
// never a fare) and the yellow band. `pulling` swings the flag down. Drawn as art with a spoken name; a model takes
// its place once it is built (the model brief, planning doc model-brief-postmark-and-meter).
export function Meter({ hired, off = false, mins = 0, dist = 0, pulling = false, width = 300, lang }) {
  const drums = (value, digits) => String(value).padStart(digits, "0").slice(-digits).split("");
  const mm = drums(Math.min(99, Math.floor(mins)), 2);
  const ss = drums(Math.floor((mins % 1) * 60), 2);
  const dd = drums(Math.min(99, Math.round(dist * 10)), 2);
  const down = hired || pulling || off;
  // The distance drum ticks as it turns over, while hired (every tenth on the drum: about a hundred metres).
  const tenths = Math.round(dist * 10);
  const lastTenths = useRef(tenths);
  useEffect(() => {
    if (hired && tenths > lastTenths.current) soundFX.playMeterTick();
    lastTenths.current = tenths;
  }, [hired, tenths]);
  const word = t(off ? "rideOffDuty" : down ? "rideHired" : "rideForHire", lang);
  const windowFill = off ? STEEL : down ? PINK : SUN;
  const drum = (x, d, key, w = 14) => (
    <g key={key}>
      <rect x={x} y="130" width={w} height="22" rx="2" fill="#FFFFFF" />
      <text x={x + w / 2} y="146" textAnchor="middle" fontSize="15" fontWeight="700" style={{ ...TYPE, fill: INK }}>
        {d}
      </text>
    </g>
  );
  return (
    <svg width={width} height={(width * 212) / 320} viewBox="0 -16 320 212" role="img" aria-label={off ? tf("rideMeterOff", lang, { flag: word }) : tf("rideMeter", lang, { flag: word, mins: Math.floor(mins) })} style={{ maxWidth: "100%", height: "auto" }}>
      {/* off duty, the flag is folded away: only its post shows */}
      {!off && (
        <g style={{ transformOrigin: "236px 64px", transform: down ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform 260ms cubic-bezier(.5,1.6,.5,1)" }}>
          <rect x="240" y="54" width="72" height="22" rx="3" fill={PINK} />
          <text x="276" y="69.5" textAnchor="middle" style={TYPE} fontSize="12" fontWeight="700" fill="#FFFFFF">
            {word}
          </text>
        </g>
      )}
      <rect x="228" y="56" width="12" height="16" fill={STEEL} />
      <circle cx="236" cy="64" r="6" fill={COLOR.switchOff} />
      <rect x="10" y="68" width="230" height="118" rx="16" style={{ fill: INK }} />
      <rect x="20" y="78" width="210" height="98" rx="10" fill="none" stroke={STEEL} strokeWidth="3" />
      <rect x="78" y="86" width="94" height="24" rx="4" fill={COLOR.inkDeep} stroke={STEEL} strokeWidth="2" />
      <rect x="82" y="90" width="86" height="16" rx="2" fill={windowFill} />
      <text x="125" y="102.5" textAnchor="middle" fontSize="12" fontWeight="700" letterSpacing="1" style={{ ...TYPE, fill: down && !off ? "#FFFFFF" : INK }}>
        {word}
      </text>
      <text x="32" y="124" style={NEWS} fontSize="10" fontWeight="800" fill={STEEL} letterSpacing="1">
        {t("rideMinutes", lang)}
      </text>
      <text x="146" y="124" style={NEWS} fontSize="10" fontWeight="800" fill={STEEL} letterSpacing="1">
        {t("rideDistance", lang)}
      </text>
      {[...mm, ...ss].map((d, i) => drum([30, 46, 66, 82][i], d, `m${i}`))}
      {drum(146, dd[0], "d0")}
      {drum(162, ".", "dp", 10)}
      {drum(174, dd[1], "d1")}
      <rect x="12" y="164" width="226" height="18" fill={SUN} />
      <g style={{ fill: INK }}>
        {[12, 30, 202, 220].map((x) => (
          <rect key={`a${x}`} x={x} y="164" width="9" height="9" />
        ))}
        {[21, 39, 211, 229].map((x) => (
          <rect key={`b${x}`} x={x} y="173" width="9" height="9" />
        ))}
      </g>
      <text x="125" y="177" textAnchor="middle" fontSize="9.5" fontWeight="700" letterSpacing=".3" style={{ ...TYPE, fill: INK }}>
        {tf("rideRateShort", lang, { rate: RIDE_PAY })}
      </text>
    </svg>
  );
}

// The meter as a model (the owner's own, public/models/taxi-meter.mjs; round 6): the flag down when hired (and folded
// down off duty), the window's word and the drums drawn on its faces. The drawn meter stands in until it arrives.
const METER_FACE = { ink: COLOR.ink, white: "#FFFFFF", steel: STEEL };
function drawWindow(word, fill, ink) {
  return (g, w, h) => {
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    g.fillStyle = ink;
    g.font = `700 ${Math.round(h * 0.56)}px 'Courier Prime', 'Courier New', monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(word, w / 2, h / 2 + 2);
  };
}
function drawDrums(minutes, distance) {
  return (g, w, h) => {
    g.fillStyle = COLOR.inkDeep;
    g.fillRect(0, 0, w, h);
    const cells = [...minutes.slice(0, 2), ":", ...minutes.slice(2), " ", distance[0], ".", distance[1]];
    const cw = w / cells.length;
    g.font = `700 ${Math.round(h * 0.62)}px 'Courier Prime', 'Courier New', monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    cells.forEach((c, i) => {
      if (c === " ") return;
      const x = i * cw;
      if (c !== ":" && c !== ".") {
        g.fillStyle = METER_FACE.white;
        g.fillRect(x + cw * 0.1, h * 0.12, cw * 0.8, h * 0.76);
      }
      g.fillStyle = c === ":" || c === "." ? METER_FACE.white : METER_FACE.ink;
      g.fillText(c, x + cw / 2, h / 2 + 2);
    });
  };
}

export function MeterModel({ hired, off = false, mins = 0, dist = 0, pulling = false, width = 300, lang }) {
  const down = hired || pulling || off;
  const word = t(off ? "rideOffDuty" : down ? "rideHired" : "rideForHire", lang);
  const fill = off ? STEEL : down ? PINK : SUN;
  const ink = down && !off ? METER_FACE.white : METER_FACE.ink;
  const two = (n) => String(n).padStart(2, "0").slice(-2);
  const minutes = `${two(Math.min(99, Math.floor(mins)))}${two(Math.floor((mins % 1) * 60))}`;
  const distance = two(Math.min(99, Math.round(dist * 10)));
  const faces = {
    "window-face": { key: `${word}|${fill}`, w: 512, h: 112, draw: drawWindow(word, fill, ink) },
    "drum-face": { key: `${minutes}|${distance}`, w: 520, h: 80, draw: drawDrums(minutes, distance) },
  };
  return (
    <ModelStage
      asset="own-taxi-meter"
      pose={{ flag: down ? 1 : 0 }}
      faces={faces}
      label={off ? tf("rideMeterOff", lang, { flag: word }) : tf("rideMeter", lang, { flag: word, mins: Math.floor(mins) })}
      className="max-w-full"
      style={{ width, height: Math.round(width * 0.78) }}
      fallback={<Meter hired={hired} off={off} mins={mins} dist={dist} pulling={pulling} width={width} lang={lang} />}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The Docket's quiet line (slot "town.docket"): "A fare waiting at the rank" while today's first fare waits there
// ---------------------------------------------------------------------------------------------------------------

export function RideDocketLine({ lang }) {
  const state = useMinistryState();
  const entries = useDocket();
  const { conversations } = useMinistryConfig();
  const { open, progress } = useRideContext(state);
  const today = dayKey();
  const fares = useMemo(() => faresFor(state, today, open), [state, today, open]);
  // One quiet line at a time over the square (mobile sweep #8): the Docket's own comes first. Only once rides are
  // open (the Docket never mentions them before), with nothing in the car.
  if (entries.length) return null;
  // The chat nudge, while it is due, is the square's one line (src/rpg/conversation/nudge.js).
  if (conversations && chatNudgeDue(state)) return null;
  if (!isPlaying(state) || !ridesOpen(progress) || outOf(state)) return null;
  if (!faresOpen(state, { today, fares }).some((f) => f.n === 1)) return null;
  return (
    <p data-testid="ride-docket-line" className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 self-center rounded-full bg-paper px-3.5 py-1.5 text-sm font-extrabold shadow-lip">
      <span className="eyebrow shrink-0 text-pop-deep">{t("docketOpen", lang)}</span>
      <span className="min-w-0">{t("rideDocket", lang)}</span>
    </p>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The cab rank (slot "town.overlay")
// ---------------------------------------------------------------------------------------------------------------

export function TownRank({ lang }) {
  const state = useMinistryState();
  const { open, progress } = useRideContext(state);
  const playing = isPlaying(state) && ridesOpen(progress);
  const today = dayKey();
  useSettleOld(open);
  const fares = useMemo(() => faresFor(state, today, open), [state, today, open]);
  const waiting = playing ? faresOpen(state, { today, fares }).find((f) => f.n === 1) || null : null;
  const inCar = playing ? outOf(state) : null;
  // Fare 2 waits where fare 1 went: the rank says so rather than "both done" (R-05).
  const away = playing && !waiting && !inCar ? faresOpen(state, { today, fares }).find((f) => f.n === 2) || null : null;
  const done = playing && !waiting && !inCar && faresOpen(state, { today, fares }).length === 0;
  const [open_, setOpen] = useState(null); // "rank" | "log"

  // The sign and bench by the road arch, the passenger under the sign while fare 1 waits, the plate when both are done.
  const placed = useMemo(() => {
    if (!playing) return [];
    const out = [
      { id: "sign", place: PUTTINGTON, spot: "rank", asset: "taxi-rank-sign-f5f39d", height: 2.4, tap: true, params: { color: COLOR.ink, cap: SUN } },
      { id: "bench", place: PUTTINGTON, spot: "rank", nudge: 2, asset: "station-bench-5f56b4", height: 0.9, params: { color: "#8A5A2B", cap: "#8A5A2B" } },
    ];
    const person = waiting ? personByKey(waiting.who) : null;
    if (person?.id) out.push({ id: `fare:${waiting.who}`, place: PUTTINGTON, spot: "rank", nudge: 1, height: 1.7, tap: true, figure: { id: person.id, params: { ...citizenParams(person.id), ...(person.params || {}) } } });
    if (done) out.push({ id: "plate", place: PUTTINGTON, spot: "rank", nudge: 3, height: 0.5, tap: true, params: { color: COLOR.paper, cap: COLOR.ink } });
    return out;
  }, [playing, waiting, done]);
  useEffect(() => setPlaced(SOURCE, placed), [placed]);
  useEffect(() => () => setPlaced(SOURCE, []), []);
  useEffect(() => onPlacedTap((id, from) => from === SOURCE && setOpen(id === "plate" ? "log" : "rank")), []);

  if (!playing || !open_) return null;
  const close = () => setOpen(null);
  return <RankSheet view={open_} fare={waiting} inCar={inCar} away={away} state={state} today={today} onLog={() => setOpen("log")} onRank={() => setOpen("rank")} onClose={close} lang={lang} />;
}

// The passenger speaking at the rank: the counter slip with their photograph (round 6: the meter is the counter, the
// passenger its speaker). `photo` false on a computer, where the photograph stands beside the panel.
function PassengerSlip({ who, text, photo = true, large = false, lang }) {
  const spoken = useSpokenLine(text, who, { say: `ride|${who}|${text}` });
  return <CounterSlip data-testid="ride-slip" body={personByKey(who)?.id || null} name={passengerName(who, lang)} text={text} shown={spoken.shown} onHush={spoken.hush} photo={photo} large={large} />;
}

// A line the rank says itself, beside a small meter: where the passenger is, the return fare, both fares done.
function RankNote({ text, meter }) {
  return (
    <div className="flex items-center gap-3">
      {meter && <span className="flex-none">{meter}</span>}
      <p className="m-0 font-news text-speech italic leading-snug">{text}</p>
    </div>
  );
}

// The log book's key: the red cloth cover in small, beside "Not today".
function LogKey({ onClick, lang }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 items-center gap-2.5 rounded-control px-3 pl-4 text-left" style={{ background: COLOR.bookCloth, color: COLOR.gilt, boxShadow: `inset 6px 0 0 ${COLOR.bookClothDeep}, 0 4px 0 ${COLOR.bookClothLip}` }}>
      <svg aria-hidden="true" width="22" height="28" viewBox="0 0 22 28" className="flex-none">
        <rect x="1" y="1" width="20" height="26" rx="2" fill="none" stroke={COLOR.gilt} strokeWidth="1.5" />
        <path d="M5 9h12M5 13h12M5 17h8" stroke={COLOR.gilt} strokeWidth="1.5" />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-fine font-bold tracking-[0.16em]" style={NEWS}>
          {t("rideLogPlateKind", lang)}
        </span>
        <span className="font-display text-read font-semibold">{t("rideLogOpen", lang)}</span>
      </span>
    </button>
  );
}

// Both fares done: the log book itself, its cover with the gilt nameplate and how many fares it holds.
function LogCover({ count, onClick, lang }) {
  return (
    <button
      type="button"
      data-autofocus
      onClick={onClick}
      className="relative flex h-48 w-full flex-col items-center justify-center gap-2 rounded-control px-5 pl-8"
      style={{ background: COLOR.bookCloth, color: COLOR.gilt, boxShadow: `inset 14px 0 0 ${COLOR.bookClothDeep}, 0 6px 0 ${COLOR.bookClothLip}` }}
    >
      <span className="flex flex-col items-center gap-0.5 rounded-paper border-2 px-5 py-2.5" style={{ borderColor: COLOR.giltRule, outline: `1px solid ${COLOR.giltRule}`, outlineOffset: 3 }}>
        <span className="text-fine font-extrabold tracking-[0.3em]" style={NEWS}>
          {t("rideTown", lang).toUpperCase()}
        </span>
        <span className="text-title font-extrabold leading-none tracking-[0.06em]" style={NEWS}>
          {t("rideLogPlateKind", lang)}
        </span>
        <span className="text-note font-bold tracking-[0.22em]" style={NEWS}>
          {t("rideLogPlateBook", lang)}
        </span>
      </span>
      <span className="font-display text-read font-semibold">{tf(count === 1 ? "rideLogCount_one" : "rideLogCount", lang, { n: count })}</span>
    </button>
  );
}

function RankSheet({ view, fare, inCar, away = null, state, today, onLog, onRank, onClose, lang }) {
  const wide = useWideScreen();
  const [pulling, setPulling] = useState(false);
  const [taken, setTaken] = useState(null);
  const first = !metRides(state) || !(ridesOf(state)?.log || []).length;
  // The flag swings down, then the fare is taken; only a fare actually taken says it will meet you at the car (R-10).
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const pull = () => {
    if (!fare || pulling) return;
    setPulling(true);
    soundFX.playFlag();
    buzz(BUZZ.flag);
    timer.current = setTimeout(() => {
      let took = false;
      updateState((current) => {
        const next = take(current, { today, fare });
        took = Boolean(next);
        return next || current;
      });
      if (took) setTaken(fare);
      else onClose();
    }, 320);
  };
  const done = view === "rank" && !fare && !taken && !inCar && !away;
  const speaker = taken || fare;
  const said = taken ? t(`rideOn_${voiceOf(taken.who)}`, lang) : fare ? (first ? tf("rideHello", lang, { place: placeWords(fare.to, lang) }) : tf("rideTake", lang, { place: placeWords(fare.to, lang) })) : "";
  const meterWidth = wide ? 340 : 300;

  // The meter as the counter: big while a passenger stands at it, small beside the rank's own line otherwise.
  // The first fare's tip, in pen beside the meter with an arrow to the flag; the meter (a model, taller than the
  // drawing was) to its right, so the two never overlap.
  const tip = first && fare && !taken;
  const meter = speaker ? (
    <div className={cn("flex items-center pt-1", tip ? "justify-between gap-1" : "justify-center")}>
      {tip && (
        <p className="relative m-0 min-w-0 flex-1 -rotate-3 text-name font-bold leading-none" style={{ ...HAND, color: PEN }}>
          {t("rideFirstTip", lang)}
          <svg aria-hidden="true" width="56" height="34" viewBox="0 0 70 40" className="mt-1 block">
            <path d="M4 30 C 26 34, 48 26, 62 8" fill="none" stroke={PEN} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M54 8 L63 6 L62 16" fill="none" stroke={PEN} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </p>
      )}
      <MeterModel hired={Boolean(taken)} pulling={pulling} width={tip ? Math.round(meterWidth * 0.66) : meterWidth} lang={lang} />
    </div>
  ) : null;
  // On a computer the meter stands beside the panel, so the panel's line goes without one.
  const note = !speaker && view === "rank" ? <RankNote meter={wide ? null : <MeterModel hired={Boolean(inCar)} off={done} width={150} lang={lang} />} text={inCar ? t("rideWaiting", lang) : away ? tf("rideReturnFare", lang, { place: placeWords(away.from, lang) }) : t("rideBackTomorrowLine", lang)} /> : null;
  const count = fortnight(state, today).length;

  const rank = (
    <>
      {speaker && <PassengerSlip key={`${speaker.who}|${said}`} who={speaker.who} text={said} photo={!wide} large={wide} lang={lang} />}
      {meter}
      {speaker && <p className="sr-only">{tf("rideRate", lang, { rate: RIDE_PAY })}</p>}
      {taken && <p className="m-0 text-center text-read font-bold text-dim">{t("rideDrumsStart", lang)}</p>}
      {/* the passenger's answer, read out as the flag comes down (focus has gone to Close) */}
      <p role="status" className="sr-only">
        {taken ? `${passengerName(taken.who, lang)}: ${said} ${t("rideDrumsStart", lang)}` : ""}
      </p>
      {note}
      {done && <LogCover count={count} onClick={onLog} lang={lang} />}
    </>
  );
  const keys = (
    <div className="mt-auto grid gap-2.5 pt-1">
      {fare && !taken && (
        <>
          {/* A chapter's story drive is in the car (one thing at a time, src/rpg/pastimes/story-drives.js). */}
          {storyDrive(state) ? (
            <p data-testid="drive-car-full" className="m-0 rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">
              {t("drvCarFull", lang)}
            </p>
          ) : (
            <button type="button" data-autofocus onClick={pull} disabled={pulling} className="btn btn-primary">
              {t("ridePull", lang)}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <LogKey onClick={onLog} lang={lang} />
            <button type="button" onClick={onClose} className="btn btn-secondary">
              {t("rideNotNow", lang)}
            </button>
          </div>
        </>
      )}
      {taken && (
        <button type="button" data-autofocus onClick={onClose} autoFocus className="btn btn-primary">
          {t("close", lang)}
        </button>
      )}
      {!fare && !taken && (inCar || away) && <LogKey onClick={onLog} lang={lang} />}
      {!fare && !taken && (
        <button type="button" onClick={onClose} className="btn btn-secondary">
          {t("close", lang)}
        </button>
      )}
    </div>
  );
  const title = t(view === "log" ? "rideLogTitle" : "rideRank", lang);

  if (wide && view === "log")
    return (
      <DeskStage open onClose={onClose} title={title} lang={lang} testid="ride-rank" width={560}>
        <section className="flex flex-col gap-4 rounded-sheet bg-paper p-6">
          <div className="flex items-center gap-3">
            <BackKey onClick={onRank} lang={lang} />
            <h2 className="m-0 font-display text-title font-bold">{title}</h2>
          </div>
          <LogBook state={state} today={today} lang={lang} />
        </section>
      </DeskStage>
    );
  if (wide)
    return (
      <DeskPanel
        open
        onClose={onClose}
        title={title}
        lang={lang}
        testid="ride-rank"
        panelWidth={440}
        left={speaker ? <SpeakerPortrait body={personByKey(speaker.who)?.id || null} name={passengerName(speaker.who, lang)} place={title} /> : <MeterModel hired={Boolean(inCar)} off={done} width={380} lang={lang} />}
        panel={
          <>
            <DeskPanelHead title={title} />
            {rank}
            {keys}
          </>
        }
      />
    );
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.6)" }} />
        <Dialog.Content data-testid="ride-rank" aria-describedby={undefined} onOpenAutoFocus={focusMainAction} className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[92vh] max-w-[460px] flex-col gap-3.5 [&>*]:shrink-0 overflow-y-auto rounded-t-sheet bg-paper px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink outline-none">
          <div className="flex items-center justify-between gap-3">
            {view === "log" && <BackKey onClick={onRank} lang={lang} />}
            <Dialog.Title className="m-0 flex-1 font-display text-title font-bold">{title}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
          </div>
          {view === "log" ? <LogBook state={state} today={today} lang={lang} /> : rank}
          {view === "rank" && keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function BackKey({ onClick, lang }) {
  return (
    <button type="button" onClick={onClick} aria-label={t("rideBackToRank", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
      <ChevronLeft className="h-6 w-6" strokeWidth={2.8} />
    </button>
  );
}

// The taxi log book, opened: two weeks of rides on ruled pages inside the red cloth cover, a ribbon to mark the place,
// each remark in the passenger's own hand.
export function LogBook({ state, today, lang }) {
  const rows = fortnight(state, today).slice().reverse();
  return (
    <section data-testid="ride-log" className="relative rounded-control py-3 pl-6 pr-3" style={{ background: COLOR.bookCloth, boxShadow: `inset 10px 0 0 ${COLOR.bookClothDeep}, 0 6px 0 ${COLOR.bookClothLip}` }}>
      <div
        className="relative overflow-hidden rounded-paper bg-letter py-3.5 pl-10 pr-3.5"
        style={{ backgroundImage: `linear-gradient(90deg, transparent 30px, ${COLOR.tint.blush} 30px 31.5px, transparent 31.5px), repeating-linear-gradient(180deg, transparent 0 47px, ${COLOR.ruled} 47px 48px)` }}
      >
        <p className="m-0 pb-1.5 text-fine font-extrabold uppercase tracking-[0.08em] text-dim" style={NEWS}>
          {t("rideLogCols", lang)}
        </p>
        {rows.length === 0 && (
          <p className="m-0 text-read" style={NEWS}>
            {t("rideLogEmpty", lang)}
          </p>
        )}
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((entry) => (
            <li key={entry.id} className="flex flex-col pt-1">
              <span className="text-note font-bold leading-5" style={NEWS}>
                {entry.id.slice(8, 10)}/{entry.id.slice(5, 7)} · {passengerName(entry.who, lang)} · {placeWords(entry.from, lang)} → {placeWords(entry.to, lang)}
              </span>
              <span className="text-[21px] leading-7" style={{ ...HAND, color: PEN }}>
                {t(`rideRemark_${entry.remark}`, lang)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {/* the ribbon, in the page margin, after the page so it lies on top */}
      <span aria-hidden="true" className="absolute -top-1.5 left-8 h-16 w-3" style={{ background: SUN, clipPath: "polygon(0 0,100% 0,100% 100%,50% 86%,0 100%)" }} />
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// On the map (slot "world.overlay"): the meter, the passenger's words, arriving
// ---------------------------------------------------------------------------------------------------------------

export function MapRide({ errands, near, looking, lang }) {
  const state = useMinistryState();
  const { world, open, progress } = useRideContext(state);
  const playing = isPlaying(state) && ridesOpen(progress);
  const today = dayKey();
  useSettleOld(open);
  useLive();
  const out = playing ? outOf(state) : null;
  const nearRef = useRef(near);
  nearRef.current = near;
  const fares = useMemo(() => faresFor(state, today, open), [state, today, open]);
  // The return fare, waiting where fare 1 went: offered on the map's card when the car is there and nothing is aboard.
  const ret = playing && !out ? faresOpen(state, { today, fares }).find((f) => f.n === 2) || null : null;
  // Checked now and then, since the Welcome Gate's yard is by distance and nothing redraws while the car creeps up (R-08).
  const [retHere, setRetHere] = useState(false);
  const retFrom = ret?.from || null;
  useEffect(() => {
    if (!retFrom || !errands) {
      setRetHere(false);
      return undefined;
    }
    const check = () => setRetHere(isAt(retFrom, { near: nearRef.current, at: errands.motion?.(), errands }));
    check();
    const id = setInterval(check, 500);
    return () => clearInterval(id);
  }, [retFrom, errands, near]);

  useEffect(() => {
    if (!out && !retHere) return undefined;
    return fillSlot("world.card", { id: "ministry-rides", Component: RideCard });
  }, [Boolean(out), retHere]);
  useEffect(() => {
    if (!live.arrived) return undefined;
    return fillSlot("world.moment", { id: "ministry-rides", Component: RideArrived });
  }, [Boolean(live.arrived)]);  
  useEffect(() => () => bump({ arrived: null, reply: null, said: null, jolted: false }), []);

  // Each frame while a fare is aboard: the time, the jostle, the scenic wish, the words, and arriving.
  const m = useRef({ last: null, jostle: 0, secs: 0, worst: 0, saved: 0, start: null, end: null, wish: null, wishAt: null, scenic: false, said: 0, sinceSaid: 0, asked: false, helped: false, dist: 0 });
  const [, setShown] = useState(0); // the meter's drums, now and then
  // What the tick reads fresh each frame (it outlives the render it started in; R-09).
  const ctx = useRef({ open, lang, world });
  ctx.current = { open, lang, world };
  useEffect(() => {
    if (!out || !errands) return undefined;
    const r = m.current;
    bump({ jolted: (out.worst || 0) > 0 });
    Object.assign(r, { last: null, jostle: 0, secs: 0, worst: 0, saved: 0, start: errands.motion(), end: null, wish: out.wish || null, wishAt: null, scenic: false, said: 0, sinceSaid: 12, asked: false, helped: false, dist: 0, level: 0 });
    r.grass = grassJostle(levelsOf(getSave()));
    // The Driving knack settles a jostle faster.
    r.knack = trackOf(getState().ledger, "driving").step;
    const target = targetOf(out.to, world);
    r.end = target ? errands.whereIs(target) : null;
    // The Pirate Captain's wish is the Duckway, any of its bridges; everyone else's is dealt once from the greens on
    // the way.
    if (out.who === PIRATE && !r.wish) {
      r.wish = WISH_DUCKWAY;
      updateState((current) => drove(current, { wish: r.wish }));
    }
    if (!r.wish && r.start && r.end) {
      // A back place stands at the green it shares (the map places it there), so one entry a green: passing the green
      // passes both, and two entries for one green would crowd the others out of the wish's three.
      const greens = new Set();
      const stops = placesFrom(world)
        .filter((p) => p.kind === "poi" && !String(p.id).startsWith(`${out.to}:`))
        .filter((p) => !greens.has(greenIdOf(p.id)) && greens.add(greenIdOf(p.id)))
        .map((p) => ({ id: p.id, ...(errands.whereIs(p) || {}) }))
        .filter((p) => Number.isFinite(p.x));
      r.wish = wishFor({ day: ridesOf(state).day, n: out.n, from: r.start, to: r.end, stops });
      if (r.wish) updateState((current) => drove(current, { wish: r.wish }));
    }
    // Where the wish is: one place, or (the Duckway) each of its bridges.
    const wishPlaces = () => {
      if (!r.wish) return null;
      if (r.wish === WISH_DUCKWAY) {
        const bridges = (errands.waterStops?.() || []).filter((stop) => stop.water === "duckway" && stop.kind === "bridge").map((stop) => stop.park);
        return bridges.length ? bridges : null;
      }
      const one = errands.whereIs({ kind: "poi", id: r.wish });
      return one ? [one] : null;
    };
    r.wishAt = wishPlaces();
    const voice = voiceOf(out.who);
    if (r.wish) bump({ said: { who: out.who, text: tf(`rideWish_${voice}`, ctx.current.lang, { place: wishWords(r.wish, ctx.current.lang) }) } });
    let raf = 0;
    let prev = performance.now();
    const flush = () => {
      if (!r.secs && !r.worst && !r.scenic) return;
      const patch = { secs: r.secs, worst: r.worst, scenic: r.scenic };
      r.secs = 0;
      r.saved = 0;
      updateState((current) => drove(current, patch));
    };
    const tick = (now) => {
      const dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      const at = errands.motion();
      if (at) {
        const was = r.last;
        const turn = was ? Math.atan2(Math.sin(at.heading - was.heading), Math.cos(at.heading - was.heading)) / Math.max(dt, 1e-3) : 0;
        const braking = was ? Math.max(0, (was.speed - at.speed) / Math.max(dt, 1e-3)) : 0;
        r.jostle = jostleNext(r.jostle, { dt, lateral: at.speed * turn, braking, offRoad: at.offRoad, speed: at.speed, auto: at.auto && at.gentle, grass: r.grass, knack: r.knack });
        const lv = levelOf(r.jostle);
        r.level = lv;
        if (lv > r.worst) bump({ jolted: true });
        // The distance drum: the way actually driven (world units are about metres).
        if (was) r.dist += Math.min(40 * dt + 1, Math.hypot(at.x - was.x, at.z - was.z));
        // A target the map could not place at the start (the province's greens not yet there): tried again.
        if (!r.end) {
          const target = targetOf(out.to, ctx.current.world);
          r.end = target ? errands.whereIs(target) : null;
        }
        r.worst = Math.max(r.worst, lv);
        if (notDrivenByHand(at, was, dt)) r.helped = true;
        if (at.speed > 0.5 || at.auto) r.secs += dt;
        // Scenic: passing the wish while smooth, driving yourself ("Drive me there" goes the plain way).
        if (r.wishAt && !r.helped && !r.scenic && r.worst === 0 && r.wishAt.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < SCENIC_REACH)) r.scenic = true;
        // The words on the way: three, a while apart; the question once, half-way.
        if (at.speed > 0.5) r.sinceSaid += dt;
        if (!r.asked && along({ start: r.start, at, end: r.end }) >= 0.5) {
          r.asked = true;
          bump({ reply: { who: out.who, voice } });
        } else if (r.said < 3 && r.sinceSaid > 22 && !live.reply) {
          r.said += 1;
          r.sinceSaid = 0;
          bump({ said: { who: out.who, text: t(`rideSay_${voice}_${r.said}`, ctx.current.lang) } });
        }
        r.last = at;
        r.saved += dt;
        if (r.saved > 3) {
          flush();
          setShown((n) => n + 1);
        }
        if (at.speed < 3 && !live.arrived && isAt(out.to, { near: nearRef.current, at, errands })) {
          flush();
          setDown(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      flush();
    };
  }, [out?.n, out?.who, errands]);  
  // Setting down (arriving, or "Let them out here"): the remark, the pay, the facts, and the moment card.
  // Read fresh each time: the day and the open provinces may have moved since the render (R-09).
  const setDown = (early) => {
    const { open: openNow } = ctx.current;
    const car = getChosenCar();
    const result = settle((current) => {
      const rides = ridesOf(current);
      return rides?.out ? arrive(current, { today: rides.day || dayKey(), car, early, fares: faresFor(current, rides.day || dayKey(), openNow) }) : null;
    });
    if (!result) return;
    soundFX.playPaper("stamp");
    buzz(BUZZ.pin);
    // The return fare is offered on the spot only when the passenger was set down where it waits (R-06).
    const day = dayKey();
    const after = getState();
    const ret2 = !early && result.entries[0].id === `${day}.1` ? faresOpen(after, { today: day, fares: faresFor(after, day, openNow) }).find((f) => f.n === 2) || null : null;
    bump({ arrived: { ...result, early, next: ret2 }, reply: null, said: null });
  };
  live.setDown = setDown;
  live.ret = ret;

  if (!out || !errands || looking) return null;
  const mins = (outOf(state)?.secs || 0) / 60;
  // The meter alone on the map, under the top bar's left keys: the words and the way are on the card, so the road
  // and the car stay clear.
  return (
    <div className="pointer-events-none fixed left-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+9.25rem)] z-hud" data-testid="ride-meter">
      {/* The map keeps the drawn meter: a second live 3D view over the map's own would cost a phone too much. */}
      <Meter hired mins={mins + m.current.secs / 60} dist={m.current.dist / 1000} width={160} lang={lang} />
    </div>
  );
}

// The ride's card on the map (slot "world.card"): who, where, "Drive me there", the question's two answers, letting
// them out; or, with nothing aboard, the return fare waiting here.
// Everything a passenger has said aloud: each line once. On a phone the card goes while the player drives or looks at
// the map and comes back as a new one, which shows the line whole and quietly rather than saying it again. Marked once
// the card showing it is on screen (an effect), so a render React throws away claims nothing.
const saidAloud = new WeakSet();

// What the passenger is saying, in one live region that is always there (R-16), aloud the first time it shows.
function PassengerLine({ who, text, saying }) {
  const aloud = useMemo(() => Boolean(saying) && !saidAloud.has(saying), [saying]);
  useEffect(() => {
    if (saying) saidAloud.add(saying);
  }, [saying]);
  return <Said live who={who} text={text} say={saying} active={aloud} className={saying ? "m-0 rounded-[16px_16px_16px_4px] bg-white px-3.5 py-2.5 text-read font-bold leading-snug" : "sr-only"} />;
}

function RideCard({ errands, world, lang }) {
  const state = useMinistryState();
  useLive();
  const out = outOf(state);
  if (!out) {
    const ret = live.ret;
    if (!ret) return null;
    const takeIt = () => {
      updateState((current) => take(current, { today: dayKey(), fare: ret }) || current);
      soundFX.playFlag();
      buzz(BUZZ.flag);
    };
    return (
      <section data-testid="ride-card" className="flex flex-col gap-3">
        <span className="flex items-baseline justify-between gap-3">
          <b className="font-display text-title font-bold">{passengerName(ret.who, lang)}</b>
          <span className="text-note font-extrabold text-dim">{tf("rideFare", lang, { n: 2 })}</span>
        </span>
        <p className="m-0 text-read font-bold">{tf("rideReturnFare", lang, { place: placeWords(ret.from, lang) })}</p>
        <button type="button" onClick={takeIt} className="btn btn-primary">
          {t("rideTakeReturn", lang)}
        </button>
      </section>
    );
  }
  const reply = live.reply;
  const saying = reply || live.said;
  const drive = () => {
    const target = targetOf(out.to, world);
    if (target) errands.drive(target, { gentle: true });
  };
  const answer = () => bump({ reply: null, said: null });
  const jolted = live.jolted || out.worst > 0;
  return (
    <section data-testid="ride-card" className="flex flex-col gap-3">
      <span className="flex items-baseline justify-between gap-3">
        <b className="font-display text-title font-bold">{passengerName(out.who, lang)}</b>
        <span className="text-note font-extrabold text-dim">{tf("rideFare", lang, { n: out.n })}</span>
      </span>
      <span className="-mt-1 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-white px-3 py-1 text-note font-extrabold text-ink">{tf("rideTo", lang, { place: placeWords(out.to, lang) })}</span>
        <span className={`rounded-full px-3 py-1 text-note font-extrabold ${jolted ? "bg-[#FFE3EC] text-[#8A1C40]" : "bg-tint-mint text-turf-dark"}`}>{t(jolted ? "rideJolted" : "rideSmooth", lang)}</span>
      </span>
      {/* One live region, always there, so each new thing they say is read out (R-16), and said aloud in their voice. */}
      <PassengerLine who={out.who} text={reply ? t(`rideAsk_${reply.voice}`, lang) : live.said?.text || ""} saying={saying} />
      {reply ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={answer} className="btn btn-secondary">
              {t(`rideYes_${reply.voice}`, lang)}
            </button>
            <button type="button" onClick={answer} className="btn btn-secondary">
              {t(`rideNo_${reply.voice}`, lang)}
            </button>
          </div>
        </>
      ) : (
        <>
          <button type="button" onClick={drive} className="btn btn-primary">
            <Navigation aria-hidden="true" size={20} strokeWidth={2.6} className="fill-current" />
            {t("rideDriveMe", lang)}
          </button>
          <span className="-mt-1 text-center text-note font-bold text-dim">{t("rideHelped", lang)}</span>
          <button type="button" onClick={() => live.setDown?.(true)} className="btn btn-secondary">
            {t("rideLetOut", lang)}
          </button>
        </>
      )}
    </section>
  );
}

// Set down (slot "world.moment"): the log book's new line in the passenger's hand, the warmth, the pay, and the return
// fare when it is right here.
function RideArrived({ lang }) {
  useLive();
  const a = live.arrived;
  if (!a) return null;
  const close = () => bump({ arrived: null });
  const takeNext = () => {
    if (a.next) updateState((current) => take(current, { today: dayKey(), fare: a.next }) || current);
    bump({ arrived: null });
  };
  return (
    <section data-testid="ride-arrived" className="flex flex-col gap-3">
      <p className="m-0 text-note font-extrabold uppercase tracking-[0.08em] text-dim">{t("rideLogTitle", lang)}</p>
      {a.entries.map((entry) => (
        <div key={entry.id} className="flex flex-col">
          <span className="text-note font-bold" style={NEWS}>
            {passengerName(entry.who, lang)} · {placeWords(entry.from, lang)} → {placeWords(entry.to, lang)}
          </span>
          <span className="text-key leading-tight" style={{ ...HAND, color: PEN }}>
            {a.early ? t("rideEarly", lang) : t(`rideRemark_${entry.remark}`, lang)}
          </span>
        </div>
      ))}
      <p className="m-0 flex items-center gap-2 text-read font-bold text-[#8A1C40]">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21 C 4 15, 2 11, 2 8 a5 5 0 0 1 10 -1 a5 5 0 0 1 10 1 c0 3 -2 7 -10 13 z" fill={PINK} />
        </svg>
        {tf("rideWarm", lang, { name: passengerName(a.entries[0].who, lang) })}
      </p>
      {a.entries.length > 1 && <p className="m-0 text-note font-bold text-dim">{tf("rideFriend", lang, { name: passengerName(a.entries[1].who, lang) })}</p>}
      {a.coins > 0 && <p className="m-0 text-read font-extrabold">{tf("ridePays", lang, { coins: a.coins })}</p>}
      {a.parts > 0 && <p className="m-0 text-note font-bold text-dim">{t("ridePart", lang)}</p>}
      {a.next && (
        <button type="button" data-main onClick={takeNext} className="btn btn-primary">
          {t("rideTakeReturn", lang)}
        </button>
      )}
      <button type="button" data-main={a.next ? undefined : true} onClick={close} className={a.next ? "btn btn-secondary" : "btn btn-primary"}>
        {t("close", lang)}
      </button>
    </section>
  );
}

// For scripted checks on a development server only (as window.ministryDeliveries): the record and the facts.
if (import.meta.env?.DEV && devConsole()) {
  import("@/lib/facts").then(({ reportFact }) => {
    window.ministryRides = { getState, updateState, reportFact, take, faresOn, bump, tap: (id) => import("@/lib/placed").then((m) => m.tapPlaced(SOURCE, id)) };
  });
}
