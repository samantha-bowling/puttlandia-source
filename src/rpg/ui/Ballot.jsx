import { useState } from "react";
import { formatDate } from "@/lib/clock";
import { castVote, markFor, optionKey, phaseAt, questionFor, questionKey, resultFor, windowOf } from "@/lib/ballots";
import { t, tf } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { cn } from "@/lib/utils";
import { isPlaying } from "@/rpg/runtime";
import { updateState, useMinistryState } from "@/rpg/store";

// The Gazette's ballot slip (milestone 6, step 6.11; the slot `gazette.ballot`, at the foot of today's page). Only for
// those who took up the Ministry: a golf-only player's Gazette is as it was. From the 8th to the 15th (UTC) a
// perforated slip with the month's question, two or three boxes to mark and "Post it"; the mark is kept in the
// player's own record (`save.ministry.ballots`) and can be changed until it closes. After it closes, "The count
// continues"; once the result lands (src/lib/ballots.js), the result. A guest's vote stays in their own save; the slip
// says so in one line. Draws nothing in a month with no question, or before the 8th.
export function BallotSlip({ lang, now = Date.now(), questions, results }) {
  const state = useMinistryState();
  const { signedIn } = usePuttlandiaSession();
  if (!isPlaying(state)) return null;
  const data = { questions, results };
  const { month, phase } = phaseAt(now, data);
  if (phase === "none" || phase === "soon") return null;
  const question = questionFor(month, questions);
  const marked = markFor(state.ballots, month, questions);
  if (phase === "decided") return <BallotResult month={month} result={resultFor(month, results)} lang={lang} />;
  if (phase === "counting") {
    return (
      <section data-testid="ballot-slip" aria-label={t("ballotTitle", lang)} className="flex flex-col gap-1 border-y-2 border-dashed border-ink px-3 py-3">
        <h3 className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{t("ballotTitle", lang)}</h3>
        <p className="font-news text-speech font-extrabold leading-snug">{t(questionKey(month), lang)}</p>
        <p className="text-note font-bold">{t("ballotCounting", lang)}</p>
      </section>
    );
  }
  return <OpenSlip key={month} month={month} question={question} marked={marked} signedIn={signedIn} now={now} questions={questions} lang={lang} />;
}

function OpenSlip({ month, question, marked, signedIn, now, questions, lang }) {
  const [choice, setChoice] = useState(marked);
  // The last day to vote (it closes at 00:00 UTC the day after).
  const closes = formatDate(windowOf(month).closes - 86400000, { day: "numeric", month: "long" });
  const posted = Boolean(marked) && choice === marked;
  const post = () => {
    if (!choice) return;
    updateState((current) => {
      const ballots = castVote(current.ballots, choice, Date.now(), questions);
      return ballots === current.ballots ? current : { ...current, ballots };
    });
  };
  return (
    <section data-testid="ballot-slip" aria-label={t("ballotTitle", lang)} className="flex flex-col gap-2 border-y-2 border-dashed border-ink px-3 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="whitespace-nowrap font-body text-fine font-extrabold uppercase tracking-[0.12em]">{t("ballotTitle", lang)}</h3>
        <span className="whitespace-nowrap font-body text-fine font-bold">{tf("ballotCloses", lang, { date: closes })}</span>
      </div>
      <p className="font-news text-speech font-extrabold leading-snug">{t(questionKey(month), lang)}</p>
      <div role="radiogroup" aria-label={t(questionKey(month), lang)} className="flex flex-col gap-1.5">
        {question.options.map((option) => {
          const on = choice === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChoice(option)}
              className="flex min-h-11 items-center gap-3 rounded-paper px-1 text-left font-body text-note font-extrabold"
            >
              <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center border-2 border-ink bg-paper font-display text-speech leading-none", on && "text-pop")}>
                {on ? "X" : ""}
              </span>
              {t(optionKey(month, option), lang)}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-fine font-bold">
          {posted ? tf("ballotPosted", lang, { date: closes }) : t("ballotAdvisory", lang)}
        </p>
        <button type="button" disabled={!choice || posted} onClick={post} className="btn btn-primary shrink-0">
          {t("ballotPost", lang)}
        </button>
      </div>
      {!signedIn && <p className="bg-tint-butter px-3 py-2 font-body text-fine font-extrabold">{t("ballotSignIn", lang)}</p>}
    </section>
  );
}

function BallotResult({ month, result, lang }) {
  const split = Object.values(result.split || {}).sort((a, b) => b - a);
  const words = t(optionKey(month, result.option), lang);
  return (
    <section data-testid="ballot-result" aria-label={t("ballotTitle", lang)} className="flex flex-col gap-1 border-y-2 border-ink px-3 py-3">
      <h3 className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{t("ballotTitle", lang)}</h3>
      <p className="font-news text-speech font-extrabold leading-snug">{t(questionKey(month), lang)}</p>
      <p className="text-note font-bold">{split.length >= 2 ? tf("ballotResult", lang, { option: words, split: split.join(t("ballotTo", lang)) }) : tf("ballotResultPlain", lang, { option: words })}</p>
    </section>
  );
}
