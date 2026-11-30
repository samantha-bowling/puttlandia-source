import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TWIST_ICONS } from "@/weather/twists";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { Check, Flame, IdCard, Landmark, Lock, Map as MapIcon, Navigation, Play, SlidersHorizontal, Star } from "lucide-react";
import { primeIntro } from "@/components/game/intro/IntroHost";
import { introSettled } from "@/lib/intro";
import LiveCitizen from "@/components/game/LiveCitizen";
import KeyArtViewport from "@/components/game/KeyArtViewport";
import SettingsSheet from "@/components/game/SettingsSheet";
import BetaCard, { BetaStamp } from "@/components/game/BetaCard";
import { showBetaStamp } from "@/lib/beta";
import { GameIcon } from "@/components/game/icons";
import { citizenById } from "@/game/citizens";
import { weatherOn } from "@/weather/weather";
import { dayKey } from "@/lib/save";
import { playerDay } from "@/lib/player-day";
import { ACT_NUMERALS, actRoute } from "@/lib/first-round";
import { useHoleJob, warmHoles } from "@/lib/hole-service";
import { daysText, strokesText, t, tf } from "@/lib/i18n";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { scheduleWarm, warm, warmNow } from "@/lib/warm";
import { menuFrame, sameFrame } from "@/lib/menu-frame";
import { renderName } from "@/lib/names";
import { passportFromOutside, usePuttlandiaSession } from "@/lib/player-session";
import { markIntroSeen } from "@/lib/settings";
import { useSaveLoaded } from "@/lib/player-store";
import { usePapers } from "@/lib/use-papers";
import { useWorldExtras } from "@/lib/world-register";
import { useWorldProgress } from "@/lib/world-store";
import { cn } from "@/lib/utils";
import { CountBadge } from "@/design/primitives";
import { useSettingsReturn } from "@/lib/settings-return";

// The main menu. One gold button, always the next best thing: today's hole, or once that is done, the next
// hole on the map. Under it, the two places in Puttlandia (the Provinces and Puttington), each saying what is
// waiting there, and a row of quick holes. There is no tab bar: the passport is the chip at the top left,
// everything else lives in Puttington. A brand new citizen gets one thing only, the entry hole, and the
// places open once they have their papers (src/components/game/CitizenPicker.jsx, at the entry hole's cup).
//
// Behind it is the key art (src/game/keyart.js): one grand old hole on an island, the same every day except
// for what today's hole lends it.
// The places a player can reach from here, whose code is fetched ahead once the menu has settled.
const WARM_PLACES = ["/play", "/world", "/town", "/passport", "/modes", "/friends", "/shop"];

export const Route = createFileRoute("/")({
  // Challenge links from before the menu existed pointed here; send them on to the hole they describe.
  validateSearch: (search) => {
    const out = {};
    if (search.challengeSeed) out.challengeSeed = String(search.challengeSeed).slice(0, 100);
    const target = Number(search.targetScore);
    if (Number.isFinite(target) && target >= 1 && target <= 50) out.targetScore = Math.round(target);
    return out;
  },
  beforeLoad: ({ search }) => {
    if (!search.challengeSeed) return;
    const next = { mode: "duel", seed: search.challengeSeed };
    if (search.targetScore) next.target = search.targetScore;
    throw redirect({ to: "/play", search: next });
  },
  component: MainMenu,
});

