// A car's decal and trim, drawn on its Polyfork model (docs/design/m5-pastimes.md, 7.10). Drawing only: nothing here
// touches how a car drives. The engines call it right after spawning a car's model, before placing it:
//
//   dressCar(THREE, model, { decal, trim, band })   adds a group named "finish" to the model; returns it (or null)
//   undressCar(model)                          removes it and frees what it made
//
// Where things go is found on the model itself, not stored per car: a car is long along z with its front at +z and
// stands on y = 0 (as every car in the motor pool is, src/lib/garage.js), its wheels are the nodes named `wheel-*`, and a
// decal is laid where a ray from outside first meets the body. So a car added to the motor pool is dressed with no new
// numbers. `decal` and `trim` are looks (`finishLook` in src/economy/finish.js: a hand-made design, or a generated motif
// or part in its colours); an unknown look draws nothing. `band`, [low, high],
// is the height of the body's side a decal may use, measured per car (FINISH_BAND in src/lib/garage.js); without it the
// band is found by rays, which is right for most shapes and wrong for a few (a camper's pop-top, a bus's windows).

import { FINISH_METALS, mascotById, motifById } from "@/economy/finish";
import { drawLook, lookSize } from "@/lib/decal-art";
import { THREE_VERSION } from "./cdn";
import { loadAssetModule, spawnAsset } from "./polyfork";

const LIFT = 0.012; // how far off the body a flat decal floats, so it never flickers into the paint
// A decal on a car's side fills at most this share of the side's band, so it never runs past the belt line or the sill.
export const BAND_FILL = 0.9;
// How deep a conforming decal reaches into and out of the body from where it is laid, in metres: enough for a curved
// flank to stay inside it, and little enough that it never reaches the seats behind a door.
const DEPTH = 0.3;
// A face of the body takes the decal only when it faces out this much towards where the decal is projected from (never
// the inside of a door).
const FACING = 0.15;

// Conforming decals (2026-11-18): three's DecalGeometry projects the transfer onto the body's own faces, so it follows a
// curved flank or bonnet instead of standing off it as a flat sheet. A copy of the add-on is served with three.js
// (public/vendor/three-<version>/addons/, MIT, unchanged), so it needs no other host; it imports "three" by the import
// map, the same instance. Until it has arrived, and if it never does, decals are flat sheets as before; a car dressed
// before it arrived is changed over when it does.
export const DECAL_ADDON_URL = `/vendor/three-${THREE_VERSION}/addons/DecalGeometry.js`;
let Decal = null;
let decalLoad = null;
export function loadDecals() {
  if (Decal) return Promise.resolve(Decal);
  if (typeof document === "undefined") return Promise.resolve(null);
  if (!decalLoad) {
    const url = new URL(DECAL_ADDON_URL, document.baseURI).href;
    decalLoad = import(/* @vite-ignore */ url)
      .then((mod) => {
        Decal = typeof mod?.DecalGeometry === "function" ? mod.DecalGeometry : null;
        return Decal;
      })
      .catch(() => null);
  }
  return decalLoad;
}

// Where a flank decal goes on a side, fitted to it (pure): the design's own size (`w` a share of the car's length,
// `aspect` its height over its length), made smaller, keeping its shape, when it is taller than BAND_FILL of the band,
// and its centre moved so all of it stays inside the band. { long, tall, y }.
export function fitToBand(design, carLength, band) {
  let long = design.w * carLength;
  let tall = long * design.aspect;
  const room = (band.high - band.low) * BAND_FILL;
  if (tall > room) {
    long *= room / tall;
    tall = room;
  }
  const wanted = band.low + (band.high - band.low) * (Number.isFinite(design.v) ? design.v : 0.5);
  const margin = (band.high - band.low - tall) / 2;
  const y = Math.min(band.high - tall / 2 - margin * 0.1, Math.max(band.low + tall / 2 + margin * 0.1, wanted));
  return { long, tall, y };
}

function wheelsOf(THREE, model) {
  const wheels = [];
  model.traverse((node) => {
    if (!node.isMesh && /^wheel-/.test(node.name || "")) {
      const box = new THREE.Box3().setFromObject(node);
      if (box.isEmpty()) return;
      wheels.push({ node, centre: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) });
    }
  });
  return wheels;
}

