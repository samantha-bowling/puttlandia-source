import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Blocks, CalendarDays, ChevronRight, Newspaper, Send, Shuffle } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { useHoleJob } from "@/lib/hole-service";
import { formatDate } from "@/lib/clock";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { strokesText, t, tf } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { cn } from "@/lib/utils";
import { IconTile } from "@/design/primitives";
import { DeskScreen, useWideScreen } from "@/design/desk";

// Every way of playing, each showing where the player stands. Reached from the Clubhouse.
export const Route = createFileRoute("/modes")({
  head: () => ({ meta: [{ title: "Ways to play: Puttlandia" }] }),
  component: ModesScreen,
});

// Ways to play as the Clubhouse's fixtures card (mobile sweep #22, owner 2026-11-19): the week's fixtures written up on
// the Clubhouse's scorecard paper, one ruled line each: its number, what it is, where the player stands today, and a
// chevron, since the whole line is the one link. On a computer the card is wider, each line carries its place's icon,
// and today's remix is pinned on the baize beside it.
const RULE = "border-tint-mint";

function Fixture({ n, to, search, icon: Icon, tint, title, sub, today, wide = false }) {
  return (
    <li className={cn("border-b-[1.5px]", RULE)}>
      <Link
        to={to}
        search={search}
        className={cn("grid min-h-[70px] items-center gap-2.5 py-1.5 pr-3 text-left", wide ? "min-h-[78px] grid-cols-[48px_56px_1fr_150px_24px]" : "grid-cols-[40px_1fr_20px]")}
      >
        <span aria-hidden="true" className={cn("flex items-center justify-center self-stretch border-r-[1.5px] font-display text-head font-bold text-turf-dark", RULE)}>
          {n}
        </span>
        {wide && <IconTile icon={Icon} iconSize={22} size={12} tint={tint} className="justify-self-center" />}
        <span className="flex min-w-0 flex-col gap-px">
          <span className="font-display text-name font-bold leading-tight">{title}</span>
          <span className="text-note font-bold leading-snug text-dim">{sub}</span>
          {/* On a phone where the player stands goes under the words, so the words keep the width. */}
          {!wide && <span className={cn("mt-1 self-start rounded-full px-2.5 py-0.5 text-note font-extrabold leading-tight", tint)}>{today}</span>}
        </span>
        {wide && <span className={cn("justify-self-center whitespace-nowrap rounded-full px-2.5 py-1 text-center text-note font-extrabold leading-tight", tint)}>{today}</span>}
        <ChevronRight aria-hidden="true" size={20} strokeWidth={2.8} className="text-dim" />
      </Link>
    </li>
  );
}

function FixturesCard({ date, wide, lang, children }) {
  return (
    <section aria-labelledby="fixtures-title" className="overflow-hidden rounded-paper bg-letter shadow-[0_3px_0_rgb(var(--pl-lip)),0_10px_24px_rgb(var(--pl-ink)/0.1)]">
      <div className="flex items-baseline justify-between gap-3 bg-turf-dark px-4 py-3 text-white">
        <h2 id="fixtures-title" className="m-0 font-display text-head font-bold">
          {t("fixturesTitle", lang)}
        </h2>
        <span className="text-right text-fine font-extrabold uppercase tracking-[0.12em] opacity-90">
          <span className="hidden roomy:inline">{t("fixturesWhere", lang)} · </span>
          {date}
        </span>
      </div>
      <div aria-hidden="true" className={cn("grid gap-2.5 border-b-2 border-turf-dark py-1.5 pr-3 text-fine font-extrabold uppercase tracking-[0.1em] text-dim", wide ? "grid-cols-[48px_56px_1fr_150px_24px]" : "grid-cols-[40px_1fr_20px]")}>
        <span className="text-center">{t("fixturesNo", lang)}</span>
        {wide && <span />}
        <span>{wide ? t("fixturesFixture", lang) : `${t("fixturesFixture", lang)} · ${t("fixturesToday", lang)}`}</span>
        {wide && <span className="text-center">{t("fixturesToday", lang)}</span>}
        <span />
      </div>
      <ol className="m-0 list-none p-0">{children}</ol>
      <p className="px-4 pb-3.5 pt-2.5 text-note font-bold text-dim">{t("fixturesSigned", lang)}</p>
    </section>
  );
}

