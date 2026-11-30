import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { LETTER_KINDS } from "@/lib/save";
import { DeskSection, Marks } from "./parts";
import { RangeBar } from "./Themes";

const contextLine = ({ context, layout }) => [layout, context?.screen, context?.version !== undefined ? `v${context.version}` : null, context?.graphics, context?.browser].filter(Boolean).join(" · ");

// Letters by kind, newest first. A letter is a player's words: drawn as plain text, always. How the holes felt is in
// Holes (./HoleFeedback.jsx), beside the report. The month's bug letters go to a Builder session in the brief, from
// Players > Themes ("Copy the Builder month's brief", which took over "Copy bugs for a session").
// In the chosen range, and without the ones dealt with (fixed, noted, or in a done theme) unless "Show done" is on
// (owner, 2026-11-16). Nothing is deleted.
export default function Saying({ desk }) {
  const { said, lang } = desk;
  const marksLive = desk.data.marksLive;
  const onMark = desk.mark;
  const inRange = said.letters.filter((letter) => desk.inRange(letter.day));
  const hidden = inRange.filter(desk.letterDone).length;
  const shown = desk.showDone ? inRange : inRange.filter((letter) => !desk.letterDone(letter));
  return (
    <DeskSection id="saying" title={t("deskSaying", lang)} sub={t("deskSayingSub", lang)}>
      <div className="flex flex-col gap-4">
        <RangeBar desk={desk} hidden={hidden} doneToggle />
        <div className="flex min-w-0 flex-col gap-3">
          {shown.length === 0 && <EmptyState>{t(said.letters.length ? "deskLettersNoneHere" : "deskLettersNone", lang)}</EmptyState>}
          {LETTER_KINDS.map((kind) => {
            const letters = shown.filter((letter) => letter.kind === kind);
            if (!letters.length) return null;
            return (
              <div key={kind} className="flex flex-col gap-2">
                <h3 className="font-display text-lg font-bold">{tf("deskLettersKind", lang, { kind: t(`letterKind_${kind}`, lang), n: letters.length })}</h3>
                <ul className="flex flex-col gap-2">
                  {letters.map((letter) => (
                    <li key={letter.id} data-testid="desk-letter" className="surface flex flex-col gap-2 px-3.5 py-3">
                      <p className="selectable text-read font-bold leading-snug [overflow-wrap:anywhere]">{letter.text}</p>
                      <p className="text-xs font-bold text-dim">{[letter.day, letter.guest && t("deskLetterGuest", lang), contextLine(letter)].filter(Boolean).join(" · ")}</p>
                      <Marks current={letter.mark} disabled={!marksLive} onMark={(status) => onMark({ kind: "letter", key: letter.id, status })} lang={lang} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </DeskSection>
  );
}
