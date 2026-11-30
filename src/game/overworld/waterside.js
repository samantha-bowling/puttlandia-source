// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// At the nation's waters' stops (src/lib/waters.js, the stops the ground works out): what a layer stands there with
// `setPlaced` (the fishing board, the tackle box, the rod, the float, a fish held up, and the citizen sat on the
// jetty's end or a bridge's parapet), drawn with the walkable scenes' own placing routine (src/game/placed-scene.js)
// at the map's scale. An entry's `spot` is a stop's id; `params.at: "cast"` puts it where the line goes in (the
// float), `at: "foot"` at the stop's foot (its board), `at: "stand"` stood on the deck and `hands: true` in the hands
// of someone stood there, anything else on the bank beside where the citizen sits (`nudge` a step along, odd nudges
// the other side). A `figure` ({ id, params, act: "Sitting" }) is a person, posed.
//
// Along a river (Ministry Permits' Volume Two: the course on the Duckway): `params.at: "river"` with `spot` the water's
// id (not a stop) stands a thing `params.s` metres along its line from the start (a negative `s` from its end), on the
// bank (`side` 1 or -1, `bank` metres out from the water's edge at life size) or, with `water: true`, on the water
// (`across`, 0 the middle to 1 the edge); `face` turns it from facing downstream; `spanAcross` fits it bank to bank.
//
// The canal locks where a canal meets a river (src/lib/waters.js LOCK_MODEL) stand here too, for everyone, ahead of
// whatever a layer sets.
import { BEACH_THINGS, BRIDGE_MODEL, ROAD_HALF_WIDTH, WATER, bridgeScale, inSummer } from "../overworld-ground";
import { createFigures } from "../figures";
import { createModelFitter } from "../fit-model";
import { createPlacedScene } from "../placed-scene";
import { handsPoint } from "../town/spots";
import { PLAQUE_HEIGHT, PROP_SCALE, S } from "./constants";
import { LOCK_MODEL } from "../../lib/waters";
import { roomForLocks } from "./lock-room";

