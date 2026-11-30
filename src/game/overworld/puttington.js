// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// PUTTINGTON on the map: the town square of ../town-layout.js at its real size, with its Big Loop and the
// compact attractions. Its trees and bushes, once they have arrived, are what a province with nothing of its
// own that grows is scattered with.
import { loadAssetModule } from "../polyfork";
import { TOWN, buildingPosition, buildingYaw, landmarkPosition, landmarkReach, propPosition } from "../town-layout";
import { MAP_ATTRACTIONS, S, SCATTER_SPILL } from "./constants";
import { placeSeason } from "../seasons";

// `season`: the day's season. Puttington follows the year on the map as on foot (src/game/seasons.js); the trees it
// lends a bare province are built in their own look, so a themed province never takes the town's season.
export function createPuttington({ THREE, scene, palette, standard, mesh, slotFor, cullable, scatter, scatterCounts, setCommon, scatterFromPlace, places, world, ground, disposed, season: daySeason = null }) {
  const season = placeSeason("puttington", daySeason);
  // Puttington ------------------------------------------------------------------------------------
  // The square of src/game/town.js, seen from the road: its fountain, its five buildings and its trees.
  const town = new THREE.Group();
  scene.add(town);
  let townScatter = null;
  function buildTown() {
    const hub = world().hub;
    town.position.set(hub.x, 0, hub.z);
    // The square is laid out at its real size (town-layout.js) and drawn S times larger, like the rest of
    // the scenery; lengths below are in the square's own metres.
    town.scale.setScalar(S);
    const ring = hub.ring / S;
    const paving = mesh(new THREE.CylinderGeometry(TOWN.plazaRadius, TOWN.plazaRadius, 0.12, 40), standard(palette.plaza), { cast: false, receive: true });
    paving.position.y = 0.04;
    town.add(paving);
    // The town's own road south, down to the ring.
    const lane = mesh(new THREE.BoxGeometry(TOWN.road.halfWidth * 2, 0.1 / S, ring - TOWN.plazaRadius + 1), standard(palette.road), { cast: false, receive: true });
    lane.position.set(0, 0.03 / S, (ring + TOWN.plazaRadius) / 2 - 0.5);
    town.add(lane);

    const basin = mesh(new THREE.CylinderGeometry(TOWN.fountain.radius, TOWN.fountain.radius * 1.04, 0.55, 20), standard(palette.cream));
    basin.position.y = 0.3;
    town.add(slotFor(basin, TOWN.fountain.asset, { width: TOWN.fountain.radius * 2, season }));

    for (const b of TOWN.buildings) {
      const { w, h, d, wall, roof } = b.standIn;
      const standIn = new THREE.Group();
      const body = mesh(new THREE.BoxGeometry(w, h * 0.66, d), standard(wall), { receive: true });
      body.position.y = h * 0.33;
      const top = mesh(new THREE.ConeGeometry(1, 1, 4), standard(roof));
      top.rotation.y = Math.PI / 4;
      top.scale.set((w / Math.SQRT2) * 1.08, h * 0.36, (d / Math.SQRT2) * 1.08);
      top.position.y = h * 0.84;
      standIn.add(body, top);
      const place = (slot, depth) => {
        const at = buildingPosition(b, depth);
        slot.position.set(at.x, 0, at.z);
        // Polyfork models face +Z; turn that to the fountain (or, for the garage, to the road).
        slot.rotation.y = buildingYaw(b);
      };
      const slot = slotFor(standIn, b.asset, b.height ? { height: b.height, params: b.params, season } : { maxWidth: b.maxWidth, params: b.params, season }, (holder) => place(slot, holder.userData.depth));
      place(slot, d);
      town.add(slot);
    }

    // The Big Loop and a handful of its attractions, so Puttington on the map reads as the same town. The
    // map's lanes keep further out than the town's real Big Loop, so the loop is drawn a little inside it
    // (MAP_LOOP) and each attraction stands on it at its own bearing, small enough to keep clear of the lanes.
    {
      // Lanes keep clearOf(hub) = reach + 6 * S from the fountain (overworld-ground.js); an attraction's far
      // side stays inside that.
      const LANES = (world().hub.reach + 6 * S) / S;
      const AT = LANES - 2.8;
      const MAP_LOOP = AT - 3.6;
      const loop = mesh(new THREE.RingGeometry(MAP_LOOP - TOWN.loop.width / 2, MAP_LOOP + TOWN.loop.width / 2, 72), standard("#F0DFAE"), { cast: false, receive: true });
      loop.rotation.x = -Math.PI / 2;
      loop.position.y = 0.02;
      town.add(loop);
      // The duck's pond is drawn smaller here (four fifths), which is what lets it in.
      const roomy = (landmark) => (landmark.pond ? landmark.pond.r * 0.8 : landmarkReach(landmark)) <= 2.6;
      for (const landmark of TOWN.landmarks) {
        if (!landmark.asset || !MAP_ATTRACTIONS.includes(landmark.id) || !roomy(landmark)) continue;
        const at = landmarkPosition({ ...landmark, radius: AT });
        const group = new THREE.Group();
        group.position.set(at.x, 0, at.z);
        group.rotation.y = at.yaw;
        let lift = 0;
        if (landmark.pond) {
          const pond = mesh(new THREE.CircleGeometry(landmark.pond.r * 0.8, 20), standard("#6FD0C8"), { cast: false, receive: true });
          pond.rotation.x = -Math.PI / 2;
          pond.position.y = 0.05;
          group.add(pond);
        } else if (landmark.pedestal) {
          const plinth = mesh(new THREE.CylinderGeometry(landmark.pedestal.r, landmark.pedestal.r * 1.05, landmark.pedestal.h, 18), standard(palette.cream), { receive: true });
          plinth.position.y = landmark.pedestal.h / 2;
          group.add(plinth);
          lift = landmark.pedestal.h;
        }
        const size = landmark.height || landmark.width || 4;
        const standIn = mesh(new THREE.CylinderGeometry(size * 0.18, size * 0.24, size * 0.8, 8), standard("#F0527A"));
        standIn.position.y = size * 0.4;
        const slot = slotFor(standIn, landmark.asset, { ...(landmark.height ? { height: landmark.height } : { width: landmark.width }), params: landmark.params, season }, null, { count: false });
        slot.position.y = lift;
        group.add(slot);
        town.add(group);
      }
    }

    // The square's own trees and bushes; the trees also seed the scatter over the rest of Puttington's block.
    const sources = [];
    // In a season, the trees lent to a bare province are a second build in their own look (built off the map,
    // never drawn themselves); in summer the square's own are the same thing.
    const lent = season ? [] : sources;
    let waiting = 0;
    const seen = new Set();
    for (const prop of TOWN.props) {
      if (prop.kind !== "tree" && prop.kind !== "bush") continue;
      const at = propPosition(prop);
      // Only the square's own greenery: the belt of trees round the edge of town stands where the map has
      // its lanes and the town's fork, and the map's scatter already plants the country round it.
      if (Math.hypot(at.x, at.z) > world().hub.reach / S) continue;
      const standIn = new THREE.Group();
      if (prop.kind === "tree") {
        const trunk = mesh(new THREE.CylinderGeometry(0.22, 0.3, prop.height * 0.45, 7), standard("#8B5E3C"));
        trunk.position.y = prop.height * 0.22;
        const crown = mesh(new THREE.IcosahedronGeometry(prop.height * 0.34, 0), standard("#4FAE5A"));
        crown.position.y = prop.height * 0.66;
        standIn.add(trunk, crown);
      } else {
        const bush = mesh(new THREE.IcosahedronGeometry(prop.height * 0.62, 0), standard("#7DBB6A"));
        bush.position.y = prop.height * 0.45;
        standIn.add(bush);
      }
      const first = !seen.has(prop.asset);
      seen.add(prop.asset);
      if (first) waiting += 1;
      const slot = slotFor(standIn, prop.asset, { height: prop.height, season }, (holder) => {
        if (!first) return;
        sources.push({ object: holder, tree: prop.kind === "tree" });
      });
      if (first && season) {
        const own = slotFor(new THREE.Group(), prop.asset, { height: prop.height }, (holder) => lent.push({ object: holder, tree: prop.kind === "tree" }), { count: false });
        own.visible = false;
        town.add(own);
      }
      slot.position.set(at.x, 0, at.z);
      town.add(slot);
      if (first) {
        loadAssetModule(prop.asset).then(() => {
          waiting -= 1;
          if (waiting > 0 || disposed() || townScatter) return;
          // Wait a tick, so the last model is in its slot.
          setTimeout(() => {
            if (disposed() || townScatter) return;
            const zone = ground().byId.get(world().hub.id);
            // Puttington's own block takes its trees as the square wears them; a bare province, the lent ones.
            const common = setCommon(lent);
            if (zone) townScatter = scatter(zone, season && sources.length ? sources : common.sources, { ...scatterCounts(), inner: world().hub.reach + 6 * S });
            if (townScatter) cullable(townScatter, zone.x, zone.z, world().block * 0.72 + SCATTER_SPILL);
            for (const entry of common.waiting) if (places.current(entry) && !entry.scatter) scatterFromPlace(entry);
          }, 0);
        });
      }
    }
  }

  return { build: buildTown };
}
