import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const FINISH_LABEL = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };
const FINISH_ORDER = ["silver", "gold", "holo"];
const FINISH_SWATCH = {
  silver: "linear-gradient(135deg, #F4F4F6, #B9BBC6 55%, #EDEDF2)",
  gold: "linear-gradient(135deg, #FFE38A, #FFC533 50%, #D99700)",
  holo: "linear-gradient(135deg, #9DE7F5, #C9A7FF 35%, #FFB3D9 65%, #FFE38A)",
};

// The championship's three finishes, the ones won lit, and the next one to chase.
export default function BossFinishes({ poi, par, lang }) {
  const won = poi.finish ? FINISH_ORDER.indexOf(poi.finish) : -1;
  const strokesFor = [par, par - 1, par - 2];
  const names = ["worldFinishPar", "worldFinishBirdie", "worldFinishEagle"];
  const next = won < FINISH_ORDER.length - 1 ? won + 1 : null;
  return (
    <div className="flex flex-col gap-2">
      <ul className="grid grid-cols-3 gap-2.5">
        {FINISH_ORDER.map((finish, i) => (
          <li key={finish} className={cn("flex flex-col items-center gap-1 rounded-control px-1.5 py-2.5 short:py-1.5", i <= won ? "bg-tint-mint" : "bg-white")}>
            <span aria-hidden="true" className="h-4 w-8 rounded-full border-2 border-ink" style={{ background: FINISH_SWATCH[finish], opacity: i <= won ? 1 : 0.55 }} />
            <span className="whitespace-nowrap text-note font-extrabold">{t(FINISH_LABEL[finish], lang)}</span>
            <span className="whitespace-nowrap text-fine font-bold text-dim">{t(names[i], lang)}</span>
          </li>
        ))}
      </ul>
      <p className="text-center text-note font-bold text-dim">
        {next === null ? tf("worldBossWon", lang, { strokes: poi.best }) : tf("worldBossChase", lang, { finish: t(FINISH_LABEL[FINISH_ORDER[next]], lang), strokes: strokesFor[next] })}
      </p>
    </div>
  );
}
