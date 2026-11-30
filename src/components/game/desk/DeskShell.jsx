import { Link } from "@tanstack/react-router";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DESK_AREAS, DESK_GROUPS, deskArea, deskTab } from "./areas";
import AskForHelp from "./AskForHelp";

function badgeText(summary, lang) {
  const badge = summary?.badge;
  if (!badge || (!badge.n && !badge.of)) return "";
  return tf(badge.key, lang, badge);
}

// An area's opening lines: what is decided there, where it shows up in the game, how often it is needed. The same three
// on every area, so what each one is for is never a guess.
function AreaIntro({ area, lang }) {
  return (
    <header data-testid="desk-intro" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-page font-bold leading-tight">{t(area.label, lang)}</h2>
        <p className="max-w-[640px] text-read font-bold leading-snug">{t(`deskIntro_${area.id}_decides`, lang)}</p>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        {["game", "often"].map((line) => (
          <div key={line} className="flex flex-col gap-0.5 rounded-tile bg-tint-sand px-3.5 py-2.5">
            <dt className="eyebrow">{t(`deskIntroLabel_${line}`, lang)}</dt>
            <dd className="text-note font-bold leading-snug">{t(`deskIntro_${area.id}_${line}`, lang)}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

function Tabs({ area, open, lang }) {
  if (!area.tabs || area.tabs.length < 2) return null;
  return (
    <nav aria-label={t(area.label, lang)} className="-mx-5 flex gap-1 overflow-x-auto border-b-2 border-lip px-5 no-scrollbar lg:mx-0 lg:px-0">
      {area.tabs.map((tab) => {
        const on = tab.id === open.id;
        return (
          <Link
            key={tab.id}
            to="/surveyor"
            search={{ area: area.id, tab: tab.id }}
            aria-current={on ? "page" : undefined}
            data-testid={`desk-tab-${tab.id}`}
            className={cn("-mb-0.5 flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-4 px-4 text-read font-extrabold", on ? "border-ink text-ink" : "border-transparent text-dim")}
          >
            {t(tab.label, lang)}
          </Link>
        );
      })}
    </nav>
  );
}

// The left rail (a row of chips on a phone), in its groups, and the area that is open. It knows nothing about any one
// area.
export default function DeskShell({ desk, areaId, tabId }) {
  const { lang } = desk;
  const current = deskArea(areaId);
  const tab = deskTab(current, tabId, areaId);
  const Panel = tab ? tab.Panel : current.Panel;
  const item = "flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-tile px-3.5 text-read font-extrabold";
  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <nav aria-label={t("deskTitle", lang)} className="-mx-5 flex gap-1 overflow-x-auto px-5 no-scrollbar lg:sticky lg:top-5 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-card lg:bg-tint-sand lg:p-3">
        {DESK_GROUPS.map((group) => {
          const areas = DESK_AREAS.filter((area) => area.group === group.id);
          if (!areas.length) return null;
          return (
            <div key={group.id} className="flex shrink-0 gap-1 lg:flex-col" data-testid={`desk-group-${group.id}`}>
              {group.label && <span className="eyebrow hidden px-3.5 pb-1 pt-3 lg:block">{t(group.label, lang)}</span>}
              {areas.map((area) => {
                const on = area.id === current.id;
                const count = badgeText(area.summary?.(desk), lang);
                return (
                  <Link key={area.id} to="/surveyor" search={{ area: area.id }} aria-current={on ? "page" : undefined} className={cn(item, on ? "bg-ink text-paper" : "bg-tint-sand text-ink lg:bg-transparent")}>
                    <span className="whitespace-nowrap">{t(area.label, lang)}</span>
                    {count && <span className={cn("whitespace-nowrap text-xs font-extrabold", on ? "text-ink-soft" : "text-dim")}>{count}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-col gap-6">
        {current.intro && <AreaIntro area={current} lang={lang} />}
        {tab && <Tabs area={current} open={tab} lang={lang} />}
        <AskForHelp key={`${current.id}:${tab?.id || ""}`} desk={desk} areaId={current.id} tabId={tab?.id} />
        <Panel desk={desk} tab={tab?.id} />
      </div>
    </div>
  );
}
