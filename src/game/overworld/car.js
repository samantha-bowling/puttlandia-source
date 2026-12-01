// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// The player's CAR: a Polyfork vehicle with turning wheels (a box on wheels until it arrives), drawn larger
// than life, driven by keys or a thumb stick (the input sets them: `keys`, `setStick`), or sent by road to a
// hole or the town gate (`driveTo`), or coached in by the Border Crossing's coach (`coachTo`).
import { BUZZ, buzz } from "@/lib/haptics";
import { BRIDGE_MODEL, NEAR_GREEN, ROAD_HALF_WIDTH, ROAD_Y, WATER, bridgeScale } from "../overworld-ground";
import { loadAssetModule, loadHelperModule, spawnAsset } from "../polyfork";
import { dressCar } from "../car-finish";
import { CAR_SEATS, boatMetres, clipTo, dozeOf, placeInBoat, placeInCar, poseRider, rideOf, seatFromBox } from "../companion-ride";
import { cleanWorn, createWear } from "../companion-wear";
import { createPoser } from "../companion-rig";
import { CAR_RADIUS, NEAR_TOWN, S, clamp, shortest } from "./constants";

// How close to a water stop's parking place counts as pulled up there.
const NEAR_WATER = 9 * S;
// The suitcases on the rack (a passenger's, and the full rack's).
const SUITCASE_ASSET = "suitcase-6c392f";
import { nearMiniature } from "@/lib/district-visits";
import { BOAT_CLEAR, ROW_ACCEL, ROW_DRAG, ROW_SPEED, ROW_TURN, afloatAt, dockNear, docksOf, waterRoute } from "./boat";
// The Far Rower's rowboat (the Mere's own, drawn at the jetty by roadside.js), at the map's scale of props.
const BOAT_ASSET = "wooden-rowboat-916981";
const BOAT_LENGTH = 3.4 * 1.5 * S;
// A companion along dozes off in the passenger seat once the car has stood still this long (owner, 2026-11-30;
// rpg-design 12.2's "naps in the car"), and wakes the moment it moves. Drawing only.
const NAP_AFTER = 10;
// The doze: its chin drops over its sit (degrees, added to the riding pose and taken off again on waking). The model is
// re-posed where it is, never rebuilt, so nothing flickers and its head stays at the window (review 2026-11-30, 3, 4).
const DOZE = Object.freeze({ Neck: 44, Head: 34 }); // the owner chose the deeper doze from the render bench, 2026-11-30

// Driving. Metres and seconds. (The map is drawn MAP_SCALE larger than the car; the car is quicker for it,
// so a province is still a short drive.)
export const TOP_SPEED = 40;
export const ACCELERATION = 34;
export const BRAKING = 46;
export const TURN_RATE = 3.3;
// The car is drawn this much larger than life.
export const CAR_SCALE = 1.6;

// `camera`: { yaw(), setLook(on), snap(), looking() }, the camera's side of driving. `onMove`: called after
// every step of the car (the lost balls are collected there).
// How much of the car's top speed a gentle drive may use (driveTo's `gentle`).
export const GENTLE_POWER = 0.6;
// How much of its speed the car keeps off the road, and how long a straight is long (setTune's `straight`).
export const OFF_ROAD = 0.72;
export const STRAIGHT_RUN = 30;
// Getting unstuck (player feedback, 2026-12-01: "Drive me there" did nothing with the car against a bridge's edge, and
// the keys barely moved it). A car that meets something tries the same step turned a little either way (these angles,
// the side nearer where it is asked to go first) before it gives up the step. A drive by road that still cannot move
// turns on the spot towards the road, and after STUCK_TOW seconds is set back on its road a few metres on.
export const SLIDE_TURNS = Object.freeze([0.45, 0.9, 1.3]);
export const STUCK_TOW = 1.5;
// A bridge's parapets: the car keeps this far inside the deck's edge, its own half width further in (2026-12-01: the
// water alone let the car's side hang over the edge of the deck).
export const RAIL_INSET = 0.3;

