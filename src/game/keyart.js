// The key art behind the main menu, in 3D: one quintessential mini golf hole on a small island, drawn with
// three.js and dressed with Polyfork models. It is a fourth small engine, beside the hole (engine.js), the
// town (town.js) and the map (world-map.js), and under the same rules: three.js is INJECTED, never imported
// (see cdn.js); Polyfork models are linked from the CDN, never copied; everything in the viewport is three.js.
//
// What stands where is data (keyart-layout.js). Nothing here is played: the ball rolls the hole by itself,
// over and over, and the citizens walk their rounds. React (KeyArtViewport.jsx) mounts it and tells it which
// part of the canvas the menu covers (`frame`), so the island is always composed in the part left clear.
//
// Every landmark has an understudy built from primitives, shown until its model arrives and kept if the CDN
// cannot be reached. A citizen's understudy is swapped out only once its model AND Polyfork's animation
// clips have arrived: a model without clips would stand about in a T-pose.
import { TIERS, readSessionTier, startTier } from "@/lib/graphics-tier";
import { KEYART } from "./keyart-layout";
import { citizenParams } from "./citizens";
import { loadAssetModule, loadHelperModule, spawnAsset } from "./polyfork";
import { createSpawnCache } from "./spawn-cache";
import { createSeededRng } from "./rng";
import { createRenderer, createSceneKit } from "./scene-kit";
import { createWeatherFx, sceneTint } from "./weather-fx";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

// The convex hull of [x, z] points, anticlockwise (Andrew's monotone chain).
export function convexHull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p[i]) <= 0) upper.pop();
    upper.push(p[i]);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

// How far a point is outside an anticlockwise convex hull; 0 inside it.
export function distanceToHull(hull, x, z) {
  let inside = true;
  let best = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const [ax, az] = hull[i];
    const [bx, bz] = hull[(i + 1) % hull.length];
    if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < 0) inside = false;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return inside ? 0 : best;
}

