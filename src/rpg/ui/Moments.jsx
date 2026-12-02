import { useVisitRunning } from "@/lib/scene-visit";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { papersOf } from "@/lib/papers";
import * as Dialog from "@radix-ui/react-dialog";
import { DeskStage, useWideScreen } from "@/design/desk";
import { useRouterState } from "@tanstack/react-router";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { getSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { defsFor, personName } from "@/rpg/quests/index";
import { stampsOf, whileOut, SLIP_TICKS } from "@/rpg/moments";
import { dayOf } from "@/rpg/pastimes/gnomes";
import { placesOpenTo } from "@/lib/places";
import { PUTTINGTON } from "@/lib/story-places";
import { provinceShortName, worldState } from "@/lib/world";
import { getWorldProgress } from "@/lib/world-store";
import { useMinistryState } from "@/rpg/store";
import { isPlaying } from "@/rpg/runtime";
import { questLetters } from "@/rpg/quests/runtime";
import { TYPE, useTypewriter } from "@/rpg/ui/Deliveries";
import { COLOR } from "@/design/tokens";
import { devConsole } from "@/rpg/dev-volumes";

// Progress made felt (docs/rpg-design.md 5.4, step 2.9): the screens' half of src/rpg/moments.js. Every animation
// ends on a frame worth seeing: Calm camera (and the device's reduced motion) jumps straight to it (src/index.css).
//   SpeechMark      the slot "speech.mark": a heart rising over a person's speech bubble when their friendship moves
//   KnackLine       app.overlay: the narrator's line, with a sparkle, when a knack grows
//   StampMoment     app.overlay: a new stamp on the visa page (the stamp lifts, comes down, the ink settles)
//   WhileYouWereOut app.overlay: the Clerk's pink phone-message slip, on the first visit of a later day
// Each is still, without motion, when the device or the game asks for calm.

// The moments' motion, added once by the layer itself (main's stylesheet knows nothing of them). Every use is behind
// Tailwind's motion-safe, so a device or a player asking for calm sees the still frame.
const KEYFRAMES = `
@keyframes heart-rise { 0% { transform: translateY(10px) scale(0.6); opacity: 1 } 30% { transform: translateY(0) scale(1.18); opacity: 1 } 55% { transform: translateY(-6px) scale(1) } 100% { transform: translateY(-14px) scale(1); opacity: 1 } }
@keyframes knack-in { from { transform: translateY(12px) } to { transform: none } }
@keyframes slip-in { from { transform: translateY(-30px) rotate(-4deg); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes stamp-tool { 0% { transform: translate(-50%, -90px); opacity: 0 } 25% { transform: translate(-50%, -70px); opacity: 1 } 45% { transform: translate(-50%, 6px) scaleY(0.88) } 55% { transform: translate(-50%, 0) } 80% { transform: translate(-50%, -90px); opacity: 1 } 100% { transform: translate(-50%, -110px); opacity: 0 } }
@keyframes ink-land { 0%, 44% { opacity: 0; transform: scale(1.06) } 48% { opacity: 1; transform: scale(1) } 100% { opacity: 1 } }
@keyframes pad-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
@keyframes pad-open { from { transform: translateX(0) } to { transform: translateX(-87.5%) } }
@keyframes stamp-shake { 0%, 44% { translate: 0 0 } 47% { translate: 2px 3px } 50% { translate: -2px -1px } 54%, 100% { translate: 0 0 } }
`;
let styled = false;
function useKeyframes() {
  useEffect(() => {
    if (styled || typeof document === "undefined") return;
    styled = true;
    const style = document.createElement("style");
    style.dataset.ministry = "moments";
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}

// --- What moved, lately (src/rpg/runtime.js hands each fact's moves here) ---

let moves = []; // [{ track, key, from, to, at }], the last few seconds' worth
const listeners = new Set();
const HOLD_MS = 6000;

export function pushMoves(list, now = Date.now()) {
  moves = [...moves.filter((m) => now - m.at < HOLD_MS), ...list.map((m) => ({ ...m, at: now }))];
  for (const listener of listeners) listener();
}
// Development builds only: what the screens have been handed lately, for automated checks.
if (import.meta.env?.DEV && devConsole()) window.ministryMoments = () => moves;
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function useMoves() {
  return useSyncExternalStore(subscribe, () => moves, () => moves);
}
// The newest move matching, still fresh, kept on screen for HOLD_MS.
function useFresh(match) {
  const all = useMoves();
  const found = [...all].reverse().find(match) || null;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!found) return undefined;
    const timer = setTimeout(() => tick((n) => n + 1), Math.max(0, HOLD_MS - (Date.now() - found.at)));
    return () => clearTimeout(timer);
  }, [found]);
  return found && Date.now() - found.at < HOLD_MS ? found : null;
}