function MainMenu() {
  const calendar = useMemo(() => getDeterministicCalendar(), []);
  const hole = useHoleJob({ kind: "daily", date: calendar.dateKey });
  // The rest of today's holes, made in the background while the menu is idle, so whichever the player picks
  // is ready. Near midnight UTC, tomorrow's daily too.
  useEffect(() => {
    const date = calendar.dateKey;
    const jobs = [{ kind: "remix", date }, { kind: "weekly", date }];
    const tomorrow = dayKey(Date.now() + 2 * 3600 * 1000);
    if (tomorrow !== date) jobs.push({ kind: "daily", date: tomorrow });
    return warmHoles(jobs, { delay: 3000 });
  }, [calendar]);
  const { profile, save, lang, accessibility, settings, signedIn } = usePuttlandiaSession();
  const [betaOpen, setBetaOpen] = useState(false);
  // The beta stamp: taken off on 30 November, ahead of the beta's own end on December 1 (src/lib/beta.js).
  const beta = showBetaStamp();
  const loaded = useSaveLoaded();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Back from a page opened in Settings opens Settings again (src/lib/settings-return.js).
  useSettingsReturn(setSettingsOpen);

  // Once the menu has settled: the hole's engine chunk and the confetti, so Play does not start cold. Then the code
  // for the other places (light: on any phone) and the map's and town's 3D (on a capable one), so a player who loses
  // signal still has the code for each place (docs/failure-and-day-two-review.md, F2); models still need a connection. None of it on data saver (canWarm).
  // "Settled" is once the island's models have all arrived, or 9 seconds in whatever happens: on a phone, building the
  // island is most of the menu's work, and warming other screens meanwhile slowed it (docs/mobile-performance.md).
  const router = useRouter();
  const [artSettled, setArtSettled] = useState(false);
  const settleArt = useCallback(() => setArtSettled(true), []);
  useEffect(() => {
    const timer = setTimeout(settleArt, 9000);
    return () => clearTimeout(timer);
  }, [settleArt]);
  useEffect(() => (artSettled ? scheduleWarm([warm.engine, warm.confetti, warm.world, warm.town], { delay: 800 }) : undefined), [artSettled]);
  useEffect(() => (artSettled ? scheduleWarm(WARM_PLACES.map((to) => () => router.preloadRoute({ to })), { delay: 300, light: true }) : undefined), [artSettled, router]);

  // The daily touch: today's event goes on show on the island, and today's province lends its colours.
  const today = useMemo(() => {
    const theme = calendar.activeTheme;
    return {
      event: calendar.specialEvent.modifier,
      colours: { wall: theme.wallColor, accent: theme.accentColor, flag: theme.flagColor || "#facc15" },
      // Today's weather over the island (src/weather/weather.js): one system for the whole nation.
      weather: weatherOn(dayKey()),
    };
  }, [calendar]);

  // The map, as far as the menu needs it: stars, and the hole the map would point at next.
  const progress = useWorldProgress();
  const { extras } = useWorldExtras();
  const now = useMemo(() => new Date(), []);
  const papers = usePapers();
  const player = useMemo(() => playerDay({ profile, world: progress, extras, now, loaded, calendar, papers }), [profile, progress, extras, now, loaded, calendar, papers]);
  const { map: world, next, waiting, weekly, firstDay, firstRound } = player;
  // A player with holes played and no citizen (they chose "Decide later" before it went): Puttington's row becomes
  // "Your papers", straight onto the lineup by the fountain.
  const papersDue = loaded && !citizenById(settings.citizen);

  // Tell the key art which part of it the menu covers, and again whenever the menu changes size.
  const viewRef = useRef(null);
  const markRef = useRef(null);
  const sheetRef = useRef(null);
  const stackRef = useRef(null);
  const [frame, setFrame] = useState(null);
  useEffect(() => {
    const measure = () => {
      const view = viewRef.current;
      const mark = markRef.current;
      const sheet = sheetRef.current;
      const stack = stackRef.current;
      if (!view || !mark || !sheet || !stack) return;
      const next = menuFrame({
        view: view.getBoundingClientRect(),
        mark: mark.getBoundingClientRect(),
        sheet: sheet.getBoundingClientRect(),
        stack: stack.getBoundingClientRect(),
      });
      setFrame((old) => (sameFrame(old, next) ? old : next));
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (observer) {
      observer.observe(viewRef.current);
      observer.observe(sheetRef.current);
    }
    window.addEventListener("resize", measure);
    // The wordmark changes size when its typeface arrives.
    document.fonts?.ready?.then(measure);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Until this device's save has been read, the menu is the one most players get rather than a flash of the first.
  const played = profile.results[calendar.dailySeed];
  // A streak alive and today not yet played: what playing today keeps, and the streak stamp it would earn
  // (docs/failure-and-day-two-review.md, D1).
  const keep = useMemo(() => {
    const streak = profile.current_streak || 0;
    // Any hole today counts (recordRound adds the day), not only today's: once one is played, there is nothing to keep.
    if (!loaded || streak < 1 || (save.days || []).includes(dayKey())) return null;
    const stamp = ACHIEVEMENT_RULES.find((rule) => rule.unlock?.streak === streak + 1 && !(save.stamps || []).includes(rule.id));
    const line = tf("menuStreakKeep", lang, { n: streak + 1 });
    return stamp ? `${line} ${tf("menuStreakStamp", lang, { n: streak + 1 })}` : line;
  }, [loaded, profile.current_streak, save.days, save.stamps, lang]);
  const state = player.menu;
  const first = state === "first";

  // The first-time intro (src/lib/intro.js, docs/intro.md) plays in the first round's interlude, not here. What the menu
  // does for it: note, with nothing shown, that this device is past the film once someone has played here who is not a
  // new citizen on the way to Act II (so a player from before the film, signing out later, is never shown it as if new).
  const awaited = Boolean(firstRound?.active && firstRound.nextAct === 2);
  const restored = useMemo(() => loaded && passportFromOutside(), [loaded, save]);
  const settled = introSettled({ loaded, holesPlayed: profile.holes_played, introSeen: settings.introSeen, awaited, restored });
  useEffect(() => {
    if (settled) markIntroSeen();
  }, [settled]);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-sky md:block">
      <KeyArtViewport today={today} frame={frame} accessibility={accessibility} viewRef={viewRef} onSettled={settleArt} className="min-h-0 flex-1 md:absolute md:inset-0" />

      <div className={cn("absolute inset-x-0 top-0 z-sign flex items-center px-4 safe-top", first ? "justify-end" : "justify-between")}>
        {!first && (
          // Before the save is read the chip would say "Citizen Putter", so it waits (and a new visitor never sees it).
          <div className={cn("contents", !loaded && "invisible only-returning")}>
            <PassportChip profile={profile} name={renderName(save.name)} citizen={settings.citizen} lang={lang} />
          </div>
        )}
        <button type="button" aria-label={t("settings", lang)} onClick={() => setSettingsOpen(true)} className="btn btn-icon ml-auto">
          <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      </div>

      {/* On a phone the wordmark lies over the scene and the sheet sits under it. On a wide screen the two are
          one block at the lower left: the wordmark standing on the card. */}
      <div ref={stackRef} className="contents md:absolute md:bottom-8 md:left-8 md:z-sign md:flex md:w-[400px] md:flex-col md:gap-5">
        <div
          ref={markRef}
          className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+4.25rem)] z-sign flex flex-col items-center gap-0.5 md:static"
        >
          {/* The beta stamp hangs off the tagline's right-hand corner, below its last word (src/components/game/BetaCard.jsx). */}
          <div className="relative flex flex-col items-center gap-0.5">
            <h1 className="wordmark text-[52px] short:text-[40px] md:text-[66px]">{t("appName", lang)}</h1>
            <p className="rounded-full bg-paper px-3 py-1 text-note font-extrabold short:hidden">{t("tagline", lang)}</p>
            {beta && <BetaStamp onOpen={() => setBetaOpen(true)} lang={lang} className="absolute -right-2 top-full -mt-1 md:left-full md:right-auto md:top-auto md:-bottom-2 md:mt-0" />}
          </div>
        </div>

        <section
          ref={sheetRef}
          data-testid={`menu-${firstDay ? "firstday" : state}`}
          className="relative z-sign mx-auto -mt-8 flex max-h-[calc(100dvh-5rem)] w-full max-w-md shrink-0 flex-col gap-3.5 overflow-y-auto rounded-t-sheet bg-paper px-5 pt-[22px] shadow-sheet short:gap-2.5 short:pt-4 safe-bottom no-scrollbar md:mt-0 md:max-h-[calc(100dvh-13rem)] md:rounded-sheet"
        >
          {first ? (
            <FirstVisit lang={lang} />
          ) : firstDay ? (
            <FirstDay next={next} round={firstRound} hole={hole} calendar={calendar} played={played} waiting={waiting} keep={keep} papers={papersDue} calm={accessibility.reducedMotion} lang={lang} />
          ) : state === "done" ? (
            <>
              <div className="flex items-center gap-3 rounded-control bg-tint-mint py-2.5 pl-3.5 pr-2.5">
                <Check aria-hidden="true" size={22} strokeWidth={3.2} className="shrink-0 text-turf-dark" />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="text-read font-extrabold">{tf("menuDoneLine", lang, { strokes: strokesText(played.best, lang) })}</span>
                  <span className="text-note font-bold text-turf-dark short:hidden">{t("menuDoneSub", lang)}</span>
                </span>
                <Link to="/play" search={{ mode: "daily" }} className="btn mb-1 h-11 shrink-0 rounded-tile bg-white px-3.5 text-read font-semibold shadow-lip">
                  {t("menuAgain", lang)}
                </Link>
              </div>

              <div className="flex flex-col gap-0.5">
                <p className="eyebrow">{t(next ? "menuNextEyebrow" : "worldTitle", lang)}</p>
                <h2 className="font-display text-page font-bold leading-[1.1] short:text-2xl">{next ? next.province.shortName : t("menuAllClear", lang)}</h2>
                {next && <p className="text-sm font-bold text-dim">{tf(next.poi.allStars ? "menuNextHole" : "menuNextHoleNew", lang, { n: next.poi.index + 1, stars: next.poi.stars })}</p>}
              </div>
              <Link
                to="/world"
                search={next ? { drive: next.poi.id } : {}}
                data-testid="menu-drive"
                className="btn btn-primary mb-1.5 h-[68px] shrink-0 gap-2.5 text-key short:h-14 short:text-2xl"
              >
                {next ? <Navigation aria-hidden="true" size={24} strokeWidth={2.6} className="fill-current" /> : <MapIcon aria-hidden="true" size={26} strokeWidth={2.6} />}
                {t(next ? "worldDriveThere" : "townToMap", lang)}
              </Link>

              <TownCard waiting={waiting} papers={papersDue} lang={lang} />
              <QuickPlay weekly={weekly} lang={lang} />
            </>
          ) : !loaded ? (
            // Before this device's save is read (the server's page, and the first moments after it arrives), both
            // menus are sent and the page head picks one (src/lib/visitor.js): the Visitor Centre for a new visitor, so
            // nobody is sent past their papers by the wrong menu (docs/onboarding-review.md, finding 1).
            <>
              <div className="only-new contents">
                <FirstVisit lang={lang} />
              </div>
              <div className="only-returning contents">
                <TodaySheet calendar={calendar} hole={hole} world={world} next={next} waiting={waiting} weekly={weekly} keep={keep} lang={lang} />
              </div>
            </>
          ) : (
            <TodaySheet calendar={calendar} hole={hole} world={world} next={next} waiting={waiting} weekly={weekly} keep={keep} papers={papersDue} lang={lang} />
          )}
        </section>
      </div>

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
      {beta && <BetaCard open={betaOpen} onOpenChange={setBetaOpen} signedIn={signedIn} lang={lang} />}
    </div>
  );
}