// The body's meshes, without the wheels (a ray at sill height must find the body, not a tyre).
function bodyMeshes(model) {
  const out = [];
  const skip = new Set();
  model.traverse((node) => {
    if (/^wheel-/.test(node.name || "")) node.traverse((child) => skip.add(child));
  });
  model.traverse((node) => {
    if (node.isMesh && !skip.has(node)) out.push(node);
  });
  return out;
}

// The model's measurements, all in the model's own frame (the caller has not placed it yet).
function measure(THREE, model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const wheels = wheelsOf(THREE, model);
  const wheelY = wheels.length ? wheels.reduce((sum, w) => sum + w.centre.y, 0) / wheels.length : box.min.y + (box.max.y - box.min.y) * 0.22;
  const wheelR = wheels.length ? Math.max(...wheels.map((w) => Math.max(w.size.y, w.size.z))) / 2 : (box.max.y - box.min.y) * 0.18;
  return { box, wheels, wheelY, wheelR, meshes: bodyMeshes(model) };
}

function hit(THREE, m, origin, direction) {
  const ray = new THREE.Raycaster(origin, direction.clone().normalize(), 0, 100);
  const found = ray.intersectObjects(m.meshes, false)[0];
  if (!found) return null;
  const normal = found.face ? found.face.normal.clone().transformDirection(found.object.matrixWorld).normalize() : direction.clone().negate();
  return { point: found.point.clone(), normal, object: found.object };
}

// The band of a car's side a decal may use: from the lowest height a ray from the side meets the body (above the wheels'
// centres; on a rover the body starts well above them) up to the belt line, where the windows begin (the body narrows
// sharply above it, or the ray stops meeting anything).
function bandOf(THREE, m) {
  if (m.band) return m.band;
  const { box, wheelY } = m;
  const zMid = (box.min.z + box.max.z) / 2;
  const half = (box.max.x - box.min.x) / 2;
  const step = (box.max.y - wheelY) / 32;
  // Runs of heights where the side is about equally far out; the tallest run is the body's side (a rover's chassis rail
  // under its body is a shorter run of its own).
  const runs = [];
  let run = null;
  for (let k = 0; k <= 32; k++) {
    const y = wheelY + step * k;
    const found = hit(THREE, m, new THREE.Vector3(box.max.x + 1, y, zMid), new THREE.Vector3(-1, 0, 0));
    if (found && run && Math.abs(found.point.x - run.x) < half * 0.08) {
      run.high = y;
      run.x = Math.max(run.x, found.point.x);
      continue;
    }
    if (run) runs.push(run);
    run = found ? { low: y, high: y, x: found.point.x } : null;
  }
  if (run) runs.push(run);
  const best = runs.sort((a, b) => b.high - b.low - (a.high - a.low))[0];
  m.band = best ? { low: best.low, high: Math.max(best.high, best.low + step * 2) } : { low: wheelY, high: wheelY + (box.max.y - wheelY) * 0.45 };
  return m.band;
}

function texture(THREE, look) {
  if (typeof document === "undefined") return null;
  const { w, h } = lookSize(look);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  if (!drawLook(canvas.getContext("2d"), look, w, h)) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function decalMaterial(THREE, map) {
  return new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.55, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}

// A flat plane at a body point, facing out along `normal`, with its texture's left (the design's front) towards +z.
function planeAt(THREE, material, point, normal, length, height, flip) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(length, height), material);
  plane.position.copy(point).addScaledVector(normal, LIFT);
  plane.lookAt(point.clone().add(normal));
  if (flip) plane.scale.x = -1;
  plane.renderOrder = 2;
  return plane;
}

