import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, Lock, X } from "lucide-react";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave, updateSave, useSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { withPurchase } from "@/lib/save";
import { wallet } from "@/economy/wallet";
import { CoinChip } from "@/components/game/shop/parts";
import { QUESTS } from "@/rpg/quests/data";
import {
  ALL_PERMITS, DISPENSATIONS, FIRST_CHOICES, PERMITS, SURVEY, buyProblem, isDispensation, canChooseFirst, carriedOf, carry, chooseFirst, finePrintOf, issue, owns, permitsOf,
  priceOfPermit, putBack, walletSize,
} from "@/rpg/permits/index";
import { allowance, chargesLeft } from "@/rpg/permits/dispensations";
import { progressOf } from "@/rpg/progress";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { opensAt } from "@/rpg/unlocks";
import { TYPE } from "@/rpg/ui/Deliveries";
import { focusMain } from "@/rpg/ui/focus";
import { SceneLine } from "@/rpg/ui/Scene";
import { useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";
import { COLOR, VAR } from "@/design/tokens";
import { shopNow } from "@/lib/true-time";

// Permits (docs/rpg-design.md 7, milestone 3 step 3.3; mockups on the canvas, row 12): the Records Office's permits
// window, the issuing ceremony (Form P-7, the stamp, the seal), the permit as a document, and the laminated wallet.
// The rules are src/rpg/permits/index.js; this file only shows them.

const CLERK = "keeper:records";
const key = (id) => id.replace(/-/g, "_");
const nameOf = (id, lang) => t(`permName_${key(id)}`, lang);
export const permitName = nameOf;
// Each permit's own paper: the Spirit Level mint, the Pocket Watch sun, the Ordnance Survey lilac, the Rangefinder sky.
const PAPER = {
  "spirit-level": ["#E4F6EE", COLOR.tint.mint, COLOR.turfDark],
  "pocket-watch": ["#FFF3C9", COLOR.tint.butter, "#8A5A00"],
  "ordnance-survey": ["#F3EEFF", COLOR.tint.lilac, "#4B3C99"],
  rangefinder: ["#EAF4FF", COLOR.tint.sky, "#24508F"],
  // The dispensations (step 3.4): the voucher sun, the armband sky, the tailor's lilac, the chalk mint.
  "mulligan-voucher": ["#FFF6D6", "#FFE08A", "#8A5A00"],
  "water-wings": ["#F0F6FF", "#D7E8FF", "#24508F"],
  "gimme-ribbon": ["#F3EEFF", COLOR.tint.lilac, "#4B3C99"],
  "preferred-lie": ["#EAF8F1", "#C9F0DF", COLOR.turfDark],
};

// A day as the Ministry writes it: "14 Nov 2026".
const formatDay = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

// --- Which screen is open ----------------------------------------------------------------------------------------
// null, or { view: "window" | "wallet" } or { view: "form" | "doc", id, first }.
let open = null;
const listeners = new Set();
function show(next) {
  open = next;
  for (const listener of listeners) listener();
}
export const openPermits = (view = "window") => show({ view });
function useOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => null
  );
}

// Whether the appointment has been made (the prologue past its "appoint" step, or done): the window opens from then.
const PROLOGUE = QUESTS.find((quest) => quest.id === "prologue");
const APPOINT = PROLOGUE.steps.findIndex((step) => step.id === "appoint");
export function appointed(state) {
  const entry = state?.quests?.prologue;
  return Boolean(entry && (entry.done || Number(entry.s) > APPOINT));
}

// --- The drawings ------------------------------------------------------------------------------------------------
export function PermitIcon({ id, size = 34 }) {
  const common = { width: size, height: size, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (id === "spirit-level") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <rect x="2" y="9" width="20" height="7" rx="3.5" style={{ fill: VAR.paper }} />
        <circle cx="12" cy="12.5" r="2" fill={COLOR.tint.mint} />
        <path d="M9 9v7M15 9v7" />
      </svg>
    );
  }
  if (id === "pocket-watch") {
    return (
      <svg viewBox="0 0 24 27" {...common}>
        <circle cx="12" cy="15" r="9" style={{ fill: VAR.paper }} />
        <path d="M12 15V10M12 15l3 2M10 3h4M12 3v3" />
      </svg>
    );
  }
  if (id === "ordnance-survey") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" style={{ fill: VAR.paper }} />
        <path d="M9 4v14M15 6v14" />
      </svg>
    );
  }
  // The dispensations: a perforated ticket, a pair of armbands, a tape measure, a chalk circle.
  if (id === "mulligan-voucher") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" style={{ fill: VAR.paper }} />
        <path d="M9 7v10" strokeDasharray="1.5 2" />
      </svg>
    );
  }
  if (id === "water-wings") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M7 7a4 4 0 1 0 0 10 4 4 0 1 0 0-10z" fill="#FF8A3D" />
        <path d="M17 7a4 4 0 1 0 0 10 4 4 0 1 0 0-10z" fill="#FF8A3D" />
        <path d="M11 12h2" />
      </svg>
    );
  }
  if (id === "gimme-ribbon") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <circle cx="9" cy="12" r="6" fill="#FFE27A" />
        <circle cx="9" cy="12" r="2" />
        <path d="M15 12h7v4h-7" />
        <path d="M17 12v2M19 12v2" />
      </svg>
    );
  }
  if (id === "preferred-lie") {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <circle cx="12" cy="12" r="9" strokeDasharray="2.5 2.5" />
        <circle cx="12" cy="12" r="2.5" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" {...common}>
      <path d="M4 18h16M6 18V9M18 18V9M4 9h16" />
      <path d="M9 14h6" />
    </svg>
  );
}

