import { strokesText, t, tf } from "@/lib/i18n";
import { SECTION_NAME, pieceName } from "@/components/game/play/sections";
import { cn } from "@/lib/utils";

const SECTION_TIP = { moat: "tipMoat", mill: "tipMill", guard: "tipGuard" };

// Over par on a championship: never a failure. How close silver was, which section cost the most and how to
// play it, the best so far, and Try again.
export default function BossRetry({ result, hole, lang }) {
  const { best, sections } = result.world.boss;
  const over = result.strokes - result.par;
  // A shaped championship's legs are named by their pieces; the straight lane's are the Moat, Mill and Guard.
  const legs = hole?.pads?.length ? hole.sections || [] : null;
  const keys = legs ? legs.map((section, i) => section.key || String(i)) : ["moat", "mill", "guard"];
  const counts = (sections || []).slice(0, keys.length);
  while (counts.length < keys.length) counts.push(0);
  const worst = counts.some((n) => n > 0) ? counts.indexOf(Math.max(...counts)) : -1;
  const nameOf = (i) => (legs ? t(pieceName(hole, legs[i]), lang) : t(SECTION_NAME[keys[i]], lang));
  const tipKey = (i) => {
    if (!legs) return SECTION_TIP[keys[i]];
    const piece = pieceName(hole, legs[i]);
    const tip = `tip${piece.slice("piece".length)}`;
    return t(tip, lang) !== tip ? tip : null;
  };
  return (
    <div data-testid="boss-retry" className="flex flex-col gap-2.5 rounded-key bg-tint-butter px-4 py-4">
      <div className="flex flex-col gap-0.5 text-center">
        <p className="font-display text-name font-bold leading-tight">
          {t(over <= 1 ? "retryTitleClose" : over === 2 ? "retryTitleNear" : "retryTitleFar", lang)}
        </p>
        <p className="text-note font-bold text-dim">{tf("retrySub", lang, { strokes: result.strokes, par: result.par, n: strokesText(over, lang) })}</p>
      </div>
      {counts.length >= 2 && sections && (
        <ul className={cn("grid gap-2", counts.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
          {keys.map((key, i) => (
            <li key={key} className={cn("flex flex-col items-center gap-0.5 rounded-control px-1 py-2", i === worst ? "bg-tint-blush" : "bg-white")}>
              <span className="font-display text-head font-bold leading-none">{counts[i]}</span>
              <span className="text-center text-fine font-extrabold leading-tight">{nameOf(i)}</span>
            </li>
          ))}
        </ul>
      )}
      {worst >= 0 && (
        <p className="text-center text-note font-bold">
          {tipKey(worst)
            ? tf("retryCost", lang, { section: nameOf(worst), n: counts[worst], tip: t(tipKey(worst), lang) })
            : tf("retryCostPlain", lang, { section: nameOf(worst), n: counts[worst] })}
        </p>
      )}
      <p className="text-center text-note font-extrabold text-dim">
        {tf("retryBest", lang, { best })} · {tf("retryTargets", lang, { silver: result.par, gold: result.par - 1 })}
      </p>
    </div>
  );
}
