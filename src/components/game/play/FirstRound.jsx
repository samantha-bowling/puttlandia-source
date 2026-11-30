import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Landmark } from "lucide-react";
import { StreakFlame } from "@/components/game/play/Tally";
import { Sheet } from "@/components/game/ui";
import { DeskPanel, useWideScreen } from "@/design/desk";
import { ENTRY_HOLE_SEED, getEntryHole } from "@/lib/holes";
import { ACT_NUMERALS, FIRST_ROUND_ACTS, actOneStrokesNoted, roundCoins, roundStars } from "@/lib/first-round";
import { useHoleJob } from "@/lib/hole-service";
import { daysText, t, tf } from "@/lib/i18n";
import { useInBrowser } from "@/lib/use-in-browser";
import { cn } from "@/lib/utils";

// The first round on screen (src/lib/first-round.js): the round card on Acts II and III's result sheet, and the card
// that ends the round after Act III.

// The three acts' holes, for their names and pars: the entry hole (made on the page, as the entry hole always is) and the
// two Fondant Hills holes (from the hole book, at once).
function useActHoles() {
  const now = useMemo(() => Date.now(), []);
  const [, two, three] = FIRST_ROUND_ACTS;
  const second = useHoleJob({ kind: "world", poi: two.poi, tier: two.tier, now });
  const third = useHoleJob({ kind: "world", poi: three.poi, tier: three.tier, now });
  const entry = useInBrowser(() => getEntryHole(), []);
  return { 1: entry || null, 2: second || null, 3: third || null };
}

// Act I's strokes: noted when it was played in this visit, or an ace from the Hall of Aces; else only that it is done.
function actOneStrokes(save) {
  const noted = actOneStrokesNoted();
  if (noted) return noted;
  return (save?.aces || []).some((plaque) => plaque?.key === ENTRY_HOLE_SEED) ? 1 : null;
}

