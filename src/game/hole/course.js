// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// THE COURSE: the ground round the hole and the far hills, the lane (plinth, turf, mowing stripes), its
// bumper walls and corner posts, the tee and the cup; interior walls, planters and ponds; and the flag.
// Everything a player putts on is here. The physics knows nothing of it: it only draws what physics.js plays.
import { PHYS } from "../physics";
import { FLAG_MODEL, resolveParams } from "../asset-manifest";
import { spawnAsset } from "../polyfork";
import { roundedRect } from "../scene-kit";
import { TAU } from "./util";
import { createShapedCourse, surfaceOf } from "./shaped";


export function createCourse({ THREE, scene, hole, palette, highContrast, colorblind, standard, mesh, flat, decal, rng }) {
  const halfW = hole.width / 2;
  const halfL = hole.length / 2;
  const GROUND_Y = -0.42;
  // A hole made of pads (hole/shaped.js) is drawn pad by pad; the old kind is one lane.
  const shaped = Array.isArray(hole.pads) && hole.pads.length > 0;
  const surface = surfaceOf(hole);
  // The height of the ground beside the lane at (x, z): flat, until a world hole's terrain arrives.
  let heightAt = () => GROUND_Y;
  const ground = mesh(new THREE.CircleGeometry(140, 48), standard(palette.floor, { flatShading: false }), { cast: false, receive: true });
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  scene.add(ground);

  const hills = [];
  if (!highContrast) {
    // The rolling hills of the interior, well out of the way of play.
    const hillMaterial = standard("#a7f3d0");
    const hillGeometry = new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const hill = mesh(hillGeometry, hillMaterial, { cast: false });
      hills.push(hill);
      const radius = 9 + rng() * 9;
      hill.scale.set(radius, radius * (0.28 + rng() * 0.18), radius);
      hill.position.set((i - 2) * 17 + (rng() - 0.5) * 8, GROUND_Y, -halfL - 26 - rng() * 16);
      scene.add(hill);
    }
  }

  const course = new THREE.Group();
  scene.add(course);

  const WALL_T = 0.42;
  const WALL_H = 0.5;
  const wallMaterial = standard(palette.wall);
  const capMaterial = standard(new THREE.Color(palette.wall).lerp(new THREE.Color("#ffffff"), 0.45).getStyle());
  let plinth = null;
  let turf = null;
  let landmarks = [];
  if (shaped) {
    ({ landmarks } = createShapedCourse({ THREE, hole, course, palette, colorblind, standard, mesh, flat, groundY: GROUND_Y, wallMaterial, capMaterial }));
  } else {
    plinth = mesh(new THREE.BoxGeometry(hole.width + 1.5, 0.5, hole.length + 1.5), standard(palette.ink), { receive: true });
    plinth.position.y = -0.29;
    course.add(plinth);

    turf = mesh(new THREE.BoxGeometry(hole.width, 0.5, hole.length), standard(palette.turf), { cast: false, receive: true });
    turf.position.y = -0.25;
    course.add(turf);

    // Mowing stripes.
    const STRIPES = 9;
    const stripeGeometry = new THREE.PlaneGeometry(hole.width, hole.length / STRIPES);
    const stripeMaterial = flat("#ffffff", { transparent: true, opacity: colorblind ? 0.24 : 0.12 });
    for (let i = 0; i < STRIPES; i += 2) {
      const stripe = decal(stripeGeometry, stripeMaterial, 0.002, 1);
      stripe.position.z = -halfL + (i + 0.5) * (hole.length / STRIPES);
      course.add(stripe);
    }

    // Chunky bumper walls with a pale cap, and ball-topped corner posts.
    function addWall(sx, sz, x, z) {
      const body = mesh(new THREE.BoxGeometry(sx, WALL_H, sz), wallMaterial, { receive: true });
      body.position.set(x, WALL_H / 2 - 0.02, z);
      course.add(body);
      const cap = mesh(new THREE.BoxGeometry(sx + 0.06, 0.09, sz + 0.06), capMaterial);
      cap.position.set(x, WALL_H + 0.02, z);
      course.add(cap);
    }
    addWall(WALL_T, hole.length + WALL_T * 2, -(halfW + WALL_T / 2), 0);
    addWall(WALL_T, hole.length + WALL_T * 2, halfW + WALL_T / 2, 0);
    addWall(hole.width, WALL_T, 0, -(halfL + WALL_T / 2));
    addWall(hole.width, WALL_T, 0, halfL + WALL_T / 2);

    const postGeometry = new THREE.CylinderGeometry(0.3, 0.34, 0.95, 10);
    const finialGeometry = new THREE.SphereGeometry(0.33, 12, 8);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = mesh(postGeometry, standard(palette.ink));
        post.position.set(sx * (halfW + WALL_T / 2), 0.45, sz * (halfL + WALL_T / 2));
        course.add(post);
        const finial = mesh(finialGeometry, standard(palette.accent, { roughness: 0.4 }));
        finial.position.set(post.position.x, 1.08, post.position.z);
        course.add(finial);
      }
    }
  }

  // Tee mat.
  const teeRim = decal(new THREE.CircleGeometry(0.74, 28), flat(palette.ink), 0.004, 2);
  const teeMat = decal(new THREE.CircleGeometry(0.64, 28), flat("#fef08a"), 0.006, 3);
  teeRim.position.set(hole.tee.x, 0.004 + surface(hole.tee.x, hole.tee.z), hole.tee.z);
  teeMat.position.set(hole.tee.x, 0.006 + surface(hole.tee.x, hole.tee.z), hole.tee.z);
  course.add(teeRim, teeMat);

  // The cup: a gold collar round a dark hole. The turf hides the ball as it drops below y=0.
  const cupCollar = decal(new THREE.RingGeometry(0.4, 0.58, 32), flat("#facc15"), 0.005, 2);
  const cupHole = decal(new THREE.CircleGeometry(0.41, 32), flat("#0f172a"), 0.007, 3);
  cupCollar.position.set(hole.cup.x, 0.005 + surface(hole.cup.x, hole.cup.z), hole.cup.z);
  cupHole.position.set(hole.cup.x, 0.007 + surface(hole.cup.x, hole.cup.z), hole.cup.z);
  course.add(cupCollar, cupHole);

  // ---------------------------------------------------------------------------------------------
  // Terrain: the hole's own walls, planters and ponds (see physics.js for what each does to the ball)
  // ---------------------------------------------------------------------------------------------
  // Interior walls: the same chunky board as the lane's edge, at any angle, with a round post at each end.
  const boardPostGeometry = new THREE.CylinderGeometry(1, 1, WALL_H + 0.14, 12);
  // A cushion that keeps less of the ball's speed is soft and pale (a marshmallow); one that keeps more is
  // springy and pink (taffy). docs/themed-challenges.md, mechanism 10.
  const softMaterial = standard("#fffdf7", { roughness: 0.95 });
  const springyMaterial = standard("#f2a7c4", { roughness: 0.4 });
  const ghostMaterial = new THREE.LineBasicMaterial({ color: highContrast ? "#0f172a" : "#c9c3f0", transparent: true, opacity: 0.8 });
  // Walls that come and go, for the mechanisms' drawing (hole/devices.js) to show and hide.
  const timedWalls = [];
  // The stand-ins a hero's model replaces once it arrives (a castle's walls, a frog's lips), by the hero's tag
  // (src/game/hazards.js, hazardTag; drawn over by hole/heroes.js).
  const hazardMeshes = new Map();
  const ownedBy = (part, ...objects) => {
    if (!part.hz) return;
    if (!hazardMeshes.has(part.hz)) hazardMeshes.set(part.hz, []);
    hazardMeshes.get(part.hz).push(...objects);
  };
  for (const wall of hole.walls || []) {
    const ex = wall.x2 - wall.x1;
    const ez = wall.z2 - wall.z1;
    const length = Math.hypot(ex, ez);
    const thick = wall.t || PHYS.wallThickness;
    const board = new THREE.Group();
    board.position.set((wall.x1 + wall.x2) / 2, surface((wall.x1 + wall.x2) / 2, (wall.z1 + wall.z2) / 2), (wall.z1 + wall.z2) / 2);
    board.rotation.y = -Math.atan2(ez, ex);
    const cushion = wall.k === undefined ? null : wall.k < PHYS.wallRestitution ? softMaterial : wall.k > 1 ? springyMaterial : null;
    const body = mesh(new THREE.BoxGeometry(length, WALL_H, thick), cushion || wallMaterial, { receive: true });
    body.position.y = WALL_H / 2 - 0.02;
    const cap = mesh(new THREE.BoxGeometry(length, 0.09, thick + 0.06), cushion || capMaterial);
    cap.position.y = WALL_H + 0.02;
    board.add(body, cap);
    if (wall.timed) {
      const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(length, WALL_H, thick)), ghostMaterial);
      ghost.position.copy(board.position);
      ghost.position.y += WALL_H / 2 - 0.02;
      ghost.rotation.copy(board.rotation);
      ghost.visible = false;
      course.add(ghost);
      timedWalls.push({ board, ghost, timed: wall.timed });
    }
    for (const end of [-1, 1]) {
      const post = mesh(boardPostGeometry, capMaterial);
      post.scale.set(thick / 2 + 0.04, 1, thick / 2 + 0.04);
      post.position.set((end * length) / 2, (WALL_H + 0.14) / 2 - 0.02, 0);
      board.add(post);
    }
    course.add(board);
    ownedBy(wall, board);
  }

  // Planters: raised beds the ball goes round (or, off a ramp, over). Bushes are planted on them below.
  const PLANTER_H = 0.62;
  const soilMaterial = standard(new THREE.Color(palette.turf).lerp(new THREE.Color(palette.ink), 0.45).getStyle());
  for (const block of hole.blocks || []) {
    const body = mesh(new THREE.BoxGeometry(block.w, PLANTER_H, block.d), wallMaterial, { receive: true });
    const lift = surface(block.x, block.z);
    body.position.set(block.x, lift + PLANTER_H / 2 - 0.02, block.z);
    const rim = mesh(new THREE.BoxGeometry(block.w + 0.06, 0.09, block.d + 0.06), capMaterial);
    rim.position.set(block.x, lift + PLANTER_H + 0.02, block.z);
    const soil = mesh(new THREE.BoxGeometry(Math.max(0.2, block.w - 0.44), 0.06, Math.max(0.2, block.d - 0.44)), soilMaterial, { cast: false, receive: true });
    soil.position.set(block.x, lift + PLANTER_H + 0.07, block.z);
    course.add(body, rim, soil);
    ownedBy(block, body, rim, soil);
  }

  // Ponds: a pale kerb, blue water, and ripples so that water is never told apart by colour alone.
  const waterMaterial = flat(highContrast ? "#1d4ed8" : "#38bdf8");
  const ripples = [];
  const timedPonds = [];
  for (const pond of hole.water || []) {
    const corner = Math.min(0.5, pond.w / 2, pond.d / 2);
    const kerb = decal(new THREE.ShapeGeometry(roundedRect(THREE, pond.w + 0.24, pond.d + 0.24, corner + 0.1)), flat(palette.cream), 0.005, 2);
    const water = decal(new THREE.ShapeGeometry(roundedRect(THREE, pond.w, pond.d, corner)), waterMaterial, 0.008, 3);
    const lift = surface(pond.x, pond.z);
    kerb.position.set(pond.x, lift + 0.005, pond.z);
    water.position.set(pond.x, lift + 0.008, pond.z);
    course.add(kerb, water);
    if (pond.timed) {
      // Drained, the pond is wet sand; a sheen spreads across it just before the water comes back.
      const bed = decal(new THREE.ShapeGeometry(roundedRect(THREE, pond.w, pond.d, corner)), flat("#e6d7b0"), 0.006, 2);
      bed.position.set(pond.x, lift + 0.006, pond.z);
      const sheen = decal(new THREE.ShapeGeometry(roundedRect(THREE, pond.w, pond.d, corner)), flat("#a9d3ea", { transparent: true, opacity: 0.7 }), 0.009, 3);
      sheen.position.set(pond.x, lift + 0.009, pond.z);
      sheen.visible = false;
      course.add(bed, sheen);
      timedPonds.push({ water, sheen, timed: pond.timed, ripples: [] });
    }
    const rows = Math.max(1, Math.floor(pond.d / 1.3));
    for (let i = 0; i < rows; i++) {
      const width = Math.min(1.1, pond.w * 0.4);
      const ripple = decal(new THREE.ShapeGeometry(roundedRect(THREE, width, 0.1, 0.05)), flat("#ffffff", { transparent: true, opacity: 0.7 }), 0.011, 4);
      const homeX = pond.x + (i % 2 ? 0.22 : -0.22) * pond.w;
      ripple.position.set(homeX, lift + 0.011, pond.z - pond.d / 2 + ((i + 0.5) * pond.d) / rows);
      course.add(ripple);
      ripples.push({ mesh: ripple, homeX, phase: i * 1.9 + pond.x });
      if (pond.timed) timedPonds[timedPonds.length - 1].ripples.push(ripple);
    }
  }

  return {
    course,
    ground,
    hills,
    turf,
    plinth,
    capMaterial,
    ripples,
    landmarks,
    timedWalls,
    timedPonds,
    hazardMeshes,
    // The height of the playing surface at (x, z): 0 on the old lane, the pad's own on a shaped hole.
    surfaceAt: surface,
    GROUND_Y,
    PLANTER_H,
    // The height of the ground beside the lane at (x, z); a world hole's terrain slice replaces it.
    groundAt: (x, z) => heightAt(x, z),
    setGroundAt(fn) {
      heightAt = fn;
    },
  };
}

