// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// A walkable district as its province's place on the map (owner, 2026-11-10: the map should look like the
// district). A district that says `onMap: true` is built here instead of asking Polyfork's kit builder for a
// kit's place, and is handed to the map in the same shape a kit's place comes in, so everything after it is
// the same as for any province (src/game/overworld/places.js, installPlace):
//   group    the district's own models at life size, at their own places: buildings, furniture, palms and the
//            giants, and the flamingo float folly. The same Polyfork models and knobs as on foot.
//   terrain  the district's ground as a mesh in its colours: the sand standing proud of the water, the lagoon sunk
//            below it. The map samples it into its own ground. The streets lie over it as footpaths, in the group.
//   water    a sheet over the lagoon, named for water and handed over as `water` (so no model's own part named
//            for water is taken for it): the map takes the level from it, keeps the lagoon (held
//            inside the sand) as a pond and turns the sea round the island into the province's country, so
//            the district blends into its neighbours rather than standing in the sea as an island.
//   placed   one copy of each model by its asset id, standing nowhere, so the map's scatter can spread the
//            district's palms and bushes over the province and the greens can be dressed with its beach things.
// Everything that stands still is then baked into a few meshes with Polyfork's merge helper (as Puttington's
// square is, src/game/town/merge.js): drawn one by one, the district's models would double the map's draws
// round the province. Only the floats on the lagoon, which bob, are left as they are.
// Nothing is drawn that would ring the province (no fence, no coast), as the map's rules ask. People, small
// dressing (`detail`) and low decoration are left out: on the map they would be a handful of pixels each.
import { loadAssetModule, loadHelperModule, spawnAsset } from "../polyfork";
import { createModelFitter } from "../fit-model";
import { buildFolly } from "../seaside-follies";
import { upgradeFolly } from "../folly-models";
import { buildingStandIn } from "../stand-ins";
import { insideCoast } from "../coast";
import { districtWays, inWater } from "../district-layout";
import { footpathSeed, greenMesh, groundGeometry, wayParts } from "../district/footpath";
import { placeSeason, seasonalParams } from "../seasons";

const DEG = Math.PI / 180;
// The district's sand stands this far above its lagoon's water, in the district's metres (twice that on the
// map): high enough that the map does not take it for beach (places.js counts anything under 0.6 above the
// water as shore, and shore open to the edge as sea), and the lagoon floor this far below it. Over the last
// `SHORE` metres before the coast the sand slopes down, so the map's country takes over there and the
// district blends into its province with no step and no line.
export const SAND_UP = 0.6;
const SHORE = 4;
export const LAGOON_DOWN = 0.8;
const SEA_DOWN = 1.2;
// Low decoration under this height is left off the map.
const MAP_MIN_DECOR = 1.2;

const yawFor = (ry = 0) => Math.PI - ry * DEG;

// What the map draws of a district: its buildings and the props worth seeing from the road. PURE: also used by
// the tests to check the map's copy against the district's own data.
export function districtMapPieces(district) {
  const props = district.props.filter((prop) => !prop.detail && (prop.kind !== "decor" || prop.hung || (prop.height || prop.width || 0) >= MAP_MIN_DECOR));
  return { buildings: district.buildings, props, follies: district.follies || [] };
}

// The ground's height and colour at a point of the district, in its own metres. PURE.
export function districtGroundAt(district, x, z) {
  const point = { x, z };
  if (district.coast && !insideCoast(district.coast, point, 0)) return { y: -SEA_DOWN, colour: district.ground };
  if (inWater(district, point)) return { y: -LAGOON_DOWN, colour: district.lagoon.colour };
  if (district.coast) {
    for (let inset = SHORE; inset > 0; inset -= 1) {
      if (!insideCoast(district.coast, point, inset)) return { y: SAND_UP * ((inset - 1) / SHORE), colour: district.ground };
    }
  }
  return { y: SAND_UP, colour: district.ground };
}

