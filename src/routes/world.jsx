import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { districtFor, entryGate } from "@/game/district-layout";
import { CarFront, ChevronLeft, CircleDot, Crown, Flag, Home, Lock, Map as MapIcon, Minus, Plus, RotateCw, SlidersHorizontal, Star } from "lucide-react";
import { toast } from "sonner";
import { BackLink } from "@/components/game/ui";
import SettingsSheet from "@/components/game/SettingsSheet";
import { weatherLabel, weatherOn } from "@/weather/weather";
import { waterOfStop } from "@/lib/waters";
import { dayKey } from "@/lib/save";
import WorldViewport from "@/components/game/WorldViewport";
import { FINISH_LABEL } from "@/components/game/world/BossFinishes";
import CoachRide from "@/components/game/world/CoachRide";
import CrownPennant from "@/components/game/world/CrownPennant";
import GarageDialog from "@/components/game/world/GarageDialog";
import Legation from "@/components/game/world/Legation";
import RoadSignPeek from "@/components/game/world/RoadSignPeek";
import { ArrivedCard, DistrictCard, DrivingCard, FastTravelCard, HoleCard, LockedCard, NextCard, OutsideCard, TownCard } from "@/components/game/world/cards";
import { canVisit, visitPrompt } from "@/lib/district-visits";
import { ROMAN, Stars, arrivalDay, poiLine } from "@/components/game/world/parts";
import { CARS, carById, carStatus, finishedCar, garageFinishOpen, garagePartsOpen, motorPoolStats, firstDayOf, useChosenCar } from "@/lib/garage";
import { decalById, paintById, trimById } from "@/lib/cosmetics";
import { BALLS_PER_PROVINCE } from "@/game/overworld-ground";
import { t, tf } from "@/lib/i18n";
import { ballFoundLine, collectBall, useLostBalls } from "@/lib/lost-balls";
import { ballPrizesAt } from "@/economy/prizes";
import { soundFX } from "@/lib/sound";
import { momentOf, stageFor } from "@/lib/cinema";
import { signFor } from "@/lib/province-mottos";
import { Announce, TitleCard } from "@/design/cinema";
import { usePuttlandiaSession } from "@/lib/player-session";
import { useSave } from "@/lib/player-store";
import { ministryCarKeys } from "@/lib/ministry-record";
import { BOSS_PAR, BOSS_STARS, HUB, POIS_PER_PROVINCE, arrivalLines, holeInPlay, mapOf, nextPoi, reachOf, worldState } from "@/lib/world";
import { useHoleJob, warmHoles } from "@/lib/hole-service";
import { MAX_TIER, tierRecord } from "@/lib/world-progress";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { coinsForResult } from "@/lib/game-data/economy";
import { useWorldExtras } from "@/lib/world-register";
import { hasArrived, nextMonth } from "@/lib/province-kit";
import { useWorldProgress } from "@/lib/world-store";
import { cn } from "@/lib/utils";
import { useAdsConfig } from "@/lib/ads";
import { usePageStopped } from "@/lib/player-store";
import { usePapers } from "@/lib/use-papers";
import { useCurtainVeil } from "@/design/hooks";
import { Slot, useSlot } from "@/lib/slots";
import { DockPanel, PILL_DOCK, TopBar } from "@/design/hud";
import { useHudFade, useSettled } from "@/design/hud-fade";
import { useWideScreen } from "@/design/desk";
import { Pill, Readout } from "@/design/primitives";
import { COLOR } from "@/design/tokens";
import { useSceneHeld } from "@/lib/scene-hold";
import { useSettingsReturn } from "@/lib/settings-return";
import { useBorderView } from "@/lib/border-view";

// The map of Puttlandia: Puttington in the middle, the provinces round it, a hole beside every flag, and
// the player's car to drive between them. The map is drawn by three.js (src/game/overworld.js); this
// screen is the signs over it and the card at the bottom, which says what the car has pulled up beside.
// One gold button at a time: play this hole, enter the town, or drive to the next hole. The buttons down
// the right-hand side work the camera: let go of the car to look round the map, turn the view, zoom.
// While a layer has the screen (fishing, the postcard camera at the Mere) the map's signs step aside with its top bar.
const NO_SIGNS = [];

export const Route = createFileRoute("/world")({
  // `drive`: a hole to set off for as soon as the map is ready (the main menu's "Drive there").
  // `drive`: a hole to set off for. `from`: the district the player has just walked out of (docs/fast-travel.md).
  // `at`: the hole the player has just played, the car set down beside it (docs/map-next.md).
  // `look`: a province to open fast travel on, as "See it on the map" asks (docs/milestones-review.md, M3).
  validateSearch: (search) => ({
    ...(typeof search.drive === "string" && /^[\w:-]{1,80}$/.test(search.drive) ? { drive: search.drive } : {}),
    ...(typeof search.from === "string" && /^[\w-]{1,80}$/.test(search.from) ? { from: search.from } : {}),
    ...(typeof search.at === "string" && /^[\w:-]{1,80}$/.test(search.at) ? { at: search.at } : {}),
    ...(typeof search.look === "string" && /^[\w-]{1,80}$/.test(search.look) ? { look: search.look } : {}),
  }),
  head: () => ({ meta: [{ title: "The Provinces: Puttlandia" }] }),
  component: WorldScreen,
});

// Which provinces the delegation's coach has carried the car to (this device only): when a road reaches one,
// the coach is retired and the player is told once.
const COACH_KEY = "puttlandia_coach_served";
// Which welcomed provinces' admission the player has been told of (this device only).
const ADMITTED_KEY = "puttlandia_admitted_told";
// Which championships' pennants have come up on this device's map.
const RAISED_KEY = "puttlandia_boss_raised";
// Where the car was left, so coming back from a hole puts it back beside that hole. This visit only.
// (v2: the map was redrawn at twice the scale, so a spot saved before then is somewhere else now.)
const PARKED_KEY = "puttlandia_car_at_v2";
// The next-hole card folded away by hand on a phone stays folded, stopped or not, until it is opened again. Kept in
// memory for this visit to the game only (nothing on the device).
let tuckedByHand = false;

// The word under a map control. The control already carries its full name for screen readers, so this is for the eye.
//   plain   inside a white group, which is its own background
function Caption({ text, lang, plain = false }) {
  return (
    // On a computer a key and its name keep more room from the next pair (owner, 2026-11-16: breathing room).
    <span aria-hidden="true" className={cn("-mt-1 whitespace-nowrap rounded-full px-1.5 text-fine font-extrabold leading-tight", !plain && "bg-paper/95 md:mb-2.5")}>
      {t(text, lang)}
    </span>
  );
}

function parkedAt() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(PARKED_KEY) || "null");
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) return { x: saved.x, z: saved.z, heading: Number(saved.heading) || 0 };
  } catch {
    // Nothing saved, or storage is off: the car starts at the town gate.
  }
  return undefined;
}