function addDecal(THREE, m, group, look) {
  const design = look.shape;
  const map = texture(THREE, look);
  if (!map) return;
  const material = decalMaterial(THREE, map);
  const { box } = m;
  const length = box.max.z - box.min.z;
  const z = box.max.z - design.u * length;
  let long = design.w * length;
  let tall = long * design.aspect;
  if (design.anchor === "bonnet") {
    // Lying on the bonnet's top, running front to back: found by a ray straight down the car's middle.
    const found = hit(THREE, m, new THREE.Vector3(0, box.max.y + 1, z), new THREE.Vector3(0, -1, 0));
    if (!found) return;
    const width = Math.min(tall, (box.max.x - box.min.x) * 0.6);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(long, width), material);
    plane.position.copy(found.point).addScaledVector(found.normal, LIFT);
    // Lie flat (texture along the car), then tilt to the bonnet's slope.
    plane.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), found.normal);
    plane.rotateZ(Math.PI / 2);
    plane.renderOrder = 2;
    lay(THREE, group, plane, { object: found.object, point: found.point, quaternion: plane.quaternion.clone(), size: new THREE.Vector3(long, width, DEPTH), flip: false, material });
    return;
  }
  const band = bandOf(THREE, m);
  // Fitted to the side's band: a tall design (The Seven's roundel) is made smaller rather than hang past the belt line.
  const fitted = fitToBand(design, length, band);
  long = fitted.long;
  tall = fitted.tall;
  const y = fitted.y;
  for (const side of [1, -1]) {
    const found = hit(THREE, m, new THREE.Vector3(side * (box.max.x + 1), y, z), new THREE.Vector3(-side, 0, 0));
    if (!found) continue;
    // Keep the plane upright on a sloping flank: its normal flattened to the side.
    const normal = new THREE.Vector3(found.normal.x, 0, found.normal.z);
    if (normal.lengthSq() < 0.2) normal.set(side, 0, 0);
    normal.normalize();
    // On the right (+x) the texture's left already points forward; on the left it is mirrored to match, unless the
    // design must read the same way round on both sides (a number, a flower).
    const flip = side < 0 && design.mirror !== false;
    const plane = planeAt(THREE, material, found.point, normal, long, tall, flip);
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(normal, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    lay(THREE, group, plane, { object: found.object, point: found.point, quaternion, size: new THREE.Vector3(long, tall, DEPTH), flip, material });
  }
}

// Lays a decal: projected onto the body when the add-on is here, else the flat sheet for now, changed over when it comes.
// `spot` is in the frame `group`'s children are placed in (the model's, as the world sees it at dressing time).
function lay(THREE, group, plane, spot) {
  if (Decal) {
    const mesh = conform(THREE, spot, null);
    if (mesh) {
      group.add(mesh);
      plane.geometry.dispose();
      return;
    }
  }
  group.add(plane);
  (group.userData.flat ||= []).push({ plane, spot });
  loadDecals().then(() => upgrade(THREE, group));
}

// The flat sheets of a car dressed before the add-on arrived, swapped for projected decals where the car now stands.
function upgrade(THREE, group) {
  if (!Decal || !group.parent || !group.userData.flat?.length) return;
  const flat = group.userData.flat;
  group.userData.flat = [];
  group.updateMatrixWorld(true);
  for (const { plane, spot } of flat) {
    const mesh = conform(THREE, spot, group.matrixWorld);
    if (!mesh) continue;
    group.remove(plane);
    plane.geometry.dispose();
    group.add(mesh);
  }
}

// A decal projected onto `spot.object`, as a mesh in `group`'s frame (`frame`: the group's world matrix now, or null when
// the group is not placed yet and its frame is the world's). Faces turned away from the projector are left out (the
// inside of a door), and the left side's transfer is mirrored like the flat sheet's. Null when nothing is hit.
function conform(THREE, spot, frame) {
  try {
    const { object, material } = spot;
    if (!object?.isMesh || !object.geometry?.attributes?.position) return null;
    object.updateMatrixWorld(true);
    const point = spot.point.clone();
    const quaternion = spot.quaternion.clone();
    const size = spot.size.clone();
    if (frame) {
      // From the dressing-time frame to the world as it is now (the car placed, fitted, scaled).
      const position = new THREE.Vector3();
      const turn = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      frame.decompose(position, turn, scale);
      point.applyMatrix4(frame);
      quaternion.premultiply(turn);
      size.multiplyScalar(scale.x);
    }
    const geometry = new Decal(object, point, new THREE.Euler().setFromQuaternion(quaternion), size);
    const kept = facingOut(THREE, geometry, new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion), spot.flip);
    geometry.dispose();
    if (!kept) return null;
    if (frame) kept.applyMatrix4(frame.clone().invert());
    const mesh = new THREE.Mesh(kept, material);
    mesh.renderOrder = 2;
    mesh.name = "finish-decal";
    return mesh;
  } catch {
    return null;
  }
}

