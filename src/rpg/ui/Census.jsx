import { useMemo, useState, useSyncExternalStore } from "react";
import { openAlmanac, useProvince } from "@/rpg/ui/Almanac";
import Crest from "@/rpg/ui/Crest";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { provinceShortName } from "@/lib/world";
import { PUTTINGTON, censusOf, sketchOf } from "@/rpg/census";
import { LeadArt } from "@/rpg/ui/lead-art";
import { defsFor, personName } from "@/rpg/quests/index";
import { getState as getMinistry, useMinistryState } from "@/rpg/store";
import { memoriesOf } from "@/rpg/ledger";
import { openGnomeRegister } from "@/rpg/ui/Gnomes";
import { InkStamp } from "@/rpg/ui/Moments";
import { TYPE, useTypewriter } from "@/rpg/ui/Deliveries";
import { DeskBoard, DeskTab, useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";
import { CensusStrip } from "@/rpg/ui/customs/CensusStrip";
import LiveCitizen from "@/components/game/LiveCitizen";
import { personByKey } from "@/people/registry";
import { championByKey } from "@/rpg/champion-people";
import { championOf } from "@/rpg/compendium/build";
import { ContentsPage, PartsPage, contentsFor } from "@/rpg/ui/CensusContents";
import { COLOR, VAR } from "@/design/tokens";

// The Census Book (step 2.9, src/rpg/census.js): a leather-bound ledger. The Enumerator's own page first (the knacks
// the narrator has noticed), then a folio per place: its name, the day it counted the player, and the persons
// enumerated there, each with a ribbon for where the friendship stands. Opened from the passport (openCensus).

let open = false;
// Where to open (a place's folio) and what to do once it is closed: a chapter's close opens the book at the province
// just counted, and its closing page follows when the book is shut (ChapterClose, docs/cinema.md moment 8).
let opening = { place: null, onClose: null };
const listeners = new Set();
export function openCensus({ place = null, onClose = null } = {}) {
  open = true;
  opening = { place, onClose };
  for (const listener of listeners) listener();
}
function closeCensus() {
  open = false;
  const after = opening.onClose;
  opening = { place: null, onClose: null };
  for (const listener of listeners) listener();
  after?.();
}
// The page a book opening at `place` turns to: that place's folio, or the first page.
export function pageOfPlace(sheets, place) {
  if (!place) return 0;
  const i = sheets.findIndex((sheet) => sheet.kind === "folio" && sheet.folio.place === place);
  return i < 0 ? 0 : i;
}
function useOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => false
  );
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];
const RIBBON = ["#B6AE98", COLOR.turf, COLOR.pop, "#C8322B"]; // stranger, acquaintance, friend, close friend
const SEPIA = "#6B4A2B";
const PEN = COLOR.pen;

const placeName = (place, lang) => (place === PUTTINGTON ? t("censusPuttington", lang) : provinceShortName(place) || place);

