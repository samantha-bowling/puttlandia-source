import { DeskScreen, useWideScreen } from "@/design/desk";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { CREDITS } from "@/lib/handbook";
import { t, tf } from "@/lib/i18n";

// The credits (src/lib/handbook.js): who made Puttlandia and with what. Doubles as the record of where the game's
// assets come from and under which licence (planning doc handbook). Outside pages open in a new tab.
// On a computer (C17, the owner, 2026-11-16): the people up top, each on a card, and the tools in centred rows.
export default function Credits({ lang }) {
  const wide = useWideScreen();
  const nameOf = (row) => (row.nameKey ? t(row.nameKey, lang) : row.name);
  const value = (row) => {
    const name = nameOf(row);
    return row.href ? (
      <a href={row.href} target="_blank" rel="noopener noreferrer" aria-label={tf("crOpensNew", lang, { name })} className="inline-flex min-h-11 items-center font-display text-name font-bold text-ink underline underline-offset-4">
        {name}
      </a>
    ) : (
      name
    );
  };
  const footer = (
    <>
      <p className="text-note font-bold text-dim">{t("crCopyright", lang)}</p>
      <p className="font-news text-speech italic text-dim">{t("crThanks", lang)}</p>
    </>
  );

  if (wide) {
    const people = CREDITS.filter((row) => row.href);
    const tools = CREDITS.filter((row) => !row.href);
    return (
      <DeskScreen width={960}>
        <ScreenHeader title={t("crTitle", lang)} backTo="/handbook" lang={lang} />
        <article className="flex flex-col items-center gap-8 pb-6 text-center">
          <p className="font-display text-title font-bold leading-tight">{t("crGame", lang)}</p>
          <dl className="flex w-full flex-wrap justify-center gap-5">
            {people.map((row) => (
              <div key={row.role} className="surface flex w-[310px] flex-col items-center gap-1 px-5 py-5">
                <dt className="eyebrow">{t(row.role, lang)}</dt>
                <dd className="text-speech font-bold leading-snug">{value(row)}</dd>
              </div>
            ))}
          </dl>
          <dl className="flex w-full max-w-[680px] flex-wrap justify-center gap-x-8 gap-y-7">
            {tools.map((row) => (
              <div key={row.role} className="flex w-[200px] flex-col gap-1">
                <dt className="eyebrow">{t(row.role, lang)}</dt>
                <dd className="text-speech font-bold leading-snug">{value(row)}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2 border-t border-ink/15 pt-6">{footer}</div>
        </article>
      </DeskScreen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t("crTitle", lang)} backTo="/handbook" lang={lang} />
      <article className="flex flex-col gap-5 pb-6 text-center">
        <p className="font-display text-title font-bold leading-tight">{t("crGame", lang)}</p>
        <dl className="flex flex-col gap-4">
          {CREDITS.map((row) => (
            <div key={row.role} className="flex flex-col gap-0.5">
              <dt className="eyebrow">{t(row.role, lang)}</dt>
              <dd className="text-speech font-bold leading-snug">{value(row)}</dd>
            </div>
          ))}
        </dl>
        {footer}
      </article>
    </Screen>
  );
}