function Seal({ size = 58 }) {
  return (
    <span
      role="img"
      aria-label={t("permDocSeal")}
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, borderRadius: "46% 54% 50% 48%", background: `radial-gradient(circle at 35% 30%, #E0457B, ${COLOR.popDeep} 55%, #8F1D40)`, boxShadow: "0 3px 6px rgba(0,0,0,0.3)" }}
    >
      <span className="flex items-center justify-center rounded-full font-news font-extrabold" style={{ width: size * 0.66, height: size * 0.66, border: "2px solid rgba(255,208,219,0.7)", color: COLOR.tint.blush, fontSize: size * 0.28 }}>
        M
      </span>
    </span>
  );
}

function Crest({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3 29 8v8c0 8-5 13-12 15C10 29 5 24 5 16V8z" />
      <path d="M15 24V11l6 2.5-6 2.5" />
      <path d="M10.5 24.5h13" />
    </svg>
  );
}

// --- The Records Office: the way in (slot "records.clerk" once the appointment is made) -------------------------
export function RecordsPermits({ lang }) {
  const state = useMinistryState();
  if (!appointed(state)) return null;
  const first = canChooseFirst(state);
  return (
    <section aria-label={t("permWindowOpen", lang)} data-testid="records-permits" className="flex flex-col gap-3">
      {first && <SceneLine line={{ who: CLERK }} text={t("permClerkFirst", lang)} lang={lang} />}
      <button
        type="button"
        data-autofocus={first ? true : undefined}
        onClick={() => openPermits("window")}
        className="flex min-h-[64px] items-center gap-3 rounded-control bg-paper px-3.5 py-2.5 text-left shadow-lip"
      >
        <span className="flex h-12 w-10 shrink-0 -rotate-3 items-center justify-center rounded-md text-ink" style={{ background: PAPER["spirit-level"][1] }}>
          <PermitIcon id="spirit-level" size={28} />
        </span>
        <span className="flex flex-1 flex-col">
          <span className="font-display text-read font-bold">{t("permWindowOpen", lang)}</span>
          <span className="text-note font-bold text-dim">{t("permWindowOpenSub", lang)}</span>
        </span>
      </button>
    </section>
  );
}

