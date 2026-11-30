import { useEffect, useMemo, useRef, useState } from "react";
import { papersOf } from "@/lib/papers";
import * as Dialog from "@radix-ui/react-dialog";
import { DeskBoard, DeskCard, DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";
import { Camera, ChevronLeft } from "lucide-react";
import { contextOn } from "@/dialogue/context";
import { dayKey, localHour } from "@/lib/clock";
import { reportFact, reportFacts } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { placesOpenTo } from "@/lib/places";
import { getSave, updateSave } from "@/lib/player-store";
import { withDayClaims } from "@/lib/save";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { dropPouchPicture, frankPicture, pouchPicture, smallPicture, viewPictures } from "@/lib/view-pictures";
import { provinceShortName, worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { waterById, waterOpen } from "@/lib/waters";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { FIRST_VIEW, NEW_CLAIMS, POUCH, WATERS, dayView, frank, gillAsksFirst, identify, meet, pouchAdd, pouchCards, postcardsMet, rackCount, rackOf, viewByKey, viewsIn, viewsOf } from "@/rpg/pastimes/views";
import { TYPE, useTypewriter } from "@/rpg/ui/Deliveries";
import { CounterSlip, Said, SpeakerPortrait } from "@/design/scene";
import { personByKey } from "@/people/registry";
import { useSpokenLine } from "@/lib/voices";
import { useLeadKey } from "@/rpg/ui/lead-key";
import { focusMainAction } from "@/components/game/ui";
import ModelStage from "@/components/game/ModelStage";
import { COLOR, VAR } from "@/design/tokens";

// Postmaster Gill is the Post Office's keeper (src/rpg/pastimes/views.js, the view "gill").
const GILL = "keeper:post";

// Postcards' screens (docs/design/m5-pastimes.md 3; the canvas's View boards):
//   - the camera key in town and the districts (slots town.overlay and district.overlay, with the scene's errands),
//     the viewfinder, and the card going into the pouch;
//   - at the Post Office (slot post.letters): Gill's ask for today's view, franking the pouch's cards under her
//     machine, and the rack.

const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };
const PEN = COLOR.pen;
const FRANK = "#C8322B";
const LEATHER = "#8A5A2B";
const STICKY = "#FFF3A6";
// Behind Gill's counter: dark enough that the Post Office never shows through (the owner, round 6).
const SCRIM = { background: "rgba(31,27,77,0.94)" };

// A view's name in words (favours name views too, src/rpg/ui/Favours.jsx).
export const viewName = (key, lang) => nameOf(key, lang);
const nameOf = (key, lang) => {
  const view = viewByKey(key);
  if (!view) return key;
  if (view.place in FOUNDING_NAMES) return t(`view_${view.place}_${view.id}`, lang);
  return t(view.kind === "landmark" ? "viewGenLandmark" : view.kind === "person" ? "viewGenKeeper" : "viewGenHigh", lang);
};
// The places whose views have their own names (the rest are named by kind).
const FOUNDING_NAMES = { [PUTTINGTON]: 1, "pink-beak-atoll": 1, "fondant-hills": 1, "windmill-canton": 1, "lunar-dairy": 1, [WATERS]: 1 };
const whenOf = (key, lang) => {
  const view = viewByKey(key);
  return view && view.place in FOUNDING_NAMES ? t(`viewWhen_${view.place}_${view.id}`, lang) : "";
};
const placeName = (place, lang) => (place === PUTTINGTON ? t("censusPuttington", lang) : place === WATERS ? t("fishMapEyebrow", lang) : provinceShortName(place) || place);
const tierName = (tier, lang) => t(`viewTier${["Postcard", "Fine", "Perfect"][tier] || "Postcard"}`, lang);
const dateOf = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const deviceId = () => getSave()?.device || "";

// The frank striking down with a little bounce (kept here, as Moments.jsx keeps its own).
const KEYFRAMES = `@keyframes view-frank { 0% { transform: rotate(-6deg) translateY(-18px) scale(1.15); opacity: 0 } 70% { transform: rotate(-6deg) translateY(2px) scale(0.98); opacity: 1 } 100% { transform: rotate(-6deg); opacity: 1 } }`;
let styled = false;
function useKeyframes() {
  useEffect(() => {
    if (styled || typeof document === "undefined") return;
    styled = true;
    const style = document.createElement("style");
    style.dataset.ministry = "views";
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}

// Whether a day claim is already in the save (src/lib/save.js claim_days).
function claimedIn(save) {
  return (source, day) => Boolean(save?.claim_days?.[`${source}:${day.slice(0, 7)}`]?.[Number(day.slice(8, 10)) - 1]);
}

// The places the player can reach, from the map's own data.
function useFrom() {
  const progress = useWorldProgress();
  return useMemo(() => {
    try {
      return placesOpenTo(worldState(progress, { papers: papersOf(getSave()) }));
    } catch {
      return [{ place: PUTTINGTON }];
    }
  }, [progress]);
}

// The rack's places: the places on the map, then Hazard's Waters once the Mere is open (its view, the Far Rower's
// boat, is the rack's only one away from a place; m5 3.9). Gill's ask of the day comes from the map's places only.
function useRackFrom() {
  const progress = useWorldProgress();
  return useMemo(() => {
    try {
      const world = worldState(progress, { papers: papersOf(getSave()) });
      const from = placesOpenTo(world);
      return waterOpen(waterById("mere"), world.all || world.provinces || []) ? [...from, { place: WATERS }] : from;
    } catch {
      return [{ place: PUTTINGTON }];
    }
  }, [progress]);
}

// Gill's ask on `day`: the duck until it is franked the first time, then the day's dealt view.
export function askOn(state, day, from) {
  return viewsOf(state).rack[FIRST_VIEW] ? dayView(day, from) : FIRST_VIEW;
}

// A picture as an object URL, kept while shown.
function usePictureUrl(blob) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!(blob instanceof Blob)) return setUrl(null);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

// ---------------------------------------------------------------------------------------------------------------
// The camera (slots town.overlay and district.overlay)
// ---------------------------------------------------------------------------------------------------------------

export function TownCamera({ errands, lang }) {
  return <CameraKey errands={errands} place={PUTTINGTON} lang={lang} />;
}

export function DistrictCamera({ errands, district, lang }) {
  return <CameraKey errands={errands} place={district?.id} lang={lang} />;
}

function CameraKey({ errands, place, lang }) {
  const state = useMinistryState();
  const [open, setOpen] = useState(false);
  const key = useRef(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) key.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);
  useTypewriter();
  if (!place || !isPlaying(state) || !postcardsMet(state) || !viewsIn(place).length) return null;
  const n = pouchCards(state).length;
  return (
    <>
      {!open && (
        <button
          ref={key}
          type="button"
          data-testid="view-camera"
          aria-label={n ? `${t("viewCamera", lang)}: ${tf("viewPouchCount", lang, { n })}` : t("viewCamera", lang)}
          onClick={() => setOpen(true)}
          className="fixed right-4 top-[calc(max(1rem,env(safe-area-inset-top))+7.5rem)] z-hud flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink shadow-lip active:translate-y-0.5"
        >
          <Camera aria-hidden="true" className="h-6 w-6" strokeWidth={2.4} />
          {n > 0 && <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12px] font-extrabold text-[#FFF3D6]" style={{ background: LEATHER }}>{n}</span>}
        </button>
      )}
      {open && <Viewfinder errands={errands} place={place} onClose={() => setOpen(false)} lang={lang} />}
    </>
  );
}

// The map's camera (slot world.overlay): the Mere's view, the Far Rower's boat, from the jetty's foot (m5 3.9). The
// jetty's card offers it (src/rpg/ui/Fishing.jsx calls openMapPostcard); the viewfinder is the town's own, its camera
// the map's free frame at the jetty (a drag turns it, a pinch or the wheel comes closer).
let openAtMap = null;
export const openMapPostcard = (stopId) => openAtMap?.(stopId);
export const mapPostcardHere = (state, stopId, world) =>
  isPlaying(state) && postcardsMet(state) && stopId === "mere-jetty" && waterOpen(waterById("mere"), world?.all || world?.provinces || []);

export function MapViews({ errands, world, lang }) {
  const state = useMinistryState();
  const [at, setAt] = useState(null); // the stop's id while the viewfinder is up
  // The map's errands are made afresh whenever the world's state changes; the viewfinder keeps one set of its own,
  // so a change elsewhere (another tab's round, a paper) never snaps the player's framing back.
  const live = useRef(errands);
  live.current = errands;
  useEffect(() => {
    openAtMap = (stopId) => setAt(stopId);
    return () => {
      openAtMap = null;
    };
  }, []);
  // The scene's errands as the viewfinder asks for them, at the jetty.
  const atJetty = useMemo(() => {
    if (!at || !live.current) return null;
    const stop = (live.current.waterStops?.() || []).find((s) => s.id === at);
    if (!stop) return null;
    return {
      here: () => stop.bank,
      whereIs: () => ({ look: stop.bank }),
      photo: () => live.current.frame(at, "view"),
      frame: (next) => (next ? live.current.frame(at, "view") : live.current.frame(null)),
      clear: (on) => live.current.clear(on),
      boundsOf: (id) => live.current.boundsOf(id),
      capture: (aspect) => live.current.capture(aspect),
    };
  }, [at]);
  const here = Boolean(at) && mapPostcardHere(state, at, world);
  // No longer offered (the Mere closed, the layer put away): the viewfinder goes, and does not come back by itself.
  useEffect(() => {
    if (at && !here) setAt(null);
  }, [at, here]);
  if (!atJetty || !here) return null;
  return <Viewfinder errands={atJetty} place={WATERS} onClose={() => setAt(null)} lang={lang} />;
}

// The viewfinder: the world clears to corner marks and thirds; the player drags and pinches (the engine's own camera,
// framed round the nearest view); the view's name appears as it is found, with its tier, softly.
function Viewfinder({ errands, place, onClose, lang }) {
  const state = useMinistryState();
  const from = useFrom();
  const [found, setFound] = useState(null);
  const [taken, setTaken] = useState(null); // { key, tier, url, into, first }
  const [full, setFull] = useState(null); // the card waiting while the pouch is full
  const [note, setNote] = useState(null);
  const firstEver = !Object.keys(viewsOf(state).rack).length && !pouchCards(state).length;
  const shutter = useRef(null);
  const closing = useRef(onClose);
  closing.current = onClose;

  // Frame round the view nearest the citizen; give the view back on the way out.
  useEffect(() => {
    const here = errands.here?.() || { x: 0, z: 0 };
    let best = null;
    for (const view of viewsIn(place)) {
      const at = errands.whereIs(view.subject)?.look;
      if (!at) continue;
      const d = Math.hypot(at.x - here.x, at.z - here.z);
      if (!best || d < best.d) best = { subject: view.subject, d };
    }
    if (best) errands.photo(best.subject);
    errands.clear?.(true);
    return () => {
      errands.frame(null);
      errands.clear?.(false);
    };
  }, [errands, place]);

  // Which view is in the frame, now and again.
  const judge = () => {
    const tags = contextOn(dayKey(), { hour: localHour() }).tags;
    return identify(place, { boundsOf: errands.boundsOf, frame: { width: window.innerWidth, height: window.innerHeight }, tags });
  };
  useEffect(() => {
    if (taken || full) return undefined;
    const tick = () => setFound(judge());
    tick();
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, [taken, full]); // eslint-disable-line react-hooks/exhaustive-deps

  const keep = async (shot, instead = null) => {
    let into = null;
    updateState((s) => {
      const out = pouchAdd(s, { key: shot.key, tier: shot.tier, day: shot.day, dev: deviceId(), ask: askOn(s, shot.day, from) === shot.key }, instead);
      into = out.into;
      return out.state;
    });
    if (into === "full") return setFull(shot);
    if (into === "kept") {
      setNote(t("viewKeptBetter", lang));
      return undefined;
    }
    if (instead) await dropPouchPicture(instead);
    await pouchPicture(shot.key, shot.blob, { tier: shot.tier, day: shot.day });
    reportFact("photo.taken", { subject: shot.key });
    setFull(null);
    soundFX.playSnap();
    setTaken({ ...shot, into, first: firstEver });
  };

  const shoot = async () => {
    const now = judge();
    soundFX.playShutter();
    buzz(BUZZ.shutter);
    if (!now || now.tier < 0) {
      setNote(place === WATERS ? t("viewNothingWaters", lang) : tf("viewNothing", lang, { place: placeName(place, lang) }));
      return;
    }
    setNote(null);
    const big = await errands.capture(window.innerWidth / window.innerHeight);
    const blob = await smallPicture(big);
    const url = blob ? URL.createObjectURL(blob) : null;
    await keep({ key: now.view.key, tier: now.tier, day: dayKey(), blob, url });
  };

  // The keyboard (final review, browser pass): the viewfinder opens on its shutter, and Escape puts the camera away.
  useEffect(() => {
    if (taken || full) return undefined;
    shutter.current?.focus({ preventScroll: true });
    const key = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closing.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [taken, full]);

  if (taken) return <Taken taken={taken} count={pouchCards(state).length} onAgain={() => setTaken(null)} onClose={onClose} lang={lang} />;
  if (full) return <LetGo state={state} onPick={(key) => keep(full, key)} onCancel={() => setFull(null)} lang={lang} />;

  return (
    <div data-testid="viewfinder" className="pointer-events-none fixed inset-0 z-dialog">
      <div aria-hidden="true" className="absolute inset-x-[18px] bottom-[170px] top-[86px]">
        {[
          "left-0 top-0 border-l-4 border-t-4",
          "right-0 top-0 border-r-4 border-t-4",
          "bottom-0 left-0 border-b-4 border-l-4",
          "bottom-0 right-0 border-b-4 border-r-4",
        ].map((c) => (
          <span key={c} className={`absolute h-[34px] w-[34px] border-white ${c}`} />
        ))}
        <span className="absolute inset-y-0 left-1/3 border-l border-white/45" />
        <span className="absolute inset-y-0 left-2/3 border-l border-white/45" />
        <span className="absolute inset-x-0 top-1/3 border-t border-white/45" />
        <span className="absolute inset-x-0 top-2/3 border-t border-white/45" />
      </div>
      <button type="button" aria-label={t("viewAway", lang)} onClick={onClose} className="pointer-events-auto absolute left-4 top-[max(1.4rem,env(safe-area-inset-top))] flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lip">
        <ChevronLeft aria-hidden="true" className="h-6 w-6" strokeWidth={2.8} />
      </button>
      {pouchCards(state).length > 0 && (
        <span className="absolute right-4 top-[max(1.9rem,env(safe-area-inset-top))] flex h-8 items-center rounded-full px-3 text-[13px] font-extrabold text-[#FFF3D6]" style={{ background: LEATHER }}>
          {tf("viewPouchCount", lang, { n: pouchCards(state).length })}
        </span>
      )}
      <p role="status" aria-live="polite" className="absolute left-[76px] top-[76px] m-0 flex min-h-8 max-w-[calc(100%-92px)] items-center gap-2 rounded-full bg-paper px-3.5 py-1 text-[14px] font-extrabold">
        {found ? (
          <>
            {nameOf(found.view.key, lang)}
            {found.tier > 0 && <span className="rounded-full bg-tint-mint px-2 py-0.5 text-[12px] text-turf-dark">{tierName(found.tier, lang)}</span>}
          </>
        ) : (
          t("viewDrag", lang)
        )}
      </p>
      {firstEver && (
        <p className="absolute left-7 right-[120px] top-[126px] m-0 max-w-[300px] -rotate-3 px-3 py-2 text-[21px] font-bold leading-[1.1] shadow-[0_2px_4px_rgba(31,27,77,0.25)]" style={{ ...HAND, color: PEN, background: STICKY }}>
          {t("viewFirstTip", lang)}
        </p>
      )}
      {note && <p className="absolute inset-x-6 bottom-[150px] m-0 rounded-2xl bg-paper px-3.5 py-2.5 text-center text-[14px] font-bold shadow-lip">{note}</p>}
      <div className="absolute inset-x-0 bottom-[max(1.6rem,env(safe-area-inset-bottom))] flex justify-center">
        <button ref={shutter} type="button" aria-label={t("viewShutter", lang)} onClick={shoot} className="pointer-events-auto h-[84px] w-[84px] rounded-full border-[6px] border-white bg-gold shadow-lip-gold active:translate-y-1" />
      </div>
    </div>
  );
}

// Just taken: the card face up, going into the leather pouch, unfranked.
function Taken({ taken, count, onAgain, onClose, lang }) {
  const wide = useWideScreen();
  const card = (big) => (
    <div className={cn("relative -rotate-[4deg] bg-white p-2.5 pb-8 shadow-[0_10px_24px_rgba(31,27,77,0.35)]", big ? "w-full" : "w-[82%]")}>
      {taken.url ? <img src={taken.url} alt={nameOf(taken.key, lang)} className={cn("block w-full object-cover", big ? "h-[300px]" : "h-[170px]")} /> : <div className={cn("bg-tint-sky", big ? "h-[300px]" : "h-[170px]")} />}
      <span className={cn("absolute bottom-2 left-3 font-extrabold", big ? "text-[17px]" : "text-[14px]")} style={NEWS}>
        {nameOf(taken.key, lang)}
      </span>
      <span className="absolute bottom-2 right-2.5 text-[12px] font-extrabold" style={{ color: FRANK }}>
        {tierName(taken.tier, lang)}
      </span>
    </div>
  );
  const words = (
    <div className="flex w-full flex-col gap-1 rounded-2xl bg-paper px-3.5 py-3 shadow-lip">
      <b className="font-display text-[19px]">{t("viewIntoPouch", lang)}</b>
      <span className="text-[15px] font-bold leading-snug">{t("viewIntoPouchMore", lang)}</span>
    </div>
  );
  const tip = taken.first && (
    <p className="m-0 w-[80%] rotate-2 px-3 py-2 text-[21px] font-bold leading-[1.1] shadow-[0_2px_4px_rgba(31,27,77,0.25)]" style={{ ...HAND, color: PEN, background: STICKY }}>
      {t("viewFirstPouch", lang)}
    </p>
  );
  const keys = (
    <div className="mt-auto grid w-full gap-2.5">
      <button type="button" data-autofocus onClick={onAgain} className="h-[60px] w-full rounded-[20px] bg-gold font-display text-[21px] font-bold shadow-lip-gold">
        {t("viewTakeAnother", lang)}
      </button>
      <button type="button" onClick={onClose} className="h-[50px] w-full rounded-2xl bg-white font-display text-[17px] font-semibold shadow-lip">
        {t("viewDone", lang)}
      </button>
    </div>
  );
  if (wide) {
    return (
      <DeskCard
        onClose={onClose}
        title={t("viewIntoPouch", lang)}
        lang={lang}
        testid="view-taken"
        left={<div className="px-3 py-4">{card(true)}</div>}
        right={
          <>
            <div className="flex items-center gap-4 pr-14">
              <Pouch n={count} lang={lang} />
            </div>
            {words}
            {tip}
            {keys}
          </>
        }
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim" style={{ background: "rgba(31,27,77,0.62)" }} />
        <Dialog.Content data-testid="view-taken" aria-describedby={undefined} className="fixed inset-0 z-dialog mx-auto flex max-w-[460px] flex-col items-center gap-5 overflow-y-auto px-4 pb-[max(1.4rem,env(safe-area-inset-bottom))] pt-[max(5rem,env(safe-area-inset-top))] text-ink outline-none">
          <Dialog.Title className="sr-only">{t("viewIntoPouch", lang)}</Dialog.Title>
          {card(false)}
          <Pouch n={count} lang={lang} />
          {words}
          {tip}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The small brown leather pouch with its brass stud, and its count.
function Pouch({ n, lang }) {
  return (
    <div className="relative h-[118px] w-[160px]" aria-label={tf("viewPouchCount", lang, { n })} role="img">
      <div className="absolute inset-x-0 bottom-0 h-[74%] rounded-[10px_10px_26px_26px] shadow-[0_6px_0_#5E3C1C]" style={{ background: LEATHER }} />
      <div className="absolute -inset-x-1 top-[18%] h-[34%] rounded-[12px_12px_40px_40px] shadow-[0_3px_0_#5E3C1C]" style={{ background: "#9C6A36" }} />
      <span aria-hidden="true" className="absolute left-1/2 top-[44%] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-gold-lip bg-gold" />
      <span className="absolute inset-x-0 bottom-3 text-center text-[13px] font-extrabold text-[#FFF3D6]">{tf("viewPouchCount", lang, { n })}</span>
    </div>
  );
}

// The pouch is full: which card goes?
function LetGo({ state, onPick, onCancel, lang }) {
  const wide = useWideScreen();
  const cards = pouchCards(state);
  const list = (
    <ul className={cn("m-0 grid list-none gap-2 p-0", wide && "grid-cols-2")}>
      {cards.slice(0, POUCH).map((card) => (
        <li key={card.key}>
          <button type="button" onClick={() => onPick(card.key)} className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-left shadow-[0_3px_0_rgb(var(--pl-lip))]">
            <span className="flex min-w-0 flex-col">
              <b className="truncate text-[15px]">{nameOf(card.key, lang)}</b>
              <span className="text-[13px] font-bold text-[#3D3A63]">{dateOf(card.day)}</span>
            </span>
            <span className="text-[12px] font-extrabold" style={{ color: FRANK }}>
              {tierName(card.tier, lang)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  if (wide) {
    return (
      <DeskCard
        onClose={onCancel}
        title={t("viewPouchFull", lang)}
        lang={lang}
        className="w-[min(1040px,94vw)] grid-cols-[0.7fr_1.6fr]"
        surfaceClassName="rounded-[28px]"
        surfaceStyle={{ background: VAR.paper }}
        left={
          <div className="flex flex-col items-center gap-4">
            <Pouch n={cards.length} lang={lang} />
            <b className="text-center font-display text-[22px]">{t("viewPouchFull", lang)}</b>
          </div>
        }
        right={<div className="pr-14">{list}</div>}
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim" style={{ background: "rgba(31,27,77,0.62)" }} />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[85vh] max-w-[460px] flex-col gap-3 overflow-y-auto rounded-t-3xl bg-paper px-4 pb-[max(1.2rem,env(safe-area-inset-bottom))] pt-5 text-ink">
          <Dialog.Title className="font-display text-[20px] font-bold">{t("viewPouchFull", lang)}</Dialog.Title>
          {list}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// At the Post Office (slot post.letters)
// ---------------------------------------------------------------------------------------------------------------

// For the Ministry's fold at the Post Office (src/rpg/ui/PostFold.jsx), drawn whenever the Post Office opens: Gill's
// first meeting happens there as it did before the fold, and the fold says when she has a view for the player today.
export function useViewAsk() {
  const state = useMinistryState();
  const from = useFrom();
  const today = dayKey();
  const asksFirst = isPlaying(state) && gillAsksFirst(state, today);
  useEffect(() => {
    if (asksFirst) updateState(meet);
  }, [asksFirst]);
  if (!isPlaying(state) || (!postcardsMet(state) && !asksFirst)) return false;
  return Boolean(askOn(state, today, from)) && !claimedIn(getSave())("view", today);
}

export function PostOfficeViews({ lang }) {
  const state = useMinistryState();
  const from = useFrom();
  const rackFrom = useRackFrom();
  const today = dayKey();
  const [show, setShow] = useState(null); // null, "frank", "rack"
  useTypewriter();
  useKeyframes();
  const asksFirst = isPlaying(state) && gillAsksFirst(state, today);
  // Gill's first ask is the meeting: from then on, the camera key is in town.
  useEffect(() => {
    if (asksFirst) updateState(meet);
  }, [asksFirst]);
  const { here: waiting } = pouchCards(state, deviceId());
  const lead = useLeadKey("views", 6, isPlaying(state) && waiting.length > 0);
  if (!isPlaying(state) || (!postcardsMet(state) && !asksFirst)) return null;

  const ask = askOn(state, today, from);
  const claimed = claimedIn(getSave());
  const doneToday = ask && claimed("view", today);
  const { here, elsewhere } = pouchCards(state, deviceId());
  const count = rackCount(state, rackFrom);
  const view = ask ? viewByKey(ask) : null;

  return (
    <section data-testid="views-post" className="flex flex-col gap-3">
      {view && (
        <article className="relative -rotate-1 rounded-md bg-white px-4 py-3.5 shadow-[0_10px_24px_rgba(31,27,77,0.18)]">
          <p className="m-0 text-[12px] font-extrabold uppercase tracking-[1.6px] text-[#3D3A63]" style={NEWS}>
            {t("viewSlipHead", lang)}
          </p>
          <h3 className="mb-2 mt-1 font-display text-[24px] font-bold">{t("viewToday", lang)}</h3>
          {!viewsOf(state).rack[FIRST_VIEW] && !viewsOf(state).pouch[FIRST_VIEW] && (
            <Said who={GILL} text={t("viewGillFirst", lang)} className="mb-2 mt-0 text-[15px] font-bold leading-snug">
              <b>{t("viewGill", lang)}:</b>{" "}
            </Said>
          )}
          <div className="flex items-center gap-3">
            <Sketch />
            <div className="flex flex-col gap-0.5">
              <b className="text-[17px]">{nameOf(ask, lang)}</b>
              <span className="text-[14px] font-bold text-[#3D3A63]">
                {placeName(view.place, lang)}
                {view.when ? ` · ${whenOf(ask, lang)}` : ""}
              </span>
              {doneToday && <span className="text-[19px] leading-tight" style={{ ...HAND, color: PEN }}>{t("viewTodayDone", lang)}</span>}
            </div>
          </div>
          <p className="mb-0 mt-2.5 flex justify-between gap-3 text-[12.5px] text-[#3D3A63]" style={TYPE}>
            <span>{t("viewAskPays", lang)}</span>
            <span className="flex-none">{t("viewFormNo", lang)}</span>
          </p>
        </article>
      )}
      <button
        type="button"
        data-testid="views-rack-open"
        onClick={() => setShow("rack")}
        className="flex flex-col overflow-hidden rounded-card bg-tint-sand px-3.5 pt-3 text-left shadow-lip active:translate-y-0.5"
      >
        <span className="flex w-full items-baseline justify-between gap-2">
          <span className="flex flex-col">
            <b className="font-display text-label font-bold">{t("viewRack", lang)}</b>
            <span className="text-note font-bold text-dim">{tf("viewRackCount", lang, { n: count.n, total: count.total })}</span>
          </span>
          <span className="flex flex-col items-end">
            {here.length > 0 && (
              <span className="-rotate-2 text-name font-bold leading-none text-turf-dark" style={HAND}>
                {tf("viewInPouch", lang, { n: here.length })}
              </span>
            )}
            {elsewhere.length > 0 && <span className="text-fine font-extrabold text-dim">{tf("viewPouchOther", lang, { n: elsewhere.length })}</span>}
          </span>
        </span>
        <RackRow state={state} from={rackFrom} />
        <span aria-hidden="true" className="-mx-3.5 block h-2.5" style={{ background: LEATHER }} />
      </button>
      {here.length > 0 && (
        <button type="button" data-testid="views-frank" onClick={() => setShow("frank")} className={cn("btn flex-col gap-0.5", lead ? "btn-primary" : "btn-secondary")}>
          <span>{t("viewToGill", lang)}</span>
          <span className="font-body text-note font-bold">{tf(here.length === 1 ? "viewToGillSub_one" : "viewToGillSub", lang, { n: here.length })}</span>
        </button>
      )}
      {show === "frank" && <FrankingCounter from={from} onClose={() => setShow(null)} lang={lang} />}
      {show === "rack" && <Rack from={rackFrom} onClose={() => setShow(null)} lang={lang} />}
    </section>
  );
}

// The first pockets of the rack, as it stands outside the Post Office: a filed card as its picture, the rest as pencil
// sketches, each in its wire pocket. Drawing only: the row is part of the rack's key.
function RackRow({ state, from }) {
  // The place still being filled: the first open place with a view not yet filed (else the first place).
  const places = from.map((p) => p.place).filter((p) => viewsIn(p).length);
  const place = places.find((p) => rackOf(state, p).some((v) => !v.card)) || places[0] || PUTTINGTON;
  const row = rackOf(state, place).slice(0, 5);
  const filed = row.filter((v) => v.card).length;
  const [pictures, setPictures] = useState(null);
  // Read again whenever a card is filed, so a pocket shows its picture as soon as it is postmarked.
  useEffect(() => {
    viewPictures().then(setPictures);
  }, [place, filed]);
  return (
    <span aria-hidden="true" className="flex w-full gap-1.5 overflow-hidden pt-2.5">
      {row.map((v) => (
        <RackPocket key={v.key} filed={Boolean(v.card)} picture={pictures?.[`rack:${v.key}`]?.blob} />
      ))}
    </span>
  );
}

function RackPocket({ filed, picture }) {
  const url = usePictureUrl(picture);
  return (
    <span className="relative flex h-[78px] w-[58px] flex-none items-end justify-center">
      <span className={cn("absolute inset-x-1 bottom-2.5 top-0 overflow-hidden", filed ? "bg-white shadow-paper-low" : "border-[1.5px] border-dashed border-dash bg-letter")}>
        {filed ? (
          url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-tint-sky" />
        ) : (
          <svg width="48" height="34" viewBox="0 0 84 60" className="mx-auto mt-2.5 block">
            <path d="M8 58 C 20 34, 34 30, 44 40 C 52 30, 66 28, 78 58" stroke={COLOR.dash} strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="absolute inset-x-0 bottom-0 h-9 rounded-paper border-2 border-t-[3px] border-switch-off" style={{ background: `repeating-linear-gradient(90deg, transparent 0 9px, ${COLOR.switchOff} 9px 11px)` }} />
    </span>
  );
}

// A pencil sketch of a view (the same little landscape for every view, until each has its own).
function Sketch() {
  return (
    <span aria-hidden="true" className="flex h-[78px] w-[104px] flex-none items-center justify-center border-[1.5px] border-dashed border-[#9C97B8]">
      <svg width="84" height="60" viewBox="0 0 84 60">
        <g  stroke="#3D3A63" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M0 58 H 84" />
          <path d="M8 58 C 20 34, 34 30, 44 40 C 52 30, 66 28, 78 58" />
          <circle cx="62" cy="14" r="6" />
        </g>
      </svg>
    </span>
  );
}

// Gill's postmark counter (round 6, the owner 2026-11-20): a scene at a counter like every other business, the
// panel over the town with Gill on the counter slip, each card in turn on the stage under the machine. The player
// pulls the lever and the postmark strikes; "Next card" brings the next one under it. The machine is drawn until its
// model is built (the model brief, planning doc model-brief-postmark-and-meter).
function FrankingCounter({ from, onClose, lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  const [struck, setStruck] = useState(null); // the last franking: { card, claims, better, fresh }
  // The card under the lever while it is franked: the save moves on to the next card at once, but the result comes
  // only once the picture is filed, and the next card must not show in between.
  const [pulling, setPulling] = useState(null);
  const queue = pouchCards(state, deviceId()).here;
  const total = useRef(queue.length);
  const done = total.current - queue.length;
  // The last card shown stays shown through the moment between franking and its result (the pouch is briefly empty),
  // so the counter never blinks shut under the player's hand.
  const shown = useRef(null);
  const card = (struck ? struck.card : pulling || queue[0]) || shown.current;
  if (card) shown.current = card;
  const [pictures, setPictures] = useState({});
  useEffect(() => {
    viewPictures().then(setPictures);
  }, [struck]);
  const blob = card ? pictures[`pouch:${card.key}`]?.blob || pictures[`rack:${card.key}`]?.blob : null;
  const url = usePictureUrl(blob);

  // `quiet`: "Frank them all" strikes the sound and buzz once for the lot, not once a card (review, 2026-11-23: a
  // dozen franks at once stacked into a loud rumble).
  const pull = async (key, { quiet = false } = {}) => {
    let out = null;
    const claimed = claimedIn(getSave());
    updateState((s) => {
      out = frank(s, key, { claimed, dayView: (day) => askOn(s, day, from) });
      return out ? out.state : s;
    });
    if (!out) return null;
    // The slots are chosen again against the save as it is when written (another tab may have paid one).
    let paid = [];
    updateSave((save) => {
      const written = withDayClaims(save, out.claims, [NEW_CLAIMS]);
      paid = written.paid;
      return written.save;
    });
    out = { ...out, claims: paid };
    reportFacts(out.facts);
    // The lever goes down as the card is franked, before the picture is moved across (which only waits on storage).
    if (!quiet) {
      soundFX.playFrank();
      buzz(BUZZ.frank);
    }
    await frankPicture(key);
    return out;
  };
  const one = async () => {
    if (pulling) return undefined;
    if (struck) return setStruck(null);
    const next = queue[0];
    setPulling(next);
    const out = await pull(next.key);
    if (out) setStruck(out);
    setPulling(null);
    return undefined;
  };
  const all = async () => {
    if (pulling) return;
    setStruck(null);
    let last = null;
    for (const c of pouchCards(getState(), deviceId()).here) {
      setPulling(c);
      last = (await pull(c.key, { quiet: true })) || last;
    }
    if (last) {
      soundFX.playFrank();
      buzz(BUZZ.frank);
    }
    setStruck(last);
    setPulling(null);
  };

  // After each pull the main key has focus again: "Next card" or, after the last card, the new "Done" key.
  useEffect(() => {
    if (struck) document.querySelector('[data-testid="views-counter"] [data-autofocus]')?.focus({ preventScroll: true });
  }, [struck]);
  // Gill's line at the counter, in the Post Office keeper's voice: ready, then pleased once the postmark has struck.
  const gillLine = t(struck ? "viewGillStruck" : "viewGillPull", lang);
  const spoken = useSpokenLine(gillLine, card ? GILL : null, { say: `views|counter|${struck ? "struck" : "pull"}` });
  if (!card) {
    return null;
  }
  const pay = struck?.claims || [];
  const gillBody = personByKey(GILL)?.id || null;
  const slip = (large) => <CounterSlip data-testid="views-gill" body={gillBody} name={t("viewGill", lang)} text={gillLine} shown={spoken.shown} onHush={spoken.hush} photo={!large} large={large} />;
  const postcard = (
    <div className="relative rounded-paper bg-white px-3.5 py-3 shadow-paper">
      <p className="m-0 text-center text-note font-extrabold tracking-[6px]" style={NEWS}>
        {t("viewPost", lang)}
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 border-r-[1.5px] border-ink pr-2.5">
          {url && <img src={url} alt="" className="h-14 w-full object-cover" />}
          <span className="text-note font-extrabold leading-tight" style={NEWS}>
            {nameOf(card.key, lang)}
          </span>
        </div>
        <div className="flex flex-col gap-2.5 pt-6 text-speech" style={{ ...HAND, color: PEN }}>
          <span className="border-b-[1.5px] border-pen">{t("viewPostTo", lang)}</span>
          <span className="truncate border-b-[1.5px] border-pen">{tf("viewPostAddress", lang, { place: placeName(viewByKey(card.key)?.place, lang) })}</span>
        </div>
      </div>
      <span aria-hidden="true" className="absolute right-3 top-2.5 flex h-11 w-9 items-center justify-center border-[3px] border-dotted border-white bg-tint-sky font-display text-fine font-bold outline outline-1 outline-lip">
        MP
      </span>
      {struck && <FrankMark tier={card.tier} day={card.day} lang={lang} />}
    </div>
  );
  // The stage on the counter: the machine, and the card lying on its plate (beside it on a computer, so the panel
  // fits the screen).
  const stage = (
    <div data-testid="views-stage" className={cn("relative flex items-center gap-2 overflow-hidden rounded-card px-3 pb-3 pt-4", wide ? "flex-row" : "flex-col")} style={{ background: `radial-gradient(120% 80% at 50% 100%, ${COLOR.tint.dune} 0, ${COLOR.tint.sand} 55%, ${COLOR.paper} 100%)`, boxShadow: `inset 0 0 0 2px ${COLOR.lip}` }}>
      <div className="flex-none">
        {/* The lever comes down as the player pulls it, and stays down while the postmark is filed and paid. */}
        <MachineModel pulled={Boolean(struck || pulling)} lang={lang} />
      </div>
      <div className={cn("-rotate-2", wide ? "min-w-0 flex-1" : "w-full max-w-[320px]")}>{postcard}</div>
    </div>
  );
  const status = (
    <div className="flex flex-col gap-1.5 rounded-control bg-white px-3.5 py-3 shadow-lip" role="status">
      <span className="flex items-baseline justify-between">
        <span className="font-display text-name font-bold">{tierName(card.tier, lang)}</span>
        <span className="text-note font-extrabold text-dim">{tf("viewCardOf", lang, { n: Math.min(done + (struck || pulling ? 0 : 1), total.current) || 1, total: total.current || 1 })}</span>
      </span>
      <span className="text-read font-bold">{tf("viewPaidFor", lang, { date: dateOf(card.day) })}</span>
      {struck && (
        <span className="text-read font-extrabold text-turf-dark">
          {pay.length
            ? pay.map(([source, , coins]) => (source === "view" ? tf("viewPayDay", lang, { coins }) : tf("viewNewPay", lang, { coins }))).join(" ")
            : struck.better
              ? t("viewBetter", lang)
              : t("viewNoPay", lang)}
        </span>
      )}
    </div>
  );
  const keyCount = [!struck || queue.length > 0, struck || pulling ? queue.length > 0 : queue.length > 1, struck && !queue.length].filter(Boolean).length;
  // On a phone the keys stay in reach at the foot of the sheet, however short the screen.
  const keys = (
    <div className={cn("mt-auto grid gap-2.5", wide ? keyCount > 1 && "grid-cols-2" : "sticky bottom-0 -mx-4 bg-paper px-4 pb-[max(1.4rem,env(safe-area-inset-bottom))] pt-2")}>
      {(!struck || queue.length > 0) && (
        <button type="button" data-main data-autofocus data-testid="views-pull" onClick={one} aria-disabled={Boolean(pulling)} className="btn btn-primary">
          {t(struck ? "viewNext" : "viewFrank", lang)}
        </button>
      )}
      {(struck || pulling ? queue.length > 0 : queue.length > 1) && (
        <button type="button" onClick={all} aria-disabled={Boolean(pulling)} className="btn btn-secondary">
          {t("viewFrankAll", lang)}
        </button>
      )}
      {struck && !queue.length && (
        <button type="button" data-main data-autofocus onClick={onClose} className="btn btn-primary">
          {t("viewDone", lang)}
        </button>
      )}
    </div>
  );
  const title = t("viewCounterTitle", lang);
  if (wide) {
    return (
      <DeskPanel
        open
        onClose={onClose}
        title={title}
        lang={lang}
        testid="views-counter"
        panelWidth={640}
        scrimStyle={SCRIM}
        left={<SpeakerPortrait body={gillBody} name={t("viewGill", lang)} place={t("townPost", lang)} />}
        panel={
          <>
            <DeskPanelHead title={title} />
            {slip(true)}
            {stage}
            {status}
            {keys}
          </>
        }
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-dialog animate-fade-in" style={SCRIM} />
        <Dialog.Content data-testid="views-counter" aria-describedby={undefined} onOpenAutoFocus={focusMainAction} className="fixed inset-0 z-dialog mx-auto flex max-w-[460px] flex-col gap-3 overflow-y-auto pt-[max(1rem,env(safe-area-inset-top))] text-ink outline-none">
          <div className="flex items-start gap-2.5 px-4">
            <Dialog.Close aria-label={t("viewBackToPost", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <ChevronLeft aria-hidden="true" className="h-6 w-6" strokeWidth={2.8} />
            </Dialog.Close>
            <div className="min-w-0 flex-1">{slip(false)}</div>
          </div>
          <section className="mt-auto flex flex-col gap-3 rounded-t-sheet bg-paper px-4 pt-4">
            <Dialog.Title className="m-0 font-display text-head font-bold">{title}</Dialog.Title>
            {stage}
            {status}
            {keys}
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Gill's postmark machine as a model (the owner's own, public/models/postmark-machine.mjs; round 6): the lever pulled
// and the head down on the card when struck, the Post Office's name on its brass plate. The drawn machine stands in
// until it arrives.
function drawNameplate(name) {
  return (g, w, h) => {
    g.fillStyle = COLOR.letter;
    g.fillRect(0, 0, w, h);
    g.fillStyle = COLOR.manilaInk;
    g.font = `800 ${Math.round(h * 0.46)}px Newsreader, Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name, w / 2, h / 2 + 2, w * 0.92);
  };
}
function MachineModel({ pulled, lang }) {
  const name = t("viewMachineSign", lang);
  return (
    <ModelStage
      asset="own-postmark-machine"
      pose={{ lever: pulled ? 1 : 0, head: pulled ? 1 : 0 }}
      faces={{ "nameplate-face": { key: name, w: 512, h: 112, draw: drawNameplate(name) } }}
      className="h-[190px] w-[240px] max-w-full"
      fallback={<Machine pulled={pulled} lang={lang} />}
    />
  );
}

// Gill's cast-iron franking machine, red with a brass lever (down when pulled).
function Machine({ pulled, lang }) {
  return (
    <div aria-hidden="true" className="relative mx-auto h-[150px] w-[260px]">
      <div className="absolute inset-x-[30px] top-[20px] h-[110px] rounded-[18px_18px_6px_6px] shadow-[0_6px_0_#8E1F1A]" style={{ background: FRANK }}>
        <span className="absolute inset-x-0 top-3.5 text-center text-[13px] font-extrabold tracking-[2px] text-[#FFF3D6]" style={NEWS}>
          {t("viewMachineSign", lang)}
        </span>
        <span className={`absolute left-1/2 h-[34px] w-[120px] -translate-x-1/2 rounded-md bg-[#3A3A44] transition-[bottom] duration-150 ${pulled ? "bottom-[-34px]" : "bottom-[-22px]"}`} />
      </div>
      <div className={`absolute right-[14px] top-0 h-[110px] w-[14px] origin-bottom rounded-[7px] bg-gold-lip transition-transform duration-200 ${pulled ? "rotate-[70deg]" : "rotate-[28deg]"}`} />
    </div>
  );
}

// The frank across the stamp: a round datestamp and five wavy lines, with the tier's slogan.
function FrankMark({ tier, day, lang }) {
  const date = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit", timeZone: "UTC" }).toUpperCase();
  const slogan = tier === 2 ? t("viewSloganPerfect", lang) : tier === 1 ? t("viewSloganFine", lang) : "";
  return (
    <div className="pointer-events-none absolute right-0.5 top-1 -rotate-6 motion-safe:animate-[view-frank_.3s_ease-out]">
      <svg width="220" height="64" viewBox="0 0 220 64" role="img" aria-label={slogan || tierName(tier, lang)}>
        <g transform="translate(0,6)">
          {[12, 21, 30, 39, 48].map((y) => (
            <path key={y} d={`M0 ${y} q 10 -5 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0`} stroke={FRANK} strokeWidth="2" fill="none" />
          ))}
          {slogan && (
            <>
              <rect x="10" y="17" width="122" height="24" fill="#FFFFFF" opacity="0.95" />
              <text x="71" y="34" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="11.5" fontWeight="800" fill={FRANK} letterSpacing="1">
                {slogan}
              </text>
            </>
          )}
          {tier === 2 && <path d="M58 4 l 6 6 l 7 -8 l 7 8 l 6 -6 l -2 12 h -22 Z" fill={COLOR.gold} stroke={COLOR.goldLip} strokeWidth="1.2" />}
        </g>
        <circle cx="182" cy="32" r="28" fill="none" stroke={FRANK} strokeWidth="2.5" />
        <circle cx="182" cy="32" r="21" fill="none" stroke={FRANK} strokeWidth="1.2" />
        <text x="182" y="29" textAnchor="middle" fontFamily="Courier Prime, monospace" fontSize="8.5" fontWeight="700" fill={FRANK}>
          PUTTINGTON
        </text>
        <text x="182" y="41" textAnchor="middle" fontFamily="Courier Prime, monospace" fontSize="9" fontWeight="700" fill={FRANK}>
          {date}
        </text>
      </svg>
    </div>
  );
}

// The rack: one tier a place, a pocket a view: its picture once franked, else its pencil sketch and when to find it.
function Rack({ from, onClose, lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  const places = from.map((p) => p.place).filter((place) => viewsIn(place).length);
  const [at, setAt] = useState(0);
  // null until the device's pictures are read (which can take a moment), so no card says "other device" meanwhile.
  const [pictures, setPictures] = useState(null);
  useEffect(() => {
    viewPictures().then(setPictures);
  }, []);
  const place = places[Math.min(at, places.length - 1)] || PUTTINGTON;
  const tier = rackOf(state, place);
  const count = rackCount(state, from);
  if (wide) {
    // On a computer: the whole rack at once, as it stands outside the Post Office: a white wire tier a place, its
    // pockets six across.
    return (
      <DeskBoard
        onClose={onClose}
        title={t("viewRack", lang)}
        lang={lang}
        testid="views-rack"
        status={tf("viewRackCount", lang, { n: count.n, total: count.total })}
        surfaceClassName="gap-9 px-8 pb-8 pt-10"
        surfaceStyle={{ background: VAR.news }}
      >
        {(places.length ? places : [PUTTINGTON]).map((p) => {
          const row = rackOf(state, p);
          return (
            <section key={p} className="relative flex-none rounded-xl border-[3px] border-[#C9CDD6] px-5 pb-5 pt-8">
              <h3 className="absolute left-6 top-[-15px] m-0 whitespace-nowrap rounded-md bg-pop-deep px-4 py-1 text-[14px] font-extrabold uppercase tracking-[1.4px] text-white" style={NEWS}>
                {tf("viewRackTier", lang, { place: placeName(p, lang), n: row.filter((v) => v.card).length, total: row.length })}
              </h3>
              <ul className="m-0 grid list-none grid-cols-6 gap-4 p-0">
                {row.map((v) => (
                  <Pocket key={v.key} view={v} picture={pictures?.[`rack:${v.key}`]?.blob} loading={!pictures} lang={lang} />
                ))}
              </ul>
            </section>
          );
        })}
      </DeskBoard>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content data-testid="views-rack" aria-describedby={undefined} className="fixed inset-0 z-dialog flex flex-col overflow-y-auto bg-news px-4 pb-[max(1.4rem,env(safe-area-inset-bottom))] pt-[max(1.4rem,env(safe-area-inset-top))] text-ink">
          <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col gap-4">
            <div className="flex items-center gap-3">
              <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
                <ChevronLeft aria-hidden="true" className="h-6 w-6" strokeWidth={2.8} />
              </Dialog.Close>
              <Dialog.Title className="flex flex-col">
                <span className="text-[12px] font-extrabold uppercase tracking-[1.4px] text-[#3D3A63]" style={NEWS}>
                  {t("viewRack", lang)} · {tf("viewRackCount", lang, { n: count.n, total: count.total })}
                </span>
                <span className="font-display text-[26px] font-bold leading-tight">{placeName(place, lang)}</span>
              </Dialog.Title>
            </div>
            <div className="relative rounded-xl border-[3px] border-[#C9CDD6] px-3 pb-3 pt-6">
              <span className="absolute left-1/2 top-[-14px] -translate-x-1/2 whitespace-nowrap rounded-md bg-pop-deep px-3 py-0.5 text-[13px] font-extrabold uppercase tracking-[1.4px] text-white" style={NEWS}>
                {tf("viewRackTier", lang, { place: placeName(place, lang), n: tier.filter((v) => v.card).length, total: tier.length })}
              </span>
              <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0">
                {tier.map((v) => (
                  <Pocket key={v.key} view={v} picture={pictures?.[`rack:${v.key}`]?.blob} loading={!pictures} lang={lang} />
                ))}
              </ul>
            </div>
            {places.length > 1 && (
              <nav aria-label={t("viewRack", lang)} className="mt-auto flex flex-wrap gap-2.5">
                {places.map((p, i) =>
                  p === place ? null : (
                    <button key={p} type="button" onClick={() => setAt(i)} className="h-[52px] min-w-[30%] flex-1 rounded-2xl bg-white px-3 font-display text-[15px] font-semibold shadow-lip">
                      {placeName(p, lang)}
                    </button>
                  )
                )}
              </nav>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Pocket({ view, picture, loading = false, lang }) {
  const url = usePictureUrl(picture);
  const name = nameOf(view.key, lang);
  if (!view.card) {
    return (
      <li className="flex min-h-[140px] flex-col items-center justify-center gap-1 border-2 border-dashed border-[#9C97B8] p-1.5 text-center">
        <Sketch />
        <b className="text-[13px] leading-tight text-[#3D3A63]">{name}</b>
        <span className="text-[17px] leading-none" style={{ ...HAND, color: PEN }}>
          {view.pouched ? t("viewPouchHere", lang) : whenOf(view.key, lang)}
        </span>
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-1 bg-white p-1.5 pb-2 shadow-[0_2px_4px_rgba(31,27,77,0.2)]">
      {url ? (
        <img src={url} alt="" className="block h-[86px] w-full object-cover" />
      ) : loading || picture ? (
        // Still reading this device's pictures, or this one's picture not yet ready to show: an empty frame, not
        // "taken on your other device".
        <span aria-hidden="true" className="block h-[86px] border-[1.5px] border-dashed border-[#9C97B8]" />
      ) : (
        <span className="flex h-[86px] items-center justify-center border-[1.5px] border-dashed border-[#9C97B8] p-1 text-center text-[16px] leading-tight" style={{ ...HAND, color: "#3D3A63" }}>
          {t("viewOtherDevice", lang)}
        </span>
      )}
      <b className="text-[13px] leading-tight">{name}</b>
      <span className="text-[12px] font-extrabold" style={{ color: view.pouched ? LEATHER : FRANK }}>
        {view.pouched ? t("viewPouchHere", lang) : tierName(view.card.tier, lang)}
      </span>
    </li>
  );
}
