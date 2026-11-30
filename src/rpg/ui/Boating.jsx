// Boating (the owner, 2026-11-23; the canvas's boat and rowing boards; planning doc waterways-2027-draft): the Far Rower's
// boat on the nation's waters, from the map (slot world.overlay, with the map's errands).
//   - At a dock (every water stop but a bridge that the boat can reach: src/game/overworld/boat.js), "Take the boat"
//     once the boat is mended: on a fishing stop's own card (src/rpg/ui/Fishing.jsx, BoatKey), on a landing's card here.
//   - Afloat: the map's own bar and card step aside for the rowing bar. Rowing is the car's own controls; "Row me there"
//     opens "Where to?", the docks by water with a rough time, and rows there (Skip ahead lands it at once); "Hop off"
//     at a dock lands the boat and the car is brought round (the engine says so: boatCarBrought).
//   - The Angler mends the boat (the owner, 2026-11-23) once a fish is logged on both the Mere and the Duckway. Nothing
//     is stored: it is read from the fish log.
//   - Docks only (the owner, 2026-11-23): the boat puts in and lands at a dock, never just anywhere on a bank, so the
//     way to and from the water means something.
import { useEffect, useMemo, useRef, useState } from "react";
import { dayKey } from "@/lib/clock";
import { Anchor, Fish, Navigation } from "lucide-react";
import { useWideScreen } from "@/design/desk";
import { t, tf } from "@/lib/i18n";
import { fillSlot } from "@/lib/slots";
import { waterById, waterOpen } from "@/lib/waters";
import { citizenById } from "@/game/citizens";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { FOUNDING_FISH, fishOf } from "@/rpg/pastimes/fishing";
import { carFull } from "@/rpg/pastimes/story-drives";

const MERE = "hazard:mere";
const DUCKWAY = "hazard:duckway";
// The boat's pace on a row (metres a second, src/game/overworld/boat.js ROW_SPEED less the turns), for the rough times.
const PACE = 9;

// Hazard's fish by id (the Mere's and the Duckway's are among them), looked up once.
const FISH_BY_ID = new Map(FOUNDING_FISH.map((fish) => [fish.id, fish]));

// Whether the Far Rower's boat is mended for this player: a fish logged on the Mere and one on the Duckway. (Asked by
// every card at a water: it stops as soon as both are found.)
export function boatMended(state) {
  if (!isPlaying(state)) return false;
  let mere = false;
  let duckway = false;
  for (const id of Object.keys(state?.fishing?.log || {})) {
    const water = FISH_BY_ID.get(id)?.water;
    if (water === MERE) mere = true;
    else if (water === DUCKWAY) duckway = true;
    if (mere && duckway) return true;
  }
  return false;
}

// A dock's name: Hazard's jetty, "The Duckway, upper bank", "Cinder Springs landing". `mid`: its form mid-sentence,
// the water's "the" in lower case where strings.js has one ("Row to the Far Sound landing").
export function dockName(dock, lang, { mid = false } = {}) {
  if (!dock) return "";
  const midKey = `fishWaterMid_hazard_${dock.water}`;
  const midWater = mid ? t(midKey, lang) : midKey;
  const water = midWater !== midKey ? midWater : t(waterById(dock.water)?.name || "", lang);
  const id = String(dock.id);
  if (dock.kind === "jetty") return id === "mere-jetty" ? t("boatDockJetty_mere", lang) : tf("boatDockJetty", lang, { water });
  const reach = /-bank-(upper|lower)$/.exec(id)?.[1];
  if (reach) return tf(`boatDockBank_${reach}`, lang, { water });
  return tf("boatDockLanding", lang, { water });
}

const rough = (metres, lang) => {
  const s = Math.max(10, Math.round(metres / PACE / 10) * 10);
  return s < 90 ? tf("boatSeconds", lang, { n: s }) : tf("boatMinutes", lang, { n: Math.round(s / 60) });
};

// Fishing from the boat: Fishing.jsx's map layer starts it ({ start() }, true when it did), at anchor, on the water the
// boat lies on. Null while that layer is not on the map (the key is not offered).
export const boatFishing = { start: null };

