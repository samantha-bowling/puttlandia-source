// The applicants' lineup: three citizens in a row facing the camera, name tags over their heads, a tap on screen
// picking the one nearest it, and a gold ring under the one picked. One piece for both places a new citizen chooses
// who they are: Puttington's square, in front of the fountain (src/game/town.js), and the entry hole's cup
// (src/game/engine.js, docs/onboarding: the papers after the first hole). Each scene hands in its own `makeFigure`
// (src/game/figures.js), so a figure is an understudy until its model AND Polyfork's clips have both arrived: never a
// T-pose.
//
// three.js is injected, never imported (cdn.js says why). The arithmetic at the top is pure, so it is tested without a
// browser (tests/lineup.test.js).
//
// While the player chooses, a paper wash lies over the scene BEHIND the applicants: the scene is drawn, then a paper
// quad over it, then the applicants and their ring again on top at full colour (`render`). Only while the lineup is up
// and washed; otherwise the scene draws as it always has.
//
// Units are metres inside the lineup. A scene in other units (the hole's course units) hands in `scale`, and the whole
// row is drawn in a group of that scale: positions, the walk and the ring are all in metres either way.
import { COLOR } from "@/design/tokens";

// How far apart they stand, how tall the band to frame is (feet to the top of a name tag), where the tag sits over
// the feet, and the height a tap is measured against (about the middle of a body).
export const LINEUP_GAP = 2.3;
export const LINEUP_BAND = 2.7;
export const LINEUP_TAG_Y = 2.2;
// Room a body needs round its feet, in metres, when a row is placed on a hole (placeRow).
export const LINEUP_BODY = 0.5;
const PICK_Y = 0.95;
// How near a tap must land to a figure, in pixels across the screen (vertical distance counts for less: a tall body).
const PICK_REACH = 70;
// A walk in from off the set takes about this long; the granted citizen's step forward, this.
export const LINEUP_WALK_SECONDS = 2;
const FEATURE_SECONDS = 0.8;
export const LINEUP_FEATURE_STEP = 0.45;

// Where each of `count` stands across the row, centred on the middle.
export function lineupSlots(count, gap = LINEUP_GAP) {
  const n = Math.max(0, Math.floor(count));
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);
}

