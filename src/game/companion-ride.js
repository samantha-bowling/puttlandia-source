// A companion riding along (Ministry Permits; owner, 2026-11-30; docs/companions.md, section 8): in the car, at the
// front passenger window or on an open car's seat, and in the bow of the Far Rower's boat. DRAWING ONLY. three.js is
// INJECTED, as everywhere in the engines (cdn.js says why).
//
// In a closed car it sits inside, turned a little out, and leans its head and shoulders out of the window: it is placed
// by its head, and everything of it below the door's sill and outside the window's two pillars is clipped away, so no
// leg or tail ever shows through the door. On an open car (the convertible, the golf cart, the rover's deck) and in the
// boat it simply sits on the seat. Each kind is hand-tuned in RIDES below; each car's window or seat is in CAR_SEATS,
// in the car model's own metres (Polyfork's cars are drawn at life size, so a companion rides at its own size).
import { PLAN_OF, createPoser, headFitFor, neckFitFor, posesFor, readJoints } from "./companion-rig";

const DEG = Math.PI / 180;
// How far below a window's sill a small rider's lowest point is set, so it rests on the sill rather than floating.
const SINK = 0.06;

// Each car's place for a companion, by its Polyfork (or own) asset id. A closed car names its front passenger window:
// `head`, where the companion's head goes; `sill`, the door's top (nothing below it shows); `front` and `back`, the
// window's pillars along the car (nothing beyond them shows). An open one names its `seat`, where the companion sits.
// `turn`: degrees the body is turned out towards the window from straight ahead. Measured on the models (2026-11-30).
export const CAR_SEATS = Object.freeze({
  "compact-hatchback-386417": { head: [0.8, 1.4, 0.04], sill: 1.15, front: 0.3, back: -0.22, turn: 35 },
  "kei-van-211ed5": { head: [0.74, 1.44, 0.7], sill: 1.1, front: 0.98, back: 0.44, turn: 35 },
  "pop-top-camper-van-62a322": { head: [0.86, 1.56, 1.06], sill: 1.26, front: 1.42, back: 0.72, turn: 35 },
  "wedge-coupe-80s-9f8b5e": { head: [0.86, 1.12, -0.1], sill: 0.93, front: 0.2, back: -0.44, turn: 35 },
  "yellow-school-bus-0fd3b6": { head: [1.18, 2.0, 1.78], sill: 1.62, front: 2.04, back: 1.52, turn: 35 },
  "convertible-60s-b76f89": { seat: [0.48, 0.78, 0.45], turn: 12 },
  "own-golf-cart": { seat: [0.27, 0.82, -0.18], turn: 12 },
  "exploration-rover-7afd91": { seat: [0.6, 1.86, 0.62], turn: 12 },
});

// A car not listed (a stand-in until its model arrives, a car added later): a window worked out from its box.
export function seatFromBox(box) {
  const w = box.max.x - box.min.x;
  const h = box.max.y - box.min.y;
  const mid = (box.min.z + box.max.z) / 2;
  const d = box.max.z - box.min.z;
  return { head: [w * 0.4, box.min.y + h * 0.84, mid + d * 0.04], sill: box.min.y + h * 0.66, front: mid + d * 0.16, back: mid - d * 0.1, turn: 35 };
}

// The boat (the Far Rower's rowboat, drawn BOAT_LENGTH long by car.js): the bow thwart, facing ahead. `at` is
// [across, up, along] with along in boat lengths from the middle towards the bow; `perMetre` the boat's scale for a
// companion (the citizen rows at 4.4 tall, seated).
// `longest`: a long companion is drawn no longer than this many metres in the boat, so it fits behind the rower's back.
export const BOAT_SEAT = Object.freeze({ at: [0, 1.5, 0.34], perMetre: 3.5, longest: 0.72 });

// How long a companion is drawn in the boat, in the boat's units.
export const boatMetres = (size, ride) => Math.min(size, BOAT_SEAT.longest) * BOAT_SEAT.perMetre * ride.scale;

