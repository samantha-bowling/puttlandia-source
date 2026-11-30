import { useEffect } from "react";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { soundFX } from "@/lib/sound";
import { permitOfKind } from "@/rpg/permits/dispensations";
import { PermitIcon } from "@/rpg/ui/Permits";
import { COLOR, VAR } from "@/design/tokens";

// The card's line on the result sheet (docs/design/m3a-ground.md 2.3, milestone 3 step 3.4; the canvas, DispCard): the
// slot "hole.card". A line of a real scorecard under the headline, only when a dispensation wrote on it: the card's
// strokes in a pencilled box and one small ink mark per dispensation used. Survey permits leave no mark.

const PEN = COLOR.pen;
const BROWN = "#6B4A2B";

export function HoleCard({ result, hole, lang }) {
  const waived = Array.isArray(result?.waived) ? result.waived : [];
  if (!waived.length) return null;
  const permits = waived.map((entry) => permitOfKind(entry.kind)).filter(Boolean);
  // Each permit named once in the sentence, in the order used.
  const names = [...new Set(permits)].map((id) => t(`dispWith_${id.replace(/-/g, "_")}`, lang));
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")}${t("dispCardAnd", lang)}${names[names.length - 1]}` : names[0];
  const par = result?.par ?? hole?.par;
  return (
    <div className="flex items-center gap-3 rounded-[8px] px-3.5 py-2.5" style={{ background: VAR.news, boxShadow: "inset 0 0 0 1px #D8CCAA" }} data-testid="hole-card">
      <div className="flex min-w-0 flex-1 flex-col text-left">
        <span className="font-news text-[11px] font-extrabold uppercase tracking-[0.1em]" style={{ color: BROWN }}>
          <span aria-hidden="true">{par ? tf("dispCardHead", lang, { par }) : t("dispCardHeadBare", lang)}</span>
          <span className="sr-only">{tf("dispCardLine", lang, { n: result.strokes })}</span>
        </span>
        <span className="text-note font-bold leading-snug" style={{ color: BROWN }}>
          {tf("dispCardWith", lang, { list })}
        </span>
      </div>
      <span
        className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-paper border-2 border-ink font-hand text-[34px] font-bold leading-none"
        style={{ color: PEN, background: "#FFFDF5" }}
        aria-hidden="true"
      >
        {result.strokes}
      </span>
      <span className="flex shrink-0 gap-1">
        {permits.map((id, i) => (
          <span
            key={`${id}-${i}`}
            role="img"
            aria-label={t(`permName_${id.replace(/-/g, "_")}`, lang)}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2"
            style={{ borderColor: PEN, color: PEN, transform: `rotate(${i % 2 ? 6 : -8}deg)` }}
          >
            <PermitIcon id={id} size={18} />
          </span>
        ))}
      </span>
    </div>
  );
}

// Ace on Appeal's moment (docs/design/m3a-ground.md 2.4): the slot "hole.finish", between the ball dropping and the
// sheet rising. The Appeals Desk's stamp comes down where the ace's would, round, pen-blue and about 60% of its size,
// with the stamp's thump. No letterbox, no parade, no postcard. Decoration: the sheet says "Ace on Appeal" in words.
export function HoleAppeal({ result, hole, lang }) {
  const appeal = result?.kind === "Appeal";
  useEffect(() => {
    if (!appeal) return;
    soundFX.playPaper("stamp");
    buzz(BUZZ.stamp);
  }, [appeal]);
  if (!appeal) return null;
  const par = result.par ?? hole?.par;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+6rem)] z-cover flex justify-center" data-testid="appeal-stamp">
      <div
        className="ace-stamp flex h-[124px] w-[124px] -rotate-[9deg] flex-col items-center justify-center gap-1 rounded-full border-[4px] bg-paper px-3 text-center"
        style={{ borderColor: PEN, color: PEN, boxShadow: `inset 0 0 0 4px #FFFDF5, inset 0 0 0 6px ${PEN}` }}
      >
        <span className="font-display text-name font-bold uppercase leading-none">{t("appealStampTop", lang)}</span>
        <span className="text-[8px] font-extrabold uppercase leading-tight tracking-[0.08em]">{t("appealStampDesk", lang)}</span>
        {par ? <span className="text-[10px] font-extrabold uppercase tracking-[0.12em]">{tf("appealStampPar", lang, { par })}</span> : null}
      </div>
    </div>
  );
}
