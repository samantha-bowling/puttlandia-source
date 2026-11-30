import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { papersOf } from "@/lib/papers";
import { focusMain } from "@/rpg/ui/focus";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DeskCard, useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";
import { dayKey } from "@/lib/clock";
import { reportFacts } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { placesOpenTo } from "@/lib/places";
import { getSave, updateSave } from "@/lib/player-store";
import { dayClaimed, withClaim, withDayClaims } from "@/lib/save";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { provinceShortName, worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { setOfferSource } from "@/dialogue/offers";
import { onFact } from "@/lib/facts";
import { getSettings } from "@/lib/settings";
import { getWorldProgress } from "@/lib/world-store";
import { setGazetteNotices } from "@/lib/gazette-notices";
import { CAST, COUNT_CLAIMS, count, dayOf, foundToday, gazetteLine, gnomesOf, placedFor, RANGER, rangerOffer, registerOf } from "@/rpg/pastimes/gnomes";
import { Said } from "@/design/scene";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { trackOf } from "@/rpg/tracks";
import { TYPE, useTypewriter } from "@/rpg/ui/Deliveries";
import { COLOR } from "@/design/tokens";

// The gnome census's screens (docs/design/m5-pastimes.md 4; the canvas's Gnome boards): the clipboard that comes up
// when a gnome is tapped (the tally counter, the index card), Form G-1 for today, and the register's card-index drawer.
// GnomeHost is an app.overlay piece: it stands the day's gnomes out in the world and hears their taps; it draws
// nothing until one is tapped or the form is opened.

export const SOURCE = "rpg-gnomes";

const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };
const PEN = COLOR.pen;
const STAMP = "#5B4BB0";
const INK = "#3D3A63";
const CARD = "#FFF8E7";
const LILAC = "#F4F0FF";
const TABS = [COLOR.tint.lilac, COLOR.tint.mint, COLOR.tint.sky, COLOR.tint.butter, COLOR.tint.blush, "#E4DCC6"];

// What is open: null, or { view: "card" | "form" | "register" | "entry", gnome, tap }.
let showing = null;
const listeners = new Set();
function setShowing(next) {
  showing = next;
  listeners.forEach((listener) => listener());
}
// For the Docket and the Census Book: today's form, or the register.
export const openGnomeForm = () => setShowing({ view: "form" });
export const openGnomeRegister = () => setShowing({ view: "register" });
function useShowing() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => showing,
    () => null
  );
}

