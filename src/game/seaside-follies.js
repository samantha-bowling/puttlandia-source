// Oversized seaside follies drawn from primitives: the giant flamingo float, the parasols and the beach ball
// that make Pink-Beak Atoll silly (docs/province-lookdev.md). Shared by the walkable district
// (src/game/district/ground.js) and the Atoll's miniature on the map (src/game/overworld/roadside.js), so
// both views draw the very same shapes. No Polyfork model: nothing to load, nothing that can fail, and
// nothing the district-vs-map model rule could clash over. three.js is injected, never imported.
//
// `kit` is a scene kit ({ standard, mesh }). Every builder returns a group standing on y = 0, its front +Z.

const TAU = Math.PI * 2;

// A pool float shaped like a flamingo: a pink ring, a curving neck, a head and a black-tipped beak.
// About 3.6 * scale tall and 4.6 * scale across.
export function flamingoFloat(THREE, kit, { scale = 1, pink = "#FF8FB1", beak = "#FFF8E7", tip = "#1e1b4b" } = {}) {
  const { standard, mesh } = kit;
  const s = scale;
  const g = new THREE.Group();
  const body = standard(pink);
  const ring = mesh(new THREE.TorusGeometry(1.7 * s, 0.6 * s, 10, 24), body);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.35 * s;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.7 * s, 1.6 * s),
    new THREE.Vector3(0, 2.1 * s, 2.05 * s),
    new THREE.Vector3(0, 3.0 * s, 1.5 * s),
  ]);
  const neck = mesh(new THREE.TubeGeometry(curve, 10, 0.3 * s, 8, false), body);
  const head = mesh(new THREE.SphereGeometry(0.55 * s, 12, 10), body);
  head.position.set(0, 3.15 * s, 1.25 * s);
  const bill = mesh(new THREE.ConeGeometry(0.22 * s, 0.75 * s, 8), standard(beak));
  bill.rotation.x = Math.PI * 0.62;
  bill.position.set(0, 2.95 * s, 1.85 * s);
  const billTip = mesh(new THREE.ConeGeometry(0.12 * s, 0.3 * s, 8), standard(tip), { cast: false });
  billTip.rotation.x = Math.PI * 0.62;
  billTip.position.set(0, 2.72 * s, 2.15 * s);
  g.add(ring, neck, head, bill, billTip);
  return g;
}

// A beach parasol: a pole, a canopy, a fringe and a knob on top. `height` metres tall; the canopy is half
// that across.
export function parasol(THREE, kit, { height = 3.4, canopy = "#F0527A", stripe = "#FFF8E7", pole = "#FFF8E7" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.06, 0.08, height, 6), standard(pole));
  stick.position.y = height / 2;
  const top = mesh(new THREE.ConeGeometry(height * 0.5, height * 0.26, 8), standard(canopy));
  top.position.y = height * 0.9;
  const fringe = mesh(new THREE.TorusGeometry(height * 0.5, 0.07, 6, 16), standard(stripe), { cast: false });
  fringe.rotation.x = Math.PI / 2;
  fringe.position.y = height * 0.77;
  const knob = mesh(new THREE.SphereGeometry(0.14, 8, 6), standard(stripe), { cast: false });
  knob.position.y = height * 1.04;
  g.add(stick, top, fringe, knob);
  return g;
}

// A beach ball far too big for anyone: `segments` wedges in turn of the colours (a phone gets four, in two).
export function beachBall(THREE, kit, { radius = 0.9, colours = ["#F0527A", "#FFF8E7", "#FFC533"], segments = 6 } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const step = TAU / segments;
  for (let i = 0; i < segments; i++) {
    const wedge = mesh(new THREE.SphereGeometry(radius, 4, 10, i * step, step), standard(colours[i % colours.length]));
    wedge.position.y = radius;
    g.add(wedge);
  }
  g.rotation.z = 0.35;
  return g;
}

