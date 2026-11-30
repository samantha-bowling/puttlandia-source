import { Link } from "@tanstack/react-router";
import { BOOK_LOW_MONTHS, bookStanding, bookedMonths } from "@/lib/hole-book";
import { t, tf } from "@/lib/i18n";
import { Pill, monthLabel } from "./parts";

// Each step's section, as the desk area (and tab) that holds it. Kept here and not imported from ./areas, which imports
// this through ./Today.
const SECTION_AREA = {
  provinces: { area: "places", tab: "coming" },
  catalogues: { area: "people", tab: "citizens" },
  saying: { area: "players", tab: "letters" },
  holes: { area: "holes", tab: "play" },
  looks: { area: "places", tab: "looks" },
  ballot: { area: "story", tab: "ballot" },
  volume: { area: "story", tab: "volume" },
  companions: { area: "people", tab: "companions" },
};
export const searchForSection = (section) => SECTION_AREA[section] || { area: section };

const TINT = { done: "bg-tint-mint", waiting: "bg-tint-butter", late: "bg-tint-blush", not_this_month: "bg-tint-sand" };

// How far ahead the hole book runs (src/lib/hole-book.js): holes made and checked ahead of time, so no phone has to
// make its own. A date on the desk, not a failing test: it changes with the calendar, not with the code. It turns to a
// warning while there is still time to have the book made again.
export function BookStanding({ month, lang }) {
  const standing = bookStanding(bookedMonths(), new Date(`${month}-01T00:00:00Z`));
  const low = standing.left < BOOK_LOW_MONTHS;
  return (
    <p data-testid="desk-hole-book" data-low={low ? "yes" : "no"} className={low ? "rounded-control bg-tint-butter px-3.5 py-2.5 text-sm font-extrabold" : "text-note font-bold text-dim"}>
      {standing.last ? tf(low ? "deskBookLow" : "deskBookTo", lang, { month: monthLabel(standing.last) }) : t("deskBookNone", lang)}
    </p>
  );
}

// The month's checklist, in the order the sitting is done. Reads on a phone: it is the one thing checked there.
export default function ThisMonth({ checklist, lang }) {
  return (
    <section data-testid="desk-this-month" className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-name font-bold leading-tight">{t("deskTheSitting", lang)}</h2>
        <p className="text-note font-bold text-dim">{monthLabel(checklist.month)}</p>
      </div>
      <p className={checklist.due ? "rounded-control bg-tint-butter px-3.5 py-2.5 text-sm font-extrabold" : "text-note font-bold text-dim"}>{t(checklist.due ? "deskSittingDue" : "deskSittingLater", lang)}</p>
      <ol className="flex flex-col gap-2">
        {checklist.steps.map((step) => (
          <li key={step.id}>
            <Link to="/surveyor" search={searchForSection(step.section)} data-step={step.id} data-state={step.state} className="surface flex min-h-11 items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="text-read font-extrabold leading-snug">{t(step.label, lang)}</span>
                <span className="text-note font-bold text-dim">{tf(step.detail, lang, { ...step.vars, month: step.vars?.month ? monthLabel(step.vars.month) : undefined })}</span>
              </span>
              <Pill tint={TINT[step.state]}>{t(`deskState_${step.state}`, lang)}</Pill>
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-note font-extrabold">{checklist.minutes ? tf("deskMinutes", lang, { n: checklist.minutes }) : t("deskNoMinutes", lang)}</p>
      <BookStanding month={checklist.month} lang={lang} />
    </section>
  );
}