// The flag on the cup: a pole and pennant until Polyfork's arrives. It bends when the ball rattles in.
export function createFlag({ THREE, hole, course, standard, mesh, disposeTree, fitModel, popIn, tickers, palette }) {
  const flagRoot = new THREE.Group();
  flagRoot.position.set(hole.cup.x, surfaceOf(hole)(hole.cup.x, hole.cup.z), hole.cup.z);
  course.add(flagRoot);
  let flagFlexNode = null;
  let flagFlex = 0;
  {
    const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 8), standard("#ffffff"));
    pole.position.y = 1.45;
    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(0, 0);
    pennantShape.lineTo(0.75, -0.24);
    pennantShape.lineTo(0, -0.48);
    pennantShape.closePath();
    const pennant = mesh(new THREE.ShapeGeometry(pennantShape), standard(palette.flag, { side: THREE.DoubleSide }));
    pennant.position.set(0.03, 2.85, 0);
    flagRoot.add(pole, pennant);
  }

  function upgradeFlag(mod) {
    const model = spawnAsset(mod, resolveParams(FLAG_MODEL.params, palette));
    if (!model) return;
    const holder = fitModel(model, FLAG_MODEL);
    disposeTree(flagRoot, { withMaterials: false });
    flagRoot.clear();
    flagRoot.add(holder);
    flagFlexNode = holder.getObjectByName(FLAG_MODEL.flex.part);
    if (holder.userData.tick) tickers.push(holder.userData.tick);
    popIn(holder);
  }

  return {
    root: flagRoot,
    upgrade: upgradeFlag,
    // The ball has dropped: the pin bends. (Or a new start: it stands straight.)
    bend(on) {
      flagFlex = on ? 1 : 0;
    },
    update(dt, elapsed) {
      if (flagFlex > 0.01) {
        flagFlex *= Math.pow(0.95, dt * 60);
        const bend = Math.sin(elapsed * 16) * flagFlex * 0.32;
        if (flagFlexNode) flagFlexNode.rotation[FLAG_MODEL.flex.axis] = bend;
        else flagRoot.rotation.x = bend;
      }
    },
  };
}