export function createCar({ THREE, scene, standard, mesh, shade, shadows, disposeTree, settle, assetProgress, built, reducedMotion, emit, treeAt, start, camera, onMove, ground, paused, elapsed, disposed }) {
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  // The car -------------------------------------------------------------------------------------
  // A new arrival is on the lane out of Puttington, a little way from the town gate and pointing away from it:
  // the town's card comes up when they drive back to it, not before they have gone anywhere.
  // Where a newcomer's car starts: a little way out of Puttington on the lane from its gate (the ground says).
  const firstX = ground().start.x;
  const firstZ = ground().start.z;
  const firstHeading = ground().start.heading;
  const car = {
    x: start?.x ?? firstX,
    z: start?.z ?? firstZ,
    heading: start?.heading ?? firstHeading, // radians about Y; 0 faces +z (south), PI / 2 faces east
    speed: 0,
    y: ROAD_Y,
    pitch: 0,
    roll: 0,
    spin: 0,
    steer: 0,
    spec: null,
    wheels: [],
    steers: [],
    upgraded: false,
    radius: CAR_RADIUS,
    halfWidth: 1.52, // the stand-in's, until the model is measured
  };
  const carRoot = new THREE.Group();
  const carBody = new THREE.Group();
  carBody.scale.setScalar(CAR_SCALE);
  carRoot.add(carBody);
  scene.add(carRoot);
  // A soft shadow under the car for devices that draw no real ones.
  const blob = mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#1F1B4D", transparent: true, opacity: 0.2, depthWrite: false }), { cast: false });
  blob.rotation.x = -Math.PI / 2;
  blob.visible = !built.shadows;
  scene.add(blob);

  function carStandIn({ color = "#F7F5EF", length = 4, width = 1.9, height = 1.6 } = {}) {
    const g = new THREE.Group();
    const lower = mesh(new THREE.BoxGeometry(width, height * 0.42, length), standard(color));
    lower.position.y = height * 0.42;
    const cabin = mesh(new THREE.BoxGeometry(width * 0.88, height * 0.4, length * 0.52), standard(shade(color, "#1F1B4D", 0.55)));
    cabin.position.set(0, height * 0.8, -length * 0.06);
    const roof = mesh(new THREE.BoxGeometry(width * 0.9, 0.08, length * 0.54), standard(color));
    roof.position.set(0, height, -length * 0.06);
    g.add(lower, cabin, roof);
    const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12);
    for (const [sx, sz, front] of [
      [1, 1, true],
      [-1, 1, true],
      [1, -1, false],
      [-1, -1, false],
    ]) {
      const pivot = new THREE.Group();
      pivot.name = `${front ? "steer" : "axle"}-${sx}${sz}`;
      pivot.position.set(sx * (width / 2 - 0.05), 0.34, sz * length * 0.31);
      const roll = new THREE.Group();
      roll.name = `wheel-${sx}${sz}`;
      const tyre = mesh(wheel, standard("#322D2C"));
      tyre.rotation.z = Math.PI / 2;
      roll.add(tyre);
      pivot.add(roll);
      g.add(pivot);
    }
    return g;
  }

  // An optional layer's car parts, drawn on top (Ministry Permits step 3.5, `setTune`'s `kit`): a roof rack with what
  // the Boot carries, a bonnet scoop for the Engine's top level, chunkier tyres. Drawing only, sized from the model's
  // measured box and its surface (a ray down onto it), so they fit any car. None until a layer asks.
  let kit = null; // { rack: 0..3, scoop, tyres: 1..3 }
  let kitGroup = null;
  let tops = { roof: null, bonnet: null }; // the model's own top over the roof and the bonnet, measured at mount
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const from = new THREE.Vector3();
  function measureSurface(model) {
    model.updateMatrixWorld(true);
    const top = box.max.y + 1;
    return (x, z) => {
      from.set(x, top, z);
      ray.set(from, down);
      const hit = ray.intersectObject(model, true)[0];
      return hit ? hit.point.y : null;
    };
  }
  function drawKit() {
    if (kitGroup) {
      carBody.remove(kitGroup);
      disposeTree(kitGroup);
      kitGroup = null;
    }
    for (const wheel of car.wheels) if (wheel.userData.baseScale) wheel.scale.copy(wheel.userData.baseScale);
    if (!kit) return;
    const g = new THREE.Group();
    const length = size.z;
    const width = size.x;
    const cz = (box.min.z + box.max.z) / 2;
    const metal = standard("#4A4A55");
    const kraft = standard("#C99A5B");
    if (kit.rack >= 1 || kit.luggage) {
      // The roof: the model's surface over the middle, the box's top if the ray finds nothing (a convertible's open top
      // carries the rack on its boot instead, where the surface is).
      const roofZ = cz - length * 0.05;
      const roof = tops.roof ?? box.max.y;
      const rackLen = length * 0.38;
      const rackW = width * 0.62;
      const y = roof + 0.08;
      const rack = new THREE.Group();
      for (const sx of [-1, 1]) {
        const rail = mesh(new THREE.BoxGeometry(0.06, 0.06, rackLen), metal);
        rail.position.set((sx * rackW) / 2, y, roofZ);
        rack.add(rail);
      }
      for (const sz of [-0.4, 0, 0.4]) {
        const bar = mesh(new THREE.BoxGeometry(rackW, 0.05, 0.06), metal);
        bar.position.set(0, y, roofZ + sz * rackLen);
        rack.add(bar);
      }
      g.add(rack);
      kitModel(g, rack, { kind: "roof-rack", colorway: "black", width: Math.min(1.6, Math.max(0.9, rackW)) }, { x: rackW, z: rackLen }, [0, roof, roofZ]);
      const parcels = kit.rack >= 3 ? 2 : kit.rack >= 2 ? 1 : 0;
      const parcel = Math.min(rackW * 0.42, rackLen * 0.4);
      for (let i = 0; i < parcels; i++) {
        const box3 = mesh(new THREE.BoxGeometry(parcel, parcel * 0.7, parcel), kraft);
        box3.position.set((i ? 1 : -1) * rackW * 0.22 * (parcels > 1 ? 1 : 0), y + parcel * 0.38, roofZ + (i ? -1 : 1) * rackLen * 0.18 * (parcels > 1 ? 1 : 0));
        g.add(box3);
      }
      // The suitcases: Polyfork's, laid flat on the rack (2026-11-22), a box until it comes.
      const suitcase = (w, h, d, colour, z, colorway) => {
        const box4 = mesh(new THREE.BoxGeometry(w, h, d), standard(colour));
        box4.position.set(0, y + h / 2 + 0.03, z);
        g.add(box4);
        kitModel(g, box4, { colorway }, { x: w, z: d }, [0, y + 0.03, z], { asset: SUITCASE_ASSET, lie: true });
      };
      if (kit.rack >= 3) suitcase(rackW * 0.5, parcel * 0.45, rackLen * 0.3, "#2A3F8F", roofZ + rackLen * 0.36, "steel-navy");
      // A passenger's own suitcase (milestone 5's rides), at the back of the rack.
      if (kit.luggage) suitcase(rackW * 0.56, parcel * 0.5, rackLen * 0.28, "#8C5A2B", roofZ - rackLen * 0.32, "tan-walnut");
    }
    if (kit.scoop) {
      // The bonnet scoop: towards the front (+z), on the bonnet's surface.
      const sz = box.max.z - length * 0.18;
      const bonnet = tops.bonnet;
      // A car with no bonnet to speak of (a van, a bus: the front is all windscreen) goes without, and so does one the
      // ray could not measure.
      if (bonnet !== null && bonnet < box.min.y + size.y * 0.72) {
        const scoop = mesh(new THREE.BoxGeometry(width * 0.3, 0.14, length * 0.14), metal);
        scoop.position.set(0, bonnet + 0.06, sz);
        const mouth = mesh(new THREE.BoxGeometry(width * 0.24, 0.08, 0.04), standard("#1F1B4D"));
        mouth.position.set(0, bonnet + 0.07, sz + length * 0.07);
        const scoopParts = new THREE.Group();
        scoopParts.add(scoop, mouth);
        g.add(scoopParts);
        kitModel(g, scoopParts, { kind: "bonnet-scoop", colorway: "black" }, { x: width * 0.3, z: length * 0.14 }, [0, bonnet - 0.01, sz]);
      }
    }
    // Chunkier tyres: wider, a little taller.
    if (kit.tyres >= 2) for (const wheel of car.wheels) {
      const base = wheel.userData.baseScale || new THREE.Vector3(1, 1, 1);
      wheel.scale.set(base.x * (kit.tyres >= 3 ? 1.35 : 1.2), base.y * 1.06, base.z * 1.06);
    }
    kitGroup = g;
    carBody.add(g);
    shadows(g);
  }
  // A kit part's primitives (`parts`, in `g`) swapped for the owner's car accessories model (models/props/car-accessories.mjs,
  // 2026-11-20), or another (`asset`: Polyfork's suitcase), when it arrives: stretched to the primitives' footprint
  // (`size`: x across, z along) and stood at `at`. Kept as they are if the model cannot load, or if the kit was drawn
  // again meanwhile.
  function kitModel(g, parts, params, size, at, { asset = "own-car-accessories", lie = false } = {}) {
    loadAssetModule(asset).then((mod) => {
      if (!mod || kitGroup !== g || !parts.parent || disposed()) return;
      const made = spawnAsset(mod, params);
      if (!made) return;
      // `lie`: a thing made standing (a suitcase) laid on its back, its front (the latches) up and its top to the back,
      // its middle over `at` and its underside on it.
      let model = made;
      if (lie) {
        model = new THREE.Group();
        made.rotation.x = -Math.PI / 2;
        model.add(made);
        model.updateMatrixWorld(true);
        const laid = new THREE.Box3().setFromObject(made);
        made.position.set(-(laid.min.x + laid.max.x) / 2, -laid.min.y, -(laid.min.z + laid.max.z) / 2);
      }
      const own = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      if (!(own.x > 0) || !(own.z > 0)) return;
      const across = size.x / own.x;
      model.scale.set(across, across, size.z / own.z);
      model.position.set(at[0], at[1], at[2]);
      parts.traverse((node) => node.geometry?.dispose());
      parts.removeFromParent();
      g.add(model);
      shadows(model);
    });
  }

  // Someone in the passenger seat (Ministry Permits step 3.5, a companion coming along; milestone 5's passengers):
  // `seat(body)` with { asset, params, standIn: { body, light }, pose? } for a person, or { asset, params, size, kind,
  // standIn } for a companion; or null. Drawing only. Re-seated whenever the car is built again.
  // A person comes with `pose` ("Sitting"): Polyfork's clip is played once and held, so they sit rather than stand in
  // a T-pose; in a tall car (the camper, the bus) the seat is lower down its side, so the rider is at the window and not
  // through the roof.
  // A companion (owner, 2026-11-30; src/game/companion-ride.js) sits inside at the front passenger window, turned a
  // little out, its head and shoulders out of the window and nothing of it below the sill or past the pillars (clipped);
  // on an open car it sits on the seat. Afloat it sits in the boat's bow instead (lying down while the boat is at
  // anchor), and the parked car is left empty.
  const SEAT_ASSET = /^[a-z0-9-]{3,80}$/;
  const KIND_ID = /^[a-z0-9-]{2,60}$/;
  let rider = null; // the spec
  let riderGroup = null;
  let riderLoad = 0;
  let riderFree = null; // frees a companion's clipped materials
  let napping = false; // the companion along is dozing (NAP_AFTER)
  let riderJoints = null; // the companion rider's posed joints, while it is drawn
  let dozed = false; // whether DOZE is turned on riderJoints now
  let dozeBy = 1; // its kind's doze depth (dozeOf)
  const doze = createPoser(THREE);
  function setDoze(on) {
    if (!riderJoints || on === dozed) return;
    for (const [name, degrees] of Object.entries(DOZE)) doze.turn(riderJoints, name, (on ? degrees : -degrees) * dozeBy);
    dozed = on;
  }
  let still = 0; // seconds the car has stood still
  let carSeat = null; // the car's place for a companion (CAR_SEATS, or worked out from its box)
  let carAsset = null;
  function dropRider() {
    riderJoints = null;
    dozed = false;
    if (riderGroup) {
      riderGroup.parent?.remove(riderGroup);
      disposeTree(riderGroup);
      riderGroup = null;
    }
    if (riderFree) riderFree();
    riderFree = null;
  }
  function placeRider() {
    dropRider();
    if (!rider) return;
    if (!rider.pose) {
      placeCompanion();
      return;
    }
    const g = new THREE.Group();
    const tall = clamp(size.y * 0.44, 0.45, 1.1);
    const high = size.y > 2 ? 0.36 : 0.5;
    g.position.set(size.x * (size.y > 2 ? 0.4 : 0.42), box.min.y + size.y * high, (box.min.z + box.max.z) / 2 + size.z * 0.04);
    g.rotation.y = Math.PI * -0.22;
    // Until its model arrives: a body and a head in its colours.
    const torso = mesh(new THREE.SphereGeometry(tall * 0.32, 12, 8), standard(rider.standIn.body));
    torso.position.y = tall * 0.32;
    const head = mesh(new THREE.SphereGeometry(tall * 0.24, 12, 8), standard(rider.standIn.light));
    head.position.set(0, tall * 0.78, tall * 0.08);
    g.add(torso, head);
    riderGroup = g;
    carBody.add(g);
    const mine = (riderLoad += 1);
    const pose = rider.pose;
    Promise.all([loadAssetModule(rider.asset), loadHelperModule("clips.mjs")])
      .then(async ([mod, clips]) => {
        if (mine !== riderLoad || disposed() || !mod || riderGroup !== g) return;
        const made = spawnAsset(mod, rider.params);
        if (!made) return;
        // Seated once and held there: no clock runs for a rider.
        if (typeof clips?.animate === "function") {
          const anim = await clips.animate(made, { clips: ["Idle", "Walk", "Run", pose] }).catch(() => null);
          if (mine !== riderLoad || disposed() || riderGroup !== g) {
            disposeTree(made);
            return;
          }
          if (anim) {
            anim.play(pose);
            anim.update(0.01);
            anim.update(0.6);
            made.updateMatrixWorld(true);
          }
        }
        const fit = new THREE.Box3().setFromObject(made);
        const dims = fit.getSize(new THREE.Vector3());
        const scale = tall / Math.max(dims.y, dims.x * 0.6, dims.z * 0.6, 1e-4);
        made.scale.setScalar(scale);
        made.position.y = -fit.min.y * scale;
        for (const child of [...g.children]) {
          g.remove(child);
          disposeTree(child);
        }
        g.add(made);
        shadows(made);
      })
      .catch(() => {});
  }
  // A small stand-in in a companion's colours, about its size, where its head will be (or on the seat).
  function companionStandIn(where, metres) {
    const g = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(metres * 0.28, 12, 8), standard(rider.standIn.body));
    body.position.y = metres * 0.28;
    const head = mesh(new THREE.SphereGeometry(metres * 0.18, 12, 8), standard(rider.standIn.light));
    head.position.set(0, metres * 0.6, metres * 0.12);
    g.add(body, head);
    g.position.copy(where);
    return g;
  }
  function placeCompanion() {
    const seat = carSeat || seatFromBox(box);
    const ride = rideOf(rider.kind, "car", carAsset);
    const metres = rider.size * ride.scale;
    // Inside the car (a stand-in is never clipped): below the window, so only its head shows above the sill.
    const at = seat.seat ? new THREE.Vector3(...seat.seat) : new THREE.Vector3(seat.head[0] - metres * 0.4, seat.sill - metres * 0.45, seat.head[2]);
    const g = companionStandIn(at, metres);
    riderGroup = g;
    carBody.add(g);
    if (afloat) g.visible = false;
    const mine = (riderLoad += 1);
    const spec = rider;
    loadAssetModule(spec.asset)
      .then((mod) => {
        if (mine !== riderLoad || disposed() || !mod || riderGroup !== g) return;
        const made = spawnAsset(mod, spec.params);
        if (!made) return;
        const posed = poseRider(THREE, made, mod, { asset: spec.asset, metres, pose: ride.pose });
        // What it wears, clipped at the window with it (a worn model arriving later too).
        let clip = null;
        const wear = createWear({ THREE, kit: { mesh, standard }, isDisposed: disposed, adopt: (part) => clip?.add(part) });
        wear.dress({ model: posed.model, joints: posed.joints, neckFit: posed.neckFit, headFit: posed.headFit, asset: spec.asset, size: metres, worn: spec.worn });
        const planes = placeInCar(THREE, posed, carBody, seat, ride);
        clip = clipTo(THREE, posed.group, carBody, planes);
        riderFree = clip.free;
        carBody.remove(g);
        disposeTree(g);
        riderGroup = posed.group;
        riderGroup.visible = !afloat;
        // Its joints, for a doze; one that rides standing keeps its own stance and never dozes.
        dozeBy = dozeOf(spec.kind);
        riderJoints = ride.pose !== "stand" && dozeBy > 0 && posed.joints?.size ? posed.joints : null;
        setDoze(napping);
        shadows(riderGroup);
      })
      .catch(() => {});
  }
  function seat(next) {
    const colour = (value, fallback) => (/^#[0-9A-Fa-f]{6}$/.test(String(value)) ? value : fallback);
    let clean = null;
    if (next && SEAT_ASSET.test(String(next.asset))) {
      const base = { asset: next.asset, params: next.params && typeof next.params === "object" ? next.params : {}, standIn: { body: colour(next.standIn?.body, "#C98B3E"), light: colour(next.standIn?.light, "#F6EEDC") } };
      if (next.pose === "Sitting") clean = { ...base, pose: "Sitting" };
      // A companion: its size and kind (for its hand-tuned ride).
      else if (Number(next.size) > 0 && Number(next.size) <= 1.5) clean = { ...base, size: Number(next.size), kind: KIND_ID.test(String(next.kind)) ? next.kind : "", worn: cleanWorn(next.worn) };
    }
    if (JSON.stringify(clean) === JSON.stringify(rider)) return;
    rider = clean;
    // Someone new in the seat arrives awake.
    napping = false;
    still = 0;
    placeRider();
    placeBoatRider();
  }

  // `seatOf`: the car's place for a companion (its CAR_SEATS entry), or null for a stand-in or a car not listed.
  function mountCar(model, seatOf = null) {
    dropRider();
    carSeat = seatOf;
    if (kitGroup) {
      carBody.remove(kitGroup);
      disposeTree(kitGroup);
      kitGroup = null;
    }
    for (const child of [...carBody.children]) {
      carBody.remove(child);
      disposeTree(child);
    }
    // Measured before it goes on the (enlarged) chassis, so these are the model's own metres.
    box.setFromObject(model);
    box.getSize(size);
    // Measured now, in the model's own space, before it is on the chassis: later its matrix is the map's.
    const surface = measureSurface(model);
    tops = { roof: surface(0, (box.min.z + box.max.z) / 2 - size.z * 0.05), bonnet: surface(0, box.max.z - size.z * 0.18) };
    // Each wheel's own scale, so chunkier tyres scale from it and go back to it.
    model.traverse((child) => {
      if (/^wheel-/.test(child.name || "") && !child.isMesh) child.userData.baseScale = child.scale.clone();
    });
    car.radius = clamp(Math.max(size.x, size.z * 0.5) * 0.62 * CAR_SCALE, 1.8, 4.2);
    car.halfWidth = clamp(size.x * 0.5 * CAR_SCALE, 0.8, 2.6);
    blob.scale.set(size.x * 0.75 * CAR_SCALE, size.z * 0.62 * CAR_SCALE, 1);
    carBody.add(model);
    shadows(model);
    car.wheels = [];
    car.steers = [];
    model.traverse((node) => {
      if (!node.name || node.isMesh) return;
      if (/^wheel-/.test(node.name)) car.wheels.push(node);
      else if (/^steer-/.test(node.name)) car.steers.push(node);
    });
    drawKit();
    placeRider();
  }

  function setCar(spec) {
    // The same car in another paint, or with another decal or trim, is built again.
    if (!spec || (car.spec && car.spec.id === spec.id && car.spec.paint === spec.paint && car.spec.finish === spec.finish)) return;
    car.spec = spec;
    car.upgraded = false;
    carAsset = spec.asset;
    mountCar(carStandIn(spec.standIn));
    assetProgress.total += 1;
    loadAssetModule(spec.asset).then((mod) => {
      if (disposed() || car.spec !== spec) return;
      const model = mod ? spawnAsset(mod, spec.params) : null;
      if (model) {
        // Its decal and trim (drawing only: the car drives the same).
        if (spec.decal || spec.trim) dressCar(THREE, model, { decal: spec.decal, trim: spec.trim, band: spec.band });
        mountCar(model, Object.hasOwn(CAR_SEATS, spec.asset) ? CAR_SEATS[spec.asset] : null);
        car.upgraded = true;
      }
      settle(Boolean(model));
    });
  }

  // --- Driving -------------------------------------------------------------------------------------
  // What the player is asking for: a direction on the map (x east, z south) and how hard, 0 to 1.
  const keys = new Set();
  let stick = null; // { id, x0, y0, dx, dy }
  let route = null; // points to follow by road, and what to do on arriving
  let hasDriven = false;
  let lastBlocked = 0;
  let near = null;
  // How the car drives (an optional layer's car upgrades, Ministry Permits step 3.5): top speed, acceleration, how much
  // of its speed it keeps off the road, and a little more on a long straight. Today's numbers until it is set.
  let tune = { top: TOP_SPEED, accel: ACCELERATION, grass: OFF_ROAD, straight: 0 };
  // Afloat (boating, 2026-11-23): { from, parked: { x, z, heading } } while the player rows the Far Rower's boat; the
  // car waits where it was left (`parkedRoot`), and is brought round to the dock they land at.
  let afloat = null;
  const parkedRoot = new THREE.Group();
  parkedRoot.visible = false;
  scene.add(parkedRoot);
  const boatBody = new THREE.Group();
  boatBody.visible = false;
  carRoot.add(boatBody);
  let boatBuilt = false;
  let landRadius = null;
  let straightRun = 0;
  const setTune = (next) => {
    const num = (value, low, high, fallback) => (Number.isFinite(value) ? clamp(value, low, high) : fallback);
    tune = {
      top: num(next?.top, 20, 60, TOP_SPEED),
      accel: num(next?.accel, 10, 60, ACCELERATION),
      grass: num(next?.grass, 0.3, 1, OFF_ROAD),
      straight: num(next?.straight, 0, 5, 0),
    };
    // What it looks like (drawing only): `kit` { rack, scoop, tyres, luggage? }, or none.
    const look = next?.kit ? { rack: Math.round(num(next.kit.rack, 0, 3, 0)), scoop: Boolean(next.kit.scoop), tyres: Math.round(num(next.kit.tyres, 1, 3, 1)), ...(next.kit.luggage ? { luggage: true } : {}) } : null;
    if (JSON.stringify(look) !== JSON.stringify(kit)) {
      kit = look;
      drawKit();
    }
  };

  // What the player is asking for, as a direction on the map (x east, z south) and how hard, 0 to 1. Keys
  // and the thumb stick steer by the screen: up is away from the camera, whichever way the camera is turned.
  function wanted() {
    let across = 0;
    let away = 0;
    let power = 0;
    if (keys.has("left")) across -= 1;
    if (keys.has("right")) across += 1;
    if (keys.has("up")) away += 1;
    if (keys.has("down")) away -= 1;
    if (across || away) power = 1;
    else if (stick) {
      const length = Math.hypot(stick.dx, stick.dy);
      if (length > 10) {
        across = stick.dx;
        away = -stick.dy;
        power = clamp((length - 10) / 46, 0.25, 1);
      }
    }
    if (!power) return null;
    return { x: Math.cos(camera.yaw()) * across - Math.sin(camera.yaw()) * away, z: -Math.sin(camera.yaw()) * across - Math.cos(camera.yaw()) * away, power };
  }

  function blocked(x, z) {
    // Afloat, the banks are the edge of the road: the boat keeps to water a little deep.
    if (afloat) return afloatAt(ground(), x, z) ? null : { kind: "bank" };
    const why = ground().blockedAt(x, z, car.radius);
    if (why) return why;
    if (overRail(x, z)) return { kind: "rail" };
    return treeAt(x, z, car.radius * 0.7) ? { kind: "tree" } : null;
  }

  // The bridges' decks, measured once per ground: where each is, which way it runs, how long, and how far either side
  // of its middle the car may go.
  let decksOf = null;
  let decks = [];
  function bridgeDecks() {
    const g = ground();
    if (decksOf === g) return decks;
    decksOf = g;
    decks = (g.waters?.bridges || []).map((bridge) => {
      const scale = bridgeScale(bridge.span);
      return { x: bridge.x, z: bridge.z, ux: Math.sin(bridge.yaw), uz: Math.cos(bridge.yaw), half: (BRIDGE_MODEL.length * scale) / 2, side: (BRIDGE_MODEL.width * scale) / 2 };
    });
    return decks;
  }
  // Moving outward past a deck's parapet, on the deck. Only outward: a car already further out than it should be (a
  // car parked there before) may always come back in.
  function overRail(x, z) {
    for (const deck of bridgeDecks()) {
      const along = (x - deck.x) * deck.ux + (z - deck.z) * deck.uz;
      if (Math.abs(along) > deck.half) continue;
      const across = Math.abs((x - deck.x) * deck.uz - (z - deck.z) * deck.ux);
      const limit = Math.max(0.6, deck.side - RAIL_INSET - car.halfWidth);
      if (across <= limit || across > deck.side + 1) continue;
      const now = Math.abs((car.x - deck.x) * deck.uz - (car.z - deck.z) * deck.ux);
      const nowAlong = (car.x - deck.x) * deck.ux + (car.z - deck.z) * deck.uz;
      if (Math.abs(nowAlong) > deck.half || across > now + 1e-6) return true;
    }
    return false;
  }

  // A drive by road that meets something and cannot slide by it: it stops and turns on the spot towards the road (the
  // turn above goes on at a standstill), and once it has been stuck STUCK_TOW seconds it is set back on its road at
  // the next point of the way that is clear, facing along it. It used to give up the drive at once, with no word: the
  // button seemed to do nothing. Only if no point of the way ahead is clear does the drive end.
  function unstick(dt) {
    car.speed = 0;
    route.stuck = (route.stuck || 0) + dt;
    if (route.stuck < STUCK_TOW) return;
    route.stuck = 0;
    const { points } = route;
    for (let i = route.index; i < Math.min(points.length, route.index + 8); i++) {
      const p = points[i];
      if (blocked(p.x, p.z)) continue;
      const next = points[i + 1] || p;
      const before = points[i - 1] || { x: car.x, z: car.z };
      car.heading = next === p ? Math.atan2(p.x - before.x, p.z - before.z) : Math.atan2(next.x - p.x, next.z - p.z);
      car.x = p.x;
      car.z = p.z;
      route.index = i;
      return;
    }
    stopRoute();
  }

  function stopRoute() {
    if (!route) return;
    route = null;
    emit("driving", null);
  }

  // Sends the car by road to a hole's green ({ kind: "poi", id }) or to Puttington's gate ({ kind: "town" }).
  // The delegation's coach: the car is carried, not driven, and set down on the lane by the target's green
  // (src/lib/world.js, reachOf). No route is followed, so nothing on the way counts as driving.
  function coachTo(target) {
    if (afloat) return false;
    const stop = ground().stopAt(target);
    if (!stop) return false;
    const points = ground().routeTo(stop, target) || [];
    const before = points.length > 1 ? points[points.length - 2] : { x: stop.x, z: stop.z + 1 };
    stopRoute();
    car.x = stop.x;
    car.z = stop.z;
    car.heading = Math.atan2(stop.x - before.x, stop.z - before.z);
    car.speed = 0;
    camera.setLook(false);
    camera.snap();
    emit("arrived", target);
    return true;
  }

  // `gentle`: at a careful pace (Ministry Permits' deliveries, with something fragile aboard): never above
  // GENTLE_POWER of the car's top speed, so a careful drive is a slower one.
  function driveTo(target, { gentle = false } = {}) {
    // Afloat, there is no road: rowTo goes by water.
    if (afloat) return false;
    const points = ground().routeTo({ x: car.x, z: car.z }, target);
    if (!points || !points.length) return false;
    if (reducedMotion) {
      // No journey: the car is simply there.
      const last = points[points.length - 1];
      const before = points[points.length - 2] || { x: car.x, z: car.z };
      car.x = last.x;
      car.z = last.z;
      car.heading = Math.atan2(last.x - before.x, last.z - before.z);
      car.speed = 0;
      stopRoute();
      camera.setLook(false);
      camera.snap();
      emit("arrived", target);
      return true;
    }
    camera.setLook(false);
    route = { points, index: 0, target, gentle: Boolean(gentle) };
    emit("driving", target);
    if (!hasDriven) {
      hasDriven = true;
      emit("moved");
    }
    return true;
  }

  // --- Boating -------------------------------------------------------------------------------------------
  // The boat: the Far Rower's rowboat (a hull until it arrives) with the citizen at the oars (a body and a head).
  // The rower and the oars, put away while the boat lies at anchor (the citizen sits to fish instead: Fishing.jsx).
  const atOars = [];
  const oars = []; // { lock, side }
  let rower = null;
  let rowerLean = null;
  let rowerSpec = null; // { asset, params }: the player's citizen
  let rowerLoad = 0;
  // The stroke: `strokePhase` runs 0 to 1 a stroke while the boat is rowed (the drive, blades in, to 0.45; then the
  // recovery, blades feathered up and swung forward); `catches` counts the blades going in (overworld/waterfx.js rings
  // them). At rest the oars lie level, blades just clear of the water.
  let strokePhase = 0;
  let catches = 0;
  let pulling = 0; // how hard it is rowed, 0 to 1, eased

  // The player's citizen at the oars: Polyfork's model, sat (the "Sitting" clip, held) and sized to the boat.
  function seatRower() {
    if (!rower || !rowerSpec) return;
    const mine = (rowerLoad += 1);
    // (The clips helper may fail on its own: then the citizen still rows, unposed, rather than a stand-in.)
    Promise.all([loadAssetModule(rowerSpec.asset), loadHelperModule("clips.mjs").catch(() => null)])
      .then(async ([mod, clips]) => {
        if (mine !== rowerLoad || disposed() || !mod || !rowerLean) return;
        const made = spawnAsset(mod, rowerSpec.params || {});
        if (!made) return;
        const anim = typeof clips?.animate === "function" ? await clips.animate(made, { clips: ["Idle", "Walk", "Run", "Sitting"] }).catch(() => null) : null;
        if (mine !== rowerLoad || disposed()) {
          disposeTree(made);
          return;
        }
        if (anim) {
          anim.play("Sitting");
          anim.update(0.01);
          anim.update(0.6);
          made.updateMatrixWorld(true);
        }
        const fit = new THREE.Box3().setFromObject(made);
        const dims = fit.getSize(new THREE.Vector3());
        const tall = 4.4;
        const scale = tall / Math.max(dims.y, 1e-4);
        made.scale.setScalar(scale);
        made.position.y = -fit.min.y * scale - 0.5;
        for (const child of [...rowerLean.children]) {
          rowerLean.remove(child);
          disposeTree(child);
        }
        rowerLean.add(made);
        shadows(made);
      })
      .catch((err) => console.warn("[puttlandia] The rower stayed a stand-in.", err));
  }

  // The oars and the rower through a stroke (or at rest), each frame while afloat.
  function rowOars(dt, rowing) {
    pulling += ((rowing ? 1 : 0) - pulling) * Math.min(1, dt * 3);
    if (rowing && !reducedMotion) {
      // Strokes come quicker the faster it goes: about one every 1.6 s easy, one a second flat out.
      const rate = 0.6 + 0.4 * clamp(Math.abs(car.speed) / ROW_SPEED, 0, 1);
      const was = strokePhase;
      strokePhase = (strokePhase + dt * rate) % 1;
      if (was > strokePhase) catches += 1;
    } else if (strokePhase > 0) {
      // Finishes the stroke it is in, then rests.
      strokePhase = strokePhase < 0.45 ? strokePhase + dt * 0.6 : Math.min(1, strokePhase + dt * 0.8);
      if (strokePhase >= 1) strokePhase = 0;
    }
    const drive = strokePhase < 0.45;
    const t = drive ? strokePhase / 0.45 : (strokePhase - 0.45) / 0.55;
    // The sweep: forward at the catch, back at the finish (smoothly), swung forward again on the recovery.
    const ease = (x) => x * x * (3 - 2 * x);
    const sweep = (drive ? 0.55 - 1.1 * ease(t) : -0.55 + 1.1 * ease(t)) * pulling;
    // Blades: buried through the drive, lifted clear and feathered on the recovery, level at rest.
    const dip = drive ? -0.2 * Math.sin(Math.PI * Math.min(1, t * 1.15)) : 0.14 * Math.sin(Math.PI * t);
    for (const { lock, side } of oars) {
      // (Positive sweep is the blade towards the bow: the catch, the rower reaching towards the stern they face.)
      lock.rotation.set(0, -sweep * side, (dip * pulling + 0.06 * (1 - pulling)) * side);
    }
    // The rower leans towards the stern to reach for the catch and back through the drive.
    if (rowerLean) rowerLean.rotation.x = (drive ? 0.32 - 0.62 * ease(t) : -0.3 + 0.62 * ease(t)) * pulling;
  }
  let anchored = false;
  // At anchor (fishing from the boat): still where it lies, out of the player's hands, the oars shipped. Only afloat,
  // not on a row; false otherwise. `anchor(false)` weighs it.
  function anchor(on) {
    if (on) {
      if (!afloat || route || anchored) return false;
      anchored = true;
      car.speed = 0;
    } else {
      if (!anchored) return false;
      anchored = false;
    }
    for (const part of atOars) part.visible = !anchored;
    placeBoatRider();
    return true;
  }

  // A companion along sits in the bow, facing ahead, behind the rower's back; at anchor it lies down there. Drawing
  // only; nothing while ashore, and never a passenger (a fare never goes afloat).
  let boatRider = null;
  let boatRiderLoad = 0;
  function dropBoatRider() {
    boatRiderLoad += 1;
    if (boatRider) {
      boatRider.parent?.remove(boatRider);
      disposeTree(boatRider);
      boatRider = null;
    }
  }
  function placeBoatRider() {
    dropBoatRider();
    if (!afloat || !rider || rider.pose) return;
    const ride = rideOf(rider.kind, "boat");
    const pose = anchored ? "lie" : ride.pose;
    const metres = boatMetres(rider.size, ride);
    const holder = new THREE.Group();
    const standIn = companionStandIn(new THREE.Vector3(0, 0, 0), metres);
    holder.add(standIn);
    holder.position.set(0, 1.5, BOAT_LENGTH * 0.34);
    boatBody.add(holder);
    boatRider = holder;
    const mine = boatRiderLoad;
    const spec = rider;
    loadAssetModule(spec.asset)
      .then((mod) => {
        if (mine !== boatRiderLoad || disposed() || !mod || boatRider !== holder) return;
        const made = spawnAsset(mod, spec.params);
        if (!made) return;
        const posed = poseRider(THREE, made, mod, { asset: spec.asset, metres, pose });
        createWear({ THREE, kit: { mesh, standard }, isDisposed: disposed }).dress({ model: posed.model, joints: posed.joints, neckFit: posed.neckFit, headFit: posed.headFit, asset: spec.asset, size: metres, worn: spec.worn });
        boatBody.remove(holder);
        disposeTree(holder);
        placeInBoat(THREE, posed, boatBody, BOAT_LENGTH, ride);
        boatRider = posed.group;
        shadows(boatRider);
      })
      .catch(() => {});
  }

  function buildBoat() {
    if (boatBuilt) return;
    boatBuilt = true;
    const hull = mesh(new THREE.BoxGeometry(BOAT_LENGTH * 0.36, 0.7, BOAT_LENGTH), standard("#8B5E3C"));
    hull.position.y = 0.35;
    boatBody.add(hull);
    // The rower sits facing the stern, as rowers do, and leans into each stroke (`rowerLean`): the player's own citizen
    // once `rowerSpec` is given (board's second argument), a body and a head until its model arrives.
    rower = new THREE.Group();
    rower.position.set(0, 0.55, BOAT_LENGTH * 0.04);
    rower.rotation.y = Math.PI;
    rowerLean = new THREE.Group();
    rower.add(rowerLean);
    const torso = mesh(new THREE.SphereGeometry(0.75, 12, 8), standard("#1F1B4D"));
    torso.position.y = 0.65;
    const head = mesh(new THREE.SphereGeometry(0.55, 12, 8), standard("#F6EEDC"));
    head.position.y = 1.65;
    rowerLean.add(torso, head);
    boatBody.add(rower);
    atOars.push(rower);
    seatRower();
    // The oars, each on its rowlock: the loom inboard, the shaft and blade out over the water.
    for (const side of [-1, 1]) {
      const lock = new THREE.Group();
      lock.position.set(side * BOAT_LENGTH * 0.17, 1.05, BOAT_LENGTH * 0.04);
      const wood = standard("#8A5A2B");
      const shaft = mesh(new THREE.CylinderGeometry(0.09, 0.09, BOAT_LENGTH * 0.62, 6), wood);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = side * BOAT_LENGTH * 0.2;
      const blade = mesh(new THREE.BoxGeometry(BOAT_LENGTH * 0.13, 0.06, 0.5), wood);
      blade.position.x = side * BOAT_LENGTH * 0.47;
      lock.add(shaft, blade);
      boatBody.add(lock);
      atOars.push(lock);
      oars.push({ lock, side });
    }
    for (const part of atOars) part.visible = !anchored;
    shadows(boatBody);
    loadAssetModule(BOAT_ASSET).then((mod) => {
      if (disposed() || !mod) return;
      const model = spawnAsset(mod, {});
      if (!model) return;
      box.setFromObject(model);
      box.getSize(size);
      const scale = BOAT_LENGTH / Math.max(size.z, size.x, 1e-4);
      model.scale.multiplyScalar(scale);
      box.setFromObject(model);
      model.position.y -= box.min.y + 0.2;
      // Turned so its length runs along the way it rows.
      if (size.x > size.z) model.rotation.y = Math.PI / 2;
      boatBody.remove(hull);
      disposeTree(hull);
      boatBody.add(model);
      shadows(model);
    });
  }

  // Puts out from a dock (a stop with a `berth`: src/game/overworld/boat.js): the car waits where it is, the citizen
  // rows. False if the stop is not a dock.
  // `rower`: { asset, params }, the player's citizen to put at the oars (a Polyfork id; anything else is ignored).
  function board(stopId, rowerWanted = null) {
    const dock = docksOf(ground()).find((d) => d.id === stopId);
    if (!dock || afloat) return false;
    stopRoute();
    const asset = rowerWanted && typeof rowerWanted.asset === "string" && SEAT_ASSET.test(rowerWanted.asset) ? rowerWanted.asset : null;
    if (asset) {
      const params = rowerWanted.params && typeof rowerWanted.params === "object" ? { ...rowerWanted.params } : {};
      const same = asset === rowerSpec?.asset && JSON.stringify(params) === JSON.stringify(rowerSpec?.params);
      if (!same) {
        rowerSpec = { asset, params };
        if (boatBuilt) seatRower();
      }
    }
    buildBoat();
    afloat = { from: stopId, parked: { x: car.x, z: car.z, heading: car.heading, y: car.y } };
    // The car, parked, stays where it is; the player's root now carries the boat.
    carRoot.remove(carBody);
    parkedRoot.add(carBody);
    parkedRoot.position.set(car.x, car.y, car.z);
    parkedRoot.rotation.set(0, car.heading, 0);
    parkedRoot.visible = true;
    boatBody.visible = true;
    // The companion goes with the player into the boat; the parked car waits empty.
    if (riderGroup && !rider?.pose) riderGroup.visible = false;
    placeBoatRider();
    landRadius = car.radius;
    car.radius = BOAT_CLEAR;
    car.x = dock.berth.x;
    car.z = dock.berth.z;
    car.heading = dock.berth.yaw;
    car.speed = 0;
    car.pitch = 0;
    car.roll = 0;
    blob.visible = false;
    camera.setLook(false);
    camera.snap();
    near = null;
    emit("afloat", { from: stopId });
    emit("near", null);
    return true;
  }

  // Lands at a dock: the boat is tied up there and the car is waiting, brought round from where it was left, parked
  // where that stop's car parks (the owner, 2026-11-23). False if the stop is not a dock.
  function land(stopId) {
    const dock = docksOf(ground()).find((d) => d.id === stopId);
    if (!dock || !afloat) return false;
    stopRoute();
    if (anchored) anchor(false);
    const pts = dock.road?.edge?.points || [];
    const k = dock.road?.k ?? 0;
    const a = pts[Math.max(0, k - 1)] || dock.park;
    const b = pts[Math.min(pts.length - 1, k + 1)] || { x: dock.park.x, z: dock.park.z + 1 };
    parkedRoot.remove(carBody);
    carRoot.add(carBody);
    parkedRoot.visible = false;
    boatBody.visible = false;
    car.radius = landRadius ?? car.radius;
    car.x = dock.park.x;
    car.z = dock.park.z;
    car.heading = Math.atan2(b.x - a.x, b.z - a.z);
    car.speed = 0;
    blob.visible = !built.shadows;
    const from = afloat.from;
    afloat = null;
    dropBoatRider();
    if (riderGroup) riderGroup.visible = true;
    camera.snap();
    near = null;
    emit("afloat", null);
    emit("landed", { at: stopId, from, broughtRound: stopId !== from, boatOnly: Boolean(dock.boatOnly) });
    return true;
  }

  // Rows by water to a dock (as driveTo drives by road). False if no water joins them.
  function rowTo(stopId) {
    if (!afloat || anchored) return false;
    const dock = docksOf(ground()).find((d) => d.id === stopId);
    if (!dock) return false;
    const points = waterRoute(ground(), { x: car.x, z: car.z }, dock.berth);
    if (!points) return false;
    camera.setLook(false);
    route = { points: points.slice(1), index: 0, target: { kind: "dock", id: stopId }, gentle: false };
    // With less motion asked for, no journey: the boat is simply there.
    if (reducedMotion) return skipRow();
    emit("driving", route.target);
    return true;
  }

  // On a row to a dock (rowTo), there at once: the boat comes alongside and the row is over.
  function skipRow() {
    if (!afloat || !route || route.target?.kind !== "dock") return false;
    const last = route.points[route.points.length - 1];
    const before = route.points[route.points.length - 2] || { x: car.x, z: car.z };
    const target = route.target;
    car.x = last.x;
    car.z = last.z;
    car.heading = Math.atan2(last.x - before.x, last.z - before.z);
    car.speed = 0;
    stopRoute();
    camera.snap();
    emit("arrived", target);
    return true;
  }

  function updateCar(dt) {
    let ask = paused() || anchored ? null : wanted();
    let glided = false;
    if (ask) {
      if (route) stopRoute();
      // Taking the wheel brings the camera back to the car.
      if (camera.looking()) camera.setLook(false);
      if (!hasDriven) {
        hasDriven = true;
        emit("moved");
      }
    } else if (route && afloat && !paused()) {
      // Rowed there (rowTo): the boat goes along the way waterRoute found, which is water a boat floats in the whole
      // way, so it never meets a bank (a boat that steered itself would row into one at a bend). It eases up to speed,
      // turns towards its way, and slows for the dock.
      const { points } = route;
      const last = points[points.length - 1];
      const left = Math.hypot(last.x - car.x, last.z - car.z) + 0.001;
      car.speed += clamp(ROW_SPEED * clamp(left / 30, 0.25, 1) - car.speed, -ROW_DRAG * dt, ROW_ACCEL * dt);
      let step = Math.max(car.speed, 0.6) * dt;
      while (step > 0 && route.index < points.length) {
        const p = points[route.index];
        const d = Math.hypot(p.x - car.x, p.z - car.z);
        if (d <= step) {
          car.x = p.x;
          car.z = p.z;
          step -= d;
          route.index += 1;
        } else {
          car.x += ((p.x - car.x) / d) * step;
          car.z += ((p.z - car.z) / d) * step;
          step = 0;
        }
      }
      const aim = points[Math.min(route.index, points.length - 1)];
      if (Math.hypot(aim.x - car.x, aim.z - car.z) > 0.05) {
        const diff = shortest(Math.atan2(aim.x - car.x, aim.z - car.z) - car.heading);
        const turn = clamp(diff * 3, -ROW_TURN * 1.5, ROW_TURN * 1.5);
        car.heading = shortest(car.heading + turn * dt);
        car.steer += (clamp(turn / TURN_RATE, -1, 1) * 0.5 - car.steer) * Math.min(1, dt * 10);
      }
      if (route.index >= points.length) {
        const target = route.target;
        stopRoute();
        car.speed = 0;
        emit("arrived", target);
      }
      glided = true;
    } else if (route && !paused()) {
      // Follow the road: aim at a point a little way ahead along the route.
      const { points } = route;
      const reach = afloat ? 4 * S + car.speed * 0.5 : 6 + car.speed * 0.2;
      while (route.index < points.length - 1 && Math.hypot(points[route.index].x - car.x, points[route.index].z - car.z) < reach) route.index += 1;
      const aim = points[route.index];
      const last = points[points.length - 1];
      const left = Math.hypot(last.x - car.x, last.z - car.z);
      if (route.index >= points.length - 1 && left < (afloat ? 3 * S : 2.6)) {
        const target = route.target;
        stopRoute();
        car.speed = Math.min(car.speed, 3);
        emit("arrived", target);
      } else {
        ask = { x: aim.x - car.x, z: aim.z - car.z, power: clamp(left / (afloat ? 30 : 22), 0.25, route.gentle ? GENTLE_POWER : 1) };
      }
    }

    let turn = 0;
    let target = 0;
    if (ask && afloat) {
      // Rowing: slow to turn, wide in the turn, and it runs on when the oars stop.
      const want = Math.atan2(ask.x, ask.z);
      const diff = shortest(want - car.heading);
      turn = clamp(diff * 3, -ROW_TURN, ROW_TURN) * (0.5 + 0.5 * Math.min(1, car.speed / 4));
      target = ROW_SPEED * ask.power * (1 - 0.5 * Math.min(1, Math.abs(diff) / 1.7));
      straightRun = 0;
    } else if (ask) {
      const want = Math.atan2(ask.x, ask.z);
      const diff = shortest(want - car.heading);
      // A car that is barely moving can still swing round: this is a toy, not a driving test.
      turn = clamp(diff * 6, -TURN_RATE, TURN_RATE) * (0.45 + 0.55 * Math.min(1, car.speed / 6));
      const offRoad = ground().distRoad(car.x, car.z) > ROAD_HALF_WIDTH + 1.2;
      // A long straight on the road (the wedge's trait): metres driven without much of a turn.
      straightRun = !offRoad && Math.abs(diff) < 0.15 ? straightRun + car.speed * dt : 0;
      const top = tune.top + (tune.straight && straightRun > STRAIGHT_RUN ? tune.straight : 0);
      target = top * ask.power * (1 - 0.6 * Math.min(1, Math.abs(diff) / 1.7));
      // Grass is slower than road.
      if (offRoad) target *= tune.grass;
    } else straightRun = 0;
    if (glided) target = car.speed;
    const change = target - car.speed;
    car.speed += afloat ? clamp(change, -ROW_DRAG * dt, ROW_ACCEL * dt) : clamp(change, -BRAKING * dt, tune.accel * dt);
    if (car.speed < 0.02) car.speed = 0;
    // A nap in the passenger seat: only ashore, only for a companion (a passenger on a fare stays awake).
    if (!afloat && rider && !rider.pose) {
      still = car.speed > 0 ? 0 : still + dt;
      if (still >= NAP_AFTER !== napping) {
        napping = !napping;
        setDoze(napping);
      }
    }
    car.heading = shortest(car.heading + turn * dt);
    car.steer += (clamp(turn / TURN_RATE, -1, 1) * 0.5 - car.steer) * Math.min(1, dt * 10);

    if (car.speed > 0 && !glided) {
      const step = car.speed * dt;
      const nx = car.x + Math.sin(car.heading) * step;
      const nz = car.z + Math.cos(car.heading) * step;
      const why = blocked(nx, nz);
      if (!why) {
        car.x = nx;
        car.z = nz;
        if (route) route.stuck = 0;
      } else {
        // Slide along whatever it is rather than stopping dead: the same step turned a little either way, the side
        // nearer where the car is asked to go first. (Sliding on the map's own axes alone left a car wedged against
        // anything that ran at a slant, a bridge's edge above all.)
        const toward = shortest((ask ? Math.atan2(ask.x, ask.z) : car.heading) - car.heading);
        let slid = false;
        for (const turnBy of SLIDE_TURNS) {
          for (const side of toward >= 0 ? [1, -1] : [-1, 1]) {
            const angle = car.heading + turnBy * side;
            const sx = car.x + Math.sin(angle) * step * Math.cos(turnBy);
            const sz = car.z + Math.cos(angle) * step * Math.cos(turnBy);
            if (blocked(sx, sz)) continue;
            car.x = sx;
            car.z = sz;
            slid = true;
            break;
          }
          if (slid) break;
        }
        car.speed *= slid ? 1 - Math.min(1, dt * 3) : 0.2;
        if (why.kind === "locked" && elapsed() - lastBlocked > 2.5) {
          lastBlocked = elapsed();
          emit("blocked", why);
        }
        if (route && !slid) unstick(dt);
        else if (route) route.stuck = 0;
      }
      if (!afloat) car.spin += step / (0.31 * CAR_SCALE);
    }
    if (afloat) {
      // On the water: a little bob and sway, never the ground's lean.
      const t = elapsed();
      const k = reducedMotion ? 1 : Math.min(1, dt * 6);
      // (At anchor it lies still, so the citizen sat in it to fish stays sat in it.)
      const calm = reducedMotion || anchored;
      car.y += (WATER + (calm ? 0 : Math.sin(t * 1.7) * 0.08) - car.y) * k;
      car.pitch = calm ? 0 : Math.sin(t * 1.3) * 0.02;
      car.roll = calm ? 0 : Math.sin(t * 1.1 + 1) * 0.03 - car.steer * 0.05;
      carRoot.position.set(car.x, car.y, car.z);
      carRoot.rotation.set(0, car.heading, 0);
      boatBody.rotation.set(car.pitch, 0, car.roll);
      rowOars(dt, !anchored && (Math.abs(car.speed) > 0.6 || Boolean(route)));
      // Alongside a dock?
      const dock = dockNear(ground(), car.x, car.z);
      const next = dock ? { kind: "dock", id: dock.id } : null;
      if ((next?.id || null) !== (near?.id || null)) {
        near = next;
        emit("near", near);
      }
      onMove();
      return;
    }

    // Sit on the ground, and lean with it.
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const height = (x, z) => Math.max(ground().heightAt(x, z), WATER);
    const here = height(car.x, car.z);
    const fore = 1.3 * CAR_SCALE;
    const side = 0.8 * CAR_SCALE;
    const front = height(car.x + sin * fore, car.z + cos * fore);
    const back = height(car.x - sin * fore, car.z - cos * fore);
    const left = height(car.x + cos * side, car.z - sin * side);
    const right = height(car.x - cos * side, car.z + sin * side);
    const k = reducedMotion ? 1 : Math.min(1, dt * 14);
    car.y += (Math.max(here, (front + back) / 2) + 0.07 - car.y) * k;
    car.pitch += (Math.atan2(back - front, fore * 2) - car.pitch) * k;
    car.roll += (Math.atan2(left - right, side * 2) - car.roll) * k;

    carRoot.position.set(car.x, car.y, car.z);
    carRoot.rotation.set(0, car.heading, 0);
    // A little lean into the corner, as a toy car would.
    carBody.rotation.set(car.pitch, 0, car.roll - (reducedMotion ? 0 : car.steer * Math.min(1, car.speed / TOP_SPEED) * 0.12));
    for (const wheel of car.wheels) wheel.rotation.x = car.spin;
    for (const pivot of car.steers) pivot.rotation.y = car.steer;
    blob.position.set(car.x, car.y + 0.03, car.z);

    // What is the car beside?
    let next = null;
    let best = NEAR_GREEN;
    for (const green of ground().greens) {
      const d = Math.hypot(green.x - car.x, green.z - car.z);
      if (d < best) {
        best = d;
        next = { kind: "poi", id: green.id };
      }
    }
    if (!next && Math.hypot(ground().townGate.x - car.x, ground().townGate.z - car.z) < NEAR_TOWN) next = { kind: "town" };
    // Pulled up at a walkable district's miniature round its landmark (src/lib/district-visits.js).
    if (!next) next = nearMiniature(ground().landmarks, car);
    // Pulled up at one of the nation's waters' stops (a jetty, a bridge): where its car parks.
    // The nearest of them, so two stops whose parking is close are each found from their own (the 2027 review).
    if (!next) {
      let closest = NEAR_WATER;
      for (const stop of ground().waters?.stops || []) {
        const d = Math.hypot(stop.park.x - car.x, stop.park.z - car.z);
        if (d < closest) {
          closest = d;
          next = { kind: "water", id: stop.id };
        }
      }
    }
    if ((next?.kind || null) !== (near?.kind || null) || (next?.id || null) !== (near?.id || null)) {
      near = next;
      // A water's stop is passed on the way over every bridge: no buzz for that (a layer that offers something
      // there says so itself).
      if (near && near.kind !== "water" && !paused()) buzz(BUZZ.arrive);
      emit("near", near);
    }
    onMove();
  }

  return {
    car,
    blob,
    keys,
    stick: () => stick,
    setStick(next) {
      stick = next;
    },
    route: () => route,
    // Boating: put out from a dock, row by water to another, land there (the car brought round).
    board,
    land,
    rowTo,
    skipRow,
    afloat: () => (afloat ? { from: afloat.from, parked: { ...afloat.parked }, anchored, catches } : null),
    anchor,
    // How far along the road the car still has to go, and where to, for getState.
    routeState: () => (route ? { left: route.points.length - route.index, target: route.target, gentle: route.gentle } : null),
    near: () => near,
    setCar,
    driveTo,
    coachTo,
    stopRoute,
    updateCar,
    setTune,
    seat,
  };
}