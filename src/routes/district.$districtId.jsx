import { useEffect, useMemo, useRef, useState } from "react";
import { hushIfTalking, lineKindOf } from "@/lib/voices";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Camera, ChevronLeft, LocateFixed, SlidersHorizontal } from "lucide-react";
import DistrictViewport from "@/components/game/DistrictViewport";
import DistrictBusiness from "@/components/game/district/DistrictBusiness";
import { districtPlace } from "@/components/game/district-places";
import SettingsSheet from "@/components/game/SettingsSheet";
import { citizenById } from "@/game/citizens";
import { districtFor } from "@/game/district-layout";
import { useWorldViewVersion, viewDistrict } from "@/lib/world-view";
import { useBubbleSay } from "@/lib/bubble-say";
import { districtPeople } from "@/people/registry";
import { loadChatter, speak, storeChatter } from "@/dialogue/engine";
import { contextOn } from "@/dialogue/context";
import { layerOffers } from "@/dialogue/offers";
import { reportFact } from "@/lib/facts";
import { Slot, useSlot } from "@/lib/slots";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { allProvinces, provinceHereFor, provinceShortName, worldState } from "@/lib/world";
import { useWorldExtras } from "@/lib/world-register";
import { usePapers } from "@/lib/use-papers";
import { businessWords, chalkOn, doorSign, plaqueOf } from "@/lib/district-touches";
import PrintCard from "@/components/game/district/PrintCard";
import { getWorldProgress, useWorldProgress } from "@/lib/world-store";
import { useAuth } from "@/lib/AuthContext";
import { usePuttlandiaSession } from "@/lib/player-session";
import { dayKey } from "@/lib/save";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useCurtainVeil, useFinePointer } from "@/design/hooks";
import { ThumbDock, TopBar } from "@/design/hud";
import { useHudFade, useSettled, useUprightPhone } from "@/design/hud-fade";
import RoadSignPeek from "@/components/game/world/RoadSignPeek";
import { Pill } from "@/design/primitives";
import { useSceneErrands } from "@/lib/scene-errands";
import { weatherLabel, weatherOn } from "@/weather/weather";
import { useSettingsReturn } from "@/lib/settings-return";
import { useCitizenWear, withWear } from "@/lib/citizen-wear";
import { renderName } from "@/lib/names";
import Establish from "@/components/game/cinema/Establish";
import PhotoMode from "@/components/game/cinema/PhotoMode";

// A province on foot (src/game/district.js): walk round it, tap a local to hear them, walk up to a business.
// `?gate=` is the side the player came in by: the map's hole card sends them in by the side the car parked on
// (src/routes/world.jsx, entryGate), and the back button returns to the car where it was left, just outside, with
// the province's holes a tap away (`?from=`, docs/fast-travel.md).
const GATES = ["north", "east", "south", "west"];

export const Route = createFileRoute("/district/$districtId")({
  validateSearch: (search) => (GATES.includes(search.gate) ? { gate: search.gate } : {}),
  loader: ({ params }) => {
    if (!districtFor(params.districtId)) throw notFound();
    return null;
  },
  head: () => ({ meta: [{ title: "On foot: Puttlandia" }] }),
  component: DistrictScreen,
});

