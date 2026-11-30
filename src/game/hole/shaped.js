// Part of the hole engine (src/game/engine.js). three.js is injected, never imported (cdn.js says why).
//
// A SHAPED HOLE: a hole made of pads of turf (src/game/course.js, docs/course-pieces.md) instead of one
// rectangle. Each pad is a block of turf whose top is the playing surface (raised, or tilted for a climb or a
// sidehill), with mowing stripes running the way play runs across it. Every edge the physics keeps the ball off is
// a board: a rail round an open side, a retaining wall where one pad steps down to another. Pipes are a mouth on
// one pad, an exit on another, and a run of pipe through the gaps between. The ground the route wraps round is
// garden, and the set piece's plot gets a stand-in until its Polyfork model is placed (docs/course-pieces.md,
// Phase C).
//
// Drawing only: the physics knows nothing of any of this, it only plays the pads in course.js.
import { courseOf, heightOn, padAt } from "../course";

// The height of the playing surface at (x, z): the pad's, or the old lane's 0 where there are no pads.
export function surfaceOf(hole) {
  const shape = hole && Array.isArray(hole.pads) && hole.pads.length ? courseOf(hole) : null;
  if (!shape) return () => 0;
  return (x, z) => {
    const pad = padAt(shape, x, z);
    return pad ? heightOn(pad, x, z) : 0;
  };
}

// Lay a flat geometry (drawn in x/y, as THREE.Shape and Circle geometries are) on the surface: turned to lie in x/z,
// moved to (x, z), and every point raised to the surface beneath it plus `lift`. Tilted turf takes it on the slant.
export function drape(geometry, surface, x, z, lift) {
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(x, 0, z);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) position.setY(i, surface(position.getX(i), position.getZ(i)) + lift);
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// A box from `bottom` up to a top that follows `top(x, z)`, over the rectangle (x0..x1, z0..z1). Built from a
// BoxGeometry so it keeps the box's faces and normals; only the top's corners are moved.
function slabGeometry(THREE, x0, x1, z0, z1, bottom, top) {
  const geometry = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0);
  geometry.translate((x0 + x1) / 2, 0.5, (z0 + z1) / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, position.getY(i) > 0.5 ? top(position.getX(i), position.getZ(i)) : bottom);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

