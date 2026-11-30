import { Crown } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { COLOR, VAR } from "@/design/tokens";
import { BOSS_STARS } from "@/lib/world";

// The championship's summons: the 18th star in a province, sealed with its pennant.
export default function Summons({ summons, province, lang }) {
  return (
    <div data-testid="summons" className="flex flex-col items-center gap-1.5 rounded-key bg-ink px-4 py-4 text-center text-paper">
      <span
        aria-hidden="true"
        className="flex h-11 w-14 items-center justify-center"
        style={{
          background: VAR.ink,
          border: `3px solid ${COLOR.gold}`,
          boxSizing: "border-box",
          borderRadius: "6px 6px 0 0",
          clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)",
        }}
      >
        <Crown size={20} strokeWidth={2.6} color={COLOR.gold} style={{ marginTop: -6 }} />
      </span>
      <p className="text-fine font-extrabold uppercase tracking-[0.1em] text-gold">{tf("summonsEyebrow", lang, { province, n: BOSS_STARS })}</p>
      <p className="font-display text-head font-bold leading-tight">{tf("summonsTitle", lang, { name: summons.name })}</p>
      <p className="text-note font-bold opacity-80">{t("summonsSub", lang)}</p>
    </div>
  );
}