// Today's hole is the gold button: the menu most players get.
function TodaySheet({ calendar, hole, world, next, waiting, weekly, keep = null, papers = false, lang }) {
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("menuToday", lang)}</p>
        <h2 className="font-display text-page font-bold leading-[1.1] short:text-2xl">{calendar.activeTheme.shortName}</h2>
        <p className="text-sm font-bold text-dim">{hole ? tf("menuHoleLine", lang, { hole: hole.title, par: hole.par }) : " "}</p>
        {keep && <StreakKeep text={keep} />}
        <p className="mt-1.5 flex items-center gap-1.5 self-start rounded-tile bg-tint-butter px-3 py-1.5 text-note font-extrabold leading-tight short:hidden">
          <GameIcon name={calendar.specialEvent.icon} size={16} className="shrink-0" />
          <span>
            {calendar.specialEvent.short}: {calendar.specialEvent.perk}
          </span>
        </p>
        {hole?.weather?.twist && (
          // The day's weather on the day's hole (version 4): what it does, plainly.
          <p className="mt-1 flex items-center gap-1.5 self-start rounded-tile bg-tint-sky px-3 py-1.5 text-note font-extrabold leading-tight short:hidden">
            <GameIcon name={TWIST_ICONS[hole.weather.twist]} size={15} className="shrink-0" />
            <span>{t(`twist_${hole.weather.twist}`, lang)}</span>
          </p>
        )}
      </div>

      <Link to="/play" search={{ mode: "daily" }} className="btn btn-primary mb-1.5 h-[68px] shrink-0 gap-2.5 text-title short:h-14 short:text-2xl">
        <Play aria-hidden="true" size={26} className="fill-current" />
        {t("menuPlay", lang)}
      </Link>

      <div className="flex shrink-0 flex-col gap-2.5 short:gap-2">
        <ProvincesCard stars={world.stars} next={next} lang={lang} />
        <TownCard waiting={waiting} papers={papers} lang={lang} />
      </div>
      <QuickPlay weekly={weekly} lang={lang} />
    </>
  );
}

