import { Link } from "@tanstack/react-router";
import { t, tf } from "@/lib/i18n";
import { Business, Standing } from "./parts";
import { useWideScreen } from "@/design/desk";

// The Workshop: the holes the player has built (`mine`) and those sent to them (`sent`).
export default function Workshop({ open, onClose, mine, sent, lang }) {
  const wide = useWideScreen();
  const standing = (
    <Standing
      title={mine === 0 ? t("townWorkshopMineNone", lang) : mine === 1 ? t("townWorkshopMineOne", lang) : tf("townWorkshopMine", lang, { n: mine })}
      line={sent === 0 ? t("townWorkshopSentNone", lang) : sent === 1 ? t("townWorkshopSentOne", lang) : tf("townWorkshopSent", lang, { n: sent })}
    />
  );
  return (
    <Business id="workshop" open={open} onClose={onClose} lang={lang} object={wide ? <Blueprint standing={standing} /> : null}>
      {!wide && standing}
      <Link to="/builder" data-autofocus className="btn btn-primary mb-1.5">
        {t("townWorkshopGo", lang)}
      </Link>
      <Link to="/community" className="btn btn-secondary mb-1">
        {t("townWorkshopBrowse", lang)}
      </Link>
    </Business>
  );
}

// The Workshop's own thing on a computer: a hole on blueprint paper, and where the player stands under it.
function Blueprint({ standing }) {
  return (
    <div className="flex w-[480px] max-w-full flex-col gap-4">
      <BlueprintArt className="w-full rounded-card shadow-sheet" />
      {standing}
    </div>
  );
}

// A hole drawn on blueprint paper: the Workshop's own picture, also on the empty shelf of citizen-built holes.
export function BlueprintArt({ className }) {
  return (
  <svg viewBox="0 0 220 140" aria-hidden="true" className={className}>
    <rect width="220" height="140" rx="10" fill="#2A5D9F" />
    <g stroke="#9CC3F0" strokeWidth="0.6" opacity="0.6">
      {Array.from({ length: 10 }, (_, i) => (
        <path key={`x${i}`} d={`M${20 + i * 20} 0v140`} />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <path key={`y${i}`} d={`M0 ${20 + i * 20}h220`} />
      ))}
    </g>
    <path d="M40 100h60v-50h80" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="40" cy="100" r="7" fill="#FFFFFF" />
    <circle cx="180" cy="50" r="8" fill="none" stroke="#FFFFFF" strokeWidth="3" />
  </svg>
  );
}
