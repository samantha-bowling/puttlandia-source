import { DeskScreen, useWideScreen } from "@/design/desk";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { LEGAL_CONTACT, LEGAL_UPDATED } from "@/lib/legal";
import { t, tf } from "@/lib/i18n";

// One page of small print (src/lib/legal.js): plain, readable, nothing to press but the way back and the email.
// On a computer (C17, the owner, 2026-11-16): the sections listed on the left, each a jump to its place, with the date
// and the address under them; the text on the right at a reading width.
export default function LegalPage({ page, lang }) {
  const wide = useWideScreen();
  const idOf = (i) => `legal-${i + 1}`;
  const sections = page.sections.map(([heading, ...paragraphs], i) => (
    <section key={heading} id={idOf(i)} className="flex scroll-mt-8 flex-col gap-1.5">
      <h2 className="font-display text-name font-bold leading-tight">{heading}</h2>
      {paragraphs.map((text) => (
        <p key={text.slice(0, 40)} className="text-read font-bold leading-relaxed text-dim">
          {text}
        </p>
      ))}
    </section>
  ));
  const questions = (
    <p className="text-read font-bold">
      {t("legalQuestions", lang)}{" "}
      <a href={`mailto:${LEGAL_CONTACT}`} className="inline-flex min-h-11 items-center break-all font-extrabold text-ink underline">
        {LEGAL_CONTACT}
      </a>
    </p>
  );
  const updated = <p className="text-note font-bold text-dim">{tf("legalUpdated", lang, { date: LEGAL_UPDATED })}</p>;

  if (wide) {
    return (
      <DeskScreen width={1040}>
        <ScreenHeader title={page.title} lang={lang} />
        <div className="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-14">
          <nav aria-label={page.title} className="sticky top-8 flex flex-col gap-4">
            <ol className="flex flex-col">
              {page.sections.map(([heading], i) => (
                <li key={heading}>
                  <a href={`#${idOf(i)}`} className="flex min-h-11 items-center rounded-tile px-3 text-base font-extrabold text-dim hover:bg-white hover:text-ink">
                    {heading}
                  </a>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-1 border-t border-ink/15 px-3 pt-4">
              {updated}
              {questions}
            </div>
          </nav>
          <article className="flex max-w-[640px] flex-col gap-6 pb-6">
            <p className="text-speech font-bold">{page.lead}</p>
            {sections}
          </article>
        </div>
      </DeskScreen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={page.title} lang={lang} />
      <article className="flex flex-col gap-5 pb-6">
        <p className="text-speech font-bold">{page.lead}</p>
        {sections}
        {questions}
        {updated}
      </article>
    </Screen>
  );
}