// A new citizen's first day (isFirstDay in src/lib/front-door.js): the gold button drives to their first province hole
// and says what stars are for; today's hole and Puttington are rows; quick play waits for the first star.
// While the first round is under way (src/lib/first-round.js), the gold button picks it up at its next act instead,
// straight onto the hole (Act II by its interlude), with no trip across the map. A player in the round with no citizen
// yet (the tab was closed at the cup's lineup) gets their papers first: the square's lineup, whose Grant carries on to
// Act II as the cup's does (review of 2026-11-28, finding 2).
function FirstDay({ next, round = null, hole, calendar, played, waiting, keep = null, papers = false, calm = false, lang }) {
  const papersFirst = Boolean(round?.active && papers);
  const resume = round?.active ? (papersFirst ? { to: "/town", search: { papers: 1 } } : actRoute(round.nextAct)) : null;
  const numeral = round?.active ? ACT_NUMERALS[round.nextAct] : "";
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t(resume ? "menuFirstRoundEyebrow" : "menuFirstEyebrow", lang)}</p>
        <h2 className="font-display text-page font-bold leading-[1.1] short:text-2xl">{next.province.shortName}</h2>
        <p className="flex items-center gap-1.5 text-sm font-bold text-dim">
          <Star aria-hidden="true" size={15} strokeWidth={2.4} className="shrink-0 fill-gold text-ink" />
          {resume ? tf(papersFirst ? "menuFirstRoundPapers" : "menuFirstRoundLine", lang, { act: numeral }) : t("menuFirstStars", lang)}
        </p>
        {keep && <StreakKeep text={keep} />}
      </div>
      {resume ? (
        <Link
          to={resume.to}
          search={resume.search}
          // Picking the round up at Act II goes by its interlude: the intro film starts in this tap, so it may have sound
          // (docs/intro.md). A plain tap only; a new tab is the browser's business.
          onClick={(event) => {
            if (resume.search?.interlude !== 1 || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            primeIntro({ calm });
          }}
          data-testid={papersFirst ? "menu-first-papers" : "menu-first-round"}
          className="btn btn-primary mb-1.5 h-[68px] shrink-0 gap-2.5 text-key short:h-14 short:text-2xl">
          {papersFirst ? <IdCard aria-hidden="true" size={24} strokeWidth={2.6} /> : <Play aria-hidden="true" size={24} className="fill-current" />}
          {papersFirst ? t("menuPapersTitle", lang) : tf("firstRoundNextAct", lang, { act: numeral })}
        </Link>
      ) : (
        <Link
          to="/world"
          search={{ drive: next.poi.id }}
          data-testid="menu-drive"
          className="btn btn-primary mb-1.5 h-[68px] shrink-0 gap-2.5 text-key short:h-14 short:text-2xl"
        >
          <Navigation aria-hidden="true" size={24} strokeWidth={2.6} className="fill-current" />
          {t("menuFirstDrive", lang)}
        </Link>
      )}
      <div className="flex shrink-0 flex-col gap-2.5 short:gap-2">
        <Link to="/play" search={{ mode: "daily" }} data-testid="menu-daily" className={PLACE_ROW}>
          <span aria-hidden="true" className={cn(PLACE_TILE, "bg-tint-butter")}>
            <Play size={22} strokeWidth={2.3} className="fill-current" />
          </span>
          <PlaceText
            name={t("menuToday", lang)}
            line={played ? tf("menuDailyRowDone", lang, { strokes: strokesText(played.best, lang) }) : dailyRowLine({ hole, province: calendar.activeTheme.shortName, next, lang })}
          />
          {hole && !played && <span className="sr-only">{tf("menuParLine", lang, { par: hole.par })}</span>}
        </Link>
        {/* The papers are the gold key already when they come first: Puttington's own row here. */}
        <TownCard waiting={waiting} papers={papers && !papersFirst} lang={lang} />
      </div>
      {/* Not while the round is under way: a province hole is played by then, and quick play waits for the round. */}
      {!resume && <p className="text-center text-note font-bold text-dim short:hidden">{t("menuFirstQuickLater", lang)}</p>}
    </>
  );
}

