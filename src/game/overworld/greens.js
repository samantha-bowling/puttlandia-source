// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// A small putting green beside the road for every hole, with its flag (a championship's pole, banner and
// crown on a riser that can come up out of the ground), merged into a few meshes (no bunkers or tee markers: owner,
// 2026-11-16);
// and the props that dress each province's greens and its country, from its own kit or made of primitives.
import { ROAD_Y } from "../overworld-ground";
import { CROWN_MODEL } from "../asset-manifest";
import { greenOutline, groundGeometry } from "../district/footpath";
import { DRESS_NOT, DRESS_TONE, GREEN_K, HOMES, LAWN, PROP_SCALE, S, SCATTER_LOW, SCATTER_TREE, clamp } from "./constants";

export function createGreens({ THREE, scene, palette, standard, mesh, disposeTree, shade, stream, built, reducedMotion, slotFor, addTree, instances, cullable, scatterFromPlace, world, ground }) {
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const greens = new THREE.Group();
  scene.add(greens);
  const flags = []; // { poi, pennant }
  // Each championship's pole, banner and crown, by its id, and the one coming up out of the ground.
  const bossRisers = new Map();
  let rising = null; // { riser, t }
  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0);
  pennantShape.lineTo(1.9, 0.55);
  pennantShape.lineTo(0, 1.1);
  const pennantGeometry = new THREE.ShapeGeometry(pennantShape);
  const pennantGold = new THREE.MeshBasicMaterial({ color: palette.gold, side: THREE.DoubleSide });
  const pennantWhite = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  // The championship's banner: hangs from a crossbar, with a notch cut in its foot.
  const bannerShape = new THREE.Shape();
  bannerShape.moveTo(-0.85, 0);
  bannerShape.lineTo(0.85, 0);
  bannerShape.lineTo(0.85, -2.1);
  bannerShape.lineTo(0, -1.6);
  bannerShape.lineTo(-0.85, -2.1);
  bannerShape.lineTo(-0.85, 0);
  const bannerGeometry = new THREE.ShapeGeometry(bannerShape);
  const bannerInk = new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.DoubleSide });
  const bannerCream = new THREE.MeshBasicMaterial({ color: "#E4DCC6", side: THREE.DoubleSide });

  // A green's lawn of its own shape (LAWN, constants.js), lying flat where the old disc's top was (0.14), so the cup,
  // the pole and the ball stand where they did. Its colour is carried in the mesh: plain turf in the middle, a deeper
  // collar toward the edge, then a soft fade into the grass round it, so the edge is a mown edge, not a drawn line
  // (owner, 2026-11-25). The drive in (land.js) runs to the lawn's own edge, and the fade lies over its end.
  // Seeded by the hole. One shared material for every lawn: the colours are in the vertices.
  const lawnMaterial = standard("#ffffff", { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const rgb = (c) => {
    const h = new THREE.Color(c).getHexString();
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  };
  function lawnShape(seed, turf) {
    const edge = greenOutline(0, 0, LAWN.r, seed, LAWN.lump);
    const middle = rgb(turf);
    const collar = rgb(shade(turf, "#0b3d1f", 0.22));
    const rings = [
      { s: 0, grow: 0, c: middle, a: 1 },
      { s: 0.72, grow: 0, c: middle, a: 1 },
      { s: 1, grow: 0, c: collar, a: 1 },
      { s: 1, grow: LAWN.fade, c: collar, a: 0 },
    ];
    const at = (p, ring) => {
      const d = Math.hypot(p.x, p.z) || 1;
      return [p.x * ring.s + (p.x / d) * ring.grow, p.z * ring.s + (p.z / d) * ring.grow];
    };
    const positions = [];
    const colors = [];
    for (let k = 0; k < edge.length; k++) {
      const a = edge[k];
      const b = edge[(k + 1) % edge.length];
      for (let r = 0; r + 1 < rings.length; r++) {
        const inner = rings[r];
        const outer = rings[r + 1];
        const ia = at(a, inner);
        const ib = at(b, inner);
        const oa = at(a, outer);
        const ob = at(b, outer);
        const ci = [...inner.c, inner.a];
        const co = [...outer.c, outer.a];
        if (inner.s === 0 && inner.grow === 0) {
          positions.push(0, 0, ...oa, ...ob);
          colors.push(...ci, ...co, ...co);
          continue;
        }
        positions.push(...ia, ...oa, ...ob, ...ia, ...ob, ...ib);
        colors.push(...ci, ...co, ...co, ...ci, ...co, ...ci);
      }
    }
    const geometry = groundGeometry(THREE, [{ positions, colors }]);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0.14, 0);
    return geometry;
  }

  function buildGreens() {
    const map = world();
    for (const child of [...greens.children]) {
      greens.remove(child);
      disposeTree(child);
    }
    flags.length = 0;
    bossRisers.clear();
    for (const province of map.provinces) {
      if (province.state !== "open") continue;
      const turf = province.colors?.turf || "#35c46a";
      for (const poi of province.pois || []) {
        const locked = poi.state === "locked";
        const g = new THREE.Group();
        g.position.set(poi.x, ROAD_Y, poi.z);
        // A lawn of its own shape, like the districts' greens (owner, 2026-11-24), seeded by the hole so it is the
        // same every visit. Its edge only ever bulges out past the old disc, so the drive in still meets it.
        const lawn = mesh(lawnShape(poi.id, locked ? shade(turf, palette.paper, 0.6) : turf), lawnMaterial, { cast: false, receive: true });
        const cup = mesh(new THREE.CylinderGeometry(0.34 * GREEN_K, 0.34 * GREEN_K, 0.04, 14), standard(palette.ink), { cast: false });
        cup.position.y = 0.16;
        const pole = mesh(new THREE.CylinderGeometry(0.07 * GREEN_K, 0.09 * GREEN_K, 4.2 * GREEN_K, 8), standard(locked ? "#b9b2a0" : palette.cream));
        pole.position.y = 2.2 * GREEN_K;
        g.add(lawn, cup, pole);
        if (poi.boss) {
          // The championship: a taller pole with a crossbar, and a banner hanging from it. Cream while it
          // waits on stars, ink when open, gold once won; a crown on top either way. All of it on a riser,
          // which can come up out of the ground the first time the map opens after the summons (raiseBoss).
          const riser = new THREE.Group();
          g.remove(pole);
          riser.add(pole);
          g.add(riser);
          bossRisers.set(poi.id, riser);
          flags.push({ poi, pennant: riser, still: true });
          pole.scale.y = 1.45;
          pole.position.y = 2.2 * GREEN_K * 1.45;
          const top = 4.2 * GREEN_K * 1.45;
          const bar = mesh(new THREE.CylinderGeometry(0.06 * GREEN_K, 0.06 * GREEN_K, 2.2 * GREEN_K, 6), standard(palette.ink));
          bar.rotation.z = Math.PI / 2;
          bar.position.set(1 * GREEN_K, top - 0.25 * GREEN_K, 0);
          // The crown on top: Polyfork's, the one the hole engine and the town already use; a gold stand-in first.
          const crownStandIn = mesh(new THREE.CylinderGeometry(0.42 * GREEN_K, 0.32 * GREEN_K, 0.42 * GREEN_K, 5), standard(palette.gold));
          crownStandIn.position.y = 0.21 * GREEN_K;
          const crown = slotFor(crownStandIn, CROWN_MODEL.asset, { height: 0.9 * GREEN_K, params: CROWN_MODEL.params }, null, { count: false });
          crown.position.y = top;
          riser.add(bar, crown);
          const banner = new THREE.Mesh(bannerGeometry, locked ? bannerCream : poi.finish ? pennantGold : bannerInk);
          banner.position.set(1 * GREEN_K, top - 0.3 * GREEN_K, 0);
          banner.scale.setScalar(GREEN_K);
          riser.add(banner);
          flags.push({ poi, pennant: banner });
        } else if (!locked) {
          const pennant = new THREE.Mesh(pennantGeometry, poi.stars > 0 ? pennantGold : pennantWhite);
          pennant.position.set(0.07 * GREEN_K, 3.1 * GREEN_K, 0);
          pennant.scale.setScalar(GREEN_K);
          g.add(pennant);
          flags.push({ poi, pennant });
          const ball = mesh(new THREE.SphereGeometry(0.24 * GREEN_K, 10, 8), standard("#ffffff"));
          ball.position.set(1.5 * GREEN_K, 0.36, 1.1 * GREEN_K);
          g.add(ball);
        }
        greens.add(g);
      }
    }
    compactGreens();
  }

  // Everything on the greens that never moves (lawns, cups, poles) is merged into one
  // mesh per material: a few draw calls for every green on the map instead of a dozen each. The pennants
  // flutter, so they stay as they are.
  function compactGreens() {
    const pennants = new Set(flags.map((flag) => flag.pennant));
    greens.updateMatrixWorld(true);
    const byMaterial = new Map();
    const moving = [];
    const underMoving = (node) => {
      for (let up = node.parent; up && up !== greens; up = up.parent) if (pennants.has(up)) return true;
      return false;
    };
    greens.traverse((node) => {
      // Anything on a moving piece (a championship's riser) moves with it and is left where it is.
      if (underMoving(node)) return;
      if (pennants.has(node)) {
        moving.push(node);
        return;
      }
      if (!node.isMesh) return;
      if (!byMaterial.has(node.material)) byMaterial.set(node.material, []);
      byMaterial.get(node.material).push(node);
    });
    const merged = [];
    for (const [material, list] of byMaterial) {
      let count = 0;
      const parts = list.map((node) => {
        const geometry = (node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()).applyMatrix4(node.matrixWorld);
        count += geometry.attributes.position.count;
        return geometry;
      });
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      // The lawns carry their colours in their vertices (RGBA); everything else shares its material's colour.
      const color = material.vertexColors ? new Float32Array(count * 4) : null;
      let o = 0;
      let c = 0;
      for (const geometry of parts) {
        position.set(geometry.attributes.position.array, o);
        if (geometry.attributes.normal) normal.set(geometry.attributes.normal.array, o);
        if (color && geometry.attributes.color) color.set(geometry.attributes.color.array, c);
        o += geometry.attributes.position.array.length;
        c += geometry.attributes.position.count * 4;
        geometry.dispose();
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
      if (color) geometry.setAttribute("color", new THREE.BufferAttribute(color, 4));
      geometry.computeBoundingSphere();
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = list.some((node) => node.castShadow);
      m.receiveShadow = true;
      merged.push(m);
    }
    // Pennants keep their place in the world while their poles' groups go.
    for (const pennant of moving) {
      pennant.getWorldPosition(centre);
      pennant.getWorldQuaternion(turn);
      pennant.getWorldScale(size);
      pennant.removeFromParent();
      pennant.position.copy(centre);
      pennant.quaternion.copy(turn);
      pennant.scale.copy(size);
    }
    for (const child of [...greens.children]) {
      greens.remove(child);
      child.traverse((node) => node.geometry?.dispose());
    }
    for (const m of merged) greens.add(m);
    for (const pennant of moving) greens.add(pennant);
  }


  // Set dressing.
  // Props made of primitives, for a province whose kit has not arrived or has none to spare: a little
  // shelter for the feature, and a bench, a crate, a signboard and a tub of flowers for the rest.
  function primitiveProps(province) {
    const colors = province.colors || {};
    const shelter = new THREE.Group();
    for (const [sx, sz] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const post = mesh(new THREE.BoxGeometry(0.22, 2.4, 0.22), standard(palette.cream));
      post.position.set(sx * 1.3, 1.2, sz * 1.3);
      shelter.add(post);
    }
    const roof = mesh(new THREE.ConeGeometry(2.5, 1.3, 4), standard(colors.wall || "#F0527A"));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.05;
    shelter.add(roof);
    const bench = new THREE.Group();
    const seat = mesh(new THREE.BoxGeometry(1.7, 0.14, 0.5), standard("#B98552"));
    seat.position.y = 0.48;
    const back = mesh(new THREE.BoxGeometry(1.7, 0.5, 0.1), standard("#B98552"));
    back.position.set(0, 0.86, -0.22);
    const legs = mesh(new THREE.BoxGeometry(1.5, 0.44, 0.38), standard("#1F1B4D"));
    legs.position.y = 0.22;
    bench.add(seat, back, legs);
    const crate = new THREE.Group();
    const box1 = mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), standard("#C99A5B"));
    box1.position.y = 0.35;
    crate.add(box1);
    const board = new THREE.Group();
    const pole = mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), standard(palette.cream));
    pole.position.y = 0.8;
    const face = mesh(new THREE.BoxGeometry(1, 0.6, 0.08), standard(colors.accent || palette.gold));
    face.position.y = 1.5;
    board.add(pole, face);
    const tub = new THREE.Group();
    const pot = mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.5, 8), standard("#C9735B"));
    pot.position.y = 0.25;
    const bloom = mesh(new THREE.IcosahedronGeometry(0.5, 0), standard(colors.wall || "#F0527A"));
    bloom.position.y = 0.78;
    tub.add(pot, bloom);
    return { features: [{ object: shelter, radius: 2 * S }], small: [{ object: bench }, { object: crate }, { object: board }, { object: tub }] };
  }

  // The loose things in a kit's place that would suit standing beside a green, sorted by size.
  function propsOf(place) {
    const features = [];
    const small = [];
    const seen = new Set();
    for (const item of place?.placed || []) {
      if (seen.has(item.key) || !item.object) continue;
      seen.add(item.key);
      if (DRESS_NOT.test(item.key) || DRESS_TONE.test(item.key) || HOMES.test(item.key) || SCATTER_TREE.test(item.key) || SCATTER_LOW.test(item.key)) continue;
      let meshes = 0;
      let skinned = false;
      item.object.traverse((node) => {
        if (node.isSkinnedMesh) skinned = true;
        if (node.isMesh) meshes += 1;
      });
      // People and animals are animated where they stand; they are not props. Nor is anything in too many pieces.
      if (skinned || !meshes || meshes > 14) continue;
      // Measured at the model's own size: the place it stands in may have been shrunk to fit its room.
      box.setFromObject(item.object);
      box.getSize(size);
      item.object.getWorldScale(centre);
      const shrink = Math.max(centre.x, 1e-4);
      const width = Math.max(size.x, size.z) / shrink;
      const height = size.y / shrink;
      // A feature is something to notice beside the green, not a building to hide it.
      if (width >= 2.2 && width <= 4.6 && height >= 0.9 && height <= 5) features.push({ object: item.object, radius: clamp(width * 0.42 * PROP_SCALE, 1.2 * S, 3 * S), key: item.key });
      else if (width >= 0.35 && width < 2.2 && height >= 0.3 && height <= 4) small.push({ object: item.object, key: item.key });
    }
    return { features, small };
  }

  // Stands props round each of a province's greens, in the places the ground has set aside for them.
  function dressGreens(entry) {
    const map = world();
    const lie = ground();
    const { province } = entry;
    if (entry.dressing) return;
    const rng = stream(`${province.id}|props`);
    const shuffle = (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };
    let { features, small } = propsOf(entry.place);
    const spare = primitiveProps(province);
    if (!features.length) features = spare.features;
    if (small.length < 3) small = [...small, ...spare.small];
    // A handful of kinds for the whole province: a draw call each, and the greens read as a set.
    features = shuffle(features).slice(0, 3);
    small = shuffle(small).slice(0, built.smallProps);
    const spots = new Map([...features, ...small].map((source) => [source, []]));
    let green = 0;
    for (const dressing of lie.dressing) {
      if (dressing.zoneId !== province.id) continue;
      let n = Math.floor(rng() * small.length);
      for (const slot of dressing.slots) {
        if (slot.kind !== "feature" && slot.kind !== "small") continue;
        const source = slot.kind === "feature" ? features[green++ % features.length] : small[n++ % small.length];
        spots.get(source).push({ x: slot.x, y: lie.heightAt(slot.x, slot.z), z: slot.z, yaw: slot.yaw, s: PROP_SCALE });
        // The big piece is solid; the small ones are driven round by choice, not by force.
        if (slot.kind === "feature") addTree(slot.x, slot.z, source.radius || 1.6 * S, province.id);
      }
    }
    // And the clusters out in the province's country.
    let feature = green;
    let piece = Math.floor(rng() * small.length);
    for (const prop of lie.countryProps) {
      if (prop.zoneId !== province.id) continue;
      const source = prop.kind === "feature" ? features[feature++ % features.length] : small[piece++ % small.length];
      spots.get(source).push({ x: prop.x, y: lie.heightAt(prop.x, prop.z), z: prop.z, yaw: prop.yaw, s: PROP_SCALE });
      if (prop.kind === "feature") addTree(prop.x, prop.z, source.radius || 1.6 * S, province.id);
    }
    entry.dressing = instances(spots);
    cullable(entry.dressing, province.x, province.z, map.block * 0.72);
    entry.props = { features: features.map((source) => source.key || "primitive"), small: small.map((source) => source.key || "primitive") };
  }

  // Everything that dresses a province once its place has arrived (or has failed to): the country, then the greens.
  function dress(entry) {
    scatterFromPlace(entry);
    dressGreens(entry);
  }

  // The pennants flutter, and a championship's riser comes up out of the ground.
  function update(elapsed, dt) {
    for (const flag of flags) if (!flag.still) flag.pennant.rotation.y = Math.sin(elapsed * 2.4 + flag.poi.x) * 0.4;
    if (rising) {
      // Up out of the ground in about a second, overshooting a touch, then settling.
      rising.t = Math.min(1, rising.t + dt);
      const k = rising.t;
      const ease = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      rising.riser.position.y = -rising.depth * (1 - ease);
      if (rising.t >= 1) {
        rising.riser.position.y = 0;
        rising = null;
      }
    }
  }

  // The summons, on the map: a championship's pole comes up out of the ground (once; the screen decides
  // when). Reduced motion: it is simply there. Returns whether there was one to raise.
  function raise(poiId) {
    const riser = bossRisers.get(poiId);
    if (!riser) return false;
    if (reducedMotion) return true;
    rising = { riser, t: 0, depth: 7 * GREEN_K };
    riser.position.y = -rising.depth;
    return true;
  }

  return {
    build: buildGreens,
    dress,
    // The greens alone, as the last stage of a place's arrival (the country is scattered the stage before).
    dressGreens,
    update,
    raise,
    dispose() {
      pennantGold.dispose();
      pennantWhite.dispose();
      pennantGeometry.dispose();
      bannerInk.dispose();
      bannerCream.dispose();
      bannerGeometry.dispose();
    },
  };
}
