import { Modal } from "@/components/game/ui";
import { CloseButton, SceneCounter } from "@/components/game/town/parts";
import { districtPlace } from "@/components/game/district-places";
import ProvinceCounter from "@/components/game/district/ProvinceCounter";
import { businessWords, counterOf } from "@/lib/district-touches";
import { t } from "@/lib/i18n";
import { Slot, useSlot } from "@/lib/slots";
import { useWideScreen } from "@/design/desk";

// A district business, met the way Puttington's are: its icon on its tint, where it is, its name and a line in
// the province's voice, then Close. The province's counter (src/lib/district-touches.js `counterOf`) is the province's
// own business: its board, its holes and the way to them (ProvinceCounter). An optional layer may play a scene here
// (slot "business.scene.<district id>.<building id>"); while it does, the scene is the visit's business.
// `province`: the world's entry for this province (worldState), for the counter's scorecard. `chalk`: the board's line.
export default function DistrictBusiness({ district, buildingId, placeName, onClose, province = null, chalk = null, lang }) {
  const building = district.buildings.find((entry) => entry.id === buildingId);
  const place = districtPlace(district, buildingId);
  const words = businessWords(district.id, building);
  const sceneSlot = `business.scene.${district.id}.${buildingId}`;
  const scene = useSlot(sceneSlot).length > 0;
  const wide = useWideScreen();
  if (!scene && words && building.id === counterOf(district)) {
    return <ProvinceCounter open onClose={onClose} province={province} placeName={placeName} place={place} words={words} chalk={chalk} lang={lang} />;
  }
  // While a scene plays it is the visit's business, as at a Puttington business: on a computer a desk panel with the
  // speaker's photograph (SceneCounter); on a phone this dialog, its heading one line.
  if (scene && wide && words) {
    return (
      <SceneCounter
        open
        onClose={onClose}
        sceneSlot={sceneSlot}
        slotProps={{ building: building.id, district: district.id }}
        icon={place?.icon}
        tint={place?.tint}
        title={t(words.label, lang)}
        purpose={placeName}
        testid={`district-business-${building.id}`}
        lang={lang}
      />
    );
  }
  return (
    <Modal
      open={Boolean(words)}
      onOpenChange={(open) => !open && onClose()}
      icon={place?.icon}
      tint={place?.tint}
      eyebrow={placeName}
      title={words ? t(words.label, lang) : ""}
      subtitle={words ? t(words.sub, lang) : ""}
      header={scene ? "strip" : "full"}
    >
      {scene && <Slot name={sceneSlot} building={building.id} district={district.id} onClose={onClose} lang={lang} />}
      <CloseButton onClick={onClose} lang={lang} />
    </Modal>
  );
}
