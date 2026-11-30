import { Landmark } from "lucide-react";
import { Modal } from "@/components/game/ui";
import { CloseButton, SceneCounter } from "@/components/game/town/parts";
import { DeskPanel, useWideScreen } from "@/design/desk";
import { IconTile } from "@/design/primitives";
import { t } from "@/lib/i18n";
import { Slot, useSlot } from "@/lib/slots";
import { useBorderView } from "@/lib/border-view";
import { arrivalMonth } from "./parts";

const SCENE_SLOT = "business.scene.world.legation";
const ICON = Landmark;
const TINT = "bg-tint-lilac";

// The Legation at the Border Crossing: the provinces visiting now, and those on their way (`delegations`).
// An optional layer may play a scene at the gatehouse (slot "business.scene.world.legation", the same pattern as a
// business's): while it does, the scene is the visit's whole business, then Close, as at Puttington's businesses
// (mobile review close-out, step 3, 2026-11-20). On a phone a dialog, its heading one line while a scene plays; on a
// computer a desk panel, the gatehouse's tile beside it, or while a scene plays the speaker's photograph (SceneCounter).
export default function Legation({ open, onOpenChange, delegations, lang }) {
  const scene = useSlot(SCENE_SLOT).length > 0;
  const wide = useWideScreen();
  const close = () => onOpenChange(false);
  const title = t("legationTitle", lang);
  const eyebrow = t("legationEyebrow", lang);
  if (scene && wide) {
    return (
      <SceneCounter
        open={open}
        onClose={close}
        sceneSlot={SCENE_SLOT}
        slotProps={{ building: "legation", district: "world" }}
        icon={ICON}
        tint={TINT}
        title={title}
        purpose={eyebrow}
        testid="legation"
        lang={lang}
      />
    );
  }
  if (wide) {
    return (
      <DeskPanel
        open={open}
        onClose={close}
        title={title}
        lang={lang}
        testid="legation"
        left={<IconTile icon={ICON} iconSize={72} size={16} tint={TINT} className="h-48 w-48 rounded-sheet" />}
        panel={
          <>
            <div className="flex min-h-12 items-center gap-3.5 pr-14">
              <IconTile icon={ICON} iconSize={24} size={12} tint={TINT} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="eyebrow">{eyebrow}</p>
                <h2 className="m-0 font-display text-title font-bold leading-[1.1]">{title}</h2>
              </div>
            </div>
            <p className="text-read font-bold leading-snug">{t("legationSub", lang)}</p>
            <LegationBody delegations={delegations} lang={lang} />
          </>
        }
      />
    );
  }
  return (
    // The phone's heading is as it always was (golf sees it, layer or not); the gatehouse's tile shows on the strip only.
    <Modal open={open} onOpenChange={onOpenChange} icon={scene ? ICON : undefined} tint={TINT} title={title} subtitle={t("legationSub", lang)} compact header={scene ? "strip" : "full"}>
      {scene ? <Slot name={SCENE_SLOT} building="legation" district="world" onClose={close} lang={lang} /> : <LegationBody delegations={delegations} lang={lang} />}
      <CloseButton onClick={close} lang={lang} />
    </Modal>
  );
}

// Who is here and who is next, the layer's delegates, and the spare bicycle by the gatehouse.
function LegationBody({ delegations, lang }) {
  const { spare } = useBorderView();
  return (
    <>
      {/* The founding provinces' delegates, for a player in the Ministry layer (slot "world.legation"). */}
      <Slot name="world.legation" lang={lang} />
      <ul className="flex flex-col gap-2">
        {delegations.length === 0 && <li className="rounded-control bg-tint-sand px-3.5 py-3 text-sm font-bold text-dim">{t("legationNone", lang)}</li>}
        {delegations.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-2.5 rounded-control bg-white px-3.5 py-3 shadow-lip">
            <span className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-display text-label font-bold">{entry.name}</span>
              <span className="shrink-0 text-xs font-extrabold text-dim">{entry.visiting ? t("legationHereNow", lang) : arrivalMonth(entry.month)}</span>
            </span>
            {/* The province's delegate, for a player in the Ministry layer (slot "world.legation.row", given the province). */}
            <Slot name="world.legation.row" province={entry.province} lang={lang} />
          </li>
        ))}
      </ul>
      {/* The spare bicycle by the gatehouse, and its sign (everyone's; a player's own view may move it away). */}
      {spare && (
        <p data-testid="legation-spare" className="m-0 rounded-control bg-tint-sand px-3.5 py-3 text-sm font-bold leading-snug">
          {t("legationSpare", lang)} <span className="font-hand text-name font-bold text-pen">{t("legationSpareSign", lang)}</span>
        </p>
      )}
    </>
  );
}
