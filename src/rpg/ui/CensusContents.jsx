import { formatDate } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { provinceShortName } from "@/lib/world";
import { PACKS } from "@/lib/chapters/packs";
import { nextPlace, partsOf, shelfOf } from "@/rpg/compendium/shelf";
import { contextFor } from "@/rpg/quests/runtime";
import { TYPE } from "@/rpg/ui/Deliveries";
import { COLOR } from "@/design/tokens";

// The Census Book's contents (owner, 2026-11-17, as built B11): its first page, ahead of the Enumerator's. Every place
// in the order it was counted: where it began, each volume's chapters with their stamps, the next volume's day, and
// the monthly parts by number. A row with a page opens it. On a computer it is a spread: the volumes left, the parts
// right (a second sheet once there is a part).

const SEPIA = "#6B4A2B";
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const day = (iso) => (iso ? formatDate(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "long" }) : "");

// The contents, worked out from the player's progress: { volumes, next, parts, prologue, quests }.
export function contentsFor(state, { defs, today }) {
  const volumes = shelfOf(state, { defs, day: today });
  return {
    volumes,
    next: nextPlace(volumes, today),
    parts: partsOf(state, { packs: PACKS, defs, ctx: contextFor(state) }),
    prologue: Boolean(state?.quests?.prologue?.done),
    quests: state?.quests || {},
  };
}

function Head({ children }) {
  return (
    <h3 className="mt-1 border-b-2 pb-0.5 text-[10px] font-bold tracking-[0.16em]" style={{ ...TYPE, color: SEPIA, borderColor: SEPIA }}>
      {children}
    </h3>
  );
}

// A row's state: a stamp once counted or filed, else a pencilled word.
function Mark({ status, lang }) {
  if (status === "counted" || status === "filed")
    return (
      <span className="shrink-0 rotate-[-6deg] rounded-[3px] border-2 px-1.5 text-[10px] font-bold tracking-[0.12em]" style={{ ...TYPE, color: COLOR.turfDark, borderColor: COLOR.turfDark }}>
        {t(status === "filed" ? "cmpContentsFiled" : "censusCounted", lang).toUpperCase()}
      </span>
    );
  const word = { open: "cmpContentsOpen", notyet: "cmpContentsNotYet", letter: "cmpPart_letter", later: "cmpPart_later", papers: "cmpPart_papers" }[status] || "cmpContentsNotYet";
  const hot = status === "open" || status === "letter";
  return (
    <span className="shrink-0 font-hand text-lg font-bold leading-none" style={{ color: hot ? COLOR.popDeep : SEPIA }}>
      {t(word, lang)}
    </span>
  );
}

function Row({ n, name, status, onOpen, big = false, lang }) {
  const body = (
    <>
      <span className="min-w-8 shrink-0 whitespace-nowrap pr-1 text-fine font-bold" style={{ ...TYPE, color: SEPIA }}>
        {n}
      </span>
      <span className={big ? "font-news text-name font-extrabold italic" : "font-news text-read font-bold italic"}>{name}</span>
      <span aria-hidden="true" className="flex-1 translate-y-[-3px] border-b border-dotted" style={{ borderColor: "#B8A27A" }} />
      <Mark status={status} lang={lang} />
    </>
  );
  return (
    <li>
      {onOpen ? (
        <button type="button" onClick={onOpen} className="flex min-h-[30px] w-full items-baseline gap-2 text-left">
          {body}
        </button>
      ) : (
        <span className="flex min-h-[30px] w-full items-baseline gap-2">{body}</span>
      )}
    </li>
  );
}

const statusOf = (done, open) => (done ? "counted" : open ? "open" : "notyet");

