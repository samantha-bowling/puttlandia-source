import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ChevronLeft } from "lucide-react";
import { useWideScreen } from "@/design/desk";
import { contextOn } from "@/dialogue/context";
import { setOfferSource } from "@/dialogue/offers";
import { dayIndex, dayKey } from "@/lib/clock";
import { onFact, reportFact, reportFacts } from "@/lib/facts";
import { fishPictures, keepFishPicture } from "@/lib/fish-pictures";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { lakeProvinceName } from "@/game/district-waters";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { placeOnMap } from "@/rpg/ui/map-placed";
import { fillSlot } from "@/lib/slots";
import { waterById, waterOfStop, waterOpen } from "@/lib/waters";
import { citizenById } from "@/game/citizens";
import { getSave, updateSave } from "@/lib/player-store";
import { withClaim, withDayClaims } from "@/lib/save";
import { getSettings } from "@/lib/settings";
import { renderName } from "@/lib/names";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { cn } from "@/lib/utils";
import { smallPicture } from "@/lib/view-pictures";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { trackOf } from "@/rpg/tracks";
import { mapPostcardHere, openMapPostcard } from "@/rpg/ui/Views";
import { BoatKey, boatFishing, boatMended } from "@/rpg/ui/Boating";
import {
  CATCH_CLAIMS,
  LOG_CLAIM,
  LOG_NEW_CLAIM,
  PAY,
  PITY_AFTER,
  POND_WATER,
  anglerDay,
  biteFor,
  bitingToday,
  fightFor,
  fightPhase,
  fightStart,
  fightStep,
  fights,
  restTone,
  fishOf,
  FIGHT_CENTRE,
  landCatch,
  landJunk,
  logCount,
  metFishing,
  missesToday,
  noteMiss,
  paidToday,
  rhythmWords,
  strikeResult,
  anglerSeenAt,
  anglerStops,
  anglerTip,
  ANGLER_BODY,
  shadowAt,
  catchMoment,
  CATCH_BEAT,
  rulerFor,
} from "@/rpg/pastimes/fishing";
import { bodyOf, heldHeight, heldScale, lookOf, pictureOf } from "@/rpg/pastimes/fish-looks";
import { COLOR, VAR } from "@/design/tokens";

// Fishing's screens (docs/design/m5-pastimes.md 2; the canvas's Fishing boards):
//   - the "Fishing" board on each water's bank (placed things, src/lib/placed.js), in town and the districts (slots
//     town.overlay and district.overlay, with the scene's errands);
//   - sitting at the water: the tackle box (the brass plate, who is biting today, the day's paid count, Cast), the
//     float on the water and the Strike area, the brass measuring board, Hazard's field notes;
//   - the Angler's offer at the Duck Pond, day 4 to 7 after the prologue (1.5).
//
// The scene stays in view the whole time (the float is the point), so on a computer the box and the notes are one wide
// tin along the bottom, side by side (C17), and on a phone a tin sheet with the notes a page away.

const SOURCE = "rpg-fishing";
const ANGLER = "walker:angler";
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };
const PENCIL = "#3D3A63";
const TIN = COLOR.turfDark;
const MINT = COLOR.tint.mint;
const BRASS = COLOR.goldLip;
const SUN = COLOR.gold;
const RED_TIP = COLOR.popDeep;
// A fish's shadow in the water, its length in metres by size (shadowOf in fishing.js): bigger than the fish, as a
// shadow under rippled water reads.
const STRIKE_SETTLE = 500; // ms after a cast before the pad strikes
const SHADOW_METRES = Object.freeze({ small: 0.32, medium: 0.55, big: 0.85, huge: 1.4 });
const PAPER = VAR.paper;
const NEWSPRINT = VAR.news;
const OILCLOTH = { background: `repeating-linear-gradient(135deg, ${TIN} 0 14px, #0A8A61 14px 28px)` };
const TIN_FACE = { background: `linear-gradient(180deg, #0B9468 0%, ${TIN} 55%, #066B4B 100%)`, boxShadow: "inset 0 2px 0 rgba(255,255,255,0.25), 0 10px 0 #054F38, 0 18px 30px rgba(31,27,77,0.35)" };
const BRASS_FACE = { background: `linear-gradient(180deg, #FFE08A 0%, ${SUN} 40%, ${BRASS} 100%)`, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), 0 2px 0 #9C6C00" };

// Every cast this visit, so a second sitting the same day does not deal the same bites again.
let visitCasts = 0;

const claimedOn = (save, day) => (source) => Boolean(save?.claim_days?.[`${source}:${day.slice(0, 7)}`]?.[Number(day.slice(8, 10)) - 1]);
const deviceSeed = () => getSave()?.device || "guest";
// The day's tags for a bite: its weather and season. Never the hour (the owner, 2026-11-27: no fish waits for a time of
// day), so the device's clock plays no part in what bites.
const tagsNow = () => contextOn(dayKey()).tags;
const fishingOf = (state) => state?.fishing || { log: {}, junk: {}, pity: { day: "" } };

export const fishName = (f, lang) => (f.generated ? tf("fishGenName", lang, f.generated) : t(`fish_${f.id}`, lang));
// A word's other form when strings.js has one (`key` itself when it has none), else `fallback`.
const formOr = (key, fallback, lang) => {
  const said = t(key, lang);
  return said === key ? fallback : said;
};
// A fish's name after "the" ("Could be the Pondmaster", not "the The Pondmaster"): strings.js's fishBare_<id>.
const fishBare = (f, lang) => (f.generated ? fishName(f, lang) : formOr(`fishBare_${f.id}`, fishName(f, lang), lang));
// Keys pressed in a control (a button, a field) are that control's, not the rod's; the strike pad's are the rod's.
const inControl = (event) => {
  const el = event.target;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(el.closest("button, input, select, textarea, a[href], [role='button'], [contenteditable='true']")) && !el.closest("[data-testid='fish-wait']");
};
const fishNote = (f, lang) => (f.generated ? t(`fishGenNote_${f.generated.note}`, lang) : t(`fishNote_${f.id}`, lang));
const waterName = (water, lang) => {
  const [place, spot] = water.split(":");
  const key = `fishWater_${place}_${spot}`;
  const said = t(key, lang);
  if (said !== key) return said;
  // A generated province's lake (src/game/district-waters.js) has no string of its own: it is named for its province.
  const province = spot === "lake" ? lakeProvinceName(place) : null;
  return province ? tf("fishWaterGeneratedLake", lang, { name: province }) : spot;
};
const cmOf = (mm) => (mm / 10).toFixed(1).replace(/\.0$/, "");

// The waters with fish at a place: { water ("<place>:<spot>"), spot }.
function watersAt(place, district) {
  const spots = place === PUTTINGTON ? PUTTINGTON_SPOTS : district ? spotsFor(district) : [];
  return spots.filter((spot) => spot.kind === "water" && fishOf(`${place}:${spot.id}`).length).map((spot) => ({ water: `${place}:${spot.id}`, spot: spot.id }));
}

// The Angler's first offer (1.5): day 4 to 7 after the prologue, until the notes are handed over.
export function anglerOffers(state, today) {
  if (!isPlaying(state) || metFishing(state)) return [];
  const done = state?.quests?.prologue?.done;
  if (typeof done !== "string" || dayIndex(today) - dayIndex(done) < anglerDay(done)) return [];
  return [{ id: "fish-angler", to: ANGLER, key: "fishAnglerOffer" }];
}

// Hazard's notes handed over: the log begins (empty), the first cast is at the Duck Pond.
export function meetFishing(state) {
  return state.fishing ? state : { ...state, fishing: { log: {}, junk: {}, pity: { day: "" } } };
}

// ---------------------------------------------------------------------------------------------------------------
// The water (slots town.overlay and district.overlay)
// ---------------------------------------------------------------------------------------------------------------

export function TownFishing({ errands, lang }) {
  return <FishingHost errands={errands} place={PUTTINGTON} lang={lang} />;
}

export function DistrictFishing({ errands, district, lang }) {
  return <FishingHost errands={errands} place={district?.id} district={district} lang={lang} />;
}

function FishingHost({ errands, place, district, lang }) {
  const state = useMinistryState();
  const [sitting, setSitting] = useState(null); // { water, spot }
  const [float, setFloat] = useState(null); // { dip } while a cast is in the water
  const [held, setHeld] = useState(null); // the fish held up for its photograph
  const waters = useMemo(() => (place ? watersAt(place, district) : []), [place, district]);
  const met = isPlaying(state) && metFishing(state);

  // The Angler's offer (in town only: he walks the Big Loop), and the hand-over when it is taken.
  useEffect(() => {
    if (place !== PUTTINGTON) return undefined;
    const stopOffers = setOfferSource(SOURCE, () => anglerOffers(getState(), dayKey()).map((offer) => ({ id: offer.id, to: offer.to, text: t(offer.key, getSettings().lang) })));
    const stopFacts = onFact((fact) => {
      if (fact.kind !== "town.talked" || fact?.data?.offer !== "fish-angler" || metFishing(getState())) return;
      updateState(meetFishing);
      const pond = watersAt(PUTTINGTON).find((w) => w.water === POND_WATER);
      if (pond) sit(pond);
    });
    return () => {
      stopOffers();
      stopFacts();
    };
  }, [place]);

  // The boards on the banks, and while sitting the tackle box, the rod, the float and a fish held up.
  const placed = useMemo(() => {
    if (!met) return [];
    const out = waters.map((w) => ({ id: `board:${w.spot}`, place, spot: w.spot, asset: "signpost-0bf523", height: 1.3, tap: true, params: { bank: true, color: TIN, cap: SUN } }));
    if (sitting) {
      out.push({ id: "box", place, spot: sitting.spot, nudge: 1, asset: "tackle-box-efd0ee", height: 0.4, params: { bank: true, color: TIN, cap: BRASS } });
      out.push({ id: "rod", place, spot: sitting.spot, nudge: 3, asset: "propped-fishing-rod-072978", height: 1.4, params: { bank: true, color: "#8A5A2B", cap: "#8A5A2B" } });
      // The float is the owner's own model (models/props/fishing-float.mjs); its understudy keeps the same colours.
      if (float) out.push({ id: "float", place, spot: sitting.spot, asset: "own-fishing-float", height: 0.22, dip: float.dip, sunk: Boolean(float.sunk), params: { color: COLOR.paper, cap: RED_TIP, model: { colorway: "classic" } } });
      // A fish's shadow coming in to the float before the nibbles (its size the catch's: shadowOf in fishing.js).
      if (float?.shadow) out.push({ id: "shadow", place, spot: sitting.spot, height: SHADOW_METRES[float.shadow.size] || SHADOW_METRES.small, params: { shape: "shadow", swim: float.shadow.swim } });
      // Held up for its photograph: the citizen stands, the fish in their hands.
      if (held) out.push({ id: "held", place, spot: sitting.spot, asset: held.body, height: heldHeight(held.mm, held.fit), params: { hands: true, color: held.tint, cap: held.tint, model: held.look } });
    }
    return out;
  }, [met, waters, place, sitting, float, held]);
  useEffect(() => {
    if (sitting) errands.holdUp?.(Boolean(held));
  }, [errands, sitting, held]);
  useEffect(() => setPlaced(SOURCE, placed), [placed]);
  useEffect(() => () => setPlaced(SOURCE, []), []);

  const sit = async (w) => {
    const there = await errands.sitAt(w.spot);
    if (!there) return;
    errands.frame(w.spot, "bank");
    errands.clear?.(true);
    setSitting(w);
  };
  const stand = () => {
    setFloat(null);
    setHeld(null);
    setSitting(null);
    errands.frame(null);
    errands.clear?.(false);
  };
  useEffect(() => () => {
    errands.frame(null);
    errands.clear?.(false);
  }, [errands]);

  // A tap on a board: walk over, sit down, open the box.
  const ctx = useRef({ waters, sitting });
  ctx.current = { waters, sitting };
  useEffect(
    () =>
      onPlacedTapFor(SOURCE, (id) => {
        if (!id.startsWith("board:") || ctx.current.sitting) return;
        const w = ctx.current.waters.find((x) => `board:${x.spot}` === id);
        if (w) sit(w);
      }),
    []
  );

  if (!met || !sitting) return null;
  return <AtTheWater water={sitting.water} errands={errands} onFloat={setFloat} onHold={setHeld} onCatchView={(on, close) => errands.frame(sitting.spot, on ? "catch" : "bank", { lift: on === "board", close })} heldId={`${SOURCE}:held`} onLeave={stand} lang={lang} />;
}