// --- The heart ---

function Heart({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ filter: "drop-shadow(0 2px 0 #B8324F)" }}>
      <path d="M12 21s-7-4.4-9.3-9C1.2 8.8 3.3 5 7 5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3.7 0 5.8 3.8 4.3 7-2.3 4.6-9.3 9-9.3 9z" fill={COLOR.pop} stroke="#FFFFFF" strokeWidth="1.6" />
    </svg>
  );
}

// Over the speech bubble of the person whose friendship just moved a step: a heart rises, a smaller one follows.
// Only when it truly moves (owner, 2026-11-13): never for an ordinary hello. Said aloud once, politely.
// What a moment says to a screen reader, through one polite live region that is on the page before anything is said
// in it (a region added with its words already in is often not read; review, 2026-11-13).
let region = null;
function liveRegion() {
  if (typeof document === "undefined") return null;
  if (!region || !region.isConnected) {
    region = document.createElement("p");
    region.className = "sr-only";
    region.setAttribute("aria-live", "polite");
    region.setAttribute("data-testid", "moments-said");
    document.body.appendChild(region);
  }
  return region;
}
export function sayAloud(text) {
  const node = liveRegion();
  if (!node || !text) return;
  node.textContent = "";
  setTimeout(() => {
    node.textContent = text;
  }, 60);
}

export function SpeechMark({ person }) {
  const { lang } = useSettings();
  useKeyframes();
  const move = useFresh((m) => m.track === "friendship" && m.key === person);
  useEffect(() => {
    if (move) sayAloud(tf("heartWarmed", lang, { name: personName(person, lang) }));
  }, [move, person, lang]);
  if (!move) return null;
  return (
    <span data-testid="moment-heart" className="relative block h-0 w-0">
      <span className="absolute -left-1 -top-8 motion-safe:animate-[heart-rise_1.4s_ease-out_forwards]">
        <Heart size={32} />
      </span>
      <span className="absolute left-6 -top-4 opacity-80 motion-safe:animate-[heart-rise_1.4s_0.25s_ease-out_forwards]">
        <Heart size={18} />
      </span>
    </span>
  );
}

// --- The knack's sparkle ---

function Sparkle({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill={COLOR.gold} stroke={COLOR.goldLip} strokeWidth="1" />
    </svg>
  );
}

// The narrator, rarer than a heart: a knack grew (driving, fishing, spotting things, people). A pill near the bottom
// of whatever screen it happened on, gone by itself.
export function KnackLine() {
  const { lang } = useSettings();
  useKeyframes();
  const move = useFresh((m) => m.track === "knack");
  // The region goes on the page as the layer starts (this piece is always there), long before a knack grows.
  useEffect(() => {
    liveRegion();
  }, []);
  useEffect(() => {
    if (move) sayAloud(tf(`knackLine_${Math.min(3, move.to)}`, lang, { what: t(`knack_${move.key}`, lang) }));
  }, [move, lang]);
  if (!move) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(7.5rem,calc(env(safe-area-inset-bottom)+7rem))] z-dialog flex justify-center px-4">
      <p
        aria-hidden="true"
        data-testid="moment-knack"
        className="flex max-w-md items-center gap-2.5 rounded-card bg-ink px-4 py-3 text-white shadow-lip motion-safe:animate-[knack-in_0.5s_ease-out_forwards]"
      >
        <span className="flex shrink-0 items-end motion-safe:animate-pulse">
          <Sparkle />
          <Sparkle size={13} />
        </span>
        <span className="font-news text-read font-bold italic leading-snug">{tf(`knackLine_${Math.min(3, move.to)}`, lang, { what: t(`knack_${move.key}`, lang) })}</span>
      </p>
    </div>
  );
}