// The projected faces that face out towards the projector, with the left side's transfer mirrored; null when none.
function facingOut(THREE, geometry, towards, flip) {
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const nor = geometry.getAttribute("normal");
  if (!pos || pos.count < 3) return null;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const keep = { position: [], uv: [], normal: [] };
  for (let i = 0; i + 2 < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    const face = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    if (face.dot(towards) < FACING) continue;
    for (let k = i; k < i + 3; k++) {
      keep.position.push(pos.getX(k), pos.getY(k), pos.getZ(k));
      keep.uv.push(flip ? 1 - uv.getX(k) : uv.getX(k), uv.getY(k));
      if (nor) keep.normal.push(nor.getX(k), nor.getY(k), nor.getZ(k));
    }
  }
  if (!keep.position.length) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(keep.position, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(keep.uv, 2));
  if (keep.normal.length) out.setAttribute("normal", new THREE.Float32BufferAttribute(keep.normal, 3));
  else out.computeVertexNormals();
  return out;
}

// ---- Trims ------------------------------------------------------------------------------------------------------------

// Adds `mesh` to `parent` so it sits at `worldPos` facing `worldQuat`, whatever the parent's own transform (a wheel
// spins, so its ring is the wheel's child).
function attach(THREE, parent, mesh, worldPos, worldQuat) {
  parent.updateMatrixWorld(true);
  const inverse = parent.matrixWorld.clone().invert();
  mesh.position.copy(worldPos).applyMatrix4(inverse);
  const parentQuat = new THREE.Quaternion();
  parent.getWorldQuaternion(parentQuat);
  mesh.quaternion.copy(parentQuat.invert().multiply(worldQuat));
  parent.add(mesh);
  return mesh;
}

const material = (THREE, color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });

// The first flat place on top from the front: the bonnet, or on a car with no bonnet (a van, a camper) the roof's front.
function bonnetTop(THREE, m) {
  const { box } = m;
  const length = box.max.z - box.min.z;
  for (let k = 1; k <= 12; k++) {
    const tried = hit(THREE, m, new THREE.Vector3(0, box.max.y + 1, box.max.z - length * 0.06 * k), new THREE.Vector3(0, -1, 0));
    if (tried && tried.normal.y > 0.8) return tried;
  }
  return null;
}