export function createKeyArtEngine({ THREE, container, layout = KEYART, today = {}, accessibility = {}, quality = "auto", frame = {}, handlers = {} }) {
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };
  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);

  const palette = {
    sky: highContrast ? "#f8fafc" : "#BAE6FD",
    sea: highContrast ? "#0369a1" : "#58C7DA",
    shallows: highContrast ? "#0ea5e9" : "#8FE3E0",
    sand: "#F8E9BF",
    grass: highContrast ? "#15803d" : "#B9E3A0",
    grassDark: highContrast ? "#166534" : "#A6D98A",
    paving: highContrast ? "#ffffff" : "#F6ECD2",
    pavingDark: highContrast ? "#0f172a" : "#E2D3AE",
    turf: highContrast ? "#166534" : "#12B886",
    water: "#6FD0C8",
    cream: "#FFF8E7",
    pop: "#F0527A",
    gold: "#FFC533",
    ink: "#1F1B4D",
    wood: "#D9A066",
  };

  let disposed = false;
  let paused = false;
  let rafId = 0;
  let elapsed = 0;
  let lastFrame = 0;
  const rng = createSeededRng("puttlandia|key-art");

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera, light
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  // How much to draw: the player's Graphics setting, or on "auto" the tier this visit has settled on, a phone
  // starting light (src/lib/graphics-tier.js). The world map is where it is measured.
  const tier = TIERS[startTier({ setting: quality, coarsePointer, sessionTier: typeof window !== "undefined" ? readSessionTier(window.sessionStorage) : null })];
  const lowEnd = tier.id === "light";

  const display = createRenderer(THREE, { antialias: tier.antialias, pixelRatio: tier.pixelRatio, shadows: !lowEnd, testid: "three-keyart-viewport" });
  const { renderer, canvas } = display;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  // Today's weather (today.weather, src/weather/weather.js): the first thing a player sees is today's sky.
  const weatherLook = today.weather?.look || null;
  const weatherTint = weatherLook && !highContrast ? sceneTint(weatherLook) : null;
  const skyColour = weatherTint && !weatherTint.fair ? weatherTint.top : palette.sky;
  scene.background = new THREE.Color(skyColour);
  // The sea runs out into the sky, so there is no hard horizon behind the wordmark.
  scene.fog = new THREE.Fog(skyColour, 70, 240);
  const camera = new THREE.PerspectiveCamera(layout.camera.fov, 1, 0.5, 500);

  scene.add(new THREE.HemisphereLight("#ffffff", palette.grass, (highContrast ? 1.9 : 1.55) * (weatherTint?.fill ?? 1)));
  const sun = new THREE.DirectionalLight("#fff4d6", 1.9 * (weatherTint?.sun ?? 1));
  const weatherFx = weatherLook ? createWeatherFx({ THREE, scene, look: weatherLook, coarsePointer, lowEnd, reducedMotion, size: 60, height: 24 }) : null;
  weatherFx?.placeRainbow(0, -70, 60, 0);
  sun.position.set(-16, 26, 15);
  sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : 2048, coarsePointer ? 1024 : 2048);
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24;
  sun.shadow.camera.bottom = -24;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ---------------------------------------------------------------------------------------------
  // Small tools: materials, meshes, paths and the ribbons drawn along them
  // ---------------------------------------------------------------------------------------------
  const { materials, standard, mesh, disposeTree } = createSceneKit(THREE, { roughness: 0.85 });
  // Repeated models are built once and copied (spawn-cache.js). People are built one by one.
  const shared = createSpawnCache({ holdStill: coarsePointer });
  // Something flat on the ground: a disc or a shape, lying down at height y.
  function flat(geometry, color, y, options = {}) {
    const m = mesh(geometry, standard(color, { side: THREE.DoubleSide, ...options }), { cast: false, receive: true });
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    return m;
  }

  // Evenly spaced points along a line of points.
  function resample(raw, step) {
    const out = [{ x: raw[0].x, z: raw[0].z }];
    let carry = 0;
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1];
      const b = raw[i];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 1e-6) continue;
      let t = step - carry;
      while (t <= d) {
        out.push({ x: a.x + ((b.x - a.x) * t) / d, z: a.z + ((b.z - a.z) * t) / d });
        t += step;
      }
      carry = d - (t - step);
    }
    const last = raw[raw.length - 1];
    const end = out[out.length - 1];
    if (Math.hypot(end.x - last.x, end.z - last.z) > 1e-3) out.push({ x: last.x, z: last.z });
    return out;
  }
  // Corner points joined by straights, with each corner rounded off.
  function roundedLine(corners, radius, step = 0.25) {
    const raw = [];
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      if (i === 0 || i === corners.length - 1) {
        raw.push({ x: p[0], z: p[1] });
        continue;
      }
      const a = corners[i - 1];
      const c = corners[i + 1];
      const inLen = Math.hypot(p[0] - a[0], p[1] - a[1]);
      const outLen = Math.hypot(c[0] - p[0], c[1] - p[1]);
      const r = Math.min(radius, inLen / 2, outLen / 2);
      const ax = p[0] - ((p[0] - a[0]) / inLen) * r;
      const az = p[1] - ((p[1] - a[1]) / inLen) * r;
      const cx = p[0] + ((c[0] - p[0]) / outLen) * r;
      const cz = p[1] + ((c[1] - p[1]) / outLen) * r;
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const u = 1 - t;
        raw.push({ x: u * u * ax + 2 * u * t * p[0] + t * t * cx, z: u * u * az + 2 * u * t * p[1] + t * t * cz });
      }
    }
    return resample(raw, step);
  }
  // Part of an ellipse (or a circle), `from` to `to` in degrees: 0 is east (+x), 90 is south (+z).
  function arc(cx, cz, rx, rz, from, to, step = 0.3) {
    const raw = [];
    const n = Math.max(8, Math.ceil(Math.abs(to - from) / 4));
    for (let i = 0; i <= n; i++) {
      const a = lerp(from, to, i / n) * DEG;
      raw.push({ x: cx + Math.cos(a) * rx, z: cz + Math.sin(a) * rz });
    }
    return resample(raw, step);
  }
  // A path knows its length and where (and which way) you are after walking `s` metres of it.
  function makePath(pts, closed = false) {
    const n = pts.length;
    const count = closed ? n : n - 1;
    const cum = [0];
    for (let i = 0; i < count; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      cum.push(cum[i] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const len = cum[count];
    function at(s, out = {}) {
      const d = closed ? ((s % len) + len) % len : clamp(s, 0, len);
      let lo = 0;
      let hi = count;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= d) lo = mid;
        else hi = mid;
      }
      const a = pts[lo];
      const b = pts[(lo + 1) % n];
      const seg = cum[lo + 1] - cum[lo] || 1;
      const t = (d - cum[lo]) / seg;
      out.x = a.x + (b.x - a.x) * t;
      out.z = a.z + (b.z - a.z) * t;
      out.tx = (b.x - a.x) / seg;
      out.tz = (b.z - a.z) / seg;
      return out;
    }
    return { pts, len, closed, at };
  }
  // A ribbon along a path, between two sideways offsets, from y0 up to y1 (flat if they are equal). `bucket`
  // sorts each stretch into one of several geometries, which is how the kerb gets its stripes.
  function ribbons(path, o1, o2, y0, y1, buckets = 1, bucket = () => 0) {
    const P = path.pts;
    const n = P.length;
    const count = path.closed ? n : n - 1;
    const positions = Array.from({ length: buckets }, () => []);
    const normalAt = (i) => {
      const a = path.closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)];
      const b = path.closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)];
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      const d = Math.hypot(tx, tz) || 1;
      return { x: -tz / d, z: tx / d };
    };
    let walked = 0;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % n;
      const e = normalAt(i);
      const f = normalAt(j);
      const pos = positions[bucket(walked, i)];
      walked += Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z);
      const a1 = [P[i].x + e.x * o1, P[i].z + e.z * o1];
      const a2 = [P[i].x + e.x * o2, P[i].z + e.z * o2];
      const b1 = [P[j].x + f.x * o1, P[j].z + f.z * o1];
      const b2 = [P[j].x + f.x * o2, P[j].z + f.z * o2];
      const quad = (p, q, r, s) => pos.push(...p, ...q, ...r, ...p, ...r, ...s);
      quad([a1[0], y1, a1[1]], [b1[0], y1, b1[1]], [b2[0], y1, b2[1]], [a2[0], y1, a2[1]]);
      if (y1 > y0) {
        quad([a1[0], y0, a1[1]], [b1[0], y0, b1[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]]);
        quad([a2[0], y1, a2[1]], [b2[0], y1, b2[1]], [b2[0], y0, b2[1]], [a2[0], y0, a2[1]]);
      }
    }
    return positions.map((pos) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    });
  }
  function ribbon(path, o1, o2, y0, y1, color, { cast = false } = {}) {
    const m = mesh(ribbons(path, o1, o2, y0, y1)[0], standard(color, { side: THREE.DoubleSide }), { cast, receive: true });
    world.add(m);
    return m;
  }
  function paved(path, width) {
    ribbon(path, -width / 2 - 0.12, width / 2 + 0.12, 0.024, 0.024, palette.pavingDark);
    ribbon(path, -width / 2, width / 2, 0.036, 0.036, palette.paving);
  }

  const world = new THREE.Group();
  scene.add(world);

  // ---------------------------------------------------------------------------------------------
  // The island and the sea
  // ---------------------------------------------------------------------------------------------
  const isle = layout.island;
  const BEACH_DROP = 1.6;
  // How high the ground is, this far from the middle: level lawn, then sand sloping under the sea.
  const groundAt = (x, z) => {
    const r = Math.hypot(x, z);
    return r <= isle.sand ? 0 : (-BEACH_DROP * (r - isle.sand)) / (isle.shore - isle.sand);
  };
  const waterline = isle.sand + ((isle.shore - isle.sand) * -isle.sea) / BEACH_DROP;

  const sea = mesh(new THREE.CircleGeometry(420, 64), standard(palette.sea, { roughness: 0.45, flatShading: false }), { cast: false, receive: false });
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = isle.sea;
  world.add(sea);
  {
    // The shallows: pale at the sand, fading out into the sea.
    const ring = new THREE.RingGeometry(waterline - 1, waterline + 7, 72, 1);
    const near = new THREE.Color(palette.shallows);
    const far = new THREE.Color(palette.sea);
    const colours = [];
    const at = ring.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const c = Math.hypot(at.getX(i), at.getY(i)) > waterline + 3 ? far : near;
      colours.push(c.r, c.g, c.b);
    }
    ring.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    const shallows = mesh(ring, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), { cast: false });
    shallows.rotation.x = -Math.PI / 2;
    shallows.position.y = isle.sea + 0.012;
    world.add(shallows);
  }
  const foam = flat(new THREE.RingGeometry(waterline - 0.15, waterline + 0.55, 72), "#ffffff", isle.sea + 0.024, { transparent: true, opacity: 0.85 });
  world.add(foam);

  const sandCone = mesh(new THREE.CylinderGeometry(isle.sand, isle.shore, BEACH_DROP, 72, 1, true), standard(palette.sand, { flatShading: false }), { cast: false, receive: true });
  sandCone.position.y = -BEACH_DROP / 2;
  world.add(sandCone);
  world.add(flat(new THREE.CircleGeometry(isle.sand, 72), palette.sand, -0.004, { flatShading: false }));
  const lawn = mesh(new THREE.CylinderGeometry(isle.lawn, isle.lawn + 0.25, 0.3, 72), standard(palette.grass, { flatShading: false }), { cast: false, receive: true });
  lawn.position.y = -0.14;
  world.add(lawn);
  // Mown patches, so the lawn is not one flat green.
  for (let i = 0; i < 16; i++) {
    const r = 1.2 + rng() * 1.6;
    const d = Math.sqrt(rng()) * (isle.lawn - r - 0.4);
    const a = rng() * TAU;
    const patch = flat(new THREE.CircleGeometry(r, 20), palette.grassDark, 0.014 + i * 0.0002, { transparent: true, opacity: 0.6 });
    patch.position.x = Math.cos(a) * d;
    patch.position.z = Math.sin(a) * d;
    world.add(patch);
  }
  // A short pier, for whoever is arriving.
  const pier = mesh(new THREE.BoxGeometry(layout.entrance.width, 0.16, 6.6), standard(palette.wood), { receive: true });
  pier.position.set(0, -0.12, layout.entrance.from + 3.4);
  world.add(pier);
  for (const [px, pz] of [[-0.9, 17.4], [0.9, 17.4], [-0.9, 19.6], [0.9, 19.6], [-0.9, 21.7], [0.9, 21.7]]) {
    const post = mesh(new THREE.CylinderGeometry(0.11, 0.11, 2, 6), standard("#B98250"));
    post.position.set(px, -0.9, pz);
    world.add(post);
  }

  // ---------------------------------------------------------------------------------------------
  // Paths
  // ---------------------------------------------------------------------------------------------
  const ringSpec = layout.ring;
  const pond = layout.pond;
  const bridge = layout.bridge;
  const bridgeHalf = bridge.width / 2;
  const prom = layout.promenade;

  paved(makePath(arc(ringSpec.x, ringSpec.z, ringSpec.rx, ringSpec.rz, 0, 360).slice(0, -1), true), ringSpec.width);
  paved(makePath([{ x: ringSpec.x - ringSpec.rx, z: ringSpec.z }, { x: bridge.x - bridgeHalf + 0.2, z: ringSpec.z }]), ringSpec.width * 0.85);
  paved(makePath([{ x: bridge.x + bridgeHalf - 0.2, z: ringSpec.z }, { x: ringSpec.x + ringSpec.rx, z: ringSpec.z }]), ringSpec.width * 0.85);
  paved(makePath([{ x: 0, z: layout.entrance.from }, { x: 0, z: ringSpec.z + ringSpec.rz }]), layout.entrance.width);
  paved(makePath(arc(0, 0, prom.radius, prom.radius, prom.from, prom.to)), prom.width);

  // Where a citizen can walk. Each route is a closed loop.
  const routes = {
    ring: makePath(arc(ringSpec.x, ringSpec.z, ringSpec.rx, ringSpec.rz, 0, 360).slice(0, -1), true),
    ringBack: makePath(arc(ringSpec.x, ringSpec.z, ringSpec.rx, ringSpec.rz, 360, 0).slice(0, -1), true),
    // Over the bridge heading east, then home round the front of the pond; and the other way round the back.
    crossFront: makePath(
      [...resample([{ x: ringSpec.x - ringSpec.rx, z: ringSpec.z }, { x: ringSpec.x + ringSpec.rx, z: ringSpec.z }], 0.3), ...arc(ringSpec.x, ringSpec.z, ringSpec.rx, ringSpec.rz, 0, 180).slice(1, -1)],
      true
    ),
    crossBack: makePath(
      [...resample([{ x: ringSpec.x + ringSpec.rx, z: ringSpec.z }, { x: ringSpec.x - ringSpec.rx, z: ringSpec.z }], 0.3), ...arc(ringSpec.x, ringSpec.z, ringSpec.rx, ringSpec.rz, 180, 360).slice(1, -1)],
      true
    ),
    // Out along the seaward side of the promenade, back along the landward side.
    promenade: makePath([...arc(0, 0, prom.radius + 0.33, prom.radius + 0.33, prom.from, prom.to), ...arc(0, 0, prom.radius - 0.33, prom.radius - 0.33, prom.to, prom.from)], true),
  };
  // A walker on the bridge climbs its arch.
  const walkHeight = (x, z) => {
    if (Math.abs(z - bridge.z) > 0.9) return 0;
    const u = (x - bridge.x) / (bridgeHalf * 0.94);
    return Math.abs(u) >= 1 ? 0 : bridge.deck * (1 - u * u);
  };

  // ---------------------------------------------------------------------------------------------
  // The pond
  // ---------------------------------------------------------------------------------------------
  const WATER_Y = 0.07;
  {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, pond.rx, pond.rz, 0, TAU);
    const water = flat(new THREE.ShapeGeometry(shape, 40), palette.water, WATER_Y, { roughness: 0.3, flatShading: false });
    water.position.x = pond.x;
    water.position.z = pond.z;
    world.add(water);
    const rim = makePath(arc(pond.x, pond.z, pond.rx + 0.12, pond.rz + 0.12, 0, 360).slice(0, -1), true);
    ribbon(rim, -0.17, 0.17, 0, 0.17, palette.cream, { cast: true });
  }

  // ---------------------------------------------------------------------------------------------
  // The hole
  // ---------------------------------------------------------------------------------------------
  const laneSpec = layout.lane;
  const lanePath = makePath(roundedLine(laneSpec.points, laneSpec.corner, 0.25));
  const tee = { x: laneSpec.points[0][0], z: laneSpec.points[0][1] };
  const cup = { x: laneSpec.points[laneSpec.points.length - 1][0], z: laneSpec.points[laneSpec.points.length - 1][1] };
  const TURF_Y = 0.06;
  {
    const half = laneSpec.halfWidth;
    ribbon(lanePath, -half, half, TURF_Y, TURF_Y, palette.turf);
    // The tee end is rounded off, and the cup sits in a round green.
    for (const [at, r, y] of [[tee, half, TURF_Y + 0.002], [cup, laneSpec.green, TURF_Y + 0.004]]) {
      const disc = flat(new THREE.CircleGeometry(r, 36), palette.turf, y);
      disc.position.x = at.x;
      disc.position.z = at.z;
      world.add(disc);
    }
    // The kerb: candy striped, as tradition demands. Along both sides, round the back of the tee, and round
    // the green from one side of the lane to the other.
    const first = lanePath.at(0);
    const last = lanePath.at(lanePath.len);
    const join = Math.sqrt(laneSpec.green * laneSpec.green - half * half); // where the lane meets the green
    const sideEnd = lanePath.at(lanePath.len - join);
    const sides = makePath([...lanePath.pts.slice(0, Math.floor((lanePath.len - join) / 0.25)), { x: sideEnd.x, z: sideEnd.z }]);
    const teeHeading = Math.atan2(first.tz, first.tx) / DEG;
    const cupHeading = Math.atan2(last.tz, last.tx) / DEG;
    const open = Math.asin(half / laneSpec.green) / DEG;
    const kerbs = [
      [sides, half + 0.02, half + 0.3],
      [sides, -half - 0.3, -half - 0.02],
      [makePath(arc(tee.x, tee.z, half + 0.16, half + 0.16, teeHeading + 90, teeHeading + 270, 0.2)), -0.14, 0.14],
      [makePath(arc(cup.x, cup.z, laneSpec.green + 0.16, laneSpec.green + 0.16, cupHeading + 180 + open, cupHeading + 540 - open, 0.2)), -0.14, 0.14],
    ];
    for (const [path, o1, o2] of kerbs) {
      const [a, b] = ribbons(path, o1, o2, 0, 0.3, 2, (walked) => Math.floor(walked / laneSpec.stripe) % 2);
      world.add(mesh(a, standard(palette.cream, { side: THREE.DoubleSide }), { receive: true }));
      world.add(mesh(b, standard(palette.pop, { side: THREE.DoubleSide }), { receive: true }));
    }
    // Tee mat and cup.
    const mat = flat(new THREE.CircleGeometry(0.5, 24), palette.ink, TURF_Y + 0.012);
    mat.position.x = tee.x;
    mat.position.z = tee.z;
    const hole = flat(new THREE.CircleGeometry(0.3, 24), palette.ink, TURF_Y + 0.012);
    hole.position.x = cup.x;
    hole.position.z = cup.z;
    world.add(mat, hole);
  }

  // ---------------------------------------------------------------------------------------------
  // Models: an understudy now, the Polyfork model when it arrives
  // ---------------------------------------------------------------------------------------------
  const tickers = []; // model.userData.tick, for models that animate themselves
  const motions = []; // { holder, model, spec, base } for spin / rock / bob / drift / sail
  const pops = []; // models easing in
  const placed = []; // every entry place() has made, for mergeStatic
  let wanted = 0;
  let arrived = 0;
  function settle() {
    arrived++;
    emit("assets", wanted ? arrived / wanted : 1);
  }

  function understudy(look) {
    if (!look) return null;
    const g = new THREE.Group();
    if (look.tree) {
      const trunk = mesh(new THREE.CylinderGeometry(0.16, 0.22, look.h * 0.5, 6), standard("#8A5A3C"));
      trunk.position.y = look.h * 0.25;
      const crown = mesh(new THREE.IcosahedronGeometry(look.h * 0.3, 0), standard(look.color));
      crown.position.y = look.h * 0.7;
      g.add(trunk, crown);
      return g;
    }
    const bodyH = look.top ? look.h * 0.72 : look.h;
    const body = mesh(new THREE.BoxGeometry(look.w, bodyH, look.d), standard(look.color));
    body.position.y = bodyH / 2;
    g.add(body);
    if (look.top) {
      const roof = mesh(new THREE.ConeGeometry(Math.max(look.w, look.d) * 0.62, look.h * 0.28, 4), standard(look.top));
      roof.position.y = bodyH + look.h * 0.14;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    return g;
  }

  function fitModel(model, spec) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    let scale = spec.scale || 1;
    // A hung piece keeps Polyfork's own size and height: its ends are made to meet another model (see `hung`).
    if (!spec.hung && spec.height) scale = spec.height / Math.max(size.y, 1e-4);
    else if (!spec.hung && spec.width) scale = spec.width / Math.max(size.x, size.z, 1e-4);
    model.scale.setScalar(scale);
    if (!spec.hung && Math.abs(box.min.y) > 0.02) model.position.y = -box.min.y * scale;
    model.traverse((node) => {
      if (!node.isMesh) return;
      // Glass casts no shadow (and the depth material Polyfork gives its glazing is one the shadow pass rejects).
      const glass = (Array.isArray(node.material) ? node.material : [node.material]).some((m) => m && m.transparent);
      node.castShadow = !spec.noShadow && !glass;
      node.receiveShadow = false;
    });
    return scale;
  }

  // Bushes and flowers strewn over the lawn ({ holder, r }). They are placed before any model has loaded, kept
  // clear of each prop by a rough radius; once a prop's real model is in, any that stand inside its footprint
  // (everything of it below knee height, seen from above) are hidden.
  const strewn = [];
  const FOOTPRINT_Y = 1;
  function clearUnder(model) {
    if (!strewn.length) return;
    world.updateMatrixWorld(true);
    const toWorld = new THREE.Matrix4().copy(world.matrixWorld).invert();
    const v = new THREE.Vector3();
    const points = [];
    model.traverse((node) => {
      const pos = node.isMesh && node.geometry && node.geometry.attributes.position;
      if (!pos) return;
      const m = new THREE.Matrix4().multiplyMatrices(toWorld, node.matrixWorld);
      const step = Math.max(1, Math.floor(pos.count / 3000));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        if (v.y < FOOTPRINT_Y) points.push([v.x, v.z]);
      }
    });
    const hull = convexHull(points);
    if (hull.length < 3) return;
    for (const item of strewn) {
      if (item.holder.visible && distanceToHull(hull, item.holder.position.x, item.holder.position.z) < item.r) item.holder.visible = false;
    }
  }

  // Once every model has arrived and finished easing in, everything that stands still is merged into a few draws
  // with Polyfork's merge helper, as Puttington does (src/game/town/merge.js): the island was 368 draws a frame on a
  // phone (docs/mobile-performance.md). What moves (spins, rocks, bobs, drifts, sails, turns) stays a model of its
  // own; so does what sways by itself, except on a phone, where it holds still and is merged with the rest. If the
  // helper cannot be had, nothing changes: the models are drawn one by one.
  let mergeTried = false;
  let mergedCount = 0;
  async function mergeStatic() {
    try {
      const helper = await loadHelperModule("merge.mjs");
      if (disposed || !helper || typeof helper.mergeAssets !== "function") return;
      const list = placed.filter((entry) => {
        if (!entry.model || !entry.holder.visible || !entry.holder.parent) return false;
        // `keep`: moved by the scene itself (the cheering gnomes, the crown, the flag that shivers on a putt).
        if (entry.keep || motions.includes(entry) || entry.spinNode || entry.rockNode) return false;
        return coarsePointer || typeof entry.model.userData.tick !== "function";
      });
      if (list.length < 2) return;
      world.updateMatrixWorld(true);
      const result = helper.mergeAssets(
        list.map((entry) => entry.holder),
        { keepDynamic: true }
      );
      const group = result && result.merged;
      if (!group || disposed) return;
      group.traverse((node) => {
        if (!node.isMesh) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        // As fitModel does: glass casts no shadow; nothing here receives one (the ground does).
        node.castShadow = !lowEnd && !materials.some((m) => m && m.transparent);
        node.receiveShadow = false;
      });
      group.name = "merged-static";
      scene.add(group);
      for (const part of result.dynamic || []) scene.add(part);
      for (const entry of list) {
        const tick = entry.model.userData.tick;
        if (typeof tick === "function") {
          const at = tickers.indexOf(tick);
          if (at >= 0) tickers.splice(at, 1);
        }
        entry.holder.parent?.remove(entry.holder);
        disposeTree(entry.holder, { withMaterials: false });
        entry.model = null;
      }
      mergedCount = list.length;
    } catch (err) {
      console.warn("[puttlandia] Key art could not merge its models; drawing them one by one.", err);
    }
  }

  // Puts one thing in the world. Returns its holder at once; the model joins it when it has loaded.
  function place(spec, { onModel } = {}) {
    // Anything with a `tint` takes today's province colours for those knobs.
    if (spec.tint && today.colours) {
      const params = { ...spec.params };
      for (const knob of Object.keys(spec.tint)) if (today.colours[spec.tint[knob]]) params[knob] = today.colours[spec.tint[knob]];
      spec = { ...spec, params };
    }
    const holder = new THREE.Group();
    const y = spec.shore ? groundAt(spec.x, spec.z) : spec.afloat ? WATER_Y : spec.y || 0;
    holder.position.set(spec.x || 0, y, spec.z || 0);
    holder.rotation.y = (spec.ry || 0) * DEG;
    world.add(holder);
    const stand = understudy(spec.standIn);
    if (stand) holder.add(stand);
    const entry = { holder, spec, model: null, base: holder.position.clone(), spinNode: null, rockNode: null };
    placed.push(entry);
    if (spec.bob || spec.drift || spec.sail || spec.turn) motions.push(entry);
    wanted++;
    loadAssetModule(spec.asset)
      .then((mod) => {
        if (disposed || !mod) return;
        const model = shared.spawn(mod, spec.params);
        if (!model) return;
        fitModel(model, spec);
        if (stand) {
          holder.remove(stand);
          disposeTree(stand, { withMaterials: false });
        }
        holder.add(model);
        entry.model = model;
        if (spec.clears) clearUnder(model);
        if (typeof model.userData.tick === "function") tickers.push(model.userData.tick);
        if (spec.spin) entry.spinNode = model.getObjectByName(spec.spin.part) || null;
        if (spec.rock) entry.rockNode = model.getObjectByName(spec.rock.part) || null;
        if ((entry.spinNode || entry.rockNode) && !motions.includes(entry)) motions.push(entry);
        if (!reducedMotion && !spec.noPop) {
          const full = model.scale.x;
          model.scale.setScalar(full * 0.01);
          pops.push({ model, full, born: elapsed });
        }
        if (onModel) onModel(model, entry);
      })
      .catch((err) => console.warn(`[puttlandia] Key art keeps its stand-in for "${spec.asset}".`, err))
      .finally(settle);
    return entry;
  }

  // The windmill, on its plinth with the tunnel through it.
  {
    const w = layout.windmill;
    const p = w.plinth;
    const plinth = new THREE.Group();
    plinth.position.set(w.x, 0, w.z);
    const block = mesh(new THREE.BoxGeometry(p.w, p.h, p.d), standard(palette.cream), { receive: true });
    block.position.y = p.h / 2;
    const cap = mesh(new THREE.BoxGeometry(p.w + 0.24, 0.12, p.d + 0.24), standard(palette.gold));
    cap.position.y = p.h + 0.06;
    plinth.add(block, cap);
    const mouth = new THREE.Shape();
    mouth.moveTo(-0.62, 0);
    mouth.lineTo(0.62, 0);
    mouth.lineTo(0.62, 0.3);
    mouth.absarc(0, 0.3, 0.62, 0, Math.PI, false);
    mouth.lineTo(-0.62, 0);
    for (const side of [-1, 1]) {
      const dark = mesh(new THREE.ShapeGeometry(mouth, 12), standard(palette.ink, { side: THREE.DoubleSide }), { cast: false });
      dark.rotation.y = (side * Math.PI) / 2;
      dark.position.set(side * (p.w / 2 + 0.012), TURF_Y, 0);
      plinth.add(dark);
    }
    world.add(plinth);
    place({ ...w, y: p.h + 0.12 });
  }

  place(bridge);
  // Whoever is marked `cheer` hops when a putt drops.
  const cheerers = [];
  for (const spec of layout.props) {
    const entry = place(spec.afloat || spec.hung ? spec : { ...spec, clears: true });
    if (spec.cheer) {
      entry.keep = true;
      cheerers.push(entry);
    }
  }
  for (const spec of layout.sky) place({ ...spec, noShadow: true, noPop: true });

  // The daily touch: what today's hole lends the island (see `daily` in keyart-layout.js).
  {
    const daily = layout.daily;
    const shown = daily.events[today.event] || null;
    for (const slot of daily.slots) {
      const kind = shown && daily.models[shown].lane ? shown : slot.usual;
      const model = daily.models[kind];
      place({ asset: model.asset, params: model.params, x: slot.x, z: slot.z, ry: slot.ry, height: model.lane });
    }
    if (shown) {
      const ex = daily.exhibit;
      const model = daily.models[shown];
      const band = (today.colours && today.colours.wall) || palette.pop;
      for (const [r, y, colour] of [[ex.plaza + 0.12, 0.04, palette.pavingDark], [ex.plaza, 0.046, palette.paving]]) {
        const disc = flat(new THREE.CircleGeometry(r, 40), colour, y);
        disc.position.x = ex.x;
        disc.position.z = ex.z;
        world.add(disc);
      }
      const h = ex.plinth.height;
      const r = ex.plinth.radius;
      const parts = [
        [r * 1.08, r * 1.14, h * 0.3, h * 0.15, palette.cream],
        [r, r, h * 0.45, h * 0.525, band],
        [r * 1.1, r * 1.04, h * 0.25, h * 0.875, palette.gold],
      ];
      for (const [top, bottom, tall, y, colour] of parts) {
        const drum = mesh(new THREE.CylinderGeometry(top, bottom, tall, 20), standard(colour), { receive: true });
        drum.position.set(ex.x, y, ex.z);
        world.add(drum);
      }
      place({ asset: model.asset, params: model.params, x: ex.x, z: ex.z, y: h, height: model.show, spin: model.spin, turn: reducedMotion ? 0 : ex.turn });
    }
  }

  // The fence round the lawn, a run at a time, leaving the gaps.
  {
    const f = layout.fence;
    const n = Math.round((TAU * f.radius) / f.piece);
    for (let i = 0; i < n; i++) {
      const deg = ((i + 0.5) / n) * 360;
      if (f.gaps.some(([from, to]) => deg > from && deg < to)) continue;
      const a = deg * DEG;
      place({ asset: f.asset, x: Math.cos(a) * f.radius, z: Math.sin(a) * f.radius, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) / DEG, params: f.params, noPop: true });
    }
  }

  // Bushes and flowers, strewn wherever there is room.
  {
    const taken = [];
    const keep = (x, z, r) => taken.push({ x, z, r });
    const alongPath = (path, r) => {
      for (let i = 0; i < path.pts.length; i += 2) keep(path.pts[i].x, path.pts[i].z, r);
    };
    alongPath(lanePath, laneSpec.halfWidth + 0.7);
    alongPath(routes.ring, ringSpec.width / 2 + 0.4);
    alongPath(routes.crossFront, ringSpec.width / 2 + 0.4);
    alongPath(routes.promenade, prom.width / 2 + 0.5);
    for (let z = ringSpec.z + ringSpec.rz; z < layout.entrance.from; z += 1) keep(0, z, layout.entrance.width / 2 + 0.5);
    keep(pond.x, pond.z, Math.max(pond.rx, pond.rz) + 0.4);
    keep(cup.x, cup.z, laneSpec.green + 0.7);
    keep(layout.windmill.x, layout.windmill.z, 2.8);
    keep(layout.daily.exhibit.x, layout.daily.exhibit.z, layout.daily.exhibit.plaza + 0.5);
    for (const slot of layout.daily.slots) keep(slot.x, slot.z, 1.1);
    for (const spec of layout.props) if (!spec.shore && !spec.afloat) keep(spec.x, spec.z, Math.max(1.1, ((spec.width || spec.standIn?.w || 1.6) / 2) * 1.2));
    for (const who of layout.citizens) if (who.x !== undefined) keep(who.x, who.z, 0.9);
    for (const item of layout.scatter) {
      let made = 0;
      for (let tries = 0; tries < item.count * 40 && made < item.count; tries++) {
        const d = Math.sqrt(rng()) * (isle.lawn - 1.2);
        const a = rng() * TAU;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + item.clear * 0.5)) continue;
        keep(x, z, item.clear);
        const variant = item.variants ? item.variants[made % item.variants.length] : undefined;
        const bit = place({ asset: item.asset, x, z, ry: rng() * 360, height: item.height * (0.85 + rng() * 0.3), params: variant, noPop: true });
        strewn.push({ holder: bit.holder, r: item.clear * 0.4 });
        made++;
      }
    }
  }

  // The pin, and the crown a hole in one earns.
  let flagPole = null;
  // Placed with a handle on part of its model: the scene moves that part, so it is never merged (mergeStatic).
  place({ ...layout.flag, x: cup.x, z: cup.z }, { onModel: (model) => (flagPole = model.getObjectByName(layout.flag.flex) || null) }).keep = true;
  const CROWN_Y = layout.flag.height + 0.7;
  const crown = place({ ...layout.crown, x: cup.x, z: cup.z, y: CROWN_Y, noPop: true, noShadow: true });
  crown.keep = true;
  crown.holder.visible = false;

  // ---------------------------------------------------------------------------------------------
  // Citizens
  // ---------------------------------------------------------------------------------------------
  const SHIRTS = ["#F0527A", "#12B886", "#FFC533", "#5B8DEF", "#B9A6FF", "#F07B1F", "#2CC5B4"];
  const citizens = [];
  const crowd = lowEnd ? layout.citizens.filter((_, i) => i % 2 === 0) : layout.citizens;
  crowd.forEach((spec, index) => {
    const root = new THREE.Group();
    // A little larger than life, so a citizen is still a citizen on a phone.
    root.scale.setScalar(layout.citizenScale || 1);
    world.add(root);
    // The understudy: a peg person.
    const peg = new THREE.Group();
    const body = mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.15, 8), standard(SHIRTS[index % SHIRTS.length]));
    body.position.y = 0.6;
    const head = mesh(new THREE.SphereGeometry(0.2, 10, 8), standard("#E0A97C"));
    head.position.y = 1.42;
    peg.add(body, head);
    root.add(peg);

    const route = spec.route ? routes[spec.route] : null;
    const who = { spec, root, route, anim: null, s: 0, speed: spec.route && !reducedMotion ? spec.speed || 1.3 : 0, sample: {} };
    if (route) who.s = (spec.at || 0) * route.len - (spec.behind || 0);
    else {
      root.position.set(spec.x, spec.shore ? groundAt(spec.x, spec.z) : 0, spec.z);
      root.rotation.y = (spec.ry || 0) * DEG;
    }
    citizens.push(who);

    wanted++;
    Promise.all([loadAssetModule(spec.asset), loadHelperModule("clips.mjs")])
      .then(async ([mod, clips]) => {
        if (disposed || !mod || !clips || typeof clips.animate !== "function") return;
        const model = spawnAsset(mod, { ...citizenParams(spec.asset), ...spec.params });
        if (!model) return;
        const anim = await clips.animate(model);
        if (disposed || !anim || typeof anim.update !== "function") {
          disposeTree(model);
          return;
        }
        fitModel(model, {});
        root.remove(peg);
        disposeTree(peg, { withMaterials: false });
        root.add(model);
        who.anim = anim;
        // Start each walker somewhere different in their stride, so a tour group is not a drill team.
        if (typeof anim.locomotion === "function") anim.locomotion(who.speed);
        anim.update(index * 0.37);
      })
      .catch((err) => console.warn(`[puttlandia] Citizen "${spec.asset}" keeps its stand-in.`, err))
      .finally(settle);
  });

  function updateCitizens(dt) {
    for (const who of citizens) {
      if (who.route) {
        who.s += who.speed * dt;
        const at = who.route.at(who.s, who.sample);
        const side = who.spec.lane || 0;
        const x = at.x - at.tz * side;
        const z = at.z + at.tx * side;
        who.root.position.set(x, walkHeight(x, z), z);
        // Turn towards the way we are going, the short way round.
        const want = Math.atan2(at.tx, at.tz);
        let diff = want - who.root.rotation.y;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        who.root.rotation.y += reducedMotion || !elapsed ? diff : diff * Math.min(1, dt * 8);
      }
      if (who.anim) {
        try {
          if (typeof who.anim.locomotion === "function") who.anim.locomotion(who.speed);
          who.anim.update(dt);
        } catch (err) {
          console.warn("[puttlandia] Citizen animation stopped.", err);
          who.anim = null;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The ball: putted from the tee, through everything, into the cup. Then again.
  // ---------------------------------------------------------------------------------------------
  const ballSpec = layout.ball;
  const ball = mesh(new THREE.SphereGeometry(ballSpec.radius, 18, 12), standard("#ffffff", { flatShading: false, roughness: 0.35, emissive: "#ffffff", emissiveIntensity: 0.18 }));
  world.add(ball);
  const ballAt = {};
  let ballClock = reducedMotion ? 0 : -1.2; // a moment to take the scene in before the first putt
  let cheering = -1; // seconds since the ball dropped, or -1

  const CONFETTI = 42;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
  confetti.visible = false;
  confetti.frustumCulled = false;
  const confettiBits = [];
  const confettiColours = [palette.pop, palette.gold, palette.turf, palette.cream, "#5B8DEF"];
  for (let i = 0; i < CONFETTI; i++) {
    confetti.setColorAt(i, new THREE.Color(confettiColours[i % confettiColours.length]));
    const a = rng() * TAU;
    const out = 0.8 + rng() * 2.2;
    confettiBits.push({ vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: 4.5 + rng() * 3.5, spin: 4 + rng() * 9, tilt: rng() * TAU });
  }
  world.add(confetti);
  const dummy = new THREE.Object3D();

  function ballHeight(x, z) {
    let y = TURF_Y + ballSpec.radius;
    for (const bump of layout.bumps) {
      const d = Math.hypot(x - bump.x, z - bump.z) / bump.radius;
      if (d < 1) y += bump.height * (1 - d * d) * (1 - d * d);
    }
    return y;
  }

  function updateBall(dt) {
    if (reducedMotion) {
      // Calm camera: the ball waits on the tee.
      ball.position.set(tee.x, ballHeight(tee.x, tee.z), tee.z);
      return;
    }
    ballClock += dt;
    const T = ballSpec.seconds;
    if (ballClock < 0) {
      // On the tee, popping into place.
      const grow = clamp((ballClock + 1.2) / 0.3, 0, 1);
      ball.visible = true;
      ball.scale.setScalar(easeOutBack(grow));
      ball.position.set(tee.x, ballHeight(tee.x, tee.z), tee.z);
    } else if (ballClock < T) {
      // Rolling: quick off the putter, slowing all the way to the cup.
      const u = ballClock / T;
      const s = lanePath.len * (0.25 * u + 0.75 * (1 - (1 - u) * (1 - u)));
      lanePath.at(s, ballAt);
      ball.scale.setScalar(1);
      ball.position.set(ballAt.x, ballHeight(ballAt.x, ballAt.z), ballAt.z);
      ball.visible = !layout.tunnels.some((t) => Math.hypot(ballAt.x - t.x, ballAt.z - t.z) < t.radius);
    } else if (ballClock < T + 0.28) {
      // Dropping.
      const d = (ballClock - T) / 0.28;
      ball.visible = true;
      ball.scale.setScalar(1 - d * 0.7);
      ball.position.set(cup.x, ballHeight(cup.x, cup.z) - d * 0.34, cup.z);
      if (cheering < 0) cheering = 0;
    } else {
      ball.visible = false;
      if (ballClock > T + ballSpec.rest) ballClock = -1.2;
    }

    // The hole celebrates: confetti, the pin shivers, the crown appears, the officials are briefly pleased.
    if (cheering >= 0) {
      cheering += dt;
      const c = cheering;
      confetti.visible = c < 1.9;
      if (confetti.visible) {
        for (let i = 0; i < CONFETTI; i++) {
          const bit = confettiBits[i];
          dummy.position.set(cup.x + bit.vx * c, 0.4 + bit.vy * c - 4.9 * c * c, cup.z + bit.vz * c);
          dummy.rotation.set(bit.tilt + c * bit.spin, c * bit.spin * 0.7, bit.tilt);
          dummy.scale.setScalar(dummy.position.y < 0.05 ? 0 : 1);
          dummy.updateMatrix();
          confetti.setMatrixAt(i, dummy.matrix);
        }
        confetti.instanceMatrix.needsUpdate = true;
      }
      if (flagPole) flagPole.rotation.x = Math.sin(c * 16) * 0.22 * Math.exp(-c * 2.4);
      const show = c < 0.35 ? easeOutBack(c / 0.35) : c > 2.5 ? Math.max(0, 1 - (c - 2.5) / 0.3) : 1;
      crown.holder.visible = show > 0.01;
      crown.holder.scale.setScalar(Math.max(show, 0.01));
      crown.holder.rotation.y = c * 2.2;
      crown.holder.position.y = CROWN_Y + Math.sin(c * 3) * 0.08;
      for (let i = 0; i < cheerers.length; i++) {
        cheerers[i].holder.position.y = cheerers[i].base.y + Math.abs(Math.sin(c * 8 + i * 0.9)) * 0.28 * Math.max(0, 1 - c / 2.2);
      }
      if (c > 2.8) {
        cheering = -1;
        crown.holder.visible = false;
        if (flagPole) flagPole.rotation.x = 0;
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Motion: sails, pinwheels, clocks, things afloat, balloons, the ship
  // ---------------------------------------------------------------------------------------------
  function updateMotion(t, dt) {
    for (const tick of tickers) {
      try {
        tick(t);
      } catch {
        // A model that cannot animate itself stands still.
      }
    }
    for (const entry of motions) {
      const { spec, holder, base } = entry;
      if (entry.spinNode) entry.spinNode.rotation[spec.spin.axis] += spec.spin.speed * dt;
      if (entry.rockNode) entry.rockNode.rotation[spec.rock.axis] = Math.sin(t * spec.rock.speed) * spec.rock.degrees * DEG;
      if (spec.turn) holder.rotation.y += spec.turn * dt;
      let x = base.x;
      let y = base.y;
      let z = base.z;
      if (spec.sail) {
        const a = spec.sail.from * DEG + t * spec.sail.speed;
        x = Math.cos(a) * spec.sail.radius;
        z = Math.sin(a) * spec.sail.radius;
        y = isle.sea - 0.25;
        holder.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
        holder.rotation.z = Math.sin(t * 0.7) * 0.03;
      }
      if (spec.drift) {
        x += Math.cos(t * spec.drift.speed + base.x) * spec.drift.radius;
        z += Math.sin(t * spec.drift.speed + base.x) * spec.drift.radius;
      }
      if (spec.bob) y += Math.sin(t * spec.bob.speed + base.x * 1.7) * spec.bob.amp;
      if (spec.bob || spec.drift || spec.sail) holder.position.set(x, y, z);
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const pop = pops[i];
      const u = clamp((elapsed - pop.born) / 0.5, 0, 1);
      pop.model.scale.setScalar(pop.full * Math.max(0.01, easeOutBack(u)));
      if (u >= 1) pops.splice(i, 1);
    }
    const wash = 1 + Math.sin(t * 0.9) * 0.012;
    foam.scale.set(wash, wash, 1);
    foam.material.opacity = 0.7 + Math.sin(t * 0.9) * 0.18;
  }

  // ---------------------------------------------------------------------------------------------
  // Camera: the island composed in whatever part of the canvas the menu leaves clear
  // ---------------------------------------------------------------------------------------------
  const cam = layout.camera;
  const target = new THREE.Vector3(cam.target[0], cam.target[1], cam.target[2]);
  let clear = { top: 0, right: 0, bottom: 0, left: 0, ...frame };
  let distance = 60;
  let nudge = 0; // degrees the player has dragged the island round
  let dragging = null;

  function compose() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    const clearW = Math.max(0.2, 1 - clear.left - clear.right);
    const clearH = Math.max(0.2, 1 - clear.top - clear.bottom);
    const tanV = Math.tan((cam.fov * DEG) / 2);
    const el = cam.elevation * DEG;
    // Far enough back that the island fits the clear part, across and up and down.
    // A phone crops to the lawn so things stay large; a wide screen has room for the beach as well.
    const fit = cam.fitRadiusWide && clearW * width >= cam.wideFrom ? cam.fitRadiusWide : cam.fitRadius;
    const across = fit / (tanV * ((clearW * width) / height));
    const tall = (fit * Math.sin(el) + (cam.fitHeight * Math.cos(el)) / 2) / (tanV * clearH);
    distance = Math.max(across, tall);
    // The haze starts behind the island, however far back the camera has had to stand.
    scene.fog.near = (distance + 55) * (weatherTint ? Math.max(weatherTint.fogScale, 0.55) : 1);
    scene.fog.far = (distance + 320) * (weatherTint ? Math.max(weatherTint.fogScale, 0.6) : 1);
    camera.aspect = width / height;
    // Slide the picture so the island sits in the middle of the clear part.
    const cx = width * (clear.left + clearW / 2);
    const cy = height * (clear.top + clearH / 2);
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
    camera.updateProjectionMatrix();
  }

  function updateCamera(t, dt) {
    if (!dragging) nudge *= Math.exp(-dt * 0.5);
    const sway = reducedMotion ? 0 : Math.sin((t / cam.period) * TAU) * cam.sway;
    const az = (cam.azimuth + sway + nudge) * DEG;
    const el = cam.elevation * DEG;
    // Arrive from a little further off.
    const settleIn = reducedMotion ? 1 : 1 - Math.pow(1 - clamp(t / 2.6, 0, 1), 3);
    const d = distance * lerp(1.22, 1, settleIn);
    camera.position.set(target.x + Math.sin(az) * Math.cos(el) * d, target.y + Math.sin(el) * d, target.z + Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(target);
  }

  // A drag turns the island a little; let go and it drifts back.
  const onDown = (e) => {
    dragging = { x: e.clientX, nudge };
  };
  const onMove = (e) => {
    if (dragging) nudge = clamp(dragging.nudge - (e.clientX - dragging.x) * 0.18, -38, 38);
  };
  const onUp = () => {
    dragging = null;
  };
  if (!reducedMotion) {
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // ---------------------------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------------------------
  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(compose) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", compose);
  compose();

  let ready = false;
  function frameLoop(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(frameLoop);
    const dt = Math.min(0.05, lastFrame ? (now - lastFrame) / 1000 : 0);
    lastFrame = now;
    if (paused) return;
    elapsed += dt;
    updateCitizens(dt);
    updateBall(dt);
    updateMotion(reducedMotion ? 0 : elapsed, reducedMotion ? 0 : dt);
    weatherFx?.update(dt, { x: 0, z: 0 });
    updateCamera(elapsed, dt);
    renderer.render(scene, camera);
    if (!mergeTried && wanted && arrived >= wanted && !pops.length) {
      mergeTried = true;
      mergeStatic();
    }
    if (!ready) {
      ready = true;
      emit("ready");
    }
  }
  rafId = requestAnimationFrame(frameLoop);

  const onVisibility = () => {
    paused = document.hidden;
    lastFrame = 0;
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    canvas,
    // Tell the engine which part of the canvas the menu covers, as fractions of its width and height.
    setFrame(next) {
      clear = { top: 0, right: 0, bottom: 0, left: 0, ...next };
      compose();
    },
    setPaused(value) {
      paused = Boolean(value);
      lastFrame = 0;
    },
    getState: () => ({ elapsed, wanted, arrived, citizens: citizens.length, walking: citizens.filter((c) => c.anim).length, distance, merged: mergedCount }),
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      weatherFx?.dispose();
      document.removeEventListener("visibilitychange", onVisibility);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", compose);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      disposeTree(scene);
      for (const material of materials.values()) material.dispose();
      display.release();
    },
  };
}