export function createShapedCourse({ THREE, hole, course, palette, colorblind, standard, mesh, flat, groundY, wallMaterial, capMaterial }) {
  const shape = courseOf(hole);
  const surface = surfaceOf(hole);
  const base = groundY - 0.3;
  const WALL_T = 0.42;
  const RAIL_H = 0.5;
  const STEP_T = 0.2;

  const turfMaterial = standard(palette.turf);
  const sideMaterial = standard(new THREE.Color(palette.turf).lerp(new THREE.Color(palette.ink), 0.35).getStyle());
  const stripeMaterial = flat("#ffffff", { transparent: true, opacity: colorblind ? 0.24 : 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const plinthMaterial = standard(palette.ink);

  // The pads: an ink plinth a little wider than the turf, and the turf on it.
  for (const pad of shape.pads) {
    const top = (x, z) => heightOn(pad, x, z);
    const plinth = mesh(slabGeometry(THREE, pad.minX - 0.06, pad.maxX + 0.06, pad.minZ - 0.06, pad.maxZ + 0.06, base, (x, z) => top(x, z) - 0.12), plinthMaterial, { receive: true });
    const turf = mesh(slabGeometry(THREE, pad.minX, pad.maxX, pad.minZ, pad.maxZ, base + 0.05, top), [sideMaterial, sideMaterial, turfMaterial, sideMaterial, sideMaterial, sideMaterial], { cast: false, receive: true });
    course.add(plinth, turf);

    // Mowing stripes across the way play runs, so a turn in the route is a turn in the stripes.
    const along = pad.dir === "e" || pad.dir === "w" ? "x" : "z";
    const span = along === "z" ? pad.d : pad.w;
    const count = Math.max(1, Math.round(span / 1.6));
    const step = span / count;
    for (let i = 0; i < count; i += 2) {
      const width = along === "z" ? pad.w : step;
      const depth = along === "z" ? step : pad.d;
      const cx = along === "z" ? pad.x : pad.minX + (i + 0.5) * step;
      const cz = along === "z" ? pad.minZ + (i + 0.5) * step : pad.z;
      const geometry = drape(new THREE.PlaneGeometry(width, depth, 2, 2), top, cx, cz, 0.003);
      const stripe = new THREE.Mesh(geometry, stripeMaterial);
      stripe.renderOrder = 1;
      course.add(stripe);
    }
  }

  // The edges: a rail round an open side, outside the turf as the old lane's walls were; a thin retaining wall
  // on the line where one pad steps down to another, standing on the lower and topped above the higher.
  const railGeometry = (edge, thick, offset) => {
    const own = padAt(shape, (edge.x1 + edge.x2) / 2 - edge.nx * 0.02, (edge.z1 + edge.z2) / 2 - edge.nz * 0.02);
    const height = own ? (x, z) => heightOn(own, x - edge.nx * offset, z - edge.nz * offset) : surface;
    const ox = edge.nx * offset;
    const oz = edge.nz * offset;
    const x0 = Math.min(edge.x1, edge.x2) + ox - (edge.nx ? thick / 2 : 0);
    const x1 = Math.max(edge.x1, edge.x2) + ox + (edge.nx ? thick / 2 : 0);
    const z0 = Math.min(edge.z1, edge.z2) + oz - (edge.nz ? thick / 2 : 0);
    const z1 = Math.max(edge.z1, edge.z2) + oz + (edge.nz ? thick / 2 : 0);
    return { x0, x1, z0, z1, height };
  };
  for (const edge of shape.edges) {
    const thick = edge.step ? STEP_T : WALL_T;
    const offset = edge.step ? 0 : WALL_T / 2;
    const r = railGeometry(edge, thick, offset);
    // A rail runs a little past its ends on an open side, so the corners close.
    const grow = edge.step ? 0 : WALL_T / 2;
    const gx = edge.nx ? 0 : grow;
    const gz = edge.nz ? 0 : grow;
    const body = mesh(slabGeometry(THREE, r.x0 - gx, r.x1 + gx, r.z0 - gz, r.z1 + gz, base, (x, z) => r.height(x, z) + RAIL_H - 0.02), wallMaterial, { receive: true });
    const cap = mesh(slabGeometry(THREE, r.x0 - gx - 0.03, r.x1 + gx + 0.03, r.z0 - gz - 0.03, r.z1 + gz + 0.03, 0, (x, z) => r.height(x, z) + RAIL_H + 0.065), capMaterial);
    // The cap is a thin strip: lift its bottom to just under its top.
    const capPosition = cap.geometry.attributes.position;
    for (let i = 0; i < capPosition.count; i++) {
      if (capPosition.getY(i) === 0) capPosition.setY(i, r.height(capPosition.getX(i), capPosition.getZ(i)) + RAIL_H - 0.025);
    }
    capPosition.needsUpdate = true;
    cap.geometry.computeVertexNormals();
    course.add(body, cap);
  }

  // Pipes: a dark mouth on the turf, a spout at the exit pointing the way the ball comes out, and the pipe itself
  // running low through the gaps between pads (hidden inside the turf where it passes under).
  const pipeMaterial = standard(palette.accent, { roughness: 0.45 });
  const mouthMaterial = flat("#0f172a");
  for (const pipe of shape.pipes) {
    const inY = surface(pipe.in.x, pipe.in.z);
    const outY = surface(pipe.out.x, pipe.out.z);
    const rim = mesh(drape(new THREE.RingGeometry(0.42, 0.6, 28), surface, pipe.in.x, pipe.in.z, 0.012), pipeMaterial, { cast: false });
    const mouth = new THREE.Mesh(drape(new THREE.CircleGeometry(0.43, 28), surface, pipe.in.x, pipe.in.z, 0.01), mouthMaterial);
    const back = { x: pipe.out.x - pipe.dir.x * 0.9, z: pipe.out.z - pipe.dir.z * 0.9 };
    const low = groundY + 0.15;
    const points = [
      new THREE.Vector3(pipe.in.x, inY - 0.2, pipe.in.z),
      new THREE.Vector3(pipe.in.x, low, pipe.in.z),
      new THREE.Vector3((pipe.in.x + back.x) / 2, low, (pipe.in.z + back.z) / 2),
      new THREE.Vector3(back.x, low, back.z),
      new THREE.Vector3(back.x, outY + 0.2, back.z),
      new THREE.Vector3(pipe.out.x - pipe.dir.x * 0.3, outY + 0.28, pipe.out.z - pipe.dir.z * 0.3),
    ];
    const run = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, "centripetal"), 40, 0.32, 10, false), pipeMaterial);
    course.add(rim, mouth, run);
  }

  // The ground the route wraps round, and the set piece's plot: low garden beds for now, a stand-in landmark on
  // the set piece (Polyfork's model replaces it; docs/course-pieces.md, Phase C).
  const bedMaterial = standard(new THREE.Color(palette.floor).lerp(new THREE.Color(palette.turf), 0.35).getStyle());
  for (const spot of hole.offCourse || []) {
    const bed = mesh(new THREE.BoxGeometry(spot.w - 0.9, 0.12, spot.d - 0.9), bedMaterial, { cast: false, receive: true });
    bed.position.set(spot.x, groundY + 0.06, spot.z);
    course.add(bed);
  }
  const landmarks = [];
  if (hole.setPiece) {
    const spot = hole.setPiece;
    const size = Math.min(spot.w, spot.d);
    const root = new THREE.Group();
    root.position.set(spot.x, groundY, spot.z);
    const plinth = mesh(new THREE.CylinderGeometry(size * 0.36, size * 0.42, 0.5, 8), standard(palette.wall), { receive: true });
    plinth.position.y = 0.25;
    const body = mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.24, size * 0.55, 8), standard(palette.cream || "#fff8e7"));
    body.position.y = 0.5 + size * 0.275;
    const top = mesh(new THREE.ConeGeometry(size * 0.24, size * 0.3, 8), standard(palette.accent, { roughness: 0.4 }));
    top.position.y = 0.5 + size * 0.55 + size * 0.15;
    root.add(plinth, body, top);
    root.userData.standIn = true;
    course.add(root);
    landmarks.push(root);
  }

  return { surface, shape, landmarks };
}