// Which of the `points` on screen ({ x, y }, or null for one not shown) a tap at (x, y) is nearest, within `reach`
// pixels; -1 for none. Up and down counts for less than across, since a body is tall and narrow.
export function nearestOnScreen(points, x, y, reach = PICK_REACH) {
  let best = -1;
  let bestDistance = reach;
  points.forEach((point, i) => {
    if (!point) return;
    const d = Math.hypot(point.x - x, (point.y - y) * 0.45);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  return best;
}

// The pixels the screen's own panels cover ({ top, bottom, left }), as a slide of the picture (three.js's view
// offset: `x`, `y` in pixels) and the share of the view left to frame the row in. The row is framed in what is left
// between them, not in the middle of the whole screen: under a phone's dock, beside a computer's.
export function lineupInsets({ width, height, top = 0, bottom = 0, left = 0 }) {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const clamp = (v) => Math.min(1, Math.max(0.3, v));
  return {
    x: -Math.round(Math.max(0, left) / 2) || 0,
    y: Math.round((Math.max(0, bottom) - Math.max(0, top)) / 2),
    freeW: clamp((w - Math.max(0, left)) / w),
    freeH: clamp((h - Math.max(0, top) - Math.max(0, bottom)) / h),
  };
}

// How far back the camera stands to frame a row of three: all three across what is left of the width, and one of them,
// tag and all, in what is left of the height. On a phone the width decides; on a wide window the height does.
// `halfHFov` is half the camera's horizontal field of view in radians, `fovDeg` its vertical field of view in degrees.
// In metres; a scene in other units multiplies by its scale. Returns the distance and the height to look at.
export function lineupDistance({ halfHFov, fovDeg, freeW = 1, freeH = 1, gap = LINEUP_GAP, band = LINEUP_BAND, min = 5, max = 26 }) {
  const across = Math.max(1e-3, Math.tan(halfHFov) * freeW);
  const up = Math.max(1e-3, 2 * Math.tan(((fovDeg / 2) * Math.PI) / 180) * freeH * 0.94);
  const distance = Math.min(max, Math.max(min, Math.max((gap + 1.05) / across, band / up)));
  return { distance, lookY: band / 2 - 0.15 };
}

// Partway along a walk from `from` to `to` (each { x, z }), `t` from 0 to 1, eased to a stop. `over` ({ z, height }):
// a low board the walk steps over (the hole's back board), as a small hop where the path crosses it; { x, height }: a
// side board, crossed on the way in from the side.
export function walkPoint(from, to, t, over = null) {
  const k = Math.min(1, Math.max(0, t));
  const eased = k < 0.85 ? k / 0.85 * 0.92 : 0.92 + (1 - Math.pow(1 - (k - 0.85) / 0.15, 2)) * 0.08;
  const x = from.x + (to.x - from.x) * eased;
  const z = from.z + (to.z - from.z) * eased;
  let y = 0;
  // A board across the way ({ z }) or along it ({ x }: a side board).
  const along = over && Number.isFinite(over.x);
  if (over && (along || Number.isFinite(over.z)) && over.height > 0) {
    const span = 0.6;
    const d = along ? Math.abs(x - over.x) : Math.abs(z - over.z);
    if (d < span) y = Math.sin((1 - d / span) * (Math.PI / 2)) * over.height;
  }
  return { x, y, z, moving: k < 1 };
}

// Where a row of applicants can stand on a hole, in the hole's own units. `offsets` are the slots across the row (from
// its middle), `body` how much room a body needs round its feet, and `solids` what stands on the hole: `circles`
// ({ x, z, r }: obstacles), `segments` ({ x1, z1, x2, z2, t }: boards) and `rects` ({ minX, maxX, minZ, maxZ }: blocks).
// Whether every slot of a row whose middle is at (x, z) is clear of all of them:
export function slotsClear({ x, z, offsets, body, circles = [], segments = [], rects = [] }) {
  return offsets.every((dx) => {
    const px = x + dx;
    for (const c of circles) if (Math.hypot(px - c.x, z - c.z) < c.r + body) return false;
    for (const w of segments) {
      const ex = w.x2 - w.x1;
      const ez = w.z2 - w.z1;
      const len2 = ex * ex + ez * ez;
      const k = len2 > 0 ? Math.min(1, Math.max(0, ((px - w.x1) * ex + (z - w.z1) * ez) / len2)) : 0;
      if (Math.hypot(px - (w.x1 + ex * k), z - (w.z1 + ez * k)) < (w.t || 0) / 2 + body) return false;
    }
    for (const r of rects) {
      const dx2 = Math.max(r.minX - px, 0, px - r.maxX);
      const dz2 = Math.max(r.minZ - z, 0, z - r.maxZ);
      if (Math.hypot(dx2, dz2) < body) return false;
    }
    return true;
  });
}

// Whether nothing but open lane lies between each slot of a row at (x, z) and the tee end (`toward`): no board crosses
// the way, so nobody stands boxed in behind a funnel's board, out of the camera's sight.
export function inTheOpen({ x, z, offsets, toward, segments = [] }) {
  return offsets.every((dx) => {
    const px = x + dx;
    return segments.every((w) => {
      // Where the board crosses the line x = px, if it does, and whether that is between the slot and the tee.
      if ((w.x1 - px) * (w.x2 - px) > 0 || w.x1 === w.x2) return true;
      const k = (px - w.x1) / (w.x2 - w.x1);
      const cz = w.z1 + (w.z2 - w.z1) * k;
      return !(cz > z && cz < toward);
    });
  });
}

// The row's place by the cup (the tee at +z, the cup towards -z, the far board at -halfL): behind the cup, between it
// and the far board, when that spot is clear; otherwise in front of it, stepping out from the cup towards the tee until
// all three slots are clear (a windmill behind the cup, a funnel in front of it). The camera stands on the tee side
// either way. `side` says which, for the walk-in: over the far board from behind, or over the side boards in front.
export function placeRow({ cup, halfL, teeZ, x = cup.x, offsets, body, solids = {}, behindMax = 1.25, step = 0.25 }) {
  const behind = Math.max(0.6, Math.min(behindMax, (cup.z + halfL) / 2));
  const backZ = cup.z - behind;
  if (backZ - body > -halfL && slotsClear({ x, z: backZ, offsets, body, ...solids })) return { x, z: backZ, side: "back" };
  const last = Math.min(halfL, Number.isFinite(teeZ) ? teeZ - 1 : halfL);
  const toward = Number.isFinite(teeZ) ? teeZ : halfL;
  for (let z = cup.z + Math.max(0.9, body + 0.3); z <= last; z += step) {
    if (slotsClear({ x, z, offsets, body, ...solids }) && inTheOpen({ x, z, offsets, toward, segments: solids.segments || [] }))
      return { x, z: Math.round(z * 100) / 100, side: "front" };
  }
  // Nowhere clear: behind the cup after all, as before.
  return { x, z: backZ, side: "back" };
}

// Whether a walk from `from` to `to` (each { x, z }) keeps clear of `solids` (as slotsClear's) all the way.
export function pathClear({ from, to, body, solids = {}, steps = 16 }) {
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    if (!slotsClear({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t, offsets: [0], body, ...solids })) return false;
  }
  return true;
}

// Where each applicant of a row in front of the cup starts walking in, from beyond a side board (`left`, `right`: x
// beyond each), in the hole's units: the side nearer their slot (the middle one from the right), along the row's line
// if that way is clear, else a lane a little nearer or further from the camera that is, else straight up the lane from
// the tee's side (`front`), so nobody walks through an obstacle or another applicant. `slots` are the slots' x, `z` the row's.
export function sideStarts({ slots, z, left, right, body, solids = {}, lanes = [0, 0.8, -0.8, 1.6, -1.6, 2.4], front = 4 }) {
  return slots.map((x, i) => {
    const sides = x < 0 ? [left, right] : [right, left];
    // The others already standing (a body is narrower than the room kept round it, so they may pass at a shoulder).
    const others = slots.filter((_, j) => j !== i).map((ox) => ({ x: ox, z, r: body * 0.6 }));
    const around = { ...solids, circles: [...(solids.circles || []), ...others] };
    for (const side of sides) {
      for (const dz of lanes) {
        const from = { x: side, z: z + dz };
        if (pathClear({ from, to: { x, z }, body, solids: around })) return from;
      }
    }
    // Hemmed in either way: straight up the lane from the tee's side instead, if that is clear.
    const up = { x, z: z + front };
    if (pathClear({ from: up, to: { x, z }, body, solids: around })) return up;
    return { x: sides[0], z };
  });
}

// The granted citizen's shot (owner, 2026-11-28): with the pin standing behind them, the flagpole must not rise out of
// their head. The camera looks straight down the row's middle, so how far across the screen the pin stands from the
// featured figure is its sideways distance over its depth from the camera. Within `near` pixels, the figure steps
// half a step to one side (the camera following, so the flag and windmill sit over their shoulder): the first of
// `steps` (either way, in the hole's units) that `clear(dx)` allows. Returns the sideways step, 0 for none.
export function featureSide({ pin, eye, halfHFov, viewW, near = 48, steps = [0.6, 0.5, 0.7], clear = () => true }) {
  if (!pin || !eye || !(eye.z > pin.z)) return 0;
  const across = (Math.abs(pin.x - eye.x) / (eye.z - pin.z) / Math.tan(halfHFov)) * (viewW / 2);
  if (across >= near) return 0;
  // Away from the pin's own side first.
  const away = pin.x > eye.x ? -1 : 1;
  for (const step of steps) for (const sign of [away, -away]) if (clear(sign * step)) return sign * step;
  return 0;
}

// --- The row in three.js ------------------------------------------------------------------------------------------

// `parent`: the group or scene the row goes in. `at`: where its middle stands ({ x, y, z }, in the parent's units).
// `scale`: metres to the parent's units (1 in the town). `ringColor`: the picked one's ring. `reducedMotion`: no walks
// and no pulse; everyone simply stands in place. `gap`: metres apart (closer on a narrow lane).
export function createLineup({ THREE, parent, makeFigure, at = { x: 0, y: 0, z: 0 }, scale = 1, gap = LINEUP_GAP, ringColor = "#FFC533", washColor = COLOR.paper, reducedMotion = false }) {
  // The row's group joins the scene only while someone stands in it; the ring stands in the scene throughout (hidden),
  // in the parent's own units, as Puttington's always has.
  const root = new THREE.Group();
  root.position.set(at.x || 0, at.y || 0, at.z || 0);
  root.scale.setScalar(scale);

  const ringMaterial = new THREE.MeshBasicMaterial({ color: ringColor });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 28), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(root.position.x, root.position.y + 0.06 * scale, root.position.z);
  ring.visible = false;
  parent.add(ring);
  const ringAt = new THREE.Vector3();
  function placeRing(local) {
    ringAt.set(local.x, 0.06, local.z);
    root.updateMatrixWorld(true);
    root.localToWorld(ringAt);
    if (ring.parent) ring.parent.worldToLocal(ringAt);
    ring.position.copy(ringAt);
  }

  // Each: { figure, slot: { x, z }, from, t, seconds, over, shown }.
  let people = [];
  let selected = -1;
  let featured = -1;
  let clock = 0;
  const world = new THREE.Vector3();
  const screen = new THREE.Vector3();

  function clear() {
    for (const entry of people) entry.figure.dispose();
    people = [];
    selected = -1;
    featured = -1;
    ring.visible = false;
    if (root.parent) root.parent.remove(root);
  }

  // `specs`: the applicants (citizen specs for makeFigure). `walk`: { from: { x, z } in metres from the row's middle
  // (each walks from there, spread as the row is) or (slot, i) => { x, z }, seconds, over: { z, height } or
  // { x, height } or (slot, i) => either } to walk them in; none to stand them in place at once.
  function show(specs, { walk = null } = {}) {
    clear();
    parent.add(root);
    layersDirty = true;
    const slots = lineupSlots(Math.min(3, specs.length), gap);
    people = specs.slice(0, 3).map((spec, i) => {
      const figure = makeFigure(spec);
      const slot = { x: slots[i], z: 0 };
      // `walk.from`: one point the row spreads out from, or a function (slot, i) giving each their own (from the sides).
      const from = walk && !reducedMotion ? (typeof walk.from === "function" ? walk.from(slot, i) : { x: (walk.from?.x || 0) + slot.x * 0.6, z: walk.from?.z ?? -6 }) : null;
      const start = from || slot;
      figure.root.position.set(start.x, 0, start.z);
      figure.root.rotation.y = from ? Math.atan2(slot.x - from.x, slot.z - from.z) : 0;
      root.add(figure.root);
      // A little apart, so they do not march in step.
      return { figure, slot, from, t: from ? -i * 0.12 : 1, seconds: Math.max(0.3, walk?.seconds || LINEUP_WALK_SECONDS), over: (typeof walk?.over === "function" ? walk.over(slot, i) : walk?.over) || null, shown: true };
    });
  }

  // Everyone straight to their place (a tap that skips the walk).
  function settle() {
    for (const entry of people) {
      entry.t = 1;
      entry.from = null;
      place(entry, entry.slot, 0);
      entry.figure.root.rotation.y = 0;
      entry.figure.speed = 0;
    }
  }

  function place(entry, point, y) {
    entry.figure.root.position.set(point.x, y, point.z);
  }

  function select(index) {
    if (index < 0 || index >= people.length) return;
    selected = index;
    placeRing(people[index].figure.root.position);
    ring.visible = featured < 0;
  }

  // The one granted citizenship, front and centre: the others step out of the picture and the chosen one comes to the
  // middle, a step towards the camera.
  // `side`: metres to one side of the row's middle for them to stand (featureSide's step, in the row's units).
  function feature(index, { side = 0 } = {}) {
    if (index < 0 || index >= people.length) return;
    settle();
    featured = index;
    ring.visible = false;
    people.forEach((entry, i) => {
      if (i === index) {
        entry.from = { x: entry.slot.x, z: entry.slot.z };
        entry.slot = { x: Number(side) || 0, z: LINEUP_FEATURE_STEP };
        entry.seconds = FEATURE_SECONDS;
        entry.t = reducedMotion ? 1 : 0;
        entry.over = null;
        if (reducedMotion) place(entry, entry.slot, 0);
      } else {
        entry.shown = false;
        entry.figure.root.visible = false;
      }
    });
  }

  // The one granted steps to one side instead (metres from the row's middle), wherever they are on their way.
  function aside(side) {
    const entry = people[featured];
    if (!entry) return;
    entry.slot = { x: Number(side) || 0, z: entry.slot.z };
    if (reducedMotion || !entry.from) place(entry, entry.slot, 0);
  }

  function update(dt) {
    clock += dt;
    easeWash(dt);
    // A figure's model arriving (an understudy swapped) brings new nodes: the wash's layer is set on them once.
    const upgrades = people.reduce((n, entry) => n + (entry.figure.upgraded ? 1 : 0), 0);
    if (upgrades !== upgraded) {
      upgraded = upgrades;
      layersDirty = true;
    }
    for (const entry of people) {
      if (entry.from && entry.t < 1) {
        entry.t += dt / entry.seconds;
        if (entry.t > 0) {
          const point = walkPoint(entry.from, entry.slot, entry.t, entry.over);
          place(entry, point, point.y);
          entry.figure.speed = point.moving ? Math.hypot(entry.slot.x - entry.from.x, entry.slot.z - entry.from.z) / entry.seconds : 0;
          entry.figure.root.rotation.y = point.moving ? Math.atan2(entry.slot.x - entry.from.x, entry.slot.z - entry.from.z) : 0;
          if (!point.moving) entry.from = null;
        }
      } else entry.figure.speed = 0;
      entry.figure.update(dt);
    }
    if (selected >= 0 && people[selected]) {
      placeRing(people[selected].figure.root.position);
    }
    if (ring.visible) ring.scale.setScalar(scale * (reducedMotion ? 1 : 1 + Math.sin(clock * 4) * 0.06));
  }

  // Where each name tag goes, in the parent's world: `project(id, x, y, z)` for each one shown.
  function tags(project) {
    people.forEach((entry, i) => {
      if (!entry.shown) return;
      world.set(entry.figure.root.position.x, LINEUP_TAG_Y, entry.figure.root.position.z);
      root.localToWorld(world);
      project(`applicant:${i}`, world.x, world.y, world.z);
    });
  }

  // The applicant a tap at (clientX, clientY) is nearest, on a canvas at `rect` seen through `camera`, or -1.
  function pick(camera, rect, clientX, clientY) {
    if (featured >= 0) return -1;
    root.updateMatrixWorld(true);
    const points = people.map((entry) => {
      if (!entry.shown) return null;
      world.set(entry.figure.root.position.x, PICK_Y, entry.figure.root.position.z);
      root.localToWorld(world);
      screen.copy(world).project(camera);
      if (screen.z > 1) return null;
      return { x: (screen.x * 0.5 + 0.5) * rect.width + rect.left, y: (-screen.y * 0.5 + 0.5) * rect.height + rect.top };
    });
    return nearestOnScreen(points, clientX, clientY);
  }

  // --- The wash (the paper scrim behind the applicants) ------------------------------------------------------------
  // `setWash(opacity)`: how much paper over the scene (0 for none: the walk-in is seen at full colour). It eases there
  // over half a second, or is simply on under reduced motion.
  const WASH_LAYER = 1;
  let wash = 0;
  let washTarget = 0;
  let washCamera = null;
  let washScene = null;
  let washMaterial = null;
  let layered = false;
  // Whether the row's nodes need the wash's layer set again (new figures, or a model arrived), and whether the scene's
  // lights have been put on it (once: the lights are the scene's for its life). How many figures had their model.
  let layersDirty = true;
  let lightsOn = false;
  let upgraded = 0;
  function setWash(opacity) {
    washTarget = Math.max(0, Math.min(1, Number(opacity) || 0));
    if (reducedMotion) wash = washTarget;
  }
  function easeWash(dt) {
    if (wash === washTarget) return;
    const step = dt / 0.5;
    wash = wash < washTarget ? Math.min(washTarget, wash + step) : Math.max(washTarget, wash - step);
  }
  // The row and its ring on the wash's own layer too (drawn again, alone, in the second pass), or off it. They stay on
  // the scene's layer as well, so the first pass draws them into the shadow map: the applicants keep their shadows on
  // the washed ground (review of 2026-11-28, B). Their first-pass picture is under the wash and drawn over.
  function setLayers(on) {
    const set = (object) => (on ? object.layers.enable(WASH_LAYER) : object.layers.disable(WASH_LAYER));
    root.traverse(set);
    set(ring);
    layered = on;
    layersDirty = false;
  }
  // Draws the frame: true when it did (the wash is up), false when the caller should draw the scene as usual.
  function render(renderer, scene, camera) {
    if (!people.length || wash < 0.005 || !root.parent) {
      if (layered) setLayers(false);
      layersDirty = true;
      return false;
    }
    // Only when the row changed (new figures, a model arrived), not every frame.
    if (!layered || layersDirty) setLayers(true);
    if (!washScene) {
      washCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
      washScene = new THREE.Scene();
      washMaterial = new THREE.MeshBasicMaterial({ color: washColor, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), washMaterial);
      quad.position.z = -1;
      washScene.add(quad);
    }
    // The lights light the second pass too: put on its layer once, the first time the wash is drawn.
    if (!lightsOn) {
      lightsOn = true;
      scene.traverse((object) => {
        if (object.isLight) object.layers.enable(WASH_LAYER);
      });
    }
    const autoClear = renderer.autoClear;
    const shadows = renderer.shadowMap.autoUpdate;
    const mask = camera.layers.mask;
    const background = scene.background;
    try {
      camera.layers.set(0);
      renderer.render(scene, camera);
      renderer.autoClear = false;
      washMaterial.opacity = wash;
      renderer.render(washScene, washCamera);
      renderer.clearDepth();
      // The row alone, on top: no sky drawn again, and the shadows of the first pass kept.
      scene.background = null;
      renderer.shadowMap.autoUpdate = false;
      camera.layers.set(WASH_LAYER);
      renderer.render(scene, camera);
    } finally {
      scene.background = background;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.autoClear = autoClear;
      camera.layers.mask = mask;
    }
    return true;
  }

  function dispose() {
    clear();
    if (washScene) {
      washScene.traverse((object) => object.geometry?.dispose?.());
      washMaterial.dispose();
      washScene = null;
    }
    if (ring.parent) ring.parent.remove(ring);
    ring.geometry.dispose();
    ringMaterial.dispose();
  }

  return {
    root,
    show,
    settle,
    select,
    feature,
    aside,
    clear,
    update,
    tags,
    pick,
    setWash,
    render,
    dispose,
    get count() {
      return people.length;
    },
    get active() {
      return people.length > 0;
    },
    get walking() {
      return people.some((entry) => entry.from && entry.t < 1);
    },
    get selected() {
      return selected;
    },
    get featured() {
      return featured;
    },
    // For the engines' state: who stands there, and whether each has its real model yet.
    state: () => people.map((entry) => ({ id: entry.figure.spec.id, upgraded: entry.figure.upgraded, shown: entry.shown })),
    figures: () => people.map((entry) => entry.figure),
  };
}
