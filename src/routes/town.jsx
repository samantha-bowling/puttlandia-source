import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { hushIfTalking, lineKindOf } from "@/lib/voices";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, ChevronDown, ChevronLeft, ChevronUp, Footprints, House, LocateFixed, Map as MapIcon, Play, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { BackLink } from "@/components/game/ui";
import { useCurrentCar } from "@/components/game/CarList";
import { issueOn, newcomerUnread } from "@/chronicle/pages";
import { championNews } from "@/lib/ace-photo";
import { useBubbleSay } from "@/lib/bubble-say";
import { borderNews } from "@/lib/border-news";
import { shopNews } from "@/lib/shop-news";
import { championFinishes } from "@/lib/world-progress";
import { EXTRAS } from "@/lib/world-register";
import { useWorldProgress } from "@/lib/world-store";
import SettingsSheet from "@/components/game/SettingsSheet";
import Clubhouse from "@/components/game/town/Clubhouse";
import Garage from "@/components/game/town/Garage";
import Gazette from "@/components/game/town/Gazette";
import PostOffice from "@/components/game/town/PostOffice";
import ProShop from "@/components/game/town/ProShop";
import RecordsOffice from "@/components/game/town/RecordsOffice";
import StartersBooth from "@/components/game/town/StartersBooth";
import Workshop from "@/components/game/town/Workshop";
import TownLegend from "@/components/game/town/TownLegend";
import TownViewport from "@/components/game/TownViewport";
import { TOWN_PLACES } from "@/components/game/town-places";
import { adapterFor, useAdsConfig } from "@/lib/ads";
import { cuedPlace, dismissPlace, setActivities, useOutstandingPlaces } from "@/lib/activities";
import { citizenById, dealApplicants } from "@/game/citizens";
import { CitizenPicker, useCitizenChoice } from "@/components/game/CitizenPicker";
import { TOWN, townBallSpot } from "@/game/town-layout";
import { everyone } from "@/people/registry";
import { townDay } from "@/lib/town-day";
import { weatherLabel } from "@/weather/weather";
import { loadChatter, pruneChatter, speak, storeChatter } from "@/dialogue/engine";
import { layerOffers } from "@/dialogue/offers";
import { Slot, slotItems, useSlot } from "@/lib/slots";
import { PadPrompts } from "@/design/pad";
import { usePad } from "@/lib/use-pad";
import { getActivities } from "@/lib/activities";
import { expressTo, walksStraightIn } from "@/lib/town-express";
import { useSceneErrands } from "@/lib/scene-errands";
import { reportFact } from "@/lib/facts";
import { contextOn } from "@/dialogue/context";
import { NO_LENS } from "@/chronicle/lens";
import { townDoors, weeklyCard } from "@/lib/front-door";
import { weeklyHoleSeeds } from "@/lib/holes";
import { playerDay } from "@/lib/player-day";
import { useHoleJob } from "@/lib/hole-service";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { t, tf } from "@/lib/i18n";
import { cosmeticById } from "@/lib/cosmetics";
import { useAuth } from "@/lib/AuthContext";
import { useDrawer } from "@/lib/hole-drawer";
import { aceFrontPage, aceNews, aceNewsId, dayKey, withGazetteRead } from "@/lib/save";
import { updateSave } from "@/lib/player-store";
import { usePapers } from "@/lib/use-papers";
import { primeIntro } from "@/components/game/intro/IntroHost";
import { actRoute } from "@/lib/first-round";
import { walkerAceLine } from "@/lib/ace";
import { writesAccount } from "@/lib/data-mode";
import { renderName } from "@/lib/names";
import { collectBall, getLostBalls, useLostBalls } from "@/lib/lost-balls";
import { ballPrizesAt } from "@/economy/prizes";
import { soundFX } from "@/lib/sound";
import { usePuttlandiaSession } from "@/lib/player-session";
import { scheduleWarm, warm } from "@/lib/warm";
import { cn } from "@/lib/utils";
import { useCurtainVeil, useFinePointer } from "@/design/hooks";
import { DockPanel, PILL_DOCK, ThumbDock, TopBar, TuckHandle } from "@/design/hud";
import { useHudFade, useSettled, useUprightPhone } from "@/design/hud-fade";
import { ViewChooser } from "@/components/game/town/ViewChooser";
import { Pill } from "@/design/primitives";
import { useSceneHeld } from "@/lib/scene-hold";
import { useSettingsReturn } from "@/lib/settings-return";
import { useCitizenWear, withWear } from "@/lib/citizen-wear";
import PhotoMode from "@/components/game/cinema/PhotoMode";
import Unveil from "@/components/game/cinema/Unveil";

// Puttington: the town square a player lands in before heading out to the provinces. The square is drawn
// by three.js (src/game/town.js); this screen is the HUD over it. Walk up to a building and its business
// appears as a dialog: nobody goes indoors. Tap a townsperson and they say something, in a bubble over their
// head; each has a few lines and says them in turn.
//
// Reached from the main menu's Puttington card. Its gold button leads on to the map of the provinces.
//
// Every business is met the same way: a sign over its door with its icon, and a badge on that sign when
// something is waiting there, and a dialog headed like a shop counter (icon, what the
// place is for, its name, a line in the town's voice), then one card saying where the player stands, one
// short gold button, and anything else in white. The businesses are src/components/game/town/; their icons, tints and purposes are src/components/game/town-places.js.
// Which ace a walker has last remarked on, on this device.
const ACE_HEARD_KEY = "puttlandia_ace_heard_v1";
// The last day this device opened the Gazette (for the newcomer badge on its sign).
const GAZETTE_READ_KEY = "puttlandia_gazette_read_v1";
// The businesses this device has been into. Until a business has been visited once its sign carries its name, so a
// newcomer can read the square; after that it is the quiet icon (docs/onboarding-review.md, finding 7).
const VISITED_KEY = "puttlandia_town_visited_v1";
// The thumb dock folded away by hand on a phone stays folded, walking or not, until it is opened again. Kept in memory
// for this visit to the game only (nothing on the device), as the map's card is (src/routes/world.jsx).
let tuckedByHand = false;
// A phone, upright or on its side (the `flat` breakpoint): the building signs are icons there (owner, 2026-11-29).
const PHONE_SIGNS = "(max-width: 767px), (orientation: landscape) and (max-height: 520px)";
// Straight in to a business whose dialog is only a door (src/lib/town-express.js), unless something waits there.
function expressFor(id) {
  return expressTo(id, { day: dayKey(), scene: slotItems(`business.scene.town.${id}`).length > 0, waiting: getActivities().some((entry) => entry.place === id) });
}
function readVisited() {
  try {
    const list = JSON.parse(window.localStorage.getItem(VISITED_KEY) || "[]");
    return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/town")({
  // `?from=home`: back out of the player's cottage (Ministry Permits), so the citizen comes out of its gate.
  // `?letter=1`: straight to a letter to the Ministry at the Post Office (the beta card and Settings' Send feedback).
  // `?at=<building>`: the building the player was last at (kept in the address as they arrive at each), so coming back
  // to the town (Back from a screen a building led to) puts them at its door, not at the fountain (owner, 2026-11-16).
  // `?at=<building>&open=1`: straight into that building (added for the menu's shortcuts, owner 2026-11-16; the row went in
  // the mobile sweep, #17, and the link still works): the citizen starts at
  // its door and it opens once the square is up.
  // `?papers=1`: straight onto the lineup by the fountain, for a player who has not chosen a citizen yet (the menu's
  // "Your papers" row). A player who has one just arrives as usual.
  validateSearch: (search) => ({
    ...(search.from === "home" ? { from: "home" } : {}),
    ...(String(search.papers) === "1" ? { papers: 1 } : {}),
    ...(String(search.letter) === "1" ? { letter: 1 } : {}),
    ...(TOWN.buildings.some((building) => building.id === search.at) ? { at: search.at } : {}),
    ...(String(search.open) === "1" && TOWN.buildings.some((building) => building.id === search.at) ? { open: 1 } : {}),
  }),
  head: () => ({ meta: [{ title: "Puttington: Puttlandia" }] }),
  component: TownScreen,
});