// The map's last errands, for the key a fishing stop's card draws (its slot hands it the same object).
let boardHere = null;

// "Take the boat" at a dock, for a card that has the stop (Fishing.jsx's WaterStopCard). Nothing until it is mended
// and the stop is a dock the boat can reach.
// The player's citizen, to row the boat (as at the water's side: Fishing.jsx).
const rowerOf = () => {
  const me = citizenById(getSettings().citizen) || citizenById("villager-40255c");
  return me ? { asset: me.id, params: me.params || {} } : null;
};

export function BoatKey({ near, lang, className }) {
  const state = useMinistryState();
  if (!boatMended(state) || near?.kind !== "water" || !boardHere?.canBoard(near.id)) return null;
  // Not with a drive, a round or a fare in the car: they wait in the car, and the boat waits for them.
  if (carFull(state, dayKey())) return <p className="m-0 text-sm font-bold text-dim">{t("boatCarFull", lang)}</p>;
  return (
    <button type="button" data-testid="boat-take" onClick={() => boardHere.board(near.id, rowerOf())} className={cn("btn btn-secondary gap-2.5 short:h-12", className)}>
      <Navigation aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
      {t("boatTake", lang)}
    </button>
  );
}

export function MapBoating({ errands, near, world, afloat, lang }) {
  const state = useMinistryState();
  // Worked out only for a player who can take the boat (or is out in it): none of it for anyone else.
  const able = Boolean(afloat) || boatMended(state);
  const docks = useMemo(() => (able && errands?.docks ? errands.docks() : []), [able, errands, world]);
  const live = useRef(errands);
  live.current = errands;
  useEffect(() => {
    boardHere = {
      canBoard: (id) => docks.some((d) => d.id === id),
      board: (id, rower) => live.current?.board?.(id, rower),
    };
    return () => {
      boardHere = null;
    };
  }, [docks]);

  // A landing on a water with no fish has no fishing card: its own card offers the boat. One whose water has fish
  // (the new waters, the owner, 2026-11-27) is fished from the landing, and the fishing card offers the boat too.
  // (A landing's card shows to every player, with the boat's line, so the stops are matched by id here.)
  const landingWater = near?.kind === "water" && /-landing$/.test(String(near.id)) ? String(near.id).replace(/-landing$/, "") : null;
  const landing = !afloat && landingWater && !fishOf(`hazard:${landingWater}`).length ? near : null;
  useEffect(() => {
    if (!landing) return undefined;
    return fillSlot("world.card", { id: "ministry-boating", Component: LandingCard });
  }, [landing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Afloat: the map's own bar and card step aside.
  useEffect(() => {
    if (!afloat) return undefined;
    live.current?.clear?.(true);
    return () => live.current?.clear?.(false);
  }, [afloat]);

  if (!afloat) return null;
  return <Afloat errands={errands} near={near} docks={docks} world={world} lang={lang} />;
}

// A landing's card: where it is, and the boat. Every water with a landing has fish today, so the fishing card
// (src/rpg/ui/Fishing.jsx, WaterStopCard) shows there instead; this stays for a future water drawn before its fish.
function LandingCard({ near, lang }) {
  const state = useMinistryState();
  const water = waterById(String(near?.id || "").replace(/-landing$/, ""));
  return (
    <section data-testid="boat-landing-card" className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("fishMapEyebrow", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{dockName({ id: near?.id, kind: "landing", water: water?.id }, lang)}</h2>
        <p className="text-sm font-bold text-dim">{t(boatMended(state) ? "boatMended" : "boatNotYet", lang)}</p>
      </div>
      <BoatKey near={near} lang={lang} className="mb-1.5" />
    </section>
  );
}

// On the water: the bar, "Where to?", and the keys to hop off.
function Afloat({ errands, near, docks, world, lang }) {
  const wide = useWideScreen();
  const [where, setWhere] = useState(false);
  const [rowing, setRowing] = useState(null); // the dock being rowed to
  const [moved, setMoved] = useState(false);
  const [boat, setBoat] = useState(() => errands?.boat?.() || null);
  // Where the boat is, now and again (for the water's name and what is coming up).
  useEffect(() => {
    const id = setInterval(() => {
      const next = errands?.boat?.() || null;
      setBoat(next);
      // A row that ended short of its dock, or the oars taken: no longer rowed there.
      if (!next?.rowing) setRowing(null);
      if (next && Math.abs(next.speed) > 0.5) setMoved(true);
    }, 400);
    return () => clearInterval(id);
  }, [errands]);
  const alongside = near?.kind === "dock" ? docks.find((d) => d.id === near.id) || null : null;
  // Arrived on a row.
  useEffect(() => {
    if (rowing && alongside?.id === rowing) setRowing(null);
  }, [alongside?.id, rowing]);
  const byDistance = useMemo(() => {
    if (!boat) return [];
    return docks.map((d) => ({ dock: d, d: Math.hypot(d.berth.x - boat.x, d.berth.z - boat.z) })).sort((a, b) => a.d - b.d);
  }, [boat, docks]);
  const nearest = byDistance[0]?.dock || null;
  const coming = byDistance.find(({ dock, d }) => dock.id !== alongside?.id && d < 160)?.dock || null;
  // The water the boat is on (the engine knows), else the nearest dock's.
  const water = t(waterById(boat?.water || nearest?.water)?.name || "", lang);

  // Fishing from the boat: on a water with fish, open to this player, not on a row (the owner, 2026-11-23: the same
  // fish and pay as from the bank; never the coelacanth, never the Angler's word, which are the jetty's).
  const [fishing, setFishing] = useState(false);
  const fishWater = boat?.water && fishOf(`hazard:${boat.water}`).length && waterOpen(waterById(boat.water), world?.all || world?.provinces || []) ? boat.water : null;
  useEffect(() => {
    if (fishing && boat && !boat.anchored) setFishing(false);
  }, [boat, fishing]);
  const dropAnchor = () => {
    if (!fishWater || !boatFishing.start?.()) return;
    setFishing(true);
    setBoat((was) => (was ? { ...was, anchored: true, speed: 0 } : was));
  };

  const rowTo = (dock) => {
    setWhere(false);
    if (errands?.rowTo?.(dock.id)) setRowing(dock.id);
  };
  const hopOff = () => {
    if (alongside) errands?.land?.(alongside.id);
  };

  // At anchor, the fishing screens have the water (Fishing.jsx's AtTheWater); "Weigh anchor" there brings this back.
  if (fishing) return null;
  return (
    <div data-testid="boat-afloat" className="pointer-events-none fixed inset-0 z-hud">
      {/* On a phone (owner, 2026-11-30; the canvas "Puttlandia Map: Mobile Driving and Rowing", board 5) the water and
          "Row me there" sit in a pill at the bottom, where the map's own card is when driving; the top stays clear. */}
      <div className={cn("pointer-events-none absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] flex flex-col items-start gap-2", !wide && "hidden")}>
        <div className={cn("flex w-full items-center gap-2", wide ? "justify-between" : "justify-between")}>
          <span className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-paper px-3.5 py-2 text-note font-extrabold shadow-lip">
            <Navigation aria-hidden="true" className="h-4 w-4" strokeWidth={2.4} />
            {water}
          </span>
          <button type="button" data-testid={wide ? "boat-row-me" : undefined} onClick={() => setWhere(true)} className="pointer-events-auto h-11 rounded-full bg-white px-4 font-display text-read font-bold shadow-lip">
            {t("boatRowMe", lang)}
          </button>
        </div>
        {coming && <span className="inline-flex rounded-full bg-paper px-3.5 py-2 text-note font-extrabold shadow-lip">{tf("boatComing", lang, { place: dockName(coming, lang, { mid: true }) })}</span>}
      </div>
      {!moved && !rowing && (
        <p className="absolute inset-x-0 top-[62%] m-0 text-center">
          <span className="rounded-full bg-paper/90 px-3.5 py-1.5 text-note font-extrabold">{wide ? t("boatKeys", lang) : t("boatDrag", lang)}</span>
        </p>
      )}
      <div className={cn("pointer-events-none absolute bottom-[max(1.6rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5", wide ? "right-6 w-[360px]" : "inset-x-4")}>
        {fishWater && !rowing && boatFishing.start && (
          <button type="button" data-testid="boat-anchor" onClick={dropAnchor} className="pointer-events-auto btn btn-primary gap-2.5">
            <Fish aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
            {t("boatAnchor", lang)}
          </button>
        )}
        {rowing && (
          <button type="button" data-testid="boat-skip" onClick={() => errands?.skipRow?.()} className="pointer-events-auto h-12 rounded-2xl bg-paper/90 font-display text-read font-bold">
            {t("boatSkip", lang)}
          </button>
        )}
        {alongside?.boatOnly && (
          // A boat-only jetty (the owner, 2026-11-25): no lane beside it, so the car waits at the nearest one.
          <p data-testid="boat-only-note" className="m-0 self-center rounded-full bg-paper/90 px-3.5 py-1.5 text-center text-note font-extrabold">
            {t("boatOnlyHop", lang)}
          </p>
        )}
        {alongside && (
          <button type="button" data-testid="boat-hop-off" onClick={hopOff} className="pointer-events-auto btn btn-secondary">
            <Anchor aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
            {tf("boatHopOff", lang, { place: dockName(alongside, lang, { mid: true }) })}
          </button>
        )}
        {!wide && (
          <div data-testid="boat-pill" className="pointer-events-auto flex h-16 items-center gap-1 rounded-full bg-paper px-1.5 shadow-sheet">
            <span className="flex min-w-0 flex-1 flex-col pl-4">
              <span className="eyebrow truncate">{water}</span>
              <span className="truncate font-display text-name font-bold leading-tight">{coming ? tf("boatComing", lang, { place: dockName(coming, lang, { mid: true }) }) : nearest ? dockName(nearest, lang) : ""}</span>
            </span>
            <button type="button" data-testid="boat-row-me" onClick={() => setWhere(true)} className="btn btn-secondary h-12 shrink-0 rounded-full px-4 text-name">
              {t("boatRowMe", lang)}
            </button>
          </div>
        )}
      </div>
      {where && (
        <div className="pointer-events-auto absolute inset-0 flex items-end justify-center bg-[rgba(31,27,77,0.25)]" onClick={() => setWhere(false)}>
          <section role="dialog" aria-label={t("boatWhereTo", lang)} onClick={(e) => e.stopPropagation()} className={cn("flex max-h-[80vh] w-full flex-col gap-2 overflow-y-auto rounded-t-sheet bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5", wide && "mb-6 max-w-[440px] rounded-sheet")}>
            <p className="eyebrow">{t("boatEyebrow", lang)}</p>
            <h2 className="m-0 font-display text-title font-bold leading-tight">{t("boatWhereTo", lang)}</h2>
            {byDistance.map(({ dock, d }) => {
              const here = alongside?.id === dock.id;
              return (
                <button key={dock.id} type="button" disabled={here} aria-label={tf("boatRowTo", lang, { place: dockName(dock, lang, { mid: true }) })} onClick={() => rowTo(dock)} data-testid={`boat-dock-${dock.id}`} className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left", here ? "bg-gold" : "bg-white shadow-lip")}>
                  <span className="flex flex-1 flex-col">
                    <span className="font-display text-speech font-bold">{dockName(dock, lang)}</span>
                    <span className="text-fine font-bold text-dim">
                      {t(waterById(dock.water)?.name || "", lang)}
                      {dock.boatOnly ? ` · ${t("boatOnlyJetty", lang)}` : ""}
                    </span>
                  </span>
                  <span className="text-note font-extrabold text-dim">{here ? t("boatHere", lang) : rough(d * 1.3, lang)}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => setWhere(false)} className="btn btn-quiet mt-1">
              {t("boatClose", lang)}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
