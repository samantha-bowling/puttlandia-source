import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DeskCard, useWideScreen } from "@/design/desk";
import { dateLocale, t, tf } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { BOARD_MONTHS, boardRosettes, cabinetHolds, framedCardOnSill } from "@/rpg/keepsakes";
import { CABINET_SHOWS } from "@/rpg/compendium/cabinet";
import { BOSS_PAR, bossNameOf, provinceShortName } from "@/lib/world";
import { personName } from "@/rpg/quests/index";
import { useMinistryState } from "@/rpg/store";
import { focusMain } from "@/rpg/ui/focus";
import { ShowRosette } from "@/rpg/ui/ShowRosette";
import { COLOR } from "@/design/tokens";

// Milestone 5's keepsakes on screen (docs/design/m5-pastimes.md 5.11; the canvas, Keep boards): the hand-over (the
// keepsake on a pool of light, a kraft tag tied with red thread) and the Rosette Board's months, read in the garden.
// The pictures are renders of the dressed garden models (public/keepsakes).

export const KEEPSAKE_PICTURE = Object.freeze({ hammerpic: "/keepsakes/hammerpic.png", recipe: "/keepsakes/recipe.png", rosetteboard: "/keepsakes/rosetteboard.png", curiocabinet: "/keepsakes/curiocabinet.png" });
const PLACE_WORD = Object.freeze({ best: "showBest", first: "showFirst", second: "showSecond", commended: "showHC" });

// What milestone 7's keepsakes show in the garden (src/game/keepsake-dress.js), in the player's language: the cabinet's
// curios with their tags and its plate, and the champion's card for the frame on the sill (as on the honours board).
export function cabinetLook(state, lang) {
  return { curios: cabinetHolds(state).slice(0, CABINET_SHOWS).map((item) => ({ kind: item.curio, tag: tf("cabTag", lang, { n: item.n }) })), plate: t("homePiece_curiocabinet", lang) };
}
export function framedCardLook(state, lang) {
  const champ = framedCardOnSill(state);
  if (!champ) return null;
  return {
    official: t("chdCardOfficial", lang),
    title: bossNameOf(champ.province),
    rows: [
      [t("chdCardPar", lang), String(BOSS_PAR)],
      [t("chdCardStrokes", lang), String(champ.card)],
    ],
    signed: tf("chdCardSigned", lang, { name: personName(champ.key, lang), since: champ.since }),
  };
}

// The bottom sheet a keepsake is read in, on a phone.
const SHEET = "fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[88dvh] max-w-[560px] flex-col gap-3 overflow-y-auto rounded-t-[28px] bg-paper px-4 pb-5 pt-2 text-ink outline-none";

// The keepsake on its pool of light (decoration: the tag beside it names it).
export function KeepsakeSpot({ piece, size = 160, className = "" }) {
  return (
    <span aria-hidden="true" className={`relative block shrink-0 ${className}`} style={{ width: size, height: size }}>
      <span className="absolute inset-x-[2%] bottom-0 top-[6%] rounded-full" style={{ background: "radial-gradient(closest-side, #FFF3C9 0%, rgba(255,243,201,0.6) 55%, rgba(255,243,201,0) 100%)" }} />
      <img src={KEEPSAKE_PICTURE[piece]} alt="" className="relative h-full w-full object-contain" />
    </span>
  );
}

// The kraft tag a keepsake is handed over with: a punched hole and a loop of red thread.
export function KeepsakeTag({ piece, line, lang, big = false }) {
  return (
    <div
      className="relative -rotate-[1.2deg] rounded-[4px_14px_14px_4px] py-3 pl-9 pr-4 text-[#3B2410] shadow-[0_4px_0_#A9824A]"
      style={{ background: "radial-gradient(rgba(90,60,20,0.1) 1px, transparent 1px) 0 0/6px 6px, #D8B47A" }}
      data-testid="keepsake-tag"
    >
      <span aria-hidden="true" className="absolute left-3 top-1/2 -mt-1.5 h-3 w-3 rounded-full bg-paper shadow-[inset_0_0_0_2px_#A9824A]" />
      <svg aria-hidden="true" width="40" height="30" viewBox="0 0 40 30" className="absolute -left-5 top-1/2 -mt-5">
        <path d="M40 22 C 26 22 18 4 4 12 C -2 16 6 24 14 18" stroke="#C8322B" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </svg>
      <span className="block font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#8A3B12]">{t("favChainKeepsake", lang)}</span>
      <b className={`mt-0.5 block font-display font-bold leading-tight text-ink ${big ? "text-head" : "text-name"}`}>{t(`homePiece_${piece}`, lang)}</b>
      {line && <span className="mt-1 block text-note font-bold text-[#5A3A1A]">{line}</span>}
    </div>
  );
}

