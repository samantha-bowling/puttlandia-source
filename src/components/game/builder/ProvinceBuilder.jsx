import { useDeferredValue, useMemo, useState } from "react";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { moveItem } from "@/lib/province-builder/edit";
import { generateLayout } from "@/lib/province-builder/generate";
import { sceneOf } from "@/lib/province-builder/scene";
import { validateScene } from "@/lib/province-builder/validate";
import { t } from "@/lib/i18n";
import BuildTimePanel from "@/components/game/builder/BuildTimePanel";
import ChecksPanel from "@/components/game/builder/ChecksPanel";
import DraftsPanel from "@/components/game/builder/DraftsPanel";
import ExportPanel from "@/components/game/builder/ExportPanel";
import Inspector from "@/components/game/builder/Inspector";
import MiniaturePreview from "@/components/game/builder/MiniaturePreview";
import PlanCanvas from "@/components/game/builder/PlanCanvas";
import StartBar from "@/components/game/builder/StartBar";
import TerrainPanel from "@/components/game/builder/TerrainPanel";

// The Province Builder (docs/province-builder.md): one layout in state, made into its scene and checked on every
// change. Everything runs in this browser; the only thing that leaves it is a draft the owner saves.
export default function ProvinceBuilder({ lang }) {
  const [layout, setLayout] = useState(() => generateLayout("PROVINCE-1"));
  const [selected, setSelected] = useState(null);
  // The draft being edited, if the layout came from one: Save draft saves over it.
  const [draftId, setDraftId] = useState(null);
  const scene = useMemo(() => sceneOf(layout), [layout]);
  // The checks walk a grid of the ground: they follow a drag a frame behind rather than slow it down.
  const checked = useDeferredValue(scene);
  const problems = useMemo(() => validateScene(checked), [checked]);
  const errors = problems.filter((p) => p.level === "error").length;
  const start = (next, fromDraft = null) => {
    setLayout(next);
    setSelected(null);
    setDraftId(fromDraft);
  };

  return (
    <Screen className="max-w-6xl gap-4">
      <ScreenHeader title={t("builderTitle", lang)} subtitle={t("builderSub", lang)} lang={lang} backTo="/surveyor" />
      <StartBar
        key={layout.seed}
        layout={layout}
        onStart={(next) => start(next)}
        onAdd={({ layout: next, ref }) => {
          setLayout(next);
          setSelected(ref);
        }}
        lang={lang}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-4">
          <PlanCanvas scene={scene} problems={problems} selected={selected} onSelect={setSelected} onMove={(ref, x, z) => setLayout((current) => moveItem(current, ref, x, z))} lang={lang} />
          <MiniaturePreview scene={scene} lang={lang} />
        </div>
        <aside className="flex flex-col gap-4">
          {selected ? <Inspector layout={layout} selected={selected} onLayout={setLayout} onSelect={setSelected} lang={lang} /> : <TerrainPanel layout={layout} onLayout={setLayout} lang={lang} />}
          <ChecksPanel scene={checked} problems={problems} lang={lang} />
          <DraftsPanel layout={layout} errors={errors} draftId={draftId} onDraftId={setDraftId} onOpen={start} lang={lang} />
          <ExportPanel layout={layout} onImport={(next) => start(next)} lang={lang} />
          <BuildTimePanel layout={layout} lang={lang} />
        </aside>
      </div>
    </Screen>
  );
}