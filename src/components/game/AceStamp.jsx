import { t, tf } from "@/lib/i18n";

// The Ministry of Luck's ACE stamp, thumped onto the screen at the end of a hole-in-one parade
// (src/lib/ace.js). Decoration: the result sheet says the same thing in words, so screen readers skip it.
const TICKS = [-150, -30, 150, 30];

// The small one sits on the result sheet, over "Hole in one", once the sheet has risen over the big one.
export function AceSeal({ lang, className = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-[56px] w-[56px] shrink-0 -rotate-[11deg] items-center justify-center rounded-full border-[4px] border-pop bg-paper font-display text-name font-bold text-pop shadow-[inset_0_0_0_3px_rgb(var(--pl-paper)),inset_0_0_0_5px_theme(colors.pop.DEFAULT)] ${className}`}
    >
      {t("aceStampWord", lang)}
    </span>
  );
}

// `champion`: a championship won, with its finish: the Ministry of Sport's CHAMPION stamp instead.
export default function AceStamp({ par, lang, champion = null }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+4.5rem)] z-cover flex justify-center">
      <div className="relative">
        {TICKS.map((angle) => (
          <span
            key={angle}
            className="ace-stamp-tick absolute left-1/2 top-1/2 h-[6px] w-6 origin-left rounded-full bg-gold"
            style={{ "--angle": `${angle}deg`, marginLeft: `${Math.cos((angle * Math.PI) / 180) * 120}px`, marginTop: `${Math.sin((angle * Math.PI) / 180) * 120}px` }}
          />
        ))}
        <div className="ace-stamp flex h-[200px] w-[200px] flex-col items-center justify-center rounded-full border-[6px] border-pop bg-paper text-pop shadow-[inset_0_0_0_6px_rgb(var(--pl-paper)),inset_0_0_0_9px_theme(colors.pop.DEFAULT)] roomy:h-[220px] roomy:w-[220px]">
          <span className="text-fine font-extrabold uppercase tracking-[0.12em]">{t(champion ? "championStampMinistry" : "aceStampMinistry", lang)}</span>
          {champion ? (
            <span className="font-display text-title font-bold leading-none roomy:text-page">{t("championStampWord", lang)}</span>
          ) : (
            <span className="font-display text-[76px] font-bold leading-none roomy:text-[84px]">{t("aceStampWord", lang)}</span>
          )}
          <span className="text-fine font-extrabold uppercase tracking-[0.12em]">
            {champion ? tf("championStampFinish", lang, { finish: t(`worldFinish${champion === "holo" ? "Holo" : champion === "gold" ? "Gold" : "Silver"}`, lang) }) : tf("aceStampPar", lang, { par })}
          </span>
        </div>
      </div>
    </div>
  );
}