// --- Stamps, as ink on paper (the visa page; the passport's booklet uses these too) ---

export function InkStamp({ stamp, size = 80, rot = 0, fresh = false, lang }) {
  const words = t(stamp.words, lang);
  const sub = stamp.sub ? (stamp.sub.startsWith("stamp") ? (Number.isFinite(stamp.n) ? tf(stamp.sub, lang, { n: stamp.n }) : t(stamp.sub, lang)) : stamp.sub) : stamp.day ? dayStamp(stamp.day) : "";
  const radius = stamp.shape === "circle" ? "9999px" : stamp.shape === "rect" ? "10px" : "3px";
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 flex-col items-center justify-center gap-0.5 text-center font-bold uppercase leading-none"
      style={{
        ...TYPE,
        width: size,
        height: size,
        borderRadius: radius,
        border: stamp.shape === "double" ? `4px double ${stamp.ink}` : `3px solid ${stamp.ink}`,
        color: stamp.ink,
        transform: `rotate(${rot}deg)`,
        fontSize: Math.max(10, Math.round(size / 7.5)),
        letterSpacing: "0.04em",
        mixBlendMode: "multiply",
        opacity: fresh ? 0.97 : 0.86,
        padding: 4,
      }}
    >
      <span className="break-words">{words}</span>
      {sub && <span style={{ fontSize: Math.max(8, Math.round(size / 10)), letterSpacing: "0.08em" }}>{sub}</span>}
      {/* The years a "there" stamp carries (I WAS THERE, m8 6.4): each added under it, the latest three in the ring. */}
      {Array.isArray(stamp.years) && stamp.years.length > 0 && (
        <span data-testid="stamp-years" style={{ fontSize: Math.max(8, Math.round(size / 10)), letterSpacing: "0.04em" }}>
          {stamp.years.slice(-3).join(" ")}
        </span>
      )}
    </span>
  );
}

// A stamp in words for screen readers: its words, then its count or its years.
function stampLabel(stamp, lang) {
  if (Number.isFinite(stamp.n)) return `${t(stamp.words, lang)}. ${tf(stamp.sub, lang, { n: stamp.n })}`;
  if (Array.isArray(stamp.years) && stamp.years.length) return `${t(stamp.words, lang)}. ${t(stamp.sub, lang)} ${stamp.years.join(", ")}`;
  return t(stamp.words, lang);
}

// "12 Nov 26", as a date stamp reads.
function dayStamp(day) {
  const d = new Date(`${day}T12:00:00Z`);
  return `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })} ${String(d.getUTCFullYear()).slice(2)}`;
}

const TILT = [-12, 7, -4, 10, -6, 5, -9, 3];

