// The plan of a scene from above, north up, as plain shape descriptions (docs/province-builder.md). PURE.
// The in-app builder draws these as SVG elements; the build-time command writes them out as an .svg file, so
// both show the same plan. Each shape is { key, type, attrs, text?, ref?, generated? }.
import { coastOutline, coastRange } from "@/game/coast";
import { SCENE } from "./scene";

const DEG = Math.PI / 180;
const pts = (list) => list.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(" ");

export function planShapes(scene, problems = [], selected = null) {
  const { max } = coastRange(scene.coast);
  const half = Math.ceil(max + 6);
  const shapes = [];
  const push = (shape) => shapes.push({ ...shape, key: shape.key || `s${shapes.length}` });
  const isSel = (list, index) => selected && selected.list === list && (selected.index ?? null) === (index ?? null) && selected.point == null;
  const ring = (sel) => (sel ? { stroke: "#1F1B4D", strokeWidth: 0.5 } : {});

  push({ type: "rect", attrs: { x: -half, y: -half, width: half * 2, height: half * 2, fill: "#4FB8D8" } });
  push({ type: "polygon", attrs: { points: pts(coastOutline(scene.coast, -4.5)), fill: "#A6EDE3" } });
  push({ type: "polygon", attrs: { points: pts(coastOutline(scene.coast)), fill: scene.layout.terrain.ground, stroke: "#FFFFFF", strokeWidth: 0.6 } });
  push({ type: "polygon", attrs: { points: pts(coastOutline(scene.coast, SCENE.fenceInset)), fill: "none", stroke: "#1F1B4D", strokeWidth: 0.25, strokeDasharray: "1 1", opacity: 0.5 } });
  scene.lagoon.forEach((l, i) => push({ type: "circle", attrs: { cx: l.x, cy: l.z, r: l.r + SCENE.shore, fill: "#D8BD7E" }, key: `wet${i}` }));
  scene.lagoon.forEach((l, i) => push({ type: "circle", ref: { list: "lagoon", index: i }, attrs: { cx: l.x, cy: l.z, r: l.r, fill: scene.layout.terrain.water, ...ring(isSel("lagoon", i)) } }));
  scene.paths.forEach((p, i) => {
    if (p.points.length < 2) return;
    push({ type: "polyline", ref: { list: "paths", index: i }, attrs: { points: p.points.map(([x, z]) => `${x},${z}`).join(" "), fill: "none", stroke: scene.layout.terrain.path, strokeWidth: p.width, strokeLinecap: "round", strokeLinejoin: "round", opacity: isSel("paths", i) ? 1 : 0.9 } });
  });
  scene.gates.forEach((g, i) => {
    push({ type: "line", attrs: { x1: g.point.x, y1: g.point.z, x2: g.spawn.x, y2: g.spawn.z, stroke: scene.layout.terrain.path, strokeWidth: 2.4 } });
    push({ type: "circle", ref: { list: "gates", index: i }, attrs: { cx: g.point.x, cy: g.point.z, r: 1.4, fill: "#FFC533", stroke: "#1F1B4D", strokeWidth: isSel("gates", i) ? 0.6 : 0.3 } });
  });
  const { landmark } = scene;
  push({ type: "circle", ref: { list: "landmark" }, attrs: { cx: landmark.x, cy: landmark.z, r: landmark.r, fill: landmark.colour, stroke: "#1F1B4D", strokeWidth: isSel("landmark") ? 0.6 : 0.3 } });
  const box = (item, list, index, dashed) => {
    push({
      type: "rect",
      ref: item.generated ? null : { list, index },
      generated: item.generated,
      attrs: { x: item.x - item.w / 2, y: item.z - item.d / 2, width: item.w, height: item.d, rx: 0.3, fill: item.wall, stroke: isSel(list, index) ? "#1F1B4D" : item.roof, strokeWidth: isSel(list, index) ? 0.6 : 0.45, strokeDasharray: dashed ? "0.8 0.5" : undefined, transform: `rotate(${item.ry} ${item.x} ${item.z})` },
    });
    const front = { x: item.x + Math.sin(item.ry * DEG) * (item.d / 2), z: item.z - Math.cos(item.ry * DEG) * (item.d / 2) };
    push({ type: "circle", attrs: { cx: front.x, cy: front.z, r: 0.45, fill: "#1F1B4D" } });
  };
  scene.buildings.forEach((b, i) => {
    box(b, "buildings", i, false);
    if (b.label) push({ type: "text", text: b.label, attrs: { x: b.x, y: b.z + 0.6, fontSize: 1.6, textAnchor: "middle", fill: "#1F1B4D", fontWeight: 700 } });
  });
  scene.homes.forEach((h, i) => box(h, "homes", i, h.generated));
  scene.dressing.forEach((d, i) =>
    push({ type: "circle", ref: d.generated ? null : { list: "dressing", index: i }, generated: d.generated, attrs: { cx: d.x, cy: d.z, r: Math.max(0.55, d.r), fill: d.colour, stroke: "#1F1B4D", strokeWidth: isSel("dressing", i) ? 0.5 : 0.15, opacity: d.generated ? 0.75 : 1 } })
  );
  if (selected?.list === "paths") {
    scene.paths[selected.index]?.points.forEach(([x, z], j) => push({ type: "circle", ref: { list: "paths", index: selected.index, point: j }, attrs: { cx: x, cy: z, r: 1, fill: "#FFFFFF", stroke: "#1F1B4D", strokeWidth: 0.35 } }));
  }
  problems.forEach((p, i) => p.at && push({ type: "circle", key: `p${i}`, attrs: { cx: p.at.x, cy: p.at.z, r: 2.2, fill: "none", stroke: p.level === "error" ? "#E11D48" : "#D99700", strokeWidth: 0.5 } }));
  return { viewBox: `${-half} ${-half} ${half * 2} ${half * 2}`, shapes };
}

const kebab = (key) => key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const escape = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// The plan as a standalone SVG file.
export function planSvg(scene, problems = []) {
  const { viewBox, shapes } = planShapes(scene, problems);
  const body = shapes
    .map(({ type, attrs, text }) => {
      const a = Object.entries(attrs)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${kebab(k)}="${escape(v)}"`)
        .join(" ");
      return text ? `<${type} ${a}>${escape(text)}</${type}>` : `<${type} ${a}/>`;
    })
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="900" height="900" font-family="sans-serif">\n  ${body}\n</svg>\n`;
}