// --- The host: whichever permits screen is open (an app.overlay piece) -------------------------------------------
export function PermitsHost() {
  const now = useOpen();
  const { lang } = useSettings();
  const wide = useWideScreen();
  const content = useRef(null);
  const viewKey = now ? `${now.view}|${now.id || ""}` : "";
  // Each new screen within the dialog takes the focus on its main action, as the first one does on opening.
  useEffect(() => {
    if (!viewKey) return;
    const target = content.current?.querySelector("[data-autofocus]");
    target?.focus({ preventScroll: true });
    content.current?.scrollTo?.(0, 0);
  }, [viewKey]);
  if (!now) return null;
  const close = () => show(null);
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          onOpenAutoFocus={focusMain}
          data-testid={`permits-${now.view}`}
          className={wide && now.view === "window" ? "fixed inset-0 z-dialog m-auto flex h-fit max-h-[92vh] w-[min(1000px,92vw)] flex-col overflow-y-auto rounded-sheet text-ink shadow-sheet outline-none" : "fixed inset-0 z-dialog mx-auto flex max-w-[560px] flex-col overflow-y-auto text-ink outline-none sm:inset-y-4 sm:rounded-[24px]"}
          style={{ background: now.view === "form" ? "repeating-linear-gradient(90deg, #8B5A3C 0 58px, #845437 58px 60px)" : now.view === "doc" ? "#2A2560" : VAR.paper }}
        >
          {now.view === "window" && <PermitWindow lang={lang} />}
          {now.view === "wallet" && <PermitWallet lang={lang} />}
          {now.view === "form" && <PermitForm id={now.id} first={now.first} lang={lang} />}
          {now.view === "doc" && <PermitDocument id={now.id} lang={lang} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TopBar({ title, eyebrow, onBack, lang, light = false, right = null }) {
  return (
    <div className="flex items-center gap-3 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
      <button type="button" aria-label={t("back", lang)} onClick={onBack} className="btn btn-icon">
        <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.6} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col">
        {eyebrow && <span className={light ? "eyebrow text-paper" : "eyebrow"}>{eyebrow}</span>}
        <Dialog.Title className={`font-display text-page font-bold leading-tight ${light ? "text-paper" : ""}`}>{title}</Dialog.Title>
      </div>
      {right}
    </div>
  );
}

// The window: the Clerk, the survey permits, and what each costs or waits for. Tick one, then one key takes it to the
// form (UI pass round 3, the owner 2026-11-18: tick, then issue). On a computer it is a desk card: the Clerk and the
// wallet on the left, the forms on the right.
function PermitWindow({ lang }) {
  const state = useMinistryState();
  const save = useSave();
  const wide = useWideScreen();
  const today = dayKey();
  const progress = progressOf(state);
  const first = canChooseFirst(state);
  const carried = carriedOf(state, save, progress);
  const balance = wallet(save, undefined, today).balance;
  const rows = [...SURVEY, ...DISPENSATIONS].map((id) => ({ id, ...rowOf(id, { state, save, progress, first, today }) }));
  const open = rows.filter((row) => row.go);
  const [picked, setPicked] = useState(null);
  // Ticked to begin with: one held and waiting to be issued, or the first, free choice. A permit to buy is never
  // ticked for the player: they tick the one they want.
  const pick = open.find((row) => row.id === picked) || open.find((row) => row.go === "take") || open.find((row) => row.go === "first") || null;
  // One choice across both lists: one radio group, one tab stop (the ticked radio, or the first), arrow keys between.
  const tabStop = pick?.id || open[0]?.id;
  const onKeyDown = (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step || !open.length) return;
    event.preventDefault();
    const at = open.findIndex((row) => row.id === (pick?.id || tabStop));
    const next = open[(at + step + open.length) % open.length];
    setPicked(next.id);
    event.currentTarget.querySelector(`[data-permit="${next.id}"]`)?.focus();
  };
  const list = (ids) => (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {rows
        .filter((row) => ids.includes(row.id))
        .map((row) => (
          <PermitRow key={row.id} row={row} chosen={pick?.id === row.id} tabStop={tabStop === row.id} onPick={() => setPicked(row.id)} carried={carried.includes(row.id)} lang={lang} />
        ))}
    </ul>
  );
  const goKey = pick && (
    <button type="button" onClick={() => show({ view: "form", id: pick.id, first: pick.go === "first" })} className="btn btn-primary w-full" data-testid="permit-go">
      {pick.go === "take" ? t("permFormTake", lang) : pick.go === "first" ? t("permChoose", lang) : tf("permBuy", lang, { n: priceOfPermit(pick.id) })}
    </button>
  );
  const walletKey = (
    <button type="button" onClick={() => show({ view: "wallet" })} className="btn btn-secondary w-full">
      {t("permOpenWallet", lang)}
    </button>
  );
  const clerk = <SceneLine line={{ who: CLERK }} text={t(first ? "permClerkFirst" : "permClerkLine", lang)} lang={lang} />;
  const count = <span className="font-mono text-fine font-semibold uppercase tracking-[0.08em] text-dim">{tf("permWalletCount", lang, { n: carried.length, of: walletSize(progress) })}</span>;
  const survey = (
    <div role={open.length ? "radiogroup" : undefined} aria-label={open.length ? t("permWindowTitle", lang) : undefined} onKeyDown={onKeyDown} className="flex flex-col gap-3 pb-8">
      <div className="flex items-baseline gap-2 border-b-2 border-ink pb-1">
        <h3 className="m-0 flex-1 font-news text-read font-bold">{t("permSurveyGroup", lang)}</h3>
        {!wide && count}
      </div>
      {list(SURVEY)}
      <h3 className="m-0 mt-1 border-b-2 border-ink pb-1 font-news text-read font-bold">{t("permDispGroup", lang)}</h3>
      {list(DISPENSATIONS)}
      <p className="text-note font-bold leading-snug text-dim">{t("permDispRule", lang)}</p>
    </div>
  );
  if (wide) {
    return (
      <div className="grid grid-cols-[380px_minmax(0,1fr)] gap-8 p-8">
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="eyebrow">{t("permWindowEyebrow", lang)}</span>
              <Dialog.Title className="font-display text-page font-bold leading-tight">{t("permWindowTitle", lang)}</Dialog.Title>
            </div>
            <CoinChip balance={balance} lang={lang} />
          </div>
          {clerk}
          <button type="button" onClick={() => show({ view: "wallet" })} className="flex min-h-12 items-center justify-between gap-3 rounded-tile bg-white px-4 py-3 text-left shadow-lip">
            <span className="text-read font-bold">{t("permOpenWallet", lang)}</span>
            {count}
          </button>
        </div>
        <div className="relative flex flex-col gap-3 pr-14">
          <Dialog.Close aria-label={t("close", lang)} className="btn btn-icon absolute right-0 top-0">
            <X aria-hidden="true" size={22} strokeWidth={3} />
          </Dialog.Close>
          {survey}
          <div className="sticky bottom-0 -mx-1 bg-paper px-1 pb-1 pt-2">
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-gradient-to-b from-paper/0 to-paper" />
            {goKey}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <TopBar title={t("permWindowTitle", lang)} eyebrow={t("permWindowEyebrow", lang)} onBack={() => show(null)} lang={lang} right={<CoinChip balance={balance} lang={lang} />} />
      <div className="flex flex-col gap-3 px-4">
        {clerk}
        {survey}
      </div>
      {/* The footer keys stay put; the list fades out above them rather than being cut off (mobile sweep #10). */}
      <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-paper px-4 pb-1 pt-2">
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-gradient-to-b from-paper/0 to-paper" />
        {goKey}
        {walletKey}
      </div>
    </div>
  );
}

// What a permit's row offers: `go` when it can be taken to the form (the first, free choice; one held but not issued;
// one to buy), or else what it says instead.
function rowOf(id, { state, save, progress, first, today }) {
  const held = owns(state, save, id);
  const problem = buyProblem(state, save, id, { progress, today });
  if (held && !permitsOf(state).issued[id]) return { go: "take" };
  if (held) return { held: true };
  if (first && FIRST_CHOICES.includes(id)) return { go: "first" };
  if (problem === "locked") return { locked: true, at: opensAt(`permit:${id}`)?.step ?? 1 };
  if (problem === "closed") return { closed: true };
  if (first) return { quiet: true };
  if (problem === "short") return { short: priceOfPermit(id) - wallet(save, undefined, today).balance };
  return { go: "buy" };
}

// One permit as a form on the counter: ticked to choose it, or stamped with when it opens.
function PermitRow({ row, chosen, tabStop, onPick, carried, lang }) {
  const { id } = row;
  const [light, mid] = PAPER[id];
  const shut = row.locked || row.closed;
  let side = null;
  if (row.go) {
    side = (
      <span className="flex shrink-0 items-center gap-2.5">
        {row.go === "buy" && <span className="font-mono text-note font-semibold">{tf("permPrice", lang, { n: priceOfPermit(id) })}</span>}
        <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-ink bg-white">
          {chosen && <span className="h-3 w-3 rounded-full bg-ink" />}
        </span>
      </span>
    );
  } else if (row.held) {
    side = <span className="rounded-full bg-tint-mint px-3 py-1.5 text-note font-extrabold" style={{ color: COLOR.turfDark }}>{t(carried ? "permCarried" : "permHeld", lang)}</span>;
  } else if (shut) {
    side = (
      <span className="shrink-0">
        <span className="sr-only">{row.locked ? tf("permOpensAt", lang, { n: row.at }) : t("permOpensWithShop", lang)}</span>
        <span aria-hidden="true" className="block -rotate-6 whitespace-nowrap rounded border-2 border-pop-deep bg-white/70 px-1 font-mono text-fine font-bold uppercase leading-tight text-pop-deep">
          {row.locked ? tf("permStampGrade", lang, { n: row.at }) : t("permStampShop", lang)}
        </span>
      </span>
    );
  } else if (row.short) {
    side = <span className="text-right text-note font-bold leading-tight text-dim">{tf("permShort", lang, { n: row.short })}</span>;
  }
  const body = (
    <>
      <span
        className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md text-ink"
        style={shut ? { border: "2px dashed #B6AE98" } : { background: `linear-gradient(160deg, ${light}, ${mid})`, transform: "rotate(-3deg)" }}
      >
        {shut ? <Lock aria-hidden="true" size={20} className="text-dim" /> : <PermitIcon id={id} size={30} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("font-news text-read font-bold leading-tight", shut && "text-dim")}>{nameOf(id, lang)}</span>
        <span className="text-note font-semibold leading-snug text-dim">{t(`permDoes_${key(id)}`, lang)}</span>
      </span>
      {side}
    </>
  );
  const look = cn("flex w-full items-center gap-3 rounded-paper px-3 py-2.5 text-left", shut ? "border-2 border-dashed border-dash" : "bg-letter shadow-paper-low", chosen && "ring-[3px] ring-ink");
  return (
    <li data-testid={`permit-row-${id}`}>
      {row.go ? (
        <button type="button" role="radio" aria-checked={chosen} tabIndex={tabStop ? 0 : -1} data-permit={id} data-autofocus={chosen ? true : undefined} onClick={onPick} className={look}>
          {body}
        </button>
      ) : (
        <div className={look}>{body}</div>
      )}
    </li>
  );
}

// --- The ceremony: Form P-7, signed and stamped ------------------------------------------------------------------
function PermitForm({ id, first, lang }) {
  const save = useSave();
  const [signed, setSigned] = useState(false);
  const name = renderName(save?.name) || t("passportGuestName", lang);
  const price = priceOfPermit(id);
  // Taking it: the first permit is chosen; any other is bought, checked against the save as it is at that moment. Then
  // it is issued. The ceremony shows once per permit; Skip goes straight to the document.
  const take = () => {
    const today = dayKey();
    // Dated by the shop's moment (src/lib/true-time.js): never in the future, where it would always be forgiven.
    const now = shopNow();
    if (first) updateState((state) => chooseFirst(state, id, { today }));
    else if (!owns(getState(), getSave(), id)) {
      updateSave((current) => (buyProblem(getState(), current, id, { progress: progressOf(getState()), today }) ? current : withPurchase(current, { key: PERMITS[id].item, price }, now)));
    }
    if (!owns(getState(), getSave(), id)) return show({ view: "window" });
    updateState((state) => issue(state, getSave(), id, { today, seed: getSave()?.device || "", now, progress: progressOf(state) }));
    show({ view: "doc", id });
  };
  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-3">
        <span className="eyebrow flex-1 text-paper">{t("permCounter", lang)}</span>
        <button type="button" onClick={take} className="btn h-11 shrink-0 rounded-full bg-white px-3.5 text-read font-bold shadow-lip">
          {t("permSkip", lang)}
        </button>
      </div>
      {/* Room at the foot for the wax seal, so it never sits on the Fee line (mobile sweep, Form P-7). */}
      <article className="relative -rotate-1 rounded-[3px] bg-white px-4 pb-14 pt-4 shadow-paper" style={{ background: VAR.letter }}>
        <header className="flex items-start gap-2.5 border-b-2 border-ink pb-2">
          <Crest />
          <div className="flex min-w-0 flex-1 flex-col">
            <Dialog.Title className="font-news text-read font-extrabold uppercase tracking-[0.08em]">{t("permFormTitle", lang)}</Dialog.Title>
            <span className="font-news text-note italic">{tf(isDispensation(id) ? "permFormForDisp" : "permFormFor", lang, { name: nameOf(id, lang) })}</span>
          </div>
        </header>
        <fieldset className="mt-3 flex flex-col">
          <legend className="mb-1 font-news text-note italic text-dim">{t("permFormPurpose", lang)}</legend>
          {["permFormLeisure", "permFormSport", "permFormGrowth"].map((word, i) => (
            <label key={word} className="flex min-h-11 items-center gap-2.5 text-read font-extrabold">
              <input type="checkbox" defaultChecked={i > 0} className="h-6 w-6" style={{ accentColor: COLOR.turfDark }} />
              {t(word, lang)}
            </label>
          ))}
        </fieldset>
        <fieldset className="mt-2 flex flex-col">
          <legend className="mb-1 font-news text-note italic text-dim">{t("permFormOwn", lang)}</legend>
          <label className="flex min-h-11 items-center gap-2.5 text-read font-extrabold">
            <input type="checkbox" defaultChecked className="h-6 w-6" style={{ accentColor: COLOR.turfDark }} />
            {t("permFormOwnLine", lang)}
          </label>
        </fieldset>
        <div className="mt-2 flex flex-col">
          <span className="font-news text-note italic text-dim">{t("permFormSign", lang)}</span>
          <span className="min-h-[40px] font-hand text-[32px] font-bold leading-tight" style={{ color: COLOR.pen }}>
            {signed ? name : ""}
          </span>
          <span aria-hidden="true" className="h-px" style={{ background: COLOR.dash }} />
        </div>
        <div className="mt-3 flex min-h-[104px] items-end justify-between gap-2">
          <div className="flex flex-col">
            <span className="font-news text-note italic text-dim">{t("permFormMinistry", lang)}</span>
            <span className="font-hand text-[26px] font-bold leading-none">{t("permFormClerk", lang)}</span>
            <span className="text-fine font-bold text-dim" style={TYPE}>
              {first ? t("permFormFree", lang) : tf("permFormFee", lang, { n: price })}
            </span>
          </div>
          {/* The stamp's words a size down, so APPROVED EVENTUALLY sits inside its ring (the merged tracks' review). */}
          {signed && (
            <span
              className="flex h-[98px] w-[98px] -rotate-[14deg] animate-pop-in items-center justify-center rounded-full border-4 px-1.5 text-center font-display text-fine font-bold uppercase leading-tight"
              style={{ borderColor: COLOR.turfDark, color: COLOR.turfDark, background: "rgba(189,240,220,0.35)" }}
            >
              {t("permFormStamp", lang)}
            </span>
          )}
        </div>
        {signed && (
          <span className="absolute -bottom-4 -left-2.5">
            <Seal size={60} />
          </span>
        )}
      </article>
      <div className="mt-auto flex flex-col gap-3">
        <SceneLine line={{ who: CLERK }} text={t("permFormClerkLine", lang)} lang={lang} />
        {signed ? (
          <button type="button" data-autofocus onClick={take} className="btn btn-primary">
            {t("permFormTake", lang)}
          </button>
        ) : (
          <button type="button" data-autofocus onClick={() => setSigned(true)} className="btn btn-primary">
            {t("permFormSignIt", lang)}
          </button>
        )}
      </div>
    </div>
  );
}