// A painted cottage: walls, a pyramid roof, a door and a window on its front (+Z), a chimney. `w` x `d` x `h`.
export function cottage(THREE, kit, { w = 4.4, d = 4, h = 4.2, wall = "#FFF8E7", roof = "#F0527A" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const walls = h * 0.6;
  const body = mesh(new THREE.BoxGeometry(w, walls, d), standard(wall), { receive: true });
  body.position.y = walls / 2;
  const top = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), standard(roof));
  top.rotation.y = Math.PI / 4;
  top.scale.set(w + 0.5, h - walls, d + 0.5);
  top.position.y = walls + (h - walls) / 2;
  const dark = standard("#1F1B4D");
  const door = mesh(new THREE.BoxGeometry(0.9, 1.7, 0.1), dark, { cast: false });
  door.position.set(-w * 0.18, 0.85, d / 2 + 0.03);
  const pane = mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), standard("#CFE6FF"), { cast: false });
  pane.position.set(w * 0.22, walls * 0.6, d / 2 + 0.03);
  const chimney = mesh(new THREE.BoxGeometry(0.45, 1, 0.45), standard(wall));
  chimney.position.set(w * 0.25, walls + (h - walls) * 0.6, -d * 0.15);
  g.add(body, top, door, pane, chimney);
  return g;
}

// Street dressing: a lamp, a planter, a letterbox and a bench, each small and plain.
function lamp(THREE, kit, { colour = "#F0527A" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.07, 0.1, 3, 6), standard("#1F1B4D"));
  post.position.y = 1.5;
  const head = mesh(new THREE.SphereGeometry(0.28, 10, 8), standard("#FFF8E7", { emissive: "#FFE9A8", emissiveIntensity: 0.4 }), { cast: false });
  head.position.y = 3.1;
  const cap = mesh(new THREE.ConeGeometry(0.32, 0.25, 8), standard(colour), { cast: false });
  cap.position.y = 3.42;
  g.add(post, head, cap);
  return g;
}

function planter(THREE, kit, { colour = "#12B886" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const tub = mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), standard("#F3EDDC"), { receive: true });
  tub.position.y = 0.25;
  const bush = mesh(new THREE.SphereGeometry(0.5, 10, 8), standard(colour));
  bush.position.y = 0.8;
  g.add(tub, bush);
  return g;
}

function mailbox(THREE, kit, { colour = "#F0527A" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const post = mesh(new THREE.BoxGeometry(0.12, 1, 0.12), standard("#FFF8E7"));
  post.position.y = 0.5;
  const box = mesh(new THREE.BoxGeometry(0.4, 0.35, 0.55), standard(colour));
  box.position.y = 1.15;
  const flag = mesh(new THREE.BoxGeometry(0.04, 0.25, 0.1), standard("#FFC533"), { cast: false });
  flag.position.set(0.22, 1.3, -0.1);
  g.add(post, box, flag);
  return g;
}

function bench(THREE, kit, { colour = "#5B8DEF" } = {}) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const seat = mesh(new THREE.BoxGeometry(1.8, 0.45, 0.5), standard(colour), { receive: true });
  seat.position.y = 0.23;
  const back = mesh(new THREE.BoxGeometry(1.8, 0.5, 0.1), standard(colour));
  back.position.set(0, 0.7, -0.22);
  g.add(seat, back);
  return g;
}

// Any folly by its kind, as the district data and the map preview name it.
export function buildFolly(THREE, kit, item, { coarsePointer = false } = {}) {
  if (item.kind === "cottage") return cottage(THREE, kit, item);
  if (item.kind === "lamp") return lamp(THREE, kit, item);
  if (item.kind === "planter") return planter(THREE, kit, item);
  if (item.kind === "mailbox") return mailbox(THREE, kit, item);
  if (item.kind === "bench") return bench(THREE, kit, item);
  if (item.kind === "flamingo-float") return flamingoFloat(THREE, kit, { scale: item.scale, pink: item.pink });
  if (item.kind === "parasol") return parasol(THREE, kit, { height: item.height, canopy: item.canopy, stripe: item.stripe });
  if (item.kind === "beach-ball") return beachBall(THREE, kit, { radius: item.radius, ...(coarsePointer ? { segments: 4, colours: ["#F0527A", "#FFF8E7"] } : {}) });
  return null;
}