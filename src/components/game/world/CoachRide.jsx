import { CarFront } from "lucide-react";
import { t, tf } from "@/lib/i18n";

// The delegation's coach carrying the car to `place`, over the whole map while it goes.
export default function CoachRide({ place, lang }) {
  return (
    <div role="status" data-testid="coach-ride" className="absolute inset-0 z-scrim flex flex-col items-center justify-center gap-3 bg-ink/70 px-6 text-center text-paper">
      <CarFront aria-hidden="true" size={44} strokeWidth={2.2} className="animate-pop-in text-gold" />
      <p className="text-fine font-extrabold uppercase tracking-[0.1em] text-gold">{t("coachEyebrow", lang)}</p>
      <p className="max-w-xs font-display text-head font-bold leading-tight">{tf("coachCarrying", lang, { place })}</p>
    </div>
  );
}
