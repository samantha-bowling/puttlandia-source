// Edits to a layout, each returning a new normalised layout (docs/province-builder.md). PURE.
// A `ref` names one authored thing: { list, index } for buildings, homes, dressing, lagoon, gates and paths
// ({ list: "paths", index, point } for one point of a path), or { list: "landmark" }.
import { bearingOf } from "@/game/coast";
import { normaliseLayout } from "./format";

const round = (v) => Math.round(v * 10) / 10;
const items = (layout, list) => (list === "lagoon" ? layout.terrain.lagoon : layout[list]);
const withItems = (layout, list, next) => normaliseLayout(list === "lagoon" ? { ...layout, terrain: { ...layout.terrain, lagoon: next } } : { ...layout, [list]: next });

export function itemAt(layout, ref) {
  if (!ref) return null;
  if (ref.list === "landmark") return layout.landmark;
  return items(layout, ref.list)?.[ref.index] || null;
}

export function updateItem(layout, ref, patch) {
  if (ref.list === "landmark") return normaliseLayout({ ...layout, landmark: { ...layout.landmark, ...patch } });
  return withItems(layout, ref.list, items(layout, ref.list).map((item, i) => (i === ref.index ? { ...item, ...patch } : item)));
}

export function moveItem(layout, ref, x, z) {
  if (ref.list === "gates") return updateItem(layout, ref, { at: Math.round(bearingOf({ x, z })) });
  if (ref.list === "paths") {
    const path = layout.paths[ref.index];
    return updateItem(layout, ref, { points: path.points.map((pt, i) => (i === ref.point ? [round(x), round(z)] : pt)) });
  }
  return updateItem(layout, ref, { x: round(x), z: round(z) });
}

export function removeItem(layout, ref) {
  if (ref.list === "landmark") return layout;
  if (ref.list === "paths" && ref.point != null) {
    const path = layout.paths[ref.index];
    return updateItem(layout, { list: "paths", index: ref.index }, { points: path.points.filter((_, i) => i !== ref.point) });
  }
  return withItems(layout, ref.list, items(layout, ref.list).filter((_, i) => i !== ref.index));
}

const DEFAULTS = {
  buildings: (n) => ({ id: `building-${n}`, label: "New business", shape: "shop", ry: 180 }),
  homes: (n) => ({ id: `home-${n}` }),
  dressing: (n) => ({ id: `dressing-${n}`, kind: "lamp" }),
  lagoon: () => ({ r: 4 }),
  gates: () => ({}),
  paths: (n) => ({ id: `path-${n}`, width: 3 }),
};

// A new thing at `at` (the middle of the view, or wherever the owner asked). Returns { layout, ref }.
export function addItem(layout, list, at = { x: 0, z: 0 }) {
  const current = items(layout, list);
  const base = DEFAULTS[list](current.length + 1);
  const placed =
    list === "gates" ? { at: Math.round(bearingOf(at.x || at.z ? at : { x: 1, z: 0 })) } : list === "paths" ? { points: [[round(at.x - 6), round(at.z)], [round(at.x + 6), round(at.z)]] } : { x: round(at.x), z: round(at.z) };
  const next = withItems(layout, list, [...current, { ...base, ...placed }]);
  return { layout: next, ref: { list, index: items(next, list).length - 1 } };
}

export function addPathPoint(layout, index) {
  const path = layout.paths[index];
  const [x, z] = path.points.at(-1) || [0, 0];
  return updateItem(layout, { list: "paths", index }, { points: [...path.points, [round(x + 5), z]] });
}