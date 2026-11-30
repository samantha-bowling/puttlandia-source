import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { DeskSection, Marks, Pill } from "./parts";
import { BookStanding } from "./ThisMonth";

// How the holes felt, beside the report: each layout players answered about, and any letter written about that hole.
// The letter itself stays in Players with the rest of the post; here it is shown on its hole, so a tuning session has
// both. A letter is a player's words: drawn as plain text, always.
export function HoleFeedback({ said, marksLive, onMark, lang }) {
  const letters = said.letters.filter((letter) => letter.kind === "hole" && letter.layout);
  return (
    <DeskSection id="hole-feedback" title={t("deskHoleFeedback", lang)} sub={t("deskHoleFeedbackSub", lang)}>
      {said.holes.length === 0 && <EmptyState>{t("deskHoleFeedbackNone", lang)}</EmptyState>}
      <ul className="grid gap-2 lg:grid-cols-2">
        {said.holes.map((row) => {
          const about = letters.filter((letter) => letter.layout === row.layout);
          return (
            <li key={row.layout} data-testid="desk-hole-felt" className="surface flex flex-col gap-2 px-3.5 py-3">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-read font-extrabold">{row.layout}</span>
                {row.fresh && <Pill tint="bg-tint-butter">{t("deskNew", lang)}</Pill>}
              </span>
              <span className="text-note font-bold text-dim">{tf("deskHoleAnswers", lang, { easy: row.tooEasy, right: row.aboutRight, hard: row.tooHard, yes: row.replayYes, no: row.replayNo })}</span>
              {about.map((letter) => (
                <p key={letter.id} className="selectable rounded-control bg-tint-sand px-3 py-2 text-note font-bold leading-snug [overflow-wrap:anywhere]">
                  {letter.text}
                </p>
              ))}
              <Marks current={row.mark} disabled={!marksLive} onMark={(status) => onMark({ kind: "hole", key: row.layout, status, data: { answers: row.answers } })} lang={lang} />
            </li>
          );
        })}
      </ul>
    </DeskSection>
  );
}

// How far ahead the daily and weekly holes are made, and what to do when it runs low.
export function HoleBook({ month, lang }) {
  return (
    <DeskSection id="hole-book" title={t("deskTabBook", lang)} sub={t("deskHoleBookSub", lang)}>
      <BookStanding month={month} lang={lang} />
    </DeskSection>
  );
}
