import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PAGE, fill } from "@/chronicle/words";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The Gazette as a newspaper (docs/paper-look.md): one sheet of newsprint with one masthead, the edition's date and the
// way to earlier and later editions, then the front page, the Town Pages and the Sport box. The Gazette's own words
// are English, like the Town Pages (`lang="en"` on the sheet); the interface's words round it follow the language.

// The sheet. `edition` is the Town Pages' edition (src/chronicle/pages.js); `onPage(back)` turns to another.
export function Newspaper({ edition, onPage, lang, children }) {
  return (
    <article
      lang="en"
      aria-label={`${t("gazetteMasthead", lang)}: ${edition.date}`}
      className="flex flex-col gap-3 bg-news px-3.5 pb-4 pt-3.5 text-left text-ink shadow-paper-lift"
    >
      <header className="flex flex-col gap-1.5">
        <p className="flex justify-between text-fine font-extrabold uppercase tracking-[0.06em]">
          <span>{fill(PAGE.volume, { volume: roman(edition.volume), n: edition.issue })}</span>
          <span>{PAGE.price}</span>
        </p>
        <h2 className="whitespace-nowrap text-center font-masthead text-head font-normal leading-none roomy:text-title">{t("gazetteMasthead", lang)}</h2>
        <p className="text-center font-news text-note italic">{PAGE.motto}</p>
        <div aria-hidden="true" className="h-[5px] border-y border-ink border-t-2" />
        <div className="-my-1 flex items-center justify-between">
          <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center disabled:opacity-30" aria-label={PAGE.earlier} disabled={edition.earlier === null} onClick={() => onPage(edition.earlier)}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
          <span className="text-note font-extrabold uppercase tracking-[0.08em]" aria-live="polite">
            {edition.date}
          </span>
          <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center disabled:opacity-30" aria-label={PAGE.later} disabled={edition.later === null} onClick={() => onPage(edition.later)}>
            <ChevronRight aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
        </div>
        <div aria-hidden="true" className="border-t border-ink" />
      </header>
      {children}
    </article>
  );
}

// A section's heading: small capitals between two rules.
export function SectionHead({ children, as: Tag = "h3" }) {
  return (
    <div className="mt-0.5 flex items-center gap-2">
      <span aria-hidden="true" className="flex-1 border-t border-ink" />
      <Tag className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{children}</Tag>
      <span aria-hidden="true" className="flex-1 border-t border-ink" />
    </div>
  );
}

// A front-page story: its banner (Extra, Arrivals, Champion...) between double rules, the headline, a picture with
// its caption, and the subhead. `tone` colours the banner: pop (pink, ink words) or ink (gold words).
export function FrontPage({ testId, banner, tone = "pop", headline, figure, caption, children }) {
  return (
    <section data-testid={testId} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="h-1 flex-1 border-y border-ink" />
        <span className={cn("px-2.5 py-0.5 text-fine font-extrabold uppercase tracking-[0.14em]", tone === "pop" ? "bg-pop text-ink" : "bg-ink text-gold")}>{banner}</span>
        <span aria-hidden="true" className="h-1 flex-1 border-y border-ink" />
      </div>
      <h3 className="text-balance text-center font-news text-title font-extrabold uppercase leading-[1.04]">{headline}</h3>
      {figure && (
        <figure className="flex flex-col gap-1">
          <div className="border border-ink">{figure}</div>
          {caption && <figcaption className="font-news text-note italic leading-snug">{caption}</figcaption>}
        </figure>
      )}
      {children && <p className="font-news text-speech font-medium leading-snug">{children}</p>}
    </section>
  );
}

// Sport: where the player stands on today's board, in ink at the foot of the page, with the way to the ranks.
export function SportBox({ title, line, lang }) {
  return (
    <section className="flex flex-col gap-2 bg-ink p-3 text-paper">
      <h3 className="font-body text-fine font-extrabold uppercase tracking-[0.12em] text-gold">{t("gazetteSport", lang)}</h3>
      <p className="font-news text-name font-extrabold leading-tight">{title}</p>
      <p className="text-note font-bold text-ink-soft">{line}</p>
      <Link to="/leaderboard" className="mt-0.5 flex min-h-11 items-center justify-between rounded-paper border-[1.5px] border-paper px-3.5 font-display text-speech font-semibold">
        {t("townGazetteRanks", lang)}
        <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} />
      </Link>
    </section>
  );
}

// The Ministry's standing notice of how often Puttlandia is updated (owner, 2026-11-16: quarterly updates, told to
// players in the Gazette among other places). In every edition, after the sport box.
export function ScheduleNotice({ lang }) {
  return (
    <section data-testid="gazette-schedule" className="flex flex-col gap-1.5 border-2 border-ink px-3.5 py-3 text-center">
      <p className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{t("gazetteScheduleHead", lang)}</p>
      <p className="font-news text-name font-extrabold leading-tight">{t("gazetteScheduleTitle", lang)}</p>
      <p className="text-balance font-news text-speech leading-snug">{t("gazetteScheduleLine", lang)}</p>
    </section>
  );
}

// A volume number as the masthead prints it: I, II, III...
export function roman(n) {
  let out = "";
  let left = Math.max(1, Math.floor(n));
  for (const [value, letters] of [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) {
    while (left >= value) {
      out += letters;
      left -= value;
    }
  }
  return out;
}

