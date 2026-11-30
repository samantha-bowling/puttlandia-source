import { Stamp } from "@/components/game/ui";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { t, tf } from "@/lib/i18n";
import { Check } from "lucide-react";
import { BOOK, BookletPage, PageHead } from "./Booklet";

// The stamps page: each stamp the player has, inked at its own angle; the rest as dashed rings with what they ask.
// Tapping one opens it (`onOpen`). Under them, the provinces walked (`walked`, provincesWalked; null until read on the
// device): every province the player can walk, ticked once walked (docs/district-touches.md, item 8).
export default function Stamps({ earned, onOpen, walked = null, fold = null, lang }) {
  return (
    <BookletPage fold={fold} n={fold ? 3 : null}>
      <PageHead title={t("stampsTitle", lang)} count={tf("stampsCount", lang, { n: earned.size, total: ACHIEVEMENT_RULES.length })} />
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
        {ACHIEVEMENT_RULES.map((rule, i) => {
          const has = earned.has(rule.id);
          return (
            <li key={rule.id} className={i % 2 ? "translate-y-3" : undefined}>
              <button type="button" onClick={() => onOpen(rule)} className="flex w-full flex-col items-center gap-1.5 rounded-control py-1">
                <span className={has ? "mix-blend-multiply" : "opacity-70"}>
                  <Stamp icon={rule.icon} color={rule.stampColor} earned={has} index={i} size={has ? 76 : 64} />
                </span>
                <span className="text-center text-fine font-extrabold leading-tight" style={has ? undefined : { color: BOOK.slate }}>
                  {has ? rule.title : rule.lockedHint}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {walked && walked.total > 0 && <ProvincesWalked walked={walked} lang={lang} />}
    </BookletPage>
  );
}

// Every province the player can walk, ticked once they have walked it. The list is the world's on the day, so it grows
// as provinces arrive (src/lib/provinces-walked.js).
function ProvincesWalked({ walked, lang }) {
  return (
    <section data-testid="provinces-walked" className="mt-6 flex flex-col gap-3 border-t pt-4" style={{ borderColor: BOOK.rule }}>
      <PageHead title={t("walkedTitle", lang)} count={tf("walkedCount", lang, { n: walked.walked, total: walked.total })} />
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5 lg:grid-cols-3">
        {walked.list.map((row) => (
          <li key={row.id} className="flex min-w-0 items-center gap-2 text-note font-extrabold leading-tight" style={row.walked ? undefined : { color: BOOK.slate }}>
            {row.walked ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-turf">
                <Check aria-hidden="true" size={13} strokeWidth={3.6} className="text-white" />
              </span>
            ) : (
              <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-dash" />
            )}
            <span className="min-w-0">{row.name}</span>
            <span className="sr-only">{row.walked ? t("walkedYes", lang) : t("walkedNo", lang)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
