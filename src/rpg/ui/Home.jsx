import { dressOf } from "@/rpg/dress";
import { useEffect, useMemo, useRef, useState } from "react";
import { WalkStick, paintStick } from "@/design/walk-stick";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Home as HomeIcon, LocateFixed, SlidersHorizontal } from "lucide-react";
import LoadingCurtain from "@/components/game/LoadingCurtain";
import SettingsSheet from "@/components/game/SettingsSheet";
import { Modal } from "@/components/game/ui";
import { CloseButton, Standing } from "@/components/game/town/parts";
import { useEngineStart, useEngineState } from "@/design/engine-start";
import { useCurtainVeil, useLatest } from "@/design/hooks";
import { ThumbDock, TopBar } from "@/design/hud";
import { useWideScreen } from "@/design/desk";
import { Pill } from "@/design/primitives";
import { EngineError } from "@/design/scene";
import { citizenById } from "@/game/citizens";
import { withWear } from "@/lib/citizen-wear";
import { boardRosettes, buntingOnFence, buoyByPond, heldPieces, pencilOnSill, photoOnWall, ribbonsOnWall, shelfHolds, wearOf } from "@/rpg/keepsakes";
import { takeArrange } from "@/rpg/arrange-next";
import { CabinetSheet, RecipeCardSheet, RosetteBoardSheet, cabinetLook, framedCardLook } from "@/rpg/ui/Keepsakes";
import { HOME_PIECES, bedSpots, defaultLayout, emptyGarden, plantParams, plantRise, sanitizeLayout } from "@/game/home-layout";
import { cropOf } from "@/game/crop-dress";
import { logRipened } from "@/game/tonics";
import { produceBand } from "@/rpg/pastimes/produce";
import { dayKey, localHour } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { soundFX } from "@/lib/sound";
import { t, tf } from "@/lib/i18n";
import { getSave, useSave } from "@/lib/player-store";
import { boughtCopies } from "@/lib/save";
import { boughtFurnishings } from "@/rpg/home-shop";
import { homeOnSale, priceFor } from "@/economy/counter";
import { stockOn } from "@/economy/shop";
import { wallet } from "@/economy/wallet";
import { catalogueItem } from "@/economy/catalogue";
import { buyHome } from "@/lib/prize-counter";
import { speak } from "@/dialogue/engine";
import { hashString } from "@/game/rng";
import { temperamentOf } from "@/people/temperament";
import { SpeechBubble } from "@/design/scene";
import { personOf } from "@/rpg/quests/index";
import { missedVisits, visitorAt, visitorsOf } from "@/rpg/visits";
import { cameHomeOn, daysAway, keptItself, warmthFor } from "@/rpg/homecoming";
import { dayKeyOf, dayNumber } from "@/rpg/ledger";
import { KeptItself, WhileOutSlip } from "@/rpg/ui/WhileOut";
import { openLetters } from "@/rpg/ui/Docket";
import { cn } from "@/lib/utils";
import { ThingRing, ThingsKey, ThingsSheet } from "@/rpg/ui/ThingsHere";
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { toast } from "sonner";
import { usePuttlandiaSession } from "@/lib/player-session";
import { useSettings } from "@/lib/settings";
import { Slot } from "@/lib/slots";
import { weatherLabel, weatherOn } from "@/weather/weather";
import { lovesWeather } from "@/rpg/companions/weather-likes";
import { hasHome } from "@/rpg/home";
import { updateState, useMinistryState } from "@/rpg/store";
import { hasStory, markStory } from "@/lib/ledger";
import { arrivalMark } from "@/rpg/companions/warrant";
import Arrange from "@/rpg/ui/Arrange";
import { BedSheet } from "@/rpg/ui/Garden";
import Photo from "@/rpg/ui/Photo";
import { TourGate, TourPieceCard, TourSendSheet, gardenName, shortDay } from "@/rpg/ui/Tour";
import { openTour } from "@/rpg/tour";
import { renderName } from "@/lib/names";
import { SceneCard, speakerName } from "@/rpg/ui/Scene";
import { companionsOf, heldKind, mayAdopt, openKinds } from "@/rpg/companions/care";
import { kindOf } from "@/rpg/companions/pool";
import { KindPaper, Register, useCompanionProgress } from "@/rpg/ui/Register";
import { BondMoment, CareCard, CompanionPage, FormC, OFFER_FRAME, companionSpec, kindWords, nameOf, offerId, offerSpecs, routineFlags, sayOf } from "@/rpg/ui/Companion";
import { wornOf } from "@/rpg/companions/accessories";
import { useHeld } from "@/rpg/ui/useHeld";
import { useSettingsReturn } from "@/lib/settings-return";
import { useWorldProgress } from "@/lib/world-store";
import { spotSurface } from "@/economy/odd-seeds";
import { devConsole } from "@/rpg/dev-volumes";

// The player's cottage (docs/home.md): its door in Puttington (slot "town.home", filled once the cottage is theirs)
// and the home screen itself (slot "home.screen", on the route /home). The garden is drawn by the home engine,
// src/game/home.js; this starts it, hands it the citizen and the hour, and keeps the screen's few keys over it.


// The cottage's door, met in Puttington at the end of its garden path: one gold key, in.
export function HomeDoor({ open, onClose, lang }) {
  const navigate = useNavigate();
  return (
    <Modal open={open} onOpenChange={onClose} icon={HomeIcon} tint="bg-tint-mint" eyebrow={t("homeDoorEyebrow", lang)} title={t("homeDoorTitle", lang)} subtitle={t("homeDoorLine", lang)}>
      <button
        type="button"
        data-autofocus
        onClick={() => {
          onClose?.();
          navigate({ to: "/home" });
        }}
        className="btn btn-primary mb-1.5"
      >
        {t("homeDoorGo", lang)}
      </button>
      <CloseButton onClick={onClose} lang={lang} />
    </Modal>
  );
}

// "Try it in my garden" (docs/home.md 10, decision 1), on a furnishing at the Pro Shop's Home & Garden counter (slot
// "shop.tryHome"): the garden opens in Arrange with it in hand, before a coin is spent.
export function TryInGarden({ pieceId, lang }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="btn btn-secondary" data-testid="home-try" onClick={() => navigate({ to: "/home", search: { try: pieceId } })}>
      {t("homeTryIt", lang)}
    </button>
  );
}

// The home screen: the garden, the way back to the village, and a story scene when one plays at the cottage.
// With `tour` (a friend's garden from a tour link, src/rpg/tour.js: { sent, name, layout }) the same screen shows
// that garden read-only (docs/home.md 8): the viewer's own citizen walks in at the gate to stroll and sit, a tapped
// piece says what it is and where to find one, and Photo works as at home. Nothing of the viewer's own garden shows
// and nothing they do there is kept, but a postcard.
// The sound of what the citizen does at a piece (the engine's "acted"): its clip, to a garden sound.
const GARDEN_CLIPS = { Planting: "plant", Watering: "water", Harvesting: "pick" };

