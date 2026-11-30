import { Link } from "@tanstack/react-router";
import { Slot } from "@/lib/slots";
import { strokesText, t, tf } from "@/lib/i18n";
import { Check } from "lucide-react";
import { Business } from "./parts";
import { useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";

// The Clubhouse: this week's three holes (`week` is weeklyStanding: { finished, total, next }; `card` is
// weeklyCard: each hole's best) and the list of ways to play.
export default function Clubhouse({ open, onClose, week, card, lang }) {
  const allDone = week.finished >= week.total;
  const wide = useWideScreen();
  const scorecard = (
    <>
      {/* This week's holes as a scorecard (docs/paper-look.md): each hole's best written in, the next one marked. */}
      <div className={cn("flex flex-col overflow-hidden border-ink bg-letter text-left", wide ? "min-w-0 flex-1 rounded-card border-[3px] shadow-sheet group-has-[[data-testid=honours-frames]]:rounded-tile" : "rounded-tile border-2")}>
        <div className={cn("flex items-center justify-between gap-2 bg-ink text-paper", wide ? "px-5 py-4 group-has-[[data-testid=honours-frames]]:px-3.5 group-has-[[data-testid=honours-frames]]:py-2.5" : "px-3 py-2")}>
          <span className={cn("font-body text-fine font-extrabold uppercase tracking-[0.12em]", wide && "group-has-[[data-testid=honours-frames]]:tracking-[0.06em]")}>{t("clubScorecard", lang)}</span>
          <span className="whitespace-nowrap text-note font-extrabold text-gold">{tf("clubDoneOf", lang, { n: week.finished, total: week.total })}</span>
        </div>
        <ol className="grid grid-cols-3">
          {card.map((hole) => {
            const next = !allDone && hole.n === week.next;
            return (
              <li key={hole.n} className={`flex ${wide ? "min-h-[150px] group-has-[[data-testid=honours-frames]]:min-h-[72px]" : "min-h-[72px]"} flex-col items-center justify-center gap-0.5 border-ink [&:not(:first-child)]:border-l ${next ? "bg-tint-butter" : ""}`}>
                <span className="text-fine font-extrabold uppercase text-dim">{tf("clubHole", lang, { n: hole.n })}</span>
                {hole.strokes ? (
                  <span className={cn("font-hand font-bold leading-none text-pen", wide ? "text-5xl group-has-[[data-testid=honours-frames]]:text-page" : "text-page")}>
                    <span aria-hidden="true">{hole.strokes}</span>
                    <span className="sr-only">{`${t("clubDone", lang)}: ${strokesText(hole.strokes, lang)}`}</span>
                  </span>
                ) : hole.done ? (
                  <span className="flex items-center gap-1 text-note font-extrabold text-turf-dark">
                    <Check aria-hidden="true" size={16} strokeWidth={3.2} />
                    {t("clubDone", lang)}
                  </span>
                ) : next ? (
                  <span className="text-note font-extrabold">{t("clubNext", lang)}</span>
                ) : null}
              </li>
            );
          })}
        </ol>
        <p className={cn("border-t border-ink font-bold text-dim", wide ? "px-5 py-3.5 text-read group-has-[[data-testid=honours-frames]]:px-3.5 group-has-[[data-testid=honours-frames]]:py-2.5 group-has-[[data-testid=honours-frames]]:text-note" : "px-3 py-2 text-note")}>{allDone ? t("townWeeklyAllDone", lang) : tf("townWeeklyNext", lang, { n: week.next })}</p>
      </div>
    </>
  );
  return (
    <Business
      id="clubhouse"
      open={open}
      onClose={onClose}
      lang={lang}
      object={
        wide ? (
          // On a computer (round 6, the owner 2026-11-20): the scorecard shrinks beside a layer's frames when they hang
          // there (the newest champion's portrait and card, Ministry Permits' honours wall), and the layer's board hangs
          // large beneath. With no frames (no champion yet, or no layer) the scorecard keeps its full size.
          <div className="flex w-full max-w-[600px] flex-col gap-6">
            <div className="group flex items-start gap-4">
              <Slot name="clubhouse.frames" lang={lang} />
              {scorecard}
            </div>
            <Slot name="clubhouse.wall" lang={lang} />
          </div>
        ) : null
      }
    >
      {!wide && scorecard}
      {/* A layer's board (Ministry Permits' challenge ladder, milestone 6): nothing without one. */}
      <Slot name="clubhouse.board" lang={lang} />
      {week.finished < week.total ? (
        <>
          <Link to="/play" search={{ mode: "weekly", hole: week.next }} data-autofocus className="btn btn-primary mb-1.5">
            {tf("townWeeklyPlay", lang, { n: week.next })}
          </Link>
          <Link to="/modes" className="btn btn-secondary mb-1">
            {t("townClubhouseModes", lang)}
          </Link>
        </>
      ) : (
        <Link to="/modes" data-autofocus className="btn btn-primary mb-1.5">
          {t("townClubhouseModes", lang)}
        </Link>
      )}
    </Business>
  );
}