// The book on the screen: an app.overlay piece that draws nothing until it is opened.
export function CensusHost() {
  const isOpen = useOpen();
  const { lang } = useSettings();
  const state = useMinistryState();
  const book = useMemo(() => {
    if (!isOpen) return null;
    const today = dayKey();
    const defs = defsFor(state.quests, today);
    const census = censusOf(state, { defs });
    return census && { ...census, contents: contentsFor(state, { defs, today }) };
  }, [isOpen, state]);
  const [page, setPage] = useState(0);
  const wide = useWideScreen();
  useTypewriter();
  // Opened at a place: turn to its folio once, when the book opens.
  const [turnedFor, setTurnedFor] = useState(null);
  const wanted = isOpen && book && opening.place ? opening.place : null;
  if (wanted && turnedFor !== wanted) {
    setTurnedFor(wanted);
    setPage(pageOfPlace(sheetsOf(book, { wide }), wanted));
  } else if (!isOpen && turnedFor) setTurnedFor(null);
  if (!isOpen || !book) return null;
  if (wide) return <CensusSpread book={book} at={page} setAt={setPage} onClose={() => { closeCensus(); setPage(0); }} lang={lang} />;
  const sheets = sheetsOf(book);
  const pages = sheets.length;
  const at = Math.min(page, pages - 1);
  const close = () => {
    closeCensus();
    setPage(0);
  };
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          data-testid="census-book"
          aria-describedby={undefined}
          className="fixed inset-x-3 top-[max(1rem,env(safe-area-inset-top))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-dialog mx-auto flex max-w-[460px] flex-col gap-3 outline-none"
        >
          <Dialog.Title className="sr-only">{t("censusTitle", lang)}</Dialog.Title>
          {/* The binding: leather, a stitched spine, three index tabs and a ribbon. */}
          <div className="relative min-h-0 flex-1 rounded-l-md rounded-r-tile py-2.5 pl-4 pr-2.5" style={{ background: "linear-gradient(90deg, #4E2716, #6E3B24 20%, #7D4630)", boxShadow: "0 8px 0 #3A1D10, 0 14px 22px rgba(40,20,8,0.35)" }}>
            <span aria-hidden="true" className="absolute bottom-2.5 left-1 top-2.5 w-1.5 rounded" style={{ background: "repeating-linear-gradient(#C99A5B 0 6px, #8B5E2E 6px 10px)", opacity: 0.8 }} />
            <span aria-hidden="true" className="absolute -top-1.5 left-1/2 h-14 w-3" style={{ background: "#E0457B", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 85%, 0 100%)" }} />
            <div className="relative h-full overflow-y-auto" style={{ background: "#FBF7EC", boxShadow: "inset 8px 0 14px -10px rgba(60,30,10,0.45)" }}>
              <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(transparent 0 29px, rgba(168,195,224,0.35) 29px 30px)" }} />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-[26px] top-0 w-[1.5px]" style={{ background: "#E59A9A" }} />
              <Sheet sheet={sheets[at]} book={book} sheets={sheets} lang={lang} onGo={setPage} />
            </div>
          </div>
          {/* Turning the pages: round arrows, each saying where it goes; the close button between them. */}
          <nav className="flex items-center justify-between gap-3" aria-label={t("censusPages", lang)}>
            <button
              type="button"
              disabled={at === 0}
              onClick={() => setPage(at - 1)}
              aria-label={sheetName(sheets[at - 1], lang)}
              className="btn btn-icon disabled:invisible"
            >
              <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.6} />
            </button>
            <span className="flex items-center gap-3">
              <span className="rounded-full bg-paper px-3 py-1 text-note font-bold" style={TYPE}>
                {tf("censusPageOf", lang, { n: at + 1, of: pages })}
              </span>
              <Dialog.Close aria-label={t("censusClose", lang)} className="btn btn-icon">
                <X aria-hidden="true" size={20} strokeWidth={2.6} />
              </Dialog.Close>
            </span>
            <button
              type="button"
              disabled={at >= pages - 1}
              onClick={() => setPage(at + 1)}
              aria-label={at >= pages - 1 ? t("censusLastPage", lang) : sheetName(sheets[at + 1], lang)}
              className="btn btn-icon disabled:invisible"
            >
              <ChevronRight aria-hidden="true" size={22} strokeWidth={2.6} />
            </button>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The Enumerator's own page (FirstPage, below): who keeps the book and what the narrator has noticed.
// The book's pages in order: the contents first, ahead of everything (owner, 2026-11-17, m7 as built B11; on a
// computer a second contents sheet holds the monthly parts once there are any, `wide`); then, as milestone 4 laid
// them out (docs/design/m4-volume-one.md 10.2), once Volume One is filed the founding page; the Leads once there is a
// lead; the Enumerator's own page; a folio per place; and once filed, the last page.
export function sheetsOf(book, { wide = false } = {}) {
  const out = [{ kind: "contents" }];
  if (wide && book.contents?.parts?.length) out.push({ kind: "parts" });
  if (book.filed) out.push({ kind: "founding" });
  if (book.leads.length) out.push({ kind: "leads" });
  out.push({ kind: "enumerator" });
  book.folios.forEach((folio, i) => out.push({ kind: "folio", folio, n: i + 1 }));
  if (book.filed) out.push({ kind: "last" });
  return out;
}
function sheetName(sheet, lang) {
  if (!sheet) return "";
  if (sheet.kind === "folio") return placeName(sheet.folio.place, lang);
  return t({ founding: "censusFirstPage", leads: "censusLeadsTitle", contents: "censusContents", parts: "cmpContentsParts", enumerator: "censusEnumerator", last: "censusLastPage" }[sheet.kind], lang);
}
function Sheet({ sheet, book, sheets, lang, onGo, wide = false }) {
  if (!sheet) return null;
  const toFolio = (n) => onGo(sheets.findIndex((x) => x.kind === "folio" && x.n === n));
  const folioOf = (place) => {
    const i = book.folios.findIndex((f) => f.place === place);
    return i < 0 ? 0 : i + 1;
  };
  const contents = book.contents || { volumes: [], parts: [], next: null, prologue: false, quests: {} };
  if (sheet.kind === "contents") return <ContentsPage contents={contents} folios={book.folios} puttingtonPlace={PUTTINGTON} folioOf={folioOf} onGo={toFolio} withParts={!wide || !contents.parts.length} puttington={placeName(PUTTINGTON, lang)} lang={lang} />;
  if (sheet.kind === "parts") return <PartsPage contents={contents} folioOf={folioOf} onGo={toFolio} lang={lang} />;
  if (sheet.kind === "founding") return <FoundingPage book={book} lang={lang} />;
  if (sheet.kind === "leads") return <LeadsPage book={book} lang={lang} />;
  if (sheet.kind === "last") return <LastPage book={book} lang={lang} />;
  if (sheet.kind === "folio") return <Folio folio={sheet.folio} n={sheet.n} lang={lang} />;
  return <FirstPage book={book} lang={lang} />;
}

function FirstPage({ book, lang }) {
  const name = renderName(getSave()?.name) || t("passportGuestName", lang);
  return (
    <div className="relative flex flex-col gap-4 py-4 pl-[38px] pr-4">
      <div className="flex flex-col">
        <span className="text-[10px] font-bold tracking-[0.2em]" style={{ ...TYPE, color: SEPIA }}>
          {t("censusFrontispiece", lang)}
        </span>
        <h2 className="font-news text-title font-extrabold italic leading-tight">{t("censusEnumerator", lang)}</h2>
        <span className="font-hand text-key leading-tight" style={{ color: PEN }}>
          {name}
        </span>
      </div>
      <section aria-labelledby="census-knacks" className="flex flex-col gap-1.5">
        <h3 id="census-knacks" className="border-b-2 pb-0.5 text-[10px] font-bold tracking-[0.14em]" style={{ ...TYPE, color: SEPIA, borderColor: SEPIA }}>
          {t("censusNoticed", lang).toUpperCase()}
        </h3>
        {book.knacks.length ? (
          <ul className="flex flex-col gap-1">
            {book.knacks.map(({ knack, step }) => (
              <li key={knack} className="font-news text-read font-bold italic leading-snug" style={{ color: SEPIA }}>
                {tf(`knackLine_${Math.min(3, step)}`, lang, { what: t(`knack_${knack}`, lang) })}
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-news text-read italic" style={{ color: SEPIA }}>
            {t("censusNoKnacks", lang)}
          </p>
        )}
      </section>
      {/* The gnome register (milestone 5), kept at the back of the book once the census has begun. */}
      {Object.keys(getMinistry()?.gnomes?.reg || {}).length > 0 && (
        <button
          type="button"
          onClick={() => {
            closeCensus();
            openGnomeRegister();
          }}
          className="flex min-h-[44px] items-center gap-2 border-t-2 pt-2 text-left font-news text-read font-bold italic"
          style={{ borderColor: SEPIA }}
        >
          {t("gnomeRegister", lang)}
          <span aria-hidden="true" className="mb-1 flex-1 border-b border-dotted" style={{ borderColor: SEPIA }} />
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// A place's folio.
function Folio({ folio, n, lang }) {
  const rows = Math.max(4, folio.people.length + 1);
  // The province's crest as Standing has painted it (step 3.6): it opens the province's almanac page.
  const province = useProvince(folio.place === PUTTINGTON ? null : folio.place);
  return (
    <div className="relative flex flex-col gap-3 py-4 pl-[38px] pr-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold tracking-[0.2em]" style={{ ...TYPE, color: SEPIA }}>
            {tf("censusFolio", lang, { n: ROMAN[n - 1] || n }).toUpperCase()}
          </span>
          <h2 className="font-news text-title font-extrabold italic leading-tight">{wholeWords(placeName(folio.place, lang))}</h2>
          {!folio.counted && (
            <span className="font-news text-note italic" style={{ color: SEPIA }}>
              {t("censusNotYet", lang)}
            </span>
          )}
          {/* A founding province not yet counted names whom to ask (milestone 4, 2.2). */}
          {!folio.counted && folio.underway && (
            <span className="font-hand text-name font-bold leading-tight" style={{ color: PEN }} data-testid="census-underway">
              {t("censusUnderway", lang)}
            </span>
          )}
          {!folio.counted && folio.ask && (
            <span className="font-hand text-name font-bold leading-tight" style={{ color: PEN }} data-testid="census-ask">
              {tf("censusAskFor", lang, { who: personName(folio.ask, lang) })}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-start gap-1">
          {province && (
            <button type="button" onClick={() => openAlmanac(province.id)} aria-label={tf("provAlmanackOf", lang, { province: province.name })} className="rounded-md p-0.5" data-testid="census-crest">
              <Crest crest={province.crest} step={province.standing.step} name={province.name} size={54} lang={lang} />
            </button>
          )}
          {folio.counted && <InkStamp stamp={{ id: "counted", words: "censusCounted", sub: "", ink: COLOR.turfDark, shape: "circle", day: folio.counted }} size={74} rot={-12} lang={lang} />}
        </div>
      </div>
      <FolioSketch place={folio.place} lang={lang} />
      <section aria-labelledby={`census-people-${n}`} className="flex flex-col">
        <h3 id={`census-people-${n}`} className="grid grid-cols-[22px_1fr_auto] gap-2 border-b-2 pb-0.5 text-[9.5px] font-bold tracking-[0.12em]" style={{ ...TYPE, color: SEPIA, borderColor: SEPIA }}>
          <span aria-hidden="true">{t("censusNo", lang).toUpperCase()}</span>
          <span>{t("censusPersons", lang).toUpperCase()}</span>
          <span aria-hidden="true">{t("censusStanding", lang).toUpperCase()}</span>
        </h3>
        <ol>
          {Array.from({ length: rows }, (_, i) => {
            const who = folio.people[i];
            return (
              <li key={who?.key || `empty-${i}`} className="grid h-[30px] grid-cols-[22px_1fr_auto] items-end gap-2 border-b" style={{ borderColor: "#A8C3E0" }}>
                <span className="text-fine font-bold" style={{ ...TYPE, color: SEPIA }}>
                  {i + 1}
                </span>
                {who ? (
                  <>
                    <span className="truncate font-hand text-[21px] font-bold leading-none" style={{ color: PEN }}>
                      {personName(who.key, lang)}
                      <FondOf person={who.key} lang={lang} />
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-4 w-2.5" style={{ background: RIBBON[who.step] || RIBBON[0], clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%)" }} />
                      <span className="font-news text-note font-bold italic">{t(`censusStep_${who.step}`, lang)}</span>
                    </span>
                  </>
                ) : (
                  <span aria-hidden="true" className="col-span-2 tracking-[0.3em] text-[#B6AE98]" style={TYPE}>
                    . . . . . . . .
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      {/* The margins (milestone 4, 10.2): what the player chose there, in the Clerk's pen; P.'s count, in his pencil. */}
      {folio.chose?.length > 0 && (
        <ul className="flex flex-col gap-0.5" data-testid="census-chose">
          {folio.chose.map((note) => (
            <li key={note.key} className="font-hand text-name font-bold leading-tight" style={{ color: PEN }}>
              {note.line ? tf(note.key, lang, { line: t(note.line, lang) }) : t(note.key, lang)}
            </li>
          ))}
        </ul>
      )}
      {folio.note && (
        <p className="m-0 -rotate-2 self-end font-hand text-[18px] leading-tight opacity-85" style={{ color: SEPIA }} data-testid="census-pnote">
          {t(folio.note, lang)}
        </p>
      )}
      {/* A founding province's custom (step 3.8): its strip, once it has been played. */}
      <CensusStrip place={folio.place} lang={lang} />
      <PinnedChampion place={folio.place} lang={lang} />
    </div>
  );
}

// The place's pen sketch, drawn across the page under its name, and the pencil line saying where it was drawn from
// (src/rpg/census.js sketchOf). A picture that fails to load is simply not there; the line stays, as a note would.
function FolioSketch({ place, lang }) {
  const sketch = sketchOf(place);
  const [missing, setMissing] = useState(false);
  if (!sketch) return null;
  return (
    <figure className="m-0 -mb-1 flex flex-col items-center" data-testid="census-sketch">
      {!missing && <img src={sketch.src} alt="" aria-hidden="true" width={480} height={360} loading="lazy" decoding="async" onError={() => setMissing(true)} className="h-[150px] w-auto max-w-full -rotate-1 object-contain" />}
      <figcaption className="-mt-1 self-end pr-2 font-hand text-speech leading-tight opacity-85" style={{ color: SEPIA }}>
        {t(sketch.caption, lang)}
      </figcaption>
    </figure>
  );
}

// The champion's cabinet portrait, pinned in the folio's corner once their epilogue is done (m7 9.3): sepia, on a
// mount, with the name in the photographer's hand. A still picture, so a page turn never waits on a model.
function PinnedChampion({ place, lang }) {
  const state = useMinistryState();
  if (!place || place === PUTTINGTON || !state?.quests?.[`champion-${place}`]?.done) return null;
  const champ = championOf(place);
  if (!champ) return null;
  const body = championByKey(champ.key)?.body || personByKey(champ.key)?.id;
  const name = personName(champ.key, lang);
  if (!body || !name) return null;
  return (
    <figure data-testid="census-champion" className="relative m-0 mt-1 flex w-28 rotate-3 flex-col items-center gap-1 self-end rounded-[3px] px-2 pb-1.5 pt-2.5" style={{ background: "#E8D9BC", boxShadow: "inset 0 0 0 1px #C9B48A, inset 0 0 0 3px #E8D9BC, inset 0 0 0 4px #B89B5E, 0 6px 14px rgba(31,27,77,0.25)" }}>
      <span aria-hidden="true" className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full" style={{ background: `radial-gradient(circle at 35% 35%, #F08AA8, ${COLOR.popDeep} 60%, #7A1636)`, boxShadow: "0 1px 0 rgba(0,0,0,0.4)" }} />
      <LiveCitizen id={body} snapshot className="h-20 w-20 rounded-[2px] [filter:sepia(0.55)_contrast(1.05)]" backdrop="bg-[#D9C6A0]" />
      <figcaption className="flex flex-col items-center text-center leading-tight">
        <span className="font-news text-note font-bold italic text-[#4A2E1A]">{name}</span>
        <span className="font-news text-fine italic" style={{ color: SEPIA }}>
          {tf("chdFolioChampion", lang, { since: champ.since })}
        </span>
      </figcaption>
    </figure>
  );
}

// The founding page, restored at the finale: Peregrine's, then the Enumerator's own (10.2).
function FoundingPage({ book, lang }) {
  const name = renderName(getSave()?.name) || t("passportGuestName", lang);
  return (
    <div className="relative flex flex-col gap-3 py-4 pl-[38px] pr-4" data-testid="census-founding">
      <span className="text-[10px] font-bold tracking-[0.2em]" style={{ ...TYPE, color: SEPIA }}>
        {t("censusFirstPage", lang).toUpperCase()}
      </span>
      <h2 className="font-news text-note font-extrabold uppercase tracking-[0.12em]" style={{ color: SEPIA }}>
        {t("censusFoundingHead", lang)}
      </h2>
      <span className="font-news text-read italic" style={{ color: SEPIA }}>
        {t("censusFoundingSub", lang)}
      </span>
      <p className="m-0 font-news text-[26px] italic leading-tight" style={{ color: SEPIA }}>
        {t("censusFoundingEnumerator", lang)}
      </p>
      <svg aria-hidden="true" width="250" height="52" viewBox="0 0 280 70" className="opacity-60">
        <g stroke={SEPIA} strokeWidth="2" strokeLinecap="round">
          <path d="M10 10v20M17 10v20M24 10v20M31 10v20M6 26l30-12M50 10v20M57 10v20M64 10v20M71 10v20M46 26l30-12M90 10v20M97 10v20M104 10v20M111 10v20M86 26l30-12M130 10v20M137 10v20M10 44v20M17 44v20M24 44v20M31 44v20M6 60l30-12" />
        </g>
      </svg>
      <span className="-rotate-3 self-end font-hand text-[20px] font-bold opacity-80" style={{ color: SEPIA }}>
        {t("censusFoundingNote", lang)}
      </span>
      <div className="flex flex-col border-t border-dashed pt-2" style={{ borderColor: "rgba(107,74,43,0.4)" }}>
        <span className="text-[11px] font-bold tracking-[0.1em]" style={{ ...TYPE, color: SEPIA }}>
          {t("censusContinuedBy", lang).toUpperCase()}
        </span>
        <span className="font-hand text-page font-bold leading-none">{name}</span>
        <span className="font-news text-read italic" style={{ color: PEN }}>
          {t("censusRealm", lang)}
        </span>
      </div>
      {book.firstWords && (
        <p className="m-0 font-hand text-name font-bold leading-tight" style={{ color: PEN }}>
          {tf("censusFirstWords", lang, { line: t(book.firstWords, lang) })}
        </p>
      )}
      <InkStamp stamp={{ id: "filed", words: "stampCensusFiled", sub: "", ink: "#E0457B", shape: "double", day: book.filed }} size={84} rot={-12} lang={lang} />
    </div>
  );
}

// The Leads: Peregrine's four traces, pinned as each chapter's reading files them; a note at three, filed at four.
function LeadsPage({ book, lang }) {
  const found = book.leads.filter((lead) => lead.found).length;
  return (
    <div className="relative flex flex-col gap-3 py-4 pl-[38px] pr-4" data-testid="census-leads">
      <div className="flex flex-col">
        <span className="text-[10px] font-bold tracking-[0.2em]" style={{ ...TYPE, color: SEPIA }}>
          {t("censusLeadsTitle", lang).toUpperCase()}
        </span>
        <h2 className="font-news text-title font-extrabold italic leading-tight">{t("censusLeadsSub", lang)}</h2>
      </div>
      <div className="relative">
        <ul className="grid grid-cols-2 gap-x-2 gap-y-3">
          {book.leads.map((lead, i) => (
            <li key={lead.key} className="flex flex-col items-center gap-1">
              <span
                role="img"
                aria-label={lead.found ? t(lead.key, lang) : t("censusLeadEmpty", lang)}
                className={cn("relative block h-[84px] w-[112px]", lead.found ? "shadow-[0_2px_4px_rgba(0,0,0,0.2)]" : "border-[1.5px] border-dashed")}
                style={lead.found ? { transform: `rotate(${[-4, 3, -2, 4][i % 4]}deg)` } : { borderColor: "#B6AE98" }}
              >
                {lead.found && <LeadArt index={i} />}
                {lead.found && <span aria-hidden="true" className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full" style={{ background: COLOR.goldLip, boxShadow: "0 2px 0 #8B6334" }} />}
              </span>
              <span className="text-center text-[11px] font-bold leading-tight" style={{ ...TYPE, color: SEPIA }}>
                {lead.found ? t(lead.key, lang).split(":")[0] : t("censusLeadEmpty", lang)}
              </span>
            </li>
          ))}
        </ul>
        {book.filed && (
          <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[16deg] border-4 px-4 py-1 text-[32px] font-bold tracking-[0.3em] opacity-55 mix-blend-multiply" style={{ ...TYPE, borderColor: "#E0457B", color: "#E0457B" }}>
            {t("censusFiledStamp", lang).toUpperCase()}
          </span>
        )}
      </div>
      {found >= 3 && (
        <p className="m-0 -rotate-1 font-hand text-name font-bold leading-tight" style={{ color: PEN }}>
          {t("censusLeadsThree", lang)}
        </p>
      )}
      {book.filed && (
        <p className="m-0 font-hand text-name font-bold leading-tight" style={{ color: PEN }}>
          {t("censusLeadsFiled", lang)}
        </p>
      )}
    </div>
  );
}

// The last page: the census filed, the Clerk's hand, Fold's archive ticket voided, and the next folio waiting.
function LastPage({ book, lang }) {
  const next = book.folios.length + 1;
  return (
    <div className="relative flex min-h-full flex-col gap-3 py-4 pl-[38px] pr-4" data-testid="census-last">
      <div className="flex flex-col">
        <span className="text-[10px] font-bold tracking-[0.2em]" style={{ ...TYPE, color: SEPIA }}>
          {t("censusLastPage", lang).toUpperCase()}
        </span>
        <h2 className="font-news text-title font-extrabold italic leading-tight">{t("censusLastHead", lang)}</h2>
      </div>
      <ul className="flex flex-col text-note font-bold leading-relaxed" style={TYPE}>
        {book.folios.filter((folio) => folio.counted).map((folio) => (
          <li key={folio.place} className="flex gap-1">
            <span>{placeName(folio.place, lang)}</span>
            <span aria-hidden="true" className="mb-1 flex-1 border-b border-dotted" style={{ borderColor: SEPIA }} />
            <span>{t("censusCounted", lang).toLowerCase()}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-hand text-[26px] font-bold" style={{ color: PEN }}>
            {t("censusLastBy", lang)}
          </span>
          <span className="font-news text-note italic">{tf("censusLastWhere", lang, { day: book.filed })}</span>
        </div>
        <InkStamp stamp={{ id: "filed-last", words: "stampCensusFiled", sub: "", ink: "#E0457B", shape: "double", day: book.filed }} size={80} rot={-9} lang={lang} />
      </div>
      <div className="relative self-start rotate-3 bg-[#C9C6BE] px-3 py-2 shadow-[0_2px_4px_rgba(0,0,0,0.2)]">
        <div className="text-[11px] font-bold uppercase" style={TYPE}>
          {t("censusArchiveTicket", lang)}
        </div>
        <div className="text-[11px]" style={TYPE}>
          {t("censusArchiveMatter", lang)}
        </div>
        <span className="font-hand text-[18px] font-bold" style={{ color: PEN }}>
          F.
        </span>
        <span className="absolute right-2 top-2 -rotate-[8deg] border-2 px-1.5 text-read font-bold uppercase" style={{ ...TYPE, borderColor: "#C8322B", color: "#C8322B" }}>
          {t("censusArchiveVoid", lang)}
        </span>
      </div>
      <div className="mt-auto flex flex-col gap-0.5 border-[1.5px] border-dashed p-3" style={{ borderColor: "#B6AE98" }}>
        <span className="text-[11px] font-bold uppercase" style={{ ...TYPE, color: SEPIA }}>
          {tf("censusNextFolio", lang, { n: ROMAN[next - 1] || next })}
        </span>
        <span className="font-news text-[20px] font-extrabold italic text-[#8F8770]">{t("censusNotYet", lang).split(".")[0]}.</span>
        <span className="font-news text-note italic" style={{ color: SEPIA }}>
          {t("censusNextBlank", lang)}
        </span>
      </div>
    </div>
  );
}

// A love found by a gift (step 3.7), pencilled in the margin after the name: "fond of pie". Never a puzzle.
function FondOf({ person, lang }) {
  const state = useMinistryState();
  const tags = [...new Set(memoriesOf(state?.ledger, person).filter((m) => m.quest === "gift:loved").map((m) => m.choice))].slice(0, 2);
  if (!tags.length) return null;
  return (
    <span className="ml-2 font-hand text-label font-semibold" style={{ color: "#7A7468" }} data-testid="census-fond">
      {tags.map((tag) => tf("giftMargin", lang, { taste: t(`taste_${tag}`, lang) })).join(", ")}
    </span>
  );
}

// --- On a computer (C17; approved on the canvas "Ministry Permits: milestone 2 on a computer", 2026-11-16) ------------

// The book lies open: two pages at once on its leather, the index tabs above (the contents and each place), the
// ribbon down the spine, and the turning keys at the foot. Spreads pair the pages in order: the contents beside the
// first folio, then folios two by two.
function CensusSpread({ book, at, setAt, onClose, lang }) {
  const sheets = sheetsOf(book, { wide: true });
  const pages = sheets.length;
  const spreads = Math.ceil(pages / 2);
  const spread = Math.min(Math.floor(at / 2), spreads - 1);
  const left = spread * 2;
  const right = left + 1 < pages ? left + 1 : null;
  const pageOf = (n) => <Sheet sheet={sheets[n]} book={book} sheets={sheets} lang={lang} onGo={setAt} wide />;
  // One tab a spread, named for its left-hand page (the whole book once filed is nine pages: a tab each would not fit).
  const tab = (n, label) => (
    <DeskTab key={n} selected={n === left} onClick={() => setAt(n)} testid={`census-tab-${n}`}>
      <span className="whitespace-nowrap">{label}</span>
    </DeskTab>
  );
  return (
    <DeskBoard
      onClose={onClose}
      title={t("censusTitle", lang)}
      lang={lang}
      testid="census-book"
      tabs={Array.from({ length: spreads }, (_, k) => {
        const sheet = sheets[k * 2];
        return tab(k * 2, sheetName(sheet, lang));
      })}
      surfaceClassName="rounded-[16px] overflow-hidden"
      surfaceStyle={{ background: "#4E2716" }}
    >
      <div className="relative m-6 mb-0 flex min-h-0 flex-1 rounded-[10px] p-3" style={{ background: "#6E3B24", boxShadow: "0 8px 0 #3A1D10" }}>
        <CensusPage side="left">{pageOf(left)}</CensusPage>
        <CensusPage side="right">{right != null ? pageOf(right) : null}</CensusPage>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-1/2 top-3 w-1 -translate-x-1/2" style={{ background: "rgba(60,30,10,0.35)" }} />
        <span aria-hidden="true" className="pointer-events-none absolute -top-2 left-1/2 h-16 w-3.5 -translate-x-1/2" style={{ background: "#E0457B", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 85%, 0 100%)" }} />
      </div>
      <nav className="mx-6 my-3 flex items-center justify-between gap-3" aria-label={t("censusPages", lang)}>
        <button type="button" disabled={spread === 0} onClick={() => setAt(left - 2)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-[#3A1D10] pl-3 pr-5 text-read font-extrabold text-[#FFF3D6] disabled:invisible">
          <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.6} />
          {left - 2 <= 0 ? sheetName(sheets[0], lang) : sheetName(sheets[left - 1], lang)}
        </button>
        <span className="text-note font-bold text-[#FFF3D6]" style={TYPE}>
          {tf("censusPageOf", lang, { n: right != null ? `${left + 1}–${right + 1}` : left + 1, of: pages })}
        </span>
        <button type="button" disabled={spread >= spreads - 1} onClick={() => setAt(left + 2)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-[#3A1D10] pl-5 pr-3 text-read font-extrabold text-[#FFF3D6] disabled:invisible">
          {sheets[left + 2] ? sheetName(sheets[left + 2], lang) : t("censusLastPage", lang)}
          <ChevronRight aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      </nav>
    </DeskBoard>
  );
}

// One page of the spread: the book's ruled paper, its margin line, shaded towards the spine.
function CensusPage({ side, children }) {
  return (
    <div
      className={cn("relative min-w-0 flex-1 overflow-y-auto", side === "left" ? "rounded-l-md" : "rounded-r-md")}
      style={{ background: "#FBF7EC", boxShadow: side === "left" ? "inset -18px 0 22px -16px rgba(60,30,10,0.5)" : "inset 18px 0 22px -16px rgba(60,30,10,0.5)" }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(transparent 0 29px, rgba(168,195,224,0.35) 29px 30px)" }} />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-[26px] top-0 w-[1.5px]" style={{ background: "#E59A9A" }} />
      <div className="relative px-3">{children}</div>
    </div>
  );
}

// A place's name breaks only between its words, never at a hyphen: "Pink-Beak Atoll" (mobile review R12).
function wholeWords(name) {
  const words = String(name || "").split(" ");
  return words.flatMap((word, index) => [index ? " " : null, <span key={index} className="whitespace-nowrap">{word}</span>]);
}
