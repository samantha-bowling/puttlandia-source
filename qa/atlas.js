// Draws holes from above, as an SVG sheet, so a person can look over many generated holes at once.
// This is a checking tool, not part of the game: the game itself is only ever drawn by the 3D engine.
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { obstacleRadius } from "@/game/physics";

const SCALE = 14; // pixels per course unit
const LETTER = { windmill: "W", gnome: "G", flamingo: "F", boost: "B", molasses: "M", bumper: "S", ramp: "R" };
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function holeSvg(hole, caption = []) {
  const W = hole.width * SCALE;
  const L = hole.length * SCALE;
  const px = (x) => (x + hole.width / 2) * SCALE;
  const pz = (z) => (z + hole.length / 2) * SCALE;
  const theme = hole.theme || {};
  const wall = theme.wallColor || "#f43f5e";
  const parts = [];
  const turf = theme.turfColor || "#10b981";
  if (hole.pads?.length) {
    // A shaped hole: the province's ground, then each pad drawn a little larger in the wall colour so only the
    // outer sides show as rails, then the turf. Slopes are hatched; raised pads carry their height.
    parts.push(`<defs><pattern id="slope" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${turf}"/><rect width="4" height="8" fill="#ffffff" opacity="0.28"/></pattern></defs>`);
    parts.push(`<rect x="-5" y="-5" width="${W + 10}" height="${L + 10}" rx="8" fill="#e9d49a"/>`);
    if (hole.setPiece) {
      const sp = hole.setPiece;
      parts.push(`<rect x="${px(sp.x - sp.w / 2) + 6}" y="${pz(sp.z - sp.d / 2) + 6}" width="${sp.w * SCALE - 12}" height="${sp.d * SCALE - 12}" rx="8" fill="#fff8e7" opacity="0.6" stroke="#1f1b4d" stroke-width="1.5" stroke-dasharray="5 4"/>`);
      parts.push(`<text x="${px(sp.x)}" y="${pz(sp.z) + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#1f1b4d" font-family="sans-serif">set piece</text>`);
    }
    for (const pad of hole.pads) parts.push(`<rect x="${px(pad.x - pad.w / 2) - 4}" y="${pz(pad.z - pad.d / 2) - 4}" width="${pad.w * SCALE + 8}" height="${pad.d * SCALE + 8}" rx="3" fill="${wall}"/>`);
    for (const pad of hole.pads) parts.push(`<rect x="${px(pad.x - pad.w / 2)}" y="${pz(pad.z - pad.d / 2)}" width="${pad.w * SCALE}" height="${pad.d * SCALE}" fill="${pad.tilt ? "url(#slope)" : turf}"/>`);
    for (const pad of hole.pads) {
      const label = pad.slope ? "climb" : pad.tilt ? "sidehill" : pad.y ? `+${pad.y.toFixed(2)} m` : "";
      if (label) parts.push(`<text x="${px(pad.x - pad.w / 2) + 4}" y="${pz(pad.z - pad.d / 2) + 12}" font-size="9.5" font-weight="700" fill="#1f1b4d" font-family="sans-serif">${label}</text>`);
    }
  } else {
    parts.push(`<rect x="-5" y="-5" width="${W + 10}" height="${L + 10}" rx="8" fill="${wall}"/>`);
    parts.push(`<rect x="0" y="0" width="${W}" height="${L}" rx="3" fill="${turf}"/>`);
  }
  // Mechanisms on the ground first (surfaces, belts, gusts), so walls and obstacles draw over them.
  const MECH = { surface: "#c4a484", conveyor: "#94a3b8", current: "#7dd3fc", wind: "#e0f2fe" };
  const label = (x, z, text) => `<text x="${px(x)}" y="${pz(z) + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1f1b4d" font-family="sans-serif">${esc(text)}</text>`;
  const arrow = (x, z, vx, vz, color) => {
    const len = Math.sqrt(vx * vx + vz * vz) || 1;
    const ux = vx / len;
    const uz = vz / len;
    const x1 = px(x) - ux * 14;
    const z1 = pz(z) - uz * 14;
    const x2 = px(x) + ux * 14;
    const z2 = pz(z) + uz * 14;
    return `<line x1="${x1}" y1="${z1}" x2="${x2}" y2="${z2}" stroke="${color}" stroke-width="3" marker-end="url(#arrowhead)"/>`;
  };
  if ((hole.mechanisms || []).length) parts.push(`<defs><marker id="arrowhead" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#1f1b4d"/></marker></defs>`);
  for (const m of hole.mechanisms || []) {
    if (m.w !== undefined) {
      const slick = m.kind === "surface" && m.friction > 0.979;
      const fill = m.kind === "surface" ? (slick ? "#e0f7ff" : m.grain ? "#e7dcc4" : "#8b6b4a") : MECH[m.kind] || "#cbd5e1";
      parts.push(`<rect x="${px(m.x - m.w / 2)}" y="${pz(m.z - m.d / 2)}" width="${m.w * SCALE}" height="${m.d * SCALE}" rx="4" fill="${fill}" opacity="0.8" stroke="#1f1b4d" stroke-width="1.2" stroke-dasharray="${m.kind === "wind" ? "4 3" : "none"}"/>`);
      if (m.drift) parts.push(arrow(m.x, m.z, m.drift.x, m.drift.z, "#1f1b4d"));
      if (m.kind === "current" && m.drift) parts.push(arrow(m.x, m.z, -m.drift.x, -m.drift.z, "#1f1b4d"));
      parts.push(label(m.x, m.z + m.d / 2 - 0.5, m.kind === "surface" ? (slick ? "slick" : m.grain ? "raked" : "sticky") : m.kind === "wind" ? `gust ${m.share < 1 ? "on a beat" : ""}` : m.kind));
    }
  }
  for (const p of hole.water || []) parts.push(`<rect x="${px(p.x - p.w / 2)}" y="${pz(p.z - p.d / 2)}" width="${p.w * SCALE}" height="${p.d * SCALE}" rx="6" fill="#38bdf8" opacity="${p.timed ? 0.5 : 1}" stroke="#fff7e6" stroke-width="2" stroke-dasharray="${p.timed ? "5 4" : "none"}"/>${p.timed ? label(p.x, p.z, "tide") : ""}`);
  for (const b of hole.blocks || []) parts.push(`<rect x="${px(b.x - b.w / 2)}" y="${pz(b.z - b.d / 2)}" width="${b.w * SCALE}" height="${b.d * SCALE}" fill="${wall}"/><rect x="${px(b.x - b.w / 2) + 4}" y="${pz(b.z - b.d / 2) + 4}" width="${b.w * SCALE - 8}" height="${b.d * SCALE - 8}" fill="#14532d" opacity="0.75"/>`);
  // Walls: a timed one dashed (a phantom wall), a soft one marshmallow white, a springy one taffy pink.
  for (const w of hole.walls || []) {
    const colour = w.k !== undefined ? (w.k < 0.85 ? "#fdf6ec" : "#f472b6") : wall;
    parts.push(`<line x1="${px(w.x1)}" y1="${pz(w.z1)}" x2="${px(w.x2)}" y2="${pz(w.z2)}" stroke="${colour}" stroke-width="${(w.t || 0.45) * SCALE}" stroke-linecap="round" opacity="${w.timed ? 0.55 : 1}" stroke-dasharray="${w.timed ? "6 5" : "none"}"/>`);
  }
  // Mechanisms that move or pull: a geyser's spout and throw, a magnet's reach, a rover's track, a spinner's sweep.
  for (const m of hole.mechanisms || []) {
    if (m.kind === "launcher") {
      const air = m.air || 40;
      parts.push(`<line x1="${px(m.x)}" y1="${pz(m.z)}" x2="${px(m.x + m.throw.x * air)}" y2="${pz(m.z + m.throw.z * air)}" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="3 4"/>`);
      parts.push(`<circle cx="${px(m.x)}" cy="${pz(m.z)}" r="${m.r * SCALE}" fill="#fffbeb" stroke="#1f1b4d" stroke-width="2"/>${label(m.x, m.z, "geyser")}`);
    } else if (m.kind === "attractor") {
      parts.push(`<circle cx="${px(m.x)}" cy="${pz(m.z)}" r="${m.reach * SCALE}" fill="none" stroke="#a855f7" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${px(m.x)}" cy="${pz(m.z)}" r="${0.4 * SCALE}" fill="#a855f7"/>${label(m.x, m.z + 0.9, "magnet")}`);
    } else if (m.kind === "rover") {
      const d = m.path.map((p, i) => `${i ? "L" : "M"}${px(p.x)},${pz(p.z)}`).join(" ");
      parts.push(`<path d="${d}" fill="none" stroke="#a16207" stroke-width="2.5" stroke-dasharray="5 4"/><circle cx="${px(m.path[0].x)}" cy="${pz(m.path[0].z)}" r="${m.radius * SCALE}" fill="#ca8a04" stroke="#1f1b4d" stroke-width="1.5"/>${label(m.path[0].x, m.path[0].z + 1, "tumbleweed")}`);
    } else if (m.kind === "pendulum") {
      // Version 4: the bob's swing across the gate.
      const reach = m.length * 0.64 + m.half;
      const [dx, dz] = m.axis === "z" ? [0, reach] : [reach, 0];
      parts.push(`<line x1="${px(m.x - dx)}" y1="${pz(m.z - dz)}" x2="${px(m.x + dx)}" y2="${pz(m.z + dz)}" stroke="#e1af0f" stroke-width="${0.5 * SCALE}" stroke-linecap="round" opacity="0.55"/>${label(m.x, m.z - 0.7, "pendulum")}`);
    } else if (m.kind === "turntable") {
      parts.push(`<circle cx="${px(m.x)}" cy="${pz(m.z)}" r="${m.r * SCALE}" fill="#fde2e2" opacity="0.85" stroke="#b63735" stroke-width="2"/>${label(m.x, m.z, m.dir === -1 ? "turntable (anticlockwise)" : "turntable (clockwise)")}`);
    } else if (m.kind === "spinner") {
      parts.push(`<circle cx="${px(m.x)}" cy="${pz(m.z)}" r="${m.arm * SCALE}" fill="#fde68a" opacity="0.45" stroke="#1f1b4d" stroke-width="1.5" stroke-dasharray="4 4"/>`);
      const tail = m.arms === 2 ? m.x - m.arm : m.x;
      parts.push(`<line x1="${px(tail)}" y1="${pz(m.z)}" x2="${px(m.x + m.arm)}" y2="${pz(m.z)}" stroke="#1f1b4d" stroke-width="${(m.t || 0.3) * SCALE}" stroke-linecap="round"/>${label(m.x, m.z + 0.8, m.arms === 2 ? "cog" : "maypole")}`);
    }
  }
  for (const obs of hole.obstacles || []) {
    const entry = OBSTACLE_CATALOG.find((o) => o.id === obs.type) || {};
    const r = obstacleRadius(obs.type) * SCALE;
    const zone = ["boost", "molasses", "ramp"].includes(obs.type);
    if (obs.type === "bumper") {
      const reach = (obs.travel === undefined ? 1.35 : obs.travel) * SCALE;
      const [dx, dz] = obs.axis === "z" ? [0, reach] : [reach, 0];
      parts.push(`<line x1="${px(obs.x) - dx}" y1="${pz(obs.z) - dz}" x2="${px(obs.x) + dx}" y2="${pz(obs.z) + dz}" stroke="#1f1b4d" stroke-width="2" stroke-dasharray="3 3"/>`);
    }
    if (obs.type === "windmill") {
      // The tunnel's line.
      const [dx, dz] = obs.axis === "x" ? [r + 6, 0] : [0, r + 6];
      parts.push(`<line x1="${px(obs.x) - dx}" y1="${pz(obs.z) - dz}" x2="${px(obs.x) + dx}" y2="${pz(obs.z) + dz}" stroke="#fff" stroke-width="3"/>`);
    }
    parts.push(`<circle cx="${px(obs.x)}" cy="${pz(obs.z)}" r="${r}" fill="${entry.color || "#888"}" ${zone ? 'opacity="0.7"' : 'stroke="#1f1b4d" stroke-width="1.5"'}/>`);
    parts.push(`<text x="${px(obs.x)}" y="${pz(obs.z) + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="sans-serif">${LETTER[obs.type] || "?"}</text>`);
  }
  for (const pipe of hole.pipes || []) {
    parts.push(`<line x1="${px(pipe.in.x)}" y1="${pz(pipe.in.z)}" x2="${px(pipe.out.x)}" y2="${pz(pipe.out.z)}" stroke="#f0527a" stroke-width="2.5" stroke-dasharray="6 5"/>`);
    for (const end of [pipe.in, pipe.out]) parts.push(`<circle cx="${px(end.x)}" cy="${pz(end.z)}" r="${0.45 * SCALE}" fill="#1f1b4d" stroke="#f0527a" stroke-width="3"/>`);
  }
  // Version 4's heroes, named where they stand.
  const HERO_LABEL = { drawbridge: "CASTLE", frog: "FROG", tunnels: "TUNNELS", pendulum: "", loop: "LOOP", turntable: "" };
  for (const h of hole.hazards || []) {
    const text = HERO_LABEL[h.kind];
    if (text) parts.push(`<rect x="${px(h.x) - 30}" y="${pz(h.z) - 9}" width="60" height="18" rx="9" fill="#ffc533" stroke="#d99700" stroke-width="2"/><text x="${px(h.x)}" y="${pz(h.z) + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1f1b4d" font-family="sans-serif">${text}</text>`);
  }
  // Section numbers, on each section's first pad.
  (hole.sections || []).forEach((section, i) => {
    const pad = hole.pads?.find((p) => p.id === section.pads[0]);
    if (!pad) return;
    const x = px(pad.x + pad.w / 2) - 12;
    const y = pz(pad.z - pad.d / 2) + 12;
    parts.push(`<circle cx="${x}" cy="${y}" r="9" fill="#1f1b4d"/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="10" font-weight="800" fill="#fff8e7" font-family="sans-serif">${section.role === "detour" ? "d" : i + 1}</text>`);
  });
  parts.push(`<circle cx="${px(hole.cup.x)}" cy="${pz(hole.cup.z)}" r="${0.58 * SCALE}" fill="#0f172a" stroke="#facc15" stroke-width="2.5"/>`);
  parts.push(`<circle cx="${px(hole.tee.x)}" cy="${pz(hole.tee.z)}" r="${0.3 * SCALE}" fill="#fff" stroke="#1f1b4d" stroke-width="2"/>`);
  const lines = caption.map((line, i) => `<text x="${W / 2}" y="${L + 24 + i * 15}" text-anchor="middle" font-size="${i ? 11 : 12.5}" font-weight="${i ? 500 : 700}" fill="#1f1b4d" font-family="sans-serif">${esc(line)}</text>`);
  return { width: W + 10, height: L + 10 + 20 + caption.length * 15, body: `<g transform="translate(5,5)">${parts.join("")}${lines.join("")}</g>` };
}

