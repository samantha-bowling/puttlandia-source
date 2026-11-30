// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
//
// The sky, the light, and the ground: grass, the paved circle, the road south, every path drawn on the grass
// and the paving, and the hills far off. Returns the sun, which the camera moves with the view.
import { TOWN, bearingPoint, villageSpurs } from "../town-layout";
import { canvasTexture } from "../scene-kit";
import { rimeColour } from "../seasons";

const TAU = Math.PI * 2;

// `tint` is the day's weather on the sky and the light (src/game/weather-fx.js sceneTint); `weather` the day's
// look, for what lies on the ground (puddles on the paving, snow on the grass).
// `season`: the season the square wears (src/game/seasons.js placeSeason), for the frost's rime on the grass.
export function buildGround({ THREE, scene, kit, palette, highContrast, coarsePointer, tint = null, weather = null, season = null }) {
  const { standard, mesh, decal, bandGeometry } = kit;
  const weathered = tint && !tint.fair && !highContrast;
  const skyTexture = canvasTexture(THREE, 4, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, weathered ? tint.top : palette.sky);
    grad.addColorStop(0.55, weathered ? tint.horizon : palette.cream);
    grad.addColorStop(1, weather?.fall === "snow" ? "#EEF2F5" : palette.grass);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  scene.background = skyTexture;
  scene.fog = new THREE.Fog(weathered ? tint.fog : palette.grass, 70, 190);

  scene.add(new THREE.HemisphereLight("#ffffff", palette.grass, (highContrast ? 1.9 : 1.55) * (tint?.fill ?? 1)));
  const sun = new THREE.DirectionalLight("#fff4d6", 1.9 * (tint?.sun ?? 1));
  sun.position.set(14, 30, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : 2048, coarsePointer ? 1024 : 2048);
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26;
  sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  // ---------------------------------------------------------------------------------------------
  // The ground: grass, the paved circle, and the road south
  // ---------------------------------------------------------------------------------------------
  // Under snow the grass goes white, near enough.
  // A frost season with no snow: the grass a shade paler, rimed, as in the garden (never in high contrast).
  const grassColour = weather?.fall === "snow" ? "#E9EEF1" : rimeColour(THREE, palette.grass, { season, highContrast });
  const grass = mesh(new THREE.CircleGeometry(220, 48), standard(grassColour, { flatShading: false }), { cast: false, receive: true });
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.12;
  scene.add(grass);

  const paving = mesh(new THREE.CylinderGeometry(TOWN.plazaRadius, TOWN.plazaRadius + 0.25, 0.14, 56), standard(palette.paving), { cast: false, receive: true });
  paving.position.y = -0.07;
  scene.add(paving);

  const roadLength = TOWN.road.length + 3;
  const road = mesh(new THREE.BoxGeometry(TOWN.road.halfWidth * 2 + 0.6, 0.14, roadLength), standard(palette.paving), { cast: false, receive: true });
  road.position.set(0, -0.075, TOWN.plazaRadius - 1.5 + roadLength / 2);
  scene.add(road);
  // The road carries on to the provinces, out past the Big Loop, as a paler track across the grass.
  const track = decal(new THREE.PlaneGeometry(TOWN.road.halfWidth * 2, 80), palette.paving, -0.1, { opacity: 0.7 });
  track.position.z = TOWN.plazaRadius + TOWN.road.length + 40;
  scene.add(track);

  // The paths. On the paving: an inlay for the fountain ring, the promenade and the spokes to each door.
  // On the grass: the Big Loop round the whole town and the footpaths out to it, in sand.
  const pathWidth = TOWN.paths.width;
  for (const ring of TOWN.paths.rings) {
    scene.add(decal(new THREE.RingGeometry(ring.radius - pathWidth / 2, ring.radius + pathWidth / 2, 72), palette.pavingDark, 0.004, { opacity: 0.75 }));
  }
  const innerRadius = TOWN.paths.rings[0].radius;
  const promRadius = TOWN.paths.rings[1].radius;
  for (const bearing of TOWN.paths.spokes) {
    const length = TOWN.walkRadius - innerRadius;
    const spoke = decal(new THREE.PlaneGeometry(pathWidth * 0.9, length), palette.pavingDark, 0.005, { opacity: 0.75 });
    const mid = bearingPoint(bearing, innerRadius + length / 2);
    spoke.position.set(mid.x, 0.005, mid.z);
    spoke.rotation.z = -(bearing * Math.PI) / 180;
    scene.add(spoke);
  }
  scene.add(decal(new THREE.RingGeometry(TOWN.loop.radius - TOWN.loop.width / 2, TOWN.loop.radius + TOWN.loop.width / 2, 160), palette.sand, -0.1, { order: 1 }));
  for (const foot of TOWN.paths.footpaths) {
    const pts = foot.points.map(([b, r]) => bearingPoint(b, r));
    // Across the grass: from the edge of the paving out to the Big Loop.
    const onGrass = [bearingPoint(foot.points[0][0], TOWN.plazaRadius - 0.2), ...pts.filter((p) => Math.sqrt(p.x * p.x + p.z * p.z) > TOWN.plazaRadius)];
    scene.add(decal(bandGeometry(onGrass, TOWN.loop.width * 0.9), palette.sand, -0.1, { order: 1 }));
    // On the paving, an inlay from the promenade to the edge.
    const start = pts[0];
    const edge = bearingPoint(foot.points[0][0], TOWN.plazaRadius);
    scene.add(decal(bandGeometry([start, edge], pathWidth * 0.9), palette.pavingDark, 0.005, { opacity: 0.75 }));
  }
  // No kerb round the square: the paving simply meets the grass, and a short path of the same sand as the
  // footpaths runs from its edge to each shop's front, so every building has its own way in.
  for (const building of TOWN.buildings) {
    const from = bearingPoint(building.bearing, TOWN.plazaRadius - 0.3);
    const to = bearingPoint(building.bearing, TOWN.plazaRadius + TOWN.setback + 0.4);
    scene.add(decal(bandGeometry([from, to], 1.7), palette.sand, -0.1, { order: 1 }));
  }
  // Garden paths off the Big Loop to the village's homes, school and park.
  for (const spur of villageSpurs()) {
    const pts = [bearingPoint(spur.bearing, TOWN.loop.radius), bearingPoint(spur.bearing, spur.to + 0.4)];
    scene.add(decal(bandGeometry(pts, pathWidth * 0.85), palette.sand, -0.1, { order: 1 }));
  }
  // The road, as it crosses the promenade and on to the edge of the paving, is the spoke due south.
  {
    const spoke = decal(new THREE.PlaneGeometry(pathWidth * 0.9, TOWN.walkRadius - promRadius + 1), palette.pavingDark, 0.005, { opacity: 0.5 });
    spoke.position.set(0, 0.005, (promRadius + TOWN.walkRadius) / 2);
    scene.add(spoke);
  }

  if (!highContrast) {
    // The hills of the interior, well beyond the square.
    const hillGeometry = new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2);
    const hills = [
      [-58, -70, 26, 0.3],
      [-14, -92, 34, 0.26],
      [44, -78, 28, 0.32],
      [86, -40, 22, 0.28],
      [-92, -30, 24, 0.3],
      // The camera turns all the way round, so the hills do too: without these the south, east and west
      // horizons were a flat edge of lawn.
      [96, 22, 26, 0.26],
      [70, 74, 30, 0.24],
      [8, 104, 34, 0.22],
      [-64, 82, 28, 0.27],
      [-104, 30, 26, 0.25],
    ];
    for (const [x, z, radius, squash] of hills) {
      const hill = mesh(hillGeometry, standard(palette.grassDark), { cast: false });
      hill.scale.set(radius, radius * squash, radius);
      hill.position.set(x, -0.12, z);
      scene.add(hill);
    }
  }

  // Puddles on the paving after rain: flat, pale-blue patches clear of the fountain and the doors' spokes.
  if (weather?.puddles) {
    const spots = [[30, 6.2, 1.1], [100, 10.5, 0.8], [150, 6, 0.9], [210, 11, 1.2], [255, 7.2, 0.7], [320, 10, 1]];
    for (const [bearing, radius, size] of spots) {
      const a = (bearing * Math.PI) / 180;
      const puddle = decal(new THREE.CircleGeometry(size, 20), "#A9BCCF", 0.006, { opacity: 0.75 });
      puddle.scale.set(1.6, 1, 1);
      puddle.position.set(Math.sin(a) * radius, 0.006, -Math.cos(a) * radius);
      scene.add(puddle);
    }
  }

  return { sun, skyTexture };
}
