import { useMemo } from "react";
import { Lock } from "lucide-react";
import CarSwatch from "@/components/game/town/CarSwatch";
import { nextBallPrize } from "@/economy/prizes";
import { CARS, carById, carPrice, carStatus, chooseCar, firstDayOf, motorPoolStats, useChosenCar } from "@/lib/garage";
import { t, tf } from "@/lib/i18n";
import { useLostBalls } from "@/lib/lost-balls";
import { POIS_PER_PROVINCE } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { cn } from "@/lib/utils";
import { useSave } from "@/lib/player-store";
import { ministryCarKeys } from "@/lib/ministry-record";

// The motor pool, as a list: every car, which have been issued, and how far along the rest are. The same
// list is the map's garage dialog and the Garage in Puttington. `onChosen` runs after a car is picked.
export function useCurrentCar() {
  const progress = useWorldProgress();
  const lostBalls = useLostBalls();
  const chosenCar = useChosenCar();
  // Cars an optional layer's second key has issued (Ministry Permits, step 3.5), kept in the save.
  const save = useSave();
  const issuedKey = ministryCarKeys(save).join("|");
  const firstDay = firstDayOf(save);
  const stats = useMemo(() => motorPoolStats(progress, { balls: lostBalls.total, issued: issuedKey ? issuedKey.split("|") : [], firstDay }), [progress, lostBalls.total, issuedKey, firstDay]);
  const car = useMemo(() => {
    const chosen = carById(chosenCar);
    return chosen && carStatus(chosen, stats, POIS_PER_PROVINCE).unlocked ? chosen : CARS[0];
  }, [chosenCar, stats]);
  return { car, stats };
}

// Every lost ball the player has returned, golden ones counted as five: the number the Kei van is issued on, kept in
// view after it is.
// With the next lost-and-found piece still to come (src/economy/prizes.js), so the balls keep their worth after the van.
export function BallsReturned({ stats, lang, className }) {
  const n = stats?.balls || 0;
  const next = nextBallPrize(n);
  return (
    <p className={cn("text-note font-bold leading-snug text-dim", className)}>
      {tf("garageBallsReturned", lang, { n })}
      {next && <> {tf("garageBallsNext", lang, { name: next.name, n: next.balls.toLocaleString("en-US") })}</>}
    </p>
  );
}

export default function CarList({ car, stats, lang, onChosen, className }) {
  return (
    <ul className={cn("flex max-h-[52vh] flex-col gap-2 overflow-y-auto", className)}>
      {CARS.map((entry) => {
        const { unlocked, have, need } = carStatus(entry, stats, POIS_PER_PROVINCE);
        const { note } = carPrice(entry, stats, POIS_PER_PROVINCE);
        const current = entry.id === car.id;
        return (
          <li key={entry.id} data-testid={`car-${entry.id}`} className={cn("flex items-center gap-3 rounded-control px-3.5 py-3", current ? "bg-tint-mint" : "bg-white")}>
            <CarSwatch car={entry} width={56} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-display text-label font-bold leading-tight">{t(entry.name, lang)}</span>
              <span className="text-note font-bold leading-snug text-dim">{unlocked && entry.unlock ? t("carIssued", lang) : tf(note, lang, { have, need })}</span>
            </span>
            {unlocked ? (
              <button
                type="button"
                disabled={current}
                data-autofocus={current ? undefined : true}
                onClick={() => {
                  chooseCar(entry.id);
                  onChosen?.(entry);
                }}
                className={cn("btn mb-1 h-11 shrink-0 rounded-tile px-3 text-read font-bold", current ? "bg-transparent shadow-none" : "bg-gold shadow-lip-gold-sm")}
              >
                {t(current ? "worldGarageDriving" : "worldGarageDrive", lang)}
              </button>
            ) : (
              <span className="flex shrink-0 items-center gap-1 text-fine font-extrabold text-dim">
                <Lock aria-hidden="true" size={14} strokeWidth={2.6} />
                <span className="sr-only">{t("worldGarageLocked", lang)}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