// Resolves to { group, terrain, placed, groundColor, tick }: the shape Polyfork's kit builder gives a kit's
// place. A model that cannot be loaded keeps its understudy (a building) or is left out (anything else).
// `pause`: waits for the map's next turn to build (a few milliseconds a frame); the models are built a slice at a time
// between turns, so a district whose models are all cached does not freeze the map while it goes up. Without one the
// district is built in one go.
// `season`: the day's season; the district wears it on the map exactly as on foot (src/game/district/models.js).
export async function buildDistrictPlace({ THREE, district, season: daySeason = null, groundColour: dayGround = null, standard, mesh, palette, pause = null, isDisposed = () => false }) {
  const kit = { standard, mesh };
  const season = placeSeason(district.id, daySeason);
  // The day's colour of the district's ground: the frost's rime on grass, as the map's country takes it (overworld.js).
  const groundColour = dayGround ? dayGround(district.id, district.ground) : district.ground;
  const group = new THREE.Group();
  group.name = `district-${district.id}`;
  const tickers = [];
  const fitModel = createModelFitter(THREE, tickers);
  const placed = [];
  const { buildings, props, follies } = districtMapPieces(district);

  // The ground, a metre a cell, coloured by vertex.
  const half = district.half;
  const cells = Math.round(half * 2);
  const plane = new THREE.PlaneGeometry(half * 2, half * 2, cells, cells);
  plane.rotateX(-Math.PI / 2);
  const positions = plane.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const colour = new THREE.Color();
  for (let v = 0; v < positions.count; v++) {
    const at = districtGroundAt(district, positions.getX(v), positions.getZ(v));
    if (at.colour === district.ground) at.colour = groundColour;
    positions.setY(v, at.y);
    // set() takes the hex as sRGB and keeps it in three's linear working space, as vertex colours want.
    colour.set(at.colour);
    colours[v * 3] = colour.r;
    colours[v * 3 + 1] = colour.g;
    colours[v * 3 + 2] = colour.b;
  }
  plane.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const terrain = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  terrain.name = "district-terrain";
  group.add(terrain);

  // The district's ground marks, laid over the ground as they are drawn on foot (footpath.js; owner, 2026-11-24 and
  // 2026-11-25): the rinks and other patches as soft discs, the lawns in their own shapes over them, then every path
  // over those (the shore path, the ways in from the gates, the streets, the paths out to the greens). The map
  // samples the ground above in cells metres wide, which would draw them as staircases of squares. Lit like the
  // ground, faded at the edges, and never baked with the models or measured with the place.
  const coloured = district.features.filter((f) => f.colour);
  // In rings (a few metres apart), so a lawn reaching onto the slope to the coast bends with it and fades only there.
  const rings = (r) => Array.from({ length: Math.max(0, Math.ceil(r / 1.5) - 1) }, (_, i) => (i + 1) / Math.ceil(r / 1.5));
  const marks = [
    ...[...coloured.filter((f) => f.ice), ...(district.patches || [])].map((f) => greenMesh(f.x, f.z, f.r, { colour: f.colour, seed: "disc", amount: 0, fringe: 0.25, rings: rings(f.r) })),
    ...coloured.filter((f) => !f.ice).map((f) => greenMesh(f.x, f.z, f.r, { colour: f.colour, seed: footpathSeed(district, f.id), rings: rings(f.r) })),
    ...(district.look?.path ? wayParts(district, districtWays(district), district.look.path) : []),
  ];
  if (marks.length) {
    // Each point follows the ground's own height, and fades out where the ground is not the district's sand (the
    // slope to the coast, the sea, a pool), so a street's end by the shore lies on the slope rather than over it.
    const geometry = groundGeometry(THREE, marks);
    const at = geometry.attributes.position;
    const tint = geometry.attributes.color;
    for (let v = 0; v < at.count; v++) {
      const x = at.getX(v);
      const z = -at.getY(v);
      const ground = districtGroundAt(district, x, z);
      at.setZ(v, ground.y - SAND_UP);
      if (ground.y < SAND_UP - 1e-6) tint.setW(v, 0);
    }
    const paths = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    paths.rotation.x = -Math.PI / 2;
    paths.position.y = SAND_UP + 0.02;
    paths.renderOrder = -1;
    paths.receiveShadow = true;
    paths.userData.flat = true;
    paths.name = "district-lawns-and-paths";
    group.add(paths);
  }

  // The lagoon's water: a sheet at level 0 over its pools, named for water so the map knows it. An inland
  // district with no water still hands over a small sheet at the same level: it is the level the map measures the
  // sand against, so the country outside the district's edge takes over there as it does round the Atoll.
  const lobes = district.lagoon.lobes.length ? district.lagoon.lobes : [{ x: 0, z: 0, r: 0.5 }];
  const minX = Math.min(...lobes.map((l) => l.x - l.r));
  const maxX = Math.max(...lobes.map((l) => l.x + l.r));
  const minZ = Math.min(...lobes.map((l) => l.z - l.r));
  const maxZ = Math.max(...lobes.map((l) => l.z + l.r));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), new THREE.MeshStandardMaterial({ color: district.lagoon.colour, transparent: true, opacity: 0.8 }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  sheet.name = "lagoon-water";
  group.add(sheet);

  // One request per model, however many places it stands in.
  const assets = new Set([...buildings, ...props].map((item) => item.asset));
  const modules = new Map(await Promise.all([...assets].map(async (id) => [id, await loadAssetModule(id)])));
  if (isDisposed()) return null;

  const stand = (object, item, y = SAND_UP) => {
    const holder = new THREE.Group();
    holder.position.set(item.x, y, item.z);
    holder.rotation.y = yawFor(item.ry);
    holder.add(object);
    group.add(holder);
    return holder;
  };
  const model = (item, spec) => {
    const mod = modules.get(item.asset);
    const made = mod && spawnAsset(mod, seasonalParams(item.asset, item.params, season));
    if (!made) return null;
    try {
      return fitModel(made, spec);
    } catch {
      return null;
    }
  };

  let sliceFrom = performance.now();
  const breathe = async () => {
    if (!pause || performance.now() - sliceFrom < 6) return;
    await pause();
    sliceFrom = performance.now();
  };

  const still = [];
  const sampled = new Set();
  // One copy of each model for the scatter and the greens, at its own size and standing nowhere.
  const sample = (item, spec) => {
    if (sampled.has(item.asset)) return;
    sampled.add(item.asset);
    const copy = model(item, spec);
    if (copy) placed.push({ key: item.asset, object: copy });
  };
  for (const building of buildings) {
    await breathe();
    if (isDisposed()) return null;
    const fitted = model(building, {});
    still.push(stand(fitted || buildingStandIn(THREE, kit, palette, building.standIn), building));
    if (fitted) sample(building, {});
  }
  for (const prop of props) {
    await breathe();
    if (isDisposed()) return null;
    const spec = prop.hung ? { hung: prop.hung } : prop.height ? { height: prop.height } : prop.width ? { width: prop.width } : {};
    const fitted = model(prop, spec);
    if (!fitted) continue;
    still.push(stand(fitted, prop, SAND_UP + (prop.lift || 0)));
    // A district's giants (`giant`) are its signature: they stay in the village, never strewn over the country or set
    // beside the greens (a pine cone the size of a tent in every field).
    if (!prop.hung && !prop.giant) sample(prop, spec);
  }
  await mergeStill({ group, still, isDisposed });
  if (isDisposed()) return null;
  const bobbers = [];
  for (const item of follies) {
    const folly = buildFolly(THREE, kit, item);
    if (!folly) continue;
    // The floats ride the lagoon's water, not the sand.
    const holder = stand(folly, item, item.bob ? 0 : SAND_UP);
    if (item.bob) bobbers.push({ holder, ...item.bob, phase: item.x * 0.37 });
    upgradeFolly(THREE, folly, item.kind, { alive: () => !isDisposed() });
  }

  // Merged models hold still (their own animation, if any, is baked in where it stood); the floats bob.
  const tick = (elapsed) => {
    for (const b of bobbers) b.holder.position.y = Math.sin(elapsed * b.speed * Math.PI * 2 + b.phase) * b.amp;
  };
  return { group, terrain, water: sheet, placed, groundColor: district.ground, tick };
}

// Bakes the district's still models into a few meshes, in the group's own frame. Without the helper (or if it
// fails) nothing is lost: the models stay as they are, one draw each.
async function mergeStill({ group, still, isDisposed }) {
  if (still.length < 2) return;
  try {
    const mod = await loadHelperModule("merge.mjs");
    if (isDisposed() || !mod || typeof mod.mergeAssets !== "function") return;
    group.updateMatrixWorld(true);
    const result = mod.mergeAssets(still, { keepDynamic: true });
    const merged = result && result.merged;
    if (!merged) return;
    merged.name = "district-merged";
    group.add(merged);
    for (const part of result.dynamic || []) group.add(part);
    for (const holder of still) holder.parent?.remove(holder);
  } catch (err) {
    console.warn("[puttlandia] Could not merge the district's models on the map; drawing them one by one.", err);
  }
}