// The visa page: every stamp so far in a three-across grid, and empty dashed rings for those to come.
export function VisaPage({ stamps, landing = null, lang, slots = 9, children = null }) {
  const cells = [...stamps];
  const empty = Math.max(0, slots - cells.length - (landing ? 1 : 0));
  return (
    <div className="relative overflow-hidden rounded-md p-4" style={{ background: "linear-gradient(170deg, #FBF6E8, #F2EAD3)", boxShadow: "inset 0 0 0 1px rgba(27,47,94,0.15)" }}>
      <p className="relative mb-1.5 font-news text-label font-extrabold uppercase tracking-[0.18em]" style={{ color: "#1B2F5E" }}>
        {t("visaPageTitle", lang)}
      </p>
      <ul className="relative grid grid-cols-3 gap-1" aria-label={t("visaPageTitle", lang)}>
        {cells.map((stamp, i) => (
          <li key={stamp.id} className="flex min-h-[100px] items-center justify-center" aria-label={stampLabel(stamp, lang)}>
            <InkStamp stamp={stamp} rot={TILT[i % TILT.length]} lang={lang} size={78} />
          </li>
        ))}
        {landing && (
          <li className="relative flex min-h-[100px] items-center justify-center" aria-label={t(landing.words, lang)}>
            <span className="motion-safe:animate-[ink-land_1.6s_ease-out_forwards]">
              <InkStamp stamp={landing} rot={TILT[cells.length % TILT.length]} fresh lang={lang} size={82} />
            </span>
            <StampTool />
          </li>
        )}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty-${i}`} aria-hidden="true" className="flex min-h-[100px] items-center justify-center">
            {landing && i === empty - 1 ? <InkPad /> : <span className="h-[70px] w-[70px] rounded-full border-2 border-dashed border-dash" />}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

// The wooden stamp: lifts in, comes down with a thunk, lifts away. Not drawn at all without motion. It is the owner's
// rubber stamp (public/models/ministry-props.mjs, `rubber-stamp`), pictured side on by `npm run model:pictures -- stamp`
// (owner, 2026-12-01); the drawn blocks stand in if the picture cannot be had. The picture is raised so its rubber comes
// down where the blocks' did, on the mark.
const STAMP_PICTURE = "/ministry/rubber-stamp.png";
function StampTool() {
  const [missing, setMissing] = useState(false);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 hidden w-[120px] -translate-x-1/2 motion-safe:block motion-safe:animate-[stamp-tool_1.6s_ease-in-out_both]">
      {missing ? (
        <>
          <span className="mx-auto block h-[62px] w-[50px] rounded-t-[24px] rounded-b-[10px]" style={{ background: "linear-gradient(90deg, #7B4B2A, #A8724A 45%, #6B3E21)", boxShadow: "inset 0 -6px 0 rgba(0,0,0,0.2)" }} />
          <span className="mx-auto block h-5 w-[110px] rounded-md" style={{ background: "linear-gradient(#A8724A, #6B3E21)" }} />
          <span className="mx-auto block h-2.5 w-[100px] rounded-b" style={{ background: "#3B2A2A" }} />
        </>
      ) : (
        <img src={STAMP_PICTURE} alt="" width={120} height={144} loading="eager" decoding="async" onError={() => setMissing(true)} className="block h-auto w-full" style={{ marginTop: -47, filter: "drop-shadow(0 8px 6px rgba(31,27,77,0.22))" }} />
      )}
    </span>
  );
}

// The stamp's ink pad, on the page's last empty place while a stamp lands (owner, 2026-12-01): the owner's ink pad
// (public/models/ministry-props.mjs, `ink-pad`), its lid opening as the stamp comes in (owner, 2026-12-01). The picture
// is a strip of eight frames, closed to open, from the model's own hinge (`npm run model:pictures -- props`), stepped
// through and left open. Only on a place no stamp has, so it never covers one; with no empty place left it is not
// shown. Without motion, or if the picture cannot be had, the place's dashed ring as before.
const PAD_PICTURE = "/ministry/ink-pad.png";
const PAD_FRAMES = 8;
function InkPad() {
  const [missing, setMissing] = useState(false);
  const ring = <span className="h-[70px] w-[70px] rounded-full border-2 border-dashed border-dash" />;
  if (missing) return ring;
  return (
    <>
      <span className="contents motion-safe:hidden">{ring}</span>
      <span data-testid="visa-ink-pad" className="hidden h-[74px] w-[84px] overflow-hidden motion-safe:block motion-safe:animate-[pad-in_0.3s_ease-out_both]" style={{ filter: "drop-shadow(0 6px 5px rgba(31,27,77,0.2))" }}>
        <img
          src={PAD_PICTURE}
          alt=""
          width={84 * PAD_FRAMES}
          height={74}
          loading="eager"
          decoding="async"
          onError={() => setMissing(true)}
          className="block h-[74px] max-w-none motion-safe:animate-[pad-open_0.4s_steps(8,jump-none)_0.15s_both]"
          style={{ width: 84 * PAD_FRAMES }}
        />
      </span>
    </>
  );
}

// --- The device's own note of what it has shown (src/lib/device-stores.js) ---

export const SEEN_KEY = "puttlandia_ministry_seen_v1";
function readSeen() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) || "null");
    if (!raw || typeof raw !== "object") return null;
    return { day: /^\d{4}-\d{2}-\d{2}$/.test(raw.day) ? raw.day : "", stamps: Array.isArray(raw.stamps) ? raw.stamps.filter((s) => typeof s === "string").slice(0, 200) : [] };
  } catch {
    return null;
  }
}
function writeSeen(seen) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    // Private browsing or a full store: the moments simply show again.
  }
}

// --- The stamp moment ---

// Whether a stamp is landing just now: the slip waits for it, so two papers are never handed over at once.
let stampOpen = false;
const stampListeners = new Set();
export function setStampOpen(value) {
  stampOpen = value;
  for (const listener of stampListeners) listener();
}
export function useStampOpen() {
  return useSyncExternalStore(
    (listener) => {
      stampListeners.add(listener);
      return () => stampListeners.delete(listener);
    },
    () => stampOpen,
    () => false
  );
}

// Where a moment may interrupt: never mid-round or mid-hole.
const QUIET = /^\/(play|builder|surveyor|login|register|mfa|forgot-password|reset-password)/;

export function StampMoment() {
  const { lang } = useSettings();
  const state = useMinistryState();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const stamps = useMemo(() => stampsOf(state, { defs: defsFor(state.quests, dayKey()) }), [state]);
  const [landing, setLanding] = useState(null);
  const wide = useWideScreen();
  useTypewriter();
  useKeyframes();

  // A stamp waits for a scene to finish: one landing as a choice is made would cover the reply to it (the Volume Two
  // read-through, 2026-11-24: RACE RESUMED came down over the duckling's reply). Any visit under way holds it.
  const busy = useVisitRunning("");
  useEffect(() => {
    if (landing || busy || QUIET.test(path) || !isPlaying(state)) return;
    const seen = readSeen();
    // A device new to the moments (or a passport just brought in) takes what it already has as seen, quietly.
    if (!seen) {
      writeSeen({ day: "", stamps: stamps.map((s) => s.id) });
      return;
    }
    const fresh = stamps.find((s) => !seen.stamps.includes(s.id));
    if (fresh) {
      setStampOpen(true);
      setLanding(fresh);
    }
  }, [stamps, path, landing, state, busy]);

  const close = () => {
    const seen = readSeen() || { day: "", stamps: [] };
    writeSeen({ ...seen, stamps: [...new Set([...seen.stamps, landing.id])] });
    setLanding(null);
    setStampOpen(false);
  };
  if (!landing) return null;
  const before = stamps.filter((s) => s.id !== landing.id && (readSeen()?.stamps || []).includes(s.id));
  const line = landing.id.startsWith("kindred:") ? tf("stampLine_kindred", lang, { name: landing.sub }) : t(`stampLine_${landing.id.replace(/^mark:/, "").replace(/[^a-z0-9]+/gi, "_")}`, lang);
  const passport = (
    <div className="rounded-tile p-2.5" style={{ background: "radial-gradient(circle at 30% 20%, #2A4580, #1B2F5E 70%)", boxShadow: "0 8px 0 #0F1D3E, 0 14px 24px rgba(15,29,62,0.35)" }}>
      <VisaPage stamps={before} landing={landing} lang={lang} />
    </div>
  );
  // On a computer (C17, approved 2026-11-16): the passport up close, the stamp's line and its key beside each other
  // underneath. Centred with inset-0 and m-auto (DeskStage), so the stamp's shake does not move it off centre.
  if (wide) {
    return (
      <DeskStage
        onClose={close}
        title={t("visaPageTitle", lang)}
        lang={lang}
        testid="moment-stamp"
        width={560}
        className="motion-safe:animate-[stamp-shake_1.6s_ease-out_both]"
        keys={
          <div className="flex items-center gap-4">
            <p className="flex-1 rounded-card bg-paper px-4 py-3 font-news text-name font-extrabold leading-tight shadow-lip motion-safe:animate-[knack-in_0.4s_1.4s_ease-out_forwards]">{line}</p>
            <button type="button" data-autofocus onClick={close} className="btn btn-primary mb-1.5 w-[180px] shrink-0">
              {t("stampOk", lang)}
            </button>
          </div>
        }
      >
        {passport}
      </DeskStage>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          data-testid="moment-stamp"
          aria-describedby={undefined}
          className="fixed inset-x-3 top-1/2 z-dialog mx-auto flex max-w-[420px] -translate-y-1/2 flex-col gap-4 outline-none motion-safe:animate-[stamp-shake_1.6s_ease-out_both]"
        >
          <Dialog.Title className="sr-only">{t("visaPageTitle", lang)}</Dialog.Title>
          {passport}
          <div className="flex flex-col gap-1 rounded-card bg-paper px-4 py-3 shadow-lip motion-safe:animate-[knack-in_0.4s_1.4s_ease-out_forwards]">
            <p className="font-news text-name font-extrabold leading-tight">{line}</p>
          </div>
          <Dialog.Close className="btn btn-primary mb-1" data-autofocus>
            {t("stampOk", lang)}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// --- While You Were Out ---

// Where the slip may be handed over: the town, the map, the cottage, the menu. Never mid-hole.
const SLIP_PLACES = /^\/(town|world|home|district|$)/;

export function WhileYouWereOut() {
  const { lang } = useSettings();
  const state = useMinistryState();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [slip, setSlip] = useState(null);
  const stamping = useStampOpen();
  const wide = useWideScreen();
  useTypewriter();
  useKeyframes();

  useEffect(() => {
    if (slip || stamping || stampOpen || !SLIP_PLACES.test(path) || !isPlaying(state)) return;
    const today = dayKey();
    const seen = readSeen();
    if (seen?.day === today) return;
    // The day is noted first, so the slip is handed over once whatever happens next.
    writeSeen({ stamps: seen?.stamps || stampsOf(state, { defs: defsFor(state.quests, today) }).map((s) => s.id), day: today });
    const gnomes = dayOf(state, { today, from: placesOpenTo(worldState(getWorldProgress(), { papers: papersOf(getSave()) })) });
    const out = seen?.day ? whileOut(state, { since: seen.day, today, seed: getSave()?.device || "", gnomes, waiting: questLetters(state) }) : null;
    if (out) setSlip(out);
  }, [path, state, slip, stamping]);

  if (!slip) return null;
  const ticked = new Set(slip.lines.map((line) => line.tick));
  if (ticked.has("visit")) ticked.add("callAgain");
  const words = (line) => {
    const args = { ...line.args };
    if (args.person) args.person = personName(args.person, lang);
    if (args.plant) args.plant = t(`plant_${args.plant}`, lang).toLowerCase();
    if (args.place) args.place = args.place === PUTTINGTON ? t("censusPuttington", lang) : provinceShortName(args.place) || args.place;
    return tf(line.key, lang, args);
  };
  // The slip itself; its title is the dialog's title (a heading of the stage on a computer).
  const slipPaper = (Heading) => (
          <div className="relative flex -rotate-[1.8deg] flex-col gap-2.5 px-[18px] pb-[18px] pt-[22px] text-ink" style={{ background: "linear-gradient(#F9CED6, #F7C6CF)", boxShadow: "0 10px 22px rgba(31,27,77,0.35)" }}>
            <span aria-hidden="true" className="absolute inset-x-1.5 top-1.5 flex justify-between">
              {Array.from({ length: 24 }, (_, i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-paper" />
              ))}
            </span>
            <div className="border-b-2 border-ink pb-1.5 text-center">
              <p className="text-[11px] font-bold tracking-[0.18em]" style={TYPE}>
                {t("slipImportant", lang)}
              </p>
              <Heading className="font-news text-page font-extrabold italic leading-none">{t("slipTitle", lang)}</Heading>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-[12.5px] font-bold" style={TYPE}>
              <span>
                {t("slipFor", lang).toUpperCase()} <span className="border-b border-ink px-1.5 font-hand text-head text-pen">{t("slipForYou", lang)}</span>
              </span>
              <span>
                {t("slipAway", lang).toUpperCase()} <span className="font-hand text-head text-pen">{tf(slip.away > 1 ? "slipDays" : "slipDay", lang, { n: slip.away })}</span>
              </span>
            </div>
            <ul aria-hidden="true" className="grid grid-cols-2 gap-x-2 gap-y-1.5 border-y border-ink/40 py-2">
              {SLIP_TICKS.map((tick) => (
                <li key={tick} className="flex items-center gap-1.5 text-[12.5px] font-bold" style={TYPE}>
                  <span className="flex h-[15px] w-[15px] shrink-0 items-center justify-center border-[1.5px] border-ink">
                    {ticked.has(tick) && (
                      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M2 8l4 4 9-11" stroke={COLOR.pen} strokeWidth="2.4" fill="none" strokeLinecap="round" />
                      </svg>
                    )}
                  </span>
                  {t(`slipTick_${tick}`, lang)}
                </li>
              ))}
            </ul>
            <div className="flex flex-col">
              <span className="text-[11px] font-bold tracking-[0.14em]" style={TYPE}>
                {t("slipMessage", lang).toUpperCase()}
              </span>
              <ul
                id="slip-message"
                className="font-hand text-key font-bold leading-[32px] text-pen"
                style={{ background: "repeating-linear-gradient(transparent 0 31px, rgba(31,27,77,0.35) 31px 32px)" }}
              >
                {slip.lines.map((line) => (
                  <li key={line.key}>{words(line)}</li>
                ))}
              </ul>
            </div>
            <p className={cn("text-[11px] font-bold")} style={TYPE}>
              {t("slipTakenBy", lang).toUpperCase()} <span className="font-hand text-head text-pen">{t("slipClerk", lang)}</span>
            </p>
          </div>
  );
  // On a computer (C17, approved 2026-11-16): the slip on its own, its key underneath.
  if (wide) {
    return (
      <DeskStage
        onClose={() => setSlip(null)}
        title={t("slipTitle", lang)}
        lang={lang}
        testid="moment-slip"
        width={560}
        describedBy="slip-message"
        className="motion-safe:animate-[slip-in_0.45s_ease-out_forwards]"
        keys={
          <button type="button" data-autofocus onClick={() => setSlip(null)} className="btn btn-primary mb-1">
            {t("slipOk", lang)}
          </button>
        }
      >
        {slipPaper("h2")}
      </DeskStage>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(open) => !open && setSlip(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          data-testid="moment-slip"
          aria-describedby="slip-message"
          className="fixed inset-x-4 top-[max(5rem,calc(env(safe-area-inset-top)+3rem))] z-dialog mx-auto flex max-w-[400px] flex-col gap-5 outline-none motion-safe:animate-[slip-in_0.45s_ease-out_forwards]"
        >
          {slipPaper(Dialog.Title)}
          <Dialog.Close className="btn btn-primary mb-1" data-autofocus>
            {t("slipOk", lang)}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
