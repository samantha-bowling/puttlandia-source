import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { Clapperboard, Mail, Map as MapIcon, RotateCcw, Send, SkipForward } from "lucide-react";
import { AceSeal } from "@/components/game/AceStamp";
import HowHard from "@/components/game/play/HowHard";
import { HoleNoteTab } from "@/components/game/play/HoleNote";
import Summons from "@/components/game/play/Summons";
import BossRetry from "@/components/game/play/BossRetry";
import KeepPassport from "@/components/game/play/KeepPassport";
import DispensationMark from "@/components/game/DispensationMark";
import { Sheet, Stamp, StatChip } from "@/components/game/ui";
import { daysText, strokesText, t, tf } from "@/lib/i18n";
import { Slot } from "@/lib/slots";
import { MAX_TIER } from "@/lib/world-progress";
import { scheduleWarm, warm } from "@/lib/warm";
import { DeskPanel, useWideScreen } from "@/design/desk";
import { StreakFlame, TallyChip, TallyCrown, TallyStar, useTally } from "@/components/game/play/Tally";
import { RoundCard } from "@/components/game/play/FirstRound";
import { ACT_NUMERALS, actRoute } from "@/lib/first-round";

// The result sheet: how the round went, what it earned, the championship's news, and the way on (one
// gold button, the rest white, stuck to the sheet's bottom edge).
export default function ResultSheet({
  result,
  from = null,
  calm = false,
  mode,
  search,
  hole,
  lang,
  sheetOpen,
  summons,
  worldNews,
  provinceOpened = null,
  championFinish,
  bossRetry,
  bossChase,
  sender,
  onPapers = null,
  home,
  tracked,
  feedback,
  asking,
  answer,
  askToSignIn,
  navigateToLogin,
  save = null,
  signedIn = false,
  acePicture,
  setPostcardOpen,
  copyChallenge,
  restart,
  navigate,
  nextWeekly,
  worldNext = null,
  homeSearch,
  nextTest,
  nextQuick,
  onReplay = null,
  // The first round (src/lib/first-round.js), on Acts II and III: { act, state } with the round's state after this
  // round, and `onRoundEnd` for Act III's key. Null for every other round.
  firstRound = null,
  onRoundEnd = null,
}) {
  const wide = useWideScreen();
  // After a world hole the map is the likely next stop: its screen and engine are fetched while the sheet is up, so
  // "Back to the map" does not wait on a download (owner, 2026-11-17).
  const router = useRouter();
  useEffect(() => {
    if (mode !== "world") return undefined;
    return scheduleWarm([warm.world, () => router.preloadRoute({ to: "/world" })], { delay: 600, light: true });
  }, [mode, router]);
  // The tally (src/lib/tally.js): what the round earned, counted up once the sheet is up. A draft or practice round
  // earns nothing, so it has nothing to count.
  const counting = !result.draft && !result.practice;
  const tallyRound = useMemo(
    () => ({
      coins: result.coins,
      bonus: result.bonus,
      streak: result.streak,
      streakFrom: from?.streak ?? result.streak,
      stars: result.world ? result.world.total : undefined,
      starsFrom: from?.stars ?? result.world?.total,
      starCount: result.world?.stars,
      aced: result.world?.aced,
    }),
    [result, from]
  );
  const tally = useTally(tallyRound, { run: sheetOpen && counting, calm: calm || !counting });
  // The Feedback tab, folded in the corner of any round that counts (owner, 2026-11-17).
  const noteTab = !result.draft && !result.practice && save ? <HoleNoteTab hole={hole} save={save} signedIn={signedIn} onSignIn={() => navigateToLogin()} lang={lang} className="absolute right-0 top-0 z-hud" /> : null;
  const head = (
    <>
      <div data-testid="hole-complete" className={`relative flex flex-col items-center gap-0.5 text-center ${noteTab && (!wide || firstRound) ? "px-12" : ""}`}>
        {noteTab}
        {result.kind === "Ace" && <AceSeal lang={lang} className="mb-1" />}
        {firstRound && <p className="eyebrow text-balance">{tf("firstRoundEyebrow", lang, { act: ACT_NUMERALS[firstRound.act] })}</p>}
        {/* On a short phone the first round's sheet keeps its round card in sight above the keys (review of 2026-11-28,
            A): a smaller title, and the line under it for screen readers only (the card says the strokes). */}
        <h2 className={`font-display text-[42px] font-bold leading-[1.05] ${firstRound ? "short:text-page" : ""}`}>{t(`result${result.kind}`, lang)}</h2>
        <p className={`text-read font-bold text-dim ${firstRound ? "short:sr-only" : ""}`}>{tf(`resultSub${result.kind}`, lang, { strokes: strokesText(result.strokes, lang), par: result.par })}</p>
      </div>
    </>
  );
  const card = (
    <>
      {/* An optional layer's line of the card (the scorecard strip, its dispensations' marks). Empty with it off. */}
      <Slot name="hole.card" result={result} hole={hole} mode={mode} lang={lang} />
    </>
  );
  // The first round's own card: the three acts, and what the stars are for. In place of the coins and the streak, which
  // are earned and kept as on any round, only not shown here (owner, 2026-11-28).
  const roundCard = firstRound ? (
    <>
      <RoundCard state={firstRound.state} act={firstRound.act} strokes={result.strokes} save={save} lang={lang} />
      <p data-testid="first-round-stars-line" className="text-read font-bold leading-snug text-dim short:text-note">{t("firstRoundStarsLine", lang)}</p>
    </>
  ) : null;
  const numbers = (
    <>
      {result.draft || result.practice ? (
        <p className="rounded-control bg-tint-sand px-4 py-3 text-center text-sm font-bold text-dim">
          {t(result.practice ? "resultPracticeNote" : "resultDraftNote", lang)}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <TallyChip
            testid="tally-coins"
            value={`+${tally.coins}`}
            final={`+${result.coins}`}
            label={t("chipCoins", lang)}
            landed={result.coins > 0 && tally.landed.coins}
            still={tally.still}
          />
          <TallyChip
            testid="tally-streak"
            value={daysText(tally.streak, lang)}
            final={daysText(result.streak, lang)}
            label={t("chipStreak", lang)}
            icon={result.streak > 0 ? <StreakFlame lit={tally.landed.streak} /> : null}
            landed={tally.plan.streak > tally.plan.streakFrom && tally.landed.streak}
            float={tally.plan.streak > tally.plan.streakFrom && tally.landed.streak ? `+${tally.plan.streak - tally.plan.streakFrom}` : null}
            still={tally.still}
          />
          {search.target ? (
            <StatChip value={search.target} label={t("chipTarget", lang)} />
          ) : result.world?.encore ? (
            // An Encore gives no stars (owner, 2026-11-22): the chip says which Encore it was.
            <StatChip value={result.world.encore - MAX_TIER} label={t("resultEncoreChip", lang)} />
          ) : result.world ? (
            <TallyChip
              testid="tally-stars"
              value={tally.stars}
              final={result.world.total}
              label={t("chipStars", lang)}
              landed={tally.plan.stars > tally.plan.starsFrom && tally.landed.stars}
              float={tally.plan.stars > tally.plan.starsFrom && tally.landed.stars ? `+${tally.plan.stars - tally.plan.starsFrom}` : null}
              still={tally.still}
            />
          ) : (
            <StatChip value={result.strokes} label={t("chipStrokes", lang)} />
          )}
        </div>
      )}

      {/* The daily bonus, once the shop is open (docs/economy.md, decision 9): its own line, so the hole's coins stay
          what the hole paid. */}
      {result.bonus > 0 && !result.draft && !result.practice && (
        <p
          data-testid="first-hole-bonus"
          className={`surface flex items-center justify-between px-4 py-2.5 ${tally.still ? "" : tally.bonusOn ? "animate-pop-in" : "opacity-0"}`}
        >
          <span className="sr-only">{tf("resultFirstHoleSpoken", lang, { n: result.bonus })}</span>
          <span aria-hidden="true" className="text-read font-extrabold">{t("resultFirstHole", lang)}</span>
          <span aria-hidden="true" className={`font-display text-head font-bold tabular-nums text-turf-dark ${tally.landed.bonus && !tally.still ? "animate-tally-bump" : ""}`}>{`+${tally.bonus}`}</span>
        </p>
      )}

      {/* A hole finished again today pays a token (docs/economy.md, decision 42): the sheet says why the coins are few. */}
      {result.repeat && !result.draft && !result.practice && (
        <p data-testid="replay-note" className="rounded-control bg-tint-sand px-4 py-2.5 text-center text-sm font-bold text-dim">
          {t(result.dayFull ? "resultDayFull" : "resultReplay", lang)}
        </p>
      )}
    </>
  );
  const stars = (
    <>
      {result.world && !result.world.encore && (
        <div
          role="img"
          data-testid="world-stars"
          aria-label={tf("resultStarsAria", lang, { n: result.world.stars }) + (result.world.aced ? ` ${t("resultAceBadge", lang)}.` : "")}
          className={`surface grid grid-cols-4 gap-1 px-2 py-3 ${firstRound ? "short:py-2" : ""}`}
        >
          {[
            ["resultStarFinished", 1],
            ["resultStarPar", 2],
            ["resultStarUnder", 3],
          ].map(([label, need], i) => (
            <TallyStar
              key={label}
              earned={result.world.stars >= need}
              shown={tally.starsShown > i}
              fresh={i >= tally.freshFrom}
              still={tally.still}
              label={t(label, lang)}
            />
          ))}
          <TallyCrown aced={result.world.aced} shown={tally.crown} still={tally.still} label={t("resultAceShort", lang)} />
        </div>
      )}
    </>
  );
  const news = (
    <>
      {provinceOpened && (
        // A province this round opened (docs/milestones-review.md, M3): its own card, and the way to it.
        <section data-testid="province-opened" className="flex flex-col items-center gap-1.5 rounded-card bg-tint-mint px-4 py-4 text-center">
          <MapIcon aria-hidden="true" size={28} strokeWidth={2.2} />
          <p className="eyebrow text-turf-dark">{tf("resultProvinceEyebrow", lang, { n: provinceOpened.stars })}</p>
          <h3 className="font-display text-head font-bold leading-tight">{tf("resultProvinceTitle", lang, { name: provinceOpened.name })}</h3>
          <p className="text-read font-bold text-dim">{t("resultProvinceLine", lang)}</p>
          {provinceOpened.id && (
            <Link to="/world" search={{ look: provinceOpened.id }} className="btn btn-secondary mb-1 mt-1.5">
              {t("resultProvinceSee", lang)}
            </Link>
          )}
        </section>
      )}

      {worldNews.length > 0 && (
        <ul data-testid="world-news" className="flex flex-col gap-1 rounded-control bg-tint-butter px-4 py-3 text-center text-sm font-extrabold">
          {worldNews.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}

      {summons && <Summons summons={summons} province={hole.theme?.shortName || hole.world?.provinceName} lang={lang} />}
      {bossRetry && <BossRetry result={result} hole={hole} lang={lang} />}
      {bossChase && <p className="text-center text-sm font-bold text-dim">{bossChase}</p>}

      {search.target && (
        <p className="rounded-control bg-tint-sky px-4 py-3 text-center text-sm font-extrabold">
          {tf(search.rebuilt ? "resultDuelRebuilt" : result.strokes < search.target ? "resultDuelWon" : result.strokes === search.target ? "resultDuelTied" : "resultDuelLost", lang, {
            n: search.target,
          })}
          {sender && <span className="block text-note font-bold text-dim">{tf("resultFrom", lang, { name: sender })}</span>}
          {search.d ? <DispensationMark n={search.d} lang={lang} className="mt-1" /> : null}
        </p>
      )}
    </>
  );
  const postcard = (
    <>
      {/* The replay (docs/cinema.md, moment 2): offered by the engine for a sink worth seeing again. */}
      {onReplay && (
        <button type="button" onClick={onReplay} data-testid="result-replay" className="btn btn-secondary mb-1 gap-2">
          <Clapperboard aria-hidden="true" size={20} strokeWidth={2.6} />
          {t("replayWatch", lang)}
        </button>
      )}
      {(result.kind === "Ace" || championFinish) && acePicture && (
        <button type="button" onClick={() => setPostcardOpen(true)} className="btn btn-secondary mb-1 gap-2">
          <Mail aria-hidden="true" size={20} strokeWidth={2.6} />
          {t("resultPostcard", lang)}
        </button>
      )}
    </>
  );
  const stamps = (
    <>
      {/* One stamp gets its own card; two or more share one, the stamps overlapping and their names in a line, so a
          round that earns several does not push the rest of the sheet out of sight (docs/milestones-review.md, M5). */}
      {result.stamps.length === 1 &&
        result.stamps.map((rule) => (
          <div key={rule.id} data-testid="result-stamps" className="flex items-center gap-3 rounded-control bg-tint-butter px-3.5 py-3">
            <Stamp icon={rule.icon} color={rule.stampColor} size={46} index={0} />
            <div className="flex min-w-0 flex-col">
              <span className="text-xs font-extrabold uppercase tracking-[0.08em]">{t("resultNewStamp", lang)}</span>
              <span className="font-display text-label font-semibold leading-tight">{rule.title}</span>
            </div>
          </div>
        ))}
      {result.stamps.length > 1 && (
        <div data-testid="result-stamps" className="flex items-center gap-3 rounded-control bg-tint-butter px-3.5 py-3">
          <span className="flex shrink-0">
            {result.stamps.slice(0, 3).map((rule, i) => (
              <span key={rule.id} className={i > 0 ? "-ml-3" : undefined}>
                <Stamp icon={rule.icon} color={rule.stampColor} size={42} index={i} />
              </span>
            ))}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-extrabold uppercase tracking-[0.08em]">{tf("resultNewStamps", lang, { n: result.stamps.length })}</span>
            <span className="text-read font-bold leading-snug">{result.stamps.map((rule) => rule.title).join(", ")}</span>
          </div>
        </div>
      )}
    </>
  );
  const asks = (
    <>
      {tracked && asking && <HowHard value={feedback.difficulty} onAnswer={answer} lang={lang} />}

      {askToSignIn && <KeepPassport onSignIn={() => navigateToLogin()} lang={lang} />}

      {onPapers && <p className="rounded-control bg-tint-mint px-3.5 py-3 text-read font-extrabold">{t("resultPapersNote", lang)}</p>}

      {worldNext?.kind === "done" && !summons && (
        <p data-testid="world-province-done" className="rounded-control bg-tint-butter px-3.5 py-3 text-center text-read font-extrabold">
          {worldNext.next
            ? tf("resultProvinceDone", lang, { province: worldNext.province.shortName, next: worldNext.next.shortName })
            : tf("resultProvinceDoneAll", lang, { province: worldNext.province.shortName })}
        </p>
      )}
    </>
  );
  const roundWayOn = firstRound ? (
    <>
      {firstRound.act === 2 ? (
        // Straight on to Act III: no map between the acts. In place of this page, so Back goes to the menu, never to a
        // finished act's result (review of 2026-11-28, finding 1).
        <Link to={actRoute(3).to} search={actRoute(3).search} replace data-autofocus data-testid="first-round-next" className="btn btn-primary mb-1.5 gap-2 short:h-14">
          <SkipForward aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
          {tf("firstRoundNextAct", lang, { act: ACT_NUMERALS[3] })}
        </Link>
      ) : (
        <button type="button" onClick={onRoundEnd} data-autofocus data-testid="first-round-see" className="btn btn-primary mb-1.5 whitespace-nowrap px-3 text-head roomy:text-2xl short:h-14">
          {t("firstRoundSee", lang)}
        </button>
      )}
      {/* Play again, and a quiet way back to the menu: the HUD's pause key is gone once the hole is finished (finding 9).
          The menu's gold key picks the round up again. */}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={restart} className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
          <RotateCcw aria-hidden="true" size={18} strokeWidth={2.8} />
          {t("resultPlayAgain", lang)}
        </button>
        <Link to="/" data-testid="first-round-menu" className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
          {t("backToMenu", lang)}
        </Link>
      </div>
    </>
  ) : null;
  // On the first round's sheets: the two asks any round may make (how hard it was, keeping the passport safe), and no
  // province news (the round card says what comes next).
  const roundAsks = (
    <>
      {tracked && asking && <HowHard value={feedback.difficulty} onAnswer={answer} lang={lang} />}
      {askToSignIn && <KeepPassport onSignIn={() => navigateToLogin()} lang={lang} />}
    </>
  );
  const wayOn = roundWayOn || (
    <>
      {nextQuick ? (
        <button
          type="button"
          data-autofocus
          onClick={() => navigate({ to: "/play", search: { mode: "quick", n: nextQuick } })}
          className="btn btn-primary mb-1.5"
        >
          {t("resultAnotherHole", lang)}
        </button>
      ) : nextTest ? (
        <button
          type="button"
          data-autofocus
          onClick={() => navigate({ to: "/play", search: { mode: "testpack", hole: nextTest } })}
          className="btn btn-primary mb-1.5"
        >
          {t("resultNextHole", lang)}
        </button>
      ) : nextWeekly ? (
        <button
          type="button"
          data-autofocus
          onClick={() => navigate({ to: "/play", search: { mode: "weekly", hole: nextWeekly } })}
          className="btn btn-primary mb-1.5"
        >
          {t("resultNextHole", lang)}
        </button>
      ) : summons ? (
        <Link to="/world" search={{ drive: summons.poiId }} data-autofocus data-testid="answer-summons" className="btn btn-primary mb-1.5">
          {t("summonsGo", lang)}
        </Link>
      ) : onPapers ? (
        // A newcomer who arrived by a link, after their first hole: their papers, as the entry hole would give.
        <button type="button" onClick={onPapers} data-autofocus data-testid="result-papers" className="btn btn-primary mb-1.5">
          {t("entryWaveGo", lang)}
        </button>
      ) : bossRetry ? (
        <button type="button" onClick={restart} data-autofocus data-testid="boss-try-again" className="btn btn-primary mb-1.5 gap-2">
          <RotateCcw aria-hidden="true" size={20} strokeWidth={2.8} />
          {t("retryAgain", lang)}
        </button>
      ) : worldNext?.kind === "encore" ? (
        // The next Encore at this green, opened by this round's par.
        <Link to="/play" search={{ mode: "world", poi: worldNext.poiId, tier: worldNext.tier }} data-autofocus data-testid="result-next-encore" className="btn btn-primary mb-1.5 gap-2">
          <SkipForward aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
          {tf("resultOnToEncore", lang, { n: worldNext.n })}
        </Link>
      ) : worldNext?.kind === "hole" ? (
        // The next hole in this province, straight from here, as the weekly's three are (docs/map-next.md).
        <Link
          to="/play"
          search={{ mode: "world", poi: worldNext.poi.id, tier: worldNext.poi.tier }}
          data-autofocus
          data-testid="result-next-hole"
          aria-label={`${t("resultNextHole", lang)}: ${tf("resultNextHoleSpoken", lang, { province: worldNext.province.shortName, n: worldNext.poi.index + 1 })}`}
          className="btn btn-primary mb-1.5 h-auto min-h-16 flex-col gap-0 py-2"
        >
          <span className="flex items-center gap-2">
            <SkipForward aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
            {t("resultNextHole", lang)}
          </span>
          <span className="font-body text-note font-extrabold">
            {tf("resultNextWhere", lang, { province: worldNext.province.shortName, n: worldNext.poi.index + 1 })}
          </span>
        </Link>
      ) : (
        <Link to={home} search={homeSearch} data-autofocus className="btn btn-primary mb-1.5">
          {t(mode === "draft" ? "resultBackToBuilder" : mode === "world" ? "resultBackToMap" : "resultContinue", lang)}
        </Link>
      )}

      <div className={(mode === "draft" || mode === "world" || mode === "testpack" || mode === "entry") && !((worldNext?.kind === "hole" || worldNext?.kind === "encore") && !summons && !bossRetry) ? "grid" : "grid grid-cols-2 gap-3"}>
        {summons || bossRetry ? (
          <Link to={home} search={homeSearch} className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
            {t("resultBackToMap", lang)}
          </Link>
        ) : (
          <button type="button" onClick={restart} className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
            <RotateCcw aria-hidden="true" size={18} strokeWidth={2.8} />
            {t("resultPlayAgain", lang)}
          </button>
        )}
        {(worldNext?.kind === "hole" || worldNext?.kind === "encore") && !summons && !bossRetry && (
          <Link to={home} search={homeSearch} className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
            {t("resultBackToMap", lang)}
          </Link>
        )}
        {mode !== "draft" && mode !== "world" && mode !== "testpack" && mode !== "entry" && (
          <button type="button" onClick={copyChallenge} className="btn btn-secondary mb-1 whitespace-nowrap px-2 text-read roomy:text-label">
            <Send aria-hidden="true" size={18} strokeWidth={2.6} />
            {t(sender ? "resultReply" : "resultChallenge", lang)}
          </button>
        )}
      </div>
    </>
  );
  // On a computer: the round's own card on the left (how it went, what it earned, the stars, the stamps), and the
  // panel on the right with the news and the way on. It closes only through its keys, as the sheet does.
  if (wide) {
    return (
      <DeskPanel
        open={sheetOpen}
        title={t(`result${result.kind}`, lang)}
        lang={lang}
        locked
        testid="result-desk"
        left={
          <div className="flex w-[520px] max-w-full -rotate-1 flex-col gap-4 rounded-sheet bg-letter p-7 shadow-sheet">
            {head}
            {card}
            {firstRound ? null : numbers}
            {stars}
            {firstRound ? roundCard : stamps}
          </div>
        }
        panel={
          <>
            {firstRound ? null : news}
            {postcard}
            {firstRound ? roundAsks : asks}
            <div className="flex flex-col gap-3">{wayOn}</div>
          </>
        }
      />
    );
  }
  return (
    <Sheet open={sheetOpen} onOpenChange={() => {}} title={t(`result${result.kind}`, lang)} hideTitle scrim={false} locked lang={lang} className={firstRound ? "short:gap-3 short:pt-4" : undefined}>
      {head}
      {card}
      {firstRound ? null : numbers}
      {stars}
      {firstRound ? roundCard : news}
      {postcard}
      {firstRound ? roundAsks : stamps}
      {firstRound ? null : asks}
      {/* The way on stays in reach of the thumb however much the sheet has to say: it sticks to the bottom
          edge while the rest scrolls behind it, stuck into the sheet's bottom padding so nothing shows beneath it. */}
      <div className="sticky bottom-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] -mx-5 mb-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] flex flex-col gap-3 bg-paper px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        {wayOn}
      </div>
    </Sheet>
  );
}
