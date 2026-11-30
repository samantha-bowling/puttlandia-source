import { useGazetteNotices } from "@/lib/gazette-notices";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Crest } from "@/components/game/post/paper";
import { SectionHead } from "./paper";

// The Gazette's notices (src/lib/gazette-notices.js): what an optional layer offers for the player's own copy, placed
// and styled by the paper, under "In Brief". Never the lead story: a short column after the Town Pages, on today's edition. Draws
// nothing when nothing is offered, which is always so with the layer off.
export default function Notices({ day, lang }) {
  const { line, ballot, circular } = useGazetteNotices(day);
  if (!line && !ballot && !circular) return null;
  return (
    <>
      {circular && <Circular notice={circular} />}
      {(line || ballot) && <Brief line={line} ballot={ballot} lang={lang} />}
    </>
  );
}

// A Court Circular (milestone 4): an appointment, printed in a ruled box under the crest, above In Brief.
function Circular({ notice }) {
  return (
    <section data-testid="gazette-circular" data-notice={notice.id} aria-label={notice.head} className="flex flex-col gap-2 border-2 border-ink bg-letter/60 px-3.5 pb-3.5 pt-3">
      <SectionHead>{notice.head}</SectionHead>
      <span className="self-center">
        <Crest />
      </span>
      {notice.office && <p className="text-center font-news text-fine font-extrabold uppercase tracking-[0.12em] text-dim">{notice.office}</p>}
      <p className="text-balance text-center font-news text-speech font-medium leading-snug">{notice.text}</p>
      {notice.aside && <p className="text-balance text-center font-news text-note italic leading-snug">{notice.aside}</p>}
    </section>
  );
}

function Brief({ line, ballot, lang }) {
  return (
    <section data-testid="gazette-notices" className="flex flex-col gap-2">
      <SectionHead>{t("gazetteNotices", lang)}</SectionHead>
      {line && (
        <p data-notice={line.id} className="font-news text-speech italic leading-snug">
          {line.text}
        </p>
      )}
      {ballot && <Ballot ballot={ballot} />}
    </section>
  );
}

// A ballot as the paper prints it: the question, a box to tick for each option, and the note under it.
function Ballot({ ballot }) {
  return (
    <fieldset data-notice={ballot.id} className="flex flex-col gap-1.5 border border-dashed border-ink p-3">
      <legend className="px-1 font-news text-name font-extrabold leading-tight">{ballot.question}</legend>
      {ballot.options.map((option) => {
        const chosen = ballot.chosen === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={chosen}
            onClick={() => ballot.onChoose(option.id)}
            className={cn("flex min-h-11 items-center gap-2.5 text-left font-news text-speech font-semibold", chosen && "font-extrabold")}
          >
            <span aria-hidden="true" className={cn("flex h-5 w-5 flex-none items-center justify-center border-2 border-ink", chosen && "bg-ink text-gold")}>
              {chosen ? "X" : ""}
            </span>
            {option.text}
          </button>
        );
      })}
      {ballot.note && <p className="font-news text-note italic">{ballot.note}</p>}
    </fieldset>
  );
}