function DistrictScreen() {
  const click = useFinePointer();
  const { districtId } = Route.useParams();
  const { gate } = Route.useSearch();
  // As this player sees it (src/lib/world-view.js): an optional layer may leave something out.
  const viewVersion = useWorldViewVersion();
  const district = useMemo(() => viewDistrict(districtFor(districtId)), [districtId, viewVersion]);
  const { profile, save, device, lang, accessibility, settings } = usePuttlandiaSession();
  // A built-in province whose month has not come (the province calendar), or a fair out of its season, is not here,
  // whatever the link says: back to the map (unless the province is already this player's, kept from the beta).
  const worldProgress = useWorldProgress();
  // The owner walks any district from the desk (its "Walk" key under the districts to review), arrived or not.
  const { user, isLoadingAuth } = useAuth();
  const isOwner = user?.role === "admin";
  const notHereYet = !isOwner && !provinceHereFor(districtId, worldProgress);
  const navigate = useNavigate();
  useEffect(() => {
    // Asked again of the store itself: the first render's copy may be from before this device's world was read.
    if (notHereYet && !isLoadingAuth && !provinceHereFor(districtId, getWorldProgress())) navigate({ to: "/world", replace: true });
  }, [notHereYet, isLoadingAuth, districtId, navigate]);
  const engineRef = useRef(null);
  // The short name: the full one ("Autonomous Atoll of Pink Beaks") takes three lines on a phone.
  const placeName = useMemo(() => provinceShortName(district.id) || allProvinces().find((p) => p.id === district.id)?.name || "", [district.id]);
  const [status, setStatus] = useState("loading");
  const { covered, setCovered, veil } = useCurtainVeil();
  const [open, setOpen] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Back from a page opened in Settings opens Settings again (src/lib/settings-return.js).
  useSettingsReturn(setSettingsOpen);
  const [walked, setWalked] = useState(false);
  // Whether the citizen is taking steps this moment (the engine's "moving"); settled into `walking` below.
  const [stepping, setStepping] = useState(false);
  const [view, setView] = useState({ away: false });
  const [bubble, setBubble] = useState(null);
  // A sign on a door or the landmark's plaque, read where the citizen stands: { kind, key } or null.
  const [print, setPrint] = useState(null);
  // The best-view marker framed the landmark for photo mode: the frame is let go when photo mode closes.
  const viewFramed = useRef(false);
  // An optional layer may have the speaker say something more (src/lib/bubble-say.js).
  useBubbleSay(setBubble);
  // Today's weather (src/weather/weather.js): the one system over the whole nation, the same as Puttington's.
  const weather = useMemo(() => weatherOn(dayKey()), []);

  // Everyone speaks through the one dialogue engine, under their stable key, remembered on this device.
  const people = useMemo(() => new Map(districtPeople(district, { day: dayKey() }).map((person) => [person.key, person])), [district]);
  const chatter = useRef(null);
  const talkContext = useRef({});
  talkContext.current = { save, profile, seed: device === "server" ? "citizen" : device, lang };

  const handlers = useMemo(
    () => ({
      arrive: (id) => {
        setOpen(id);
        engineRef.current?.setPaused(true);
        reportFact("town.visited", { building: id, district: district.id });
      },
      walked: () => setWalked(true),
      // The district's own touches (src/lib/district-touches.js): a door's sign, the landmark's plaque or its best view.
      door: (id) => {
        const key = doorSign(district.id, id);
        if (key) setPrint({ kind: "sign", key });
      },
      landmark: (why) => {
        if (why === "view") {
          // Only onto a free screen: a layer's framing or a moment has it otherwise.
          if (heldRef.current) return;
          viewFramed.current = Boolean(engineRef.current?.frameSpot?.("landmark", "photo", { whole: true }));
          setPrint(null);
          setPhoto(true);
          setMoment(true);
          return;
        }
        const key = plaqueOf(district);
        if (key) setPrint({ kind: "plaque", key });
      },
      moving: (on) => {
        if (on) setPrint(null);
        setStepping(on);
      },
      camera: (state) => setView({ away: Boolean(state?.away) }),
      talk: (key) => {
        // Tapping someone still saying their line hushes them; the words go on (src/lib/voices.js). A new line only
        // once they have finished.
        if (key && hushIfTalking(key)) return;
        const person = key && people.get(key);
        if (!person) {
          setBubble(null);
          return;
        }
        if (!chatter.current) chatter.current = loadChatter();
        const now = new Date();
        const today = dayKey(now.getTime());
        const { save: current, profile: mine, seed, lang: language } = talkContext.current;
        const said = speak({
          person,
          tags: contextOn(today, { calendar: getDeterministicCalendar(), save: current, profile: mine, now }).tags,
          memory: chatter.current,
          seed,
          today,
          // Anything an optional layer has for them to say (src/dialogue/offers.js).
          offers: layerOffers(),
          translate: (k) => t(k, language),
        });
        if (!said) return;
        // What happened, for anything listening (src/lib/facts.js): who was talked to, and which offer they said.
        reportFact("town.talked", { person: person.key, offer: said.offer }, now.getTime());
        if (said.offer === null) {
          chatter.current = said.memory;
          storeChatter(said.memory);
        }
        setBubble({ name: said.name, line: said.text, person: person.key, kind: lineKindOf(person, said.key) });
      },
    }),
    [people, district]
  );
  // What an optional layer is given to run an errand here (Ministry Permits; src/lib/scene-errands.js, slot
  // "district.overlay"), and the engine's events it listens for.
  // While a layer frames a picture (postcards' viewfinder), the district's own controls step aside.
  const [layerFraming, setLayerFraming] = useState(false);
  const [photo, setPhoto] = useState(false);
  // A cinematic moment holds the screen (docs/cinema.md): the HUD, the signs and the stick step back.
  const [moment, setMoment] = useState(false);
  const holdScreen = setMoment;
  // The screen's keys step back for a layer's framing or a moment; each is its own state, so neither undoes the other.
  const screenHeld = layerFraming || moment;
  const heldRef = useRef(false);
  heldRef.current = screenHeld || photo;
  const { errands, handlers: errandHandlers } = useSceneErrands({ engineRef, place: district.id, ready: status === "ready", onClear: setLayerFraming, onMoment: setMoment });
  const viewportHandlers = useMemo(() => ({ ...handlers, ...errandHandlers }), [handlers, errandHandlers]);
  // A layer that may sit the citizen down asks for Polyfork's "Sitting" clip for them.
  const layerHere = useSlot("district.overlay").length > 0;
  // What a layer has given the citizen to wear (Ministry Permits' satchel): nothing without one.
  const wear = useCitizenWear();
  const walker = useMemo(() => {
    const spec = citizenById(settings.citizen) || citizenById("villager-40255c");
    return withWear(layerHere && spec ? { ...spec, clips: ["Sitting"] } : spec, wear);
  }, [settings.citizen, layerHere, wear]);

  // Arriving in a province, for anything listening: reported once the district is up.
  useEffect(() => {
    if (status === "ready") reportFact("car.arrived", { place: district.id });
  }, [status, district.id]);

  // The province as the map has it (its holes, their stars, the championship), for the counter's scorecard; and the
  // counter's board, by today's tags (src/lib/district-touches.js). Worked out as the counter opens.
  const { extras } = useWorldExtras();
  const papers = usePapers();
  const province = useMemo(() => (open ? worldState(worldProgress, { extras, papers }).all.find((entry) => entry.id === district.id) || null : null), [open, worldProgress, extras, papers, district.id]);
  const chalk = useMemo(() => {
    if (!open) return null;
    const { save: current, profile: mine } = talkContext.current;
    return chalkOn(district.id, contextOn(dayKey(), { calendar: getDeterministicCalendar(), save: current, profile: mine, now: new Date() }).tags);
  }, [open, district.id]);

  const signs = useMemo(
    () =>
      district.buildings
        .filter((building) => building.label)
        .map((building) => ({
          id: `building:${building.id}`,
          text: t(businessWords(district.id, building).label, lang),
          icon: districtPlace(district, building.id)?.icon,
          onClick: () => engineRef.current?.walkToBuilding(building.id),
        }))
        // The best-view marker at the landmark: a walk there opens photo mode, framed (docs/district-touches.md, 7).
        .concat(district.landmark ? [{ id: "view", text: t("districtBestView", lang), icon: Camera, tone: "sky", onClick: () => engineRef.current?.walkToLandmark?.("view") }] : []),
    [district, lang]
  );

  const close = () => {
    setOpen(null);
    engineRef.current?.setPaused(false);
  };

  // Walking on a phone held upright (owner, 2026-11-30; the canvas "Puttlandia: Walking HUD on a Phone", board 4;
  // docs/town-views.md, "Walking on a phone"). The district's name is a sign at the bottom of the screen, as the map's
  // roadside signs are: up for a moment on arrival, then tucked to its name (src/components/game/world/RoadSignPeek.jsx),
  // so the top bar keeps only Back and Settings. While the citizen walks, the Docket's line and the hint step aside and
  // the top bar fades back; while someone speaks with keys of their own, only those keys show.
  const phone = useUprightPhone();
  const walking = useSettled(stepping, 1000);
  const bubbleKeys = useSlot("town.bubbleKeys");
  const talkingPhone = phone && Boolean(bubble?.person) && bubbleKeys.length > 0;
  const { faded: hudFaded, wake: wakeHud } = useHudFade(walking, phone && !talkingPhone && !accessibility?.highContrast);
  const nameSign = useMemo(
    () => ({
      key: district.id,
      name: placeName,
      eyebrow: `${t("districtEyebrow", lang)} · ${t(weatherLabel(weather), lang)}`,
      band: allProvinces().find((entry) => entry.id === district.id)?.theme?.accentColor || null,
    }),
    [district.id, placeName, weather, lang]
  );
  // Up for its moment once the district is on screen and free (after the establishing shot, the first time), then tucked.
  const [nameUp, setNameUp] = useState(false);
  const nameShown = useRef(false);
  useEffect(() => {
    if (!phone || status !== "ready" || covered || screenHeld || nameShown.current) return;
    nameShown.current = true;
    setNameUp(true);
  }, [phone, status, covered, screenHeld]);
  // Its own timer, so a moment that takes the screen in the same breath (the establishing shot) only delays the tuck
  // rather than leaving the name up for the visit (adversarial review, 2026-11-30).
  useEffect(() => {
    if (!nameUp || screenHeld) return undefined;
    const id = setTimeout(() => setNameUp(false), 2500);
    return () => clearTimeout(id);
  }, [nameUp, screenHeld]);
  // The Docket's line and the hint step aside while the citizen walks, while the name is up, and while someone speaks
  // with keys of their own.
  const dockQuiet = phone && (walking || nameUp || talkingPhone);
  // Room for the name at the bottom (the dock lifts its keys clear of it), except while someone speaks or in photo mode.
  const nameRoom = !talkingPhone && !photo;

  if (notHereYet) return null;
  return (
    <div className="fixed inset-0 overflow-hidden bg-sky">
      {/* A layer's "Things here" key goes first, so the keyboard and screen readers find it before the signs. */}
      {status === "ready" && <Slot name="district.skip" errands={errands} district={district} lang={lang} />}
      <DistrictViewport
        district={district}
        gate={gate}
        citizen={walker}
        signs={moment ? [] : layerFraming ? signs.filter((sign) => sign.id !== "view") : signs}
        cinema={moment}
        bubble={bubble}
        weather={weather}
        placeName={placeName}
        accessibility={accessibility}
        lang={lang}
        handlers={viewportHandlers}
        engineRef={engineRef}
        onStatus={setStatus}
        onCovered={setCovered}
        insets={{ top: 96, bottom: 96 }}
        className="absolute inset-0"
      />

      {/* The cinematic moments (docs/cinema.md): the district's establishing shot the first time it is walked, and photo
          mode. Each steps the HUD back while it plays. */}
      <Establish district={district} placeName={placeName} engineRef={engineRef} ready={status === "ready" && !covered} reducedMotion={accessibility.reducedMotion} lang={lang} onActive={holdScreen} />
      {photo && status === "ready" && (
        <PhotoMode
          engineRef={engineRef}
          place={placeName}
          name={renderName(save.name)}
          screen="district"
          lang={lang}
          onClose={() => {
            setPhoto(false);
            holdScreen(false);
            if (viewFramed.current) engineRef.current?.frameSpot?.("landmark", null);
            viewFramed.current = false;
          }}
        />
      )}

      {status === "ready" && !screenHeld && !talkingPhone && (
        <TopBar
          keys={48}
          className={cn(veil, phone && "hud-fade", hudFaded && "animate-none opacity-[0.45]")}
          // A touch on the faded bar brings it back for a few seconds.
          onPointerDownCapture={phone ? wakeHud : undefined}
        >
          <Link to="/world" search={{ from: district.id }} replace aria-label={t("resultBackToMap", lang)} className="btn btn-icon pointer-events-auto">
            <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
          </Link>
          {/* Always one line: a small label over the name, which is cut short with "..." rather than wrapping over the bar. */}
          {/* On a phone held upright the name is the sign at the bottom instead (owner, 2026-11-30). */}
          <div className={cn("flex min-w-0 flex-col items-center justify-self-stretch text-center", phone && "[&>*]:sr-only")}>
            <span className="eyebrow">
              {t("districtEyebrow", lang)} · {t(weatherLabel(weather), lang)}
            </span>
            <h1 title={placeName} className="wordmark block max-w-full truncate px-1.5 py-1 text-head leading-tight roomy:text-page">
              {placeName}
            </h1>
          </div>
          <button type="button" aria-label={t("settings", lang)} onClick={() => setSettingsOpen(true)} className="btn btn-icon pointer-events-auto">
            <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
        </TopBar>
      )}

      {status === "ready" && !screenHeld && (
        <ThumbDock
          className={cn(veil, phone && "hud-fade", phone && nameRoom && "pb-[calc(max(1.5rem,env(safe-area-inset-bottom))+4.5rem)]")}
          data-testid="district-dock"
        >
          {/* Back to the citizen once the view is turned away, and photo mode (docs/cinema.md, moment 7). On a phone, out
              of the way while someone speaks with keys of their own. */}
          <div className={cn("pointer-events-none flex w-full justify-end gap-3", talkingPhone && "hidden")}>
            {view.away && (
              <button type="button" onClick={() => engineRef.current?.recenterCamera()} aria-label={t("townRecenter", lang)} title={t("townRecenter", lang)} className="btn btn-icon pointer-events-auto h-14 w-14">
                <LocateFixed aria-hidden="true" size={28} strokeWidth={2.4} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPhoto(true);
                holdScreen(true);
              }}
              aria-label={t("cinemaPhotoOpen", lang)}
              title={t("cinemaPhotoOpen", lang)}
              className="btn btn-icon pointer-events-auto h-14 w-14"
            >
              <Camera aria-hidden="true" size={26} strokeWidth={2.4} />
            </button>
          </div>
          {/* An optional layer's one quiet line: what to do next (slot "town.docket"). */}
          {!dockQuiet && <Slot name="town.docket" lang={lang} />}
          {/* The same keys for whoever is speaking here (slot "town.bubbleKeys", with the district's errands). */}
          {bubble?.person && <Slot name="town.bubbleKeys" person={bubble.person} speaker={bubble.name} errands={errands} district={district} lang={lang} />}
          {!walked && !dockQuiet && <Pill className="text-center">{t(click ? "townHintClick" : "townHint", lang)}</Pill>}
        </ThumbDock>
      )}

      {/* The district's name, standing at the bottom of the screen on a phone held upright. */}
      {status === "ready" && phone && !screenHeld && <RoadSignPeek sign={nameSign} raised={nameUp} room={nameRoom} bottom={28} lang={lang} />}

      {/* An optional layer's errands here (Ministry Permits): its own pieces over the district. */}
      {status === "ready" && <Slot name="district.overlay" errands={errands} district={district} lang={lang} />}
      {print && status === "ready" && !screenHeld && !open && <PrintCard kind={print.kind} text={t(print.key, lang)} onClose={() => setPrint(null)} lang={lang} />}
      <DistrictBusiness district={district} buildingId={open} placeName={placeName} onClose={close} province={province} chalk={chalk} lang={lang} />
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}