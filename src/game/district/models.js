// Part of a walkable district's engine (src/game/district.js), which wires these together. three.js is
// injected, never imported (cdn.js says why).
//
// Every Polyfork model in the district and the understudy each shows until it arrives (or for good, if the CDN
// cannot be reached): the dune fence, the buildings and the furniture. One request per model, however many
// places it stands in. Decoration (`kind: "decor"`) has no understudy: it simply appears.
import { loadAssetModule } from "../polyfork";
import { createSpawnCache } from "../spawn-cache";
import { placeSeason, seasonalParams } from "../seasons";
import { fencePieces, propPosition } from "../district-layout";
import { buildingStandIn } from "../stand-ins";
import { creatureStandIn, landmarkStandIn } from "./stand-ins";

const DEG = Math.PI / 180;

// The layout gives the way an item's front faces in degrees clockwise from north; a Polyfork model's front
// faces +Z. This is the turn about Y that points one at the other.
export const yawFor = (ry = 0) => Math.PI - ry * DEG;

// onSettled() runs each time every model asked for so far has arrived (or failed).
// `season`: the day's season (weatherOn(day).season); the district wears it only if its province follows the year
// (src/game/seasons.js), and the map draws the district the same way (src/game/overworld/district-place.js).
export function createDistrictModels({ THREE, scene, kit, palette, district, season: daySeason = null, coarsePointer, reducedMotion, fitModel, emit, isDisposed, onSettled }) {
  const season = placeSeason(district.id, daySeason);
  const { standard, mesh, disposeTree } = kit;
  const assetProgress = { total: 0, loaded: 0, failed: 0 };
  const buildingSlots = new Map(); // id -> { building, slot, height }
  const propSlots = []; // { prop, slot, motion } (no motions here; the merger reads the shape)
  const byAsset = new Map(); // asset id -> [{ slot, spec, onPlaced }]

  function want(assetId, slot, spec, onPlaced) {
    if (!byAsset.has(assetId)) byAsset.set(assetId, []);
    byAsset.get(assetId).push({ slot, spec, onPlaced });
  }

  function propStandIn(prop) {
    const g = new THREE.Group();
    const box = (w, h, d, colour, y = h / 2) => {
      const part = mesh(new THREE.BoxGeometry(w, h, d), standard(colour));
      part.position.y = y;
      g.add(part);
    };
    if (prop.kind === "bench") {
      box(prop.width || 2, 0.1, 0.5, palette.benchBlue, 0.46);
      box((prop.width || 2) * 0.86, 0.42, 0.4, palette.ink);
    } else if (prop.kind === "post" || prop.kind === "sign") {
      const h = prop.height || 2.2;
      const pole = mesh(new THREE.CylinderGeometry(0.06, 0.08, h, 8), standard(palette.cream));
      pole.position.y = h / 2;
      g.add(pole);
      if (prop.kind === "sign") box(1.1, 0.26, 0.06, palette.pop, h * 0.82);
      else {
        const ring = mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 18), standard(palette.pop));
        ring.position.y = Math.min(h, 1.3);
        g.add(ring);
      }
    } else if (prop.kind === "bush") {
      const bush = mesh(new THREE.IcosahedronGeometry((prop.height || 1.6) * 0.62, 0), standard(palette.leafLight));
      bush.scale.y = 0.8;
      bush.position.y = (prop.height || 1.6) * 0.42;
      g.add(bush);
    } else if (prop.kind === "rail") box(prop.width || 4, 0.9, 0.12, palette.cream);
    else if (prop.kind === "lounger") box(0.7, 0.35, 1.9, palette.blush);
    else if (prop.kind === "screen") box(2.4, 1.2, 0.08, palette.blush);
    else if (prop.kind === "crate") box(0.9, 0.9, 0.9, palette.wood);
    else if (prop.kind === "boat") box(0.7, 0.4, 3.4, palette.pop);
    else if (prop.kind === "palm") {
      const h = prop.height || 6;
      const trunk = mesh(new THREE.CylinderGeometry(h * 0.025, h * 0.04, h * 0.85, 6), standard(palette.wood));
      trunk.position.y = h * 0.425;
      const crown = mesh(new THREE.ConeGeometry(h * 0.3, h * 0.25, 7), standard(palette.leafLight));
      crown.position.y = h * 0.86;
      crown.rotation.x = Math.PI;
      g.add(trunk, crown);
    } else if (prop.kind === "parasol" || prop.kind === "lamp") {
      const h = prop.height || 3;
      const pole = mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 6), standard(palette.cream));
      pole.position.y = h / 2;
      g.add(pole);
      if (prop.kind === "parasol") {
        const canopy = mesh(new THREE.ConeGeometry(h * 0.5, h * 0.22, 10), standard(prop.params?.canvasA || palette.pop));
        canopy.position.y = h * 0.92;
        g.add(canopy);
      } else box(0.35, 0.45, 0.35, palette.cream, h - 0.2);
    } else if (prop.kind === "ball") {
      const r = (prop.height || 1) / 2;
      const ball = mesh(new THREE.IcosahedronGeometry(r, 1), standard(palette.pop));
      ball.position.y = r;
      g.add(ball);
    } else if (prop.kind === "tub") box((prop.height || 1) * 0.9, prop.height || 1, (prop.height || 1) * 0.9, palette.sand || palette.cream);
    else if (prop.kind === "chair") box((prop.height || 1) * 0.66, prop.height || 1, (prop.height || 1) * 0.9, palette.blush);
    return g;
  }

  // The dune fence, in runs, with a gap at every gate.
  const { fence } = district;
  for (const piece of fencePieces(district)) {
    const slot = new THREE.Group();
    slot.position.set(piece.x, 0, piece.z);
    slot.rotation.y = piece.ry;
    const rail = mesh(new THREE.BoxGeometry(fence.length, 0.9, 0.12), standard(palette.wood));
    rail.position.y = 0.45;
    slot.add(rail);
    scene.add(slot);
    const prop = { kind: "fence", asset: fence.asset };
    propSlots.push({ prop, slot, motion: null });
    want(fence.asset, slot, { width: fence.length, params: fence.params });
  }

  // The buildings, each with its real size until its model says otherwise.
  for (const building of district.buildings) {
    const slot = new THREE.Group();
    slot.userData.buildingId = building.id;
    slot.position.set(building.x, 0, building.z);
    slot.rotation.y = yawFor(building.ry);
    slot.add(buildingStandIn(THREE, kit, palette, building.standIn));
    scene.add(slot);
    const entry = { building, slot, height: building.standIn.h };
    buildingSlots.set(building.id, entry);
    want(building.asset, slot, { params: building.params }, (holder) => {
      entry.height = holder.userData.height;
    });
  }

  // The furniture and dressing. On a phone the small things stay away.
  for (const prop of district.props) {
    if (prop.detail && coarsePointer) continue;
    const at = propPosition(prop);
    const slot = new THREE.Group();
    slot.userData.prop = { kind: prop.kind, asset: prop.asset };
    // `lift`: metres above the sand, for a thing that floats (the Upper Air's resting cloud).
    slot.position.set(at.x, prop.lift || 0, at.z);
    slot.rotation.y = yawFor(prop.ry);
    if (prop.kind !== "decor") slot.add(propStandIn(prop));
    scene.add(slot);
    propSlots.push({ prop, slot, motion: null });
    // Bunting is hung between its posts at their collar (fitModel's `hung`); everything else stands on the sand
    // at its `height` or `width`.
    const size = prop.hung ? { hung: prop.hung } : prop.height ? { height: prop.height } : prop.width ? { width: prop.width } : {};
    want(prop.asset, slot, { ...size, params: prop.params });
  }

  // The landmark: on its plinth if it has one, never merged, since it may bob or turn its sails.
  const landmarkTicks = [];
  // The part that spins (a windmill's sails), once its model is in: a layer's stage may set its turn itself
  // (`setLandmarkSpin`); null lets it spin at its own speed again.
  let spinPart = null;
  let spinAxis = "z";
  let spinRest = 0;
  let spinBase = 0;
  let spinSet = null;
  let landmarkHolder = null;
  {
    const { landmark } = district;
    const holder = new THREE.Group();
    landmarkHolder = holder;
    holder.userData.landmark = landmark.asset;
    holder.position.set(landmark.x, 0, landmark.z);
    holder.rotation.y = yawFor(landmark.ry);
    const base = landmark.pedestal?.h || 0;
    if (landmark.pedestal) {
      const { h, r } = landmark.pedestal;
      const plinth = mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 24), standard(palette.cream), { receive: true });
      plinth.position.y = h / 2;
      const band = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.3, 24), standard(landmark.colour));
      band.position.y = h * 0.7;
      holder.add(plinth, band);
    }
    const slot = new THREE.Group();
    slot.position.y = base;
    slot.add(landmarkStandIn(THREE, kit, palette, landmark));
    holder.add(slot);
    scene.add(holder);
    want(landmark.asset, slot, { ...landmark.fit, params: landmark.params }, (fitted) => {
      const part = landmark.spin?.part && fitted.getObjectByName(landmark.spin.part);
      if (part) {
        spinPart = part;
        spinAxis = landmark.spin.axis || "z";
        spinRest = Number.isFinite(landmark.spin.rest) ? landmark.spin.rest : 0;
        landmarkTicks.push((t, dt) => {
          if (spinSet === null) part.rotation[spinAxis] += landmark.spin.speed * dt;
          else part.rotation[spinAxis] = spinBase + spinSet;
        });
      }
    });
    if (landmark.bob && !reducedMotion) {
      const { amp, speed } = landmark.bob;
      landmarkTicks.push((t) => {
        slot.position.y = base + Math.sin(t * speed * Math.PI * 2) * amp;
        slot.rotation.z = Math.sin(t * speed * Math.PI) * amp * 0.5;
      });
    }
  }

  // The creatures: scenery, standing where the district puts them. Kept by id, so a layer's stage can walk one
  // (Ministry Permits 3.10, the Song for the Cows).
  const creatureSlots = new Map();
  for (const creature of district.creatures) {
    const slot = new THREE.Group();
    slot.userData.creature = creature.id;
    slot.position.set(creature.x, 0, creature.z);
    slot.rotation.y = yawFor(creature.ry);
    slot.add(creatureStandIn(THREE, kit, palette, creature));
    scene.add(slot);
    if (creature.id) creatureSlots.set(creature.id, slot);
    // Where it stands, kept for a stage to send it home to (moveActor(id, null)).
    slot.userData.home = { x: slot.position.x, y: slot.position.y, z: slot.position.z, face: slot.rotation.y };
    want(creature.asset, slot, { height: creature.height, params: creature.params });
  }

  // Repeated models are built once and copied (spawn-cache.js).
  const shared = createSpawnCache();
  function upgrade(slot, mod, spec, assetId) {
    const model = shared.spawn(mod, seasonalParams(assetId, spec.params, season));
    if (!model || isDisposed()) return null;
    const holder = fitModel(model, spec);
    for (const child of [...slot.children]) {
      slot.remove(child);
      disposeTree(child, { withMaterials: false });
    }
    slot.add(holder);
    slot.userData.upgraded = true;
    return holder;
  }

  for (const [assetId, entries] of byAsset) {
    assetProgress.total += 1;
    loadAssetModule(assetId).then((mod) => {
      if (isDisposed()) return;
      let placed = 0;
      if (mod) {
        for (const { slot, spec, onPlaced } of entries) {
          try {
            const holder = upgrade(slot, mod, spec, assetId);
            if (!holder) continue;
            onPlaced?.(holder);
            placed += 1;
          } catch (err) {
            console.warn(`[puttlandia] Could not place Polyfork asset "${assetId}", keeping the stand-in.`, err);
          }
        }
      }
      if (placed > 0) assetProgress.loaded += 1;
      else assetProgress.failed += 1;
      emit("assets", { ...assetProgress });
      if (assetProgress.loaded + assetProgress.failed === assetProgress.total) onSettled();
    });
  }

  const tickLandmark = (t, dt) => {
    for (const tick of landmarkTicks) tick(t, dt);
  };
  // A layer's stage (Ministry Permits 3.10): the landmark's spinning part turned to `radians` past where it was when the
  // stage took it, or given back to its own speed (null). Returns whether there is such a part.
  const setLandmarkSpin = (radians) => {
    if (!spinPart) return false;
    if (radians === null || !Number.isFinite(radians)) {
      spinSet = null;
      return true;
    }
    // Taken at its nearest quarter turn, so 0 is a sail straight up (the stage's peg), wherever its own speed had got to.
    // `rest`: the turn at which the model's own sails stand that way (the windmill's are drawn as an X).
    if (spinSet === null) {
      const quarter = Math.PI / 2;
      spinBase = Math.round((spinPart.rotation[spinAxis] - spinRest) / quarter) * quarter + spinRest;
    }
    spinSet = radians;
    return true;
  };
  // Where the spinning part is: its middle in the world, its reach (metres) and the way it faces (a unit vector on
  // the ground plane), or null before its model is in.
  const landmarkSpinPart = () => {
    if (!spinPart) return null;
    spinPart.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(spinPart);
    const middle = new THREE.Vector3();
    spinPart.getWorldPosition(middle);
    const size = new THREE.Vector3();
    box.getSize(size);
    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(spinPart.getWorldQuaternion(new THREE.Quaternion()));
    facing.y = 0;
    if (facing.lengthSq() < 1e-6) facing.set(0, 0, 1);
    facing.normalize();
    return { x: middle.x, y: middle.y, z: middle.z, reach: Math.max(size.x, size.y, size.z) / 2, face: { x: facing.x, z: facing.z } };
  };
  return { assetProgress, buildingSlots, propSlots, tickLandmark, setLandmarkSpin, landmarkSpinPart, landmarkSlot: () => landmarkHolder, creatureSlot: (id) => creatureSlots.get(id) || null };
}