// Bonnet mascots (owner, 2026-11-14), each from primitives in two colours `a` and `b`, `s` the car's scale, facing +z.
const MASCOT = {
  duck(THREE, s, a, b) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), material(THREE, a));
    body.scale.set(1, 0.7, 1.25);
    body.position.set(0, s * 0.6, -s * 0.15);
    const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.62, 12, 10), material(THREE, a));
    head.position.set(0, s * 1.35, s * 0.55);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(s * 0.22, s * 0.5, 8), material(THREE, b));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, s * 1.25, s * 1.15);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(s * 0.3, s * 0.5, 8), material(THREE, a));
    tail.rotation.x = -Math.PI / 3;
    tail.position.set(0, s * 0.9, -s * 1.3);
    g.add(body, head, beak, tail);
    for (const x of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(s * 0.09, 6, 6), material(THREE, "#1F1B4D"));
      eye.position.set(x * s * 0.42, s * 1.5, s * 0.85);
      g.add(eye);
    }
    return g;
  },
  flamingo(THREE, s, a, b) {
    const g = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.06, s * 0.06, s * 1.1, 6), material(THREE, b));
    leg.position.y = s * 0.55;
    const body = new THREE.Mesh(new THREE.SphereGeometry(s * 0.6, 12, 10), material(THREE, a));
    body.scale.set(0.8, 0.6, 1.2);
    body.position.set(0, s * 1.25, -s * 0.1);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.1, s * 0.12, s * 0.9, 8), material(THREE, a));
    neck.position.set(0, s * 1.75, s * 0.45);
    neck.rotation.x = 0.35;
    const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.2, 10, 8), material(THREE, a));
    head.position.set(0, s * 2.2, s * 0.6);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(s * 0.08, s * 0.3, 6), material(THREE, b));
    beak.rotation.x = Math.PI / 2 + 0.6;
    beak.position.set(0, s * 2.1, s * 0.82);
    g.add(leg, body, neck, head, beak);
    return g;
  },
  star(THREE, s, a, b) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const angle = Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? s * 0.45 : s;
      if (k) shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: s * 0.3, bevelEnabled: false }), material(THREE, a, { metalness: 0.2 }));
    star.rotation.y = Math.PI / 2;
    star.position.set(-s * 0.15, s * 1.25, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.08, s * 0.1, s * 0.4, 8), material(THREE, b));
    post.position.y = s * 0.2;
    g.add(star, post);
    return g;
  },
  rocket(THREE, s, a, b) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.35, s * 0.35, s * 1.3, 14), material(THREE, a, { metalness: 0.2 }));
    body.position.y = s * 0.85;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(s * 0.35, s * 0.6, 14), material(THREE, b));
    nose.position.y = s * 1.8;
    g.add(body, nose);
    for (let k = 0; k < 3; k++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(s * 0.06, s * 0.45, s * 0.35), material(THREE, b));
      const angle = (k / 3) * Math.PI * 2;
      fin.position.set(Math.cos(angle) * s * 0.38, s * 0.35, Math.sin(angle) * s * 0.38);
      fin.rotation.y = -angle;
      g.add(fin);
    }
    return g;
  },
  windmill(THREE, s, a, b) {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.3, s * 0.5, s * 1.4, 8), material(THREE, a));
    tower.position.y = s * 0.7;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(s * 0.38, s * 0.45, 8), material(THREE, b));
    cap.position.y = s * 1.6;
    g.add(tower, cap);
    for (let k = 0; k < 4; k++) {
      const sail = new THREE.Mesh(new THREE.BoxGeometry(s * 0.04, s * 0.9, s * 0.25), material(THREE, b));
      const angle = Math.PI / 4 + (k * Math.PI) / 2;
      sail.position.set(0, s * 1.3 + Math.cos(angle) * s * 0.45, s * 0.42 + Math.sin(angle) * 0);
      sail.position.x = Math.sin(angle) * s * 0.45;
      sail.rotation.z = -angle;
      sail.position.z = s * 0.42;
      g.add(sail);
    }
    return g;
  },
  cow(THREE, s, a, b) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, s * 0.7, s * 1.4), material(THREE, a));
    body.position.y = s * 0.85;
    const head = new THREE.Mesh(new THREE.BoxGeometry(s * 0.6, s * 0.55, s * 0.5), material(THREE, a));
    head.position.set(0, s * 1.15, s * 0.9);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(s * 0.5, s * 0.25, s * 0.15), material(THREE, b));
    muzzle.position.set(0, s * 1.0, s * 1.2);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(s * 0.92, s * 0.4, s * 0.5), material(THREE, b));
    patch.position.set(0, s * 0.95, -s * 0.2);
    g.add(body, head, muzzle, patch);
    for (const [x, z] of [
      [-0.3, 0.5],
      [0.3, 0.5],
      [-0.3, -0.5],
      [0.3, -0.5],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(s * 0.18, s * 0.5, s * 0.18), material(THREE, a));
      leg.position.set(x * s, s * 0.25, z * s);
      g.add(leg);
    }
    return g;
  },
  cupcake(THREE, s, a, b) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.6, s * 0.45, s * 0.6, 12), material(THREE, b));
    cup.position.y = s * 0.3;
    const icing = new THREE.Mesh(new THREE.SphereGeometry(s * 0.62, 14, 10), material(THREE, a));
    icing.scale.y = 0.7;
    icing.position.y = s * 0.7;
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 8, 8), material(THREE, "#C8322B"));
    cherry.position.y = s * 1.18;
    g.add(cup, icing, cherry);
    return g;
  },
};

// The bonnet mascots' own model (models/props/bonnet-mascot.mjs, owner 2026-11-20): the primitives above stand in until it
// arrives and stay if it cannot load. The model is made the primitive's height, in the look's two colours, so a car looks
// the same either way. Drawing only; whatever happens, the primitive stays until the model is in place.
const MASCOT_MODEL = "own-bonnet-mascot";
function upgradeMascot(THREE, mascot, look) {
  const kind = mascotById(look.mascot)?.id;
  if (!kind) return;
  loadAssetModule(MASCOT_MODEL).then((mod) => {
    // Still on a car: undressCar takes the finish group off the model, so a mascot in a group that has gone is left.
    if (!mod || !mascot.parent?.parent) return;
    const params = { kind, colorway: "painted", ...(look.colors[0] ? { a: look.colors[0] } : {}), ...(look.colors[1] ? { b: look.colors[1] } : {}) };
    const model = spawnAsset(mod, params);
    if (!model) return;
    const was = new THREE.Box3().setFromObject(mascot);
    const height = was.max.y - was.min.y;
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    if (!(height > 0) || !(size.y > 0)) return;
    // Up to now, the mascot's group held only the primitives: swap them for the model, sized to their height.
    for (const child of [...mascot.children]) {
      child.traverse(freeMesh);
      child.removeFromParent();
    }
    model.scale.setScalar(height / size.y);
    model.name = "finish-mascot-model";
    mascot.add(model);
  });
}

