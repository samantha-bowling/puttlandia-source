// Part of a walkable district's engine (src/game/district.js), which wires these together. three.js is
// injected, never imported (cdn.js says why).
//
// The sky, the light and the ground: the district's sand square standing in the sea, the lagoon's pools of
// water with their wet edge, the shore path round them and the way in from every gate. Returns the sun, which
// the camera moves with the view.
//
// The day's weather lies on all of it as it does on Puttington (src/game/town/ground.js): `tint` (weather-fx.js
// sceneTint) colours the sky, the fog and the light; under snow the sand and the country go white, near enough;
// after rain there are puddles along the paths.
import { canvasTexture } from "../scene-kit";
import { coastOutline } from "../coast";
import { districtWays, shorePath } from "../district-layout";
import { lagoonOutline } from "./lagoon-shape";
import { footpathSeed, greenMesh, groundGeometry, wayParts } from "./footpath";
import { grassy, rimeColour } from "../seasons";

// `season`: the season the district wears (src/game/seasons.js placeSeason), for the frost's rime on its grass.
export function buildDistrictGround({ THREE, scene, kit, palette: given, district, highContrast, coarsePointer, tint = null, weather = null, season = null }) {
  const weathered = tint && !tint.fair && !highContrast;
  const snowy = weather?.fall === "snow" && !highContrast;
  // A frost season with no snow: a grass ground (and an inland district's grass country) a shade paler, rimed, as in
  // the garden. Sand, paving and dust are never rimed.
  const rime = (colour) => (grassy(colour) ? rimeColour(THREE, colour, { season, snowy, highContrast }) : colour);
  const base = season === "frost" && !snowy ? { ...given, sand: rime(given.sand), ...(district.setting === "inland" ? { sea: rime(given.sea) } : {}) } : given;
  // Under snow the sand and an inland district's country are white, near enough; the paths are swept.
  const palette = snowy ? { ...base, sand: "#EEF1F3", wetSand: "#D9E1E7", ...(district.setting === "inland" ? { sea: "#E9EEF1" } : {}) } : base;
  const { standard, mesh, decal, bandGeometry } = kit;
  // Flat pieces in the ground's plane ({ positions: [x, z...], colors: [r, g, b, a...] }, footpath.js) as one mesh
  // lying at height y, coloured by vertex, fading where their alpha does.
  // They draw in the see-through pass (their edges fade), so they go first in it (`order` below zero): the lagoon's
  // pieces, then rain, snow, the rainbow and puddles all draw over them, as they did over the old plain paths.
  const groundMesh = (parts, y, order) => {
    const geometry = groundGeometry(THREE, parts);
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const flat = new THREE.Mesh(geometry, material);
    flat.rotation.x = -Math.PI / 2;
    flat.position.y = y;
    flat.renderOrder = order;
    return flat;
  };
  const skyTexture = canvasTexture(THREE, 4, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, weathered ? tint.top : palette.sky);
    grad.addColorStop(0.55, weathered ? tint.horizon : palette.cream);
    grad.addColorStop(1, palette.sea);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  scene.background = skyTexture;
  // In fog the distance closes in (`fogScale`), as in Puttington.
  const fogScale = weathered ? tint.fogScale : 1;
  scene.fog = new THREE.Fog(weathered ? tint.fog : palette.sea, 60 * fogScale, 170 * fogScale);

  scene.add(new THREE.HemisphereLight("#ffffff", palette.sand, (highContrast ? 1.9 : 1.55) * (tint?.fill ?? 1)));
  const sun = new THREE.DirectionalLight("#fff4d6", 1.9 * (tint?.sun ?? 1));
  sun.position.set(14, 30, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : 2048, coarsePointer ? 1024 : 2048);
  const reach = Math.max(30, district.half);
  sun.shadow.camera.left = -reach;
  sun.shadow.camera.right = reach;
  sun.shadow.camera.top = reach;
  sun.shadow.camera.bottom = -reach;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  // The sea all round, and the sand square standing in it, its top at y = 0.
  // An inland district's sea is its own country, level with the square.
  const inland = district.setting === "inland";
  const sea = mesh(new THREE.CircleGeometry(220, 48), standard(palette.sea, { flatShading: false, roughness: inland ? 1 : 0.4 }), { cast: false, receive: true });
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = inland ? -0.03 : -0.5;
  scene.add(sea);
  const side = district.half * 2;
  if (district.coast) {
    // A natural coastline (src/game/coast.js): the sand is an island of that shape, with its shallows and foam
    // following the same edge further out.
    const flat = (inset) => {
      const shape = new THREE.Shape(coastOutline(district.coast, inset, 120).map((p) => new THREE.Vector2(p.x, -p.z)));
      return shape;
    };
    const island = new THREE.ExtrudeGeometry(flat(0), { depth: 0.8, bevelEnabled: false, curveSegments: 1 });
    island.rotateX(-Math.PI / 2);
    const sand = mesh(island, standard(palette.sand), { cast: false, receive: true });
    sand.position.y = -0.8;
    scene.add(sand);
    if (!inland) {
      const shallows = mesh(new THREE.ShapeGeometry(flat(-4.5)).rotateX(-Math.PI / 2), standard(palette.shallows, { flatShading: false, roughness: 0.4 }), { cast: false, receive: true });
      shallows.position.y = -0.46;
      const foam = mesh(new THREE.ShapeGeometry(flat(-0.8)).rotateX(-Math.PI / 2), standard(palette.foam), { cast: false });
      foam.position.y = -0.4;
      scene.add(shallows, foam);
    }
  } else {
    const sand = mesh(new THREE.BoxGeometry(side, 0.8, side), standard(palette.sand), { cast: false, receive: true });
    sand.position.y = -0.4;
    scene.add(sand);
  }
  if (!inland && !district.coast) {
    // Surf: pale shallows round the sand, and a line of foam where the waves meet it.
    const shallows = mesh(new THREE.BoxGeometry(side + 9, 0.06, side + 9), standard(palette.shallows, { flatShading: false, roughness: 0.4 }), { cast: false, receive: true });
    shallows.position.y = -0.46;
    const foam = mesh(new THREE.BoxGeometry(side + 1.6, 0.06, side + 1.6), standard(palette.foam), { cast: false });
    foam.position.y = -0.4;
    scene.add(shallows, foam);
  }
  // Named places with a colour of their own (a green, a pasture), and patches drawn only (craters).
  // The greens take a shape of their own, an edge that wanders round their circle (footpath.js; owner, 2026-11-24);
  // patches drawn only (craters) and high contrast keep the plain disc.
  const greens = highContrast ? [] : district.features.filter((f) => f.colour && !f.ice);
  for (const patch of [...district.features.filter((f) => f.colour && !greens.includes(f)), ...(district.patches || [])]) {
    const disc = decal(new THREE.CircleGeometry(patch.r, 40), highContrast ? "#f1f5f9" : patch.colour, 0.001, { order: 1 });
    disc.position.set(patch.x, 0.001, patch.z);
    scene.add(disc);
  }
  if (greens.length) scene.add(groundMesh(greens.map((f) => greenMesh(f.x, f.z, f.r, { colour: f.colour, seed: footpathSeed(district, f.id) })), 0.001, -12));

  // The lagoon: its wet edge first, then a ring of shallows, then the water, each one smooth outline round all
  // the pools (lagoon-shape.js), so the water reads as one lake rather than circles one over another.
  // In the see-through pass too, just after the lawns and paths (`seeThrough`), so the water and its wet edge stay
  // over a path that runs close; high contrast's plain paths are solid, so there they stay solid as before.
  const seeThrough = (piece, order) => {
    if (!highContrast) {
      piece.material.transparent = true;
      piece.renderOrder = order - 12;
    }
    return piece;
  };
  const outline = (level, colour, y, order) => {
    for (const piece of lagoonOutline(district, level)) {
      const shape = new THREE.Shape(piece.outer.map((p) => new THREE.Vector2(p.x, -p.z)));
      for (const hole of piece.holes) shape.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p.x, -p.z))));
      scene.add(seeThrough(decal(new THREE.ShapeGeometry(shape), colour, y, { order }), order));
    }
  };
  outline(district.shoreMargin, palette.wetSand, 0.004, 2);
  outline(0.45, palette.shallows, 0.005, 3);
  outline(0, palette.lagoon, 0.006, 4);
  // Tide pools on the sand: a rim of foam round a puddle of shallows. Drawn only; nobody is stopped by them.
  for (const pool of district.tidePools || []) {
    const rim = seeThrough(decal(new THREE.CircleGeometry(pool.r + 0.18, 28), palette.foam, 0.003, { order: 2 }), 2);
    rim.position.set(pool.x, 0.003, pool.z);
    const puddle = seeThrough(decal(new THREE.CircleGeometry(pool.r, 28), palette.shallows, 0.004, { order: 3 }), 3);
    puddle.position.set(pool.x, 0.004, pool.z);
    scene.add(rim, puddle);
  }

  // The shore path round the lagoon, a path in from each gate past where a visitor arrives to the nearest path, and
  // the streets: all drawn as footpaths (footpath.js; owner, 2026-11-24), in one mesh. High contrast keeps plain bands.
  const ring = shorePath(district);
  const ways = districtWays(district);
  if (highContrast) {
    for (const way of ways) scene.add(decal(bandGeometry(way.points.map(([x, z]) => ({ x, z })), way.width), palette.path, 0.002, { order: 1 }));
  } else {
    const parts = wayParts(district, ways, palette.path);
    scene.add(groundMesh(parts, 0.002, -11));
  }

  // Puddles along the paths after rain: flat, pale-blue patches every few metres, the same every day it rains.
  if (weather?.puddles) {
    const paths = [[...ring, ring[0]], ...(district.streets || []).map((street) => street.points.map(([x, z]) => ({ x, z })))];
    let n = 0;
    for (const path of paths) {
      for (let i = 0; i + 1 < path.length; i++) {
        const a = path[i];
        const b = path[i + 1];
        if (!a || !b || (n++ % 2)) continue;
        const size = 0.6 + ((n * 37) % 5) / 10;
        const puddle = decal(new THREE.CircleGeometry(size, 20), "#A9BCCF", 0.006, { opacity: 0.75 });
        puddle.scale.set(1.6, 1, 1);
        puddle.rotation.z = Math.atan2(b.z - a.z, b.x - a.x);
        puddle.position.set((a.x + b.x) / 2, 0.006, (a.z + b.z) / 2);
        scene.add(puddle);
      }
    }
  }

  return { sun, skyTexture };
}