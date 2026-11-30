// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// Terrain slice (world holes): the hole stands on the piece of its province that its flag is planted on.
//
// The lane itself never touches the terrain: it sits on a level pad, and the physics knows nothing of
// hills, so a world hole plays exactly as the robot tested it. The terrain is asked for one chunk with a
// level clearing, then lowered until its highest ground under the pad is just below it. The world map is
// one country, not islands, so the chunk is not left as an island in the sky either: the ground round it
// runs on to the horizon in the chunk's own grass colour, at the height of the chunk's edge, so the
// chunk's falling shore is buried in it and the far hills stand on it. If the module cannot be loaded,
// or does anything unexpected, the hole looks as it always has.
//
// A kit's sea is its own flat sheet on the kit's tide line, not part of its ground. Where a hole's chunk is the
// kit's sea floor (Pink-Beak Atoll's cove), the clearing is cut below the tide and the sheet stays round its rim,
// so lowering the chunk to the course would leave the sea standing over the lane (7 m over The Paper Trail).
// A sea whose surface would stand above the course's ground is taken out, as the map takes a kit's sea out
// (src/game/overworld/places.js); a lake that lies under the clearing stays (Marshmallow Lakes, the frost fairs).
// Drawing only (owner, 2026-11-30; planning doc below-water-review-2026-11-30).
import { WATER_KEY } from "../kit-water";
import { loadAssetModule } from "../polyfork";
import { TAU } from "./util";