// The hand-over: the keepsake and its tag side by side (on a computer, the keepsake above its tag).
export function KeepsakeGift({ piece, line, lang, stacked = false }) {
  if (!KEEPSAKE_PICTURE[piece]) return null;
  if (stacked) {
    return (
      <div className="flex flex-col items-center gap-3">
        <KeepsakeSpot piece={piece} size={220} />
        <div className="w-full">
          <KeepsakeTag piece={piece} line={line} lang={lang} big />
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center">
      <KeepsakeSpot piece={piece} size={150} className="-my-3 -ml-2" />
      <div className="min-w-0 flex-1">
        <KeepsakeTag piece={piece} line={line} lang={lang} />
      </div>
    </div>
  );
}

function MonthRow({ month, place, newest, lang }) {
  const name = new Date(`${month}-15T12:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <li className="grid grid-cols-[36px_1fr_auto] items-center gap-3 rounded-2xl bg-white px-3.5 py-2 shadow-[0_3px_0_rgb(var(--pl-lip))]">
      <ShowRosette lang={lang} place={place} width={26} />
      <span className="flex flex-col">
        <b className="text-read">{name}</b>
        <span className="text-note font-bold text-dim">{t(PLACE_WORD[place], lang)}</span>
      </span>
      {newest && <span className="font-mono text-fine font-bold uppercase tracking-[0.1em] text-turf-dark">{t("keepBoardNewest", lang)}</span>}
    </li>
  );
}

// Tapping the Rosette Board in the garden: its months, newest first, and the room left on it.
export function RosetteBoardSheet({ onClose, onMove }) {
  const { lang } = useSettings();
  const state = useMinistryState();
  const wide = useWideScreen();
  const rows = boardRosettes(state);
  const room = Math.max(0, BOARD_MONTHS - rows.length);
  const list = (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="rosette-board-months">
      {rows.map((row, i) => (
        <MonthRow key={row.month} month={row.month} place={row.place} newest={i === 0} lang={lang} />
      ))}
      {room > 0 && (
        <li className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-dash px-3.5 py-2.5 text-note font-bold text-dim">
          <span aria-hidden="true" className="h-[30px] w-[30px] rounded-full border-2 border-dashed border-dash" />
          {tf("keepBoardRoom", lang, { n: room })}
        </li>
      )}
    </ul>
  );
  const footer = <p className="m-0 text-note font-bold text-dim">{t("keepBoardFoot", lang)}</p>;
  const keys = (
    <div className="mt-auto grid grid-cols-2 gap-2.5">
      <button type="button" onClick={onMove} className="btn btn-secondary">
        {t("keepBoardMove", lang)}
      </button>
      <button type="button" data-autofocus onClick={onClose} className="btn btn-primary">
        {t("favThanksClose", lang)}
      </button>
    </div>
  );
  if (wide) {
    return (
      <DeskCard
        title={t("homePiece_rosetteboard", lang)}
        onClose={onClose}
        lang={lang}
        testid="rosette-board"
        surfaceClassName="bg-paper"
        left={
          <div className="flex h-full items-center justify-center rounded-3xl" style={{ background: "radial-gradient(ellipse at 50% 72%, #FFF3C9 0%, #FBEFD6 45%, #EAD9B4 100%)" }}>
            <img src={KEEPSAKE_PICTURE.rosetteboard} alt="" className="w-[88%] object-contain" />
          </div>
        }
        right={
          <>
            <span className="font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{t("keepBoardFrom", lang)}</span>
            <b aria-hidden="true" className="-mt-2 font-display text-title font-bold leading-tight">{t("homePiece_rosetteboard", lang)}</b>
            {list}
            {footer}
            {keys}
          </>
        }
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="rosette-board" className={SHEET}>
          <div className="relative flex items-end gap-1">
            <KeepsakeSpot piece="rosetteboard" size={120} />
            <div className="pb-3 pr-12">
              <span className="block font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{t("keepBoardIn", lang)}</span>
              <Dialog.Title className="m-0 font-display text-head font-bold leading-tight">{t("homePiece_rosetteboard", lang)}</Dialog.Title>
            </div>
            <Dialog.Close aria-label={t("close", lang)} className="absolute right-0 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lip">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          {list}
          {footer}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The cabinet of curiosities, read (docs/design/m7-compendium.md B19; the canvas, KeepCabinetCard and KeepDesk): every
// dealt province the player has counted, newest first, its part number on a paper tag and the keepsake it gave. The
// shelves hold the newest dozen; this list holds every one.
function CabinetMark({ size = 96 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 96 96" className="shrink-0">
      <rect x="20" y="6" width="56" height="84" rx="4" fill="#574836" />
      <rect x="16" y="4" width="64" height="6" rx="2" fill="#4A3B2B" />
      <rect x="25" y="12" width="46" height="70" rx="2" fill="#E8F2F7" opacity="0.92" />
      <path d="M48 12 V82" stroke="#574836" strokeWidth="3" />
      <path d="M25 34 H71 M25 58 H71" stroke="#7c6a4e" strokeWidth="3" />
      <ellipse cx="34" cy="30" rx="5" ry="3" fill="#8a7d6e" />
      <rect x="54" y="24" width="8" height="8" rx="1" fill="#e8a825" />
      <circle cx="36" cy="53" r="4" fill={COLOR.pen} />
      <rect x="56" y="48" width="9" height="8" rx="1" fill="#b63735" />
      <rect x="30" y="74" width="8" height="6" rx="1" fill="#f9f5ec" />
    </svg>
  );
}

export function CabinetSheet({ onClose, onMove }) {
  const state = useMinistryState();
  const { lang } = useSettings();
  const wide = useWideScreen();
  const items = cabinetHolds(state);
  const list = (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="cabinet-list">
      {items.map((item, i) => (
        <li key={item.province} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_3px_0_rgb(var(--pl-lip))]">
          <span className={`shrink-0 border border-dash bg-paper px-1.5 py-0.5 font-mono text-xs font-bold ${i % 2 ? "rotate-2" : "-rotate-2"}`}>{tf("cabTag", lang, { n: item.n })}</span>
          <span className="flex min-w-0 flex-col">
            <b className="text-name leading-tight">{provinceShortName(item.province) || item.province}</b>
            <span className="text-note font-bold text-dim">{t(item.key, lang)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
  const footer = items.length > CABINET_SHOWS && <p className="m-0 text-note font-bold text-dim">{tf("cabFoot", lang, { n: CABINET_SHOWS })}</p>;
  const keys = (
    <div className="mt-auto grid grid-cols-2 gap-2.5">
      <button type="button" onClick={onMove} className="btn btn-secondary">
        {t("keepBoardMove", lang)}
      </button>
      <button type="button" data-autofocus onClick={onClose} className="btn btn-primary">
        {t("favThanksClose", lang)}
      </button>
    </div>
  );
  const intro = <p className="m-0 font-news text-note italic text-dim">{t("cabIntro", lang)}</p>;
  if (wide) {
    return (
      <DeskCard
        title={t("homePiece_curiocabinet", lang)}
        onClose={onClose}
        lang={lang}
        testid="curio-cabinet"
        surfaceClassName="bg-paper"
        left={
          <div className="flex h-full items-center justify-center rounded-3xl" style={{ background: "radial-gradient(ellipse at 50% 72%, #FFF3C9 0%, #FBEFD6 45%, #EAD9B4 100%)" }}>
            <CabinetMark size={260} />
          </div>
        }
        right={
          <>
            <span className="font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{t("cabFrom", lang)}</span>
            <b aria-hidden="true" className="-mt-2 pr-14 font-display text-title font-bold leading-tight">{t("homePiece_curiocabinet", lang)}</b>
            {intro}
            {list}
            {footer}
            {keys}
          </>
        }
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="curio-cabinet" className={SHEET}>
          <div className="relative flex items-end gap-3">
            <CabinetMark size={96} />
            <div className="pb-3 pr-12">
              <span className="block font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{t("cabFrom", lang)}</span>
              <Dialog.Title className="m-0 font-display text-head font-bold leading-tight">{t("homePiece_curiocabinet", lang)}</Dialog.Title>
            </div>
            <Dialog.Close aria-label={t("close", lang)} className="absolute right-0 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lip">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          {intro}
          {list}
          {footer}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Volume Two's recipe card (docs/design/m8-volume-two.md 6.2): propped on the shelf by the door, and read when tapped,
// in the East Miller's hand. Written, so said in no voice: the card speaks for him.
const EAST_MILLER = "local:windmill-canton:east-miller";
export function RecipeCardSheet({ onClose }) {
  const { lang } = useSettings();
  const wide = useWideScreen();
  const card = (
    <div data-testid="recipe-card" className="flex rotate-[-1.5deg] flex-col gap-2 rounded-paper bg-letter px-5 py-4 text-ink shadow-paper">
      <span className="font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{personName(EAST_MILLER, lang)}</span>
      {/* voice: written on a card, read silently */}
      <p className="m-0 font-hand text-head font-bold leading-snug">{t("vo2T44", lang)}</p>
    </div>
  );
  const close = (
    <button type="button" data-autofocus onClick={onClose} className="btn btn-primary">
      {t("favThanksClose", lang)}
    </button>
  );
  if (wide) {
    return <DeskCard title={t("vo2TableTitle", lang)} onClose={onClose} lang={lang} testid="recipe-sheet" surfaceClassName="bg-paper" className="w-[min(560px,92vw)] grid-cols-1" left={null} right={<div className="flex flex-col gap-5 pt-12">{card}{close}</div>} />;
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="recipe-sheet" className={SHEET}>
          <Dialog.Title className="m-0 pr-12 font-display text-head font-bold leading-tight">{t("vo2TableTitle", lang)}</Dialog.Title>
          <Dialog.Close aria-label={t("close", lang)} className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lip">
            <X className="h-5 w-5" strokeWidth={2.8} />
          </Dialog.Close>
          {card}
          {close}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