// Today's row on a first day says what today's hole is, without naming the province the gold button above it already
// names (mobile sweep #17): the hole's own title once it is made; the province only when it is a different one.
function dailyRowLine({ hole, province, next, lang }) {
  if (hole) return tf("menuDailyRow", lang, { hole: hole.title });
  return province && province !== next?.province?.shortName ? tf("menuDailyRowProvince", lang, { province }) : t("menuDailyRowPlain", lang);
}

// What playing today keeps: the streak's next day, and its stamp when one waits there.
function StreakKeep({ text }) {
  return (
    <p data-testid="menu-streak" className="mt-1.5 flex items-center gap-1.5 self-start rounded-tile bg-tint-blush px-3 py-1.5 text-note font-extrabold leading-tight">
      <Flame aria-hidden="true" size={15} className="shrink-0 fill-pop stroke-pop" />
      <span>{text}</span>
    </p>
  );
}

// The passport, as a chip: the citizen's photo, their name and their streak. The way to everything about
// the player (stamps, wardrobe, papers, sign-in).
function PassportChip({ profile, name, citizen, lang }) {
  const display = name || t("passportGuestName", lang);
  return (
    <Link
      to="/passport"
      data-testid="menu-passport"
      aria-label={tf("menuPassportAria", lang, { name: display, days: daysText(profile.current_streak, lang) })}
      className="btn h-12 max-w-[calc(100%-4rem)] gap-2 rounded-full bg-white pl-[5px] pr-4 shadow-lip"
    >
      {citizenById(citizen) ? (
        // The passport's own photo: the citizen's model, posed still, kept as a picture (no live canvas on the menu).
        <span className="h-[38px] w-[38px] shrink-0 overflow-hidden rounded-full bg-gradient-to-b from-photo-top to-photo-bottom">
          <LiveCitizen id={citizen} snapshot close backdrop="bg-transparent" className="h-full w-full" />
        </span>
      ) : (
        <span aria-hidden="true" className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-tint-blush">
          <IdCard size={20} strokeWidth={2.4} />
        </span>
      )}
      <span className="flex min-w-0 flex-col items-start font-body leading-[1.1]">
        <span className="max-w-full truncate text-sm font-extrabold">{display}</span>
        <span className="flex items-center gap-1 text-xs font-extrabold text-dim">
          <Flame aria-hidden="true" size={13} className="fill-pop text-pop" />
          {daysText(profile.current_streak, lang)}
        </span>
      </span>
    </Link>
  );
}