// Each kind's ride, hand-tuned by eye on the contact sheets (2026-11-30). Every field is optional:
//   scale    times its size (a long-necked kind smaller in a car, so its head stays under the roof)
//   lift     metres up (in the car's own metres; the boat multiplies by its scale)
//   out      metres further out of the window (negative: further in)
//   ahead    metres along the car (positive: towards the front)
//   turn     degrees added to the seat's turn
//   pose     its pose: "sit" (the default), "sitPretty", "lie" or "stand"
//   boat     the same fields, for the boat only
//   cars     { [car asset]: the same fields }, for one car only (a tall kind under the golf cart's canopy)
export const RIDES = Object.freeze({
  // The tall three: antlers and necks kept under a roof, and under the golf cart's canopy smaller still.
  "royal-hart": { scale: 0.74, cars: { "own-golf-cart": { scale: 0.62 } } },
  "spectral-stag": { scale: 0.74, cars: { "own-golf-cart": { scale: 0.62 } } },
  "royal-giraffe": { cars: { "own-golf-cart": { scale: 0.6 } } },
});

export const RIDE_POSES = Object.freeze(["sit", "sitPretty", "lie", "stand"]);

// A kind's ride, for a car ("car") or the boat ("boat"). Unknown kinds ride with the defaults.
export function rideOf(kind, where = "car", carAsset = null) {
  const own = (kind && Object.hasOwn(RIDES, kind) && RIDES[kind]) || {};
  const { boat, cars, ...car } = own;
  const pick = where === "boat" ? { ...car, ...(boat || {}) } : { ...car, ...((carAsset && cars && Object.hasOwn(cars, carAsset) && cars[carAsset]) || {}) };
  return {
    scale: Number.isFinite(pick.scale) ? pick.scale : 1,
    lift: Number.isFinite(pick.lift) ? pick.lift : 0,
    out: Number.isFinite(pick.out) ? pick.out : 0,
    ahead: Number.isFinite(pick.ahead) ? pick.ahead : 0,
    turn: Number.isFinite(pick.turn) ? pick.turn : 0,
    pose: RIDE_POSES.includes(pick.pose) ? pick.pose : "sit",
  };
}

// How deep a kind dozes in a parked car, times car.js's DOZE (owner, 2026-11-30): 1 for every kind not listed. The
// antlered two doze gentler: at full depth their antlers tip sideways (the render bench of 2026-11-30).
export const DOZES = Object.freeze({ "royal-hart": 0.6, "spectral-stag": 0.6 });
export const dozeOf = (kind) => (kind && Object.hasOwn(DOZES, kind) ? DOZES[kind] : 1);

// Poses a companion's model for a ride and stands it in a group: scaled so its longest side on the ground is `metres`,
// its feet at the group's floor, posed from its joints (a model with no joints keeps its own stance). Returns
// { group, head(), joints, neckFit, headFit, model }: head() is the head's place in the group's parent (call after
// placing the group); the rest is what companion-wear.js needs to dress it.
export function poseRider(THREE, made, mod, { asset, metres, pose = "sit" }) {
  const box = new THREE.Box3().setFromObject(made);
  const dims = box.getSize(new THREE.Vector3());
  const scale = metres / Math.max(dims.x, dims.z, 1e-4);
  made.scale.setScalar(scale);
  made.position.y = -box.min.y * scale;
  const body = new THREE.Group();
  body.add(made);
  const group = new THREE.Group();
  group.add(body);
  const joints = readJoints(THREE, made, mod);
  // Where its collar and hat go, measured at rest, before it is posed (as the garden does; companion-wear.js).
  const neckFit = neckFitFor(THREE, made, asset);
  const headFit = headFitFor(THREE, made, asset);
  const plan = Object.hasOwn(PLAN_OF, asset) ? PLAN_OF[asset] : "quad";
  const shape = pose === "stand" || !joints.size ? null : posesFor(asset, plan)[pose] || posesFor(asset, plan).sit || null;
  if (shape) {
    const poser = createPoser(THREE);
    poser.rest(joints);
    for (const [name, degrees] of Object.entries(shape.joints || {})) poser.turn(joints, name, degrees);
    // A pose's lowering and tip are in companion sizes, as in the garden.
    const size = Math.max(dims.x, dims.z) * scale;
    body.position.y = (shape.body?.y || 0) * size;
    body.position.z = (shape.body?.z || 0) * size;
    body.rotation.x = (shape.body?.pitch || 0) * DEG;
  }
  const headNode = joints.get("Head")?.node || made.getObjectByName("Head") || null;
  const head = () => {
    group.updateMatrixWorld(true);
    if (headNode) {
      const at = headNode.getWorldPosition(new THREE.Vector3());
      return group.parent ? group.parent.worldToLocal(at) : at;
    }
    // No head joint: the top of it, towards its front.
    const b = new THREE.Box3().setFromObject(group);
    const at = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - (b.max.y - b.min.y) * 0.15, b.max.z - (b.max.z - b.min.z) * 0.2);
    return group.parent ? group.parent.worldToLocal(at) : at;
  };
  return { group, head, joints, neckFit, headFit, model: made };
}

