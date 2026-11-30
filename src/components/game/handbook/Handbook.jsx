import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Clapperboard, Play, Youtube } from "lucide-react";
import IntroHost, { useIntroFilm, warmPlayer } from "@/components/game/intro/IntroHost";
import { BackLink } from "@/components/game/ui";
import { useWideScreen } from "@/design/desk";
import { chaptersFor, PLATES, TOUR_URL } from "@/lib/handbook";
import { useMinistryConfig } from "@/lib/flags";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The Visitor's Handbook (src/lib/handbook.js): an old game manual, printed by the Ministry. A booklet of paper
// (docs/paper-look.md): numbered chapters, a few short lines each, and numbered plates (real screenshots) in paper frames
// with a caption in the Gazette's italic. One gold key at the end: go and play.
//
// Two layouts (owner, 2026-11-16: appropriate for each, not one stretched):
// - A phone: one column. The contents as an old manual's ruled list, then each chapter's words over its plates (phone
//   shots in pairs, a lone phone shot centred, wide shots full width).
// - A computer (`useWideScreen`): a contents rail on the left that stays in view and marks the chapter being read, and
//   the page on the right, on a grid of four columns. A chapter of phone shots is a spread (its words beside its
//   pictures); a chapter with wide pictures has its words across the top and its plates in one row beneath (a wide shot
//   takes two columns). Either way the row is full and every chapter keeps the same rhythm.

// A plate: the picture in a paper frame, its number and caption under it. Lazy, with its size, so nothing jumps.
function Plate({ plate, n, lang, eager = false, className }) {
  return (
    <figure className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="rounded-paper bg-letter p-1.5 shadow-paper">
        <img src={plate.src} width={plate.w} height={plate.h} alt={t(plate.alt, lang)} loading={eager ? "eager" : "lazy"} decoding="async" className="block h-auto w-full rounded-paper" />
      </div>
      <figcaption className="px-0.5 text-note leading-snug text-dim">
        <span className="font-display font-bold text-ink">{tf("hbPlate", lang, { n })}.</span> <span className="font-news italic">{t(plate.caption, lang)}</span>
      </figcaption>
    </figure>
  );
}

const tall = (plate) => plate.h > plate.w;