export function createWaterside({ THREE, scene, standard, mesh, disposeTree, palette, reducedMotion, isDisposed, ground, boatSpot = () => null, treeAt = () => false, treesChanged = () => 0 }) {
  const kit = { standard, mesh, disposeTree };
  const tickers = [];
  const fitModel = createModelFitter(THREE, tickers);
  const { makeFigure } = createFigures({ THREE, kit, palette: { ink: palette.ink || "#1F1B4D", cream: palette.cream || "#FFF8E7" }, reducedMotion, fitModel, emit: () => {}, isDisposed, clips: ["Sitting"] });

  // (`boat`: the boat at anchor, where the citizen fishes from it, as a stop of its own: src/game/overworld.js.)
  const stopOf = (id) => (id === "boat" ? boatSpot() : (ground().waters?.stops || []).find((stop) => stop.id === id) || null);
  // A point along a river's line, `s` metres from its start (negative: from its end), with the way it runs there and
  // its width there (`w`, a share of the river's half width).
  function riverPoint(entry) {
    const shape = (ground().waters?.shapes || []).find((w) => w.id === entry.spot && w.kind === "river");
    const points = shape?.points;
    if (!points || points.length < 2) return null;
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    const want = Number(entry.params?.s) || 0;
    const s = Math.max(0, Math.min(total, want < 0 ? total + want : want));
    let walked = 0;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1];
      const q = points[i];
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      if (walked + len >= s || i === points.length - 1) {
        const t = len ? Math.max(0, Math.min(1, (s - walked) / len)) : 0;
        const w = (p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t;
        return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, ux: len ? (q.x - p.x) / len : 1, uz: len ? (q.z - p.z) / len : 0, half: (shape.half || 3.5 * S) * w };
      }
      walked += len;
    }
    return null;
  }
  // Where the bank begins on one side: the drawn water runs out past the river line's half, down its banks and into
  // its lagoon, so a thing set `bank` metres out from the line's half could stand in it (the owner, 2026-11-25: the
  // finish's sandcastle stood in the water). Walked out from the line to the first dry ground (by the ground's own test
  // for a shore: 0.3 over the water), the line's half at least.
  function dryEdge(at, side) {
    const lie = ground();
    if (typeof lie?.heightAt !== "function") return at.half;
    const step = 0.25 * S;
    const most = at.half * 4 + 20 * S;
    for (let d = at.half; d <= most; d += step) {
      if (lie.heightAt(at.x - at.uz * d * side, at.z + at.ux * d * side) > WATER + 0.3) return d;
    }
    return at.half;
  }
  // Square to a bridge, out over the water on the citizen's side (the way to the cast can lean off the bridge).
  function outOf(stop) {
    if (!Number.isFinite(stop?.yaw) || !stop.cast || !stop.seat) return null;
    const dx = stop.cast.x - stop.seat.x;
    const dz = stop.cast.z - stop.seat.z;
    return [stop.yaw + Math.PI / 2, stop.yaw - Math.PI / 2].find((f) => Math.sin(f) * dx + Math.cos(f) * dz > 0) ?? stop.yaw + Math.PI / 2;
  }
  // A stop's `seat` is where the citizen sits (nudge 0: the jetty's end, a bridge's parapet); its `bank` where the
  // things beside them stand (the deck); `cast` where the line goes in. Each has its own height.
  function resolve(entry) {
    if (entry.params?.at === "point" && Number.isFinite(entry.params.x) && Number.isFinite(entry.params.z)) {
      const lie = ground();
      const { x, z } = entry.params;
      // On the ground as drawn (its river mouths rounded off), so nothing floats over the softened sand.
      const height = typeof lie?.drawnHeightAt === "function" ? lie.drawnHeightAt : lie?.heightAt;
      // `raise`: life metres up off the ground (the Moonpool's owl on its nest box post).
      const raise = Number(entry.params.raise) > 0 ? Number(entry.params.raise) * PROP_SCALE : 0;
      return { x, z, y: Math.max(WATER, typeof height === "function" ? height(x, z) : WATER) + raise, face: Number(entry.params.face) || 0 };
    }
    if (entry.params?.at === "river") {
      const at = riverPoint(entry);
      if (!at) return null;
      const side = Number(entry.params.side) < 0 ? -1 : 1;
      // A thing built across the river stands in the middle of the water as drawn (its banks need not be even).
      const drawn = Number(entry.params.spanAcross) > 0 ? waterAcross(at) : null;
      const out = drawn ? (drawn.left + drawn.right) / 2 : entry.params.water ? at.half * Math.max(0, Math.min(1, Number(entry.params.across) || 0)) : dryEdge(at, side) + (Number.isFinite(entry.params.bank) ? entry.params.bank : 2) * PROP_SCALE;
      const x = at.x - at.uz * out * side;
      const z = at.z + at.ux * out * side;
      const lie = ground();
      const y = entry.params.water ? WATER : Math.max(WATER, typeof lie?.heightAt === "function" ? lie.heightAt(x, z) : WATER);
      return { x, z, y, face: Math.atan2(at.ux, at.uz) + (Number(entry.params.face) || 0) };
    }
    const stop = stopOf(entry.spot);
    if (!stop) return null;
    const dx = stop.cast.x - stop.seat.x;
    const dz = stop.cast.z - stop.seat.z;
    const d = Math.hypot(dx, dz) || 1;
    const face = Math.atan2(dx, dz);
    if (entry.params?.at === "cast") return { x: stop.cast.x, z: stop.cast.z, y: WATER, face };
    // Stood on the deck (the citizen up to hold a fish), and in their hands: a step in front at chest height, side on.
    if (entry.params?.at === "stand") return { x: stop.bank.x, z: stop.bank.z, y: stop.bank.y, face };
    if (entry.params?.hands) {
      const held = handsPoint({ x: stop.bank.x, z: stop.bank.z, face }, { reach: 0.5 * PROP_SCALE, forward: 0.15 * PROP_SCALE, height: 1.2 * PROP_SCALE });
      return { ...held, y: stop.bank.y + held.y };
    }
    // At Hazard's plaque (the Mere's jetty): on its post, facing the way the plaque faces (the coelacanth's brass
    // line, milestone 5 section 2.9). Only at a stop with a plaque.
    if (entry.params?.at === "plaque") {
      if (!stop.plaque) return null;
      const turn = (stop.yaw || 0) + Math.PI;
      // Round the plaque's post, under the sloped plaque (the post runs to about 0.72 of PLAQUE_HEIGHT), so it shows
      // from any side.
      const x = stop.plaque.x;
      const z = stop.plaque.z;
      const lie = ground();
      const floor = Math.max(WATER, typeof lie?.heightAt === "function" ? lie.heightAt(stop.plaque.x, stop.plaque.z) : stop.foot?.y ?? WATER);
      return { x, z, y: floor + 0.46 * PLAQUE_HEIGHT * PROP_SCALE, face: turn };
    }
    // At the stop's foot, for its board: the jetty's foot on the shore, or the verge where the car parks for a bridge.
    if (entry.params?.at === "foot") {
      const at = stop.foot || stop.park;
      return { x: at.x, z: at.z, y: at.y, face: Math.atan2(stop.park.x - at.x, stop.park.z - at.z) };
    }
    // Along the parapet: square to the bridge itself (the way to the cast can lean off it), facing out over the water.
    if (entry.params?.along === "parapet" && Number.isFinite(stop.yaw)) {
      const out = outOf(stop) ?? face;
      const end = Number(entry.params.end);
      if (end === 1 || end === -1) {
        // A lamp on each end block of the parapet, as a town bridge has (never out by the road and its signs).
        const reach = postReach(stop);
        return { x: stop.seat.x + Math.sin(stop.yaw) * reach * end, z: stop.seat.z + Math.cos(stop.yaw) * reach * end, y: stop.seat.y, face: out };
      }
      // Bunting strung between those lamps, over the parapet: tied on at the parapet's top.
      if (entry.params.between === "posts") return { x: stop.seat.x, z: stop.seat.z, y: stop.seat.y, face: out };
      return { x: stop.seat.x, z: stop.seat.z, y: stop.seat.y, face: out };
    }
    const n = entry.nudge || 0;
    if (!n) return { x: stop.seat.x, z: stop.seat.z, y: stop.seat.y, face };
    const side = n % 2 ? -1 : 1;
    const ux = dx / d;
    const uz = dz / d;
    // In the boat: fore and aft of the seat along its length, inside the hull (half a beam is under 1 S).
    if (stop.kind === "boat" && stop.along) {
      const step = 0.6 * S * Math.ceil(n / 2) * side;
      return { x: stop.bank.x + stop.along.x * step, z: stop.bank.z + stop.along.z * step, y: stop.bank.y, face };
    }
    // On a jetty, back along the deck from the seat, a little either side; on a bridge, along the parapet.
    if (stop.kind === "jetty") {
      const back = 0.5 * Math.floor((n + 1) / 2) * PROP_SCALE;
      return { x: stop.bank.x - ux * back - uz * side * 0.45 * PROP_SCALE, z: stop.bank.z - uz * back + ux * side * 0.45 * PROP_SCALE, y: stop.bank.y, face };
    }
    const out = (0.9 + 0.5 * Math.floor((n % 8) / 2)) * PROP_SCALE;
    return { x: stop.bank.x - uz * out * side, z: stop.bank.z + ux * out * side, y: stop.bank.y, face };
  }

  const placed = createPlacedScene({ THREE, scene, kit, fitModel, reducedMotion, makeFigure, isDisposed, resolve });

  // The layer's entries, at the map's scale (everything at a stop is PROP_SCALE times life size, as the map's props are).
  // A thing built across a river (`params.spanAcross`: its width from bank to bank in life metres, as the canal lock's
  // 3.6) is drawn instead to fit the river where it stands, its copings resting on both banks (the owner, 2026-11-24:
  // the lock at PROP_SCALE stood in the middle of the water, far narrower than the river).
  // Measured on the water as drawn (the ground below the water line), not the river's line: the drawn water runs wider
  // than the line's half, down its banks (the owner, 2026-11-25: "water can pass on either side").
  // The chamber a little narrower than the water (the owner, 2026-11-27: the race lock "could also be shrunk down a
  // little"); its wing walls reach on to the banks.
  const SPAN_OVER = 0.9;
  // Out to the shore as the ground draws it (0.3 over the water, its own test for a shore): the ground's mesh is
  // coarser than its heights, and drawn water runs on a little past where the ground first dips under the water line
  // (the owner, 2026-11-26: the Commons Cut's lock still had water either side).
  const SHORE = 0.3;
  function waterAcross(at) {
    const lie = ground();
    const below = (d) => typeof lie?.heightAt === "function" && lie.heightAt(at.x - at.uz * d, at.z + at.ux * d) < WATER + SHORE;
    const step = 0.25 * S;
    const edge = (sign) => {
      let d = 0;
      while (d < at.half * 4 && below(sign * (d + step))) d += step;
      return sign * d;
    };
    const left = edge(-1);
    const right = edge(1);
    return right - left > at.half ? { left, right } : { left: -at.half, right: at.half };
  }
  // Wing walls (the owner, 2026-11-27: angled, on every lock, for the same look throughout): from each corner of the
  // chamber out at 45 degrees to the bank, each as long as its own bank needs, so a lock narrower than its water (the
  // chamber at SPAN_OVER of it) still closes it bank to bank. In the model's own metres (canal-lock.mjs: its chamber's
  // outer faces at x 1.72, its ends at z 1.22).
  const WING_MOST = 2.5;
  const WING_FIT = 1.2;
  const WING_INTO = 0.2;
  const WING_STUB = 0.35;
  // Where a waters' lock may stand: every wing's bank this near, so the lock reads as set into its canal.
  const WING_SNUG = 0.45;
  // Each wing's reach to its bank (model metres), or null where the lock is not placed; WING_MOST where no bank is
  // in reach.
  function wingReach(entry) {
    const at = resolve(entry);
    const scale = scaleOf(entry);
    const lie = ground();
    if (!at || !(scale > 0) || typeof lie?.heightAt !== "function") return null;
    const turn = (entry.params.turn || 0) + (at.face || 0);
    const world = (mx, mz) => ({
      x: at.x + (mx * Math.cos(turn) + mz * Math.sin(turn)) * scale,
      z: at.z + (-mx * Math.sin(turn) + mz * Math.cos(turn)) * scale,
    });
    const reach = (side, end) => {
      for (let t = 0; t <= WING_MOST; t += 0.05) {
        const p = world(side * (1.72 + t * Math.SQRT1_2), end * (1.1 + t * Math.SQRT1_2));
        if (lie.heightAt(p.x, p.z) > WATER + SHORE) return t;
      }
      return WING_MOST;
    };
    return { wingUpLeft: reach(-1, 1), wingUpRight: reach(1, 1), wingDownLeft: reach(-1, -1), wingDownRight: reach(1, -1) };
  }
  // A wing with no bank near (open water where a canal meets its river) is a short stub, not a wall run out into the
  // water.
  function withWings(entry) {
    const reach = wingReach(entry);
    if (!reach) return entry;
    const model = { ...(entry.params.model || {}), wingStyle: "splayed" };
    for (const [key, t] of Object.entries(reach)) model[key] = Math.round((t <= WING_FIT ? t + WING_INTO : WING_STUB) * 100) / 100;
    return { ...entry, params: { ...entry.params, model } };
  }
  function scaleOf(entry) {
    const span = Number(entry.params?.spanAcross);
    if (entry.params?.at === "river" && span > 0) {
      const at = riverPoint(entry);
      if (at) {
        const { left, right } = waterAcross(at);
        return ((right - left) * SPAN_OVER) / span;
      }
    }
    return (Number(entry.params?.scale) > 0 ? Number(entry.params.scale) : 1) * PROP_SCALE;
  }
  // The summer beaches' things (BEACH_THINGS in src/game/overworld-ground.js): June to August by the map's month, for
  // everyone, on the beaches this map draws.
  const beachEntries = () => {
    if (!inSummer(ground().month)) return [];
    const here = typeof ground().beaches === "function" ? ground().beaches() : new Set();
    return BEACH_THINGS.filter((entry) => here.has(entry.spot));
  };
  // The canal locks (the ground's `waters.locks`, src/lib/waters.js LOCK_MODEL): drawn for everyone, as the bridges
  // are, whatever layer is up, fitted bank to bank, gates open, so a boat rows straight through.
  const lockEntries = () =>
    (ground().waters?.locks || []).map((lock) => ({
      id: `lock:${lock.id}`,
      spot: lock.water,
      asset: "own-canal-lock",
      height: 1.6,
      params: { at: "river", s: lock.s, water: true, across: 0, face: lock.face, spanAcross: LOCK_MODEL.span, color: "#c9c1b4", cap: "#2a3f8f", rig: { leafLeft: 80, leafRight: -80 }, model: { colorway: "canton" } },
    }));
  // Bunting tied along a bridge's parapet (`params.along: "parapet"`, the owner, 2026-11-25: it had hung in the air
  // off the parapet, its cord ends tied to nothing): stretched end post to end post along the citizen's side and tied
  // on just over its top, the pennants hanging down its face.
  // With `between: "posts"`, strung as the towns string theirs (the owner, 2026-11-25: "something holding them up,
  // like how they're strung up across the world"): between two lamp posts on the parapet's end blocks (`end: -1 | 1`;
  // out past them by the road they stood among its signs), tied on under the globes (`hung.at`, life metres over the
  // parapet's top), stretched to meet the posts.
  const TIE = 0.85;
  const SIGN_ROOM = 3 * S;
  const POST_IN = 0.35 * S;
  // How far along the bridge from its seat its end blocks stand (the parapet's ends, a little in).
  const postReach = (stop) => Math.max(0, (stop.parapetLength || 0) / 2 - POST_IN);
  function hungOf(entry, scale) {
    if (entry.params?.along !== "parapet" || entry.params.end) return entry.params?.hung;
    const stop = stopOf(entry.spot);
    if (!stop?.parapetLength) return entry.params?.hung;
    const sag = Number(entry.params?.hung?.sag) > 0 ? entry.params.hung.sag : 0.3;
    if (entry.params.between === "posts") {
      const reach = Number(entry.params.hung?.reach) > 0 ? entry.params.hung.reach : 0.25;
      return { span: (2 * postReach(stop)) / scale - 2 * reach, at: Number(entry.params.hung?.at) || 3.05, sag };
    }
    return { span: (stop.parapetLength * TIE) / scale, at: 0.25, sag };
  }
  // Kept off the lanes and clear of what stands by them (`params.clear`, life metres past the road's edge; the owner,
  // 2026-11-25: the Long Table "should move away from the water and not cover the driving path", its lanterns
  // "collide with the other road signs"): set back from the bank until it is. Entries sharing `params.row` set back
  // together, so a row stays a row. Clear of the country's trees as well (one stood in the lanterns).
  function blockedFor(x, z, clear) {
    const lie = ground();
    if (typeof lie?.distRoad === "function" && lie.distRoad(x, z) < ROAD_HALF_WIDTH + clear * PROP_SCALE) return true;
    const near = (p, r) => p && Math.hypot(p.x - x, p.z - z) < r;
    if ((lie?.roadside?.signs || []).some((sign) => near(sign, SIGN_ROOM))) return true;
    if ((lie?.waters?.stops || []).some((stop) => near(stop.foot, SIGN_ROOM))) return true;
    if (treeAt(x, z, 2 * S)) return true;
    return (lie?.junctions || []).some((j) => near(j, ROAD_HALF_WIDTH * 2 + clear * PROP_SCALE));
  }
  // How far a thing on the bank must step back from the water to stand clear (life metres), or -1 for not within reach.
  const REACH = 6;
  // `s` slid on by `along`, keeping a count from the end (negative) on the end's side of the line.
  const slid = (s, along) => (s < 0 ? Math.min(-1e-3, s + along) : s + along);
  function setBack(entry, along = 0) {
    const clear = Number(entry.params?.clear);
    if (entry.params?.at !== "river" || entry.params.water || !(clear > 0)) return 0;
    const at = riverPoint({ ...entry, params: { ...entry.params, s: slid(Number(entry.params.s) || 0, along) } });
    if (!at) return -1;
    const side = Number(entry.params.side) < 0 ? -1 : 1;
    const bank = Number.isFinite(entry.params.bank) ? entry.params.bank : 2;
    const edge = dryEdge(at, side);
    for (let more = 0; more <= REACH; more += 0.5) {
      const out = edge + (bank + more) * PROP_SCALE;
      if (!blockedFor(at.x - at.uz * out * side, at.z + at.ux * out * side, clear)) return more;
    }
    return -1;
  }
  // A row slides on down the river (`along`, map metres) to the first stretch where every one of it stands clear
  // within a few steps of the bank, and steps back together; one that never finds such a stretch stays as laid.
  function rowFit(members) {
    for (let along = 0; along <= 60 * S; along += 1 * S) {
      const backs = members.map((entry) => setBack(entry, along));
      if (backs.every((b) => b >= 0)) return { along, more: Math.max(0, ...backs) };
    }
    return { along: 0, more: 0 };
  }
  // One long table (`params.line`: each piece's length, life metres; the owner, 2026-11-25: "one long table versus a lot
  // of tables next to each other"): a row's pieces end to end in one straight line, square to the river where the
  // row's middle stands, set back together until every piece is clear.
  function lineUp(all) {
    const lines = new Map();
    for (const entry of all) {
      if (entry.params?.at === "river" && Number(entry.params.line) > 0 && entry.params.row) lines.set(entry.params.row, [...(lines.get(entry.params.row) || []), entry]);
    }
    const spots = new Map();
    for (const members of lines.values()) {
      const sorted = [...members].sort((a, b) => (Number(a.params.s) || 0) - (Number(b.params.s) || 0));
      const middle = sorted[Math.floor((sorted.length - 1) / 2)];
      const at = riverPoint(middle);
      const centre = resolve(middle);
      if (!at || !centre) continue;
      const side = Number(middle.params.side) < 0 ? -1 : 1;
      const pitch = Number(middle.params.line) * PROP_SCALE;
      const mid = sorted.length % 2 ? 0 : -0.5;
      const lay = (back) =>
        sorted.map((entry, k) => {
          const along = (k - Math.floor((sorted.length - 1) / 2) + mid) * pitch;
          return { entry, x: centre.x + at.ux * along - at.uz * back * side, z: centre.z + at.uz * along + at.ux * back * side };
        });
      // Stepped back until clear; if no step within reach is, as the row was fitted (each piece clear where it stood).
      let line = lay(0);
      const clear = Number(middle.params.clear) || 0;
      if (clear > 0 && line.some((p) => blockedFor(p.x, p.z, clear))) {
        let found = null;
        for (let more = 0.5; more <= REACH && !found; more += 0.5) {
          const next = lay(more * PROP_SCALE);
          if (!next.some((p) => blockedFor(p.x, p.z, clear))) found = next;
        }
        if (found) line = found;
      }
      for (const p of line) spots.set(p.entry.id, { x: p.x, z: p.z, face: centre.face });
      // What stands by the line (`params.by: [along, back]`, life metres from its middle; back away from the water):
      // the lanterns behind the long table.
      const back0 = Math.hypot(line[0].x - lay(0)[0].x, line[0].z - lay(0)[0].z);
      for (const entry of all) {
        const by = entry.params?.by;
        if (entry.params?.lineOf !== middle.params.row || !Array.isArray(by)) continue;
        const along = Number(by[0]) * PROP_SCALE;
        const back = back0 + Number(by[1]) * PROP_SCALE;
        spots.set(entry.id, { x: centre.x + at.ux * along - at.uz * back * side, z: centre.z + at.uz * along + at.ux * back * side, face: centre.face });
      }
    }
    return (entry) => {
      const spot = spots.get(entry.id);
      return spot ? { ...entry, params: { ...entry.params, at: "point", x: spot.x, z: spot.z, face: spot.face } } : entry;
    };
  }
  // The trees come in as the provinces' country is scattered, often after the layer has placed its things: a row
  // standing clear looks again once they settle (checked a second after the last change).
  let laid = null;
  let seen = 0;
  let quiet = 0;
  const needsClear = (list) => (list || []).some((entry) => Number(entry.params?.clear) > 0);
  let layer = [];
  function set(list) {
    layer = list || [];
    // The waters' locks walk back up their canals to stand clear of the layer's own (a story's lock stays put) and of
    // one another, and out of the wide water where a canal meets its river (src/game/overworld/lock-room.js).
    // Clear of the bridges as well (the Commons Cut's, walking up its canal, had stood under its road bridge).
    const ownLocks = layer.filter((entry) => entry.params?.at === "river" && Number(entry.params.spanAcross) > 0);
    const bridges = (ground().waters?.bridges || []).map((bridge) => ({ bridge: true, x: bridge.x, z: bridge.z, length: BRIDGE_MODEL.length * bridgeScale(bridge.span) }));
    const locks = roomForLocks(lockEntries(), [...ownLocks, ...bridges], {
      where: (entry) => (entry.bridge ? entry : resolve(entry)),
      // Its footprint's longer side: a lock is wider (its span, bank to bank) than it is long.
      lengthOf: (entry) => (entry.bridge ? entry.length : Math.max(LOCK_MODEL.length, LOCK_MODEL.span) * scaleOf(entry)),
      // Banks in reach of all four wings (the owner, 2026-11-27: the Commons Cut's lock ran out past the land on one
      // side, into the open water where its canal meets the Duckway).
      wideAt: (entry) => {
        const reach = wingReach(entry);
        return !reach || Object.values(reach).some((t) => t > WING_SNUG);
      },
      step: 1 * S,
      most: 40 * S,
      wideMost: 25 * S,
      gap: 2 * S,
    });
    list = [...locks, ...beachEntries(), ...layer];
    list = list.map((entry) => (Number(entry.params?.spanAcross) > 0 ? withWings(entry) : entry));
    laid = list;
    seen = treesChanged();
    quiet = 0;
    const groups = new Map();
    for (const entry of list || []) {
      const row = entry.params?.row || (Number(entry.params?.clear) > 0 ? entry.id : null);
      if (row) groups.set(row, [...(groups.get(row) || []), entry]);
    }
    const fits = new Map([...groups].map(([row, members]) => [row, rowFit(members)]));
    const fitted = (list || []).map((entry) => {
        const fit = fits.get(entry.params?.row || entry.id);
        if (fit && (fit.along || fit.more)) {
          const bank = (Number.isFinite(entry.params.bank) ? entry.params.bank : 2) + fit.more;
          entry = { ...entry, params: { ...entry.params, s: slid(Number(entry.params.s) || 0, fit.along), bank } };
        }
        return entry;
      });
    placed.set(
      fitted
      .map(lineUp(fitted))
      .map((entry) => {
        const scale = scaleOf(entry);
        const hung = hungOf(entry, scale);
        return { ...entry, params: { ...(entry.params || {}), scale, ...(hung ? { hung } : {}) } };
      }),
    );
  }
  // The ground changed (a month's waters arrived): the locks again, with the layer's things as they were.
  const refresh = () => set(layer);

  return {
    set,
    refresh,
    update: (dt, elapsed) => {
      if (laid && needsClear(laid)) {
        const now = treesChanged();
        if (now !== seen) {
          seen = now;
          quiet = 0;
        } else if (quiet >= 0 && (quiet += dt) > 1) {
          set(layer);
          quiet = -1;
        }
      }
      for (const tick of tickers) tick(elapsed, dt);
      placed.update(dt, elapsed, null);
    },
    pick: placed.pick,
    boundsOf: placed.boundsOf,
    state: placed.state,
    count: placed.count,
    stopOf,
    dispose: placed.dispose,
  };
}