// --- The permit itself -------------------------------------------------------------------------------------------
export function PermitPaper({ id, no, day, holder, lang, compact = false }) {
  const [light, mid, deep] = PAPER[id];
  const [more, setMore] = useState(false);
  return (
    <article
      aria-label={`${nameOf(id, lang)}, ${tf("permDocNo", lang, { n: no })}`}
      className="relative flex flex-col gap-2.5 overflow-hidden rounded-control p-4 text-ink"
      style={{ background: `linear-gradient(160deg, ${light}, ${mid})`, boxShadow: `0 10px 0 ${deep}55, 0 20px 30px rgba(0,0,0,0.3)`, transform: compact ? undefined : "rotate(1.5deg)" }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.45) 42%, rgba(255,255,255,0) 54%)" }} />
      <header className="relative flex items-center gap-2.5">
        <Crest />
        <span className="flex flex-1 flex-col">
          <span className="font-news text-note font-extrabold uppercase tracking-[0.1em]">{t("permDocMinistry", lang)}</span>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: deep }}>
            {t(isDispensation(id) ? "permDocKindDisp" : "permDocKind", lang)}
          </span>
        </span>
        <span className="text-note font-bold" style={TYPE}>
          {tf("permDocNo", lang, { n: no })}
        </span>
      </header>
      <div className="relative flex h-[112px] items-center justify-center rounded-xl bg-paper" style={{ boxShadow: `inset 0 0 0 2px ${deep}33` }}>
        <PermitIcon id={id} size={88} />
      </div>
      <h3 className="relative font-news text-title font-extrabold italic leading-none">{nameOf(id, lang)}</h3>
      <p className="relative text-read font-bold leading-snug">{t(`permDoes_${key(id)}`, lang)}</p>
      <dl className="relative grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 font-news text-note">
        <dt className="italic text-dim">{t("permDocHolder", lang)}</dt>
        <dd className="font-extrabold">{holder}</dd>
        <dt className="italic text-dim">{t("permDocIssued", lang)}</dt>
        <dd className="font-bold">{tf("permDocIssuedAt", lang, { day: day ? formatDay(day) : "" })}</dd>
        <dt className="italic text-dim">{t("permDocValid", lang)}</dt>
        <dd className="font-bold">{t("permDocValidFor", lang)}</dd>
      </dl>
      <div className="relative flex items-end justify-between">
        <span className="font-hand text-[26px] font-bold leading-none" style={{ color: COLOR.pen }}>
          {t("permFormClerk", lang)}
        </span>
        <Seal size={56} />
      </div>
      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="relative min-h-11 border-t border-dashed pt-2 text-left text-fine font-bold italic leading-snug text-dim"
        style={{ borderColor: deep }}
      >
        {t(finePrintOf(no), lang)} {more ? "" : t("permFineMore", lang)}
        {more && <span className="mt-1 block not-italic">{t("permNeverStronger", lang)}</span>}
      </button>
    </article>
  );
}

