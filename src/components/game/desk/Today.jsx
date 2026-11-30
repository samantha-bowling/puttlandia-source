import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { deskArea, deskOverview } from "./areas";
import { Pill } from "./parts";
import ThisMonth from "./ThisMonth";

const SHOWN = 8;

// The overview: the headline numbers, the oldest things waiting, and the month.
export default function Today({ desk }) {
  const { lang } = desk;
  const { tiles, needs } = deskOverview(desk);
  return (
    <div className="flex flex-col gap-5">
      <h3 className="font-display text-key font-bold leading-tight">{t("deskNeedsYou", lang)}</h3>
      {tiles.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
          {tiles.map((tile) => (
            <Link key={tile.id} to="/surveyor" search={{ area: tile.area }} className={cn("flex min-h-11 flex-col gap-0.5 rounded-card p-4", tile.tint)}>
              <span className="font-display text-page font-bold leading-none">{tile.n}</span>
              <span className="text-read font-extrabold">{t(tile.label, lang)}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
        <section className="flex min-w-0 flex-col gap-2.5">
          <h3 className="font-display text-name font-bold">{t("deskWaitingOldest", lang)}</h3>
          {needs.length === 0 && <EmptyState>{t("deskNothingWaiting", lang)}</EmptyState>}
          <ul className="flex flex-col gap-2">
            {needs.slice(0, SHOWN).map((need) => (
              <li key={`${need.area}:${need.id}`}>
                <Link to="/surveyor" search={need.tab ? { area: need.area, tab: need.tab } : { area: need.area }} data-testid="desk-need" className="surface flex min-h-11 items-center gap-3 px-3.5 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    {/* A letter is a player's words: drawn as plain text, always. */}
                    <span className="truncate text-read font-extrabold">{need.plain ? need.title : need.vars ? tf(need.title, lang, need.vars) : t(need.title, lang)}</span>
                    <span className="truncate text-note font-bold text-dim">{[need.subPlain ? need.sub : t(need.sub, lang), need.day].filter(Boolean).join(" · ")}</span>
                  </span>
                  <Pill tint={need.tint}>{t(deskArea(need.area).label, lang)}</Pill>
                </Link>
              </li>
            ))}
          </ul>
          {needs.length > SHOWN && <p className="text-note font-bold text-dim">{tf("deskMore", lang, { n: needs.length - SHOWN })}</p>}
        </section>
        <ThisMonth checklist={desk.checklist} lang={lang} />
      </div>
    </div>
  );
}