// Trims' parts swapped for the owner's car accessories model (models/props/car-accessories.mjs, 2026-11-20) when it
// arrives. Drawing only.
const ACCESSORY_MODEL = "own-car-accessories";

// A part drawn loose in the finish group (`primitive`), swapped for the model once it is in: the model stands at `at`
// ([x, y, z] in the group's frame), turned `turn` about y, made `width` wide (and `height` tall, if given, so a flap
// reaches as low as the primitive did). The primitive stays until then.
function upgradeWhenReady(THREE, primitive, params, width, at, turn = 0, height = 0) {
  loadAssetModule(ACCESSORY_MODEL).then((mod) => {
    const group = primitive.parent;
    if (!mod || !group?.parent) return;
    const model = spawnAsset(mod, params);
    if (!model) return;
    const own = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    if (!(own.x > 0) || !(width > 0)) return;
    primitive.traverse(freeMesh);
    primitive.removeFromParent();
    model.scale.setScalar(width / own.x);
    if (height > 0 && own.y > 0) model.scale.y = height / own.y;
    model.position.set(at[0], at[1], at[2]);
    model.rotation.y = turn;
    group.add(model);
  });
}

const TRIMS = {
  // Wheel rings, on the wheels themselves so they turn with them.
  rings(THREE, m, group, made, look) {
    const ringMaterial = material(THREE, look.colors[0] || "#FFFFFF", { roughness: 0.6 });
    made.push(ringMaterial);
    for (const wheel of m.wheels) {
      const side = Math.sign(wheel.centre.x) || 1;
      const r = Math.max(wheel.size.y, wheel.size.z) / 2;
      const geometry = new THREE.RingGeometry(r * 0.52, r * 0.74, 28);
      made.push(geometry);
      const ring = new THREE.Mesh(geometry, ringMaterial);
      ring.name = "finish-whitewall";
      const at = wheel.centre.clone();
      at.x += side * (wheel.size.x / 2 + 0.004);
      const facing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(side, 0, 0));
      attach(THREE, wheel.node, ring, at, facing);
    }
  },
  // A strip along each flank, in chrome, brass or copper.
  strip(THREE, m, group, made, look) {
    const { box } = m;
    const band = bandOf(THREE, m);
    const y = band.low + (band.high - band.low) * 0.55;
    const length = (box.max.z - box.min.z) * 0.62;
    const zMid = (box.max.z + box.min.z) / 2;
    const metal = FINISH_METALS[look.finish] || FINISH_METALS.chrome;
    const bar = material(THREE, metal.color, { metalness: metal.metalness, roughness: metal.roughness });
    for (const side of [1, -1]) {
      const found = hit(THREE, m, new THREE.Vector3(side * (box.max.x + 1), y, zMid), new THREE.Vector3(-side, 0, 0));
      if (!found) continue;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, length), bar);
      mesh.position.set(found.point.x + side * 0.012, y, zMid);
      group.add(mesh);
    }
  },
  mascot(THREE, m, group, made, look) {
    const make = MASCOT[mascotById(look.mascot)?.id];
    const found = make ? bonnetTop(THREE, m) : null;
    if (!found) return;
    const s = (m.box.max.x - m.box.min.x) * 0.13;
    const mascot = make(THREE, s, look.colors[0], look.colors[1]);
    mascot.name = "finish-mascot";
    mascot.position.copy(found.point);
    group.add(mascot);
    upgradeMascot(THREE, mascot, look);
  },
  // Mud flaps behind the rear wheels, with a round emblem when it has a second colour.
  flaps(THREE, m, group, made, look) {
    const rear = m.wheels.length ? Math.min(...m.wheels.map((w) => w.centre.z)) : m.box.min.z + 0.8;
    const flapMaterial = material(THREE, look.colors[0] || "#1F1B4D", { roughness: 0.8 });
    for (const wheel of m.wheels.filter((w) => Math.abs(w.centre.z - rear) < 0.05)) {
      const r = Math.max(wheel.size.y, wheel.size.z) / 2;
      const flap = new THREE.Mesh(new THREE.BoxGeometry(wheel.size.x * 1.05, r * 1.15, 0.03), flapMaterial);
      flap.position.set(wheel.centre.x, wheel.centre.y - r * 0.28 + 0.02, wheel.centre.z - r * 1.18);
      if (look.colors[1]) {
        const emblem = new THREE.Mesh(new THREE.CircleGeometry(r * 0.22, 16), material(THREE, look.colors[1]));
        emblem.position.z = -0.017;
        emblem.rotation.y = Math.PI;
        flap.add(emblem);
      }
      group.add(flap);
      // The model hangs from its bracket, at the flap's top edge, facing back (-z). Its rubber (`detail`) takes the
      // flap's colour; it has no emblem, so the second colour is the primitive's alone.
      const top = [flap.position.x, flap.position.y + r * 0.575, flap.position.z];
      upgradeWhenReady(THREE, flap, { kind: "mud-flap", colorway: "black", main: "#33312f", detail: look.colors[0] || "#1F1B4D" }, wheel.size.x * 1.05, top, Math.PI, r * 1.15);
    }
  },
  spots(THREE, m, group) {
    const { box } = m;
    const band = bandOf(THREE, m);
    const metal = FINISH_METALS.chrome;
    const chrome = material(THREE, metal.color, { metalness: metal.metalness, roughness: metal.roughness });
    const lens = material(THREE, "#FFF6C2", { emissive: "#FFE9A8", emissiveIntensity: 0.6, roughness: 0.3 });
    const width = box.max.x - box.min.x;
    const r = width * 0.075;
    for (const side of [1, -1]) {
      const y = band.low + (band.high - band.low) * 0.2;
      const found = hit(THREE, m, new THREE.Vector3(side * width * 0.27, y, box.max.z + 1), new THREE.Vector3(0, 0, -1));
      if (!found) continue;
      const lamp = new THREE.Group();
      const can = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, r * 0.9, 14), chrome);
      can.rotation.x = Math.PI / 2;
      const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 14), lens);
      face.position.z = r * 0.46;
      lamp.add(can, face);
      lamp.position.set(found.point.x, y, found.point.z + r * 0.5);
      group.add(lamp);
      // The model's lamp stands on its bracket, so it sits a little lower than the lamp's centre.
      upgradeWhenReady(THREE, lamp, { kind: "spotlamp", colorway: "chrome" }, r * 2.1, [lamp.position.x, y - r, lamp.position.z - r * 0.4]);
    }
  },
};