// The round card: a row for each act (its name, par and strokes), the act just played picked out, the next one marked.
//   state    firstRoundState after this round
//   act      the act just played (2 or 3); strokes its strokes this time
export function RoundCard({ state, act, strokes, save, lang }) {
  const holes = useActHoles();
  const rows = FIRST_ROUND_ACTS.map((entry) => {
    const hole = holes[entry.act];
    const kept = state?.acts?.find((item) => item.act === entry.act) || null;
    const shown = entry.act === act ? strokes : entry.act === 1 ? actOneStrokes(save) : kept?.best || null;
    const done = entry.act === 1 || entry.act <= act || Boolean(kept?.played);
    return {
      act: entry.act,
      title: entry.act === 1 ? t("entryHoleTitle", lang) : hole?.title || hole?.name || "",
      par: hole?.par || null,
      strokes: done ? shown : null,
      done,
      current: entry.act === act,
      next: entry.act === act + 1,
    };
  });
  const spoken = rows
    .map((row) =>
      tf("firstRoundRowAria", lang, {
        act: ACT_NUMERALS[row.act],
        hole: row.title,
        par: row.par || "",
        strokes: row.next ? t("firstRoundNextRow", lang) : row.strokes ? String(row.strokes) : t("firstRoundRowDone", lang),
      })
    )
    .join(". ");
  return (
    <div data-testid="first-round-card" role="img" aria-label={tf("firstRoundCardAria", lang, { rows: spoken })} className="shrink-0 overflow-hidden rounded-control bg-white shadow-lip">
      {rows.map((row) => (
        <div key={row.act} className={cn("flex min-h-11 items-center gap-2.5 px-3 py-2 short:min-h-9 short:py-1 [@media(max-width:359px)]:gap-2", row.current && "bg-tint-mint")}>
          <span className="w-[52px] shrink-0 text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{tf("firstRoundAct", lang, { act: ACT_NUMERALS[row.act] })}</span>
          <span className="min-w-0 flex-1 truncate text-read font-extrabold">{row.title}</span>
          {/* Under 360 px the names need the room: par is in the row's spoken line and on the hole's own card. */}
          <span className="shrink-0 text-note font-bold text-dim [@media(max-width:359px)]:hidden">{row.par ? tf("parN", lang, { n: row.par }) : ""}</span>
          <span className="flex w-12 shrink-0 justify-end [@media(max-width:359px)]:w-9 font-display text-label font-bold tabular-nums">
            {row.next ? (
              <span className="font-body text-note font-extrabold text-dim">{t("firstRoundNextRow", lang)}</span>
            ) : row.strokes ? (
              row.strokes
            ) : row.done ? (
              <Check size={18} strokeWidth={3} className="text-turf-dark" />
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

// The card that ends the first round (owner's mockup, 2026-11-28), after Act III: what the round earned (stars, the coins
// it really paid, the streak), where coins go, what tomorrow brings, and on to Puttington, whose first arrow is on the
// Starter's Booth (today's hole is still to play).
//   state   firstRoundState after Act III; save the save as it is now; streak the current streak in days
export function FirstRoundEnd({ open, state, save, streak, lang }) {
  const wide = useWideScreen();
  const stars = roundStars(state);
  const coins = roundCoins(save, state) ?? 0;
  const head = (
    <div className="flex flex-col gap-1">
      <p className="eyebrow flex items-center gap-1.5">
        <Landmark aria-hidden="true" size={15} strokeWidth={2.6} />
        {t("firstRoundEndEyebrow", lang)}
      </p>
      <h2 className="font-display text-page font-bold leading-[1.1]">{t("firstRoundEndTitle", lang)}</h2>
      <p className="text-read font-bold text-dim">{t("firstRoundEndLine", lang)}</p>
    </div>
  );
  const tiles = (
    <div className="grid grid-cols-3 gap-2.5">
      <Tile testid="first-round-stars" value={stars} label={t("chipStars", lang)} />
      <Tile testid="first-round-coins" value={`+${coins}`} label={t("chipCoins", lang)} gold />
      <Tile
        testid="first-round-streak"
        value={daysText(streak, lang)}
        label={t("chipStreak", lang)}
        icon={streak > 0 ? <StreakFlame lit /> : null}
      />
    </div>
  );
  const lines = (
    <div className="flex flex-col gap-2 text-read font-bold leading-snug">
      <p>{t("firstRoundEndCoins", lang)}</p>
      <p>{tf("firstRoundEndTomorrow", lang, { days: daysText(streak + 1, lang) })}</p>
    </div>
  );
  const key = (
    <Link to="/town" data-autofocus data-testid="first-round-town" className="btn btn-primary mb-1.5 h-[60px] text-key">
      {t("firstRoundEndTown", lang)}
    </Link>
  );
  if (wide) {
    return (
      <DeskPanel
        open={open}
        title={t("firstRoundEndTitle", lang)}
        lang={lang}
        locked
        testid="first-round-end"
        left={
          <div className="flex w-[520px] max-w-full -rotate-1 flex-col gap-5 rounded-sheet bg-letter p-8 shadow-sheet">
            {head}
            {tiles}
          </div>
        }
        panel={
          <>
            {lines}
            {key}
          </>
        }
      />
    );
  }
  return (
    <Sheet open={open} onOpenChange={() => {}} title={t("firstRoundEndTitle", lang)} hideTitle scrim locked lang={lang}>
      <div data-testid="first-round-end" className="flex flex-col gap-4">
        {head}
        {tiles}
        {lines}
      </div>
      <div className="sticky bottom-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] -mx-5 mb-[calc(-1*max(1rem,env(safe-area-inset-bottom)))] flex flex-col bg-paper px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        {key}
      </div>
    </Sheet>
  );
}

function Tile({ value, label, icon = null, gold = false, testid }) {
  return (
    <div data-testid={testid} className={cn("flex flex-col items-center gap-0.5 rounded-control px-1.5 py-3 text-center", gold ? "bg-tint-butter shadow-lip-gold-sm" : "surface")}>
      <span className="flex items-center gap-1 whitespace-nowrap font-display text-head font-bold leading-tight roomy:text-key">
        {icon}
        {value}
      </span>
      <span className="text-fine font-extrabold text-dim">{label}</span>
    </div>
  );
}
