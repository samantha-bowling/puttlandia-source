// Promotion letters at the Post Office (docs/design/m4-volume-one.md 9; the canvas's row 4, approved 2026-11-17).
// The Crown's envelope waits on top of the pile (slot "post.letters"), with the pink dot on the Post Office; opened,
// the letter unfolds over the Post Office: a Commission for a title grade, a Note of Promotion otherwise, its schedule
// from the Unlocks table, and a postal order torn off along its perforation to collect each grade's bonus. Before the
// Pro Shop opens the order is held, not torn, and filing the letter still writes its claims. On a computer the letter
// stands beside the passport's data page, its seal showing the grade.
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { focusMainAction } from "@/components/game/ui";
import LiveCitizen from "@/components/game/LiveCitizen";
import { TYPE, machineLines, passportNumber } from "@/components/game/passport/Booklet";
import { shopIsOpen } from "@/economy/config";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { getSave, updateSave, usePageStopped } from "@/lib/player-store";
import { withClaim } from "@/lib/save";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useDeviceReducedMotion } from "@/design/hooks";
import { DeskCard, useWideScreen } from "@/design/desk";
import { readLetter } from "@/rpg/letters";
import { hasHome } from "@/rpg/home";
import { promotedId, promotionWaiting } from "@/rpg/promotion";
import { appointmentWaiting, isEnumerator } from "@/rpg/afterwards";
import { updateState, useMinistryState } from "@/rpg/store";
import { titleOf } from "@/rpg/titles";
import { GradeSeal } from "@/rpg/ui/Passport";
import { COLOR, VAR } from "@/design/tokens";
import { pileIntoView } from "@/rpg/ui/pile";

// The Crown's letters are read on their own: a full scrim of ink, nothing of the Post Office showing through
// (mobile review R11). Ink's variable, so high contrast reaches it.
const FULL_SCRIM = Object.freeze({ background: VAR.ink });

const INK = VAR.ink;
const SEPIA = "#6B4A2B";
const PEN = COLOR.pen;
const MINT = COLOR.tint.mint;
const MONEY = COLOR.turfDark;
const MONEY_DARK = "#064D36";

// Whether a claim is already in the save.
const claimedIn = (save) => (key) => Object.hasOwn(save?.claimed || {}, key);

// The letter waiting for this player now, if any, read against the save's claims.
export function useWaitingPromotion() {
  const state = useMinistryState();
  return { state, letter: promotionWaiting(state, { claimed: claimedIn(getSave()) }) };
}

// Pay the postal order: each grade's bonus as its own claim. Returns the coins paid now (0 for claims already there).
export function payOrder(letter) {
  let paid = 0;
  updateSave((save) => {
    let next = save;
    for (const bonus of letter?.bonuses || []) {
      const after = withClaim(next, bonus.key, bonus.coins);
      if (after !== next) paid += bonus.coins;
      next = after;
    }
    return next;
  });
  return paid;
}

// Words that may themselves be keys ({ key }): the schedule's permit and car names.
const fill = (vars, lang) => Object.fromEntries(Object.entries(vars || {}).map(([name, value]) => [name, value && typeof value === "object" && value.key ? t(value.key, lang) : value]));

// The title words, body and postscript for a letter.
export function wordsOf(letter, lang) {
  if (letter.kind === "note") {
    return { heading: t("promoNoteHeading", lang), body: tf("promoNoteBody", lang, { n: letter.grade }), ps: t(letter.ps, lang) };
  }
  // A Commission is for the highest title crossed; when the grade reached is past it, the letter says so, so its words
  // and its seal name the same grade (mobile review R10).
  const since = letter.grade > letter.title ? ` ${tf("promoBodySince", lang, { n: letter.grade })}` : "";
  if (letter.term) {
    return { heading: tf("promoTitleTerm", lang, { n: letter.term }), body: tf("promoBodyTerm", lang, { grade: letter.title }) + since, ps: t(letter.ps, lang) };
  }
  return { heading: t(`promoTitle${letter.title}`, lang), body: t(`promoBody${letter.title}`, lang) + since, ps: t(letter.ps, lang) };
}

