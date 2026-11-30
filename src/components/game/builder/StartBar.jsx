import { useState } from "react";
import { Dices, Eraser, Plus, Waves } from "lucide-react";
import { districtFor } from "@/game/district-layout";
import { normaliseLayout } from "@/lib/province-builder/format";
import { addItem } from "@/lib/province-builder/edit";
import { generateLayout, layoutFromDistrict } from "@/lib/province-builder/generate";
import { t } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";

const ADDABLE = ["buildings", "homes", "dressing", "lagoon", "paths", "gates"];

// Where a layout starts (a seed, the Atoll, or nothing), and the buttons that add a new piece to it.
export default function StartBar({ layout, onStart, onAdd, lang }) {
  const [seed, setSeed] = useState(layout.seed);
  const blank = () => normaliseLayout({ name: "New province", seed, gates: [{ at: 90 }], landmark: { kind: "beach-ball", x: 0, z: 0 } });
  return (
    <Panel>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-fine font-extrabold text-dim">
          {t("builderStart", lang)}
          <input value={seed} maxLength={60} onChange={(e) => setSeed(e.target.value)} placeholder={t("builderSeed", lang)} aria-label={t("builderSeed", lang)} className="field h-11 px-3 text-sm" />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => onStart(generateLayout(seed.trim() || "PROVINCE-1"))} data-testid="builder-generate" className="btn btn-ink mb-1 h-11 gap-1.5 px-3 text-read">
            <Dices aria-hidden="true" size={17} strokeWidth={2.6} />
            {t("builderGenerate", lang)}
          </button>
          <button type="button" onClick={() => onStart(layoutFromDistrict(districtFor("pink-beak-atoll"), "Pink-Beak Atoll"))} className="btn btn-secondary mb-1 h-11 gap-1.5 px-3 text-read">
            <Waves aria-hidden="true" size={17} strokeWidth={2.6} />
            {t("builderFromAtoll", lang)}
          </button>
          <button type="button" onClick={() => onStart(blank())} className="btn btn-secondary mb-1 h-11 gap-1.5 px-3 text-read">
            <Eraser aria-hidden="true" size={17} strokeWidth={2.6} />
            {t("builderBlank", lang)}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-lip pt-3">
        <span className="eyebrow mr-1">{t("builderAdd", lang)}</span>
        {ADDABLE.map((list) => (
          <button key={list} type="button" onClick={() => onAdd(addItem(layout, list, { x: 0, z: 14 }))} className="btn h-11 gap-1 rounded-full bg-tint-sand px-3.5 text-note font-semibold">
            <Plus aria-hidden="true" size={15} strokeWidth={2.8} />
            {t(`builderList_${list}`, lang)}
          </button>
        ))}
      </div>
    </Panel>
  );
}