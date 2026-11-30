import { Link } from "@tanstack/react-router";
import CarSwatch from "@/components/game/town/CarSwatch";
import LiveCar from "@/components/game/town/LiveCar";
import { dayKey } from "@/lib/clock";
import { decalById, paintById, trimById } from "@/lib/cosmetics";
import { finishedCar, garageFinishOpen, garagePartsOpen } from "@/lib/garage";
import { t } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { Business } from "./parts";
import { useWideScreen } from "@/design/desk";

// The Garage in town, on the Pro Shop's pattern: the car the player drives, the way in to the Garage itself
// (src/routes/garage.jsx: the motor pool and, from stage 2, the paint counter), and on to the map.
export default function Garage({ open, onClose, car, lang }) {
  const { profile } = usePuttlandiaSession();
  const paint = garageFinishOpen(dayKey(), car) ? paintById(profile.equipped_car_paint) : null;
  const wide = useWideScreen();
  // On a computer the car itself, the real model turning on its stand with its whole Finish on, as in the Garage
  // (src/routes/garage.jsx). A phone keeps the flat swatch in the card.
  const parts = garagePartsOpen(dayKey());
  const object = wide ? (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex w-[380px] flex-col items-center pb-1">
        <span aria-hidden="true" className="absolute bottom-0 h-12 w-[380px] rounded-[50%] bg-gold shadow-lip-gold" />
        <LiveCar car={finishedCar(car, { paint, decal: parts ? decalById(profile.equipped_car_decal) : null, trim: parts ? trimById(profile.equipped_car_trim) : null })} width={360} height={210} className="relative" />
      </div>
      <span className="mt-2 rounded-full bg-turf-dark px-3.5 py-1 text-note font-extrabold text-white">{t("garageDriving", lang)}</span>
      <span className="font-display text-page font-bold text-white">{t(car.name, lang)}</span>
    </div>
  ) : null;
  return (
    <Business id="garage" open={open} onClose={onClose} lang={lang} compact object={object}>
      {!wide && (
        <div className="surface flex items-center gap-3 px-4 py-3">
          <CarSwatch car={car} color={paint?.color} width={56} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("garageDriving", lang)}</span>
            <span className="text-read font-extrabold">{t(car.name, lang)}</span>
          </span>
        </div>
      )}
      <Link to="/garage" data-autofocus className="btn btn-primary">
        {t("townGarageIn", lang)}
      </Link>
      <Link to="/world" className="btn btn-secondary mb-1.5">
        {t("townToMap", lang)}
      </Link>
    </Business>
  );
}