const nameOf = (id, lang) => t(`gnomeName_${id}`, lang);
const placeName = (place, lang) => (place === PUTTINGTON ? t("censusPuttington", lang) : provinceShortName(place) || place);
// "20 Nov": the clerk's short date (the game writes in British English).
const dateOf = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// The counter's last wheel rolling over, and the stamp coming down (kept here, as Moments.jsx keeps its own).
const KEYFRAMES = `
@keyframes gnome-roll { from { transform: translateY(-14px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes gnome-stamp { 0% { transform: rotate(-12deg) scale(1.6); opacity: 0 } 60% { transform: rotate(-12deg) scale(0.94); opacity: 1 } 100% { transform: rotate(-12deg) scale(1); opacity: 1 } }
`;
let styled = false;
function useKeyframes() {
  useEffect(() => {
    if (styled || typeof document === "undefined") return;
    styled = true;
    const style = document.createElement("style");
    style.dataset.ministry = "gnomes";
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}

// Today's gnomes for this player, from the provinces they can reach.
function useGnomeDay(state) {
  const progress = useWorldProgress();
  const today = dayKey();
  const from = useMemo(() => placesOpenTo(worldState(progress, { papers: papersOf(getSave()) })), [progress]);
  const day = useMemo(() => dayOf(state, { today, from }), [state, today, from]);
  return { today, from, day };
}

// Count a tapped gnome: the record, the coins (day claims and the first registration), the facts, the click.
// Returns what the clipboard shows, or null.
export function countGnome(gnome, { today, from }) {
  let out = null;
  updateState((state) => {
    const here = dayOf(state, { today, from }).find((g) => g.gnome === gnome);
    const save = getSave();
    out = here ? count(state, { today, gnome, place: here.place, from, claimed: (source) => dayClaimed(save, source, today) }) : null;
    return out && !out.again ? out.state : state;
  });
  if (!out) return null;
  if (!out.again) {
    const chosen = out.claims;
    let paid = [];
    let registered = null;
    updateSave((save) => {
      const written = withDayClaims(save, chosen.map(([source, coins]) => [source, today, coins]), [COUNT_CLAIMS]);
      paid = written.paid.map(([source, , coins]) => [source, coins]);
      registered = out.register && !(out.register[0] in (save.claimed || {})) ? out.register : null;
      return registered ? withClaim(written.save, registered[0], registered[1]) : written.save;
    });
    // The clipboard says what was paid.
    out = { ...out, claims: paid, register: registered || (out.register ? [out.register[0], 0] : null) };
    reportFacts(out.facts);
  }
  soundFX.playClicker();
  buzz(BUZZ.click);
  return out;
}

// What the Ranger has said today on this device ({ day, said: [offer ids], hint: gnome id }), so he hints once a day
// and the form can show his hint after he has given it.
// Kept under the game's prefix so "Delete my data" and sign-out clear it (src/lib/device-stores.js).
export const RANGER_KEY = "puttlandia_ministry_gnome_ranger_v1";
function readRanger(today) {
  try {
    localStorage.removeItem("ministry_gnome_ranger_v1"); // its key before 2026-11-17, outside the prefix
    const kept = JSON.parse(localStorage.getItem(RANGER_KEY) || "null");
    return kept?.day === today && Array.isArray(kept.said) ? kept : { day: today, said: [], hint: null };
  } catch {
    return { day: today, said: [], hint: null };
  }
}
function writeRanger(kept) {
  try {
    localStorage.setItem(RANGER_KEY, JSON.stringify(kept));
  } catch {
    // A full or private store: he may hint again today.
  }
}
const fromNow = () => placesOpenTo(worldState(getWorldProgress(), { papers: papersOf(getSave()) }));

// The Ranger's offer, in words (src/dialogue/offers.js asks at the moment he is tapped).
function rangerOffers() {
  const today = dayKey();
  const lang = getSettings().lang;
  const offer = rangerOffer(getState(), { today, from: fromNow(), said: readRanger(today).said });
  if (!offer) return [];
  const args = offer.key === "gnomeRangerHint" ? { prop: t(offer.args.prop, lang), near: t(offer.args.near, lang) } : {};
  return [{ id: offer.id, to: offer.to, text: tf(offer.key, lang, args) }];
}

export function GnomeHost() {
  const state = useMinistryState();
  const { lang } = useSettings();
  const { today, from, day } = useGnomeDay(state);
  const open = useShowing();
  const wide = useWideScreen();
  const keen = trackOf(state.ledger, "keenEye").step;
  useTypewriter();
  useKeyframes();

  // The day's gnomes stand out in the world; counted ones stay (tapping one again opens its card).
  const placed = useMemo(() => placedFor(day, keen), [day, keen]);
  useEffect(() => {
    setPlaced(SOURCE, placed);
  }, [placed]);
  useEffect(() => () => setPlaced(SOURCE, []), []);

  // The Ranger's hint and his first-day line, and noting when he has said one.
  useEffect(() => {
    const stopOffers = setOfferSource("rpg-gnomes", rangerOffers);
    // The mystery in the player's own Gazette, now and then (one line a day at most, placed by the paper).
    const stopNotices = setGazetteNotices("rpg-gnomes", ({ day }) => {
      const line = gazetteLine(getState(), day);
      return line ? [{ id: line.id, kind: "line", text: t(line.key, getSettings().lang) }] : [];
    });
    const stopFacts = onFact((fact) => {
      const offer = fact?.data?.offer;
      if (fact.kind !== "town.talked" || typeof offer !== "string" || !offer.startsWith("gnome-")) return;
      const today = dayKey();
      const kept = readRanger(today);
      if (kept.said.includes(offer)) return;
      const hinted = offer.startsWith("gnome-hint:") ? rangerOffer(getState(), { today, from: fromNow(), said: kept.said })?.gnome || null : kept.hint;
      writeRanger({ day: today, said: [...kept.said, offer], hint: hinted });
    });
    return () => {
      stopOffers();
      stopNotices();
      stopFacts();
    };
  }, []);

  const ctx = useRef({ today, from });
  ctx.current = { today, from };
  useEffect(
    () =>
      onPlacedTap((id, source) => {
        if (source !== SOURCE) return;
        const tap = countGnome(id, ctx.current);
        if (tap) setShowing({ view: "card", gnome: id, tap });
      }),
    []
  );

  if (!open) return null;
  const close = () => setShowing(null);
  if (wide) return <GnomeDesk open={open} day={day} state={state} today={today} close={close} lang={lang} />;
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.72)" }} />
        <Dialog.Content
          data-testid="gnome-census"
          aria-describedby={undefined}
          // A gnome just counted opens on "File it", not Close (final review B-04).
          onOpenAutoFocus={focusMain}
          className="fixed inset-x-0 top-0 bottom-0 z-dialog mx-auto flex max-w-[460px] flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink outline-none"
        >
          <div className="flex items-center gap-3">
            <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-[0_4px_0_#E4DCC6]">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
            <Header open={open} day={day} state={state} today={today} lang={lang} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pt-4">
            {open.view === "card" && <Tapped open={open} state={state} lang={lang} />}
            {open.view === "form" && (
              <>
                <FormG1 day={day} state={state} today={today} lang={lang} />
                <RangerHint day={day} today={today} lang={lang} />
              </>
            )}
            {open.view === "register" && <Register state={state} lang={lang} onPick={(gnome) => setShowing({ view: "entry", gnome })} />}
            {open.view === "entry" && <IndexCard id={open.gnome} card={gnomesOf(state).reg[open.gnome]} lang={lang} />}
          </div>
          <div className="grid gap-2.5 pt-3">
            {open.view === "card" && (
              <>
                <BigButton onClick={close} autoFocus>{t("gnomeFileIt", lang)}</BigButton>
                <SmallButton onClick={() => setShowing({ view: "form" })}>{t("gnomeTodaysForm", lang)}</SmallButton>
              </>
            )}
            {open.view === "form" && <SmallButton onClick={() => setShowing({ view: "register" })}>{t("gnomeRegister", lang)}</SmallButton>}
            {open.view === "entry" && <SmallButton onClick={() => setShowing({ view: "register" })}>{t("gnomeBack", lang)}</SmallButton>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// On a computer (reconciliation C17): the same objects on the scrim, side by side. Form G-1 and the register's card
// drawer sit together, and a card picked from the drawer shows beside it; a gnome just tapped is its index card on the
// left, the clicker, the line and the keys on the right.
function GnomeDesk({ open, day, state, today, close, lang }) {
  const drawer = (
    <div className="max-h-[68vh] overflow-y-auto pr-1">
      <Register state={state} lang={lang} onPick={(gnome) => setShowing({ view: "entry", gnome })} />
    </div>
  );
  const head = <Header open={open} day={day} state={state} today={today} lang={lang} plain />;
  let left;
  let right;
  if (open.view === "card") {
    left = <Tapped open={open} state={state} lang={lang} part="card" />;
    right = (
      <>
        <div className="pr-14">{head}</div>
        <Tapped open={open} state={state} lang={lang} part="count" />
        <div className="mt-2 grid gap-2.5">
          <BigButton onClick={close} autoFocus>{t("gnomeFileIt", lang)}</BigButton>
          <SmallButton onClick={() => setShowing({ view: "form" })}>{t("gnomeTodaysForm", lang)}</SmallButton>
        </div>
      </>
    );
  } else {
    const entry = open.view === "entry";
    left = entry ? (
      <div className="flex flex-col gap-4">
        <Header open={{ view: "form" }} day={day} state={state} today={today} lang={lang} plain />
        <IndexCard id={open.gnome} card={gnomesOf(state).reg[open.gnome]} lang={lang} tilt />
        <SmallButton onClick={() => setShowing({ view: "form" })}>{t("gnomeTodaysForm", lang)}</SmallButton>
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <Header open={{ view: "form" }} day={day} state={state} today={today} lang={lang} plain />
        <FormG1 day={day} state={state} today={today} lang={lang} />
        <RangerHint day={day} today={today} lang={lang} />
      </div>
    );
    right = (
      <>
        <div className="pr-14">
          <Header open={{ view: "register" }} day={day} state={state} today={today} lang={lang} plain />
        </div>
        {drawer}
      </>
    );
  }
  return (
    <DeskCard
      onClose={close}
      title={open.view === "card" ? t("gnomeToday", lang) : t("gnomeRegister", lang)}
      lang={lang}
      testid="gnome-census"
      // A gnome just counted is one beat (counted, paid, file it): the count, the pay and the keys stay together,
      // centred beside the index card, rather than the keys pinned to the foot of the column.
      rightClassName={open.view === "card" ? "justify-center" : undefined}
      // The clipboard and the keys keep a clear gap between them (the owner).
      className={cn("w-[min(1080px,94vw)] grid-cols-2", open.view === "card" && "w-[min(1140px,96vw)] grid-cols-[1.15fr_1fr] gap-x-20")}
      scrimStyle={{ background: "rgba(31,27,77,0.72)" }}
      left={left}
      right={right}
    />
  );
}

function Header({ open, day, state, today, lang, plain = false }) {
  const Title = plain ? "div" : Dialog.Title;
  if (open.view === "register" || open.view === "entry") {
    const n = registerOf(state).length;
    return (
      <Title className="flex flex-col text-white">
        <span className="text-fine font-extrabold uppercase tracking-[1.4px] text-white/80" style={NEWS}>
          {t("gnomeRegisterHead", lang)}
        </span>
        <span className="font-display text-key font-bold leading-tight">{tf("gnomeRegisterCount", lang, { n, total: CAST.length })}</span>
      </Title>
    );
  }
  const counted = foundToday(state, today).filter((id) => day.some((g) => g.gnome === id)).length;
  if (open.view === "form") {
    return <Title className="self-start rounded-full bg-[#FFF8E7] px-3.5 py-1.5 text-[14px] font-extrabold">{tf("gnomeCountOf", lang, { n: counted, total: day.length })}</Title>;
  }
  const at = day.find((g) => g.gnome === open.gnome);
  return <Title className="text-[14px] font-extrabold text-white">{at ? tf("gnomeAt", lang, { place: placeName(at.place, lang) }) : t("gnomeToday", lang)}</Title>;
}

// A gnome just tapped: the counter clicks over, and its card, stamped if it is new. On a computer the card and the
// count are drawn apart (`part`: "card" on the left, "count" on the right).
function Tapped({ open, state, lang, part }) {
  const { tap, gnome } = open;
  const card = gnomesOf(state).reg[gnome] || tap.card;
  const n = tap.again ? foundToday(state, dayKey()).length : tap.n;
  const board = (wide) => (
    <CensusBoard n={n} lang={lang} wide={wide}>
      <IndexCard id={gnome} card={card} stamped={tap.fresh} lang={lang} tilt />
    </CensusBoard>
  );
  const line = (
    <p className="m-0 text-title font-bold leading-none text-white" style={HAND}>
      {tap.again ? t("gnomeAgainLine", lang) : tf("gnomeClick", lang, { n })}
    </p>
  );
  const pay = !tap.again && (
    <p className="m-0 rounded-tile bg-[#FFF8E7] px-3.5 py-2.5 text-read font-extrabold text-turf-dark shadow-[0_4px_0_#E4DCC6]" role="status">
      {tap.fresh ? tf("gnomeNewLine", lang, { coins: tap.register[1], count: tap.claims[0]?.[1] || 0 }) : tf("gnomeCountLine", lang, { coins: tap.claims[0]?.[1] || 0 })}
    </p>
  );
  if (part === "card") return board(true);
  if (part === "count") {
    return (
      <div className="flex flex-col gap-4">
        {line}
        {pay}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="mt-1">{line}</div>
      <div className="mt-8">{board(false)}</div>
      {pay}
    </div>
  );
}

// The chrome hand clicker, its four wheels showing `n`.
function TallyCounter({ n, lang, size = 132 }) {
  const digits = String(Math.max(0, Math.min(9999, n))).padStart(4, "0").split("");
  // A real chrome hand clicker (m5 4.1): the plunger the thumb presses, the polished case, four rolling number wheels
  // in their window, and the finger ring, with its shadow on the board it is clipped to.
  return (
    <svg width={size} height={size * (170 / 150)} viewBox="0 0 150 170" role="img" aria-label={tf("gnomeCounter", lang, { n })} className="flex-none overflow-visible">
      <defs>
        <radialGradient id="gnome-chrome" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.45" stopColor="#D5DAE2" />
          <stop offset="1" stopColor="#8A91A0" />
        </radialGradient>
        <linearGradient id="gnome-plunger" x1="0" x2="1">
          <stop offset="0" stopColor="#9AA1AE" />
          <stop offset="0.5" stopColor="#F4F6F9" />
          <stop offset="1" stopColor="#8E95A3" />
        </linearGradient>
      </defs>
      <ellipse cx="78" cy="160" rx="52" ry="7" fill="rgba(31,27,77,0.3)" />
      <rect x="64" y="2" width="22" height="26" rx="5" fill="url(#gnome-plunger)" stroke="#6E7480" strokeWidth="1.5" />
      <circle cx="75" cy="88" r="62" fill="url(#gnome-chrome)" stroke="#6E7480" strokeWidth="2" />
      <circle cx="75" cy="88" r="50" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2" />
      <path d="M118 128 q 26 18 4 34 q -16 8 -22 -14" fill="none" stroke="url(#gnome-plunger)" strokeWidth="9" strokeLinecap="round" />
      <path d="M118 128 q 26 18 4 34 q -16 8 -22 -14" fill="none" stroke="#6E7480" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="27" y="70" width="96" height="34" rx="5" fill="#1F1B4D" stroke={COLOR.inkDeep} strokeWidth="2" />
      {digits.map((d, i) => (
        <g key={i}>
          <rect x={31 + i * 23} y="74" width="20" height="26" rx="2" fill="#2E2A63" />
          <text x={35 + i * 23} y="95" fontFamily="Courier Prime, monospace" fontSize="24" fontWeight="700" fill="#FFFFFF" className={i === 3 ? "motion-safe:animate-[gnome-roll_.25s_ease-out]" : undefined}>
            {d}
          </text>
        </g>
      ))}
      <rect x="27" y="70" width="96" height="10" rx="5" fill="#FFFFFF" opacity="0.12" />
    </svg>
  );
}

// The census board (m5 4.1, "clipped to the board"): the same wooden clipboard as Form G-1's, its steel clip, the
// tally counter clipped to its top corner, and the gnome's index card on it.
function CensusBoard({ n, lang, children, wide = false }) {
  return (
    <div className={cn("relative rounded-2xl shadow-[0_10px_24px_rgba(31,27,77,0.35)]", wide ? "px-7 pb-16 pt-24" : "px-3 pb-6 pt-16")} style={{ background: "#B98A4E" }}>
      <span aria-hidden="true" className={cn("absolute left-[34%] -translate-x-1/2 rounded-[8px_8px_4px_4px] border-2 border-[#6E7480] bg-[#C7CCD4]", wide ? "-top-3 h-[44px] w-[180px]" : "-top-2.5 h-[34px] w-[120px]")} />
      <div className={cn("absolute", wide ? "-top-14 right-5" : "-top-10 right-2")}>
        <TallyCounter n={n} lang={lang} size={wide ? 132 : 96} />
      </div>
      {children}
    </div>
  );
}

// A gnome's index card: the pencil sketch, its pose, first day, sightings, where last seen, the blank "Moved by",
// the Ministry's note, and the REGISTERED stamp the first time.
function IndexCard({ id, card, stamped = false, tilt = false, lang }) {
  if (!card) return null;
  const name = nameOf(id, lang);
  const rows = [
    ["gnomeCardPose", t(`gnomePose_${id}`, lang)],
    ["gnomeCardFirst", dateOf(card.first)],
    ["gnomeCardSeen", card.seen === 1 ? t("gnomeSeenOnce", lang) : tf("gnomeSeenTimes", lang, { n: card.seen })],
    ...(card.last ? [["gnomeCardLast", placeName(card.last, lang)]] : []),
  ];
  return (
    <article
      className="relative rounded px-3.5 pb-3 pt-2.5 shadow-[0_8px_18px_rgba(31,27,77,0.35)]"
      style={{ background: CARD, backgroundImage: "repeating-linear-gradient(0deg, transparent 0 25px, #CFE0F4 25px 26px)", backgroundPosition: "0 44px", transform: tilt ? "rotate(-2deg)" : undefined }}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-9 border-t-2 border-pop-deep" />
      <h2 className="mb-2.5 text-name font-bold uppercase" style={TYPE}>
        {name}
      </h2>
      <div className="flex gap-3">
        <span className="flex-none border border-[#E4DCC6] bg-white p-1">
          <GnomeSketch id={id} name={name} lang={lang} />
        </span>
        <dl className="grid content-start gap-x-2 gap-y-0.5 text-note" style={{ gridTemplateColumns: "auto 1fr" }}>
          {rows.map(([key, value]) => (
            <Row key={key} label={t(key, lang)} value={value} />
          ))}
          <Row label={t("gnomeMovedBy", lang)} value={t("gnomeMovedByScrawl", lang)} struck />
        </dl>
      </div>
      {/* The note, and beside it the stamp, as a clerk would put it: never over what the card says. */}
      <div className="mt-2.5 flex items-center gap-3">
        <p className="m-0 flex-1 text-note font-bold leading-snug" style={TYPE}>
          {t(`gnomeNote_${id}`, lang)}
        </p>
        {stamped && (
          <span className="pointer-events-none flex-none border-[3px] px-2 py-0.5 text-read font-bold tracking-[2px] motion-safe:animate-[gnome-stamp_.35s_ease-out]" style={{ ...TYPE, color: STAMP, borderColor: STAMP, transform: "rotate(-12deg)" }}>
            {t("gnomeRegistered", lang)}
          </span>
        )}
      </div>
    </article>
  );
}

function Row({ label, value, struck = false }) {
  return (
    <>
      <dt className="font-bold" style={{ ...TYPE, color: INK }}>
        {label}
      </dt>
      <dd className="m-0 text-name leading-none" style={{ ...HAND, color: struck ? "#8A84AE" : PEN, textDecoration: struck ? "line-through" : undefined }}>
        {value}
      </dd>
    </>
  );
}

// The gnome's likeness, pasted on its card like a snapshot: a picture of the very gnome standing in the town, in its own
// pose and coat (public/gnomes, rendered from the owner's model by `npm run model:pictures`; 2026-11-22).
function GnomeSketch({ id, name, lang }) {
  return <img src={`/gnomes/${CAST.includes(id) ? id : CAST[0]}.webp`} width="70" height="88" alt={tf("gnomeSketch", lang, { name })} loading="lazy" draggable={false} className="block h-[88px] w-[70px] object-contain" />;
}

// Form G-1 for today: one ruled line a gnome, by place (never the spot), its name once counted, and a tick.
function FormG1({ day, state, today, lang }) {
  const found = new Set(foundToday(state, today));
  const complete = day.length > 0 && day.every((g) => found.has(g.gnome));
  const first = !Object.keys(gnomesOf(state).reg).length;
  const cols = { gridTemplateColumns: "1fr 76px 28px" };
  return (
    <div className="relative rounded-2xl px-3 pb-3.5 pt-8 shadow-[0_10px_24px_rgba(31,27,77,0.35)]" style={{ background: "#B98A4E" }}>
      <span aria-hidden="true" className="absolute -top-2.5 left-1/2 h-[34px] w-[120px] -translate-x-1/2 rounded-[8px_8px_4px_4px] border-2 border-[#6E7480] bg-[#C7CCD4]" />
      <article className="relative rounded-sm px-3.5 pb-3.5 pt-3 shadow-[0_1px_2px_rgba(31,27,77,0.2)]" style={{ background: LILAC }}>
        <header className="flex items-end justify-between border-b-[3px] border-double border-ink pb-1.5">
          <span className="flex flex-col">
            <span className="text-[11px] font-extrabold uppercase tracking-[1.4px]" style={NEWS}>
              {t("gnomeFormHead", lang)}
            </span>
            <span className="text-label font-extrabold leading-tight" style={NEWS}>
              {t("gnomeFormTitle", lang)}
            </span>
          </span>
          <span className="text-right text-fine font-bold uppercase" style={TYPE}>
            {t("gnomeFormNo", lang)}
            <br />
            {dateOf(today)}
          </span>
        </header>
        {first && (
          <p className="mt-2 text-[18px] leading-tight" style={{ ...HAND, color: PEN }}>
            {t("gnomeFirstTip", lang)}
          </p>
        )}
        <div className="grid gap-1.5 pb-0.5 pt-1.5 text-[10.5px] font-extrabold uppercase tracking-[1px]" style={{ ...cols, ...NEWS, color: INK }}>
          <span>{t("gnomeWhere", lang)}</span>
          <span>{t("gnomeMovedBy", lang)}</span>
          <span />
        </div>
        <ol className="m-0 list-none p-0">
          {day.map((g, i) => {
            const counted = found.has(g.gnome);
            return (
              <li key={`${g.place}-${i}`} className="grid min-h-10 items-center gap-1.5 border-b border-[#C9C0EA]" style={cols}>
                <span className="flex flex-col">
                  <span className="text-[14px] font-bold" style={TYPE}>
                    {placeName(g.place, lang)}
                  </span>
                  {counted && (
                    <span className="text-[18px] leading-none" style={{ ...HAND, color: PEN }}>
                      {nameOf(g.gnome, lang)}
                    </span>
                  )}
                </span>
                <span aria-hidden="true" className="h-[22px] border-b border-[#3D3A63]" />
                {counted ? (
                  <svg width="22" height="22" viewBox="0 0 22 22" role="img" aria-label={t("gnomeCounted", lang)}>
                    <path d="M4 11 l 5 6 l 10 -13" stroke={PEN} strokeWidth="3" fill="none" strokeLinecap="round" />
                  </svg>
                ) : (
                  <span role="img" aria-label={t("gnomeNotYet", lang)} className="block h-[18px] w-[18px] border-2 border-[#8A84AE]" />
                )}
              </li>
            );
          })}
        </ol>
        <p className="mb-0 mt-2 text-fine" style={{ ...TYPE, color: INK }}>
          {t("gnomeFormFoot", lang)}
        </p>
        {complete && (
          <div className="mt-3 flex items-center justify-between">
            <span className="text-head leading-none" style={{ ...HAND, color: PEN }}>
              {t("gnomeSignedBy", lang)}
            </span>
            <span className="border-[3px] px-2 py-0.5 text-[14px] font-bold uppercase tracking-[1.5px]" style={{ ...TYPE, color: STAMP, borderColor: STAMP, transform: "rotate(-8deg)" }}>
              {t("gnomeReturnComplete", lang)}
            </span>
          </div>
        )}
      </article>
    </div>
  );
}

// The Ranger's hint on the form, once he has given it today and while that gnome is still uncounted.
function RangerHint({ day, today, lang }) {
  const { hint } = readRanger(today);
  const g = hint && day.find((d) => d.gnome === hint && !d.counted);
  if (!g) return null;
  const offer = rangerOffer(getState(), { today, from: fromNow(), said: [] });
  if (!offer || offer.gnome !== g.gnome) return null;
  return (
    <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#FFF8E7] px-3 py-2.5 shadow-[0_4px_0_#E4DCC6]">
      <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-tint-mint font-display text-speech font-bold text-turf-dark">
        {t("gnomeRanger", lang).split(" ").pop()[0]}
      </span>
      <Said who={RANGER} text={tf("gnomeRangerHint", lang, { prop: t(offer.args.prop, lang), near: t(offer.args.near, lang) })} className="m-0 text-read font-bold leading-snug">
        <b>{t("gnomeRanger", lang)}:</b>{" "}
      </Said>
    </div>
  );
}

// The register: a card-index drawer, A to Z tabs, a card a gnome registered; a specimen card before the first.
function Register({ state, lang, onPick }) {
  const cards = registerOf(state, (id) => nameOf(id, lang));
  const [tab, setTab] = useState(null);
  const tabs = t("gnomeTabs", lang).split("|");
  const inTab = (id, i) => {
    const [from, to] = tabs[i].split("-");
    const first = nameOf(id, lang).replace(/^Sir /, "")[0].toUpperCase();
    return first >= from && first <= (to || from);
  };
  const shown = tab == null ? cards : cards.filter((c) => inTab(c.id, tab));
  return (
    <div className="flex flex-col rounded-tile p-3 shadow-[0_6px_0_#7D5A32]" style={{ background: "#A87A45" }}>
      <div className="flex gap-1" role="tablist">
        {tabs.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === i}
            onClick={() => setTab(tab === i ? null : i)}
            className="flex h-[30px] flex-1 items-center justify-center rounded-t-md text-fine font-bold"
            style={{ ...TYPE, background: TABS[i % TABS.length], outline: tab === i ? "2px solid #1F1B4D" : undefined }}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 rounded-b-lg px-2 py-2.5" style={{ background: "#8F6538" }}>
        {!cards.length && (
          <li className="rounded px-3 py-2.5 shadow-[0_2px_3px_rgba(31,27,77,0.2)]" style={{ background: CARD }}>
            <b className="text-read" style={TYPE}>
              {t("gnomeSpecimenName", lang)}
            </b>
            <p className="m-0 text-name leading-tight" style={{ ...HAND, color: PEN }}>
              {t("gnomeSpecimen", lang)}
            </p>
          </li>
        )}
        {shown.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(c.id)} className="flex min-h-12 w-full items-center justify-between rounded border-t-2 border-pop-deep px-3 py-2 text-left shadow-[0_2px_3px_rgba(31,27,77,0.2)]" style={{ background: CARD }}>
              <span className="flex flex-col">
                <b className="text-read uppercase" style={TYPE}>
                  {nameOf(c.id, lang)}
                </b>
                <span className="text-[18px] leading-none" style={{ ...HAND, color: PEN }}>
                  {t(`gnomePose_${c.id}`, lang)}
                </span>
              </span>
              <span className="text-fine font-bold" style={{ ...TYPE, color: INK }}>
                {t("gnomeCardSeen", lang)} {c.seen}
              </span>
            </button>
          </li>
        ))}
        {cards.length > 0 && cards.length < CAST.length && (
          <li className="rounded border-2 border-dashed border-[#B98A4E] px-3 py-2.5 text-note font-bold" style={{ ...TYPE, color: "#FFF8E7" }}>
            {tf("gnomeOutThere", lang, { n: CAST.length - cards.length })}
          </li>
        )}
      </ul>
    </div>
  );
}

function BigButton({ children, onClick, autoFocus = false }) {
  return (
    <button type="button" onClick={onClick} data-autofocus={autoFocus || undefined} className="h-[60px] w-full rounded-card bg-gold font-display text-[21px] font-bold text-ink shadow-[0_6px_0_theme(colors.gold.lip)] active:translate-y-0.5">
      {children}
    </button>
  );
}

function SmallButton({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="h-[50px] w-full rounded-2xl bg-white font-display text-label font-semibold text-ink shadow-[0_4px_0_#E4DCC6] active:translate-y-0.5">
      {children}
    </button>
  );
}

// For tests and the dev console: what the census would place today, from the record as it is.
export function gnomesToday(from, today = dayKey()) {
  return dayOf(getState(), { today, from });
}