function WorldScreen() {
  const { lang, accessibility, profile } = usePuttlandiaSession();
  const progress = useWorldProgress();
  const adsConfig = useAdsConfig();
  const { extras } = useWorldExtras();
  const engineRef = useRef(null);
  // The date decides which seasonal fair is on. One reading per visit, in UTC, the same on server and client.
  const now = useMemo(() => new Date(), []);

  const papers = usePapers();
  const state = useMemo(() => worldState(progress, { now, extras, papers }), [progress, now, extras, papers]);
  const world = useMemo(() => mapOf(state), [state]);
  // Every province that has arrived at the Border Crossing, newest first: its delegation lives at the Legation.
  const delegations = useMemo(
    () =>
      // Built-in provinces arriving by the calendar and approved terrain alike (`arrivalLines`).
      arrivalLines(extras)
        .filter((line) => hasArrived(line.month, now))
        .map((line) => ({ id: line.key, province: line.id, name: line.name, month: line.month, visiting: !hasArrived(nextMonth(line.month), now) }))
        .reverse(),
    [extras, now]
  );

  const [status, setStatus] = useState("loading");
  // Whether the loading curtain is still up. The screen's own buttons and cards wait for it to go: mounted
  // (so they can be measured) but invisible, then they fade in over the scene.
  const { covered, setCovered, veil } = useCurtainVeil();
  const [moved, setMoved] = useState(false);
  const [near, setNear] = useState(null); // what the car is beside: { kind: "poi", id } | { kind: "town" } | { kind: "district", id } | null
  const [dismissedVisit, setDismissedVisit] = useState(null); // the miniature whose visit prompt was put off
  const [driving, setDriving] = useState(null); // where the car is taking itself, if it is
  const [gateFor, setGateFor] = useState(null); // the locked province whose gate was tapped or bumped
  const [tierChoice, setTierChoice] = useState(null);
  // Which of the green's two holes the card shows (owner, 2026-11-24): "front", "back", or null for the one the map
  // suggests. `wantedBack`: a back hole the car was sent to (from the menu, a result, the next-hole card), so the card
  // opens on it when the car pulls up at its green.
  const [sideChoice, setSideChoice] = useState(null);
  const [wantedBack, setWantedBack] = useState(null);
  const [garageOpen, setGarageOpen] = useState(false);
  const [legationOpen, setLegationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Back from a page opened in Settings opens Settings again (src/lib/settings-return.js).
  useSettingsReturn(setSettingsOpen);
  const [looking, setLooking] = useState(false); // the camera has let go of the car
  const [peek, setPeek] = useState(null); // fast travel: the stop being looked at ("town" or a province's id)
  const [assets, setAssets] = useState(null);
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    setTouch(typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  }, []);

  // The car: the one chosen, if it has been earned; otherwise the hatchback everyone is issued.
  const chosenCar = useChosenCar();
  // Lost balls: what has been found today, and in all.
  const lostBalls = useLostBalls();
  // Today's weather (src/weather/weather.js): one system for the whole nation, the same as Puttington's.
  const weather = useMemo(() => weatherOn(lostBalls.day || dayKey()), [lostBalls.day]);
  const ballsRef = useRef(lostBalls);
  ballsRef.current = lostBalls;
  // Cars an optional layer's second key has issued (Ministry Permits, step 3.5), kept in the save.
  const liveSave = useSave();
  const issuedKey = ministryCarKeys(liveSave).join("|");
  const firstDay = firstDayOf(liveSave);
  const stats = useMemo(() => motorPoolStats(progress, { balls: lostBalls.total, issued: issuedKey ? issuedKey.split("|") : [], firstDay }), [progress, lostBalls.total, issuedKey, firstDay]);
  // Its paint (stage 2), decal and trim: the ones the player has on, or the car's own colours.
  const paintId = profile?.equipped_car_paint || "";
  const decalId = profile?.equipped_car_decal || "";
  const trimId = profile?.equipped_car_trim || "";
  const car = useMemo(() => {
    const chosen = carById(chosenCar);
    const driven = chosen && carStatus(chosen, stats, POIS_PER_PROVINCE).unlocked ? chosen : CARS[0];
    const parts = garagePartsOpen(dayKey());
    return finishedCar(driven, { paint: garageFinishOpen(dayKey(), driven) ? paintById(paintId) : null, decal: parts ? decalById(decalId) : null, trim: parts ? trimById(trimId) : null });
  }, [chosenCar, stats, paintId, decalId, trimId]);
  const start = useMemo(() => (typeof window === "undefined" ? undefined : parkedAt()), []);
  const park = () => {
    const at = engineRef.current?.getState().car;
    if (!at) return;
    try {
      window.sessionStorage.setItem(PARKED_KEY, JSON.stringify({ x: at.x, z: at.z, heading: at.heading }));
    } catch {
      // Not saved: the car will be at the town gate next time.
    }
  };

  // Every green on the map: a province's three holes, then its championship.
  const allPois = useMemo(() => state.provinces.flatMap((entry) => [...entry.pois, entry.boss].map((poi) => ({ poi, province: entry }))), [state]);
  const suggested = useMemo(() => nextPoi(state), [state]);
  // The hole the car is beside (while looking round, the card is fast travel's instead).
  const beside = !looking && near?.kind === "poi" ? allPois.find((entry) => entry.poi.id === near.id) : null;
  const province = beside?.province || null;
  // The map's greens are the front holes; the back hole at a green is the place three on (src/lib/world.js, `greenOf`).
  const backHole = beside && !beside.poi.boss ? province.pois.find((other) => other.sharesGreen === beside.poi.id) || null : null;
  const backOpen = backHole?.state === "open";
  const side = !backOpen ? "front" : sideChoice || (holeInPlay(beside.poi, backHole, { wanted: wantedBack?.id, suggested: suggested?.id }) === backHole ? "back" : "front");
  const poi = (side === "back" ? backHole : beside?.poi) || null;
  // The tier to play: the highest open (Encore, once open here), or the one chosen on the strip.
  const topTier = poi ? (poi.encore > MAX_TIER ? poi.encore : poi.tier) : 1;
  const chosenTier = looking ? null : tierChoice;
  const tier = poi ? (chosenTier && (chosenTier <= poi.tier || chosenTier === poi.encore) ? chosenTier : topTier) : 1;
  const playable = Boolean(poi && poi.state === "open");
  const gate = gateFor ? state.provinces.find((entry) => entry.id === gateFor && entry.state === "locked") : null;
  // A walkable district beside the car offers itself on the card (`visitPrompt`); from afar, fast travel goes in.
  const visiting = looking ? null : visitPrompt(near, dismissedVisit, state.provinces);

  // The hole itself (its name and par) takes the generator a moment: worked out after the card has drawn.
  // Made in the hole worker (src/lib/hole-service.js), so driving past signs never stalls the car.
  const poiId = playable ? poi.id : null;
  const hole = useHoleJob(poiId ? { kind: "world", poi: poiId, tier, now: now.getTime() } : null) || null;
  // Once the map has settled: the open holes the player is most likely to drive to, made in the background,
  // the suggested one first.
  const warmList = useMemo(() => {
    const open = state.provinces.filter((entry) => entry.state === "open").flatMap((entry) => entry.pois.filter((spot) => spot.state === "open"));
    const ordered = suggested ? [suggested, ...open.filter((spot) => spot.id !== suggested.id)] : open;
    // Each at the tier its card opens on: the Encore, where one is open (it is not in the book, so it takes longest).
    return ordered.slice(0, 6).map((spot) => ({ kind: "world", poi: spot.id, tier: spot.encore > MAX_TIER ? spot.encore : spot.tier, now: now.getTime() }));
  }, [state, suggested, now]);
  useEffect(() => (status === "ready" ? warmHoles(warmList, { delay: 2000 }) : undefined), [status, warmList]);

  // The card covers the bottom of the map, so the engine is told how tall it is and keeps the car in the
  // middle of what is left above it.
  // On a computer the card floats in the bottom left corner instead and covers none of the road (`floating`).
  const cardRef = useRef(null);
  // The card as an element in state too, so the measuring below starts again whenever it is mounted afresh (a layer
  // clearing the screen, boating or fishing, takes it away and brings it back; adversarial review, 2026-11-30).
  const [cardEl, setCardEl] = useState(null);
  const takeCard = useCallback((el) => {
    cardRef.current = el;
    setCardEl(el);
  }, []);
  const floating = useRef(false);
  // How far up from the bottom of the screen the card reaches (its top edge), for what stands just above it on a phone:
  // the camera keys, the roadside sign tucked behind it, and a layer's keys (`--world-card-top`).
  const [cardTop, setCardTop] = useState(0);
  const ready = status === "ready";
  useEffect(() => {
    if (!ready) return undefined;
    if (!cardEl) {
      // No card on screen: nothing covers the road.
      setCardTop(0);
      engineRef.current?.setInset(0);
      return undefined;
    }
    // From the card's top edge down: the pill stands off the bottom edge, and covers the road under it all the same.
    const tell = () => {
      if (!cardEl.isConnected) return;
      const top = Math.max(0, Math.round(window.innerHeight - cardEl.getBoundingClientRect().top));
      setCardTop(top);
      engineRef.current?.setInset(floating.current ? 0 : top);
    };
    tell();
    if (typeof ResizeObserver !== "function") return undefined;
    const observer = new ResizeObserver(tell);
    observer.observe(cardEl);
    return () => observer.disconnect();
  }, [ready, cardEl]);

  // Paused too while the page must be loaded again (src/components/game/NewerSaveNotice.jsx): the notice covers the
  // screen, but the driving keys are heard by the window, and a ball found under it would be kept for the wrong player.
  const stopped = usePageStopped();
  // A moment drawing a model of its own holds the map on its last frame (src/lib/scene-hold.js).
  const held = useSceneHeld();
  useEffect(() => {
    engineRef.current?.setPaused(garageOpen || Boolean(stopped) || held);
  }, [garageOpen, stopped, held]);
  // The Welcome Gate as this player sees it: the spare bicycle by the gatehouse, Peregrine at the gate (border-view.js).
  const gateView = useBorderView();
  useEffect(() => {
    if (ready) engineRef.current?.setBorderView?.(gateView);
  }, [ready, gateView]);

  const langRef = useRef(lang);
  langRef.current = lang;
  // The roadside sign as the car drives into a place (moment 12, docs/cinema.md): the engine says which place, after
  // the car has been inside it a moment (src/game/overworld/border-watch.js); the sign stands about 2.5 s. One moment
  // at a time on the map's stage; never while a layer has the screen.
  const [roadSign, setRoadSign] = useState(null); // { key, name, motto, band }
  // The last sign, kept after its moment on a phone, where it stays tucked behind the card (RoadSignPeek).
  const [peekSign, setPeekSign] = useState(null);
  const signState = useRef({ state: null, layerClear: false });
  const showRoadSign = useRef(null);
  showRoadSign.current = (id) => {
    // Calm camera: the sign simply stands (playStyle "cut": no camera move, the card's own CSS stills it).
    const { state: world, layerClear: cleared } = signState.current;
    if (cleared) return;
    const sign = signFor(id, world, langRef.current);
    if (!sign || !sign.name) return;
    const release = stageFor("map").claim("border");
    if (!release) return;
    soundFX.playMoment("card");
    const shown = { key: `${id}:${Date.now()}`, ...sign };
    setRoadSign(shown);
    setPeekSign(shown);
    signDone.current = () => {
      signDone.current = null;
      setRoadSign(null);
      release();
    };
    setTimeout(() => signDone.current?.(), momentOf("border").seconds * 1000);
  };
  // Leaving the map lets the stage go at once.
  const signDone = useRef(null);
  useEffect(() => () => signDone.current?.(), []);
  const handlers = useMemo(
    () => ({
      province: (id) => showRoadSign.current?.(id),
      near: (what) => {
        setNear(what);
        // Driving on from a miniature forgets the "not now", so pulling up again asks again.
        if (what?.kind !== "district") setDismissedVisit(null);
        setTierChoice(null);
        setSideChoice(null);
        // Pulled up somewhere other than the green the car was sent to: that wish is spent.
        if (what?.kind === "poi") setWantedBack((wanted) => (wanted?.green === what.id ? wanted : null));
        if (what) setGateFor(null);
        park();
      },
      moved: () => setMoved(true),
      driving: (target) => setDriving(target),
      look: (on) => {
        setLooking(on);
        if (!on) setPeek(null);
      },
      ball: ({ id, golden, left }) => {
        const before = ballsRef.current.total;
        const first = before === 0;
        const after = collectBall(id, golden).total;
        soundFX.playPickup(golden);
        // A lost-and-found piece reached with this ball (src/economy/prizes.js) is told before the find's own line.
        const prize = ballPrizesAt(after).find((piece) => before < piece.balls);
        if (prize) toast(tf("worldBallPrize", langRef.current, { name: prize.name }));
        const line = ballFoundLine({ golden, first, left });
        if (line) toast(t(line, langRef.current));
      },
      blocked: (why) => why.kind === "locked" && setGateFor(why.id),
      // Boating (the Far Rower's boat): out on the water, or ashore again with the car brought round.
      afloat: (state) => setAfloat(state || null),
      landed: ({ broughtRound, boatOnly }) => {
        // At a boat-only jetty the car waits at the nearest lane instead (the owner, 2026-11-25).
        if (broughtRound) toast(t(boatOnly ? "boatCarLane" : "boatCarBrought", langRef.current));
        park();
      },
      assets: (next) => setAssets(next),
    }),
    // `park` only reads a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // How each open province is reached: by road, or by the delegation's coach (src/lib/world.js, reachOf).
  const reach = useMemo(() => reachOf(state), [state]);
  const byCoach = (poiId) => reach.get(String(poiId || "").split(":")[0]) === "coach";
  const [coachRide, setCoachRide] = useState(null); // { target, name } while the coach is on its way

  // A layer has the screen (fishing at a water): the map's top bar and cards step aside.
  const [layerClear, setLayerClear] = useState(false);
  signState.current = { state, layerClear };
  // A layer taking the screen mid-sign ends the sign there and lets the map's stage go at once.
  useEffect(() => {
    if (layerClear) signDone.current?.();
  }, [layerClear]);
  const [afloat, setAfloat] = useState(null); // { from } while the player rows the Far Rower's boat
  // A map rebuilt (quality, motion, contrast) starts on land, the car where it was parked: no boat out.
  useEffect(() => {
    if (status !== "ready") setAfloat(null);
  }, [status]);
  const driveTo = (given, options) => {
    setGateFor(null);
    // A back hole is driven to at its green, and the card opens on it there.
    const backAt = given?.kind === "poi" ? allPois.find((entry) => entry.poi.id === given.id)?.poi.sharesGreen : null;
    if (given?.kind === "poi") setWantedBack(backAt ? { id: given.id, green: backAt } : null);
    const target = backAt ? { ...given, id: backAt } : given;
    // An open province with no road yet (one kept from the beta, beyond the frontier's order): the delegation's coach
    // carries the car there.
    if (target?.kind === "poi" && byCoach(target.id)) {
      const province = state.all.find((entry) => entry.id === target.id.split(":")[0]);
      rideCoach(target, province?.shortName || "");
      return;
    }
    engineRef.current?.driveTo(target, options);
  };
  // What an optional layer is given to run an errand on the map (Ministry Permits' deliveries, src/rpg/): the car's
  // way about, the screen's place for a point, and the drive itself (as the screen's own, coach and all). The
  // layer's card, while it has one, stands in for the next-hole card.
  const errands = useMemo(
    () => ({
      drive: (target, options) => driveTo(target, options),
      whereIs: (target) => engineRef.current?.whereIs(target) || null,
      wayLength: (from, target) => engineRef.current?.wayLength(from, target) ?? null,
      screenOf: (x, z) => engineRef.current?.screenOf(x, z) || null,
      motion: () => engineRef.current?.motion() || null,
      // How the car drives (Ministry Permits' car upgrades, step 3.5), and which car it is. Unset, as today.
      tune: (next) => engineRef.current?.setTune?.(next),
      carId: () => engineRef.current?.getState().car.id || null,
      // Someone in the passenger seat (a companion coming along, step 3.5), drawing only. Null for nobody.
      seat: (body) => engineRef.current?.seat?.(body),
      // The nation's waters (milestone 5, Hazard's Waters): their stops; a layer's things placed at them; the bank
      // camera at one (null for the view back); the picture as it is now; and the map's own top bar and card cleared
      // away (true) or back (false) while the layer has the screen.
      waterStops: () => engineRef.current?.waterStops?.() || [],
      place: (list) => engineRef.current?.setPlaced?.(list),
      // A river's line, and a layer's pack of ducks on it (Ministry Permits' marshal's drive): drawing only.
      waterLine: (id) => engineRef.current?.waterLine?.(id) || null,
      pack: (spec) => engineRef.current?.setPack?.(spec ?? null),
      frame: (stopId, kind, options) => Boolean(engineRef.current?.frameStop?.(stopId, kind || null, options)),
      capture: (aspect, options) => engineRef.current?.capture?.(aspect, options) || Promise.resolve(null),
      boundsOf: (id) => engineRef.current?.boundsOf?.(id) || null,
      clear: (on) => setLayerClear(Boolean(on)),
      // Boating (src/game/overworld/boat.js): the docks a boat can reach, putting out from one, rowing by water to
      // another, skipping ahead on a row, and landing (the car brought round).
      docks: () => engineRef.current?.docks?.() || [],
      board: (stopId, rower) => Boolean(engineRef.current?.board?.(stopId, rower)),
      rowTo: (stopId) => Boolean(engineRef.current?.rowTo?.(stopId)),
      skipRow: () => Boolean(engineRef.current?.skipRow?.()),
      // At anchor to fish from the boat (the stop "boat"), or weighed.
      anchor: (on) => Boolean(engineRef.current?.anchor?.(on)),
      land: (stopId) => Boolean(engineRef.current?.land?.(stopId)),
      boat: () => engineRef.current?.getState?.().boat || null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state]
  );
  const layerCard = useSlot("world.card").length > 0;
  // On a computer (C17, the owner, 2026-11-16) a layer's card (Ministry Permits' delivery round) is docked at the
  // bottom right, the map's own card at the bottom left, so neither takes the other's place; while the round is out
  // the map's card keeps its key quiet, so the round's key is the one gold key on screen.
  const wide = useWideScreen();
  floating.current = wide;
  useEffect(() => {
    const card = cardRef.current;
    if (ready && card) engineRef.current?.setInset(wide ? 0 : Math.max(0, Math.round(window.innerHeight - card.getBoundingClientRect().top)));
  }, [ready, wide]);

  // On a phone (owner, 2026-11-30; the canvas "Puttlandia Map: Mobile Driving and Rowing"): while the car is moving the
  // next-hole card folds to a pill, the top bar fades back, and the car sits low in the view so more road shows ahead.
  // `moving`: the car going faster than a crawl, by hand or by road, until it has stood still a moment (never afloat:
  // the boat has its own bar). `faded`: moving for 2 s, and the top bar not touched in the last 3 s.
  const [going, setGoing] = useState(false);
  useEffect(() => {
    if (!ready) return undefined;
    const id = setInterval(() => {
      const at = engineRef.current?.motion?.();
      const go = Boolean(at && !at.afloat && Math.abs(at.speed) > 1.5);
      setGoing((was) => (was === go ? was : go));
    }, 250);
    return () => clearInterval(id);
  }, [ready]);
  const moving = useSettled(going, 900);
  const calm = Boolean(accessibility?.reducedMotion);
  useEffect(() => {
    // Calm camera keeps the car in the middle: no reframing as it sets off.
    if (ready) engineRef.current?.setLead?.(!wide && moving && !calm ? 1 / 6 : 0);
  }, [ready, wide, moving, calm]);
  // The card opened from its pill while moving stays open until the car next stops; folded by hand, it stays folded.
  const [openHeld, setOpenHeld] = useState(false);
  const [handTucked, setHandTucked] = useState(tuckedByHand);
  useEffect(() => {
    if (!moving) setOpenHeld(false);
  }, [moving]);
  const openCard = () => {
    tuckedByHand = false;
    setHandTucked(false);
    setOpenHeld(true);
    // Focus follows to the card's gold key, so a keyboard is not left on the pill's key that has gone.
    requestAnimationFrame(() => cardRef.current?.querySelector(".btn-primary")?.focus({ preventScroll: true }));
  };
  const tuckCard = () => {
    tuckedByHand = true;
    setHandTucked(true);
    requestAnimationFrame(() => cardRef.current?.querySelector("[data-testid='world-card-open']")?.focus({ preventScroll: true }));
  };
  // The top bar's middle (the counts), measured, so the map's signs keep out from under it.
  const barRef = useRef(null);
  const [barBottom, setBarBottom] = useState(0);
  useEffect(() => {
    const bar = barRef.current;
    if (!ready || !bar) return undefined;
    const tell = () => setBarBottom(Math.round(bar.getBoundingClientRect().bottom));
    tell();
    if (typeof ResizeObserver !== "function") return undefined;
    const observer = new ResizeObserver(tell);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [ready]);
  // A moment of the layer's (a parcel handed over) comes before any other card while it lasts.
  const layerMoment = useSlot("world.moment").length > 0;
  // A locked gate's card, when an optional layer shows a second way through it (Ministry Permits' survey papers).
  const layerGate = useSlot("world.gate").length > 0;

  // A walkable district (Pink-Beak Atoll first): the car is parked where it is, and the citizen walks in by
  // the gate on the side the car pulled up on. The district's back button returns to the car.
  const navigate = useNavigate();
  const walkIn = (entry) => {
    park();
    const gate = entryGate(districtFor(entry.id), entry.centre, engineRef.current?.getState().car);
    navigate({ to: "/district/$districtId", params: { districtId: entry.id }, search: { gate } });
  };

  const rideCoach = (target, name) => {
    if (accessibility?.reducedMotion) {
      engineRef.current?.coachTo(target);
      return;
    }
    setCoachRide({ target, name });
  };
  useEffect(() => {
    if (!coachRide) return undefined;
    const timer = setTimeout(() => {
      engineRef.current?.coachTo(coachRide.target);
      setCoachRide(null);
    }, 1800);
    return () => clearTimeout(timer);
  }, [coachRide]);

  // The summons, on the map: the first time the map opens with a championship newly open, its pole comes up
  // out of the ground, and the card offers the way there. Once each (this device only).
  const raisedOnce = useRef(false);
  useEffect(() => {
    // Once the loading curtain has gone, so it is seen.
    if (status !== "ready" || covered || raisedOnce.current) return;
    raisedOnce.current = true;
    let raised = [];
    try {
      raised = JSON.parse(window.localStorage.getItem(RAISED_KEY) || "[]");
    } catch {
      raised = [];
    }
    if (!Array.isArray(raised)) raised = [];
    const open = state.all.filter((entry) => entry.boss.state === "open").map((entry) => entry.boss);
    const fresh = open.find((boss) => !raised.includes(boss.id) && !boss.finish);
    try {
      window.localStorage.setItem(RAISED_KEY, JSON.stringify([...new Set([...raised, ...open.map((boss) => boss.id)])].slice(-200)));
    } catch {
      // Not remembered: it rises again next visit.
    }
    if (!fresh) return;
    // Turn the view to it (its card then offers the way there), then up it comes.
    const entry = allPois.find((item) => item.poi.id === fresh.id);
    // Fast travel opens on its province, so the card offers the way there; unless the player came by "Answer the
    // summons" (`drive` is this championship), when the car is already on its way and its own card follows, or by
    // "See it on the map" (`look`), which has a province of its own to show; or while an optional layer's card holds the
    // map (Ministry Permits' delivery round, just signed for: its card and tags stay; mobile review R15). The pole still
    // comes up, with its toast.
    if (entry && drive !== fresh.id && !lookFor && !layerCard) {
      setPeek(entry.province.id);
      engineRef.current?.lookAt(entry.poi.x, entry.poi.z, 2);
    }
    const timer = setTimeout(() => {
      if (!engineRef.current?.raiseBoss(fresh.id)) return;
      if (!accessibility?.reducedMotion) {
        import("canvas-confetti")
          .then((module) => (module.default || module)({ particleCount: 50, spread: 70, origin: { y: 0.4 }, colors: [COLOR.gold, COLOR.pop, COLOR.turf, "#93C5FD"], disableForReducedMotion: true }))
          .catch(() => {});
      }
      toast(tf("pennantRaised", lang, { name: fresh.name }));
    }, 900);
    return () => clearTimeout(timer);
    // Once, when the map is ready and showing; `state` is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, covered]);

  // The ceremony: a province the player welcomed has settled. Said once, on the map (the Gazette says it too).
  useEffect(() => {
    const welcomed = progress?.welcomed || [];
    if (!welcomed.length) return;
    let told = [];
    try {
      told = JSON.parse(window.localStorage.getItem(ADMITTED_KEY) || "[]");
    } catch {
      told = [];
    }
    if (!Array.isArray(told)) told = [];
    // Remembered by `key`: an approved line's asset id (as it always was), a built-in's own id.
    // Only for a province the player has earned (its stars, or kept from the beta): welcoming alone no longer keeps
    // one open (owner, 2026-11-23), so a province still behind its toll gate has no ceremony yet.
    const openIds = new Set((state.all || []).filter((entry) => entry.state === "open").map((entry) => entry.id));
    const settled = arrivalLines(extras).filter((line) => welcomed.includes(line.id) && openIds.has(line.id) && hasArrived(nextMonth(line.month), now) && !told.includes(line.key));
    if (!settled.length) return;
    try {
      window.localStorage.setItem(ADMITTED_KEY, JSON.stringify([...told, ...settled.map((line) => line.key)].slice(-100)));
    } catch {
      // Not remembered: said again next visit.
    }
    for (const line of settled) toast(tf("admittedToast", lang, { name: line.name }));
  }, [progress, extras, now, lang, state]);

  // The coach runs only while there is no road. Once one joins up, it is retired, and the player hears so once.
  useEffect(() => {
    let used = [];
    try {
      used = JSON.parse(window.localStorage.getItem(COACH_KEY) || "[]");
    } catch {
      used = [];
    }
    if (!Array.isArray(used)) used = [];
    const coachNow = [...reach].filter(([, how]) => how === "coach").map(([id]) => id);
    const retired = used.filter((id) => reach.get(id) === "road");
    const next = [...new Set([...used.filter((id) => !retired.includes(id)), ...coachNow])];
    try {
      window.localStorage.setItem(COACH_KEY, JSON.stringify(next.slice(-100)));
    } catch {
      // Not remembered: the news may come again.
    }
    if (retired.length) toast(t("coachRetired", lang));
  }, [reach, lang]);

  // Back from a map hole (after one or several by way of Next hole): the car is set down beside the last one played,
  // wherever it was parked, and stays there. Only an open hole. Once per visit; `at` then leaves the address, so a reload starts from the parked car.
  const { at: playedAt } = Route.useSearch();
  const setDownAt = useRef(false);
  useEffect(() => {
    if (status !== "ready" || !playedAt || setDownAt.current) return;
    setDownAt.current = true;
    const played = allPois.find((entry) => entry.poi.id === playedAt && entry.poi.state === "open")?.poi;
    if (played && engineRef.current?.coachTo({ kind: "poi", id: playedAt })) {
      // Set down at a back hole's green: the card opens on the hole just played.
      setWantedBack(played.sharesGreen ? { id: played.id, green: played.sharesGreen } : null);
      park();
    }
    navigate({ to: "/world", search: (old) => ({ ...old, at: undefined }), replace: true });
    // Once, when the map is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, playedAt]);

  // "See it on the map": fast travel opens on the province just opened. Once; `look` then leaves the address.
  const { look: lookFor } = Route.useSearch();
  const lookedFor = useRef(false);
  useEffect(() => {
    if (status !== "ready" || !lookFor || lookedFor.current) return;
    lookedFor.current = true;
    if (state.provinces.some((entry) => entry.id === lookFor)) lookAtStop(lookFor);
    navigate({ to: "/world", search: (old) => ({ ...old, look: undefined }), replace: true });
    // Once, when the map is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, lookFor]);

  // Sent from the menu to a hole: set off for it once the map is up, if it is open. Once per visit.
  const { drive } = Route.useSearch();
  const droveFromMenu = useRef(false);
  useEffect(() => {
    if (status !== "ready" || !drive || droveFromMenu.current) return;
    droveFromMenu.current = true;
    if (allPois.some((entry) => entry.poi.id === drive && entry.poi.state === "open")) driveTo({ kind: "poi", id: drive });
  }, [status, drive, allPois]);

  // Fast travel (docs/fast-travel.md): Puttington, then each province on the map, open or not.
  const stops = useMemo(() => [{ kind: "town", id: "town" }, ...state.provinces.map((entry) => ({ kind: "province", id: entry.id, province: entry }))], [state]);
  // Before the player turns to one, fast travel shows the province the car is in (or the next one to play, or Puttington).
  const hereProvince = near?.kind === "poi" ? near.id.split(":")[0] : suggested?.id?.split(":")[0];
  const defaultStop = stops.some((stop) => stop.id === hereProvince) ? hereProvince : "town";
  const stopIndex = Math.max(0, stops.findIndex((stop) => stop.id === (peek || defaultStop)));
  const lookAtStop = (id) => {
    const stop = stops.find((entry) => entry.id === id) || stops[0];
    setPeek(stop.id);
    setGateFor(null);
    if (stop.kind === "town") {
      engineRef.current?.lookAt(world.hub.x, world.hub.z, 3);
      return;
    }
    const spots = [...stop.province.pois, stop.province.boss].filter(Boolean);
    const x = spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length;
    const z = spots.reduce((sum, spot) => sum + spot.z, 0) / spots.length;
    engineRef.current?.lookAt(x, z, 3);
  };
  const stepPeek = (by) => lookAtStop(stops[(stopIndex + by + stops.length) % stops.length].id);
  // Opening fast travel starts at the province the car is in (or the next one to play, or Puttington).
  useEffect(() => {
    if (!looking || peek) return;
    lookAtStop(defaultStop);
    // Only on opening: the stop then moves with the arrows and the signs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looking]);
  // A sign either sends the car there or, during fast travel, turns the view to its province.
  const visit = (entry) => (looking ? lookAtStop(entry.province.id) : driveTo({ kind: "poi", id: entry.poi.id }));

  // Where fast travel left the player: arrived by car at a district's first hole (`arrival`, a province id), or just
  // outside a province with its holes a tap away (`outside`: after walking out of its district, or asked for).
  const { from } = Route.useSearch();
  const [arrival, setArrival] = useState(null);
  const [outside, setOutside] = useState(() => from || null);
  // `?from` is read once: a reload, or Back, does not bring the card back.
  useEffect(() => {
    if (from) navigate({ to: "/world", search: (old) => ({ ...old, from: undefined }), replace: true });
    // Only on arriving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const firstHoleOf = (provinceId) => state.provinces.find((entry) => entry.id === provinceId)?.pois[0] || null;
  const fastDrive = (stop) => {
    if (stop.kind === "town") {
      driveTo({ kind: "town" });
      return;
    }
    const first = stop.province.pois[0];
    setOutside(null);
    setArrival(canVisit(stop.province) ? stop.province.id : null);
    driveTo({ kind: "poi", id: first.id });
  };
  const fastTeleport = (stop) => {
    setArrival(null);
    setOutside(null);
    if (stop.kind === "town") {
      engineRef.current?.coachTo({ kind: "town" });
      return;
    }
    // Set down by its first hole; a district that can be walked is gone straight into, and the car waits there.
    const setDown = engineRef.current?.coachTo({ kind: "poi", id: stop.province.pois[0].id });
    if (setDown && canVisit(stop.province)) walkIn(stop.province);
  };
  // Leaving ends them, however the car leaves (driven there, steered away by hand, or set down elsewhere): the
  // just-outside card once the car is no longer at that province, the arrival once it has left the first hole.
  const wasNear = useRef({ outside: false, arrival: false });
  useEffect(() => {
    if (outside) {
      const here = near && ((near.kind === "poi" && near.id.split(":")[0] === outside) || (near.kind === "district" && near.id === outside));
      if (here) wasNear.current.outside = true;
      else if (wasNear.current.outside) setOutside(null);
      else if (near) {
        // Back from a district with the car parked elsewhere (a new tab, say): it is set down outside, free, so the
        // card holds. If it cannot be, the card goes.
        const first = firstHoleOf(outside);
        if (!first || !engineRef.current?.coachTo({ kind: "poi", id: first.id })) setOutside(null);
        else wasNear.current.outside = true;
      }
    } else wasNear.current.outside = false;
    if (arrival) {
      const atFirst = near?.kind === "poi" && near.id === firstHoleOf(arrival)?.id;
      if (atFirst) wasNear.current.arrival = true;
      else if (wasNear.current.arrival) setArrival(null);
    } else wasNear.current.arrival = false;
    // `outside` and `arrival` are read, not followed: their own changes start them afresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);
  useEffect(() => {
    if (driving && arrival && driving.id !== firstHoleOf(arrival)?.id) setArrival(null);
    if (driving) setOutside(null);
    // `arrival` is read, not followed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driving]);
  const arrivedAt = !looking && arrival && near?.kind === "poi" && near.id === firstHoleOf(arrival)?.id ? state.provinces.find((entry) => entry.id === arrival) : null;
  const outsideOf = !looking && !driving && outside ? state.provinces.find((entry) => entry.id === outside && entry.state === "open") || null : null;
  // A layer's card (an errand underway) sits after the map's own cards; when one of those shows instead (parked at a
  // hole, in town), the layer's card tucks in above it so the errand is never out of reach.
  const layerCardTucked = layerCard && !looking && !layerMoment && !driving && Boolean(arrivedAt || outsideOf || poi || near?.kind === "town" || visiting || gate);
  const roundDocked = wide && layerCard && !looking && !layerMoment;
  // With the layer's card docked and the map's card only suggesting the next hole, the suggestion gives way, as it
  // does on a phone: its "Drive me there" would go somewhere other than where the passenger (or the round) is going.
  const mapCardIdle = roundDocked && !driving && !(arrivedAt || outsideOf || poi || near?.kind === "town" || visiting || gate);

  // Which card is up. When it changes under a keyboard (the key just pressed has gone, so focus fell to the page) or
  // while focus is in the card, focus goes to the new card's main key, so the player is not left at the top of the page.
  // (Stepping between fast travel's stops is one card: its arrows keep focus.)
  const cardKind = looking
    ? "look"
    : arrivedAt
      ? `arrived:${arrivedAt.id}`
      : outsideOf
        ? `outside:${outsideOf.id}`
        : poi
          ? `hole:${poi.id}`
          : near?.kind === "town"
            ? "town"
            : visiting
              ? `district:${visiting.id}`
              : gate
                ? `gate:${gate.id}`
                : driving
                  ? "driving"
                  : "next";
  // The heading a screen reader hears: again whenever it changes, fast travel's stops and the suggested hole included.
  useEffect(() => {
    const said = cardRef.current?.querySelector("h2")?.textContent || "";
    setCardSaid((old) => (old === said ? old : said));
  });
  const lastCard = useRef(cardKind);
  const [cardSaid, setCardSaid] = useState("");
  useEffect(() => {
    if (lastCard.current === cardKind) return;
    lastCard.current = cardKind;
    const panel = cardRef.current;
    const active = typeof document === "undefined" ? null : document.activeElement;
    if (!panel || !(active === document.body || panel.contains(active))) return;
    const target = panel.querySelector(".btn-primary:not([disabled]), button:not([disabled]), a[href]");
    target?.focus({ preventScroll: true });
  }, [cardKind]);

  const signs = useMemo(() => {
    const list = [
      {
        id: `hub:${HUB.id}`,
        ariaLabel: t("worldBack", lang),
        onClick: () => (looking ? lookAtStop("town") : driveTo({ kind: "town" })),
        className: "flex flex-col items-center gap-0.5",
        children: (
          <>
            <span className="flex h-11 w-11 items-center justify-center rounded-tile bg-ink text-paper shadow-lip-ink">
              <Home aria-hidden="true" size={22} strokeWidth={2.4} />
            </span>
            <span className="rounded-full bg-ink px-2 py-px text-fine font-extrabold text-paper">{t("worldHub", lang)}</span>
          </>
        ),
      },
    ];
    for (const entry of state.provinces) {
      if (entry.state === "locked") {
        // The engine only stands a gate where a road reaches the province; a sign with no gate stays hidden.
        list.push({
          id: `lock:${entry.id}`,
          ariaLabel: tf("worldGateSign", lang, { province: entry.name, n: entry.unlockStars }),
          pressed: gateFor === entry.id,
          onClick: () => (looking ? lookAtStop(entry.id) : setGateFor(entry.id)),
          className: "btn h-11 gap-1.5 whitespace-nowrap rounded-full bg-paper px-3 text-note font-extrabold font-body shadow-lip",
          children: (
            <>
              <Lock aria-hidden="true" size={15} strokeWidth={2.6} />
              {tf("worldLockedSign", lang, { n: entry.unlockStars })}
            </>
          ),
        });
        continue;
      }
      const firstOpen = entry.pois.find((spot) => spot.state === "open" && spot.stars < 3) || entry.pois[0];
      list.push({
        id: `province:${entry.id}`,
        ariaLabel: entry.name,
        onClick: () => visit({ poi: firstOpen, province: entry }),
        // Under the hole signs (z-[5] against their z-sign): a name may be covered by a flag, never the reverse.
        className: "!z-[5] flex h-11 items-center whitespace-nowrap px-1 font-display text-read font-bold uppercase tracking-[0.06em] text-ink",
        // Ink letters with a paper outline, so the name reads over anything.
        children: <span style={{ WebkitTextStroke: "5px rgb(var(--pl-paper))", paintOrder: "stroke fill" }}>{entry.shortName}</span>,
      });
      // One sign a green, for the hole in play there (owner, 2026-11-25): the back hole's carries its number.
      for (const front of entry.pois.filter((each) => !each.sharesGreen)) {
        const spot = holeInPlay(front, entry.pois.find((each) => each.sharesGreen === front.id), { wanted: wantedBack?.id, suggested: suggested?.id });
        const back = spot !== front;
        const active = looking ? peek === entry.id : near?.kind === "poi" && near.id === front.id;
        const locked = spot.state === "locked";
        list.push({
          // Placed by the engine at the green, which it knows by its front hole.
          id: `poi:${front.id}`,
          ariaLabel: locked
            ? tf("worldHoleSignLocked", lang, { n: spot.index + 1, province: entry.name })
            : tf(spot.tier > 1 ? "worldHoleSignTier" : "worldHoleSign", lang, { n: spot.index + 1, province: entry.name, stars: spot.stars, tier: ROMAN[spot.tier] }),
          pressed: active,
          onClick: () => visit({ poi: spot, province: entry }),
          className: "flex flex-col items-center gap-[3px]",
          children: locked ? (
            <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-dim bg-tint-sand text-dim">
              <Lock aria-hidden="true" size={18} strokeWidth={2.4} />
            </span>
          ) : (
            <>
              <span
                className={cn(
                  "relative flex items-center justify-center rounded-full",
                  active ? "h-[58px] w-[58px] border-4 border-ink bg-gold shadow-lip-gold-sm" : "h-11 w-11 bg-white shadow-lip"
                )}
              >
                <Flag aria-hidden="true" size={active ? 26 : 20} strokeWidth={2.4} className={spot.allStars > 0 ? "fill-turf" : "fill-white"} />
                {spot.tier > 1 && (
                  <span className="absolute -right-2 -top-1.5 flex h-5 min-w-[22px] items-center justify-center rounded-full bg-ink px-1 font-display text-fine font-bold text-paper">
                    {ROMAN[spot.tier]}
                  </span>
                )}
                {back && (
                  <span className="absolute -left-2 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-gold px-1 font-display text-fine font-bold text-ink shadow-[0_2px_0_theme(colors.gold.lip)]">
                    {spot.index + 1}
                  </span>
                )}
                {spot.aced && (
                  <span className={cn("absolute -left-2 flex h-5 w-5", back ? "-bottom-1.5" : "-top-1.5", "items-center justify-center rounded-full bg-gold text-ink shadow-[0_2px_0_theme(colors.gold.lip)]")}>
                    <Crown aria-hidden="true" size={12} strokeWidth={2.6} />
                  </span>
                )}
              </span>
              <span className="rounded-full bg-paper px-1.5 py-0.5">
                <Stars count={spot.stars} />
              </span>
            </>
          ),
        });
      }
      // The championship: a crown pennant, cream while it waits on stars, ink when open, gold once won.
      const boss = entry.boss;
      const bossActive = looking ? peek === entry.id : near?.kind === "poi" && near.id === boss.id;
      const bossLocked = boss.state === "locked";
      list.push({
        id: `poi:${boss.id}`,
        ariaLabel: tf(bossLocked ? "worldBossSignLocked" : "worldBossSign", lang, { name: boss.name, province: entry.name, total: BOSS_STARS }),
        pressed: bossActive,
        onClick: () => visit({ poi: boss, province: entry }),
        className: "flex flex-col items-center gap-[3px]",
        children: (
          <>
            <CrownPennant state={bossLocked ? "locked" : boss.finish ? "won" : "open"} active={bossActive} />
            <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-fine font-extrabold", bossLocked ? "bg-ink text-paper" : boss.finish ? "bg-turf text-white" : "bg-gold text-ink")}>
              {bossLocked ? tf("worldStarsToGo", lang, { n: boss.starsNeeded }) : boss.finish ? t(FINISH_LABEL[boss.finish], lang) : `${t("worldFinishPar", lang)} ${BOSS_PAR}`}
            </span>
          </>
        ),
      });
    }
    // The Legation at the Border Crossing: who is visiting, or who is next.
    const border = world.border;
    list.push({
      id: "border:legation",
      ariaLabel: t("legationTitle", lang),
      onClick: () => setLegationOpen(true),
      className: "flex flex-col items-center gap-0.5",
      children: (
        <>
          <span className="rounded-full bg-ink px-2.5 py-1 font-display text-note font-bold text-paper shadow-lip-ink-sm">{t("legationTitle", lang)}</span>
          <span className="whitespace-nowrap rounded-full bg-paper px-2 py-px text-fine font-extrabold">
            {border?.visitorName
              ? tf("legationVisiting", lang, { name: border.visitorName })
              : border?.next
                ? tf("legationNext", lang, { name: border.next.name, date: arrivalDay(border.next.month) })
                : t("legationQuiet", lang)}
          </span>
        </>
      ),
    });
    return list;
    // `driveTo` and `visit` only talk to the engine and set state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, near?.kind, near?.id, gateFor, lang, looking, peek, wantedBack?.id, suggested?.id]);

  const earned = poi ? tierRecord(progress, poi.id, tier)?.stars || 0 : 0;
  // What an Encore hole pays today: the usual rates, with the day's event (docs/economy.md), as the round will pay them.
  const encorePar = tier > MAX_TIER ? hole?.par : null;
  const encoreCoins = useMemo(() => {
    if (!encorePar) return null;
    const event = getDeterministicCalendar(new Date()).specialEvent.coinMultiplier;
    return { finish: coinsForResult(encorePar + 1, encorePar, event), par: coinsForResult(encorePar, encorePar, event), ace: coinsForResult(1, encorePar, event) };
  }, [encorePar]);

  // Where the car is taking itself, in words.
  // One of the nation's waters' stops ("mere-jetty", "duckway-bridge-..."): the water's own name.
  // A yard (a block with no holes: the Welcome Gate, where the prologue's parcel and the rides go): its sign's name.
  const drivingTo = driving?.kind === "town" ? t("worldHub", lang) : driving?.kind === "yard" ? signFor(driving.id, state, lang)?.name || "" : driving?.kind === "water" ? (waterOfStop(driving.id) ? t(waterOfStop(driving.id).name, lang) : "") : driving ? allPois.find((entry) => entry.poi.id === driving.id) : null;
  const drivingName = typeof drivingTo === "string" ? drivingTo : drivingTo ? poiLine(drivingTo.poi, drivingTo.province, lang) : "";
  const suggestedProvince = suggested ? state.provinces.find((entry) => entry.id === suggested.provinceId) : null;
  // Parked at a hole that already has a star, with another the map would suggest: the card leads with that one.
  // Not once a tier or one of the green's two holes is chosen on the card: that is playing here, so the card shows what
  // this hole asks (its stars, or Encore's coins).
  const leadWithNext = Boolean(poi && !poi.boss && poi.allStars > 0 && !tierChoice && !sideChoice && suggested && suggestedProvince && suggested.id !== poi.id && !byCoach(suggested.id));
  const surveying = assets && assets.total > 0 && assets.loaded + assets.failed < assets.total;
  const ballsToday = (state.provinces.filter((entry) => entry.state === "open").length + 1) * BALLS_PER_PROVINCE;
  // Puttington's golden ball ("town:<day>") is found in town, not on the map.
  const ballsFound = Math.min(ballsToday, lostBalls.found.filter((id) => !id.startsWith("town:")).length);
  // The next-hole card as a pill on a phone: while the car is moving (unless opened from the pill), or folded by hand.
  const nextShown = cardKind === "next" && !layerCard && Boolean(suggested && suggestedProvince);
  const pill = !wide && nextShown && (handTucked || (moving && !openHeld));
  // The top bar fades back on a phone while the car is moving, never in high contrast or while looking round.
  const { faded: hudFaded, wake: wakeHud } = useHudFade(moving, !wide && !looking && !accessibility?.highContrast);
  // The word under a top-bar key: on a computer only. A phone keeps the keys and their spoken names (owner, 2026-11-30).
  const caption = (text, plain = false) => (wide ? <Caption lang={lang} text={text} plain={plain} /> : null);
  // The camera's keys (look round, turn, and with a mouse zoom): under settings on a computer, in the thumb's reach
  // above the card on a phone.
  const cameraKeys = (
    <div role="group" aria-label={t("worldCamera", lang)} className="flex w-14 flex-col items-center gap-0.5 rounded-full bg-white py-1 shadow-lip">
      <button
        type="button"
        onClick={() => engineRef.current?.setLook(!looking)}
        aria-label={t("worldLook", lang)}
        aria-pressed={looking}
        data-testid="world-look"
        className={cn("btn h-11 w-11 rounded-full", !wide && "h-12 w-12", looking && "bg-gold")}
      >
        <MapIcon aria-hidden="true" size={21} strokeWidth={2.4} />
      </button>
      {caption("worldCapLook", true)}
      <button type="button" onClick={() => engineRef.current?.turnBy(-Math.PI / 4)} aria-label={t("worldTurn", lang)} data-testid="world-turn" className={cn("btn h-11 w-11 rounded-full", !wide && "h-12 w-12")}>
        <RotateCw aria-hidden="true" size={19} strokeWidth={2.6} />
      </button>
      {caption("worldCapTurn", true)}
      {!touch && (
        <>
          <button type="button" onClick={() => engineRef.current?.zoomBy(0.75)} aria-label={t("worldZoomIn", lang)} className="btn h-11 w-11 rounded-full">
            <Plus aria-hidden="true" size={21} strokeWidth={2.8} />
          </button>
          <button type="button" onClick={() => engineRef.current?.zoomBy(1.35)} aria-label={t("worldZoomOut", lang)} className="btn h-11 w-11 rounded-full">
            <Minus aria-hidden="true" size={21} strokeWidth={2.8} />
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky" style={{ "--world-card-top": `${cardTop}px`, "--world-keys-clear": touch ? "8.5rem" : "14rem" }}>
      <WorldViewport
        world={world}
        car={car}
        balls={lostBalls}
        start={start}
        weather={weather}
        signs={layerClear ? NO_SIGNS : signs}
        clearTop={layerClear ? 0 : barBottom + 8}
        accessibility={accessibility}
        lang={lang}
        handlers={handlers}
        engineRef={engineRef}
        ads={adsConfig}
        onStatus={setStatus}
        onCovered={setCovered}
        className="absolute inset-0"
      />

      {ready && !layerClear && (
        <TopBar
          keys={56}
          className={cn(veil, "hud-fade", hudFaded && "hud-faded")}
          // A touch on the faded bar brings it back for a few seconds.
          onPointerDownCapture={wakeHud}
        >
          {/* The same top bar as the menu and Puttington: the way back on the left, settings on the right. Under
              them, the car (left) and the camera (right, grouped on one key so it reads as one control). */}
          <div className="pointer-events-auto relative flex flex-col items-center gap-1.5">
            <BackLink to="/town" label={t("back", lang)} className="btn btn-icon">
              <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
            </BackLink>
            {caption("worldCapBack")}
            {/* On a phone the garage is for when the car is stopped: it steps aside while driving. */}
            {(wide || !moving) && (
              <>
                <button type="button" onClick={() => setGarageOpen(true)} aria-label={t("worldGarage", lang)} data-testid="world-garage" className="btn btn-icon">
                  <CarFront aria-hidden="true" size={22} strokeWidth={2.4} />
                </button>
                {caption("worldCapGarage")}
              </>
            )}
          </div>
          <div ref={barRef} className="flex flex-col items-center gap-1.5 justify-self-center">
            {/* Each count named under it, like the keys either side: a phone has no hover to tell what they count. */}
            <div className="flex items-start gap-2 md:gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <Readout
                  data-testid="world-stars-total"
                  role="img"
                  aria-label={state.stars === 1 ? t("worldStarsOne", lang) : tf("worldStars", lang, { n: state.stars })}
                >
                  <Star aria-hidden="true" size={22} strokeWidth={2} className="fill-gold text-ink" />
                  <span className="font-display text-xl font-bold">{state.stars}</span>
                </Readout>
                {caption("worldCapStars")}
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <Readout
                  data-testid="world-balls"
                  role="img"
                  title={t("worldBallsTitle", lang)}
                  aria-label={tf("worldBalls", lang, { found: ballsFound, total: ballsToday })}
                  className="gap-1.5 px-3.5"
                >
                  <CircleDot aria-hidden="true" size={20} strokeWidth={2.4} />
                  <span className="whitespace-nowrap font-display text-lg font-bold">
                    {ballsFound}
                    {/* "of" where there is room; at the smallest width the short form, so the controls either side still fit. */}
                    <span className="hidden text-sm text-dim roomy:inline"> {tf("worldBallsOf", lang, { total: ballsToday })}</span>
                    <span className="text-sm text-dim roomy:hidden">/{ballsToday}</span>
                  </span>
                </Readout>
                {caption("worldCapBalls")}
              </div>
            </div>
            {!surveying && <Pill size="tag">{t(weatherLabel(weather), lang)}</Pill>}
            {surveying && (
              <Pill size="tag" role="status">
                {tf("worldSurveying", lang, { n: assets.loaded + assets.failed, total: assets.total })}
              </Pill>
            )}
          </div>
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            <button type="button" aria-label={t("settings", lang)} onClick={() => setSettingsOpen(true)} className="btn btn-icon">
              <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
            </button>
            {caption("worldCapSettings")}
            {wide && cameraKeys}
          </div>
        </TopBar>
      )}

      {ready && wide && roadSign && !layerClear && (
        <TitleCard key={roadSign.key} look="sign" eyebrow={t("signNowEntering", lang)} title={roadSign.name} sub={roadSign.motto} band={roadSign.band} seconds={momentOf("border").seconds} />
      )}
      {/* On a phone the sign stands behind the card instead: up for its moment, then tucked to its name while the card is
          small (the pill, or the drive under way), out of sight behind an open card. */}
      {ready && !wide && (
        <RoadSignPeek sign={peekSign} raised={Boolean(roadSign)} room={!layerClear && !looking && (pill || cardKind === "driving")} bottom={cardTop} lang={lang} />
      )}
      <Announce text={roadSign ? (roadSign.motto ? tf("signAnnounceMotto", lang, { name: roadSign.name, motto: roadSign.motto }) : tf("signAnnounce", lang, { name: roadSign.name })) : ""} />

      {ready && !mapCardIdle && !layerClear && (
        <DockPanel
          ref={takeCard}
          data-testid="world-card"
          data-pill={pill ? "" : undefined}
          className={cn(
            "short:gap-2.5 short:pt-4",
            wide && "bottom-6 left-6 right-auto mx-0 w-[360px] rounded-sheet !pb-6",
            pill && PILL_DOCK,
            veil,
            roundDocked && "[&_.btn-primary]:bg-white [&_.btn-primary]:text-lg [&_.btn-primary]:shadow-lip"
          )}
        >
          {/* What a screen reader hears when the card changes: its heading, once. (The whole card was a live region,
              which with focus now moving into it read it twice.) */}
          <p aria-live="polite" className="sr-only">
            {cardSaid}
          </p>
          {!moved && (
            <Pill className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap">
              {t(touch ? "worldHintTouch" : "worldHint", lang)}
            </Pill>
          )}

          {layerCardTucked && !wide && <Slot name="world.card" errands={errands} near={near} world={state} tucked lang={lang} />}
          {looking ? (
            <FastTravelCard
              stop={stops[stopIndex]}
              index={stopIndex}
              total={stops.length}
              onPrev={() => stepPeek(-1)}
              onNext={() => stepPeek(1)}
              onBack={() => engineRef.current?.setLook(false)}
              onDrive={() => fastDrive(stops[stopIndex])}
              onTeleport={() => fastTeleport(stops[stopIndex])}
              coach={stops[stopIndex]?.kind === "province" && stops[stopIndex].province.state === "open" ? byCoach(stops[stopIndex].province.pois[0].id) : false}
              lang={lang}
            />
          ) : layerMoment ? (
            <Slot name="world.moment" errands={errands} near={near} world={state} lang={lang} />
          ) : arrivedAt ? (
            <ArrivedCard
              province={arrivedAt}
              onEnter={() => walkIn(arrivedAt)}
              onHoles={() => {
                setArrival(null);
                setOutside(arrivedAt.id);
              }}
              lang={lang}
            />
          ) : outsideOf ? (
            <OutsideCard
              province={outsideOf}
              onHole={(spot) => {
                setOutside(null);
                driveTo({ kind: "poi", id: spot.id });
              }}
              onBackIn={canVisit(outsideOf) ? () => walkIn(outsideOf) : undefined}
              lang={lang}
            />
          ) : poi && !playable ? (
            <LockedCard
              eyebrow={poiLine(poi, province, lang)}
              title={poi.boss ? poi.name : t("worldHoleLocked", lang)}
              line={
                province?.taste
                  ? poi.boss
                    ? tf("worldTasteBossLocked", lang, { total: province.unlockStars, n: province.starsNeeded, boss: BOSS_STARS })
                    : tf("worldTasteLocked", lang, { total: province.unlockStars, n: province.starsNeeded })
                  : poi.boss
                    ? tf("worldBossLocked", lang, { total: BOSS_STARS, n: poi.starsNeeded })
                    : t("worldLockedHole", lang)
              }
            />
          ) : poi ? (
            <HoleCard
              poi={poi}
              province={province}
              hole={hole}
              earned={earned}
              tier={tier}
              onTier={setTierChoice}
              green={backHole ? { side, backOpen, onSide: (next) => { setSideChoice(next); setTierChoice(null); } } : null}
              coins={encoreCoins}
              coach={byCoach(poi.id)}
              onPark={park}
              onCoachBack={() => rideCoach({ kind: "town" }, t("worldHub", lang))}
              onWalk={districtFor(province.id) ? () => walkIn(province) : undefined}
              next={leadWithNext ? { poi: suggested, province: suggestedProvince } : null}
              onNext={() => driveTo({ kind: "poi", id: suggested.id })}
              lang={lang}
            />
          ) : near?.kind === "town" ? (
            <TownCard onPark={park} lang={lang} />
          ) : visiting ? (
            <DistrictCard province={visiting} onWalk={() => walkIn(visiting)} onLater={() => setDismissedVisit(visiting.id)} lang={lang} />
          ) : gate ? (
            layerGate ? (
              <Slot name="world.gate" gate={gate} stars={state.stars} papers={papers} onBack={() => setGateFor(null)} lang={lang} />
            ) : (
              <LockedCard eyebrow={t("worldLocked", lang)} title={gate.name} line={tf("worldLockedSub", lang, { total: gate.unlockStars, n: gate.starsNeeded })} />
            )
          ) : driving ? (
            <DrivingCard
              place={drivingName}
              onStop={() => {
                setArrival(null);
                engineRef.current?.stop();
              }}
              lang={lang}
            />
          ) : layerCard && !wide ? (
            <Slot name="world.card" errands={errands} near={near} world={state} lang={lang} />
          ) : suggested && suggestedProvince ? (
            <NextCard
              poi={suggested}
              province={suggestedProvince}
              first={state.stars === 0}
              coach={byCoach(suggested.id)}
              onDrive={() => driveTo({ kind: "poi", id: suggested.id })}
              compact={pill}
              onOpen={openCard}
              onTuck={wide ? undefined : tuckCard}
              lang={lang}
            />
          ) : null}
        </DockPanel>
      )}

      {/* The camera's keys on a phone: in the thumb's reach, just above the card. */}
      {ready && !wide && !layerClear && (
        <div data-testid="world-camera-keys" style={{ bottom: `${cardTop + 12}px` }} className={cn("pointer-events-auto absolute right-3 z-hud", veil)}>
          {cameraKeys}
        </div>
      )}

      {ready && roundDocked && !layerClear && (
        <div data-testid="world-card-docked" className={cn("pointer-events-none fixed bottom-6 right-6 z-hud w-[360px] [&>*]:pointer-events-auto", veil)}>
          <Slot name="world.card" errands={errands} near={near} world={state} lang={lang} />
        </div>
      )}
      {ready && <Slot name="world.overlay" errands={errands} near={near} world={state} looking={looking} afloat={afloat} lang={lang} />}

      {coachRide && <CoachRide place={coachRide.name} lang={lang} />}

      <Legation open={legationOpen} onOpenChange={setLegationOpen} delegations={delegations} lang={lang} />
      <GarageDialog open={garageOpen} onOpenChange={setGarageOpen} car={car} stats={stats} lang={lang} />

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}