// The two places, as rows under the gold button: room for a whole name and a whole line at any width.
const PLACE_ROW = "btn mb-1 min-h-[60px] shrink-0 justify-start gap-3 rounded-card bg-white py-1.5 pl-2 pr-4 text-left font-body shadow-lip short:min-h-[52px] short:gap-2.5";
const PLACE_TILE = "flex h-11 w-11 shrink-0 items-center justify-center rounded-tile short:h-10 short:w-10";

function PlaceText({ name, line }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-px">
      <span className="font-display text-label font-bold leading-tight roomy:text-name">{name}</span>
      <span className="text-note font-bold leading-tight text-dim short:hidden">{line}</span>
    </span>
  );
}

function ProvincesCard({ stars, next, lang }) {
  return (
    <Link to="/world" data-testid="menu-provinces" className={PLACE_ROW}>
      <span aria-hidden="true" className={cn(PLACE_TILE, "bg-tint-mint")}>
        <MapIcon size={24} strokeWidth={2.3} />
      </span>
      <PlaceText name={t("worldTitle", lang)} line={next ? tf("menuNext", lang, { province: next.province.shortName }) : t("menuAllClear", lang)} />
      <span className="flex shrink-0 items-center gap-1 text-note font-extrabold text-dim">
        <Star aria-hidden="true" size={14} strokeWidth={2.4} className="fill-gold text-ink" />
        {stars}
        <span className="sr-only">{t("chipStars", lang)}</span>
      </span>
    </Link>
  );
}