function TownScreen() {
  const calendar = useMemo(() => getDeterministicCalendar(), []);
  const hole = useHoleJob({ kind: "daily", date: calendar.dateKey });
  const { profile, save, device, lang, accessibility, settings, updateSetting, signedIn, isLoadingAuth, navigateToLogin } = usePuttlandiaSession();
  // The owner of the app also has a desk here: the surveyor's office, where new terrain is approved.
  const { user } = useAuth();
  const engineRef = useRef(null);
  const { from, letter, at, open: openOnArrival, papers: papersOnArrival } = Route.useSearch();
  // Where the citizen comes in: read once, when the square starts. The address follows them about after that.
  const [startAt] = useState(() => (from === "home" ? "plot" : at || null));
  const navigate = Route.useNavigate();

  const [status, setStatus] = useState("loading");
  // Whether the loading curtain is still up. The screen's own buttons and cards wait for it to go: mounted
  // (so they can be measured) but invisible, then they fade in over the scene.
  const { covered, setCovered, veil } = useCurtainVeil();

  // Once the square is up, the map's engine chunk (the largest) so that leaving for the map is quick.
  useEffect(() => (status === "ready" ? scheduleWarm([warm.world], { delay: 1500 }) : undefined), [status]);
  const [open, setOpen] = useState(null); // the building whose dialog is up
  // A moment drawing a model of its own holds the square on its last frame (src/lib/scene-hold.js).
  const held = useSceneHeld();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Back from a page opened in Settings opens Settings again (src/lib/settings-return.js).
  useSettingsReturn(setSettingsOpen);
  const [walked, setWalked] = useState(false);
  // Whether the citizen is taking steps this moment (the engine's "moving"); settled into `walking` below.
  const [stepping, setStepping] = useState(false);
  // The view: whether it has been turned or zoomed away from the usual one, and whether it has ever been dragged.
  const [view, setView] = useState({ away: false, dragged: false });
  const [bubble, setBubble] = useState(null); // { name, line, person } while a townsperson is talking
  // An optional layer may have the speaker say something more (src/lib/bubble-say.js).
  useBubbleSay(setBubble);

  // The daily touch, as on the main menu: today's event goes on show, today's province lends its colours.
  // The Chronicle's residents out in town today (src/people/registry.js): the same few for everyone on the
  // same UTC day, worked out from the date.
  // Puttington today (src/lib/town-day.js): who is out walking, and what stands outside the Chronicle's homes.
  const town = useMemo(() => townDay(dayKey()), []);
  const residents = town.out;
  const today = useMemo(() => {
    const theme = calendar.activeTheme;
    return { event: calendar.specialEvent.modifier, colours: { wall: theme.wallColor, accent: theme.accentColor, flag: theme.flagColor || "#facc15" }, residents, chronicle: town.chronicle, weather: town.weather };
  }, [calendar, residents, town]);
  const { car } = useCurrentCar();

  const adsConfig = useAdsConfig();
  const gazetteAdapter = useMemo(() => adapterFor(adsConfig, { label: t("adLabel", lang), line: t("adHouseLine", lang) }), [adsConfig, lang]);
  // Who says what (src/dialogue/engine.js; who they are, src/people/registry.js): today's topical lines first, then each townsperson's everyday
  // lines in a shuffled order that does not repeat until all have been heard. Remembered on this device.
  // The homes round the Big Loop answer a tap too, under their household's name.
  const people = useMemo(() => new Map([...everyone(), ...town.voices, ...residents].map((person) => [person.key, person])), [residents, town]);

  // Today's golden ball on the Big Loop (townBallSpot): out until it is found, then gone until tomorrow.
  const lostBalls = useLostBalls();
  const goldSpot = useMemo(() => townBallSpot(lostBalls.day), [lostBalls.day]);
  const goldFound = lostBalls.found.includes(goldSpot.id);
  const chatter = useRef(null);
  // The plot behind the golf ball: its door, filled by Ministry Permits once the cottage is the player's, and which
  // of the board's lines was said last.
  const homeDoors = useSlot("town.home");
  const homeDoor = useRef(false);
  homeDoor.current = homeDoors.length > 0;
  const ownHome = homeDoors.length > 0;
  const toLet = useRef(0);
  // Lines offered to someone to say next, once (speak's `offers`): the walker who remarks on an ace.
  const offers = useRef([]);
  // The player's own view of the town (src/chronicle/lens.js): NO_LENS until Ministry Permits keeps a Ledger.
  const lens = NO_LENS;
  const langRef = useRef(lang);
  langRef.current = lang;
  const talkContext = useRef({});
  talkContext.current = { calendar, save, profile, seed: device };

  // Saved settings (and so the chosen citizen) arrive just after the page does; so does the player's save,
  // whose device id deals the applicants.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  const seed = device === "server" ? "citizen" : device;

  const citizen = citizenById(settings.citizen);
  // What a layer has given the citizen to wear (Ministry Permits' satchel): nothing without one.
  const wear = useCitizenWear();
  const [rechoosing, setRechoosing] = useState(false);
  // Whether the lineup now open was opened by a player with no citizen yet: their Grant may carry on into the first
  // round (below). Read when it opens, as granting sets one.
  const citizenRef = useRef(citizen);
  citizenRef.current = citizen;
  const [papersFresh, setPapersFresh] = useState(false);
  // The one picker (src/components/game/CitizenPicker.jsx), shared with the entry hole: the applicants, the name and,
  // once granted, who. The player's name now is offered first, so changing citizen never renames them by surprise.
  const choice = useCitizenChoice({ seed, current: save.name });
  const { picked, setPicked, granted } = choice;
  // A player with no citizen yet is shown the applicants first.
  // Choosing is the player's own doing (the Records Office); a player who decided later just walks about as a
  // stand-in villager, and the Records Office sign is flagged.
  const choosing = hydrated && rechoosing;
  const unfinished = hydrated && !citizen;
  // A few citizens to show as the passport photo in the Records Office, the same ones the applicants line-up starts with.
  const recordsPreviews = useMemo(() => dealApplicants(seed).slice(0, 3), [seed]);
  const applicants = choosing ? choice.applicants : null;
  // Opening the lineup: from the start, with the applicant the Records Office showed as the photo, if any.
  const openLineup = useCallback(
    (from = null) => {
      choice.restart(from);
      setPapersFresh(!citizenRef.current);
      setRechoosing(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [choice.restart]
  );
  // `?papers=1` from the menu: straight onto the lineup, once the save says there is no citizen yet; then the address
  // forgets it, so Back and a reload do not open it again.
  useEffect(() => {
    if (!hydrated || !papersOnArrival) return;
    if (!citizen) openLineup();
    navigate({ search: (prev) => ({ ...prev, papers: undefined }), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, papersOnArrival]);

  useEffect(() => {
    engineRef.current?.setPaused(Boolean(open) || held);
  }, [open, held]);

  useEffect(() => {
    if (status === "ready") engineRef.current?.setBall(goldFound ? null : goldSpot);
  }, [status, goldFound, goldSpot]);

  // Read once in the browser; every sign is named until then (the server knows nothing of this device).
  const [visited, setVisited] = useState(null);
  // On a phone every sign is its icon (owner, 2026-11-29: all the names at once were overwhelming); a building's name
  // shows while the player is on the way to it (`headingTo`: its sign or the building tapped) and in the directory.
  // A computer keeps the names until a business has been visited (docs/onboarding-review.md, finding 7).
  useEffect(() => setVisited(window.matchMedia?.(PHONE_SIGNS).matches ? TOWN.buildings.map((building) => building.id) : readVisited()), []);

  const handlers = useMemo(
    () => ({
      arrive: (id) => {
        setHeadingTo(null);
        setVisited((list) => {
          if (!list || list.includes(id)) return list;
          const next = [...list, id];
          try {
            window.localStorage.setItem(VISITED_KEY, JSON.stringify(next));
          } catch {
            // Not kept: the name shows again next visit.
          }
          return next;
        });
        reportFact("town.visited", { building: id });
        // Gone straight in, to a business whose dialog is only a door: its screen, with its door kept in the address.
        // On the way to another screen already: a second arrival (the walk's own, racing the cut) changes nothing.
        if (leaving.current) return;
        const express = goingIn.current === id || walksStraightIn(id) ? expressFor(id) : null;
        goingIn.current = null;
        if (express) {
          leaving.current = true;
          navigate({ to: "/town", search: (old) => ({ ...old, from: undefined, at: id }), replace: true }).then(() => navigate({ to: express }));
          return;
        }
        // The plot behind the golf ball: the player's own cottage, when Ministry Permits has given it to them (its
        // door is the slot "town.home"); otherwise its board answers, in a bubble over the roof.
        if (id === "plot" && !homeDoor.current) {
          engineRef.current?.talkTo(`plot:the-plot`);
          return;
        }
        setOpen(id);
        // Remember the door in the address, so Back from wherever this building leads comes back to it.
        if (TOWN.buildings.some((building) => building.id === id)) navigate({ to: "/town", search: (old) => ({ ...old, from: undefined, at: id }), replace: true });
      },
      moving: (moving) => {
        if (!moving) setHeadingTo(null);
        setStepping(moving);
      },
      // A building tapped in the scene (not its sign): its name shows on the way, as a tapped sign's does.
      heading: (id) => setHeadingTo(id),
      walked: () => setWalked(true),
      camera: (state) => setView((was) => ({ away: Boolean(state?.away), dragged: was.dragged || Boolean(state?.dragged) })),
      // A pinch carried the camera into another view (src/game/town/camera.js zoomTo).
      view: (kind) => zoomedRef.current?.(kind),
      applicant: (index) => setPicked(index),
      talk: (key) => {
        // Turning to someone ends the walk to a building, and its "tap the sign again" hint with it (mobile sweep, new 2).
        setHeadingTo(null);
        // Tapping someone still saying their line hushes them; the words go on (src/lib/voices.js). A new line only
        // once they have finished.
        if (key && hushIfTalking(key)) return;
        // The plot's board: one of its three lines, in turn.
        if (key?.startsWith("plot:")) {
          toLet.current = (toLet.current % 3) + 1;
          setBubble({ name: t("homeToLet", langRef.current), line: t(`homeToLet${toLet.current}`, langRef.current) });
          return;
        }
        const person = key && people.get(key);
        if (!person) {
          setBubble(null);
          return;
        }
        if (!chatter.current) chatter.current = pruneChatter(loadChatter(), new Set(people.keys()));
        const now = new Date();
        const today = dayKey(now.getTime());
        const { calendar: cal, save: current, profile: view, seed: who } = talkContext.current;
        // Everyone speaks through one call (src/dialogue/engine.js speak). Offers come first: a walker chosen
        // to remark on the player's newest ace says that, once (see the effect below); then anything an optional
        // layer has for them to say (src/dialogue/offers.js).
        const said = speak({
          person,
          tags: contextOn(today, { calendar: cal, save: current, profile: view, now }).tags,
          memory: chatter.current,
          seed: who || "citizen",
          today,
          offers: [...offers.current, ...layerOffers()],
          translate: (key) => t(key, langRef.current),
        });
        if (!said) return;
        // What happened, for anything listening (src/lib/facts.js): who was talked to, and which offer they said.
        reportFact("town.talked", { person: person.key, offer: said.offer }, now.getTime());
        if (said.offer !== null) offers.current = offers.current.filter((offer) => offer.id !== said.offer);
        else {
          chatter.current = said.memory;
          storeChatter(said.memory);
        }
        setBubble({ name: said.name, line: said.text, person: person.key, kind: lineKindOf(person, said.key) });
      },
      ball: (id) => {
        const before = getLostBalls().total;
        const after = collectBall(id, true).total;
        soundFX.playPickup(true);
        // A lost-and-found piece reached with it (src/economy/prizes.js).
        const prize = ballPrizesAt(after).find((piece) => before < piece.balls);
        if (prize) toast(tf("worldBallPrize", langRef.current, { name: prize.name }));
        toast(t("townBallFound", langRef.current));
      },
    }),
    [people]
  );
  // What an optional layer is given to run an errand in town (Ministry Permits; src/lib/scene-errands.js, slot
  // "town.overlay"), and the engine's events it listens for.
  // While a layer frames a picture (postcards' viewfinder), the square's own controls step aside.
  const [layerFraming, setLayerFraming] = useState(false);
  const [photo, setPhoto] = useState(false);
  // A cinematic moment holds the screen (docs/cinema.md): the HUD, the signs and the stick step back.
  const [moment, setMoment] = useState(false);
  const holdScreen = setMoment;
  // The screen's keys step back for a layer's framing or a moment; each is its own state, so neither undoes the other.
  const screenHeld = layerFraming || moment;
  const { errands, handlers: errandHandlers } = useSceneErrands({ engineRef, place: "puttington", ready: status === "ready", onClear: setLayerFraming, onMoment: setMoment });
  const viewportHandlers = useMemo(() => ({ ...handlers, ...errandHandlers }), [handlers, errandHandlers]);
  // A layer that may sit the citizen down (a bank, a bench) asks for Polyfork's "Sitting" clip for them.
  const layerInTown = useSlot("town.overlay").length > 0;
  const bubbleKeys = useSlot("town.bubbleKeys");
  // Someone speaking with keys of their own (Ministry Permits' Chat).
  const chatting = Boolean(bubble?.person) && bubbleKeys.length > 0;
  // A phone held upright, and how the citizen is getting on (see "Walking on a phone" further down).
  const phone = useUprightPhone();
  const walking = useSettled(stepping, 1000);
  const [openHeld, setOpenHeld] = useState(false);
  const [handTucked, setHandTucked] = useState(tuckedByHand);
  useEffect(() => {
    if (!walking) setOpenHeld(false);
  }, [walking]);
  const talkingPhone = phone && chatting;
  const pill = phone && !talkingPhone && (handTucked || (walking && !openHeld));

  // The chooser's title and panel cover part of the square. Tell the engine how much, so it frames the
  // applicants in what is left: on a wide window that is a band in the middle, not the whole screen.
  const headerRef = useRef(null);
  const pickerRef = useRef(null);
  // The title at the top and the buttons at the bottom: the building signs keep out from under them.
  const thumbRef = useRef(null);
  // The legend key stands below the title on the right; signs keep off it too (mobile review T1, 2026-11-20).
  const legendRef = useRef(null);
  const viewKeyRef = useRef(null);
  // The phone's floating hint over the card: signs keep off it too (a callback ref, so measuring starts again when it comes).
  const [hintEl, setHintEl] = useState(null);
  const [insets, setInsets] = useState({ top: 0, bottom: 0, keepOut: [] });
  // Before the frame is drawn, so the keys and the hint over the dock never show a frame in the wrong place.
  useLayoutEffect(() => {
    if (status !== "ready") return undefined;
    const measure = () => {
      const viewH = window.innerHeight;
      const top = Math.round(headerRef.current?.getBoundingClientRect().bottom || 0);
      const thumb = thumbRef.current?.getBoundingClientRect();
      const bottom = thumb ? Math.max(0, Math.round(viewH - thumb.top)) : 0;
      // The directory and the view key: signs keep out from under both.
      const boxOf = (el) => {
        const key = el?.getBoundingClientRect();
        return key && key.width ? { left: Math.round(key.left), right: Math.round(key.right), top: Math.round(key.top), bottom: Math.round(key.bottom) } : null;
      };
      const boxes = [boxOf(legendRef.current), boxOf(viewKeyRef.current), boxOf(hintEl?.firstElementChild)].filter(Boolean);
      const same = (a, b) => (!a && !b) || (a && b && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom);
      const sameAll = (a, b) => a.length === b.length && a.every((box, i) => same(box, b[i]));
      setInsets((was) => (was.top === top && was.bottom === bottom && sameAll(was.keepOut, boxes) ? was : { top, bottom, keepOut: boxes }));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (observer && headerRef.current) observer.observe(headerRef.current);
    if (observer && thumbRef.current) observer.observe(thumbRef.current);
    if (observer && legendRef.current) observer.observe(legendRef.current);
    if (observer && viewKeyRef.current) observer.observe(viewKeyRef.current);
    return () => {
      window.removeEventListener("resize", measure);
      if (observer) observer.disconnect();
    };
  }, [status, choosing, layerFraming, screenHeld, walked, view.away, view.dragged, phone, pill, talkingPhone, insets.bottom, hintEl]);
  useEffect(() => {
    if (status !== "ready" || !choosing) return undefined;
    const report = () => {
      // On a computer the panel stands at the lower left: the row is framed beside it, not above it.
      const panel = pickerRef.current?.getBoundingClientRect();
      const beside = panel && window.innerHeight - panel.bottom > 8 && panel.right < window.innerWidth * 0.5;
      engineRef.current?.setChooserInsets({
        top: headerRef.current?.getBoundingClientRect().bottom || 0,
        bottom: beside ? 0 : pickerRef.current?.offsetHeight || 0,
        left: beside ? panel.right : 0,
      });
    };
    report();
    if (typeof ResizeObserver !== "function") return undefined;
    const observer = new ResizeObserver(report);
    if (headerRef.current) observer.observe(headerRef.current);
    if (pickerRef.current) observer.observe(pickerRef.current);
    window.addEventListener("resize", report);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", report);
    };
  }, [status, choosing, picked, granted]);

  // The building the player last tapped keeps its name up until they get there.
  const [headingTo, setHeadingTo] = useState(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const walkToBuilding = useCallback((id) => {
    setHeadingTo(id);
    engineRef.current?.walkToBuilding(id);
  }, []);
  // Straight in, no walk (owner, 2026-11-16): a second tap on the sign of the building the player is walking to, or
  // "Go in" in the directory. The screen dips to paper for a moment to cover the cut; with calm motion it just cuts.
  const [hop, setHop] = useState(false);
  const calm = Boolean(accessibility?.reducedMotion);
  // The building being gone straight into, until the engine says the citizen has arrived (see `arrive`).
  const goingIn = useRef(null);
  // Set once going straight in has sent the player to another screen, so a late arrival cannot open the dialog over it.
  const leaving = useRef(false);
  const goIn = useCallback(
    (id) => {
      setHeadingTo(null);
      goingIn.current = id;
      if (calm) {
        if (!engineRef.current?.arriveAt(id)) goingIn.current = null;
        return;
      }
      setHop(true);
      window.setTimeout(() => {
        // The walk may have arrived meanwhile and taken this going-in with it: then there is nothing left to do.
        if (goingIn.current !== id) {
          setHop(false);
          return;
        }
        if (!engineRef.current?.arriveAt(id)) goingIn.current = null;
        window.setTimeout(() => setHop(false), 80);
      }, 180);
    },
    [calm]
  );

  // What is waiting where, for the signs and the dialogs.
  const drawer = useDrawer();
  // The player's day (src/lib/player-day.js), as the menu reads it, so the two never disagree.
  const worldProgress = useWorldProgress();
  const papers = usePapers();
  const player = useMemo(() => playerDay({ profile, world: worldProgress, extras: EXTRAS, calendar, papers }), [profile, worldProgress, calendar, papers]);
  // A new citizen's Grant here during the first round, with Act II next: "On to Fondant Hills", and on to it.
  const roundOnward = papersFresh && player.firstRound.active && player.firstRound.nextAct === 2;
  const { playedToday, waiting, weekly: thisWeek } = player;
  const rivalsToday = (profile.challenges || []).filter((challenge) => challenge.seed === calendar.dailySeed).length;
  const builtHoles = { mine: drawer.filter((row) => row.mine).length, sent: drawer.filter((row) => !row.mine).length };
  // The player's newest hole in one: on the Gazette's front page for a week, with a badge on its sign until
  // it has been read about there.
  const todayKey = dayKey();
  // This week's holes as the Clubhouse's scorecard: which are done, and the best on each.
  const weekCard = useMemo(() => weeklyCard(weeklyHoleSeeds(calendar), profile.weekly_completed_seeds, profile.results), [calendar, profile.weekly_completed_seeds, profile.results]);
  const frontPage = aceFrontPage(save, todayKey);
  // The Border Crossing's news this week: a province arrived, or one admitted (src/lib/border-news.js).
  // The trophy cabinet: every open province's championship and how it was won.
  const cabinet = player.map.all;
  // A championship won this week (this device): its front page, unless an ace's is due.
  const championPage = useMemo(() => championNews(), []);
  const borderPage = useMemo(() => borderNews(EXTRAS, new Date(), worldProgress?.welcomed || []), [worldProgress]);
  // The Pro Shop's first week (src/lib/shop-news.js).
  const shopPage = useMemo(() => shopNews(), []);
  const unreadAce = Boolean(aceNews(save, todayKey));
  // A newcomer in today's Town Pages that this device has not opened the Gazette to read about. Kept on the
  // device only, like what the townsfolk have said: a convenience, not progress.
  const [gazetteRead, setGazetteRead] = useState(null);
  useEffect(() => {
    try {
      setGazetteRead(window.localStorage.getItem(GAZETTE_READ_KEY));
    } catch {
      // Storage blocked: the badge shows until the Gazette is opened this visit.
    }
  }, []);
  const unreadNewcomer = useMemo(() => newcomerUnread(todayKey, gazetteRead), [todayKey, gazetteRead]);
  const waitingDoors = useMemo(
    () => townDoors({ waiting, weeklyDone: thisWeek.finished, weeklyTotal: thisWeek.total, playedToday, aceNews: unreadAce, newcomer: unreadNewcomer }),
    [waiting, thisWeek.finished, thisWeek.total, playedToday, unreadAce, unreadNewcomer]
  );
  // What is outstanding in the main game, handed to the shared activity system (src/lib/activities.js): the
  // same doors that carry a badge, plus the unfinished papers at the Records Office. Anything that is done
  // drops out of the list, and its cue goes.
  useEffect(() => {
    const list = waitingDoors.map((door) => ({ id: `door-${door.id}`, place: door.id }));
    if (unfinished) list.push({ id: "papers", place: "records" });
    setActivities("main", list);
  }, [waitingDoors, unfinished]);
  useEffect(() => () => setActivities("main", []), []);
  const outstanding = useOutstandingPlaces();
  const arrowAt = useMemo(() => cuedPlace(outstanding), [outstanding]);
  // What each business's sign says is waiting there: id -> { text, tone, aria }. Shared by the signs and the directory.
  const doorBadges = useMemo(() => {
    const out = new Map();
    for (const door of waitingDoors) {
      if (door.id === "post") out.set("post", { text: String(door.count), tone: "pop", aria: tf(door.count === 1 ? "menuWaitingOne" : "menuWaiting", lang, { n: door.count }) });
      else if (door.id === "clubhouse") out.set("clubhouse", { text: `${door.done}/${door.total}`, tone: "soft", aria: tf("modeWeeklyAria", lang, { n: door.done }) });
      else if (door.id === "booth") out.set("booth", { text: "1", tone: "pop", aria: t("townTodayOpen", lang) });
      else if (door.id === "gazette") out.set("gazette", door.newcomer ? { text: t("gazetteNewcomer", lang), tone: "pop", aria: t("gazetteNewcomerAria", lang) } : { text: t("gazetteExtra", lang), tone: "pop", aria: t("gazetteExtraAria", lang) });
    }
    if (unfinished) out.set("records", { text: t("townPapersBadge", lang), tone: "pop", aria: t("townPapersAria", lang) });
    return out;
  }, [waitingDoors, unfinished, lang]);
  const signs = useMemo(() => {
    // Granted: only the chosen one, front and centre, with no tags.
    if (applicants && granted) return [];
    if (applicants) {
      return applicants.map((entry, i) => ({
        id: `applicant:${i}`,
        text: entry.title,
        ariaLabel: tf("citizenTag", lang, { n: i + 1, name: entry.title }),
        pressed: picked === i,
        compact: true,
        onClick: () => setPicked(i),
      }));
    }
    // A business with something waiting says so on its sign (`townDoors` in src/lib/front-door.js, the same
    // counts as the menu's Puttington card), and the directory says the same (`doorBadges`). Nothing is drawn over the
    // square for it.
    // The player's own cottage on the plot, once Ministry Permits has given it to them (the slot "town.home"): a sign
    // like a business's, which can carry the pink dot and the arrow (an activity at the place "plot").
    const cottage = ownHome
      ? [
          {
            id: "building:plot",
            text: t("homeDoorTitle", lang),
            icon: House,
            cue: arrowAt === "plot",
            quiet: arrowAt !== "plot" && headingTo !== "plot",
            goIn: headingTo === "plot",
            ariaLabel: headingTo === "plot" ? tf("townGoInAria", lang, { name: t("homeDoorTitle", lang) }) : undefined,
            onDismissCue: () => dismissPlace("plot"),
            onClick: () => (headingTo === "plot" ? goIn("plot") : walkToBuilding("plot")),
          },
        ]
      : [];
    return [...cottage, ...TOWN.buildings.map((building) => {
      const name = t(building.label, lang);
      const badge = doorBadges.get(building.id) || null;
      return {
        id: `building:${building.id}`,
        text: name,
        icon: TOWN_PLACES[building.id]?.icon,
        badge,
        cue: arrowAt === building.id,
        quiet: arrowAt !== building.id && headingTo !== building.id && Boolean(visited?.includes(building.id)),
        onDismissCue: () => dismissPlace(building.id),
        goIn: headingTo === building.id,
        ariaLabel: headingTo === building.id ? tf("townGoInAria", lang, { name }) : badge ? `${name}: ${badge.aria}` : undefined,
        onClick: () => (headingTo === building.id ? goIn(building.id) : walkToBuilding(building.id)),
      };
    })];
  }, [applicants, picked, granted, lang, walkToBuilding, goIn, doorBadges, arrowAt, headingTo, visited, ownHome]);

  const wearing = cosmeticById(profile?.equipped_ball_skin || "skin-classic");
  const played = profile.results[calendar.dailySeed];
  const close = () => setOpen(null);

  // Asked for a letter: the Post Office opens on the letter once the square is up (or could not start), and the
  // address forgets the request so a reload or Back does not open it again.
  const [writeLetter, setWriteLetter] = useState(false);
  useEffect(() => {
    if (!letter || status === "loading") return;
    setWriteLetter(true);
    setOpen("post");
    navigate({ to: "/town", search: (old) => ({ ...old, letter: undefined }), replace: true });
  }, [letter, status, navigate]);

  // Asked for a building by the menu: it opens once the square is up, and the address forgets the asking (but keeps
  // `at`, so Back from wherever it leads returns to its door).
  useEffect(() => {
    if (!openOnArrival || !at || status === "loading") return;
    const express = walksStraightIn(at) ? expressFor(at) : null;
    if (express) {
      navigate({ to: "/town", search: (old) => ({ ...old, open: undefined }), replace: true }).then(() => navigate({ to: express }));
      return;
    }
    setOpen(at);
    navigate({ to: "/town", search: (old) => ({ ...old, open: undefined }), replace: true });
  }, [openOnArrival, at, status, navigate]);


  // Opening the Gazette is reading about the ace, and about today's newcomers: the badge on its sign goes.
  // Who is out in town is read as it opens, so a newcomer out walking can be found from the Town Pages.
  const [outInTown, setOutInTown] = useState(() => new Set());
  useEffect(() => {
    if (open !== "gazette") return;
    if (unreadAce) updateSave(withGazetteRead);
    const state = engineRef.current?.getState?.();
    setOutInTown(new Set((state?.people || []).map((entry) => entry.key).filter((key) => key.startsWith("resident:"))));
    setGazetteRead(todayKey);
    try {
      window.localStorage.setItem(GAZETTE_READ_KEY, todayKey);
    } catch {
      // The badge may show again next visit; no harm done.
    }
  }, [open, unreadAce, todayKey]);

  // After a player's first hole in one, or first championship, their citizen stands in gold by the fountain,
  // with a star for each province they have aced in, and the crown once a championship is won, in the finish
  // of the best one.
  const bestFinish = useMemo(() => {
    const finishes = Object.values(championFinishes(worldProgress));
    return ["holo", "gold", "silver"].find((finish) => finishes.includes(finish)) || null;
  }, [worldProgress]);
  const statue = useMemo(
    () => (citizen && ((profile?.aces || 0) > 0 || bestFinish) ? { citizen, stars: (save.ace_provinces || []).length, crown: bestFinish } : null),
    [citizen, profile?.aces, save.ace_provinces, bestFinish]
  );

  // On the first visit after an ace, the walker nearest the player remarks on it, once per ace (remembered on
  // this device). It is said the way any line is: in a bubble over their head.
  // The ace on the front page (the newest, not the Hall's first plaque), and which time it was aced: a hole aced again
  // is remarked on again.
  const latestAce = frontPage?.key || "";
  const latestAceId = aceNewsId(frontPage);
  useEffect(() => {
    if (status !== "ready" || choosing || !latestAce || !frontPage) return undefined;
    let heard = "";
    try {
      heard = window.localStorage.getItem(ACE_HEARD_KEY) || "";
    } catch {
      return undefined;
    }
    if (heard === latestAceId) return undefined;
    const timer = setTimeout(() => {
      const state = engineRef.current?.getState?.();
      const me = state?.citizen;
      const walkers = (state?.people || []).filter((entry) => entry.key.startsWith("walker:"));
      if (!me || !walkers.length) return;
      const nearest = walkers.reduce((best, entry) => (Math.hypot(entry.x - me.x, entry.z - me.z) < Math.hypot(best.x - me.x, best.z - me.z) ? entry : best));
      offers.current = [{ id: `ace|${latestAce}`, to: nearest.key, key: walkerAceLine(latestAce), source: "ace" }];
      engineRef.current?.talkTo(nearest.key);
      try {
        window.localStorage.setItem(ACE_HEARD_KEY, latestAceId);
      } catch {
        // The walker may say it again next visit; no harm done.
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [status, choosing, latestAce, latestAceId, frontPage]);

  // The thumb zone's one hint, if any (see the dock below).
  const headingName = headingTo && TOWN.buildings.find((building) => building.id === headingTo)?.label;
  // The view of the square (Settings, or the view key). At street level and eye level the keys keep out of the way:
  // a smaller title, and the Docket and the gold key share one row (docs/town-views.md).
  const townView = settings?.townView || "overhead";
  // A pinch that carries the camera into another view is remembered as the player's view (Settings shows it), and the
  // first time a visit comes down to street level, a hint says how to look round and how to go back up.
  const [zoomHint, setZoomHint] = useState(false);
  const zoomHinted = useRef(false);
  const zoomedRef = useRef(null);
  zoomedRef.current = (kind) => {
    updateSetting("townView", kind);
    if (kind !== "overhead" && !zoomHinted.current) {
      zoomHinted.current = true;
      setZoomHint(true);
    }
  };
  useEffect(() => {
    if (!zoomHint) return undefined;
    const timer = setTimeout(() => setZoomHint(false), 4000);
    return () => clearTimeout(timer);
  }, [zoomHint]);
  const street = townView !== "overhead";
  // On a touch screen at street level the thumbstick's ring is the first way to walk (TownViewport, WalkStick).
  const [touch] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  // With a mouse, the hints say click rather than tap.
  const click = useFinePointer();
  // Walking on a phone held upright (owner, 2026-11-30; the canvas "Puttlandia: Walking HUD on a Phone"; docs/town-views.md,
  // "Walking on a phone"): while the citizen walks, the thumb dock folds to a pill (the next stop, and the gold key),
  // the top bar and the directory fade back, and the view keys and photo stand in a cluster over the pill. Standing
  // still a second, the dock opens as a card. While a townsperson speaks with keys of their own, only they show.
  const { faded: hudFaded, wake: wakeHud } = useHudFade(walking, phone && !talkingPhone && !accessibility?.highContrast);
  // Calm camera keeps the citizen in the middle.
  useEffect(() => {
    if (status === "ready") engineRef.current?.setLead?.(phone && walking && !calm ? 0.08 : 0);
  }, [status, phone, walking, calm]);
  // The next stop: the building being walked to, else where the gold arrow points.
  // A place that is neither a building nor the plot (a layer's errand somewhere else) is no stop for this card.
  const stopLabel = (id) => (id === "plot" ? t("homeDoorTitle", lang) : TOWN.buildings.find((building) => building.id === id)?.label ? t(TOWN.buildings.find((building) => building.id === id).label, lang) : "");
  const nextStop = [headingTo, arrowAt].find((id) => id && stopLabel(id)) || null;
  const nextStopName = nextStop ? stopLabel(nextStop) : "";
  // "Walk there" folds the card as the walk starts: the keyboard follows to the pill's open key.
  const focusPill = useRef(false);
  useEffect(() => {
    if (!pill || !focusPill.current) return;
    focusPill.current = false;
    requestAnimationFrame(() => thumbRef.current?.querySelector("[data-testid='town-card-open']")?.focus({ preventScroll: true }));
  }, [pill]);
  const openCard = () => {
    tuckedByHand = false;
    setHandTucked(false);
    setOpenHeld(true);
    requestAnimationFrame(() => thumbRef.current?.querySelector("[data-testid='town-card-tuck']")?.focus({ preventScroll: true }));
  };
  const tuckCard = () => {
    tuckedByHand = true;
    setHandTucked(true);
    requestAnimationFrame(() => thumbRef.current?.querySelector("[data-testid='town-card-open']")?.focus({ preventScroll: true }));
  };
  const hint = headingName
    ? tf(click ? "townGoInHintClick" : "townGoInHint", lang, { name: t(headingName, lang) })
    : zoomHint
      ? t("townHintZoomed", lang)
      : !walked
        ? t(street && touch ? "townHintStick" : click ? "townHintLookClick" : "townHintLook", lang)
        : null;
  // With a controller in hand, the first hint names its buttons instead (src/design/pad.jsx).
  const pad = usePad();
  const padHint = pad.active && !headingName && !zoomHint && !walked;

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky">
      {/* A layer's "Things here" key goes first, so the keyboard and screen readers find it before the town's signs. */}
      {status === "ready" && !choosing && <Slot name="town.skip" errands={errands} lang={lang} />}
      <TownViewport
        citizen={withWear(withClips(citizen || citizenById("villager-40255c"), layerInTown), wear)}
        applicants={applicants}
        selected={picked}
        featured={granted ? granted.index : -1}
        // While choosing, a light paper scrim over the square behind the applicants, lighter once granted.
        scrim={choosing ? (granted ? "light" : "choosing") : null}
        signs={moment ? [] : signs}
        cinema={moment}
        bubble={choosing ? null : bubble}
        today={today}
        accessibility={accessibility}
        lang={lang}
        handlers={viewportHandlers}
        engineRef={engineRef}
        onStatus={setStatus}
        onCovered={setCovered}
        // While choosing, only the title is kept clear: on a phone on its side the applicants stand close under
        // it, and their name tags would otherwise sit on top of it.
        insets={choosing ? { top: insets.top, bottom: 0, keepOut: [] } : insets}
        statue={statue}
        ownHome={homeDoors.length > 0}
        start={startAt}
        cue={choosing ? null : arrowAt}
        className="absolute inset-0"
      />

      {/* The cinematic moments (docs/cinema.md): the statue's unveiling, the first time in after it goes up, and photo
          mode. Each steps the HUD back while it plays. */}
      <Unveil
        engineRef={engineRef}
        armed={status === "ready" && Boolean(statue)}
        start={!covered && !choosing && !open && !photo}
        name={renderName(save.name)}
        reducedMotion={accessibility.reducedMotion}
        lang={lang}
        onActive={holdScreen}
      />
      {photo && status === "ready" && (
        <PhotoMode
          engineRef={engineRef}
          place={t("townName", lang)}
          name={renderName(save.name)}
          screen="town"
          lang={lang}
          onClose={() => {
            setPhoto(false);
            holdScreen(false);
          }}
        />
      )}

      {status === "ready" && !screenHeld && !talkingPhone && (
        <TopBar
          ref={headerRef}
          keys={48}
          className={cn(veil, phone && "hud-fade", hudFaded && "hud-faded")}
          // A touch on the faded bar brings it back for a few seconds.
          onPointerDownCapture={phone ? wakeHud : undefined}
        >
          <BackLink to="/" label={t("back", lang)} className="btn btn-icon pointer-events-auto">
            <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
          </BackLink>
          <div className="flex flex-col items-center gap-0.5 justify-self-center">
            <h1 className={cn("wordmark", street ? "text-key" : "text-[34px] flat:text-title")}>{t("townName", lang)}</h1>
            <Pill size="tag" className={cn("short:hidden", street && "hidden")}>
              {t("townTagline", lang)} · {t(weatherLabel(town.weather), lang)}
            </Pill>
          </div>
          <button type="button" aria-label={t("settings", lang)} onClick={() => setSettingsOpen(true)} className="btn btn-icon pointer-events-auto">
            <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
        </TopBar>
      )}

      {/* The square's keys, grouped by job (owner, 2026-11-29, layout B): where to go on the left, under Back (the
          directory, a map); how the square is seen on the right, under Settings (the view key, then photo mode). On a
          phone on its side each sits beside its corner's key instead. Under the loading curtain like the rest (veil). */}
      {status === "ready" && !choosing && !screenHeld && !talkingPhone && (
        <button
          ref={legendRef}
          type="button"
          aria-label={t("townLegend", lang)}
          title={t("townLegend", lang)}
          onClick={() => setLegendOpen(true)}
          onPointerDownCapture={phone ? wakeHud : undefined}
          className={cn("btn btn-icon absolute left-4 top-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] z-hud md:top-[calc(max(1rem,env(safe-area-inset-top))+4.5rem)] flat:left-[calc(1rem+60px)] flat:top-[max(1rem,env(safe-area-inset-top))]", veil, phone && "hud-fade", hudFaded && "hud-faded")}
        >
          <MapIcon aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      )}
      {status === "ready" && !choosing && !screenHeld && !phone && (
        <div ref={viewKeyRef} className={cn("absolute right-4 top-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] z-hud flex flex-col gap-3 md:top-[calc(max(1rem,env(safe-area-inset-top))+4.5rem)] flat:right-[calc(1rem+60px)] flat:top-[max(1rem,env(safe-area-inset-top))] flat:flex-row", veil)}>
          <ViewChooser view={townView} onChange={(next) => updateSetting("townView", next)} lang={lang} />
          {/* Photo mode (docs/cinema.md, moment 7): the HUD steps back and the shutter makes a postcard. */}
          <button
            type="button"
            onClick={() => {
              setPhoto(true);
              holdScreen(true);
            }}
            aria-label={t("cinemaPhotoOpen", lang)}
            title={t("cinemaPhotoOpen", lang)}
            className="btn btn-icon pointer-events-auto"
          >
            <Camera aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
        </div>
      )}

      {/* Thumb zone, walking about: a hint until the first step, and the one gold button. A phone held upright has its
          own (below). */}
      {status === "ready" && !choosing && !screenHeld && !phone && (
        <ThumbDock
          ref={thumbRef}
          // Overhead, upright: one column (the Docket, the hint, the gold key). At street level, and on a phone on its
          // side in any view, the hint goes first and the Docket and the gold key share the bottom row.
          className={cn(veil, street && "flex-row flex-wrap items-end", "flat:max-w-none flat:flex-row flat:flex-wrap flat:items-end flat:gap-x-4 flat:gap-y-2 flat:pb-[max(1rem,env(safe-area-inset-bottom))]")}
        >
          {view.away && (
            <div className="pointer-events-none flex w-full justify-end">
              <button
                type="button"
                onClick={() => engineRef.current?.recenterCamera()}
                aria-label={t("townRecenter", lang)}
                title={t("townRecenter", lang)}
                className="btn btn-icon pointer-events-auto h-14 w-14"
              >
                <LocateFixed aria-hidden="true" size={28} strokeWidth={2.4} />
              </button>
            </div>
          )}
          {/* At most two layers over the square above the gold key (mobile sweep #8): an optional layer's one quiet line
              (slot "town.docket") and either its keys for whoever is speaking (slot "town.bubbleKeys"; Ministry Permits'
              Chat) or one hint. The hints: how the square works, until the first step; the sign to tap again, while
              walking to a building. Nothing else stays once the player has the hang of it. */}
          {/* At street level the Docket shares its row with the gold key, so its line wraps: its name over its words. */}
          <div
            className={cn(
              "pointer-events-none flex flex-col items-center gap-3 empty:hidden",
              street ? "order-2 min-w-0 flex-1 [&>*]:flex-wrap [&>*]:gap-y-0.5 [&>*]:self-stretch [&>*]:rounded-control" : "w-full",
              "flat:order-2 flat:w-auto flat:min-w-0 flat:max-w-[24rem] flat:flex-1 flat:[&>*]:self-stretch"
            )}
          >
            <Slot name="town.docket" lang={lang} onGo={walkToBuilding} onFind={(key) => engineRef.current?.walkToPerson?.(key)} />
          </div>
          {(chatting || hint) && (
            <div className={cn("pointer-events-none flex w-full flex-col items-center gap-3", street ? "order-1" : "order-none", "flat:order-1")}>
              {chatting ? (
                <Slot name="town.bubbleKeys" person={bubble.person} speaker={bubble.name} errands={errands} lang={lang} />
              ) : (
                <Pill className="text-center">
                  {padHint ? (
                    <PadPrompts
                      items={[
                        ["ls", "padWalk"],
                        ["rs", "padLook"],
                        ["a", "padGoIn"],
                        ["view", "padButtons"],
                      ]}
                      lang={lang}
                      family={pad.family}
                    />
                  ) : (
                    hint
                  )}
                </Pill>
              )}
            </div>
          )}
          {/* Today's golden ball is never pointed out: a player finds it by walking the loop (owner, 2026-11-16). The
              Gazette's Notices say only that one was lost, and roughly where. */}
          <Link
            to="/world"
            className={cn(
              "btn btn-primary pointer-events-auto mb-1.5 gap-2.5 whitespace-nowrap",
              street ? "order-3 ml-auto shrink-0 px-4 text-xl" : "w-full px-3 text-xl roomy:text-2xl",
              "flat:order-3 flat:ml-auto flat:w-auto flat:shrink-0 flat:px-5 flat:text-xl"
            )}
          >
            <Play aria-hidden="true" size={24} className="shrink-0 fill-current" />
            {street ? (
              <>
                <span className="flat:hidden">{t("townToMapShort", lang)}</span>
                <span className="hidden flat:inline">{t("townToMap", lang)}</span>
              </>
            ) : (
              t("townToMap", lang)
            )}
          </Link>
        </ThumbDock>
      )}

      {/* On a phone held upright (owner, 2026-11-30): the view key, photo mode and the way back to the citizen in the
          thumb's reach over the pill or the card, as the map's camera keys are and the districts' always were. */}
      {status === "ready" && !choosing && !screenHeld && phone && !talkingPhone && (
        <div ref={viewKeyRef} data-testid="town-thumb-keys" style={{ bottom: `${insets.bottom + 12}px` }} className={cn("pointer-events-none absolute right-4 z-hud flex flex-col items-center gap-3", veil)}>
          <ViewChooser view={townView} onChange={(next) => updateSetting("townView", next)} side="top" lang={lang} />
          <button
            type="button"
            onClick={() => {
              setPhoto(true);
              holdScreen(true);
            }}
            aria-label={t("cinemaPhotoOpen", lang)}
            title={t("cinemaPhotoOpen", lang)}
            className="btn btn-icon pointer-events-auto"
          >
            <Camera aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
          {view.away && (
            <button type="button" onClick={() => engineRef.current?.recenterCamera()} aria-label={t("townRecenter", lang)} title={t("townRecenter", lang)} className="btn btn-icon pointer-events-auto">
              <LocateFixed aria-hidden="true" size={24} strokeWidth={2.4} />
            </button>
          )}
        </div>
      )}

      {/* While a townsperson speaks with keys of their own (Ministry Permits' Chat), only those keys show. */}
      {status === "ready" && !choosing && !screenHeld && talkingPhone && (
        <ThumbDock ref={thumbRef} className={veil}>
          <div className="pointer-events-none flex w-full flex-col items-center gap-3">
            <Slot name="town.bubbleKeys" person={bubble.person} speaker={bubble.name} errands={errands} lang={lang} />
          </div>
        </ThumbDock>
      )}

      {/* Walking: the dock folded to a pill, the next stop on the left and the town's one gold key on the right. */}
      {status === "ready" && !choosing && !screenHeld && pill && (
        <DockPanel ref={thumbRef} data-testid="town-pill" className={cn(PILL_DOCK, veil)}>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openCard}
              aria-expanded="false"
              aria-label={nextStop ? tf("townCardOpen", lang, { name: nextStopName }) : t("townCardOpenAbout", lang)}
              data-testid="town-card-open"
              className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full pl-2 pr-1 text-left"
            >
              <ChevronUp aria-hidden="true" size={22} strokeWidth={2.6} className="shrink-0 text-dim" />
              <span className="flex min-w-0 flex-col">
                <span className="eyebrow truncate">{t(nextStop ? "townNextStop" : "townName", lang)}</span>
                <span className="truncate font-display text-name font-bold leading-tight">{nextStop ? nextStopName : t("townWander", lang)}</span>
              </span>
            </button>
            <Link to="/world" className="btn btn-primary h-12 shrink-0 gap-2 rounded-full px-4 text-name shadow-lip-gold-sm">
              <Play aria-hidden="true" size={18} className="shrink-0 fill-current" />
              {t("townToMapShort", lang)}
            </Link>
          </div>
        </DockPanel>
      )}

      {/* Standing still: the dock as a card. The next stop and a way to walk there, the Docket's line, a hint while one
          is due, and the gold key. Folded by hand, it stays a pill until opened again. */}
      {status === "ready" && !choosing && !screenHeld && phone && !talkingPhone && !pill && (
        <DockPanel ref={thumbRef} data-testid="town-card" className={cn("gap-3 pt-4 short:gap-2 short:pt-3", veil)}>
          <TuckHandle onTuck={tuckCard} />
          {/* Condensed (owner, 2026-11-30; the canvas's board 8): the next stop is itself the way to walk there, then the
              Docket's line and the gold key. The first-visit hint floats over the scene instead (below). */}
          <div className="flex items-center gap-2">
            {nextStop && headingTo !== nextStop ? (
              <button
                type="button"
                onClick={() => {
                  if (thumbRef.current?.contains(document.activeElement)) focusPill.current = true;
                  walkToBuilding(nextStop);
                }}
                data-testid="town-card-walk"
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control text-left"
              >
                <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-lip">
                  <Footprints size={22} strokeWidth={2.4} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="eyebrow">{t("townNextStop", lang)}</span>
                  <span className="truncate font-display text-key font-bold leading-tight short:text-head">{nextStopName}</span>
                  <span className="text-note font-bold text-dim">{t(click ? "townClickToWalk" : "townTapToWalk", lang)}</span>
                </span>
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="eyebrow">{t(nextStop ? "townNextStop" : "townName", lang)}</p>
                <h2 className="truncate font-display text-key font-bold leading-tight short:text-head">{nextStop ? nextStopName : t("townWander", lang)}</h2>
              </div>
            )}
            <button type="button" onClick={tuckCard} aria-expanded="true" aria-label={t("worldCardTuck", lang)} data-testid="town-card-tuck" className="btn h-11 w-11 shrink-0 rounded-full bg-tint-sand">
              <ChevronDown aria-hidden="true" size={22} strokeWidth={2.6} />
            </button>
          </div>
          <div className="flex w-full flex-col items-stretch gap-3 empty:hidden [&>*]:rounded-control">
            <Slot name="town.docket" lang={lang} onGo={walkToBuilding} onFind={(key) => engineRef.current?.walkToPerson?.(key)} />
          </div>
          <Link to="/world" className="btn btn-primary mb-1.5 h-14 w-full gap-2.5 whitespace-nowrap px-3 text-xl">
            <Play aria-hidden="true" size={22} className="shrink-0 fill-current" />
            {t("townToMap", lang)}
          </Link>
        </DockPanel>
      )}

      {/* The card's hint, over the scene just above it rather than in it (owner, 2026-11-30): how the square works, until
          the first step. Clear of the thumb keys on the right. */}
      {status === "ready" && !choosing && !screenHeld && phone && !talkingPhone && !pill && hint && (
        <div
          ref={setHintEl}
          data-testid="town-hint"
          // Over the card once it has been measured (never a frame over the gold key), and above the stick's resting ring
          // at street level, whose lower-left circle the hint is about (src/design/walk-stick.jsx).
          style={{ bottom: street && touch ? `max(${insets.bottom + 12}px, calc(26% + 60px))` : `${insets.bottom + 12}px`, visibility: insets.bottom > 0 ? undefined : "hidden" }}
          className={cn("pointer-events-none absolute left-4 right-[4.5rem] z-hud flex justify-center", veil)}
        >
          <Pill className="text-center">
            {padHint ? (
              <PadPrompts
                items={[
                  ["ls", "padWalk"],
                  ["rs", "padLook"],
                  ["a", "padGoIn"],
                  ["view", "padButtons"],
                ]}
                lang={lang}
                family={pad.family}
              />
            ) : (
              hint
            )}
          </Pill>
        </div>
      )}

      {/* Choosing a citizen: the one picker (src/components/game/CitizenPicker.jsx), as at the entry hole's cup. Not a
          dialog: the applicants are in the scene behind it, and are tapped there. Granted, the chosen one stands front and
          centre until "Off you go". */}
      {status === "ready" && choosing && (
        <CitizenPicker
          ref={pickerRef}
          choice={choice}
          place="square"
          // During the first round, a new citizen's papers here (the menu sends a player who closed the cup's lineup)
          // carry on to Act II by its interlude, as the cup's do (review of 2026-11-28, finding 2).
          onOnward={
            roundOnward
              ? () => {
                  // The intro film starts in this tap, so it may have sound (docs/intro.md).
                  primeIntro({ calm: accessibility.reducedMotion });
                  navigate(actRoute(2));
                }
              : () => setRechoosing(false)
          }
          onwardLabel={roundOnward ? "arrivalOnward" : null}
          onKeep={citizen && !granted ? () => setRechoosing(false) : null}
          keepName={citizen?.title || ""}
          lang={lang}
          className={veil}
        />
      )}

      <StartersBooth open={open === "booth"} onClose={close} played={played} hole={hole} event={calendar.specialEvent} issue={issueOn(todayKey)} lang={lang} />
      <Clubhouse open={open === "clubhouse"} onClose={close} week={thisWeek} card={weekCard} lang={lang} />
      <PostOffice open={open === "post"} write={writeLetter} onWritten={() => setWriteLetter(false)} onClose={close} onGo={walkToBuilding} waiting={waiting} lang={lang} save={save} settings={settings} signedIn={signedIn} onSignIn={() => navigateToLogin()} />
      <Gazette
        open={open === "gazette"}
        onClose={close}
        frontPage={frontPage}
        championPage={championPage}
        borderPage={borderPage}
        shopPage={shopPage}
        name={renderName(save.name)}
        played={played}
        rivals={rivalsToday}
        today={todayKey}
        out={outInTown}
        lens={lens}
        onFind={(key) => {
          close();
          engineRef.current?.walkToPerson?.(key);
        }}
        ballFound={goldFound && lostBalls.day === todayKey}
        ads={{ enabled: adsConfig.enabled, adapter: gazetteAdapter }}
        lang={lang}
      />
      <RecordsOffice
        open={open === "records"}
        onClose={close}
        onGo={walkToBuilding}
        profile={profile}
        aces={save.aces || []}
        cabinet={cabinet}
        admin={user?.role === "admin"}
        unfinished={unfinished}
        previews={recordsPreviews}
        name={renderName(save.name)}
        onSignIn={writesAccount() && !signedIn && !isLoadingAuth ? () => navigateToLogin() : null}
        onRechoose={(shown) => {
          close();
          openLineup(Number.isInteger(shown) ? shown : null);
        }}
        lang={lang}
      />
      <ProShop open={open === "proshop"} onClose={close} wearing={wearing} lang={lang} />
      <Workshop open={open === "workshop"} onClose={close} mine={builtHoles.mine} sent={builtHoles.sent} lang={lang} />
      <Garage open={open === "garage"} onClose={close} car={car} lang={lang} />
      {open === "plot" && <Slot name="town.home" open onClose={close} lang={lang} />}
      {/* An optional layer's errands in town (Ministry Permits): its own pieces over the square. */}
      {status === "ready" && !choosing && <Slot name="town.overlay" errands={errands} lang={lang} />}

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} onGo={walkToBuilding} />
      <TownLegend open={legendOpen} onOpenChange={setLegendOpen} onGoIn={goIn} badges={doorBadges} cottage={ownHome} lang={lang} />
      {/* The dip to paper that covers going straight in. */}
      <div aria-hidden="true" className={cn("pointer-events-none fixed inset-0 z-scrim bg-paper transition-opacity duration-150", hop ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

// The citizen with the extra clips a layer needs ("Sitting"), only when a layer is there to use them. The same
// citizen keeps the same object, so the engine is not handed a new one every render.
const CLIPPED = new WeakMap();
function withClips(spec, wanted) {
  if (!wanted || !spec) return spec;
  if (!CLIPPED.has(spec)) CLIPPED.set(spec, { ...spec, clips: ["Sitting"] });
  return CLIPPED.get(spec);
}