const serial = (n) => String(n).padStart(4, "0");

// --- On the pile ---

export function PostOfficePromotion({ onClose, lang }) {
  const { state, letter } = useWaitingPromotion();
  const [open, setOpen] = useState(null);
  const top = useRef(null);
  const waiting = Boolean(letter);
  // The Letters of Appointment sit above it on the pile, and say "A letter for you" for both.
  const below = appointmentWaiting(state);
  useEffect(() => {
    if (waiting && !below) pileIntoView(top.current);
  }, [waiting, below]);
  const shown = open || letter;
  if (!shown) return null;
  const words = wordsOf(shown, lang);
  return (
    <section ref={top} aria-label={t("promoLetterFor", lang)} data-testid="post-promotion" className="flex scroll-mt-4 flex-col gap-3">
      {!below && <p className="text-read font-extrabold leading-snug">{t("promoLetterFor", lang)}</p>}
      <button
        type="button"
        data-autofocus
        data-testid="promotion-envelope"
        onClick={() => {
          soundFX.playPaper("rustle");
          setOpen(letter);
        }}
        className="relative w-full rounded-[10px] border-2 border-ink bg-[#F3EBD3] text-left shadow-[0_4px_0_#D8CDB2]"
      >
        <span className="flex min-h-16 items-center gap-3 rounded-[8px] bg-paper px-3.5 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-fine font-extrabold uppercase tracking-[0.08em]" style={{ ...TYPE, color: SEPIA }}>
              {t("promoEnvelope", lang)}
            </span>
            <span className="font-news text-speech font-extrabold leading-tight">{words.heading}</span>
            <span className="text-fine font-bold text-dim" style={TYPE}>
              {t("promoFrank", lang)}
            </span>
          </span>
          <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 -rotate-12 items-center justify-center rounded-full border-2 text-center text-fine font-bold leading-none" style={{ ...TYPE, borderColor: SEPIA, color: SEPIA }}>
            {t("promoFrankMark", lang)}
          </span>
        </span>
        {!open && <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full bg-pop ring-[3px] ring-white" />}
      </button>
      {open && (
        <PromotionLetter
          letter={open}
          state={state}
          onClose={() => setOpen(null)}
          onFiled={() => {
            setOpen(null);
            onClose?.();
          }}
          lang={lang}
        />
      )}
    </section>
  );
}

// --- The letter ---

export function PromotionLetter({ letter, state, onClose, onFiled, lang, today = dayKey() }) {
  const wide = useWideScreen();
  const { calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const open = shopIsOpen(today);
  const commission = letter.kind === "commission";
  // A Commission comes sealed in wax (calm: already open); then the letter; then, filed, the passport's page.
  const [phase, setPhase] = useState(commission && !calm ? "sealed" : "open");
  const [torn, setTorn] = useState(false);
  const frozen = usePageStopped();
  // Calm: the stub is already torn, the coins counted in.
  useEffect(() => {
    if (calm && open && letter.total > 0) {
      payOrder(letter);
      setTorn(true);
    }
  }, [calm, open, letter]);
  const breakSeal = () => {
    soundFX.playPaper("crimp");
    soundFX.playFanfare();
    buzz(BUZZ.tear);
    setPhase("open");
  };
  const tear = () => {
    if (torn || !open) return;
    payOrder(letter);
    setTorn(true);
    soundFX.playPaper("tear");
    buzz(BUZZ.tear);
    setTimeout(() => soundFX.playTallyLand(), 180);
  };
  const file = () => {
    payOrder(letter);
    soundFX.playPaper("stamp");
    updateState((s) => {
      const read = readLetter(s, letter.id);
      return commission ? readLetter(read, promotedId(letter.title, today)) : read;
    });
    setPhase("filed");
  };
  const name = renderName(getSave()?.name) || null;
  const title = wordsOf(letter, lang).heading;
  const pressed = phase === "filed";
  const main =
    phase === "sealed" ? (
      <SealedLetter name={name} lang={lang} />
    ) : phase === "filed" ? (
      wide ? (
        <div className="flex flex-col gap-4">
          <FiledLine letter={letter} lang={lang} />
          <LetterPaper letter={letter} name={name} torn={torn || !open} open={open} onTear={tear} lang={lang} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <PassportBeside state={state} letter={letter} name={name} pressed={!calm} lang={lang} />
          <FiledLine letter={letter} lang={lang} />
        </div>
      )
    ) : (
      <LetterPaper letter={letter} name={name} torn={torn} open={open} onTear={tear} lang={lang} />
    );
  const key =
    phase === "sealed" ? (
      <button type="button" data-autofocus data-testid="promotion-break" onClick={breakSeal} className="btn btn-primary w-full">
        {t("promoBreakSeal", lang)}
      </button>
    ) : phase === "filed" ? (
      <button type="button" data-autofocus data-testid="promotion-done" onClick={() => onFiled?.()} className="btn btn-primary w-full">
        {t("promoFiledDone", lang)}
      </button>
    ) : (
      <button type="button" data-autofocus data-testid="promotion-file" onClick={file} className="btn btn-primary w-full">
        {t("promoFile", lang)}
      </button>
    );
  if (wide) {
    return (
      <DeskCard
        onClose={phase === "filed" ? onFiled : onClose}
        title={title}
        lang={lang}
        testid="promotion-letter"
        scrimStyle={FULL_SCRIM}
        className="w-[min(1040px,94vw)] grid-cols-[minmax(300px,380px)_1fr]"
        left={<PassportBeside key={pressed ? "pressed" : "before"} state={state} letter={letter} name={name} pressed={pressed && !calm} lang={lang} />}
        right={
          <div className="flex flex-col gap-5 pt-14" data-phase={phase}>
            {main}
            {key}
          </div>
        }
      />
    );
  }
  return (
    <Dialog.Root open={!frozen} onOpenChange={(next) => !next && (phase === "filed" ? onFiled?.() : onClose?.())}>
      <Dialog.Portal>
        {/* As dark as on a computer: the letter is read on its own, not over the Post Office's manifest. */}
        <Dialog.Overlay className="fixed inset-0 z-dialog animate-fade-in" style={FULL_SCRIM} />
        <Dialog.Content data-testid="promotion-letter" data-phase={phase} aria-describedby={undefined} onOpenAutoFocus={focusMainAction} className="fixed inset-0 z-dialog flex flex-col gap-3 overflow-y-auto px-[max(14px,env(safe-area-inset-left))] pb-[max(18px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] focus:outline-none">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-ink px-3 py-1.5 font-display text-note font-bold text-letter">{t("townPost", lang)}</span>
            <Dialog.Close aria-label={t("close", lang)} className="btn btn-icon flex-none">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          <div key={phase} className={cn("mx-auto my-auto w-full max-w-[420px]", !calm && "motion-safe:animate-pop-in")}>
            {main}
          </div>
          <div className="sticky bottom-0 mx-auto w-full max-w-[420px]">{key}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A Commission, sealed: folded in three, the Crown's crest pressed in red wax, addressed by hand.
export function SealedLetter({ name, office = "promoOffice", lang }) {
  return (
    <div data-testid="promotion-sealed" className="relative flex min-h-[380px] flex-col items-center justify-center gap-2.5 overflow-hidden bg-letter px-5 py-8 text-ink" style={{ boxShadow: "0 4px 0 rgb(var(--pl-lip)), 0 18px 32px rgba(0,0,0,0.35)" }}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1/3" style={{ background: "linear-gradient(#F6EFDC, rgb(var(--pl-letter)))" }} />
      {["33%", "66%"].map((at) => (
        <span key={at} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t" style={{ top: at, borderColor: "rgba(107,74,43,0.18)" }} />
      ))}
      <span className="relative font-news text-fine font-extrabold uppercase tracking-[0.14em]" style={{ color: SEPIA }}>
        {t("promoEnvelope", lang)}
      </span>
      <span className="relative text-note font-bold" style={{ ...TYPE, color: SEPIA }}>
        {t(office, lang)}
      </span>
      <WaxSeal label={t("promoSealed", lang)} />
      <span className="relative font-news text-label italic">{name ? tf("promoByHand", lang, { name }) : t("promoByHandBearer", lang)}</span>
    </div>
  );
}

// Red sealing wax, a little uneven, the crest pressed into it and two pink ribbon ends under it.
export function WaxSeal({ label }) {
  return (
    <span role="img" aria-label={label} className="relative my-3.5 flex h-[108px] w-[108px] items-center justify-center" style={{ borderRadius: "46% 54% 50% 50% / 52% 48% 52% 48%", background: "#B8233F", boxShadow: "inset 0 -6px 0 #8E1530, inset 0 4px 0 #D9475E, 0 6px 10px rgba(80,0,20,0.35)" }}>
      <span aria-hidden="true" className="absolute -left-[26px] top-10 h-3 w-[30px] -rotate-12 bg-pop-deep" />
      <span aria-hidden="true" className="absolute -right-[26px] top-[52px] h-3 w-[30px] rotate-[10deg] bg-pop-deep" />
      <span aria-hidden="true" className="flex h-[70px] w-[70px] items-center justify-center rounded-full border-[3px] border-[#8E1530]">
        <svg width="38" height="38" viewBox="0 0 34 34" fill="none" stroke="#E8798B" strokeWidth="2.6">
          <path d="M17 3 29 8v8c0 8-5 13-12 15C10 29 5 24 5 16V8z" />
          <path d="M15 24V11l6 2.5-6 2.5" />
          <path d="M10.5 24.5h13" />
        </svg>
      </span>
    </span>
  );
}

// After filing: what the passport now says.
export function FiledLine({ letter, words: given = null, lang }) {
  const title = titleOf(letter?.grade);
  const words = given || (title.term ? tf("gradeTerm", lang, { title: t(title.key, lang), n: title.term }) : t(title.key, lang));
  return (
    <p role="status" data-testid="promotion-filed" className="m-0 flex flex-col gap-0.5 rounded-[16px] bg-paper px-4 py-3 shadow-lip">
      <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("promoFiledHead", lang)}</span>
      <span className="font-news text-[18px] font-extrabold leading-tight">{words}</span>
    </p>
  );
}

// The paper: heading, title, body, schedule, postal order, postscript, signature and (for a Commission) the seal.
function LetterPaper({ letter, name, torn, open, onTear, lang }) {
  const words = wordsOf(letter, lang);
  const commission = letter.kind === "commission";
  const own = letter.rows.filter((row) => row.own);
  const since = letter.rows.filter((row) => !row.own);
  return (
    <article
      aria-label={commission ? `${t("promoOffice", lang)}: ${words.heading}` : words.heading}
      data-kind={letter.kind}
      className="relative flex flex-col gap-2.5 bg-letter px-5 pb-4 pt-5 text-ink"
      style={{ boxShadow: "0 4px 0 rgb(var(--pl-lip)), 0 14px 28px rgba(0,0,0,0.35)" }}
    >
      {/* The creases of the letter's folds: thirds for a Commission, once for a Note. */}
      {(commission ? ["33%", "66%"] : ["50%"]).map((at) => (
        <span key={at} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t" style={{ top: at, borderColor: "rgba(107,74,43,0.13)" }} />
      ))}
      {commission ? (
        <div className="flex items-center gap-2.5">
          <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="#D8CDB2" strokeWidth="2.4">
            <path d="M17 3 29 8v8c0 8-5 13-12 15C10 29 5 24 5 16V8z" />
            <path d="M11 14l3 3 6-7" />
          </svg>
          <div className="flex flex-col">
            <span className="font-news text-fine font-extrabold uppercase tracking-[0.14em]" style={{ color: SEPIA }}>
              {t("promoHeading", lang)}
            </span>
            <span className="text-fine font-bold" style={{ ...TYPE, color: SEPIA }}>
              {t("promoOffice", lang)}
            </span>
          </div>
        </div>
      ) : (
        <span className="text-fine font-bold" style={{ ...TYPE, color: SEPIA }}>
          {t("promoOffice", lang)}
        </span>
      )}
      <h2 className="m-0 font-news text-[23px] font-extrabold uppercase leading-[1.08] tracking-[0.03em]">{words.heading}</h2>
      <p className="m-0 font-news text-read leading-[1.42]">{name ? tf("promoTo", lang, { name }) : t("promoToBearer", lang)}</p>
      <p className="m-0 font-news text-read leading-[1.42]">{words.body}</p>
      <section aria-label={t("promoSchedule", lang)} className="border bg-white px-3 py-2 text-note font-bold" style={{ ...TYPE, borderColor: VAR.lip, color: INK }}>
        {letter.rows.length ? (
          <>
            {own.length > 0 && <ScheduleHead>{t("promoSchedule", lang)}</ScheduleHead>}
            {own.length > 0 && <ScheduleRows rows={own} start={1} lang={lang} />}
            {since.length > 0 && <ScheduleHead className={own.length ? "mt-2" : ""}>{t("promoSince", lang)}</ScheduleHead>}
            {since.length > 0 && <ScheduleRows rows={since} start={own.length + 1} showGrade lang={lang} />}
          </>
        ) : (
          <p className="m-0 leading-snug">{t("promoNothing", lang)}</p>
        )}
      </section>
      <PostalOrder letter={letter} torn={torn} open={open} onTear={onTear} lang={lang} />
      <p className="m-0 -rotate-1 font-hand text-name font-bold leading-[1.08]" style={{ color: PEN }}>
        {tf("promoPs", lang, { ps: words.ps })}
      </p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="font-hand text-key font-bold leading-none" style={{ color: PEN }}>
            {t("promoSigned", lang)}
          </span>
          <span className="font-news text-fine italic text-dim">{t("promoSignedBy", lang)}</span>
        </div>
        {commission && <RibbonSeal grade={letter.grade} lang={lang} />}
      </div>
    </article>
  );
}

function ScheduleHead({ children, className }) {
  return (
    <div className={cn("text-fine tracking-[0.1em]", className)} style={{ color: SEPIA }}>
      {String(children).toUpperCase()}
    </div>
  );
}

function ScheduleRows({ rows, start, showGrade = false, lang }) {
  return (
    <ul className="m-0 mt-1 list-none p-0 leading-[1.3]">
      {rows.map((row, i) => (
        <li key={`${row.grade}|${row.id}`} className="flex gap-2 border-b py-[5px]" style={{ borderColor: "#C9D9EC" }}>
          <span aria-hidden="true">{start + i}.</span>
          <span className="flex-1">{tf(row.key, lang, fill(row.vars, lang))}</span>
          {showGrade && (
            <span className="shrink-0 text-fine" style={{ color: SEPIA }}>
              {tf("promoRowGrade", lang, { n: row.grade })}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

// The postal order: torn off along its perforation (the button), held before the Pro Shop opens, paid in once torn.
function PostalOrder({ letter, torn, open, onTear, lang }) {
  const numbers = letter.bonuses.map((bonus) => serial(bonus.grade));
  const no = numbers.length > 1 ? tf("promoOrdersNo", lang, { list: numbers.join(", ") }) : tf("promoOrderNo", lang, { n: numbers[0] || serial(letter.grade) });
  const coins = tf("promoOrderCoins", lang, { n: letter.total.toLocaleString("en-GB") });
  const breakdown = letter.bonuses.length > 1 && (
    <span className="shrink-0 text-right text-fine font-bold leading-[1.3]" style={{ ...TYPE, color: MONEY }}>
      {letter.bonuses.map((bonus) => (
        <span key={bonus.key} className="block">
          {tf("promoOrderLine", lang, { n: bonus.grade, coins: bonus.coins })}
        </span>
      ))}
    </span>
  );
  const face = (
    <span className="flex flex-1 items-end justify-between gap-2 px-3 py-2">
      <span className="flex flex-col">
        <span className="text-fine font-bold uppercase" style={{ ...TYPE, color: MONEY }}>
          {no}
        </span>
        <span className="font-news text-note font-bold" style={{ color: MONEY_DARK }}>
          {t("promoOrder", lang)}
        </span>
        <span className="font-display text-key font-bold leading-[1.1]" style={{ color: MONEY_DARK }}>
          {coins}
        </span>
        {!open && (
          <span className="font-news text-note font-bold" style={{ color: MONEY_DARK }}>
            {t("promoBeforeShop", lang)}
          </span>
        )}
      </span>
      {breakdown}
    </span>
  );
  const stub = (label, dotted) => (
    <span aria-hidden="true" className="flex w-[30px] shrink-0 items-center justify-center text-fine font-bold [writing-mode:vertical-rl]" style={{ ...TYPE, color: MONEY, borderRight: `3px dotted ${dotted}` }}>
      {label}
    </span>
  );
  if (!letter.bonuses.length) return null;
  if (!open) {
    return (
      <div role="group" aria-label={tf("promoHeldLabel", lang, { n: letter.total })} data-testid="promotion-order-held" className="flex border-2 border-dashed" style={{ background: "#E9F7F1", borderColor: MONEY }}>
        {stub(t("promoHeld", lang), "#8ED8BE")}
        {face}
      </div>
    );
  }
  if (torn) {
    // Torn off along the perforation: the stub stays on the letter, the order lifts away a little, franked paid in.
    return (
      <div role="group" aria-label={`${t("promoPaidIn", lang)}: ${coins}`} data-testid="promotion-order-paid" className="flex">
        <span aria-hidden="true" className="w-[30px] shrink-0" style={{ background: MINT, borderRight: `3px dotted ${MONEY}` }} />
        <span className="relative ml-1.5 flex flex-1 translate-y-1 -rotate-[1.5deg]" style={{ background: MINT, boxShadow: "0 6px 10px rgba(31,27,77,0.18)" }}>
          {face}
          <span aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 rotate-[-10deg] rounded-paper border-[3px] px-2 py-0.5 text-note font-bold uppercase" style={{ ...TYPE, borderColor: MONEY, color: MONEY, background: "rgba(255,255,255,0.55)" }}>
            {t("promoPaidIn", lang)}
          </span>
        </span>
      </div>
    );
  }
  return (
    <button type="button" aria-label={tf("promoTearLabel", lang, { n: letter.total })} data-testid="promotion-tear" onClick={onTear} className="flex min-h-11 w-full text-left" style={{ background: MINT, boxShadow: "0 4px 0 #8ED8BE" }}>
      {stub(t("promoOrderTear", lang), MONEY)}
      {face}
    </button>
  );
}

// The gold-foil seal with its two pink ribbon tails, the same as the passport's.
export function RibbonSeal({ grade, lang }) {
  return (
    <span className="relative block h-[102px] w-[76px] shrink-0">
      <span aria-hidden="true" className="absolute left-[14px] top-[42px] h-[46px] w-[18px] rotate-[14deg] bg-pop-deep [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]" />
      <span aria-hidden="true" className="absolute right-[14px] top-[42px] h-[46px] w-[18px] -rotate-[14deg] bg-pop-deep [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]" />
      <span role="img" aria-label={tf("bookletGrade", lang, { n: grade })} className="absolute left-1.5 top-0 flex h-16 w-16 items-center justify-center rounded-full bg-gold shadow-[0_4px_0_theme(colors.gold.lip)]">
        <span className="flex h-[46px] w-[46px] flex-col items-center justify-center rounded-full border-2 border-gold-lip text-center font-display font-bold">
          <span className="text-name leading-none">{grade}</span>
          <span className="text-fine" style={TYPE}>
            {t("promoSealGrade", lang)}
          </span>
        </span>
      </span>
    </span>
  );
}

// On a computer: the passport's data page beside the letter, its seal now the new grade.
export function PassportBeside({ state, letter, name, pressed = false, appointment = false, lang }) {
  const { settings } = usePuttlandiaSession();
  const save = getSave();
  const title = titleOf(letter.grade);
  const titleWords = title.term ? tf("gradeTerm", lang, { title: t(title.key, lang), n: title.term }) : t(title.key, lang);
  return (
    <div aria-label={tf("promoPassportBeside", lang, { n: letter.grade })} role="group" className="rounded-tile bg-[#24305E] p-4 shadow-[0_10px_0_#151C3A]">
      <div className="flex min-h-[420px] flex-col gap-3 rounded-[6px] bg-[#F3EEDF] p-[18px] text-ink">
        <span className="font-news text-fine font-extrabold uppercase tracking-[0.14em]" style={{ color: SEPIA }}>
          {t("bookletNation", lang)}
        </span>
        <div className="flex gap-3.5">
          {/* The passport's own picture (as the passport and the home chip have it), not the stand-in portrait. */}
          <span className="relative h-[116px] w-24 shrink-0 overflow-hidden border-4 border-white bg-sky shadow-[0_2px_5px_rgba(0,0,0,0.25)]">
            <LiveCitizen id={settings?.citizen} snapshot backdrop="bg-transparent" className="h-full w-full" />
          </span>
        <dl className="m-0 grid h-fit grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 font-news text-read">
          <dt className="italic" style={{ color: SEPIA }}>
            {t("bookletName", lang)}
          </dt>
          <dd className="m-0 font-extrabold">{name || t("promoBearer", lang)}</dd>
          <dt className="italic" style={{ color: SEPIA }}>
            {t("bookletTitle", lang)}
          </dt>
          <dd className={cn("m-0 font-extrabold", pressed && !appointment && "motion-safe:animate-[title-glow_1.2s_ease-out_forwards]")}>{titleWords}</dd>
          <dt className="italic" style={{ color: SEPIA }}>
            {t("bookletOf", lang)}
          </dt>
          <dd className="m-0 font-bold">{t(hasHome(state) ? "bookletOfHome" : "bookletOfTown", lang)}</dd>
          {(appointment || isEnumerator(state)) && (
            <>
              <dt className="italic" style={{ color: SEPIA }}>
                {t("bookletAppointment", lang)}
              </dt>
              <dd className={cn("m-0 font-extrabold", appointment && pressed && "motion-safe:animate-[title-glow_1.2s_ease-out_forwards]")}>{t("apptTitle", lang)}</dd>
            </>
          )}
        </dl>
        </div>
        <div className="mt-auto flex items-end justify-between">
          <span className="font-hand text-title font-bold">{name || ""}</span>
          <span className="relative">
            <span className={cn("block", pressed && !appointment && "motion-safe:animate-[seal-press_0.7s_cubic-bezier(.2,.9,.3,1.2)_both]")}>
              <GradeSeal grade={letter.grade} lang={lang} />
            </span>
            {pressed && !appointment && <span aria-hidden="true" className="pointer-events-none absolute inset-y-1 left-1/2 w-3 bg-white/80 opacity-0 blur-[2px] motion-safe:animate-[seal-glint_1s_ease-out_0.35s_1]" />}
          </span>
        </div>
        <div aria-hidden="true" className="flex flex-col text-note font-bold tracking-[0.1em] text-dim" style={TYPE}>
          {machineLines(name || "", passportNumber(save), letter.grade).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