function ModesScreen() {
  const calendar = useMemo(() => getDeterministicCalendar(), []);
  const weeklyHoles = useHoleJob({ kind: "weekly", date: calendar.dateKey }) || [];
  const { profile, lang } = usePuttlandiaSession();

  const playedToday = profile.results[calendar.dailySeed];
  const marked = profile.marks?.[calendar.dailySeed];
  const done = new Set(profile.weekly_completed_seeds);
  const weeklyDone = weeklyHoles.filter((hole) => done.has(hole.seed)).length;
  const firstOpen = weeklyHoles.findIndex((hole) => !done.has(hole.seed));

  const remixBest = profile.remix_bests[calendar.activeRemix.id] || null;

  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;
  const date = formatDate(new Date(`${calendar.dateKey}T12:00:00Z`), { weekday: "short", day: "numeric", month: "short" });
  const fixtures = [
    {
      to: "/play",
      search: { mode: "daily" },
      icon: CalendarDays,
      tint: "bg-gold",
      title: t("modeDaily", lang),
      sub: t("modeDailySub", lang),
      today: playedToday ? tf("fixturesPlayed", lang, { strokes: strokesText(playedToday.best, lang) }) : marked ? tf("fixturesLeftAt", lang, { n: marked.left }) : t("fixturesNotYet", lang),
    },
    {
      to: "/play",
      search: { mode: "weekly", hole: (firstOpen === -1 ? 0 : firstOpen) + 1 },
      icon: Newspaper,
      tint: "bg-tint-mint",
      title: t("modeWeekly", lang),
      sub: t("modeWeeklySub", lang),
      today: tf("modeWeeklyProgress", lang, { n: weeklyDone }),
    },
    {
      to: "/play",
      search: { mode: "remix" },
      icon: Shuffle,
      tint: "bg-tint-blush",
      title: t("modeRemix", lang),
      // On a computer the remix's own words are pinned beside the card; a phone keeps them on its line.
      sub: wide ? tf("modeRemixSub", lang, { name: calendar.activeRemix.name }) : `${tf("modeRemixSub", lang, { name: calendar.activeRemix.name })} ${calendar.activeRemix.tagline}`,
      today: remixBest ? tf("fixturesBest", lang, { strokes: strokesText(remixBest, lang) }) : t("fixturesOpen", lang),
    },
    { to: "/play", search: { mode: "duel" }, icon: Send, tint: "bg-tint-sky", title: t("modeDuel", lang), sub: t("modeDuelSub", lang), today: t("fixturesAnyTime", lang) },
    { to: "/community", icon: Blocks, tint: "bg-tint-lilac", title: t("modeCommunity", lang), sub: t("modeCommunitySub", lang), today: t("fixturesOpen", lang) },
  ];
  const card = (
    <FixturesCard date={date} wide={wide} lang={lang}>
      {fixtures.map((fixture, i) => (
        <Fixture key={fixture.title} n={i + 1} wide={wide} {...fixture} />
      ))}
    </FixturesCard>
  );

  return (
    <Shell>
      <ScreenHeader title={t("modesTitle", lang)} lang={lang} />
      {wide ? (
        <div className="flex items-start gap-7">
          <div className="min-w-0 flex-1">{card}</div>
          {/* Today's remix, pinned by the counter. */}
          <aside className="flex w-[300px] shrink-0 flex-col gap-2.5 rounded-card bg-baize p-[18px] text-baize-on">
            <span className="text-fine font-extrabold uppercase tracking-[0.12em] opacity-90">{t("fixturesPinned", lang)}</span>
            <div className="-rotate-1 rounded-paper bg-letter p-3.5 text-ink shadow-[0_6px_14px_rgb(var(--pl-ink)/0.3)]">
              <p className="eyebrow">{t("fixturesRemixToday", lang)}</p>
              <p className="m-0 mt-0.5 font-display text-name font-bold">{calendar.activeRemix.name}</p>
              <p className="m-0 mt-1 text-note font-bold text-dim">{calendar.activeRemix.tagline}</p>
            </div>
          </aside>
        </div>
      ) : (
        card
      )}
    </Shell>
  );
}