export function createTerrainSlice({ THREE, scene, hole, palette, standard, mesh, canvasTexture, disposeTree, emit, assetProgress, ground, hills, GROUND_Y, setGroundAt, sceneryPlan, sceneryAnchors, disposed }) {
  const halfW = hole.width / 2;
  const halfL = hole.length / 2;
  // The colour of a terrain's grass: the greenest third of its vertex colours, as "#rrggbb", or null.
  function terrainGrass(root) {
    const samples = [];
    root.traverse((node) => {
      const colors = node.isMesh && node.geometry?.attributes?.color;
      if (!colors) return;
      const material = Array.isArray(node.material) ? node.material[0] : node.material;
      const tint = material?.color || new THREE.Color(1, 1, 1);
      const step = Math.max(1, Math.floor(colors.count / 600));
      for (let i = 0; i < colors.count; i += step) samples.push([colors.getX(i) * tint.r, colors.getY(i) * tint.g, colors.getZ(i) * tint.b]);
    });
    if (!samples.length) return null;
    samples.sort((p, q) => q[1] - (q[0] + q[2]) / 2 - (p[1] - (p[0] + p[2]) / 2));
    const keep = samples.slice(0, Math.max(1, Math.ceil(samples.length / 3)));
    const sum = keep.reduce((acc, c) => [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2]], [0, 0, 0]);
    return `#${new THREE.Color(sum[0] / keep.length, sum[1] / keep.length, sum[2] / keep.length).getHexString()}`;
  }
  // Take out any sheet of the kit's water whose surface stands above `groundY`, once the chunk is placed. Only a
  // flat sheet: a rock or a stack that merely has "sea" in its name stays.
  function dropSeaAbove(root, groundY) {
    const seas = [];
    root.traverse((node) => {
      if (node.isMesh && WATER_KEY.test(node.name || "")) seas.push(node);
    });
    for (const sea of seas) {
      const box = new THREE.Box3().setFromObject(sea);
      if (box.max.y <= groundY || box.max.y - box.min.y > 1) continue;
      sea.removeFromParent();
      disposeTree(sea);
    }
  }
  const shadeHex = (hex, towards, amount) => `#${new THREE.Color(hex).lerp(new THREE.Color(towards), amount).getHexString()}`;

  let terrainState = hole.terrain?.asset ? "loading" : "none";
  if (hole.terrain?.asset) {
    loadAssetModule(hole.terrain.asset).then((mod) => {
      if (disposed()) return;
      let terrain = null;
      try {
        const createAsset = mod?.default || mod?.createAsset;
        if (typeof createAsset !== "function") throw new Error("terrain module unavailable");
        terrain = createAsset({
          ...(hole.terrain.params || {}),
          edges: "island",
          span: 1,
          res: 1,
          flatten: 1,
          cx: hole.terrain.cx,
          cz: hole.terrain.cz,
          seed: hole.terrain.seed,
        });
        if (!terrain || !terrain.isObject3D) throw new Error("terrain module returned nothing");
        const box = new THREE.Box3().setFromObject(terrain);
        const size = box.getSize(new THREE.Vector3());
        if (!(size.x > 20 && size.x < 400 && size.z > 20 && size.z < 400)) throw new Error("terrain is not chunk-sized");
        // Centre the island under the course, wherever the module built it.
        const centre = box.getCenter(new THREE.Vector3());
        terrain.position.x -= centre.x;
        terrain.position.z -= centre.z;
        terrain.updateMatrixWorld(true);

        // Find the ground by dropping plumb lines onto it: no need to know how the module counts height.
        const plumb = new THREE.Raycaster();
        const down = new THREE.Vector3(0, -1, 0);
        const from = new THREE.Vector3();
        const groundUnder = (x, z) => {
          from.set(x, box.max.y + 50, z);
          plumb.set(from, down);
          const hit = plumb.intersectObject(terrain, true)[0];
          return hit ? hit.point.y : null;
        };
        const padRadius = Math.max(halfW, halfL) + 3.5;
        let top = -Infinity;
        for (let i = -4; i <= 4; i++) {
          for (let j = -4; j <= 4; j++) {
            const x = (i / 4) * padRadius;
            const z = (j / 4) * padRadius;
            if (x * x + z * z > padRadius * padRadius) continue;
            const y = groundUnder(x, z);
            if (y !== null && y > top) top = y;
          }
        }
        if (!Number.isFinite(top)) throw new Error("no ground under the course");
        terrain.position.y += GROUND_Y - 0.08 - top;
        terrain.updateMatrixWorld(true);
        // The colour is read with the kit's sea still there, so a seaside chunk whose sea is taken out keeps its
        // lagoon's turquoise in the country round it rather than turning to desert sand.
        const grass = terrainGrass(terrain) || palette.floor;
        dropSeaAbove(terrain, GROUND_Y);
        terrain.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = false;
            node.receiveShadow = true;
          }
        });
        scene.add(terrain);

        // The endless flat ground becomes the pad the lane stands on.
        ground.scale.setScalar(padRadius / 140);
        // The country round the chunk: as high as the chunk's edge mostly is, in its own grass colour.
        const edge = [];
        const reachOut = Math.min(size.x, size.z) / 2;
        for (let k = 0; k < 48; k++) {
          const angle = (k / 48) * TAU;
          const y = groundUnder(Math.cos(angle) * reachOut * 0.9, Math.sin(angle) * reachOut * 0.9);
          if (y !== null) edge.push(y);
        }
        edge.sort((p, q) => p - q);
        const level = edge.length ? Math.min(edge[Math.floor(edge.length * 0.45)], GROUND_Y + 2) : GROUND_Y - 0.6;
        const country = mesh(new THREE.RingGeometry(padRadius + 1.5, 320, 64, 1), standard(grass, { flatShading: false }), { cast: false, receive: true });
        country.rotation.x = -Math.PI / 2;
        country.position.y = level;
        scene.add(country);
        // The haze at the horizon takes the country's colour, so the land runs on into the sky as it does on
        // the map rather than stopping at a band of the floor colour.
        const haze = shadeHex(grass, "#ffffff", 0.45);
        const oldSky = scene.background;
        scene.background = canvasTexture(4, 256, (ctx, w, h) => {
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, palette.sky);
          grad.addColorStop(0.52, haze);
          grad.addColorStop(1, haze);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        });
        if (oldSky?.isTexture) oldSky.dispose();
        scene.fog.color.set(haze);
        // The far hills stay, on that ground and in its colours, like the country on the map.
        for (const hill of hills) {
          hill.material = standard(shadeHex(grass, "#0b3d1f", 0.12));
          hill.position.y = level;
        }
        // Props that stand on the ground now stand on the terrain, or on the country round it. (Sky and cloud
        // props stay where they are; so do the bushes and ducks on the course itself.)
        const seat = (spot) => {
          if (spot.x * spot.x + spot.z * spot.z <= padRadius * padRadius) return;
          const y = groundUnder(spot.x, spot.z);
          spot.y = y !== null ? Math.max(y, level) : level;
        };
        setGroundAt((x, z) => {
          if (x * x + z * z <= padRadius * padRadius) return GROUND_Y;
          const y = groundUnder(x, z);
          return y !== null ? Math.max(y, level) : level;
        });
        for (const list of sceneryPlan.values()) {
          for (const placement of list) if (placement.item.band === "near" || placement.item.band === "far") seat(placement.spot);
        }
        for (const placed of sceneryAnchors) {
          if (placed.band === "near" || placed.band === "far") placed.anchor.position.y = placed.spot.y;
        }
        terrainState = "ready";
        assetProgress.loaded += 1;
      } catch (err) {
        console.warn(`[puttlandia] Terrain "${hole.terrain.asset}" unavailable, playing on the flat.`, err);
        if (terrain) disposeTree(terrain);
        terrainState = "failed";
        assetProgress.failed += 1;
      }
      emit("assets", { ...assetProgress });
    });
  }

  // "none" (not a world hole), "loading", "ready" or "failed".
  return { state: () => terrainState };
}