function Plates({ plates, numbers, lang, strip, wide }) {
  if (!plates.length) return null;
  const items = plates.map((plate) => ({ plate, n: numbers[plate.name] }));
  if (wide && !strip && plates.length === 3 && !plates.some(tall)) {
    // Three wide pictures: one row of three.
    return (
      <div className="grid grid-cols-3 items-start gap-5">
        {items.map(({ plate, n }) => (
          <Plate key={plate.name} plate={plate} n={n} lang={lang} />
        ))}
      </div>
    );
  }
  if (wide) {
    // One row of four columns: a phone shot takes one, a wide shot two, a lone wide shot three, a strip one each.
    const lone = plates.length === 1 && !tall(plates[0]);
    const span = (plate) => (strip || tall(plate) ? "col-span-1" : lone ? "col-span-3" : "col-span-2");
    return (
      <div className="grid grid-cols-4 items-start gap-5">
        {items.map(({ plate, n }) => (
          <Plate key={plate.name} plate={plate} n={n} lang={lang} className={span(plate)} />
        ))}
      </div>
    );
  }
  if (strip) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {items.map(({ plate, n }) => (
          <Plate key={plate.name} plate={plate} n={n} lang={lang} />
        ))}
      </div>
    );
  }
  const phones = items.filter(({ plate }) => tall(plate));
  const others = items.filter(({ plate }) => !tall(plate));
  const square = others.length > 1 && others.every(({ plate }) => plate.w / plate.h < 1.3);
  return (
    <div className="flex flex-col gap-4">
      {others.length > 0 && (
        <div className={cn("grid gap-3", square || others.length === 3 ? "grid-cols-2" : "grid-cols-1")}>
          {others.map(({ plate, n }, i) => (
            // Three wide pictures: the first across the column, the other two as a pair beneath.
            <Plate key={plate.name} plate={plate} n={n} lang={lang} className={others.length === 3 && i === 0 ? "col-span-2" : ""} />
          ))}
        </div>
      )}
      {phones.length > 0 && (
        <div className={cn("grid gap-3", phones.length === 1 ? "mx-auto w-3/5 grid-cols-1" : "grid-cols-2")}>
          {phones.map(({ plate, n }) => (
            <Plate key={plate.name} plate={plate} n={n} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}

// A chapter's number, title and few lines.
function ChapterWords({ chapter, lang }) {
  return (
    <>
      <p className="eyebrow">{tf("hbChapter", lang, { n: chapter.n })}</p>
      <h2 id={`${chapter.id}-title`} className="flex flex-wrap items-center gap-x-3 gap-y-1 font-display text-head font-bold leading-tight">
        {t(chapter.title, lang)}
        {chapter.soon && (
          <span className="-rotate-[4deg] rounded-paper border-2 border-pop-deep px-2 pb-px pt-0.5 font-display text-note font-bold uppercase tracking-[2px] text-pop-deep">
            {t("hbSoonTag", lang)}
          </span>
        )}
      </h2>
      {chapter.lines.map((key) => (
        <p key={key} className="text-read font-bold leading-relaxed">
          {t(key, lang)}
        </p>
      ))}
    </>
  );
}

function Chapter({ chapter, numbers, lang, wide }) {
  const plates = <Plates plates={chapter.plates} numbers={numbers} lang={lang} strip={chapter.strip} wide={wide} />;
  // A row of pictures only (the four provinces): it belongs to the chapter before it, so no rule above it.
  if (!chapter.title) return <div className={wide ? "-mt-4" : ""}>{plates}</div>;
  // On a computer, a chapter with only phone shots (at most three) is a spread: the words beside the pictures in one
  // row of four columns, so the row is full. Two wide pictures need the width, so their words go across the top instead.
  // A lone wide picture is a spread too: the words in one column, the picture across three.
  const phones = chapter.plates.length > 0 && chapter.plates.length < 4 && chapter.plates.every(tall);
  const loneWide = chapter.plates.length === 1 && !tall(chapter.plates[0]);
  if (wide && (phones || loneWide)) {
    const words = loneWide ? 1 : 4 - chapter.plates.length;
    return (
      <section id={chapter.id} aria-labelledby={`${chapter.id}-title`} className="grid scroll-mt-6 grid-cols-4 items-start gap-5 border-t border-ink/15 pt-6">
        <div className={cn("flex flex-col gap-2 pr-4", words === 3 ? "col-span-3" : words === 2 ? "col-span-2" : "col-span-1")}>
          <ChapterWords chapter={chapter} lang={lang} />
        </div>
        {chapter.plates.map((plate) => (
          <Plate key={plate.name} plate={plate} n={numbers[plate.name]} lang={lang} className={loneWide ? "col-span-3" : ""} />
        ))}
      </section>
    );
  }
  return (
    <section id={chapter.id} aria-labelledby={`${chapter.id}-title`} className={cn("flex scroll-mt-6 flex-col border-t border-ink/15 pt-6", wide ? "gap-5" : "gap-4")}>
      <div className={cn("flex flex-col gap-2", wide && "max-w-[62ch]")}>
        <ChapterWords chapter={chapter} lang={lang} />
      </div>
      {plates}
    </section>
  );
}

// The chapter being read, for the rail's mark: the last chapter whose heading has passed the top third of the screen.
function useReading(ids, on) {
  const [reading, setReading] = useState(null);
  const key = ids.join(" ");
  useEffect(() => {
    if (!on) return undefined;
    const list = key.split(" ");
    const look = () => {
      let current = list[0] || null;
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight / 3) current = id;
      }
      setReading(current);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [key, on]);
  return reading;
}

function Contents({ chapters, lang, wide, reading }) {
  // A computer: the rail, the chapter being read marked on paper. A phone: an old manual's contents page, one column
  // with ruled lines, so every title fits on one line however long.
  return (
    <nav aria-labelledby="hb-contents" className="flex flex-col gap-2">
      <h2 id="hb-contents" className="eyebrow">
        {t("hbContents", lang)}
      </h2>
      <ol className={cn("flex flex-col", wide ? "gap-1.5" : "divide-y divide-ink/15 border-y border-ink/15")}>
        {chapters.map((chapter) => {
          const here = wide && reading === chapter.id;
          return (
            <li key={chapter.id} className="min-w-0">
              <a
                href={`#${chapter.id}`}
                aria-current={here ? "location" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 font-display text-label font-semibold leading-tight",
                  wide ? cn("rounded-paper px-2.5 py-1.5", here && "bg-letter shadow-paper") : "px-1"
                )}
              >
                <span className="w-5 shrink-0 text-pop-deep">{chapter.n}</span>
                <span className="min-w-0">{t(chapter.title, lang)}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Back({ lang }) {
  return (
    <header className="flex items-center gap-3">
      <BackLink to="/" label={t("back", lang)} className="btn btn-icon">
        <ChevronLeft aria-hidden="true" size={24} strokeWidth={3} />
      </BackLink>
      <p className="eyebrow">{t("appName", lang)}</p>
    </header>
  );
}

// "Watch the intro" (src/lib/intro.js, docs/intro.md): the first-time film again, for anyone who asks. It starts inside
// the tap, and when it is over, skipped or will not play, the reader is back on this page with the key in focus.
function WatchIntro({ lang }) {
  const key = useRef(null);
  const intro = useIntroFilm({ onDone: () => {} });
  // Back on the key once the film's frame has gone (the page behind it is out of reach until then).
  const playing = Boolean(intro.film);
  const played = useRef(false);
  useEffect(() => {
    if (playing) {
      played.current = true;
      return undefined;
    }
    if (!played.current) return undefined;
    played.current = false;
    const timer = setTimeout(() => key.current?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(timer);
  }, [playing]);
  return (
    <div className="flex flex-col gap-1.5 pt-1">
      <button ref={key} type="button" onClick={intro.start} onPointerDown={warmPlayer} onFocus={warmPlayer} data-testid="handbook-intro" className="btn btn-secondary gap-2 self-start">
        <Clapperboard aria-hidden="true" size={20} strokeWidth={2.4} />
        {t("introWatch", lang)}
      </button>
      <p className="text-note font-bold leading-snug text-dim">{t("introWatchNote", lang)}</p>
      <IntroHost intro={intro} lang={lang} />
    </div>
  );
}

// "Watch the full tour" (owner, 2026-11-30): the full gameplay trailer, a link to YouTube in a new tab rather than an
// embedded player, so no outside scripts or cookies load inside the game.
function WatchTour({ lang }) {
  return (
    <div className="flex flex-col gap-1.5">
      <a href={TOUR_URL} target="_blank" rel="noopener noreferrer" aria-label={tf("crOpensNew", lang, { name: t("tourWatch", lang) })} data-testid="handbook-tour" className="btn btn-secondary gap-2 self-start">
        <Youtube aria-hidden="true" size={20} strokeWidth={2.4} />
        {t("tourWatch", lang)}
      </a>
      <p className="text-note font-bold leading-snug text-dim">{t("tourWatchNote", lang)}</p>
    </div>
  );
}

function Cover({ lang, wide }) {
  return (
    <div className={cn("flex flex-col gap-5", wide && "grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-8")}>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-page font-bold leading-[1.05]">{t("hbTitle", lang)}</h1>
        <p className="font-news text-speech italic leading-snug text-dim">{t("hbSub", lang)}</p>
        <p className="text-read font-bold leading-relaxed">{t("hbIntro", lang)}</p>
        <WatchIntro lang={lang} />
        <WatchTour lang={lang} />
      </div>
      <Plate plate={PLATES.cover} n={1} lang={lang} eager />
    </div>
  );
}

function Footer({ lang }) {
  return (
    <footer className="mx-auto flex w-full max-w-md flex-col gap-2 border-t border-ink/15 pt-6">
      <Link to="/" data-testid="handbook-play" className="btn btn-primary gap-2.5">
        <Play aria-hidden="true" size={22} strokeWidth={2.8} />
        {t("hbPlay", lang)}
      </Link>
      <Link to="/credits" className="flex h-12 items-center justify-center font-display text-lg font-semibold">
        {t("hbCredits", lang)}
      </Link>
    </footer>
  );
}

export default function Handbook({ lang }) {
  const wide = useWideScreen();
  const { enabled: ministry } = useMinistryConfig();
  // The day is read in the browser, so the server's page and the first render agree (AGENTS.md, Working Notes).
  const [today, setToday] = useState(null);
  useEffect(() => setToday(dayKey()), []);
  const chapters = chaptersFor({ today, ministry });
  // Plates are numbered in the order they are shown, the cover first.
  const numbers = { cover: 1 };
  for (const chapter of chapters) for (const plate of chapter.plates) numbers[plate.name] = Object.keys(numbers).length + 1;
  const titled = chapters.filter((chapter) => chapter.title);
  const reading = useReading(
    titled.map((chapter) => chapter.id),
    wide
  );
  const body = chapters.map((chapter) => <Chapter key={chapter.id} chapter={chapter} numbers={numbers} lang={lang} wide={wide} />);

  if (wide) {
    return (
      <div className="min-h-dvh bg-news">
        <div className="mx-auto grid w-full max-w-[1200px] grid-cols-[220px_minmax(0,1fr)] gap-12 px-8 pb-12 pt-8">
          <aside className="sticky top-8 flex h-fit max-h-[calc(100dvh-4rem)] flex-col gap-6 overflow-y-auto">
            <Back lang={lang} />
            <Contents chapters={titled} lang={lang} wide reading={reading} />
          </aside>
          <main className="flex min-w-0 flex-col gap-10">
            <Cover lang={lang} wide />
            {body}
            <Footer lang={lang} />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-news">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 pb-10 safe-top">
        <Back lang={lang} />
        <Cover lang={lang} />
        <Contents chapters={titled} lang={lang} />
        {body}
        <Footer lang={lang} />
      </main>
    </div>
  );
}