// Places a posed rider in a car (`seat` from CAR_SEATS or seatFromBox), in `space` (the car's model space; the group is
// added to it). Returns the clipping planes to keep, in `space`'s coordinates (none for an open car).
export function placeInCar(THREE, rider, space, seat, ride) {
  const { group } = rider;
  space.add(group);
  group.rotation.y = ((seat.turn || 0) + ride.turn) * DEG;
  if (seat.seat) {
    group.position.set(seat.seat[0] + ride.out, seat.seat[1] + ride.lift, seat.seat[2] + ride.ahead);
    return [];
  }
  group.position.set(0, 0, 0);
  const head = rider.head();
  group.position.set(seat.head[0] + ride.out - head.x, seat.head[1] + ride.lift - head.y, seat.head[2] + ride.ahead - head.z);
  // A small one whose head is at the window but whose feet would be in the air rests on the sill instead.
  // (Measured off the car, in the car's own space, whatever slope the car is on.)
  space.remove(group);
  group.updateMatrixWorld(true);
  const floor = new THREE.Box3().setFromObject(group).min.y;
  space.add(group);
  if (floor > seat.sill - SINK) group.position.y -= floor - (seat.sill - SINK);
  return [
    { normal: [0, 1, 0], constant: -seat.sill },
    { normal: [0, 0, -1], constant: seat.front },
    { normal: [0, 0, 1], constant: -seat.back },
  ];
}

// Places a posed rider in the boat (`length` its length on the map), in `space` (the boat's body).
export function placeInBoat(THREE, rider, space, length, ride) {
  const { group } = rider;
  space.add(group);
  group.rotation.y = ride.turn * DEG;
  const k = BOAT_SEAT.perMetre;
  group.position.set(BOAT_SEAT.at[0] + ride.out * k, BOAT_SEAT.at[1] + ride.lift * k, BOAT_SEAT.at[2] * length + ride.ahead * k);
}

// Clips a rider's model to planes given in `space`'s coordinates, kept in step with it as it moves (each mesh brings
// the planes up to date just before it is drawn). The materials are the rider's own copies. Returns { free, add }:
// free() frees them; add(root) clips something put on it later (a worn model arriving). The renderer must have
// `localClippingEnabled` on.
export function clipTo(THREE, root, space, planes) {
  const owned = [];
  const local = planes.map((p) => new THREE.Plane(new THREE.Vector3(...p.normal), p.constant));
  const world = local.map((p) => p.clone());
  const sync = () => {
    for (let i = 0; i < local.length; i++) world[i].copy(local[i]).applyMatrix4(space.matrixWorld);
  };
  const add = (part) => {
    if (!local.length) return;
    part.traverse((node) => {
      if (!node.isMesh || !node.material || node.userData.clipped) return;
      node.userData.clipped = true;
      const list = (Array.isArray(node.material) ? node.material : [node.material]).map((m) => {
        const copy = m.clone();
        copy.clippingPlanes = world;
        copy.clipShadows = true;
        owned.push(copy);
        return copy;
      });
      node.material = Array.isArray(node.material) ? list : list[0];
      // Kept in step just before it is drawn, after whatever the model itself does then.
      const own = node.onBeforeRender;
      node.onBeforeRender = function (...args) {
        own.apply(this, args);
        sync();
      };
    });
  };
  add(root);
  sync();
  return {
    free() {
      for (const m of owned) m.dispose();
    },
    add,
  };
}
