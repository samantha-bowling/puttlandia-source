import { Star } from "lucide-react";
import { formatDate, monthStart } from "@/lib/clock";
import { tf } from "@/lib/i18n";

export const ROMAN = { 1: "I", 2: "II", 3: "III" };

// A hole's stars, out of three.
export function Stars({ count, size = 11 }) {
  return (
    <span aria-hidden="true" className="flex gap-px">
      {[1, 2, 3].map((n) => (
        <Star key={n} size={size} strokeWidth={2.4} className={n <= count ? "fill-gold text-ink" : "fill-white text-[#8C88AD]"} />
      ))}
    </span>
  );
}

// The eyebrow over a green's card: "Fondant Hills · Hole 2", or its championship.
export function poiLine(poi, province, lang) {
  return poi.boss ? tf("worldBossLine", lang, { province: province.shortName }) : tf("worldHoleLine", lang, { province: province.shortName, n: poi.index + 1 });
}

// "2027-02" as "1 February" and "February 2027".
export function arrivalDay(month) {
  return formatDate(monthStart(month), { day: "numeric", month: "long" });
}
export function arrivalMonth(month) {
  return formatDate(monthStart(month), { month: "long", year: "numeric" });
}