function PermitDocument({ id, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const issued = permitsOf(state).issued[id];
  const inWallet = carriedOf(state, save, progressOf(state)).includes(id);
  const holder = renderName(save?.name) || t("passportGuestName", lang);
  return (
    <div className="flex flex-1 flex-col gap-4 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]" style={{ background: "radial-gradient(circle at 50% 38%, rgba(255,197,51,0.3), rgba(42,37,96,0) 60%)" }}>
      <div className="flex flex-col items-center text-paper">
        <span className="eyebrow text-paper">{t("permDocEyebrow", lang)}</span>
        <Dialog.Title className="font-display text-page font-bold">{t("permDocTitle", lang)}</Dialog.Title>
      </div>
      <PermitPaper id={id} no={issued?.no ?? 0} day={issued?.day} holder={holder} lang={lang} />
      <p className="mt-2 text-center text-read font-bold leading-snug text-paper">{t(inWallet ? "permDocInWallet" : "permDocInDrawer", lang)}</p>
      <button type="button" data-autofocus onClick={() => show(inWallet ? null : { view: "wallet" })} className="btn btn-primary mt-auto">
        {t(inWallet ? "permDocIntoWallet" : "permOpenWallet", lang)}
      </button>
    </div>
  );
}

// --- The laminated wallet ----------------------------------------------------------------------------------------
function PermitWallet({ lang }) {
  const state = useMinistryState();
  const save = useSave();
  const progress = progressOf(state);
  const size = walletSize(progress);
  const carried = carriedOf(state, save, progress);
  const p = permitsOf(state);
  const drawer = ALL_PERMITS.filter((id) => owns(state, save, id) && p.issued[id] && !carried.includes(id));
  const today = dayKey();
  // The day's charges of each dispensation held and issued, carried or not: the voucher book's stubs.
  const books = DISPENSATIONS.filter((id) => owns(state, save, id) && p.issued[id]).map((id) => ({ id, left: chargesLeft(save, id, { progress, today }), of: allowance(progress) }));
  const chargesOf = Object.fromEntries(books.map((one) => [one.id, one]));
  const [viewing, setViewing] = useState(null);
  const now = Date.now();
  const holder = renderName(save?.name) || t("passportGuestName", lang);
  // The next sleeve and the next survey permit, the sooner first.
  const coming = [];
  const sleeve = [2, 3].map((n) => opensAt(`wallet:${n}`)).find((at) => at && at.step > progress.grade);
  if (sleeve) coming.push([sleeve.step, tf("permComingSleeve", lang, { n: sleeve.step })]);
  const nextPermit = ALL_PERMITS.map((id) => [id, opensAt(`permit:${id}`)])
    .filter(([, at]) => at && at.step > progress.grade)
    .sort((a, b) => a[1].step - b[1].step)[0];
  if (nextPermit) coming.push([nextPermit[1].step, tf("permComingPermit", lang, { n: nextPermit[1].step, name: nameOf(nextPermit[0], lang) })]);
  coming.sort((a, b) => a[0] - b[0]);

  if (viewing) {
    const issued = p.issued[viewing];
    return (
      <div className="flex flex-1 flex-col gap-4 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ background: "#2A2560" }}>
        <TopBar title={nameOf(viewing, lang)} onBack={() => setViewing(null)} lang={lang} light />
        <div className="px-6">
          <PermitPaper id={viewing} no={issued?.no ?? 0} day={issued?.day} holder={holder} lang={lang} />
        </div>
        <div className="mt-auto flex flex-col gap-2 px-4">
          {carried.includes(viewing) && (
            <button type="button" onClick={() => updateState((s) => putBack(s, getSave(), viewing, { now, progress }))} className="btn btn-secondary">
              {t("permPutBack", lang)}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <TopBar title={t("permWalletTitle", lang)} onBack={() => show(null)} lang={lang} />
      <div className="relative mx-4 flex flex-col gap-3 rounded-[16px] px-3 pb-4 pt-3.5" style={{ background: "linear-gradient(180deg, #24508F, #1B3F75)", boxShadow: "0 8px 0 #0F2A55" }}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-[5px] rounded-xl border-2 border-dashed" style={{ borderColor: "rgba(207,230,255,0.45)" }} />
        <div className="relative flex items-center justify-between" style={{ color: COLOR.tint.sky }}>
          <span className="text-fine font-extrabold uppercase tracking-[0.08em]">{tf("permWalletCarried", lang, { n: carried.length, of: size })}</span>
          <span className="text-fine font-bold" style={TYPE}>
            {tf("permWalletNo", lang, { n: `W-${String(save?.device || "0").replace(/[^0-9a-z]/gi, "").slice(-4).toUpperCase() || "0000"}` })}
          </span>
        </div>
        <ul className="relative grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => {
            const id = carried[i];
            if (id) {
              const [light, mid, deep] = PAPER[id];
              const book = chargesOf[id];
              const spent = book && book.left === 0;
              const status = book ? (spent ? t("dispDawn", lang) : tf("dispLeftOf", lang, { n: book.left, of: book.of })) : null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-label={`${tf("permOpen", lang, { name: nameOf(id, lang) })}${status ? `. ${status}` : ""}`}
                    onClick={() => setViewing(id)}
                    className={`relative flex h-[168px] w-full flex-col items-center gap-1.5 overflow-hidden rounded-[10px] p-2 text-ink ${spent ? "opacity-60 grayscale-[0.6]" : ""}`}
                    style={{ background: `linear-gradient(160deg, ${light}, ${mid})`, boxShadow: "inset 0 0 0 3px rgba(255,255,255,0.55), 0 3px 0 rgba(0,0,0,0.25)" }}
                  >
                    <span aria-hidden="true" className="absolute inset-0" style={{ background: "linear-gradient(115deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.6) 45%, rgba(255,255,255,0) 55%)" }} />
                    <span className="relative text-[10px] font-bold" style={{ ...TYPE, color: deep }}>
                      {tf("permDocNo", lang, { n: p.issued[id]?.no ?? "" })}
                    </span>
                    <span className="relative">
                      <PermitIcon id={id} size={44} />
                    </span>
                    <span className="relative text-center font-news text-[14px] font-extrabold italic leading-tight">{nameOf(id, lang)}</span>
                    {status && (
                      <span aria-hidden="true" className="relative mt-auto text-fine font-bold" style={TYPE}>
                        {status}
                      </span>
                    )}
                  </button>
                </li>
              );
            }
            const open = i < size;
            const at = opensAt(`wallet:${i + 1}`);
            return (
              <li key={`sleeve-${i}`} className="flex h-[168px] flex-col items-center justify-center gap-1.5 rounded-[10px] border-2 border-dashed p-2 text-center" style={{ borderColor: "rgba(207,230,255,0.7)", color: COLOR.tint.sky }}>
                {!open && <Lock aria-hidden="true" size={24} />}
                <span className="text-note font-extrabold leading-tight">{t("permSleeveLocked", lang)}</span>
                {!open && at && (
                  <span className="text-fine font-bold leading-tight" style={TYPE}>
                    {tf("permOpensAt", lang, { n: at.step })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {books.length > 0 && (
        <section aria-labelledby="perm-charges" className="mx-4 flex flex-col gap-2" data-testid="disp-charges">
          <h3 id="perm-charges" className="eyebrow">
            {t("dispChargesTitle", lang)}
          </h3>
          <ul className="grid grid-cols-[1fr_auto] items-center gap-y-2.5 rounded-[16px] bg-white px-3.5 py-3 text-read font-extrabold shadow-lip">
            {books.map((book) => (
              <li key={book.id} className="contents">
                <span>{nameOf(book.id, lang)}</span>
                <Stubs left={book.left} of={book.of} label={book.left ? tf("dispLeftOf", lang, { n: book.left, of: book.of }) : t("dispDawn", lang)} />
              </li>
            ))}
          </ul>
          <p className="text-note font-bold leading-snug text-dim">{t("dispChargesRule", lang)}</p>
        </section>
      )}
      <div className="mx-4 flex flex-col gap-2.5">
        {drawer.length > 0 && <h3 className="eyebrow">{t("permNotCarried", lang)}</h3>}
        {drawer.map((id) => (
          <div key={id} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-white px-3 py-2.5 shadow-lip">
            <span className="flex h-[50px] w-10 shrink-0 items-center justify-center rounded-md text-ink" style={{ background: PAPER[id][1] }}>
              <PermitIcon id={id} size={26} />
            </span>
            <span className="min-w-0 flex-1 font-news text-read font-extrabold italic">{nameOf(id, lang)}</span>
            {carried.length < size ? (
              <button type="button" onClick={() => updateState((s) => carry(s, getSave(), id, { now, progress }))} className="btn h-11 shrink-0 rounded-full bg-white px-3.5 text-read font-bold shadow-lip">
                {t("permCarry", lang)}
              </button>
            ) : (
              <span className="flex w-full flex-wrap gap-2">
                {carried.map((drop) => (
                  <button key={drop} type="button" onClick={() => updateState((s) => carry(s, getSave(), id, { drop, now, progress }))} className="btn h-11 shrink-0 rounded-full bg-white px-3.5 text-read font-bold shadow-lip">
                    {tf("permSwapFor", lang, { name: nameOf(drop, lang) })}
                  </button>
                ))}
              </span>
            )}
          </div>
        ))}
        {drawer.length > 0 && <p className="text-note font-bold leading-snug text-dim">{t("permSwapNote", lang)}</p>}
        {!carried.length && !drawer.length && <p className="text-read font-bold text-dim">{t("permWalletEmpty", lang)}</p>}
      </div>
      {coming.length > 0 && (
        <section aria-labelledby="perm-coming" className="mx-4 flex flex-col gap-1.5 rounded-control bg-white p-3.5 shadow-lip">
          <h3 id="perm-coming" className="eyebrow">
            {t("permComingUp", lang)}
          </h3>
          {coming.map(([, line]) => (
            <p key={line} className="font-news text-read font-bold leading-snug">
              {line}
            </p>
          ))}
        </section>
      )}
      <div className="mt-auto px-4">
        <button type="button" onClick={() => show({ view: "window" })} className="btn btn-primary w-full">
          {t("permApplyAnother", lang)}
        </button>
      </div>
    </div>
  );
}

// A voucher book's stubs for the day: a whole stub for each charge left, a torn (dashed) one for each used.
export function Stubs({ left, of, label, size = "md" }) {
  const w = size === "sm" ? 6 : 10;
  const h = size === "sm" ? 8 : 14;
  return (
    <span role="img" aria-label={label} className="inline-flex gap-[3px]">
      {Array.from({ length: Math.max(1, of) }, (_, i) => (
        <span
          key={i}
          className={`rounded-[2px] border-[1.5px] border-ink ${i < left ? "bg-gold" : "border-dashed bg-transparent"}`}
          style={{ width: w, height: h }}
        />
      ))}
    </span>
  );
}
