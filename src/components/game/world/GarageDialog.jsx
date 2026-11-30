import CarList, { BallsReturned } from "@/components/game/CarList";
import { TOWN_PLACES } from "@/components/game/town-places";
import { Modal } from "@/components/game/ui";
import { t } from "@/lib/i18n";

// The garage on the map: Puttington's Garage, headed the same, choosing a car closes it.
export default function GarageDialog({ open, onOpenChange, car, stats, lang }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      icon={TOWN_PLACES.garage.icon}
      tint={TOWN_PLACES.garage.tint}
      eyebrow={t(TOWN_PLACES.garage.purpose, lang)}
      title={t("worldGarage", lang)}
      subtitle={t("worldGarageSub", lang)}
      compact
    >
      <CarList car={car} stats={stats} lang={lang} onChosen={() => onOpenChange(false)} className="max-h-[46vh]" />
      <BallsReturned stats={stats} lang={lang} className="px-1" />
      <button type="button" onClick={() => onOpenChange(false)} className="btn btn-quiet">
        {t("close", lang)}
      </button>
    </Modal>
  );
}