const LEGEND = [
  ["windmill", "W windmill"],
  ["gnome", "G gnome"],
  ["flamingo", "F flamingo"],
  ["bumper", "S sliding bumper"],
  ["boost", "B boost pad"],
  ["molasses", "M molasses"],
  ["ramp", "R ramp"],
];

export function atlasSvg(cards, columns = 6, heading = "") {
  const cellW = Math.max(190, ...cards.map((c) => c.width)) + 26;
  const cellH = Math.max(...cards.map((c) => c.height)) + 22;
  const rows = Math.ceil(cards.length / columns);
  const top = heading ? 74 : 0;
  const width = columns * cellW + 20;
  let head = "";
  if (heading) {
    const keys = LEGEND.map(([type, label], i) => {
      const colour = (OBSTACLE_CATALOG.find((o) => o.id === type) || {}).color || "#888";
      return `<g transform="translate(${24 + i * 150},50)"><circle r="8" fill="${colour}"/><text x="14" y="4" font-size="13" fill="#1f1b4d" font-family="sans-serif">${label}</text></g>`;
    }).join("");
    const extra = `<g transform="translate(${24 + LEGEND.length * 150},50)"><rect x="-8" y="-8" width="16" height="16" rx="3" fill="#38bdf8"/><text x="14" y="4" font-size="13" fill="#1f1b4d" font-family="sans-serif">pond</text><rect x="72" y="-8" width="16" height="16" fill="#14532d"/><text x="94" y="4" font-size="13" fill="#1f1b4d" font-family="sans-serif">planter</text><circle cx="170" r="6" fill="#fff" stroke="#1f1b4d" stroke-width="2"/><text x="182" y="4" font-size="13" fill="#1f1b4d" font-family="sans-serif">tee</text><circle cx="226" r="8" fill="#0f172a" stroke="#facc15" stroke-width="2.5"/><text x="240" y="4" font-size="13" fill="#1f1b4d" font-family="sans-serif">cup</text></g>`;
    head = `<text x="24" y="28" font-size="19" font-weight="700" fill="#1f1b4d" font-family="sans-serif">${esc(heading)}</text>${keys}${extra}`;
  }
  const body = cards.map((card, i) => `<g transform="translate(${(i % columns) * cellW + (cellW - card.width) / 2 + 10},${top + Math.floor(i / columns) * cellH + 14})">${card.body}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${top + rows * cellH + 20}"><rect width="100%" height="100%" fill="#fff8e7"/>${head}${body}</svg>`;
}