// Puttington, or, for a player whose papers are still waiting, "Your papers": straight onto the lineup by the fountain.
function TownCard({ waiting, papers = false, lang }) {
  if (papers) {
    return (
      <Link to="/town" search={{ papers: 1 }} onPointerEnter={() => warmNow(warm.town)} onFocus={() => warmNow(warm.town)} data-testid="menu-papers" className={cn(PLACE_ROW, "relative")}>
        <span aria-hidden="true" className={cn(PLACE_TILE, "bg-tint-blush")}>
          <IdCard size={24} strokeWidth={2.3} />
        </span>
        <PlaceText name={t("menuPapersTitle", lang)} line={t("menuPapersSub", lang)} />
        <CountBadge aria-label={t("menuPapersAria", lang)} className="absolute -top-2 right-3 px-2.5 text-note">
          {t("menuPapersBadge", lang)}
        </CountBadge>
      </Link>
    );
  }
  const line = waiting > 0 ? tf(waiting === 1 ? "menuWaitingOne" : "menuWaiting", lang, { n: waiting }) : t("menuTownSub", lang);
  return (
    <Link to="/town" onPointerEnter={() => warmNow(warm.town)} onFocus={() => warmNow(warm.town)} data-testid="menu-town" className={PLACE_ROW}>
      <span aria-hidden="true" className={cn(PLACE_TILE, "bg-tint-butter")}>
        <Landmark size={24} strokeWidth={2.3} />
      </span>
      <PlaceText name={t("townName", lang)} line={line} />
      {waiting > 0 && <CountBadge aria-label={tf(waiting === 1 ? "menuWaitingOne" : "menuWaiting", lang, { n: waiting })}>{waiting}</CountBadge>}
    </Link>
  );
}

// Holes that start at once, without a trip through the town: this week's three, today's remix, a duel.
function QuickPlay({ weekly, lang }) {
  const chip = "btn mb-1 h-11 min-w-0 gap-1.5 rounded-control bg-white px-2 font-body text-read font-extrabold shadow-lip whitespace-nowrap";
  return (
    <nav aria-labelledby="menu-quick" className="flex shrink-0 flex-col gap-2">
      <h3 id="menu-quick" className="eyebrow short:sr-only">
        {t("menuQuick", lang)}
      </h3>
      <div className="grid grid-cols-3 gap-2">
        <Link to="/play" search={{ mode: "weekly", hole: weekly.next }} className={chip}>
          {t("quickWeekly", lang)}
          <span className="font-bold text-dim">
            {weekly.finished}/{weekly.total}
          </span>
        </Link>
        <Link to="/play" search={{ mode: "remix" }} className={chip}>
          {t("quickRemix", lang)}
        </Link>
        <Link to="/play" search={{ mode: "duel" }} className={chip}>
          {t("quickDuel", lang)}
        </Link>
      </div>
    </nav>
  );
}

// A new citizen's menu: the entry hole, and the two places, shut until the papers are stamped.
function FirstVisit({ lang }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="eyebrow">{t("firstEyebrow", lang)}</p>
        <h2 className="font-display text-page font-bold leading-[1.1] short:text-2xl">{t("firstTitle", lang)}</h2>
        <p className="text-read font-bold text-dim">{t("firstSub", lang)}</p>
      </div>
      <Link to="/play" search={{ mode: "entry" }} data-testid="menu-entry" className="btn btn-primary mb-1.5 h-[68px] shrink-0 gap-2.5 text-title short:h-14 short:text-2xl">
        <Play aria-hidden="true" size={26} className="fill-current" />
        {t("menuPlay", lang)}
      </Link>
      <div className="flex shrink-0 flex-col gap-2.5 short:gap-2">
        {["worldTitle", "townName"].map((key) => (
          <div key={key} className="flex min-h-[52px] items-center gap-3 rounded-card border-2 border-dashed border-lip px-3.5 py-1.5">
            <Lock aria-hidden="true" size={15} strokeWidth={2.6} className="shrink-0 text-dim" />
            <span className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="font-display text-label font-bold leading-tight">{t(key, lang)}</span>
              <span className="text-note font-bold leading-tight text-dim">{t("firstLocked", lang)}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