// ---------------------------------------------------------------------------------------------------------------
// Hazard's Waters on the map (slot world.overlay; milestone 5 section 9.1)
// ---------------------------------------------------------------------------------------------------------------
//
// The map works out the waters' stops (the Mere's jetty, every bridge); this stands the "Fishing" board at each open
// one, and when the car pulls up at one offers "Sit and fish" (the map's card, slot world.card). Sitting: the citizen
// on the jetty's end or the bridge's parapet, the bank camera, the same tin as anywhere else. Each water is one log
// and one six, whichever stop it is fished from: `hazard:<water>`.

const MAP_SOURCE = "rpg-fishing-map";
// The card's way to sit down, and the map's stops (both set while the map's fishing is up).
let sitHere = null;
let stopsNow = [];
const mapStopsNow = () => stopsNow;

const fishableStopsOf = (stops) => stops.filter((stop) => fishOf(`hazard:${stop.water}`).length);
const openStopsOf = (stops, world) => fishableStopsOf(stops).filter((stop) => waterOpen(waterById(stop.water), world?.all || world?.provinces || []));
// A boat-only landing (the owner, 2026-11-25: no lane beside it, so the car waits at the nearest one) is fished from the
// boat at anchor, never sat at from the car. `boatOnly` on a stop is this player's (src/game/overworld-ground.js: stored
// with the water's course, or no lane of theirs near); the Angler's stops leave out every landing that can be (fishing.js
// anglerStops), the same for everyone.
// The Angler's stop today: picked from every stop on the map but the landings that can be boat-only, so it is
// the same for everyone that day (the provinces and waters review, 2026-11-23); he is only there for a player to whom
// that stop is open and who can pull up at it (never a landing that is boat-only for them).
const anglerStopFor = (stops, open) =>
  anglerSeenAt(
    anglerStops(fishableStopsOf(stops)),
    open.filter((stop) => !stop.boatOnly),
    dayKey()
  );

export function MapFishing({ errands, near, world, lang }) {
  const state = useMinistryState();
  const met = isPlaying(state) && metFishing(state);
  const proved = Boolean(fishingOf(state).proved);
  const [sitting, setSitting] = useState(null); // { water, spot }
  const [float, setFloat] = useState(null);
  const [held, setHeld] = useState(null);
  // Every stop the map has, and the ones open to this player.
  const stops = useMemo(() => (errands?.waterStops ? errands.waterStops() : []), [errands, world]);
  const open = useMemo(() => openStopsOf(stops, world), [stops, world]);
  // (Only a stop with fish to catch: a landing on a water with none yet is boating's, src/rpg/ui/Boating.jsx. A landing
  // on a water with fish is fished from, as a jetty is.)
  const at = near?.kind === "water" ? fishableStopsOf(stops).find((stop) => stop.id === near.id) || null : null;

  // The boards, and while sitting the citizen, the box, the rod, the float and a fish held up.
  const placed = useMemo(() => {
    if (!met) return [];
    const out = open.map((stop) => ({ id: `board:${stop.id}`, spot: stop.id, asset: "signpost-0bf523", height: 1.3, params: { at: "foot", color: TIN, cap: SUN } }));
    // The coelacanth caught: a small brass line on Hazard's plaque at the Mere, in this player's own view (2.9).
    if (proved) for (const stop of open.filter((s) => s.kind === "jetty" && s.water === "mere")) out.push({ id: `brass:${stop.id}`, spot: stop.id, height: 0.11, params: { at: "plaque", shape: "plate", color: BRASS } });
    // The Angler's stop: him by the board, rod over his shoulder.
    const angler = anglerStopFor(stops, open);
    if (angler && sitting?.spot !== angler) out.push({ id: "angler", spot: angler, height: 1.75, figure: { id: ANGLER_BODY, params: {} }, params: { at: "foot", offset: [3.4, 0] } });
    if (sitting) {
      const me = citizenById(getSettings().citizen) || citizenById("villager-40255c");
      // Sat on the seat; stood on the deck holding a fish up for its photograph.
      out.push({ id: "me", spot: sitting.spot, nudge: 0, height: 1.7, figure: { id: me.id, params: me.params || {}, act: held ? null : "Sitting" }, params: held ? { at: "stand" } : {} });
      out.push({ id: "box", spot: sitting.spot, nudge: 1, asset: "tackle-box-efd0ee", height: 0.4, params: { color: TIN, cap: BRASS } });
      out.push({ id: "rod", spot: sitting.spot, nudge: 3, asset: "propped-fishing-rod-072978", height: 1.4, params: { color: "#8A5A2B", cap: "#8A5A2B" } });
      if (float) out.push({ id: "float", spot: sitting.spot, height: 0.22, dip: float.dip, sunk: Boolean(float.sunk), params: { at: "cast", color: COLOR.paper, cap: RED_TIP } });
      if (float?.shadow) out.push({ id: "shadow", spot: sitting.spot, height: SHADOW_METRES[float.shadow.size] || SHADOW_METRES.small, params: { at: "cast", shape: "shadow", swim: float.shadow.swim } });
      if (held) out.push({ id: "held", spot: sitting.spot, asset: held.body, height: heldHeight(held.mm, held.fit), params: { hands: true, color: held.tint, cap: held.tint, model: held.look } });
    }
    return out.map((entry) => ({ ...entry, source: MAP_SOURCE }));
  }, [met, stops, open, proved, sitting, float, held]);
  // Beside the layer's other things on the map's waters (milestone 8's course, src/rpg/ui/map-placed.js).
  useEffect(() => {
    placeOnMap(errands, MAP_SOURCE, placed);
  }, [errands, placed]);
  useEffect(() => () => placeOnMap(errands, MAP_SOURCE, []), [errands]);

  // Whether this layer has the map's camera (so its clean-up never takes it from the postcard camera at the Mere).
  const framed = useRef(false);
  const sit = (stop) => {
    if (!stop || !errands?.frame) return;
    // Never from the car at a boat-only landing: its water is fished from the boat at anchor.
    if (stop.id !== "boat" && stops.some((s) => s.id === stop.id && s.boatOnly)) return;
    framed.current = true;
    errands.frame(stop.id, "bank");
    errands.clear?.(true);
    setSitting({ water: `hazard:${stop.water}`, spot: stop.id });
  };
  const stand = () => {
    const fromBoat = sitting?.spot === "boat";
    setFloat(null);
    setHeld(null);
    setSitting(null);
    framed.current = false;
    errands?.frame?.(null);
    // From the boat: the anchor weighed and the rowing bar back (the map's own bar stays aside while afloat).
    if (fromBoat) errands?.anchor?.(false);
    else errands?.clear?.(false);
  };
  // Fishing from the boat (src/rpg/ui/Boating.jsx, "Drop anchor and fish"): at anchor, the boat is the stop. The water
  // is the one the boat lies on once anchored (not the HUD's last look), and only one with fish open to this player.
  boatFishing.start = () => {
    if (!met || !errands?.anchor?.(true)) return false;
    const water = errands.boat?.()?.water;
    if (!water || !openStopsOf([{ water }], world).length) {
      errands.anchor(false);
      return false;
    }
    sit({ id: "boat", water });
    return true;
  };
  // Sat in the boat: stood up if the boat is no longer at anchor (landed, the map redrawn under it) or the layer is
  // no longer this player's.
  const fromBoat = sitting?.spot === "boat";
  useEffect(() => {
    if (!fromBoat) return undefined;
    if (!met) {
      stand();
      return undefined;
    }
    const id = setInterval(() => {
      if (!errands?.boat?.()?.anchored) stand();
    }, 500);
    return () => clearInterval(id);
  }, [fromBoat, met, errands]); // eslint-disable-line react-hooks/exhaustive-deps
  // (Gone while sat in the boat: the anchor weighed too, so the boat is never left at anchor with nothing to fish.)
  const sittingRef = useRef(sitting);
  sittingRef.current = sitting;
  useEffect(() => () => {
    if (!framed.current) return;
    errands?.frame?.(null);
    if (sittingRef.current?.spot === "boat") errands?.anchor?.(false);
    else errands?.clear?.(false);
  }, [errands]);
  sitHere = sit;
  stopsNow = stops;
  useEffect(
    () => () => {
      sitHere = null;
      stopsNow = [];
      boatFishing.start = null;
    },
    []
  );

  // Pulled up at a stop (and not sat down yet): the map's card says where, and offers the seat.
  useEffect(() => {
    if (!at || sitting) return undefined;
    return fillSlot("world.card", { id: "ministry-fishing", Component: WaterStopCard });
  }, [at, sitting]);

  if (!met || !sitting) return null;
  // (From the boat, never the coelacanth: it bites only at Hazard's jetty, the owner, 2026-11-23.)
  return <AtTheWater water={sitting.water} legend={sitting.spot !== "boat"} leaveLabel={sitting.spot === "boat" ? "boatWeigh" : "fishLeave"} errands={errands} onFloat={setFloat} onHold={setHeld} onCatchView={(on, close) => errands?.frame?.(sitting.spot, on ? "catch" : "bank", { lift: on === "board", close })} heldId={`${MAP_SOURCE}:held`} onLeave={stand} lang={lang} />;
}