export function HomeScreen({ tour = null, tryPiece = null } = {}) {
  const { lang, accessibility, settings } = usePuttlandiaSession();
  const state = useMinistryState();
  const navigate = useNavigate();
  const engineRef = useRef(null);
  const mountRef = useRef(null);
  const engineState = useEngineState();
  const { status, steps, assets, localEngine } = engineState;
  const { setCovered, veil } = useCurtainVeil();
  const wide = useWideScreen();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Back from a page opened in Settings opens Settings again (src/lib/settings-return.js).
  useSettingsReturn(setSettingsOpen);
  const [walked, setWalked] = useState(false);
  const [away, setAway] = useState(false);
  const [light, setLight] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const quality = useSettings().graphics || "auto";
  const { reducedMotion = false, highContrast = false } = accessibility || {};
  const day = dayKey();
  const weather = useMemo(() => weatherOn(day), [day]);
  // The viewer's own citizen, in whatever the story has given them to wear (the satchel, once Volume One is filed).
  const wear = wearOf(state);
  const citizen = withWear(citizenById(settings.citizen) || citizenById("villager-40255c"), wear);
  const goTown = () => navigate({ to: "/town", search: { from: "home" }, replace: true });
  const goTownRef = useLatest(goTown);
  // Home or Arrange; the garden as kept (the Ministry's layout until the player first arranges it).
  const [mode, setMode] = useState("home");
  // The thumbstick on a touch screen (src/design/walk-stick.jsx), while the citizen can walk the garden.
  const stickRef = useRef(null);
  const stickRestRef = useRef(null);
  const [touch] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  const layout = useMemo(() => (tour ? tour.layout : state.home || defaultLayout()), [tour, state.home]);
  // The viewer's own cottage; on a tour, none of its features show.
  const ownsHome = hasHome(state);
  const owned = ownsHome && !tour;
  const host = tour ? renderName(tour.name) || t("tourAnon", lang) : null;
  // Photo's borrowed light: while it is up, the screen does not put the clock's hour back.
  const borrowed = useRef(false);
  const lightRef = useLatest(light);
  const [sending, setSending] = useState(null); // Send a tour: { preview }
  const [tourPiece, setTourPiece] = useState(null);
  const startLayout = useLatest(layout);
  const dockRef = useRef(null);
  // A piece tapped at home (its sheet: a bed's spots).
  const [openPiece, setOpenPiece] = useState(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const [thingsOpen, setThingsOpen] = useState(false);
  const [thingAt, setThingAt] = useState(null);
  // Arrange's handlers for the engine's taps, hovers and paint strokes, while it is open.
  const arrangeBus = useRef(null);
  const lastPlonk = useRef(0);
  // Coming home (src/rpg/homecoming.js): how long since the player last came in at the gate, and whether they came home
  // yesterday or earlier today, read once from the Ledger before this arrival is counted (nothing stored for it).
  const homeAt = useRef(null);
  const readHomeAt = () => {
    if (homeAt.current) return homeAt.current;
    const ledger = tour ? null : stateRef.current?.ledger;
    const today = dayKey();
    const out = ledger ? { away: daysAway(ledger, today), homeYesterday: cameHomeOn(ledger, dayKeyOf(dayNumber(today) - 1)), homeToday: cameHomeOn(ledger, today) } : { away: null, homeYesterday: true, homeToday: true };
    // Kept only once the record has been read (a tour never has one): asked again before then, it reads afresh.
    if (ledger || tour) homeAt.current = out;
    return out;
  };
  // What waits on the hall table at coming in: friends who called while the player was out, and after a week away the
  // Ministry's line. Shown once a visit, put away with a tap.
  const [notes, setNotes] = useState({ missed: [], kept: false });
  const noted = useRef(false);
  // The Ministry's line goes by itself after a while; the note stays until it is put away.
  useEffect(() => {
    if (!notes.kept) return undefined;
    const timer = setTimeout(() => setNotes((was) => ({ ...was, kept: false })), 9000);
    return () => clearTimeout(timer);
  }, [notes.kept]);

  useEngineStart(
    engineState,
    {
      mountRef,
      engineRef,
      load: () => import("@/game/home"),
      failure: "[puttlandia] The cottage failed to start",
      create: ({ THREE, module: { createHomeEngine }, container, live }) => {
        const engine = createHomeEngine({
          THREE,
          container,
          // The garden keeps the viewer's own season, on a tour too (docs/home.md 9).
          today: { hour: localHour(), weather, season: weather.season, homecoming: warmthFor(readHomeAt().away) },
          layout: startLayout.current,
          accessibility: { reducedMotion, highContrast },
          quality,
          // Peregrine's pencil on the windowsill: the player's own cottage only, never on a tour of someone else's.
          pencil: !tour && pencilOnSill(state),
          // The newest champion's framed card on the right-hand sill (m7 B19): the player's own cottage only.
          framedCard: tour ? null : framedCardLook(state, lang),
          // Volume Two's keepsakes (m8 6.2): the shelf by the door, the photograph, the fence's bunting, the pond's buoy.
          // The player's own cottage only.
          volumeTwo: tour
            ? null
            : { shelf: shelfHolds(state), photo: photoOnWall(state), ribbons: ribbonsOnWall(state), bunting: buntingOnFence(state), buoy: buoyByPond(state), resumed: hasStory(state.ledger, "volume-two:resumed"), words: { suspended: t("vo2CaseSuspended", lang), resumed: t("stampRaceResumed", lang) } },
          // The Rosette Board's rosettes are the viewer's own: on a friend's tour their board stands bare (the tour link
          // carries the layout, not their show record).
          keepsakes: { rosettes: tour ? [] : boardRosettes(state).map((r) => r.place), ...(tour ? { curios: [], plate: t("homePiece_curiocabinet", lang) } : cabinetLook(state, lang)) },
          handlers: {
            assets: (progress) => live.setAssets(progress),
            camera: (view) => setAway(Boolean(view?.away)),
            walked: () => setWalked(true),
            light: (next) => setLight(next),
            arrived: () => {
              if (tour) return;
              reportFact("town.visited", { building: "cottage" });
              onArrivedRef.current();
            },
            left: () => goTownRef.current(),
            tile: (at) => arrangeBus.current?.tile(at),
            hover: (at) => arrangeBus.current?.hover(at),
            paint: (at) => arrangeBus.current?.paint(at),
            piece: (id) => onPieceRef.current(id),
            sat: (id) => {
              soundFX.playGarden("sit");
              reportFact("item.used", { item: id.replace(/-\d+$/, ""), how: "sit" });
            },
            // The garden's sounds (src/lib/sound.js, GARDEN_SOUNDS): the gate's latch, the bits of gardening, and a
            // piece in Arrange picked up and set down (a buzz under the thumb as well). A row of pieces settling at once
            // (Undo, back to the Ministry's layout) plonks once, not once a piece.
            gate: () => soundFX.playGarden("latch"),
            acted: ({ clip }) => GARDEN_CLIPS[clip] && soundFX.playGarden(GARDEN_CLIPS[clip]),
            lifted: () => {
              soundFX.playGarden("lift");
              buzz(BUZZ.lift);
            },
            settled: () => {
              const now = Date.now();
              if (now - lastPlonk.current < 140) return;
              lastPlonk.current = now;
              soundFX.playGarden("plonk");
              buzz(BUZZ.plonk);
            },
            visitor: (key) => onVisitorRef.current(key),
            visitorAt: (at) => placeBubble(at),
            companion: (id) => onCompanionRef.current(id),
            companionAt: (at) => placePetBubble(at),
            stick: (stick) => paintStick(stickRef.current, stickRestRef.current, stick),
          },
        });
        live.made(engine);
        if (import.meta.env.DEV && devConsole()) {
          window.home = {
            getState: () => engine.getState(),
            walkTo: (x, z) => engine.walkTo({ x, z }),
            setHour: (h) => engine.setHour(h),
            leave: () => engine.leave(),
            setVisitor: (spec) => engine.setVisitor(spec),
            setLayout: (layout) => engine.setLayout(layout),
            tap: (id) => onPieceRef.current(id),
            setInsets: (top, bottom, right) => engine.setInsets(top, bottom, right),
            capture: (aspect) => engine.capture(aspect),
            companions: () => engine.getState().companions,
            setCompanions: (list) => engine.setCompanions(list),
            reactCompanion: (id, how) => engine.reactCompanion(id, how),
            holdCompanion: (id, still, pose) => engine.holdCompanion(id, still, pose),
            frameAt: (point) => engine.frameAt(point),
            setCitizenShown: (shown) => engine.setCitizenShown(shown),
            portrait: (id) => engine.companionPortrait(id),
            three: engine.three,
            // Where a point on the ground is on the screen, for automated checks.
            project: (x, z, y = 0) => {
              const v = new THREE.Vector3(x, y, z).project(engine.three.camera);
              const rect = engine.canvas.getBoundingClientRect();
              return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
            },
          };
        }
        return engine;
      },
    },
    [reducedMotion, highContrast, quality, weather.day]
  );

  useEffect(() => {
    const canvas = localEngine.current?.canvas;
    if (canvas) canvas.setAttribute("aria-label", t("homeCanvasLabel", lang));
  }, [lang, status, localEngine]);

  useEffect(() => {
    if (status === "ready" && citizen) localEngine.current?.setCitizen(citizen);
    // The id and what they wear say everything that matters about `citizen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, citizen?.id, citizen?.wear?.join(",")]);

  // The pieces the player holds: the Ministry's gift, the keepsakes the story has given them, and the furnishings bought
  // at the Pro Shop's Home & Garden counter, each in its look (by tray key, src/game/home-layout.js).
  const save = useSave();
  const copies = useMemo(() => boughtCopies(save), [save]);
  const pieces = useMemo(() => ({ ...heldPieces(state), ...boughtFurnishings(copies) }), [state, copies]);

  // The light keeps the player's own time while they stay.
  useEffect(() => {
    if (status !== "ready") return undefined;
    const timer = setInterval(() => !borrowed.current && localEngine.current?.setHour(localHour()), 60000);
    return () => clearInterval(timer);
  }, [status, localEngine]);

  // The garden as kept, whenever it changes (another tab, another device), while the player is not arranging.
  useEffect(() => {
    if (status === "ready" && mode === "home") localEngine.current?.setLayout(layout);
  }, [status, localEngine, layout, mode]);

  // What grows in the beds, drawn on them: worked out from the patch and the day (and a champion's band from the
  // festival won, src/economy/odd-seeds.js).
  const world = useWorldProgress();
  // A companion's accessory lent to a plant (phase 4b), drawn from what is held now.
  const { held: things } = useHeld(state);
  const plants = useMemo(() => {
    const out = [];
    const beds = layout.pieces.filter((p) => p.piece === "bed");
    if (tour) return out;
    for (const bed of beds) for (const entry of bedSpots(state.garden || emptyGarden(), bed.id)) if (entry) out.push({ bed: bed.id, spot: entry.spot, plant: entry.plant, params: plantParams(entry, day), rise: plantRise(entry, day), surface: produceBand(state.produce, `${bed.id}:${entry.spot}`, entry.day) || spotSurface(entry, world), crop: withDress(cropOf(entry, day, `${bed.id}:${entry.spot}`), dressOf(entry, things)) });
    return out;
  }, [layout, state.garden, state.produce, day, tour, world, things]);
  useEffect(() => {
    if (status === "ready" && mode === "home") localEngine.current?.setPlants(plants);
  }, [status, localEngine, plants, mode]);
  // The Gardener's Almanac (src/game/tonics.js): a vegetable ripe in the beds is logged as the player sees it.
  useEffect(() => {
    if (tour || !state.garden) return;
    const logged = logRipened(state.garden, day);
    if (logged !== state.garden) updateState((current) => (current.garden ? { ...current, garden: logRipened(current.garden, day) } : current));
  }, [tour, state.garden, day]);
  const tappedBed = openPiece && layout.pieces.find((p) => p.id === openPiece && p.piece === "bed");

  // A tap on a piece at home: a bed opens, a seat is sat on, a lamp switches, the mailbox brings the letters, anything
  // else is looked at (the Ministry's line on it).
  const [look, setLook] = useState(null); // { piece, line }
  const lampsOff = useRef(new Set());
  const onPiece = (id) => {
    const engine = localEngine.current;
    if (!engine) return;
    if (id === "mailbox") return tour ? undefined : openLetters();
    // The East Miller's recipe card on the shelf by the door (Volume Two's keepsake): read.
    if (id === "keepsake-v2-recipe") {
      if (tour) return undefined;
      reportFact("item.used", { item: "recipe-card", how: "look" });
      return setRecipeOpen(true);
    }
    const placement = layout.pieces.find((p) => p.id === id);
    if (!placement) return;
    const def = HOME_PIECES[placement.piece];
    // On a tour: a seat can be sat on; anything else says what it is. Nothing there is the viewer's to change.
    if (tour) {
      if (def.seat) engine.sit(id);
      else engine.actAt(id, "Interact", 1.2);
      setTourPiece(placement.piece);
      return;
    }
    if (placement.piece === "bed") return setOpenPiece(id);
    // The Rosette Board (m5 5.11): its months, read.
    if (placement.piece === "rosetteboard") {
      engine.actAt(id, "Interact", 1.6);
      reportFact("item.used", { item: placement.piece, how: "look" });
      return setBoardOpen(true);
    }
    // The cabinet of curiosities (m7 B19): what each province gave, read.
    if (placement.piece === "curiocabinet") {
      engine.actAt(id, "Interact", 1.4);
      reportFact("item.used", { item: placement.piece, how: "look" });
      return setCabinetOpen(true);
    }
    if (def.seat) {
      engine.sit(id);
      return;
    }
    if (def.light) {
      const off = !lampsOff.current.has(id);
      if (off) lampsOff.current.add(id);
      else lampsOff.current.delete(id);
      engine.setLamp(id, !off);
      reportFact("item.used", { item: placement.piece, how: off ? "off" : "on" });
      toast(t(off ? "homeLampOff" : "homeLampOn", lang), { id: "home-lamp" });
      return;
    }
    engine.actAt(id, "Interact", 1.6);
    reportFact("item.used", { item: placement.piece, how: "look" });
    setLook({ piece: placement.piece, line: t(`look_${placement.piece}`, lang) });
  };
  const onPieceRef = useLatest(onPiece);
  useEffect(() => {
    if (!look) return undefined;
    const timer = setTimeout(() => setLook(null), 4500);
    return () => clearTimeout(timer);
  }, [look]);

  // A friend calling in (src/rpg/visits.js): who, at this hour; they say something when tapped.
  const [hour, setHour] = useState(() => localHour());
  useEffect(() => {
    const timer = setInterval(() => setHour(localHour()), 60000);
    return () => clearInterval(timer);
  }, []);
  const visitorKey = useMemo(() => (owned && mode !== "arrange" ? visitorAt(day, hour, visitorsOf(state.ledger), getSave()?.device || "") : null), [owned, mode, day, hour, state.ledger]);
  const visitorPerson = visitorKey ? personOf(visitorKey) : null;
  useEffect(() => {
    if (status !== "ready") return;
    localEngine.current?.setVisitor(visitorPerson ? { key: visitorPerson.key, id: visitorPerson.id } : null);
  }, [status, localEngine, visitorPerson]);
  const [said, setSaid] = useState(null); // { name, line, person }
  const bubbleRef = useRef(null);
  function placeBubble(at) {
    const el = bubbleRef.current;
    if (!el) return;
    if (!at || !at.visible) {
      el.style.visibility = "hidden";
      return;
    }
    el.style.visibility = "visible";
    el.style.transform = `translate(${Math.round(at.x - el.offsetWidth / 2)}px, ${Math.round(at.y - el.offsetHeight)}px)`;
  }
  const onVisitor = (key) => {
    const person = personOf(key);
    if (!person) return;
    const today = dayKey();
    const garden = state.garden || emptyGarden();
    const growing = Object.values(garden.spots).filter((entry) => !entry.picked);
    const enormous = growing.some((entry) => plantParams(entry, today).scale > 1.5);
    const temper = temperamentOf(key);
    const n = 1 + (hashString(`${key}|${today}`) % 3);
    const line = enormous ? "visit_enormous" : growing.length && n === 3 ? "visit_growing" : `visit_${temper}_${n}`;
    const out = speak({ person, tags: [], memory: {}, seed: "home", today, offers: [{ id: `home|visit|${today}`, to: key, key: line }], translate: (k) => t(k, lang) });
    if (!out) return;
    reportFact("town.talked", { person: key, offer: out.offer });
    setSaid({ name: out.name, line: out.text, person: key });
  };
  const onVisitorRef = useLatest(onVisitor);
  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(null), 5000);
    return () => clearTimeout(timer);
  }, [said]);

  // --- Companions (docs/rpg-design.md 12.2; src/rpg/ui/Companion.jsx) ---
  // Changes only when the household does (not with every fact counted into the Ledger).
  const companionList = state.companions?.list;
  // Only kinds this copy of the game knows (a newer copy's kind is kept in the save, and shown by that copy).
  const household = useMemo(() => (owned && Array.isArray(companionList) ? companionList.filter((c) => kindOf(c.kind)) : []), [owned, companionList]);
  const seed = getSave()?.device || "";
  // Form C: open while the player is choosing. It opens by itself the first time the player comes home after saying
  // yes to the Clerk; otherwise from its own button, whenever they like.
  // From the second animal on, Form C opens only from its keys (step 6.14): the home screen's, and "Adopt another".
  const firstOne = !(companionList || []).length;
  const canAdopt = owned && mayAdopt(state);
  const saidYes = state.quests?.prologue?.c?.companion === "yes";
  const [formOpen, setFormOpen] = useState(false);
  // The register in front (step 6.9); then Form C for the Common or Eccentric kind picked on it (owner, 2026-11-19: a
  // tap picks the kind), or a tier's own paper; either way the one animal waits in the garden.
  const { progress: compProgress, provinces, visited } = useCompanionProgress(state);
  // The Provincial kinds whose certificates wait (open and not yet in the household): each a crate at the gate.
  const crated = useMemo(() => (owned && mayAdopt(state) ? openKinds(compProgress, "provincial").filter((kind) => !heldKind(state, kind.id)).map((kind) => kind.id) : []), [owned, state, compProgress]);
  const [formPick, setFormPick] = useState(null); // { tier, kind }: picked on the register
  const [paper, setPaper] = useState(null); // { tier, kinds }
  const [preview, setPreview] = useState(null);
  const openForm = () => {
    setFormPick(null);
    setPaper(null);
    setPreview(null);
    setFormOpen(true);
  };
  const [issuing, setIssuing] = useState(false); // the stamp is down: the papers show until "Say hello"
  const [picked, setPicked] = useState(null);
  const offeredOnce = useRef(false);
  useEffect(() => {
    if (status === "ready" && canAdopt && firstOne && saidYes && !offeredOnce.current) {
      offeredOnce.current = true;
      setFormOpen(true);
    }
  }, [status, canAdopt, firstOne, saidYes]);
  const choosing = formOpen && mode === "home";
  // The animal on offer: the kind picked (or the paper's) in the coat ticked. Gone once the stamp is down, when the new
  // companion stands in its place (sweep #13: the offer stayed beside it, a second rabbit).
  const offers = useMemo(() => (choosing && canAdopt && !issuing && (paper || formPick) && preview ? [preview] : []), [choosing, canAdopt, issuing, paper, formPick, preview]);
  const [careId, setCareId] = useState(null);
  const [pageId, setPageId] = useState(null);
  const [moment, setMoment] = useState(null); // { id, step }: a bond step
  const [petSaid, setPetSaid] = useState(null); // { id, line }
  const [greeting, setGreeting] = useState(null);
  const placeAt = useRef({}); // where a new companion first stands: its offer's place
  // What they wear (milestone 6, accessories): from what the player holds.
  const { held } = useHeld(state);
  const careEntry = household.find((c) => c.id === careId) || null;
  const pageEntry = household.find((c) => c.id === pageId) || null;

  // Who is in the garden: the household, and Form C's three while it is open.
  useEffect(() => {
    const engine = localEngine.current;
    if (status !== "ready" || !engine) return;
    const today = dayKey();
    // A fantasy companion lives in its teacup on the shelf by the door (step 6.10): each one its own cup, in order. One
    // with a home of its own (the spectral stag's fairy ring) has no cup.
    let cup = 0;
    const specs = household
      .map((entry) => companionSpec(entry, { ...placeAt.current[entry.id], ...routineFlags(state.ledger, entry.id, today), lovesWeather: lovesWeather(entry, weather), worn: wornOf(entry, held), ...(kindOf(entry.kind)?.tier === "fantasy" && !kindOf(entry.kind)?.home ? { perch: cup++ } : {}) }))
      .filter(Boolean);
    const offered = offerSpecs(offers);
    // A Provincial companion waiting in its travelling crate at the gate (step 6.10), its lid up while its certificate is open.
    const crate = crated.length ? [{ id: "crate", crate: true, open: paper?.tier === "provincial" }] : [];
    engine.setCompanions([...specs, ...offered, ...crate]);
    offered.forEach((spec) => engine.holdCompanion(spec.id, true));
  }, [status, localEngine, household, offers, state.ledger, held, crated, paper, weather]);
  // While the form is open: framed close on the three, the citizen out of the way.
  useEffect(() => {
    const engine = localEngine.current;
    if (status !== "ready" || !engine) return;
    engine.frameAt(choosing && canAdopt ? OFFER_FRAME : null);
    engine.setCitizenShown(!(choosing && canAdopt));
    if (!choosing) setPicked(null);
  }, [status, localEngine, choosing, canAdopt]);

  // The three's labels, over their heads.
  const chipRefs = useRef([]);
  useEffect(() => {
    const engine = localEngine.current;
    if (!choosing || !offers.length || !engine) return undefined;
    let raf = 0;
    const place = () => {
      offers.forEach((_, n) => {
        const el = chipRefs.current[n];
        const at = engine.companionScreen(offerId(n));
        if (!el) return;
        if (!at || !at.visible) {
          el.style.visibility = "hidden";
          return;
        }
        el.style.visibility = "visible";
        el.style.transform = `translate(${Math.round(at.x - el.offsetWidth / 2)}px, ${Math.round(at.y - el.offsetHeight - 6)}px)`;
      });
      raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [choosing, offers, localEngine]);

  // One ticked (on the form or in the garden): it is glad of it.
  const pickOffer = (n) => {
    setPicked(n);
    localEngine.current?.reactCompanion(offerId(n), "glad");
  };
  const closeForm = () => {
    setFormOpen(false);
    setIssuing(false);
    setPicked(null);
    setFormPick(null);
    setPaper(null);
    setPreview(null);
  };
  // The stamp is down: the new companion takes the offer's place on the lawn, and the offer goes.
  const onSigned = (id) => {
    const at = offerSpecs(offers)[0];
    if (at) placeAt.current[id] = { x: at.x, z: at.z, heading: at.heading };
    setIssuing(true);
  };
  const onIssued = (id) => {
    closeForm();
    // Say hello: it comes over to be cared for the first time.
    setTimeout(() => openCare(id), 400);
  };

  // A companion's bubble, over its head.
  const petBubbleRef = useRef(null);
  function placePetBubble(at) {
    const el = petBubbleRef.current;
    if (!el) return;
    if (!at || !at.visible) {
      el.style.visibility = "hidden";
      return;
    }
    el.style.visibility = "visible";
    el.style.transform = `translate(${Math.round(at.x - el.offsetWidth / 2)}px, ${Math.round(at.y - el.offsetHeight)}px)`;
  }
  const say = (entry, mood) => {
    if (!entry) return;
    localEngine.current?.watchCompanion(entry.id);
    setPetSaid({ id: entry.id, line: sayOf(entry, mood, lang), at: Date.now() });
  };
  useEffect(() => {
    if (!petSaid) return undefined;
    const timer = setTimeout(() => setPetSaid(null), 2600);
    return () => clearTimeout(timer);
  }, [petSaid]);

  const openCare = (id) => {
    const entry = companionsOf(stateRef.current).find((c) => c.id === id && kindOf(c.kind));
    if (!entry) return;
    setPageId(null);
    setLook(null);
    setCareId(id);
    localEngine.current?.careFor(id);
    setTimeout(() => say(entry, "hello"), 900);
  };
  const closeCare = () => {
    setCareId(null);
    setMoment(null);
    localEngine.current?.careFor(null);
  };
  const stateRef = useLatest(state);
  const onCompanion = (id) => {
    // The crate at the gate: its certificate (one waiting kind at a time, in the pool's order).
    if (id === "crate") {
      // Not while a form or paper is open, or its papers are being read: that would drop them half-done (review 1).
      if (crated.length && !paper && !formPick && !issuing) {
        setFormPick(null);
        setPreview(null);
        setPaper({ tier: "provincial", kinds: [crated[0]], crate: true });
        setFormOpen(true);
      }
      return;
    }
    if (choosing) {
      const n = offers.findIndex((_, i) => offerId(i) === id);
      if (n >= 0) pickOffer(n);
      return;
    }
    if (household.some((c) => c.id === id)) openCare(id);
  };
  const onCompanionRef = useLatest(onCompanion);
  // Coming in at the gate: they come to meet the citizen (the garden does that), and the screen says so.
  // A Royal companion issued at the Records Office is waiting by the gate, or a fantasy one is asleep in its teacup on the
  // shelf: it is the one that greets, the first time.
  const onArrived = () => {
    if (owned && !noted.current) {
      noted.current = true;
      const at = readHomeAt();
      const missed = missedVisits({ ledger: stateRef.current.ledger, day: dayKey(), hour: localHour(), seed: getSave()?.device || "", homeYesterday: at.homeYesterday, homeToday: at.homeToday });
      setNotes({ missed, kept: keptItself(at.away) });
    }
    const all = companionsOf(stateRef.current).filter((c) => kindOf(c.kind));
    const newcomer = all.find((c) => ["royal", "fantasy"].includes(kindOf(c.kind).tier) && !hasStory(stateRef.current.ledger, arrivalMark(c.id)));
    const first = newcomer || all[0];
    if (!first || !owned) return;
    if (newcomer) updateState((current) => (hasStory(current.ledger, arrivalMark(newcomer.id)) ? current : { ...current, ledger: markStory(current.ledger, arrivalMark(newcomer.id)) }));
    setGreeting(tf(`compGreet_${first.kind}`, lang, { name: nameOf(first, lang) }));
    setTimeout(() => say(first, "glad"), 1800);
  };
  const onArrivedRef = useLatest(onArrived);
  useEffect(() => {
    if (!greeting) return undefined;
    const timer = setTimeout(() => setGreeting(null), 6000);
    return () => clearTimeout(timer);
  }, [greeting]);
  const portrait = useMemo(() => (id) => localEngine.current?.companionPortrait(id) || null, [localEngine]);
  const busy = (choosing && (canAdopt || issuing)) || Boolean(careEntry);

  // The garden is framed between the bar at the top and whatever stands in the thumb zone (Arrange's tray, there).
  useEffect(() => {
    const dock = dockRef.current;
    const engine = localEngine.current;
    if (status !== "ready" || !dock || !engine || mode === "photo") return undefined;
    // On a computer Arrange's tray stands at the right, not the foot (from C17's width, 1024 by 600, like the tray).
    const side = (mode === "arrange" && wide) || (busy && typeof window !== "undefined" && window.innerWidth >= 1024);
    const fit = () => (side ? engine.setInsets(88, 0, dock.offsetWidth) : engine.setInsets(88, dock.offsetHeight + 24, 0));
    fit();
    if (typeof ResizeObserver !== "function") return undefined;
    const watch = new ResizeObserver(fit);
    watch.observe(dock);
    return () => watch.disconnect();
    // `busy`: the form or the care card stands in the dock instead, a different element to measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, localEngine, mode, busy, wide]);

  // Arrange's Shop tab (docs/home.md 10, decision 1): the Home & Garden counter's furnishings today, at its prices.
  const shop = useMemo(() => {
    if (!owned) return null;
    const stock = stockOn(day);
    const onSale = homeOnSale(stock)
      .filter((piece) => piece.kind === "furnishing" && HOME_PIECES[piece.base] && Number.isFinite(priceFor(piece)))
      .map((piece) => ({ id: piece.id, base: piece.base, name: piece.name, price: priceFor(piece), item: piece }));
    return { open: Boolean(stock.open), pieces: onSale, balance: wallet(save, undefined, day).balance };
  }, [owned, day, save]);
  const [arrangeStart, setArrangeStart] = useState(null);
  const startArranging = (start = null) => {
    setArrangeStart(start);
    localEngine.current?.setMode("arrange");
    setMode("arrange");
  };
  // Sent here by a keepsake's "Put it out" (src/rpg/arrange-next.js): straight into Arrange once the garden is up.
  useEffect(() => {
    if (status === "ready" && owned && !tour && takeArrange()) startArranging();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, owned, tour]);
  // Sent here by the counter's "Try it in my garden" (`?try=`): into Arrange with that furnishing in hand, on the Shop
  // tab while it is on sale (or its own tab once it is held). The link is used once.
  useEffect(() => {
    if (status !== "ready" || !owned || tour || !tryPiece) return;
    const item = catalogueItem(tryPiece);
    const key = item?.kind === "furnishing" && HOME_PIECES[item.base] ? `${item.base}@${item.id}` : null;
    const selling = key && shop?.open && shop.pieces.some((piece) => piece.id === tryPiece);
    if (key && (selling || pieces[key] > 0)) startArranging({ tab: selling ? "shop" : HOME_PIECES[item.base].tab, piece: key });
    navigate({ to: "/home", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, owned, tour, tryPiece]);
  const startPhoto = () => {
    setTourPiece(null);
    setLook(null);
    localEngine.current?.setMode("photo");
    setMode("photo");
  };
  const stopPhoto = () => {
    localEngine.current?.setMode("home");
    setMode("home");
  };
  // What a postcard's caption is dealt from (src/rpg/caption.js).
  const momentRef = useLatest(() => {
    const today = dayKey();
    const grown = tour ? null : Object.values((state.garden || emptyGarden()).spots).find((entry) => !entry.picked && plantParams(entry, today).scale > 1.5);
    return { phase: lightRef.current?.phase || "day", weather: weather.kind, visitor: visitorPerson ? speakerName(visitorPerson.key, lang) : null, enormous: grown ? grown.plant : null };
  });
  const stopArranging = () => {
    arrangeBus.current = null;
    localEngine.current?.setMode("home");
    localEngine.current?.setLayout(layout);
    setMode("home");
  };
  // Done. Anything put down from the Shop tab is bought first, one copy at a time, at the counter's price; whatever
  // could not be bought (the coins ran out on another device, the day turned) goes back to the shop.
  const keep = (draft, bill = null) => {
    let bought = 0;
    let failed = false;
    if (bill?.copies) for (const row of bill.rows) for (let n = 0; n < row.copies && !failed; n += 1) buyHome(row.id, day, { progress: world }) ? (bought += 1) : (failed = true);
    // Kept only as far as it is held now, whatever the bill said: a piece put down from the Shop tab that left sale
    // before Done (midnight, the month's end) goes back to the shop unpaid, never into the garden free (review of #316).
    const nowHeld = { ...heldPieces(state), ...boughtFurnishings(boughtCopies(getSave())) };
    const next = { ...(sanitizeLayout(draft, nowHeld) || draft), at: draft.at };
    if (failed || next.pieces.length < draft.pieces.length) toast(t("arrangeShopFailed", lang));
    else if (bought) toast(tf("arrangeShopBought", lang, { n: bought }));
    updateState((current) => ({ ...current, home: { ...next, at: Date.now() } }));
    toast(t("arrangeKept", lang));
    arrangeBus.current = null;
    localEngine.current?.setMode("home");
    setMode("home");
  };

  // Out of the gate first, then back to the village; a second press does not wait.
  const leave = () => {
    if (leaving || !localEngine.current || reducedMotion) return goTown();
    setLeaving(true);
    localEngine.current.leave();
  };

  const sub = tour
    ? [tf("tourSent", lang, { date: shortDay(tour.sent) }), light ? t(`homePhase_${light.phase}`, lang) : null].filter(Boolean).join(" · ")
    : [light ? t(`homePhase_${light.phase}`, lang) : null, t(weatherLabel(weather), lang)].filter(Boolean).join(" · ");
  const modes = tour
    ? [
        ["home", "tourStroll", stopPhoto],
        ["photo", "tourPhoto", startPhoto],
      ]
    : [
        ["home", "homeModeHome", stopPhoto],
        ["arrange", "homeModeArrange", () => startArranging()],
        ["photo", "homeModePhoto", startPhoto],
      ];

  // "Things here" in the garden (milestone 5 final review, M5F-04): the keyboard's and screen readers' way to what
  // the garden is tapped for. The keepsakes first, then the companions, the letterbox and every other piece; each row
  // does what a tap on it does.
  const thingRows = (() => {
    if (status !== "ready" || mode !== "home") return [];
    const keepsakes = new Set(KEEPSAKE_ITEMS.map((item) => item.piece).filter(Boolean));
    const seen = {};
    const pieceRows = layout.pieces.map((placement) => {
      const def = HOME_PIECES[placement.piece];
      if (!def) return null;
      const name = t(`homePiece_${placement.piece}`, lang);
      const count = layout.pieces.filter((p) => p.piece === placement.piece).length;
      seen[placement.piece] = (seen[placement.piece] || 0) + 1;
      const label = count > 1 ? tf("thingsPieceNumbered", lang, { name, n: seen[placement.piece] }) : name;
      const act = placement.piece === "rosetteboard" || placement.piece === "curiocabinet" ? "thingsActRead" : tour ? (def.seat ? "thingsActSit" : "thingsActLook") : placement.piece === "bed" ? "thingsActTend" : def.seat ? "thingsActSit" : def.light ? "thingsActSwitch" : "thingsActLook";
      return { key: `piece:${placement.id}`, label, act: t(act, lang), first: keepsakes.has(placement.piece), pick: () => onPieceRef.current(placement.id) };
    }).filter(Boolean);
    const companions = household.map((entry) => ({ key: `companion:${entry.id}`, label: nameOf(entry, lang), act: t("thingsActHello", lang), pick: () => openCare(entry.id) }));
    const mailbox = tour ? [] : [{ key: "mailbox", label: t("thingsMailbox", lang), act: t("thingsActRead", lang), pick: () => onPieceRef.current("mailbox") }];
    return [...pieceRows.filter((r) => r.first), ...companions, ...mailbox, ...pieceRows.filter((r) => !r.first)];
  })();
  const thingBounds = useMemo(
    () => ({
      boundsOf: (key) => {
        const engine = localEngine.current;
        const at = key.startsWith("piece:") ? engine?.pieceScreen?.(key.slice(6)) : key.startsWith("companion:") ? engine?.companionScreen?.(key.slice(10)) : null;
        return at ? { x: at.x, y: at.y, width: 0, height: 0, inView: at.visible } : null;
      },
    }),
    []
  );
  const pickThing = (row) => {
    setThingsOpen(false);
    setThingAt(null);
    setTimeout(row.pick, 0);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky">
      {thingRows.length > 0 && <ThingsKey count={thingRows.length} onOpen={() => setThingsOpen(true)} lang={lang} testid="home-things-key" />}
      {thingsOpen && thingRows.length > 0 && (
        <ThingsSheet title={t(tour ? "thingsTitle" : "thingsGardenTitle", lang)} eyebrow={tour ? gardenName(tour.name, lang) : t("thingsGardenEyebrow", lang)} rows={thingRows} onPick={pickThing} onClose={() => setThingsOpen(false)} onFocusRow={setThingAt} testid="home-things" lang={lang} />
      )}
      {thingsOpen && <ThingRing errands={thingBounds} target={thingAt} />}
      <div className="absolute inset-0 select-none overflow-hidden">
        <div ref={mountRef} data-testid="three-home-mount" className="absolute inset-0" />
        {status === "ready" && touch && <WalkStick stickRef={stickRef} restRef={stickRestRef} resting={mode === "home"} />}
        <LoadingCurtain status={status} steps={steps} assets={assets} heading={t(tour ? "tourLoading" : "homeLoading", lang)} eyebrow={tour ? gardenName(tour.name, lang) : t("homeEyebrow", lang)} lang={lang} reducedMotion={reducedMotion} onCovered={setCovered} />
        {status === "error" && <EngineError lang={lang} onRetry={engineState.retry} />}
        {cabinetOpen && (
          <CabinetSheet
            onClose={() => setCabinetOpen(false)}
            onMove={() => {
              setCabinetOpen(false);
              startArranging();
            }}
          />
        )}
        {recipeOpen && <RecipeCardSheet onClose={() => setRecipeOpen(false)} />}
        {boardOpen && (
          <RosetteBoardSheet
            onClose={() => setBoardOpen(false)}
            onMove={() => {
              setBoardOpen(false);
              startArranging();
            }}
          />
        )}
      </div>

      {status === "ready" && mode === "arrange" && (
        <Arrange trayRef={dockRef} engine={localEngine.current} bus={arrangeBus} layout={layout} held={pieces} shop={shop} start={arrangeStart} onKeep={keep} onLeave={stopArranging} lang={lang} />
      )}

      {status === "ready" && mode === "photo" && (
        <Photo
          engine={localEngine.current}
          borrowed={borrowed}
          moment={() => momentRef.current()}
          title={tour ? tf("photoTitleVisit", lang, { name: host }) : null}
          stampWord={t(tour ? "photoStampVisiting" : "photoStamp", lang)}
          name={renderName(getSave()?.name)}
          onSendTour={tour ? null : (preview) => setSending({ preview })}
          covered={Boolean(sending)}
          onLeave={stopPhoto}
          lang={lang}
          reducedMotion={reducedMotion}
        />
      )}

      {status === "ready" && mode === "home" && (
        <TopBar keys={48} className={veil}>
          <button type="button" onClick={leave} aria-label={t(tour ? "tourLeave" : "homeLeave", lang)} title={t(tour ? "tourLeave" : "homeLeave", lang)} className="btn btn-icon pointer-events-auto">
            <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
          </button>
          <div className="flex min-w-0 flex-col items-center gap-1 justify-self-stretch text-center">
            {tour && <span className="rounded-full bg-ink px-2.5 py-0.5 text-note font-extrabold uppercase tracking-[0.12em] text-paper">{t("tourEyebrow", lang)}</span>}
            <h1 className={cn("wordmark block max-w-full px-1.5 leading-tight", tour ? "line-clamp-2 text-key roomy:text-head" : "truncate text-head roomy:text-page")}>{tour ? gardenName(tour.name, lang) : t("homeTitle", lang)}</h1>
            <span className="rounded-full bg-paper px-2.5 py-0.5 text-note font-extrabold text-ink shadow-lip">{sub}</span>
          </div>
          <button type="button" aria-label={t("settings", lang)} onClick={() => setSettingsOpen(true)} className="btn btn-icon pointer-events-auto">
            <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
        </TopBar>
      )}

      {/* The animal on offer's label, over its head (gone once the stamp is down). */}
      {status === "ready" && mode === "home" && choosing && canAdopt && !issuing && (
        <>
          {offers.map((offer, n) => (
            <span
              key={`${offer.kind}-${n}`}
              ref={(el) => (chipRefs.current[n] = el)}
              aria-hidden="true"
              style={{ visibility: "hidden" }}
              className={cn("pointer-events-none absolute left-0 top-0 z-bubble rounded-full px-3 py-1 font-display text-read font-semibold shadow-lip", picked === n ? "bg-ink text-paper" : "bg-paper text-ink")}
            >
              {kindWords(offer, lang).kind.replace(/^./, (c) => c.toUpperCase())}
            </span>
          ))}
        </>
      )}

      {status === "ready" && mode === "home" && busy && (
        <ThumbDock ref={dockRef} className={cn(veil, "lg:inset-x-auto lg:bottom-auto lg:right-6 lg:top-24 lg:mx-0 lg:w-[400px] lg:max-w-none lg:px-0 lg:pb-0")}>
          {choosing && (canAdopt || issuing) && paper && (
            <KindPaper
              tier={paper.tier}
              kinds={paper.kinds}
              state={state}
              seed={seed}
              progress={compProgress}
              provinces={provinces}
              household={renderName(getSave()?.name) || null}
              onPreview={(offer) => {
                setPreview(offer);
                setPicked(0);
              }}
              onSigned={onSigned}
              onIssued={onIssued}
              // From the crate, the first back key leaves it waiting at the gate; from the register, back to it.
              fromCrate={Boolean(paper.crate)}
              onBack={
                paper.crate
                  ? closeForm
                  : () => {
                      setPaper(null);
                      setPreview(null);
                    }
              }
              portrait={portrait}
              lang={lang}
            />
          )}
          {choosing && (canAdopt || issuing) && !paper && !formPick && (
            <Register
              state={state}
              progress={compProgress}
              provinces={provinces}
              visited={visited}
              onPick={(tier, kind) => {
                setPreview(null);
                setFormPick({ tier, kind });
              }}
              onPaper={(tier, kinds) => setPaper({ tier, kinds })}
              onLater={closeForm}
              lang={lang}
            />
          )}
          {choosing && (canAdopt || issuing) && !paper && formPick && (
            <FormC
              key={`${formPick.tier}/${formPick.kind}`}
              state={state}
              seed={seed}
              kind={formPick.kind}
              onPreview={(offer) => {
                setPreview(offer);
                setPicked(0);
              }}
              household={renderName(getSave()?.name) || null}
              onSigned={onSigned}
              onIssued={onIssued}
              onLater={closeForm}
              onBack={() => {
                setFormPick(null);
                setPreview(null);
              }}
              portrait={portrait}
              tier={formPick.tier}
              progress={compProgress}
              lang={lang}
            />
          )}
          {careEntry && (
            <div className={cn("w-full", moment && "hidden")}>
              <CareCard
                entry={careEntry}
                state={state}
                onClose={closeCare}
                onReact={(how) => localEngine.current?.reactCompanion(careEntry.id, how)}
                onFeed={() => localEngine.current?.feedCompanion?.(careEntry.id)}
                onSay={(mood) => say(careEntry, mood)}
                onPage={() => setPageId(careEntry.id)}
                onStep={(step) => setMoment({ id: careEntry.id, step })}
                portrait={portrait}
                lang={lang}
              />
            </div>
          )}
          {careEntry && moment && (
            <BondMoment
              entry={careEntry}
              step={moment.step}
              onShow={(trick) => {
                localEngine.current?.reactCompanion(careEntry.id, trick);
                setMoment(null);
              }}
              onClose={() => setMoment(null)}
              lang={lang}
            />
          )}
        </ThumbDock>
      )}

      {status === "ready" && mode === "home" && !busy && (
        // On a computer the cottage's own HUD steps aside while one of its cards is open, so nothing sits behind the
        // scrim (the owner, 2026-11-16).
        <ThumbDock ref={dockRef} className={cn(veil, wide && (tappedBed || sending || pageEntry) && "invisible")}>
          {away && (
            <button type="button" onClick={() => localEngine.current?.recenterCamera()} aria-label={t("homeRecenter", lang)} title={t("homeRecenter", lang)} className="btn btn-icon pointer-events-auto h-14 w-14 self-end">
              <LocateFixed aria-hidden="true" size={28} strokeWidth={2.4} />
            </button>
          )}
          {/* The story at the cottage: a scene plays on a card here, as at a counter in town. */}
          {owned && (
            <div className="pointer-events-auto w-full rounded-sheet bg-paper p-4 empty:hidden">
              <SceneCard building="cottage" lang={lang} />
            </div>
          )}
          {look && (
            <p role="status" className="w-full -rotate-1 rounded-paper bg-letter px-4 py-3 font-news text-speech italic leading-snug text-ink shadow-paper">
              {look.line}
            </p>
          )}
          {owned && notes.kept && <KeptItself onDone={() => setNotes((was) => ({ ...was, kept: false }))} lang={lang} />}
          {owned && notes.missed.length > 0 && <WhileOutSlip visits={notes.missed} nameOf={(key) => speakerName(key, lang)} onDone={() => setNotes((was) => ({ ...was, missed: [] }))} lang={lang} className="self-start" />}
          {visitorPerson && !said && <Pill className="text-center">{tf("homeVisitorIn", lang, { name: speakerName(visitorPerson.key, lang) })}</Pill>}
          {/* Form C's key from the second animal on (step 6.14): never pushed. */}
          {canAdopt && !firstOne && !formOpen && (
            <button type="button" onClick={openForm} data-testid="form-c-key" className="btn btn-secondary pointer-events-auto h-11 self-start px-4 text-read">
              {t("compFormKey", lang)}
            </button>
          )}
          {canAdopt && firstOne && !formOpen && (
            <button type="button" onClick={openForm} data-testid="form-c-open" className="pointer-events-auto flex w-full flex-col rounded-paper bg-letter px-4 py-3 text-left text-ink shadow-paper">
              <span className="font-news text-label font-extrabold uppercase tracking-[0.08em]">{t("compFormOpen", lang)}</span>
              <span className="font-news text-note italic">{t("compFormOpenLine", lang)}</span>
            </button>
          )}
          {!tour && <Slot name="town.docket" here="cottage" lang={lang} />}
          {tourPiece && <TourPieceCard piece={tourPiece} owner={host} viewerHasHome={ownsHome} onClose={() => setTourPiece(null)} lang={lang} />}
          {!owned && !tour && <Standing title={t("homeNotYours", lang)} line={t("homeNotYoursLine", lang)} />}
          {!walked && owned && !greeting && !notes.kept && !notes.missed.length && <Pill className="text-center">{t("homeHint", lang)}</Pill>}
          {tour && !tourPiece && <Pill className="text-center">{t("tourHint", lang)}</Pill>}
          {(owned || tour) && (
            <div role="tablist" aria-label={t(tour ? "tourModes" : "homeModes", lang)} className="pointer-events-auto flex w-full gap-1 rounded-control bg-white p-1 shadow-lip">
              {modes.map(([id, key, go]) => (
                <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={go} className={cn("h-11 flex-1 rounded-tile font-display text-read font-semibold", mode === id ? "bg-turf text-white" : "text-ink")}>
                  {t(key, lang)}
                </button>
              ))}
            </div>
          )}
        </ThumbDock>
      )}

      {status === "ready" && mode === "home" && (
        <SpeechBubble bubbleRef={bubbleRef} testId="home-bubble" name={said?.name || ""} line={said?.line || ""} leaving={!said} voice={said?.person || null} say={said} />
      )}
      {/* voice: silent, a companion makes its own sounds, never a person's hum */}
      {status === "ready" && mode === "home" && <SpeechBubble bubbleRef={petBubbleRef} testId="companion-bubble" name="" line={petSaid?.line || ""} leaving={!petSaid} />}
      {status === "ready" && mode === "home" && greeting && !busy && (
        <Pill role="status" className="pointer-events-none absolute inset-x-4 top-[max(5.5rem,calc(env(safe-area-inset-top)+4.5rem))] z-hud mx-auto max-w-sm text-center">
          {greeting}
        </Pill>
      )}
      <CompanionPage
        entry={pageEntry}
        state={state}
        open={Boolean(pageEntry)}
        onClose={() => setPageId(null)}
        onCare={() => {
          const id = pageId;
          setPageId(null);
          if (careId !== id) openCare(id);
        }}
        onTrick={(trick) => {
          const id = pageId;
          setPageId(null);
          localEngine.current?.reactCompanion(id, trick);
        }}
        onAdopt={
          canAdopt
            ? () => {
                setPageId(null);
                closeCare();
                openForm();
              }
            : null
        }
        portrait={portrait}
        lang={lang}
      />
      <BedSheet onAct={(clip) => tappedBed && localEngine.current?.actAt(tappedBed.id, clip)} bedId={tappedBed ? tappedBed.id : null} title={t("homePiece_bed", lang)} onClose={() => setOpenPiece(null)} lang={lang} />
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
      {!tour && <TourSendSheet open={Boolean(sending)} onClose={() => setSending(null)} layout={layout} preview={sending?.preview} lang={lang} />}
      {/* Never stuck: with no engine at all, the village is one link away. */}
      {status === "error" && (
        <Link to="/town" className="sr-only">
          {t("homeLeave", lang)}
        </Link>
      )}
    </div>
  );
}

// A tour link opened (slot "home.tour", on /home?tour=...): the friend's garden, read-only, while the tour is open;
// otherwise what happened (closed, or broken on the way) and the way into the game. Anyone with the layer can open
// one, whether or not they have taken up the Ministry (owner, 2026-11-11).
export function TourScreen({ code }) {
  const { lang } = usePuttlandiaSession();
  const [opened, setOpened] = useState(null);
  useEffect(() => {
    let live = true;
    openTour(code).then((out) => live && setOpened(out));
    return () => {
      live = false;
    };
  }, [code]);
  if (!opened) return <div className="fixed inset-0 bg-sky" />;
  if (opened.status !== "open") return <TourGate status={opened.status} tour={opened.tour} lang={lang} />;
  return <HomeScreen tour={opened.tour} />;
}

const withDress = (crop, dress) => (crop && dress ? { ...crop, dress } : crop);
