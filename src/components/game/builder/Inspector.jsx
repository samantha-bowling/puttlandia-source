import { Plus, Trash2, X } from "lucide-react";
import { DRESSING_CHOICES, LANDMARK_KINDS, SHAPES } from "@/lib/province-builder/format";
import { addPathPoint, itemAt, removeItem, updateItem } from "@/lib/province-builder/edit";
import { t, tf } from "@/lib/i18n";
import { ColourField, NumberField, Panel, SelectField, TextField, ToggleField } from "@/components/game/builder/parts";

const place = [["x", "builderX"], ["z", "builderZ"]];
const box = [["ry", "builderRy", 15], ["w", "builderW"], ["d", "builderD"], ["h", "builderH"]];
// What each kind of piece can be changed in: numbers, then colours, then choices.
const FIELDS = {
  buildings: { text: [["label", "builderLabel"]], select: [["shape", "builderShape", SHAPES, "builderShape_"]], numbers: [...place, ...box], colours: [["wall", "builderWall"], ["roof", "builderRoof"]] },
  homes: { numbers: [...place, ...box], colours: [["wall", "builderWall"], ["roof", "builderRoof"]] },
  dressing: { select: [["kind", "builderKind", DRESSING_CHOICES, "builderKind_"]], numbers: [...place, ["ry", "builderRy", 15]], colours: [["colour", "builderColour"]] },
  lagoon: { numbers: [...place, ["r", "builderR"]] },
  gates: { numbers: [["at", "builderAt", 5]] },
  paths: { numbers: [["width", "builderWidth"]] },
  landmark: { select: [["kind", "builderKind", LANDMARK_KINDS, "builderKind_"]], numbers: [...place, ["size", "builderSize", 0.1]], colours: [["colour", "builderColour"]], toggle: [["floats", "builderFloats"]] },
};

// The selected piece's fields.
export default function Inspector({ layout, selected, onLayout, onSelect, lang }) {
  const item = itemAt(layout, selected);
  if (!item) return null;
  const spec = FIELDS[selected.list];
  const set = (key) => (value) => onLayout(updateItem(layout, selected.list === "paths" ? { list: "paths", index: selected.index } : selected, { [key]: value }));
  const title = selected.list === "landmark" ? t("builderList_landmark", lang) : `${t(`builderList_${selected.list}`, lang)} ${item.id ? `· ${item.id}` : selected.index + 1}`;
  return (
    <Panel
      title={title}
      action={
        <button type="button" onClick={() => onSelect(null)} aria-label={t("builderDone", lang)} className="btn btn-icon h-11 w-10">
          <X aria-hidden="true" size={18} strokeWidth={2.8} />
        </button>
      }
    >
      {(spec.text || []).map(([key, label]) => <TextField key={key} label={t(label, lang)} value={item[key]} onChange={set(key)} />)}
      {(spec.select || []).map(([key, label, options, prefix]) => (
        <SelectField key={key} label={t(label, lang)} value={item[key]} options={options.map((value) => ({ value, label: t(`${prefix}${value}`, lang) }))} onChange={set(key)} />
      ))}
      <div className="grid grid-cols-2 gap-2">
        {spec.numbers.map(([key, label, step]) => <NumberField key={key} label={t(label, lang)} value={item[key]} step={step} onChange={set(key)} />)}
        {(spec.colours || []).map(([key, label]) => <ColourField key={key} label={t(label, lang)} value={item[key]} onChange={set(key)} />)}
      </div>
      {(spec.toggle || []).map(([key, label]) => <ToggleField key={key} label={t(label, lang)} checked={item[key]} onChange={set(key)} />)}
      {selected.list === "paths" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-note font-bold text-dim">{tf("builderPoints", lang, { n: item.points.length })}</span>
          <button type="button" onClick={() => onLayout(addPathPoint(layout, selected.index))} className="btn h-11 gap-1 rounded-full bg-tint-sand px-3.5 text-note font-semibold">
            <Plus aria-hidden="true" size={15} strokeWidth={2.8} />
            {t("builderAddPoint", lang)}
          </button>
          {selected.point != null && (
            <button type="button" onClick={() => (onLayout(removeItem(layout, selected)), onSelect({ list: "paths", index: selected.index }))} className="btn h-11 rounded-full bg-tint-blush px-3.5 text-note font-semibold">
              {t("builderRemovePoint", lang)}
            </button>
          )}
        </div>
      )}
      {selected.list !== "landmark" && (
        <button type="button" onClick={() => (onLayout(removeItem(layout, { list: selected.list, index: selected.index })), onSelect(null))} className="btn btn-quiet h-11 gap-1.5 self-start text-pop-deep">
          <Trash2 aria-hidden="true" size={17} strokeWidth={2.6} />
          {t("builderRemove", lang)}
        </button>
      )}
    </Panel>
  );
}