// The first sheet: where it began, the volumes and the next volume's day; the parts too while they are few enough for
// one page (on a phone: always, the page scrolls).
export function ContentsPage({ contents, folios = [], folioOf, onGo, withParts, puttington, puttingtonPlace = "puttington", lang }) {
  const go = (place) => {
    const n = folioOf(place);
    return n ? () => onGo(n) : null;
  };
  const quests = contents.quests || {};
  // The volume the next one waits for, and every folio no row above or below names (a frontier province with friends
  // in it, a champion's), so each page of the book has a line here.
  const before = contents.volumes.find((v) => v.number === (contents.next?.number || 0) - 1) || null;
  const listed = new Set([puttingtonPlace, ...contents.volumes.flatMap((v) => v.chapters.map((c) => c.province)), ...contents.parts.map((p) => p.province)]);
  const others = folios.filter((folio) => !listed.has(folio.place));
  return (
    <div data-testid="census-contents" className="relative flex flex-col gap-2 py-4 pl-[38px] pr-4">
      <span className="text-center text-[11px] font-bold tracking-[0.3em]" style={{ ...TYPE, color: SEPIA }}>
        {t("censusContents", lang).toUpperCase()}
      </span>
      <span className="text-center font-news text-read italic" style={{ color: SEPIA }}>
        {t("cmpContentsSub", lang)}
      </span>
      <ol className="flex flex-col">
        <Row n="" name={puttington} status={contents.prologue ? "counted" : "notyet"} onOpen={go(puttingtonPlace)} big lang={lang} />
      </ol>
      {contents.volumes.map((volume) => (
        <section key={volume.id} aria-label={t(volume.title, lang)} className="flex flex-col gap-1">
          <Head>
            {t(`cmpOrdinal_${volume.number}`, lang).toUpperCase()} · {t(volume.title, lang).toUpperCase()}
          </Head>
          <ol className="flex flex-col">
            {volume.chapters.map((chapter, i) => (
              <Row key={chapter.quest} n={ROMAN[i]} name={provinceShortName(chapter.province) || chapter.province} status={statusOf(chapter.done, quests[chapter.quest] && !chapter.done)} onOpen={go(chapter.province)} lang={lang} />
            ))}
            {volume.finale.title && <Row n="" name={t(volume.finale.title, lang)} status={volume.filed || volume.finale.done ? "filed" : quests[volume.finale.quest] ? "open" : "notyet"} big lang={lang} />}
          </ol>
        </section>
      ))}
      {contents.next && (
        <section className="flex flex-col gap-1">
          <Head>
            {t(`cmpOrdinal_${contents.next.number}`, lang).toUpperCase()} · {t("cmpContentsNextVolume", lang).toUpperCase()}
          </Head>
          <p className="flex items-baseline gap-2 font-news text-read italic" style={{ color: SEPIA }}>
            <span className="min-w-8 shrink-0" />
            {/* Dated only once the next volume's file names its day (planning doc rpg-gap-review-2026-11-22, 4). */}
            {contents.next.opensOn
              ? before && !before.filed
                ? tf("cmpContentsNext", lang, { date: day(contents.next.opensOn), n: ROMAN[before.number - 1] || before.number })
                : tf("cmpContentsNextOpen", lang, { date: day(contents.next.opensOn) })
              : before && !before.filed
                ? tf("cmpContentsNextUndated", lang, { n: ROMAN[before.number - 1] || before.number })
                : t("cmpContentsNextUndatedOpen", lang)}
          </p>
        </section>
      )}
      {others.length > 0 && (
        <section aria-label={t("cmpContentsOthers", lang)} className="flex flex-col gap-1">
          <Head>{t("cmpContentsOthers", lang).toUpperCase()}</Head>
          <ol className="flex flex-col">
            {others.map((folio) => (
              <Row key={folio.place} n="" name={provinceShortName(folio.place) || folio.place} status={folio.counted ? "counted" : "notyet"} onOpen={go(folio.place)} lang={lang} />
            ))}
          </ol>
        </section>
      )}
      {withParts && <Parts contents={contents} go={go} lang={lang} />}
    </div>
  );
}

function Parts({ contents, go, lang }) {
  return (
    <section aria-label={t("cmpContentsParts", lang)} className="flex flex-col gap-1">
      <Head>{t("cmpContentsParts", lang).toUpperCase()}</Head>
      {contents.parts.length ? (
        <ol className="flex flex-col">
          {contents.parts.map((part) => (
            <Row key={part.n} n={tf("cmpContentsPartNo", lang, { n: part.n })} name={provinceShortName(part.province) || part.province} status={part.status} onOpen={go(part.province)} lang={lang} />
          ))}
        </ol>
      ) : (
        <p className="font-news text-note italic" style={{ color: SEPIA }}>
          {t("cmpContentsNoParts", lang)}
        </p>
      )}
    </section>
  );
}

// The second sheet, on a computer once there are parts: the monthly parts alone.
export function PartsPage({ contents, folioOf, onGo, lang }) {
  const go = (place) => {
    const n = folioOf(place);
    return n ? () => onGo(n) : null;
  };
  return (
    <div className="relative flex flex-col gap-2 py-4 pl-[38px] pr-4">
      <Parts contents={contents} go={go} lang={lang} />
    </div>
  );
}