// The map's card at a water's stop: the water's name, Hazard's word on it, and "Sit and fish" (or why not yet).
function WaterStopCard({ near, world, lang }) {
  const state = useMinistryState();
  const water = near?.kind === "water" ? waterOfStop(near.id) : null;
  if (!water) return null;
  const met = isPlaying(state) && metFishing(state);
  const isOpen = waterOpen(water, world?.all || world?.provinces || []);
  const line = !isOpen ? t(`fishMapClosed_${water.id}`, lang) : !met ? t("fishMapNotMet", lang) : t(`fishMapLine_${water.id}`, lang);
  // The Angler's stop: his word on what is about here today.
  const here = isOpen && met && anglerStopFor(mapStopsNow(), openStopsOf(mapStopsNow(), world)) === near.id;
  const tip = here ? anglerTip(`hazard:${water.id}`, dayKey(), fishingOf(state).log) : null;
  const said = tip ? tf(tip.key, lang, { fish: fishBare(tip.fish, lang), rhythm: (tip.rhythm || []).join(", ") }) : null;
  // A bank stop says which reach of the river it is on (the owner, 2026-11-23: "The Duckway", upper or lower bank).
  const reach = /-bank-(upper|lower)$/.exec(near.id)?.[1] || null;
  // A landing fished from (the new waters, the owner, 2026-11-27): it says so, and says where the boat stands, as its own
  // card did, to everyone.
  const landing = /-landing$/.test(String(near.id));
  // A boat-only landing (this player's: the map's stop says so): fished from the boat at anchor, not from the car.
  const boatOnly = Boolean(mapStopsNow().find((stop) => stop.id === near.id)?.boatOnly);
  // At the Mere's jetty, once the player has met Gill: the Far Rower's boat as a postcard (m5 3.9).
  const postcard = mapPostcardHere(state, near.id, world);
  return (
    <section data-testid="fishing-stop-card" className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("fishMapEyebrow", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{t(water.name, lang)}</h2>
        {reach && <p data-testid="fishing-stop-reach" className="text-sm font-extrabold">{t(`fishMapBank_${reach}`, lang)}</p>}
        {landing && <p data-testid="fishing-stop-reach" className="text-sm font-extrabold">{t("fishMapLanding", lang)}</p>}
        <p className="text-sm font-bold text-dim">{line}</p>
        {water.id === "mere" && isOpen && fishingOf(state).proved && (
          <p data-testid="fishing-brass-line" className="mt-1 self-start rounded-sm px-2 py-0.5 font-mono text-note font-bold" style={BRASS_FACE}>
            {renderName(getSave()?.name) ? tf("fishPlaque", lang, { name: renderName(getSave()?.name) }) : t("fishPlaqueNoName", lang)}
          </p>
        )}
        {said && (
          <p data-testid="fishing-angler-tip" className="mt-1 text-sm font-bold text-ink">
            {t("fishAnglerHere", lang)} {said}
          </p>
        )}
      </div>
      {isOpen && met && boatOnly && <p data-testid="fishing-stop-boat-only" className="m-0 text-note font-bold text-dim">{t(boatMended(state) ? "fishMapBoatOnly" : "fishMapBoatOnlyNotYet", lang)}</p>}
      {isOpen && met && !boatOnly && (
        <button type="button" onClick={() => sitHere?.({ id: near.id, water: water.id })} data-testid="fishing-stop-sit" className={cn("btn btn-primary gap-2.5 short:h-14", !postcard && "mb-1.5")}>
          {t("fishMapSit", lang)}
        </button>
      )}
      {water.id === "mere" && isOpen && met && !boatMended(state) && <p className="m-0 text-note font-bold text-dim">{t("boatNotYet", lang)}</p>}
      {landing && isOpen && met && !boatMended(state) && <p className="m-0 text-note font-bold text-dim">{t("boatNotYet", lang)}</p>}
      <BoatKey near={near} lang={lang} className={postcard ? "" : "mb-1.5"} />
      {postcard && (
        <button type="button" onClick={() => openMapPostcard(near.id)} data-testid="fishing-stop-postcard" className="btn btn-secondary mb-1.5 gap-2.5 short:h-12">
          <Camera aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
          {t("fishMapPostcard", lang)}
        </button>
      )}
    </section>
  );
}

// The engines report a tap here (src/lib/placed.js); only this layer's own.
function onPlacedTapFor(source, listener) {
  return onPlacedTap((id, from) => from === source && listener(id));
}

// ---------------------------------------------------------------------------------------------------------------
// At the water: the box, the wait, the board, the notes
// ---------------------------------------------------------------------------------------------------------------

function AtTheWater({ water, legend = true, leaveLabel = "fishLeave", errands, onFloat, onHold, onCatchView, heldId = null, onLeave, lang }) {
  const state = useMinistryState();
  const wide = useWideScreen();
  const today = dayKey();
  const [phase, setPhase] = useState("box"); // box | wait | fight | caught | missed | junk
  const [under, setUnder] = useState(false); // the float is under: Strike!
  const [quiet, setQuiet] = useState(false); // a fish the log knows: the pad says nothing, the float tells
  const [fight, setFight] = useState(null); // { fight, bite, how } while a big one is played
  // The catch beat (the owner, 2026-11-30): the kind of moment ("new", "rare", "legendary") while it shows, before the
  // board. A repeat catch has none.
  const [beat, setBeat] = useState(null);
  // Where the camera is: on the bank (false), or on the citizen holding up a catch from over the water, for the beat
  // ("beat", them in the middle) or the board ("board", them high in the picture, over the panel).
  const catchViewOn = useRef(false);
  const catchView = (on) => {
    if (catchViewOn.current === on) return;
    catchViewOn.current = on;
    onCatchView?.(on, !wide); // nearer on a phone's narrow view
  };
  const [cast, setCast] = useState(null); // { bite, at (ms) }
  const [line, setLine] = useState(null); // the status line under the float
  const [result, setResult] = useState(null);
  const [notes, setNotes] = useState(false); // the phone's notes page
  const [pictures, setPictures] = useState({});
  const timers = useRef([]);
  const dips = useRef(0);
  const shadow = useRef(null); // { size, swim } while a fish's shadow is in the water
  const pulled = useRef(null); // when the pull was shown (ms)
  const struck = useRef(null); // the cast already struck at: a press and its click, or a key and the pad's click, strike once
  const angling = trackOf(state.ledger, "angling").step;
  const fishing = fishingOf(state);
  const firstEver = !Object.keys(fishing.log).length && !Object.keys(fishing.junk).length;

  useEffect(() => {
    let live = true;
    fishPictures().then((rows) => live && setPictures(rows));
    return () => {
      live = false;
    };
  }, [result]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => () => clearTimers(), []);
  const later = (seconds, act) => timers.current.push(setTimeout(act, Math.max(0, seconds * 1000)));

  // `sunk`: the pull, the float right under and staying there (a nibble only dips it).
  const dip = (sunk = false) => {
    dips.current += 1;
    onFloat({ dip: dips.current, shadow: shadow.current, sunk });
  };
  // The shadow in (or, null, gone: it dives with the pull, or the line comes in).
  const showShadow = (next) => {
    shadow.current = next;
    onFloat({ dip: dips.current, shadow: next });
  };

  const doCast = () => {
    clearTimers();
    setBeat(null);
    catchView(false);
    setResult(null);
    setNotes(false);
    onHold(null);
    const s = getState();
    const f = fishingOf(s);
    const base = Object.values(f.log).reduce((n, e) => n + e.n, 0) + Object.values(f.junk).reduce((n, k) => n + k, 0) + Object.entries(f.pity || {}).reduce((n, [k, v]) => n + (k === "day" ? 0 : v), 0);
    visitCasts += 1;
    const first = water === POND_WATER && !Object.keys(f.log).length && !Object.keys(f.junk).length;
    const bite = biteFor({ seed: deviceSeed(), day: today, water, n: `${base}.${visitCasts}`, tags: tagsNow(), angling, state: s, first, legend });
    const at = performance.now();
    pulled.current = null;
    setUnder(false);
    // A fish already in the log gives no "Strike now": the player knows its rhythm (the owner, 2026-11-28:
    // planning doc fishing-fun-review-2026-11-28, item 6). A new one, or one taking pity, still does.
    setQuiet(bite.kind === "fish" && Boolean(f.log[bite.fish.id]) && !bite.pity);
    setFight(null);
    setCast({ bite, at });
    setPhase("wait");
    setLine(t("fishCasting", lang));
    soundFX.playReel();
    shadow.current = null;
    onFloat({ dip: dips.current, shadow: null });
    later(0.5, () => {
      soundFX.playPlip();
      setLine(t("fishWaiting", lang));
    });
    // A shadow comes in to the float before the nibbles, sized by what is coming (the owner, 2026-11-28, item 4).
    const comes = shadowAt(bite);
    later(comes, () => showShadow({ size: bite.shadow || "small", swim: Number(Math.max(0.4, bite.wait - comes).toFixed(2)) }));
    if (bite.kind === "junk") {
      later(bite.wait, () => {
        dip();
        soundFX.playGloop();
        buzz(BUZZ.pull);
        land({ bite, at }, null);
      });
      return;
    }
    for (const event of bite.events) {
      later(event.at, () => {
        if (event.kind === "pull") shadow.current = null; // it dives with the pull
        dip(event.kind === "pull");
        if (event.kind === "nibble") {
          soundFX.playPlip(true);
          buzz(BUZZ.nibble);
          setLine(t("fishNibble", lang));
        } else {
          // The window runs from when the pull is seen, so a slow frame never costs the player the fish.
          pulled.current = performance.now();
          setUnder(true);
          soundFX.playGloop();
          buzz(BUZZ.pull);
          setLine(t("fishPull", lang));
          later(bite.window, () => land({ bite, at }, null));
        }
      });
    }
  };

  // A strike (or none, `at` null): caught, or off; junk comes up whatever.
  const land = (now, at) => {
    clearTimers();
    shadow.current = null;
    const { bite } = now;
    onFloat(null);
    if (bite.kind === "junk") {
      let out = null;
      updateState((s) => {
        out = landJunk(s, bite.junk);
        return out.state;
      });
      reportFacts(out.facts);
      soundFX.playSplash();
      setResult({ junk: bite.junk });
      setPhase("junk");
      return;
    }
    const how = strikeResult(bite, at);
    if (how !== "caught") {
      updateState((s) => noteMiss(s, bite.fish.id, today));
      setResult({ how, fish: bite.fish, pity: missesToday(getState(), bite.fish.id, today) >= PITY_AFTER });
      setPhase("missed");
      return;
    }
    // A big one, or a rare one, is played first (unless the camera is calm); the rest come straight in.
    if (fights(bite.fish, bite.mm) && !getSettings().calmCamera) {
      setFight({ fight: fightFor({ seed: deviceSeed(), fish: bite.fish, mm: bite.mm }), bite, how });
      setPhase("fight");
      dip(); // the float back up on the line, bobbing as the fish turns
      return;
    }
    landed(bite, how);
  };

  // On the board: logged, paid, its facts, and held up over the water.
  const landed = (bite, how) => {
    onFloat(null);
    const pitied = missesToday(getState(), bite.fish.id, today) >= PITY_AFTER;
    const save = getSave();
    const claimed = claimedOn(save, today);
    let out = null;
    updateState((s) => {
      out = landCatch(s, { fish: bite.fish, water, mm: bite.mm, day: today, claimed, loggedPaid: (id) => `${LOG_CLAIM}:${id}` in (save?.claimed || {}) });
      return out.state;
    });
    // The slots are chosen again against the save as it is when written (another tab may have paid one).
    let day = [];
    let once = [];
    if (out.claims.day.length || out.claims.once.length) {
      updateSave((s) => {
        const written = withDayClaims(s, out.claims.day, [CATCH_CLAIMS]);
        day = written.paid;
        once = out.claims.once.filter(([key]) => !(key in (s.claimed || {})));
        return once.reduce((next, [key, coins]) => withClaim(next, key, coins), written.save);
      });
    }
    reportFacts(out.facts);
    const moment = catchMoment(bite.fish, out.isNew);
    setResult({
      moment,
      times: out.entry?.n || 1,
      bestMm: out.entry?.best || bite.mm,
      how,
      fish: bite.fish,
      mm: bite.mm,
      pity: pitied,
      isNew: out.isNew,
      best: out.best,
      paid: day.some(([source]) => CATCH_CLAIMS.includes(source)),
      logPaid: once.length > 0 || day.some(([source]) => source === LOG_NEW_CLAIM),
      proved: out.proved,
    });
    onHold({ body: bodyOf(bite.fish), tint: bite.fish.tint, look: lookOf(bite.fish), mm: bite.mm, fit: heldScale(bite.fish) });
    // The camera turns to the citizen holding it up, for the beat and the board, so the photograph is of them too.
    catchView(CATCH_BEAT[moment] ? "beat" : "board");
    setPhase("caught");
    // A repeat comes straight to the board with the pencil; a new, rare or legendary one is held up first (skippable),
    // each a little bigger, every sound only a little above the music.
    if (!CATCH_BEAT[moment]) {
      soundFX.playPaper("pencil");
      return;
    }
    setBeat(moment);
    if (moment === "legendary") soundFX.playFanfare();
    else soundFX.playMoment("catch");
    if (moment === "rare") soundFX.playMoment("rare");
    later(CATCH_BEAT[moment], () => skipBeat());
  };
  // The beat over: the board rises and the camera lifts the citizen above it.
  const skipBeat = () => {
    setBeat(null);
    if (catchViewOn.current) catchView("board");
  };

  // A strike before the pull is seen is too keen; after, it is timed from the pull as shown.
  const strike = () => {
    if (phase !== "wait" || !cast) return;
    // Not in the first half second of a cast: a double tap on Cast again (or a second Enter) lands on the pad
    // (adversarial review 2026-11-28, item 1); no fish nibbles that soon (WAIT, SHADOW_FROM).
    if (performance.now() - cast.at < STRIKE_SETTLE) return;
    if (cast.bite.kind !== "fish" || struck.current === cast) return;
    struck.current = cast;
    const seen = pulled.current;
    land(cast, seen == null ? 0 : cast.bite.pull + (performance.now() - seen) / 1000);
  };
  // Space or Enter strikes on a keyboard, while waiting.
  useEffect(() => {
    if (phase !== "wait") return undefined;
    const key = (event) => {
      if (event.repeat || inControl(event)) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        strike();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // Space or Enter (or a tap anywhere) skips the catch beat to the board.
  useEffect(() => {
    if (!beat) return undefined;
    // Held keys too: a strike's Enter held down must neither skip the beat by repeating nor click what comes next.
    const key = (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) skipBeat();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [beat]);

  // While the picture is taken the fish stays held up: Cast again and Let it go wait for it (adversarial review
  // 2026-11-28, item 2: casting mid-capture photographed the empty bank over the fish's last picture).
  const [snapping, setSnapping] = useState(false);
  const photograph = async () => {
    if (!result?.fish || snapping) return;
    const taken = result;
    setSnapping(true);
    try {
      soundFX.playShutter();
      buzz(BUZZ.shutter);
      await new Promise((resolve) => setTimeout(resolve, 450));
      // Centred on the fish held up (it sits in the upper part of the view, clear of the panel), not the middle.
      const box = heldId ? errands.boundsOf?.(heldId) : null;
      const tall = typeof window !== "undefined" ? window.innerHeight : 0;
      const seen = box && box.inView !== false && tall > 0;
      const centerY = seen ? (box.y + box.height / 2) / tall : null;
      // About the citizen's height round the fish (a fish held up is about a fifth of them, give or take).
      const share = seen ? Math.min(1, Math.max(0.35, (box.height / tall) * 4.5)) : 1;
      const big = await errands.capture(4 / 3, { centerY, tall: share });
      const blob = await smallPicture(big);
      if (blob) await keepFishPicture(taken.fish.id, blob, { day: today, mm: taken.mm });
      reportFact("photo.taken", { subject: "fish", fish: taken.fish.id });
      setResult((r) => (r && r.fish === taken.fish && r.mm === taken.mm ? { ...r, photographed: true } : r));
    } finally {
      setSnapping(false);
    }
  };
  const letGo = () => {
    if (snapping) return;
    soundFX.playSplash();
    onHold(null);
    setBeat(null);
    catchView(false);
    setLine(t("fishReleased", lang));
    setResult(null);
    setPhase("box");
  };
  // One tap back on the water (the owner, 2026-11-28: planning doc fishing-fun-review-2026-11-28, item 5): the fish goes
  // back and the line goes out again.
  const letGoAndCast = () => {
    if (snapping) return;
    soundFX.playSplash();
    onHold(null);
    doCast();
  };
  const leave = () => {
    clearTimers();
    catchViewOn.current = false; // the host gives the view back as it stands the citizen up
    shadow.current = null;
    onFloat(null);
    onHold(null);
    onLeave();
  };

  // The keyboard follows the water (final review, browser pass): each step puts the focus on its main key (the pad in
  // the wait and the fight) unless the player is on the Leave key, and Escape stands up as that key does (or closes
  // the phone's notes page).
  const water$ = useRef(null);
  const leaveKey = useRef(null);
  useEffect(() => {
    if (document.activeElement === leaveKey.current) return;
    water$.current?.querySelector("[data-autofocus]")?.focus({ preventScroll: true });
  }, [phase, notes, fight, beat]);
  const escape = useRef(null);
  escape.current = () => (notes ? setNotes(false) : leave());
  useEffect(() => {
    const key = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      escape.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const paid = paidToday(claimedOn(getSave(), today));
  const box = <TackleBox water={water} today={today} state={state} paid={paid} firstEver={firstEver} onCast={doCast} onNotes={wide ? null : () => setNotes(true)} line={phase === "box" ? line : null} lang={lang} />;
  const page = <NotesPage water={water} state={state} pictures={pictures} lang={lang} />;
  let main = box;
  const row = phase === "wait" ? (
    <WaitRow water={water} today={today} state={state} under={under} quiet={quiet} onStrike={strike} wide={wide} lang={lang} />
  ) : phase === "fight" && fight ? (
    <FightRow key={fight.bite.mm} {...fight} state={state} wide={wide} onTurn={dip} onLanded={() => landed(fight.bite, fight.how)} lang={lang} />
  ) : null;
  if (phase === "caught") main = <MeasuringBoard result={result} ruler={rulerFor(fishOf(water), result?.fish)} wide={wide} busy={snapping} onPhoto={photograph} onRelease={letGo} onCastAgain={letGoAndCast} lang={lang} />;
  if (phase === "missed") main = <Missed result={result} onCast={doCast} lang={lang} />;
  if (phase === "junk") main = <Junk result={result} onCast={doCast} lang={lang} />;
  if (!wide && notes && phase === "box") main = <PhoneNotes onBack={() => setNotes(false)} lang={lang}>{page}</PhoneNotes>;

  return (
    <div ref={water$} data-testid="fishing" className="pointer-events-none fixed inset-0 z-dialog text-ink">
      <button ref={leaveKey} type="button" aria-label={t(leaveLabel, lang)} onClick={leave} className="pointer-events-auto absolute left-4 z-hud top-[max(1.4rem,env(safe-area-inset-top))] flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lip">
        <ChevronLeft aria-hidden="true" className="h-6 w-6" strokeWidth={2.8} />
      </button>
      {phase === "wait" && <span className="sr-only">{t("fishFloat", lang)}</span>}
      {phase === "caught" && beat && result?.fish ? (
        <CatchBeat result={result} moment={beat} wide={wide} onSkip={skipBeat} lang={lang} />
      ) : row ? (
        <div className={cn("pointer-events-auto absolute inset-x-0 mx-auto rounded-[26px]", wide ? "bottom-4 w-[min(1120px,94vw)] p-4" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))] w-[calc(100%-20px)] max-w-[460px] p-3")} style={OILCLOTH}>
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md px-4 py-1 text-speech font-bold text-[#4A3300]" style={{ ...NEWS, ...BRASS_FACE }}>
            {waterName(water, lang)}
          </div>
          {row}
        </div>
      ) : wide ? (
        // The notes take the height of what stands beside them (the box or the board), scrolling within it, so the two
        // cards line up top and bottom with no empty stripe over the notes (the owner, 2026-11-30).
        <div className="pointer-events-auto absolute inset-x-0 bottom-4 mx-auto grid max-h-[calc(100dvh-6rem)] w-[min(1120px,94vw)] grid-cols-[1.15fr_1fr] items-stretch gap-5 rounded-[26px] p-4" style={OILCLOTH}>
          <div className="max-h-[calc(100dvh-8rem)] min-w-0 overflow-y-auto rounded-key">{main}</div>
          <div className="relative min-h-[300px] min-w-0">
            <div className="absolute inset-0 overflow-y-auto rounded-control">{page}</div>
          </div>
        </div>
      ) : (
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 mx-auto w-full max-w-[460px] px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">{main}</div>
      )}
    </div>
  );
}

// The tackle box open: the brass plate on its lid, who is biting today, the day's pay, Cast.
function TackleBox({ water, today, state, paid, firstEver, onCast, onNotes, line, lang }) {
  const about = bitingToday(water, today);
  const log = fishingOf(state).log;
  const done = paid >= CATCH_CLAIMS.length;
  return (
    <section data-testid="fish-box" className="relative rounded-key p-4 pt-5 text-white" style={TIN_FACE}>
      <div className="mx-auto -mt-1 mb-3 flex w-fit items-center gap-2 rounded-md px-4 py-1.5 text-name font-bold text-[#4A3300]" style={{ ...NEWS, ...BRASS_FACE }}>
        {tf("fishWaterPlate", lang, { water: waterName(water, lang) })}
      </div>
      {done && (
        <p aria-hidden="true" className="absolute right-4 top-3 m-0 -rotate-6 text-name leading-none text-white/85" style={HAND}>
          {t("fishPaidDone", lang)}
        </p>
      )}
      {firstEver && (
        <div className="mb-3 -rotate-1 rounded-md px-3 py-2 text-name leading-[1.15] shadow-[0_2px_4px_rgba(31,27,77,0.25)]" style={{ ...HAND, color: PENCIL, background: PAPER }}>
          <p className="m-0">{t("fishAnglerHandover", lang)}</p>
          <p className="m-0 mt-1">{t("fishFirstTip", lang)}</p>
        </div>
      )}
      <div className="rounded-2xl p-3" style={{ background: MINT }}>
        <div className="mb-2 flex items-baseline justify-between gap-2 text-[#054F38]">
          <h2 className="m-0 text-read font-extrabold">{t("fishBiting", lang)}</h2>
          <span className="text-note font-bold">{tf("fishAboutCount", lang, { n: about.length })}</span>
        </div>
        <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
          {about.map((f) => (
            <li key={f.id} className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-white/70 px-1 py-2 text-center">
              <FishPicture fish={f} caught={Boolean(log[f.id])} className="h-9 w-16" label={log[f.id] ? fishName(f, lang) : t("fishSilhouette", lang)} />
              <span className="line-clamp-2 text-fine font-bold leading-[1.15] text-[#054F38]">{log[f.id] ? fishName(f, lang) : t("fishUnknown", lang)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p role="status" aria-live="polite" className="m-0 mt-3 min-h-5 text-center text-note font-bold text-white/90">
        {line || (done ? t("fishPaidDoneLine", lang) : tf("fishPaidCount", lang, { n: paid }))}
      </p>
      <div className="mt-3 flex gap-2">
        {onNotes && (
          <button type="button" onClick={onNotes} className="h-14 flex-1 whitespace-nowrap rounded-2xl px-2 text-read font-extrabold text-[#4A3300]" style={BRASS_FACE}>
            {t("fishLog", lang)}
          </button>
        )}
        <button type="button" data-autofocus onClick={onCast} className="h-14 flex-[1.4] rounded-2xl bg-white text-[18px] font-extrabold text-[#054F38] shadow-[0_5px_0_#054F38] active:translate-y-0.5">
          {t("fishCast", lang)}
        </button>
      </div>
    </section>
  );
}

const Key = ({ children, dark }) => (
  <kbd className={cn("mx-0.5 inline-block rounded-md border border-b-[3px] px-2 py-px font-sans text-fine font-extrabold", dark ? "border-[#4A3300]/45 bg-[#4A3300]/10" : "border-white/45 bg-white/20")}>{children}</kbd>
);

// A string with {key} in it, the key drawn as a keycap.
function WithKey({ text, cap }) {
  const [before, after = ""] = text.split("{key}");
  return (
    <>
      {before}
      <Key>{cap}</Key>
      {after}
    </>
  );
}

// The card beside the pad: the rhythms known here while waiting, Hazard on the line while playing a fish.
function SideCard({ wide, children }) {
  return (
    <div className={cn("rounded-2xl px-3.5 py-2.5", wide ? "flex h-full flex-col justify-center" : "mt-2")} style={{ background: NEWSPRINT }}>
      {children}
    </div>
  );
}

const Row = ({ wide, card, pad }) =>
  wide ? (
    <div className="grid grid-cols-[300px_1fr] gap-4">
      {card}
      {pad}
    </div>
  ) : (
    <div className="flex flex-col gap-2.5">
      {card}
      {pad}
    </div>
  );

// The wait: "Wait for it…" until the float goes under, then "Strike!" in brass. The whole pad strikes. For a fish the
// log knows (`quiet`), the pad stays as it is and only its little float goes under: the float, the plop and the
// rhythm on the card are the tell (screen readers still hear it).
function WaitRow({ water, today, state, under: down, quiet = false, onStrike, wide, lang }) {
  const under = down && !quiet;
  const log = fishingOf(state).log;
  const about = bitingToday(water, today);
  const known = about.filter((f) => log[f.id]);
  const rest = about.length - known.length;
  const card = (
    <SideCard wide={wide}>
      <p className="m-0 text-note font-bold" style={NEWS}>
        {t("fishRhythmsHere", lang)}
      </p>
      {known.length ? (
        <ul className={cn("m-0 list-none p-0 leading-[1.2]", wide ? "text-head" : "text-name")} style={{ ...HAND, color: PENCIL }}>
          {known.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-2">
              {fishName(f, lang)} <Rhythm rhythm={f.rhythm} lang={lang} />
            </li>
          ))}
          {wide && rest > 0 && <li className="opacity-55">{tf("fishRhythmsMore", lang, { n: rest })}</li>}
        </ul>
      ) : (
        <p className="m-0 text-name leading-tight" style={{ ...HAND, color: PENCIL }}>
          {t("fishRhythmsNone", lang)}
        </p>
      )}
    </SideCard>
  );
  const pad = (
    <button
      type="button"
      data-testid="fish-wait"
      data-autofocus
      aria-label={t("fishStrike", lang)}
      onPointerDown={onStrike}
      onClick={onStrike}
      className={cn("flex w-full flex-col items-center justify-center rounded-[24px] text-center active:translate-y-0.5", wide ? "h-[214px]" : "h-[min(30vh,230px)]")}
      style={under ? { ...BRASS_FACE, boxShadow: `${BRASS_FACE.boxShadow}, 0 0 0 5px rgba(255,197,51,0.55), 0 0 40px 10px rgba(255,197,51,0.5)` } : TIN_FACE}
    >
      {!under && (
        <svg aria-hidden="true" data-under={down ? "quiet" : undefined} width="110" height="26" viewBox="0 0 120 28" className="opacity-80">
          <ellipse cx="60" cy="16" rx="56" ry="10" fill="none" stroke="#fff" strokeWidth="2" opacity={down ? ".6" : ".35"} />
          <ellipse cx="60" cy="16" rx="34" ry="6" fill="none" stroke="#fff" strokeWidth="2" opacity=".6" />
          {!down && <path d="M60 2 l6 10 h-12 z" fill={RED_TIP} />}
          {!down && <rect x="55" y="12" width="10" height="6" rx="2" style={{ fill: PAPER }} />}
          {down && <ellipse cx="60" cy="16" rx="12" ry="3" fill="#fff" opacity=".7" />}
        </svg>
      )}
      {quiet && (
        <span role="status" aria-live="assertive" className="sr-only">
          {down ? t("fishStrikeNow", lang) : ""}
        </span>
      )}
      <span role={quiet ? undefined : "status"} aria-live={quiet ? undefined : "assertive"} className={cn("mt-1 leading-none", under ? "text-[#4A3300]" : "text-white", under ? (wide ? "text-[54px]" : "text-[46px]") : wide ? "text-[40px]" : "text-[34px]")} style={{ fontFamily: "var(--font-display)" }}>
        {under ? t("fishStrikeNow", lang) : t("fishWaitForIt", lang)}
      </span>
      <span className={cn("mt-2 text-note font-bold", under ? "text-[#4A3300]" : "text-white/85")}>
        {under ? (
          wide ? (
            <>
              {t("fishUnder", lang)} <Key dark>{t("fishKeySpace", lang)}</Key> {t("fishOrClick", lang)}
            </>
          ) : (
            t("fishUnderTap", lang)
          )
        ) : wide ? (
          <>
            {t("fishWaitHintKeys", lang)} · <Key>{t("fishKeySpace", lang)}</Key> {t("fishOrClick", lang)}
          </>
        ) : (
          t("fishWaitHintTouch", lang)
        )}
      </span>
    </button>
  );
  return <Row wide={wide} card={card} pad={pad} />;
}

// Hazard's lines on the line: a run's by the fish's temper (TEMPERS in fishing.js), a rest's by how it feels (restTone).
const HAZARD_RUNS = {
  steady: ["fishHazardRun_2", "fishHazardRun_3"],
  sprinter: ["fishHazardRunSprint_1", "fishHazardRun_2"],
  sulker: ["fishHazardRun_1", "fishHazardRun_3"],
  zigzag: ["fishHazardRunZigzag_1", "fishHazardRun_3"],
};
const HAZARD_ON_LINE = {
  rest: ["fishHazardRest_1", "fishHazardRest_2"],
  heavy: ["fishHazardRestHeavy_1", "fishHazardRestHeavy_2"], // a sulker's heavy rest, reeling slowly
  quick: ["fishHazardRestQuick_1", "fishHazardRestQuick_2"], // a sprinter's short rest, reeling fast
  tight: ["fishHazardTight_1", "fishHazardTight_2"],
};
// Past this, the fish is spent enough that reeling works even as it runs (tiredAt in fishing.js), and the pad says so.
const TIRED_SHOWN = 0.6;
const ON_LINE_STATUS = { left: "fishRunLeft", right: "fishRunRight", rest: "fishResting", heavy: "fishRestingHeavy", quick: "fishRestingQuick", tight: "fishTight" };
const kindAt = (fight, t) => {
  const phase = fightPhase(fight, t);
  return phase.kind === "run" ? (phase.dir < 0 ? "left" : "right") : "rest";
};

// Playing the fish (option B): drag the brass knob against the run, hold the middle to reel while it rests, ease off
// when the line sings. Arrow keys pull and Space reels on a keyboard. Landed, it goes to the measuring board.
function FightRow({ fight, bite, state, wide, onTurn, onLanded, lang }) {
  const [view, setView] = useState(() => ({ ...fightStart(fight), kind: kindAt(fight, 0), pull: 0, reeling: false }));
  const input = useRef({ pull: 0, hold: false, keys: { left: false, right: false, space: false } });
  const track = useRef(null);
  const said = useRef({ run: 0, rest: 0, tight: 0 }); // how many of each have begun, so each pool takes its turn
  const landedOnce = useRef(false);
  const onLandedRef = useRef(onLanded);
  onLandedRef.current = onLanded;
  const onTurnRef = useRef(onTurn);
  onTurnRef.current = onTurn;

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let st = fightStart(fight);
    let reelAt = 0;
    let buzzAt = 0;
    let kind = null;
    let landing = 0;
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const keys = input.current.keys;
      const keyed = keys.left || keys.right || keys.space;
      const move = keyed ? { pull: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), hold: keys.space } : input.current;
      st = fightStep(fight, st, move, dt);
      if (st.kind !== kind) {
        const group = st.kind === "left" || st.kind === "right" ? "run" : st.kind;
        said.current[group] += 1;
        if (st.kind === "left" || st.kind === "right") soundFX.playGloop();
        kind = st.kind;
        onTurnRef.current?.();
      }
      const reeling = move.hold && Math.abs(move.pull) < FIGHT_CENTRE;
      if (reeling && st.kind === "rest" && now > reelAt) {
        soundFX.playReel();
        reelAt = now + 450;
      }
      if (st.tight && now > buzzAt) {
        buzz(BUZZ.nibble);
        buzzAt = now + 400;
      }
      setView({ ...st, pull: move.pull, reeling });
      if (st.landed) {
        if (!landedOnce.current) {
          landedOnce.current = true;
          soundFX.playSplash();
          landing = setTimeout(() => onLandedRef.current(), 250);
        }
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const key = (down) => (event) => {
      if (down && inControl(event)) return;
      const k = input.current.keys;
      if (event.key === "ArrowLeft") k.left = down;
      else if (event.key === "ArrowRight") k.right = down;
      else if (event.key === " ") k.space = down;
      else return;
      event.preventDefault();
    };
    const keyDown = key(true);
    const keyUp = key(false);
    // Keys let go while the window is away never send their keyup: let them all go.
    const letGo = () => {
      input.current.keys = { left: false, right: false, space: false };
      input.current.hold = false;
      input.current.pull = 0;
    };
    const hidden = () => document.visibilityState === "hidden" && letGo();
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", letGo);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(landing);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", letGo);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [fight]);

  // The thumb across the pad: its distance from the middle is the pull; a press is a hold.
  const pointer = (event, hold) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return;
    const pull = Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / (box.width * 0.4)));
    input.current.pull = hold ? pull : 0;
    input.current.hold = hold;
  };

  const kind = view.kind;
  const tight = kind === "tight";
  // The temper's rest (TEMPERS in fishing.js): a sulker's is heavy and reels slowly, a sprinter's is short and reels fast.
  const rest = kind === "rest" ? restTone(fight) : null;
  const run = kind === "left" || kind === "right";
  const lines = run ? HAZARD_RUNS[fight.temper] || HAZARD_RUNS.steady : HAZARD_ON_LINE[rest || kind];
  const turn = Math.max(0, said.current[run ? "run" : kind] - 1);
  const known = fishingOf(state).log[bite.fish.id];
  const card = (
    <SideCard wide={wide}>
      <p className="m-0 text-note font-bold" style={NEWS}>
        {t("fishOnLine", lang)}
      </p>
      <p className={cn("m-0 leading-[1.15]", wide ? "text-[23px]" : "text-name")} style={{ ...HAND, color: PENCIL }}>
        {t(lines[turn % lines.length], lang)} {known && (bite.fish.rare || bite.fish.legendary) ? tf("fishHazardBig", lang, { fish: fishBare(bite.fish, lang) }) : ""}
      </p>
      {wide && (
        <p className="m-0 mt-3 text-[18px] leading-tight opacity-75" style={{ ...HAND, color: PENCIL }}>
          {t("fishFightSmall", lang)}
        </p>
      )}
    </SideCard>
  );
  const hint = wide ? (
    <>
      <Key>←</Key>
      <Key>→</Key> <WithKey text={t("fishFightHintKeys", lang)} cap={t("fishKeySpace", lang)} />
    </>
  ) : (
    t("fishFightHintTouch", lang)
  );
  const knobAt = 50 + (view.pull || 0) * 40;
  const pad = (
    <div
      data-testid="fish-fight"
      data-autofocus
      tabIndex={0}
      role="application"
      aria-label={t("fishFightPad", lang)}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pointer(event, true);
      }}
      onPointerMove={(event) => input.current.hold && pointer(event, true)}
      onPointerUp={(event) => pointer(event, false)}
      onPointerCancel={(event) => pointer(event, false)}
      className={cn("flex touch-none select-none flex-col justify-between rounded-[24px] text-white", wide ? "h-[214px] px-[18px] py-3.5" : "h-[min(36vh,262px)] px-3.5 py-3")}
      style={tight ? { ...TIN_FACE, boxShadow: "0 0 0 4px #FF5C7A, 0 0 26px 6px rgba(255,92,122,0.55), 0 8px 0 #054F38" } : TIN_FACE}
    >
      <div className="flex items-center justify-between gap-2">
        <span role="status" aria-live="assertive" className={cn("rounded-full px-3.5 py-1.5 font-extrabold shadow-[0_3px_0_rgba(0,0,0,0.15)]", wide ? "text-[18px]" : "text-read", tight ? "bg-[#FF5C7A] text-white" : "bg-paper text-ink")}>
          {t(!tight && view.tired >= TIRED_SHOWN ? "fishTiring" : ON_LINE_STATUS[rest || kind], lang)}
        </span>
        {wide && <span className="text-right text-fine font-bold text-white/85">{hint}</span>}
      </div>
      <div ref={track} className="relative mx-1 my-1.5 h-[56px] rounded-full bg-black/20 shadow-[inset_0_3px_6px_rgba(0,0,0,0.3)]">
        <span
          aria-hidden="true"
          data-rest={rest || undefined}
          className={cn(
            "absolute inset-y-1.5 left-1/2 w-[28%] -translate-x-1/2 rounded-full border-2",
            rest === "heavy" ? "border-solid border-white/60 bg-black/25 shadow-[inset_0_4px_8px_rgba(0,0,0,0.35)]" : "border-dashed",
            rest === "rest" || rest === "quick" ? "border-white/70" : !rest && "border-white/15",
            rest === "quick" && "bg-gold/25", // a tint, so the quick rest shows with reduced motion too
          )}
        />
        {(kind === "left" || kind === "right") && (
          <svg aria-hidden="true" className={cn("absolute top-1/2 -translate-y-1/2", kind === "left" ? "left-4" : "right-4 -scale-x-100")} width={wide ? 120 : 70} height="24" viewBox="0 0 120 24">
            <path d="M110 12 H14 M26 2 L12 12 L26 22" stroke="rgba(255,255,255,.5)" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        <span aria-hidden="true" className="absolute top-1/2 grid h-[58px] w-[58px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full" style={{ ...BRASS_FACE, left: `${knobAt}%`, transition: view.pull ? "none" : "left 160ms ease-out" }}>
          {view.reeling ? (
            <svg width="34" height="34" viewBox="0 0 44 44" className={cn("animate-spin", rest === "heavy" ? "[animation-duration:1500ms]" : rest === "quick" ? "[animation-duration:450ms]" : "[animation-duration:900ms]")}>
              <circle cx="22" cy="22" r="17" fill="none" stroke="#4A3300" strokeWidth="3" />
              <circle cx="22" cy="22" r="4" fill="#4A3300" />
              <path d="M22 5 v9 M22 30 v9 M5 22 h9 M30 22 h9" stroke="#4A3300" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="28" height="28" viewBox="0 0 30 30">
              <path d="M6 24 L24 6" stroke="#4A3300" strokeWidth="3.4" strokeLinecap="round" />
              <circle cx="10" cy="20" r="4" fill="none" stroke="#4A3300" strokeWidth="2.6" />
            </svg>
          )}
        </span>
      </div>
      <div className={cn("grid grid-cols-2", wide ? "gap-6" : "gap-3")}>
        <div>
          <p className="m-0 text-fine font-extrabold uppercase tracking-wide text-white/85">{t("fishTension", lang)}</p>
          <div className="relative mt-1.5 h-3.5 rounded-full shadow-[inset_0_0_0_2px_rgba(0,0,0,0.15)]" style={{ background: `linear-gradient(90deg, #7BE0A8 0 55%, ${SUN} 55% 80%, #FF5C7A 80% 100%)` }}>
            <span aria-hidden="true" className="absolute -top-[5px] h-6 w-1.5 -translate-x-1/2 rounded bg-white shadow-[0_0_0_2px_rgb(var(--pl-ink))]" style={{ left: `${Math.round(view.tension * 100)}%` }} />
          </div>
        </div>
        <div>
          <p className="m-0 flex justify-between text-fine font-extrabold uppercase tracking-wide text-white/85">
            <span>{t("fishLineOut", lang)}</span>
            <span>{tf("fishMetres", lang, { m: view.line.toFixed(1) })}</span>
          </p>
          <div className="relative mt-1.5 h-3.5 overflow-hidden rounded-full bg-white/20 shadow-[inset_0_0_0_2px_rgba(0,0,0,0.12)]">
            <span className="absolute inset-y-0 left-0 rounded-full bg-white/75" style={{ width: `${Math.min(100, (view.line / (fight.line + 4)) * 100)}%` }} />
          </div>
        </div>
      </div>
      {!wide && <p className="m-0 text-center text-fine font-bold text-white/85">{hint}</p>}
    </div>
  );
  return <Row wide={wide} card={card} pad={pad} />;
}

// The catch beat (the owner, 2026-11-30; the canvas "Puttlandia: after the catch"): for a fish new to the log, a rare
// one or a legendary one, a second or three with the camera on the citizen holding it up, before the board. "Caught!",
// its name, its length and Hazard's note at the top, a stamp beside, and nothing at the bottom (the fish is the
// picture). A tap anywhere, Space or Enter goes straight to the board.
const STAMP = { new: ["fishStampNew", RED_TIP], rare: ["fishStampRare", TIN], legendary: ["fishStampLegend", COLOR.ink] };
function CatchBeat({ result, moment, wide, onSkip, lang }) {
  const { fish, mm } = result;
  const [stampKey, stampColor] = result.proved ? ["fishProved", RED_TIP] : STAMP[moment] || STAMP.new;
  const size = `${tf("fishLength", lang, { cm: cmOf(mm) })}.`;
  const stamp = (
    <span className={cn("block rotate-[8deg] rounded-tile border-[4px] bg-paper/95 px-3 py-1 font-display font-bold uppercase leading-none tracking-wider", wide ? "text-key" : "text-speech")} style={{ borderColor: stampColor, color: stampColor }}>
      {t(stampKey, lang)}
    </span>
  );
  return (
    <button type="button" data-testid="fish-beat" data-autofocus onClick={onSkip} aria-label={`${t("fishCaughtBeat", lang)} ${fishName(fish, lang)}, ${size} ${t(stampKey, lang)}. ${t(wide ? "fishBeatKey" : "fishBeatTap", lang)}`} className="pointer-events-auto absolute inset-0 block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left">
      {/* A soft scrim down from the top, so the words read over a bright scene. */}
      <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 animate-fade-in", wide ? "h-[42%]" : "h-[46%]")} style={{ background: "linear-gradient(180deg, rgba(31,27,77,0.55) 0%, rgba(31,27,77,0.32) 55%, rgba(31,27,77,0) 100%)" }} />
      <span aria-hidden="true" className={cn("absolute inset-x-0 flex animate-pop-in flex-col items-center gap-1.5 px-4 text-center", wide ? "top-6" : "top-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem))]")}>
        <span className="rounded-full bg-paper px-4 py-1 font-display text-name font-bold uppercase tracking-wide text-turf-dark shadow-[0_3px_0_#054F38]">{t("fishCaughtBeat", lang)}</span>
        <span className={cn("font-display font-bold leading-[1.05] text-paper", wide ? "text-[48px]" : "text-page")} style={{ textShadow: `0 3px 0 ${COLOR.ink}, 0 0 18px rgba(31,27,77,0.35)` }}>
          {fishName(fish, lang)}
        </span>
        <span className={cn("max-w-[34rem] rounded-tile bg-paper/90 px-3 leading-[1.15]", wide ? "text-title" : "text-head")} style={{ ...HAND, color: COLOR.ink }}>
          {size} {result.proved ? t("fishCoelacanthLine", lang) : fishNote(fish, lang)}
        </span>
        {!wide && <span className="mt-1 animate-pop-in" style={{ animationDelay: "0.35s" }}>{stamp}</span>}
      </span>
      {/* The stamp beside the citizen, as if pressed on the picture (on a phone, under the words: beside the citizen it
          would cover the fish). */}
      {wide && <span aria-hidden="true" className="absolute right-[12%] top-[40%] animate-pop-in" style={{ animationDelay: "0.35s" }}>{stamp}</span>}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] mx-auto w-fit rounded-full bg-paper px-4 py-2 text-read font-extrabold text-[#3D3A63] shadow-[0_3px_0_rgba(31,27,77,0.25)]">
        {t(wide ? "fishBeatKey" : "fishBeatTap", lang)}
      </span>
    </button>
  );
}

// The measuring board's ruler: `cm` long, ticks every 5 cm (every 10 past 100), numbered every 10 (every 20 past 100).
function RulerTicks({ cm }) {
  const step = cm > 100 ? 10 : 5;
  const every = cm > 100 ? 20 : 10;
  const marks = [];
  for (let at = 0; at <= cm; at += step) marks.push(at);
  return (
    <div aria-hidden="true" className="relative h-7">
      {marks.map((at) => (
        <span key={at} className="absolute top-0" style={{ left: `${(at / cm) * 100}%` }}>
          <span className={cn("absolute left-0 w-[2px] -translate-x-1/2 bg-[#4A3300]", at % every ? "h-2" : "h-3.5")} />
          {at % every === 0 && <span className="absolute left-0 top-[14px] -translate-x-1/2 text-fine font-extrabold leading-none text-[#4A3300]">{at}</span>}
        </span>
      ))}
    </div>
  );
}

const BOARD_SETTLE = 400; // ms after the board rises before its keys answer
// How much of a fish's picture its fish fills across (the pictures have a margin round the fish: public/fish).
const PICTURE_FILL = 0.9;

// Caught: the brass measuring board, the fish on it to scale against a ruler as long as the water's biggest fish (the
// owner, 2026-11-30), its length once, Hazard's note, what it paid as chips; Photograph, Cast again (the fish goes back
// and the line out at once), or just Let it go (back to the box). On a computer the ruler sits beside the words.
function MeasuringBoard({ result, ruler = 60, wide = false, busy = false, onPhoto: photo, onRelease: release, onCastAgain: castAgain, lang }) {
  const { fish, mm } = result;
  // Its keys wait a moment after it rises, so a second tap meant for the beat (or the tap that ended it) never lets
  // the fish go unseen (adversarial review 2026-11-30, item 3).
  const shownAt = useRef(performance.now());
  const settled = (act) => () => {
    if (performance.now() - shownAt.current >= BOARD_SETTLE) act();
  };
  const onPhoto = settled(photo);
  const onRelease = settled(release);
  const onCastAgain = settled(castAgain);
  const cards = Math.max(1, Math.round(mm / 100));
  const cm = cmOf(mm);
  const across = Math.min(100, ((mm / 10 / ruler) * 100) / PICTURE_FILL);
  const best = result.bestMm > mm ? result.bestMm : 0;
  const stamp = result.proved ? ["fishProved", RED_TIP] : result.moment && result.moment !== "repeat" ? STAMP[result.moment] : null;
  const board = (
    <div className="relative rounded-lg px-3 pb-2 pt-1" style={BRASS_FACE} role="img" aria-label={`${tf("fishRuler", lang, { cm: ruler })}: ${fishName(fish, lang)}, ${tf("fishLength", lang, { cm })}`}>
      <RulerTicks cm={ruler} />
      {/* As tall as the fish is: its picture is twice as wide as it is tall, so a small catch makes a short board. */}
      <div className="relative mt-1" style={{ paddingBottom: `${across / 2}%`, minHeight: best > 0 ? 44 : 24 }}>
        {best > 0 && (
          <>
            <span aria-hidden="true" className="absolute bottom-0 top-0 border-l-[3px] border-dashed" style={{ left: `${Math.min(100, (best / 10 / ruler) * 100)}%`, borderColor: RED_TIP }} />
            <span aria-hidden="true" className={cn("absolute top-0 whitespace-nowrap text-name font-bold leading-none", best / 10 / ruler > 0.6 ? "-translate-x-full pr-1.5" : "pl-1.5")} style={{ ...HAND, color: RED_TIP, left: `${Math.min(100, (best / 10 / ruler) * 100)}%` }}>
              {tf("fishBestMark", lang, { cm: cmOf(best) })}
            </span>
          </>
        )}
        <FishPicture fish={fish} caught className="absolute bottom-0 left-0 aspect-[2/1]" style={{ width: `${across}%` }} label={fishName(fish, lang)} />
      </div>
      <p className="m-0 mt-1 font-display text-name font-bold text-[#4A3300]">
        {tf("fishLength", lang, { cm })} <span className="font-sans text-note font-extrabold">{cards === 1 ? `· ${t("fishScorecardOne", lang).toLowerCase()}` : `· ${tf("fishScorecards", lang, { n: cards }).toLowerCase()}`}</span>
      </p>
    </div>
  );
  const words = (
    <>
      {stamp && (
        <span className="w-fit -rotate-2 rounded-md border-[3px] px-2 py-0.5 font-display text-fine font-bold uppercase leading-tight tracking-wider" style={{ borderColor: stamp[1], color: stamp[1] }}>
          {t(stamp[0], lang)}
        </span>
      )}
      <h2 className="m-0 text-title font-bold leading-[1.1]" style={NEWS}>
        {fishName(fish, lang)}
      </h2>
      <p className="m-0 text-head leading-[1.12]" style={{ ...HAND, color: PENCIL }}>
        {result.proved ? t("fishCoelacanthLine", lang) : fishNote(fish, lang)}
      </p>
      <div className="flex flex-wrap gap-1.5 text-note font-extrabold">
        {result.logPaid && <span className="rounded-full bg-[#E3F4EC] px-2.5 py-1 text-turf-dark">{tf("fishNewPayChip", lang, { coins: PAY.log })}</span>}
        {result.paid && <span className="rounded-full bg-[#FFF0C2] px-2.5 py-1 text-[#6B4A00]">{tf("fishPaidCatch", lang, { coins: PAY.catch })}</span>}
        {result.best && <span className="rounded-full bg-[#FCE4EC] px-2.5 py-1" style={{ color: RED_TIP }}>{t("fishBest", lang)}</span>}
        {!result.isNew && result.times > 1 && <span className="rounded-full bg-[#EFEAF8] px-2.5 py-1 text-[#3D3A63]">{tf("fishCaughtTimes", lang, { n: result.times })}</span>}
      </div>
      {(result.pity || result.photographed) && (
        <p className="m-0 text-label leading-tight" style={{ ...HAND, color: PENCIL }}>
          {result.pity && t("fishPity", lang)} {result.photographed && t("fishPhotoKept", lang)}
        </p>
      )}
    </>
  );
  const keys = (
    <>
      <div className="flex gap-2">
        <button type="button" onClick={onPhoto} disabled={result.photographed || busy} className="h-14 flex-1 rounded-2xl text-speech font-extrabold text-[#4A3300] disabled:opacity-50" style={BRASS_FACE}>
          {t("fishPhoto", lang)}
        </button>
        <button type="button" data-autofocus data-testid="fish-cast-again" onClick={onCastAgain} disabled={busy} className="h-14 flex-1 rounded-2xl text-speech font-extrabold text-white shadow-[0_5px_0_#054F38] disabled:opacity-50" style={{ background: TIN }}>
          {t("fishCastAgain", lang)}
        </button>
      </div>
      <button type="button" onClick={onRelease} disabled={busy} className="mx-auto block min-h-[44px] px-4 text-note font-extrabold underline decoration-2 underline-offset-4 disabled:opacity-50" style={{ color: PENCIL }}>
        {t("fishRelease", lang)}
      </button>
    </>
  );
  return (
    <section data-testid="fish-caught" className="relative animate-sheet-up overflow-hidden rounded-key p-4 pb-2 shadow-sheet" style={{ background: PAPER }}>
      {wide ? (
        <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start gap-4">
          {board}
          <div className="flex min-w-0 flex-col gap-2">
            {words}
            <div className="mt-auto">{keys}</div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {words}
          {board}
          {keys}
        </div>
      )}
    </section>
  );
}

// It's off: the line in, Hazard's comment, Cast again at once.
function Missed({ result, onCast, lang }) {
  return (
    <section data-testid="fish-missed" className="rounded-key p-4 shadow-sheet" style={{ background: PAPER }}>
      <p className="m-0 text-head leading-[1.15]" style={{ ...HAND, color: PENCIL }}>
        {t(result.how === "keen" ? "fishTooKeen" : "fishTooLate", lang)}
      </p>
      <p className="m-0 mt-2 flex items-center gap-2 text-[14px] font-bold text-[#6B6890]">
        {t("fishRhythm", lang)} <Rhythm rhythm={result.fish.rhythm} lang={lang} />
      </p>
      <button type="button" data-autofocus onClick={onCast} className="mt-4 h-14 w-full rounded-2xl bg-white text-[18px] font-extrabold text-[#054F38] shadow-[0_5px_0_#054F38]" style={{ border: `3px solid ${TIN}` }}>
        {t("fishCastAgain", lang)}
      </button>
    </section>
  );
}

const JUNK_KEYS = { ball: ["fishJunkBall", "fishJunkBallName"], duckling: ["fishJunkDuck", "fishJunkDuckName"], boot: ["fishJunkBoot", "fishJunkBootName"] };
// The boot's picture: the owner's old boot (public/models/ministry-props.mjs, `old-boot`; owner, 2026-12-01), by `npm run
// model:pictures -- props`. The others have none yet; the card is words only for them, and for the boot if it cannot be had.
const JUNK_PICTURE = { boot: "/fishing/boot.png" };

// Something else came up: logged on the last page, never paid.
function Junk({ result, onCast, lang }) {
  const kind = JUNK_KEYS[result.junk] ? result.junk : "boot";
  const [line, name] = JUNK_KEYS[kind];
  const [missing, setMissing] = useState(false);
  const picture = !missing && JUNK_PICTURE[kind];
  return (
    <section data-testid="fish-junk" className="rounded-key p-4 shadow-sheet" style={{ background: PAPER }}>
      <p className="m-0 text-note font-extrabold uppercase tracking-wide text-[#6B6890]">{t("fishJunkTitle", lang)}</p>
      <h2 className="m-0 mt-0.5 text-key font-bold" style={NEWS}>
        {t(name, lang)}
      </h2>
      {picture && <img data-testid="fish-junk-picture" src={picture} alt="" width={108} height={96} decoding="async" onError={() => setMissing(true)} className="mx-auto mt-1 block h-[96px] w-[108px] object-contain" />}
      <p className="m-0 mt-2 text-[21px] leading-[1.15]" style={{ ...HAND, color: PENCIL }}>
        {t(line, lang)}
      </p>
      <button type="button" data-autofocus onClick={onCast} className="mt-4 h-14 w-full rounded-2xl bg-white text-[18px] font-extrabold text-[#054F38] shadow-[0_5px_0_#054F38]" style={{ border: `3px solid ${TIN}` }}>
        {t("fishCastAgain", lang)}
      </button>
    </section>
  );
}

function PhoneNotes({ onBack, children, lang }) {
  return (
    <div className="flex max-h-[78vh] flex-col gap-2 rounded-[24px] p-2.5" style={OILCLOTH}>
      <button type="button" onClick={onBack} className="flex h-11 items-center gap-1 self-start rounded-full bg-white px-3 text-[14px] font-extrabold shadow-[0_3px_0_#054F38]">
        <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2.8} />
        {t("fishCast", lang)}
      </button>
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </div>
  );
}

// Hazard's field notes, this water's page: his six, the player's entries pencilled under his, the photo corners, the
// rhythms, and what else came up.
function NotesPage({ water, state, pictures, lang }) {
  const fishing = fishingOf(state);
  const six = fishOf(water);
  const { n, total } = logCount(state, water);
  const junk = Object.entries(fishing.junk).filter(([, k]) => k > 0);
  return (
    <article data-testid="fish-notes" className="relative rounded-control p-4 pl-6 shadow-[0_6px_0_rgba(31,27,77,0.25)]" style={{ background: PAPER, backgroundImage: "repeating-linear-gradient(180deg, transparent 0 27px, #D9E3F2 27px 28px)" }}>
      <span aria-hidden="true" className="absolute inset-y-0 left-3 w-px bg-[#E8A0B4]" />
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-read font-bold" style={NEWS}>
          {t("fishLogTitle", lang)}
        </h2>
        <span className="flex-none text-[18px]" style={{ ...HAND, color: PENCIL }}>
          {tf("fishLogCount", lang, { n, total })}
        </span>
      </header>
      <p className="m-0 text-note font-bold text-[#6B6890]" style={NEWS}>
        {waterName(water, lang)}
      </p>
      <ul className="m-0 mt-2 grid list-none gap-2 p-0">
        {six.map((f) => {
          const entry = fishing.log[f.id];
          const picture = pictures[f.id];
          return (
            <li key={f.id} className="grid grid-cols-[64px_1fr] items-center gap-3">
              <PhotoCorner picture={picture} fish={f} caught={Boolean(entry)} label={entry ? fishName(f, lang) : t("fishSilhouette", lang)} />
              <div className={cn("min-w-0", !entry && "opacity-55")}>
                <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-read font-bold leading-tight" style={NEWS}>
                  {entry ? fishName(f, lang) : t("fishUnknown", lang)}
                  {entry && (
                    <span className="text-label font-normal" style={{ ...HAND, color: PENCIL }}>
                      {tf("fishLength", lang, { cm: cmOf(entry.best) })} · {entry.first.slice(5).split("-").reverse().join("/")}
                    </span>
                  )}
                </p>
                <p className="m-0 text-speech leading-tight" style={{ ...HAND, color: PENCIL }}>
                  {fishNote(f, lang)}
                </p>
                {entry && <Rhythm rhythm={f.rhythm} lang={lang} />}
              </div>
            </li>
          );
        })}
      </ul>
      {junk.length > 0 && (
        <p className="m-0 mt-3 text-label" style={{ ...HAND, color: PENCIL }}>
          <span className="font-bold">{t("fishAlsoFound", lang)}:</span> {junk.map(([what, k]) => `${t((JUNK_KEYS[what] || JUNK_KEYS.boot)[1], lang)} ×${k}`).join(", ")}
        </p>
      )}
    </article>
  );
}

function PhotoCorner({ picture, fish, caught, label }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!(picture?.blob instanceof Blob)) return setUrl(null);
    const next = URL.createObjectURL(picture.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [picture]);
  return (
    // The corner's ground is the notebook's own cream, darker (the owner, 2026-11-27), so a pale fish shows on it.
    <span className="relative flex h-12 w-16 items-center justify-center bg-[#E6DECF] p-0.5 shadow-[0_1px_3px_rgba(31,27,77,0.3)]">
      {url ? <img src={url} alt={label} className="h-full w-full object-cover" /> : <FishPicture fish={fish} caught={caught} className="h-10 w-14" label={label} />}
      <span aria-hidden="true" className="absolute -left-1 -top-1 h-3 w-3 rotate-45 bg-[#3D3A63]/70" />
      <span aria-hidden="true" className="absolute -bottom-1 -right-1 h-3 w-3 rotate-45 bg-[#3D3A63]/70" />
    </span>
  );
}

// A rhythm as marks: a small dot a nibble, a gap a pause, a ring the pull. Read as words.
function Rhythm({ rhythm, lang }) {
  const beats = String(rhythm).split(/\s+/).filter(Boolean);
  return (
    <span role="img" aria-label={`${t("fishRhythm", lang)}: ${rhythmWords(rhythm).join(", ")}`} className="inline-flex items-center gap-1 align-middle">
      {beats.map((b, i) =>
        b === "N" ? (
          <span key={i} className="h-2 w-2 rounded-full" style={{ background: PENCIL }} />
        ) : b === "P" ? (
          <span key={i} className="h-3.5 w-3.5 rounded-full border-[3px]" style={{ borderColor: RED_TIP }} />
        ) : (
          <span key={i} className={b === "—" ? "w-4" : "w-1.5"} />
        )
      )}
    </span>
  );
}

// A fish's outline: in its colour once caught, a grey silhouette before.
// A fish's picture: its own body rendered (public/fish, `npm run fish:pictures`); a generated province's is the plain
// kit fish of its kind in its tint. One not yet caught is its body's grey silhouette, so its shape is known before its
// name.
function FishPicture({ fish, caught, className, style, label }) {
  const { src, tint, tall } = pictureOf(fish);
  const fit = tall ? "cover" : "contain";
  const mask = { WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: fit, maskSize: fit, WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center" };
  return (
    <span role="img" aria-label={label} className={cn("relative inline-block", className)} style={style}>
      {caught ? (
        <>
          <img src={src} alt="" draggable="false" className={cn("h-full w-full", tall ? "object-cover" : "object-contain")} />
          {tint && <span aria-hidden="true" className="absolute inset-0 mix-blend-multiply" style={{ ...mask, background: tint }} />}
        </>
      ) : (
        <span aria-hidden="true" className="absolute inset-0" style={{ ...mask, background: "rgba(61,58,99,0.28)" }} />
      )}
    </span>
  );
}
