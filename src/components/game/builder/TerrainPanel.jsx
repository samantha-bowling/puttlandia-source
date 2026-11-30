import { Plus, X } from "lucide-react";
import { normaliseLayout } from "@/lib/province-builder/format";
import { t } from "@/lib/i18n";
import { ColourField, NumberField, Panel, TextField } from "@/components/game/builder/parts";

// With nothing selected: the province's name, its coast and colours, and how much variety is generated.
export default function TerrainPanel({ layout, onLayout, lang }) {
  const { terrain, generate } = layout;
  const patch = (next) => onLayout(normaliseLayout({ ...layout, ...next }));
  const setTerrain = (next) => patch({ terrain: { ...terrain, ...next } });
  const setCoast = (next) => setTerrain({ coast: { ...terrain.coast, ...next } });
  const setBump = (i, key) => (value) => setCoast({ bumps: terrain.coast.bumps.map((b, j) => (j === i ? { ...b, [key]: value } : b)) });
  return (
    <>
      <Panel title={t("builderProvince", lang)}>
        <div className="grid grid-cols-2 gap-2">
          <TextField label={t("builderName", lang)} value={layout.name} onChange={(name) => patch({ name })} />
          <TextField label={t("builderId", lang)} value={layout.id} onChange={(id) => patch({ id: id.toLowerCase() })} />
        </div>
      </Panel>
      <Panel title={t("builderTerrain", lang)}>
        <NumberField label={t("builderRadius", lang)} value={terrain.coast.radius} step={1} onChange={(radius) => setCoast({ radius })} />
        <div className="grid grid-cols-3 gap-2">
          <ColourField label={t("builderGround", lang)} value={terrain.ground} onChange={(ground) => setTerrain({ ground })} />
          <ColourField label={t("builderPathColour", lang)} value={terrain.path} onChange={(path) => setTerrain({ path })} />
          <ColourField label={t("builderWaterColour", lang)} value={terrain.water} onChange={(water) => setTerrain({ water })} />
        </div>
        <p className="eyebrow pt-1">{t("builderBumps", lang)}</p>
        {terrain.coast.bumps.map((bump, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <NumberField label={t("builderBumpAt", lang)} value={bump.at} step={5} onChange={setBump(i, "at")} />
            <NumberField label={t("builderBumpAmp", lang)} value={bump.amp} onChange={setBump(i, "amp")} />
            <NumberField label={t("builderBumpWidth", lang)} value={bump.width} step={5} onChange={setBump(i, "width")} />
            <button type="button" aria-label={t("builderRemove", lang)} onClick={() => setCoast({ bumps: terrain.coast.bumps.filter((_, j) => j !== i) })} className="btn btn-icon mb-0.5 h-11 w-10">
              <X aria-hidden="true" size={16} strokeWidth={2.8} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setCoast({ bumps: [...terrain.coast.bumps, { at: 0, amp: 3, width: 40 }] })} className="btn h-11 gap-1 self-start rounded-full bg-tint-sand px-3.5 text-note font-semibold">
          <Plus aria-hidden="true" size={15} strokeWidth={2.8} />
          {t("builderAddBump", lang)}
        </button>
      </Panel>
      <Panel title={t("builderGenerated", lang)} subtitle={t("builderGeneratedSub", lang)}>
        <TextField label={t("builderGenSeed", lang)} value={generate.seed} maxLength={60} onChange={(seed) => patch({ generate: { ...generate, seed } })} />
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={t("builderGenHomes", lang)} value={generate.homes} step={1} onChange={(homes) => patch({ generate: { ...generate, homes } })} />
          <NumberField label={t("builderGenDressing", lang)} value={generate.dressing} step={1} onChange={(dressing) => patch({ generate: { ...generate, dressing } })} />
        </div>
      </Panel>
    </>
  );
}