export function dressCar(THREE, model, { decal, trim, band } = {}) {
  if (!THREE || !model) return null;
  undressCar(model);
  const decalLook = decal?.kind === "decal" && (decal.design || motifById(decal.motif)) && decal.shape ? decal : null;
  const trimLook = trim?.kind === "trim" && Object.hasOwn(TRIMS, trim.part) ? trim : null;
  if (!decalLook && !trimLook) return null;
  const m = measure(THREE, model);
  if (Array.isArray(band) && band.length === 2 && band.every(Number.isFinite) && band[1] > band[0]) m.band = { low: band[0], high: band[1] };
  const group = new THREE.Group();
  group.name = "finish";
  const made = [];
  if (decalLook) addDecal(THREE, m, group, decalLook);
  if (trimLook) TRIMS[trimLook.part](THREE, m, group, made, { colors: [], ...trimLook });
  group.userData.made = made;
  // Everything above was placed in the model's frame as the world sees it; undo the model's own transform, if it has one.
  group.applyMatrix4(model.matrixWorld.clone().invert());
  model.add(group);
  return group;
}

function freeMesh(node) {
  if (!node.isMesh) return;
  node.geometry?.dispose();
  const materials = Array.isArray(node.material) ? node.material : [node.material];
  for (const material of materials) {
    material?.map?.dispose();
    material?.dispose();
  }
}

export function undressCar(model) {
  if (!model) return;
  const group = model.getObjectByName("finish");
  if (group) {
    group.traverse(freeMesh);
    for (const thing of group.userData.made || []) thing.dispose?.();
    group.removeFromParent();
  }
  // Whitewalls ride on the wheels themselves, so they turn with them.
  const rings = [];
  model.traverse((node) => {
    if (node.name === "finish-whitewall") rings.push(node);
  });
  for (const ring of rings) {
    ring.geometry?.dispose();
    ring.removeFromParent();
  }
}
