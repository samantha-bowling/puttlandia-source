import { Footprints } from "lucide-react";
import { NOTICES, PAGE } from "@/chronicle/words";
import { noticeParts } from "@/chronicle/pages";
import { SectionHead } from "@/components/game/gazette/paper";
import { t } from "@/lib/i18n";

// The Gazette's Town Pages: the weather, who arrived and who left, what the town has been up to, the notices and,
// rarely, an obituary, set as a newspaper (docs/paper-look.md). The Ministry's voice (src/chronicle/words.js), in
// English whichever language is chosen: Puttlandian Decree leaves the Gazette's own voice alone.
// `edition` is one day's pages (src/chronicle/pages.js), so the same edition reads the same for everyone; the Gazette
// holds which edition is open and draws the masthead. `onFind(key)` walks to a newcomer out in town. `ballFound`: the
// player has found today's golden ball, so this copy's lost notice reads as found (only ever passed for today's edition).
const FOUND_PARTS = noticeParts(NOTICES.ballFound);
export default function TownPages({ edition, onFind, ballFound = false }) {
  let first = true;
  // The first story of the day opens with a drop cap.
  const cap = () => {
    if (!first) return "";
    first = false;
    return "drop-cap";
  };
  return (
    <>
      {edition.weather && (
        <section className="flex items-stretch gap-3 border-[1.5px] border-ink px-3 py-2.5">
          <div className="flex shrink-0 flex-col justify-center gap-0.5 border-r border-ink pr-3">
            <h3 className="font-body text-fine font-extrabold uppercase tracking-[0.08em]">{PAGE.weather}</h3>
            <p className="font-news text-key font-extrabold leading-none">{edition.weather.forecast}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-news text-read leading-snug">{edition.weather.observed}</p>
            <p className="text-note font-bold text-dim">{edition.weather.tomorrow}</p>
            {edition.weather.twist && <p className="text-note font-extrabold">{t(`gazetteTwist_${edition.weather.twist}`)}</p>}
          </div>
        </section>
      )}
      {edition.weather?.story && (
        <section className="flex flex-col gap-1.5">
          <SectionHead>{PAGE.weatherStory}</SectionHead>
          <p className="font-news text-name font-extrabold leading-tight">{edition.weather.story.headline}</p>
          <p className="font-news text-speech font-medium leading-snug">{edition.weather.story.text}</p>
        </section>
      )}

      {edition.quiet && <p className="font-news text-speech italic leading-snug">{PAGE.quiet}</p>}

      {edition.sections.map((section) => (
        <section key={section.id} className="flex flex-col gap-2.5">
          {section.id === "notices" ? (
            <>
              <SectionHead>{section.title}</SectionHead>
              <div className="flex flex-col gap-1.5 border border-ink px-2.5 py-2 outline outline-1 outline-offset-2 outline-ink">
                {section.items.map((item) => (
                  <p key={`${item.kind}:${item.id}`} className="font-news text-read leading-snug">
                    <Parts parts={ballFound && item.kind === "lostBall" ? FOUND_PARTS : item.parts} />
                  </p>
                ))}
              </div>
            </>
          ) : section.id === "memoriam" ? (
            section.items.map((item) => (
              <div key={item.id} className="flex flex-col items-center gap-1.5 border-y-[3px] border-double border-ink px-2 py-3 text-center">
                <h3 className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{section.title}</h3>
                <Sprig />
                <p className="font-news text-name font-extrabold">{item.heading}</p>
                <p className="font-news text-speech font-medium italic leading-snug">{item.text}</p>
              </div>
            ))
          ) : (
            <>
              <SectionHead>{section.title}</SectionHead>
              {section.items.map((item) =>
                item.newcomer ? (
                  <div key={`${item.kind}:${item.id}`} className="flex flex-col items-start gap-1.5">
                    <span className="bg-tint-blush px-2.5 py-0.5 text-fine font-extrabold uppercase tracking-[0.08em]">{PAGE.newcomer}</span>
                    <p className="font-news text-name font-extrabold leading-tight">{item.name}</p>
                    <p className={`font-news text-speech font-medium leading-snug ${cap()}`}>{item.text}</p>
                    {item.find && (
                      <button type="button" className="mt-0.5 flex min-h-11 items-center gap-2 rounded-full bg-tint-sky px-4 font-body text-read font-extrabold" onClick={() => onFind?.(item.find.key)}>
                        <Footprints aria-hidden="true" size={18} strokeWidth={2.4} />
                        {item.find.label}
                      </button>
                    )}
                  </div>
                ) : (
                  <p key={`${item.kind}:${item.id}`} className={`font-news text-speech font-medium leading-snug ${cap()}`}>
                    <Parts parts={item.parts} />
                  </p>
                )
              )}
            </>
          )}
        </section>
      ))}
    </>
  );
}

function Parts({ parts }) {
  return parts.map((part, j) => (part.bold ? <strong key={j} className="font-extrabold">{part.text}</strong> : <span key={j}>{part.text}</span>));
}

// A small sprig over an obituary: quiet, not a cross or anything from a faith.
function Sprig() {
  return (
    <svg aria-hidden="true" width="34" height="22" viewBox="0 0 34 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-turf-dark">
      <path d="M3 18 C 12 16, 22 12, 31 4" />
      <path d="M10 15.5 C 9 11, 11 8, 14 7 C 14 11, 12 14, 10 15.5" />
      <path d="M17 13 C 17 9, 20 6, 23 6 C 22 10, 20 12, 17 13" />
      <path d="M24 9 C 25 6, 28 4, 31 4" />
    </svg>
  );
}