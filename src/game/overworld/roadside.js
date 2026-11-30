// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// What stands beside the lanes and belongs to no green: the roadside signs and stops, the Border Crossing,
// each province's landmark, and (with ads on) the billboards' faces. All rebuilt with the land.
import { createBillboards } from "../overworld-ads";
import { BRIDGE_MODEL, COVERED_BRIDGE, JETTY_DECK, ROAD_HALF_WIDTH, ROAD_Y, WATER, bridgeScale } from "../overworld-ground";
import { DISTRICTS } from "../district-layout";
import { BORDER_MODELS, PLAQUE_HEIGHT, PROP_SCALE, ROADSIDE, S, TAU } from "./constants";
import { citizenParams } from "../citizens";
import { loadHelperModule } from "../polyfork";
import { buildPreview, previewLandmarkStandIn } from "./preview";
import { projectBox } from "../placed-scene";

export function createRoadside({ THREE, palette, standard, mesh, slotFor, cullable, addTree, forgetTrees, world, ground, land, ads }) {
  // Roadside ---------------------------------------------------------------------------------------
  // Signs along the roads between provinces, and the roadside stops, from Polyfork's Roadside Americana kit
  // (ROADSIDE above). Each has a stand-in of its own shape until its model arrives; none of them holds up
  // the loading curtain. Rebuilt with the land.
  function signStandIn(kind, spec) {
    const g = new THREE.Group();
    if (kind === "billboard") {
      const w = spec.width * PROP_SCALE;
      for (const side of [-1, 1]) {
        const post = mesh(new THREE.BoxGeometry(0.3, w * 0.55, 0.3), standard("#8B5E3C"));
        post.position.set(side * w * 0.36, w * 0.275, 0);
        g.add(post);
      }
      const board = mesh(new THREE.BoxGeometry(w, w * 0.38, 0.25), standard(spec.color));
      board.position.y = w * 0.55 + w * 0.17;
      g.add(board);
      return g;
    }
    const h = spec.height * PROP_SCALE;
    const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 6), standard("#B9B2A0"));
    pole.position.y = h / 2;
    const face = mesh(new THREE.BoxGeometry(kind === "mileage" ? h * 0.5 : h * 0.3, h * 0.3, 0.08), standard(spec.color));
    face.position.y = h * 0.82;
    g.add(pole, face);
    return g;
  }
  function pieceStandIn(piece) {
    const w = piece.width || piece.height * 0.45;
    const h = piece.height || piece.width * 0.55;
    const body = mesh(new THREE.BoxGeometry(w, h, Math.max(0.4, w * 0.6)), standard(piece.color), { receive: true });
    body.position.y = h / 2;
    const g = new THREE.Group();
    g.add(body);
    return g;
  }
  function buildRoadside() {
    const lie = ground();
    const group = new THREE.Group();
    forgetTrees("roadside");
    const { signs, rests } = lie.roadside;
    for (const sign of signs) {
      const spec = ROADSIDE.signs[sign.kind];
      if (!spec) continue;
      const target = spec.height ? { height: spec.height * PROP_SCALE } : { width: spec.width * PROP_SCALE };
      const slot = slotFor(signStandIn(sign.kind, spec), spec.asset, target, null, { count: false });
      slot.position.set(sign.x, lie.heightAt(sign.x, sign.z), sign.z);
      slot.rotation.y = sign.yaw;
      group.add(slot);
      cullable(slot, sign.x, sign.z, 6 * S, "land", sign.kind === "billboard" ? 420 * S : 260 * S);
      if (sign.kind === "billboard") addTree(sign.x, sign.z, 1 * S, "roadside");
    }
    for (const rest of rests) {
      const pieces = ROADSIDE.rests[rest.kind];
      if (!pieces) continue;
      const cos = Math.cos(rest.yaw);
      const sin = Math.sin(rest.yaw);
      const toWorld = (x, z) => ({ x: rest.x + x * cos + z * sin, z: rest.z - x * sin + z * cos });
      const stop = new THREE.Group();
      group.add(stop);
      cullable(stop, rest.x, rest.z, rest.radius * 1.6, "land", 480 * S);
      // The yard: a forecourt laid like the road, meeting it at the front.
      const yard = mesh(new THREE.BoxGeometry(rest.radius * 1.9, 0.1, rest.radius * 1.9 + 1.5 * S), standard(palette.road, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { cast: false, receive: true });
      const middle = toWorld(0, 0.75 * S);
      yard.position.set(middle.x, ROAD_Y + 0.02, middle.z);
      yard.rotation.y = rest.yaw;
      stop.add(yard);
      for (const raw of pieces) {
        // ROADSIDE is laid out at the old scale: the stop is drawn S times larger.
        const piece = { ...raw, x: raw.x * S, z: raw.z * S, width: raw.width && raw.width * S, height: raw.height && raw.height * S, solid: raw.solid && raw.solid * S };
        const at = toWorld(piece.x, piece.z);
        const target = piece.height ? { height: piece.height } : { width: piece.width };
        const slot = slotFor(pieceStandIn(piece), piece.asset, target, null, { count: false });
        slot.position.set(at.x, ROAD_Y + 0.07, at.z);
        slot.rotation.y = rest.yaw + (piece.yaw || 0);
        stop.add(slot);
        if (piece.solid) addTree(at.x, at.z, piece.solid, "roadside");
      }
    }
    return group;
  }

  // The Border Crossing ------------------------------------------------------------------------------
  // Its customs booth (barrier always up: it is never a toll gate) and the Legation, where every province's
  // delegation lives, on the Pink-Beak side of its block, clear of the lanes and of the month's arrival.
  // Polyfork models (BORDER_MODELS), each with a stand-in from primitives until it arrives. `borderSpots`
  // is where they stand, for the signs.
  let borderSpots = null;
  function buildBorder() {
    const map = world();
    const lie = ground();
    const group = new THREE.Group();
    borderSpots = null;
    borderParts = null;
    gateTicks.length = 0;
    const border = map.border;
    if (!border) return group;
    // The first spot along the eastern edge, from the middle outwards, clear of lanes and anything solid.
    const find = (radius) => {
      for (const dz of [-0.3, 0.3, -0.18, 0.18, -0.42, 0.42, 0]) {
        for (const dx of [0.4, 0.34, 0.28]) {
          const x = border.x + dx * map.block;
          const z = border.z + dz * map.block;
          if (lie.distRoad(x, z) > radius + 5 && !lie.blockedAt(x, z, radius)) return { x, z };
        }
      }
      return { x: border.x + 0.38 * map.block, z: border.z - 0.3 * map.block };
    };
    const place = (spec, at, standIn) => {
      const holder = new THREE.Group();
      holder.position.set(at.x, lie.heightAt(at.x, at.z), at.z);
      // Facing Pink-Beak Atoll, where the road comes in.
      holder.rotation.y = Math.PI / 2;
      const target = spec.height ? { height: spec.height * S, params: spec.params } : { width: spec.width * S, params: spec.params };
      holder.add(slotFor(standIn, spec.asset, target, null, { count: false }));
      group.add(holder);
      cullable(holder, at.x, at.z, (spec.width || spec.height) * S, "land");
      return holder;
    };
    const box = (w, h, d, color) => {
      const part = mesh(new THREE.BoxGeometry(w * S, h * S, d * S), standard(color), { receive: true });
      part.position.y = (h * S) / 2;
      return part;
    };
    const boothAt = find(4 * S);
    place(BORDER_MODELS.booth, boothAt, box(2.4, 2.8, 2.4, palette.cream));
    const legationAt = find(9 * S);
    const legation = place(BORDER_MODELS.legation, legationAt, box(9, 5, 3, palette.cream));
    // Its flags, one either side of the gate.
    for (const side of [-1, 1]) {
      const pole = new THREE.Group();
      pole.position.set(side * 5.6 * S, 0, 2.2 * S);
      const spec = { ...BORDER_MODELS.flag, params: { ...BORDER_MODELS.flag.params, cloth: side < 0 ? palette.gold : "#F0527A" } };
      const standIn = mesh(new THREE.CylinderGeometry(0.08 * S, 0.08 * S, spec.height * S, 6), standard(palette.ink));
      standIn.position.y = (spec.height * S) / 2;
      pole.add(slotFor(standIn, spec.asset, { height: spec.height * S, params: spec.params }, null, { count: false }));
      legation.add(pole);
    }
    // The spare bicycle and its sign (8.3), everyone's; the mended one and Peregrine come only with a player's view.
    const atGate = (spec, standIn) => {
      const holder = new THREE.Group();
      holder.position.set(spec.at.x * S, 0, spec.at.z * S);
      holder.rotation.y = spec.at.yaw || 0;
      const target = spec.height ? { height: spec.height * S, params: spec.params } : { width: spec.width * S, params: spec.params };
      holder.add(slotFor(standIn, spec.asset, target, null, { count: false }));
      return holder;
    };
    const spare = new THREE.Group();
    spare.name = "border:spare";
    spare.add(atGate(BORDER_MODELS.spare, box(1.8, 1, 0.3, "#C8322B")), atGate(BORDER_MODELS.spareSign, box(0.7, 1.3, 0.1, "#8A5A3C")));
    legation.add(spare);
    const gate = new THREE.Group();
    gate.name = "border:peregrine";
    legation.add(gate);
    borderParts = { spare, gate, built: false };
    applyBorderView();
    borderSpots = { booth: boothAt, legation: legationAt };
    return group;
  }

  // The gate as this player sees it (src/lib/border-view.js): the spare shown or moved away; Peregrine and his mended
  // bicycle built the first time they are wanted (never loaded for anyone else), his Idle played from Polyfork's clips.
  let borderParts = null;
  let borderView = { spare: true, peregrine: false };
  function setBorderView(view) {
    borderView = { spare: view?.spare !== false, peregrine: view?.peregrine === true };
    applyBorderView();
  }
  function applyBorderView() {
    if (!borderParts) return;
    borderParts.spare.visible = borderView.spare;
    borderParts.gate.visible = borderView.peregrine;
    if (borderView.peregrine && !borderParts.built) {
      borderParts.built = true;
      const { mended, peregrine } = BORDER_MODELS;
      const bike = new THREE.Group();
      bike.position.set(mended.at.x * S, 0, mended.at.z * S);
      bike.rotation.y = mended.at.yaw;
      bike.add(slotFor(mesh(new THREE.BoxGeometry(1.8 * S, 1 * S, 0.3 * S), standard("#F0527A")), mended.asset, { width: mended.width * S }, null, { count: false }));
      const him = new THREE.Group();
      him.position.set(peregrine.at.x * S, 0, peregrine.at.z * S);
      him.rotation.y = peregrine.at.yaw;
      const standIn = mesh(new THREE.CylinderGeometry(0.25 * S, 0.3 * S, peregrine.height * S, 8), standard("#8A5A3C"));
      standIn.position.y = (peregrine.height * S) / 2;
      him.add(
        slotFor(standIn, peregrine.asset, { height: peregrine.height * S, params: citizenParams(peregrine.asset) }, (holder, model) => {
          loadHelperModule("clips.mjs")
            .then(async (clips) => {
              if (!clips || typeof clips.animate !== "function") return;
              const anim = await clips.animate(model);
              if (anim && typeof anim.update === "function") gateTicks.push((t, dt) => anim.update(dt));
            })
            .catch(() => {});
        }, { count: false })
      );
      borderParts.gate.add(bike, him);
    }
  }
  const gateTicks = [];

  // Landmarks -------------------------------------------------------------------------------------
  // Each province's oversized attraction (`landmark` in src/lib/world.js; where it stands, the ground's
  // `landmarks`): on a plinth, in a pond, or tethered in the air, turning or bobbing where the spec says.
  // A shape in the province's colours stands in until the model arrives. Rebuilt with the land.
  let landmarkTicks = [];
  function buildLandmarks() {
    const map = world();
    const lie = ground();
    const group = new THREE.Group();
    landmarkTicks = [];
    forgetTrees("landmark");
    for (const mark of lie.landmarks) {
      const province = map.provinces.find((entry) => entry.id === mark.zoneId);
      const spec = province?.landmark;
      if (!spec) continue;
      const colors = province.colors || {};
      const holder = new THREE.Group();
      const floorY = mark.pond ? WATER + 0.08 : lie.heightAt(mark.x, mark.z);
      holder.position.set(mark.x, floorY, mark.z);
      holder.rotation.y = mark.yaw;
      group.add(holder);
      cullable(holder, mark.x, mark.z, mark.radius * 2 + (spec.lift || 0), "land");
      let base = 0;
      if (spec.pedestal) {
        const plinth = mesh(new THREE.CylinderGeometry(spec.pedestal.r, spec.pedestal.r * 1.08, spec.pedestal.h, 20), standard(palette.cream), { receive: true });
        plinth.position.y = spec.pedestal.h / 2;
        const band = mesh(new THREE.CylinderGeometry(spec.pedestal.r * 1.01, spec.pedestal.r * 1.01, spec.pedestal.h * 0.3, 20), standard(colors.wall || palette.gold));
        band.position.y = spec.pedestal.h * 0.7;
        holder.add(plinth, band);
        base = spec.pedestal.h;
      }
      // Only a hand-made district has a miniature; the map never generates one.
      const district = DISTRICTS[province.id] || null;
      if (mark.pond) {
        // A kerb round the pond, in the same cream as the plinths (or the district's colour, if it has one).
        const kerb = mesh(new THREE.RingGeometry(mark.pond - 0.2, mark.pond + 0.7, 32), standard(district?.preview?.kerb || palette.cream, { side: THREE.DoubleSide }), { cast: false, receive: true });
        kerb.rotation.x = -Math.PI / 2;
        kerb.position.set(mark.x, ROAD_Y + 0.06, mark.z);
        group.add(kerb);
        // A walkable district in miniature round the pond (overworld/preview.js); the car goes round each piece.
        const preview = buildPreview({ THREE, palette, standard, mesh, district, mark, heightAt: (x, z) => lie.heightAt(x, z), waterY: WATER, kerbY: ROAD_Y });
        if (preview) {
          group.add(preview.group);
          cullable(preview.group, mark.x, mark.z, mark.radius * 2, "land");
          for (const piece of preview.pieces) addTree(piece.x, piece.z, piece.r, "landmark");
        }
      }
      const lift = spec.lift || 0;
      if (lift) {
        // Tethered: a line down to a stake.
        const line = mesh(new THREE.CylinderGeometry(0.05, 0.05, lift + base, 5), standard(palette.ink), { cast: false });
        line.position.y = (lift + base) / 2;
        holder.add(line);
      }
      const size = spec.height || spec.width || 8;
      const standIn = new THREE.Group();
      const own = previewLandmarkStandIn({ THREE, standard, mesh, district, height: spec.height || size });
      if (own) standIn.add(own);
      else {
        const shape = mesh(new THREE.ConeGeometry(size * 0.3, spec.height || size * 0.7, 7), standard(colors.accent || palette.gold), { receive: true });
        shape.position.y = (spec.height || size * 0.7) / 2;
        standIn.add(shape);
      }
      const target = spec.height ? { height: spec.height, params: spec.params } : { width: spec.width, params: spec.params };
      const slot = slotFor(
        standIn,
        spec.asset,
        target,
        (fitted) => {
          if (spec.spin?.part) {
            const part = fitted.getObjectByName(spec.spin.part);
            if (part) landmarkTicks.push((t, dt) => (part.rotation[spec.spin.axis || "z"] += spec.spin.speed * dt));
          }
        },
        { count: false }
      );
      slot.position.y = base + lift;
      holder.add(slot);
      if (spec.spin?.self) landmarkTicks.push((t, dt) => (slot.rotation.y += spec.spin.speed * dt));
      if (spec.bob) {
        const phase = mark.x * 0.13;
        landmarkTicks.push((t) => (slot.position.y = base + lift + Math.sin(t * spec.bob.speed * TAU + phase) * spec.bob.amp));
      }
      // The car goes round it (a pond stops the car by itself).
      if (!mark.pond) addTree(mark.x, mark.z, Math.max(1.5, mark.radius * 0.55), "landmark");
    }
    return group;
  }

  // The billboards' faces, when ads are on (src/lib/ads): rebuilt with the land.
  let adSigns = null;
  function rebuildAdSigns() {
    if (adSigns) {
      land.remove(adSigns.group);
      adSigns.dispose();
      adSigns = null;
    }
    if (!ads) return;
    adSigns = createBillboards({ THREE, ground: ground(), palette });
    land.add(adSigns.group);
  }

  // The nation's waters (src/lib/waters.js): a bridge wherever a lane crosses one. The occupation bridge carries
  // its lane along x on top of its arch, so it is fitted to the crossing's span and set down so its deck is the road.
  const BRIDGE = BRIDGE_MODEL;
  function buildWaters() {
    const lie = ground();
    landmarkSlots.clear();
    const group = new THREE.Group();
    for (const bridge of lie.waters?.bridges || []) {
      // As long as the crossing, and at least as wide as the lane with its verges (the model is 4 m wide).
      const scale = bridgeScale(bridge.span);
      const standIn = mesh(new THREE.BoxGeometry(BRIDGE.length * scale, 0.4, BRIDGE.width * scale), standard("#B9A68A"), { receive: true });
      standIn.position.y = BRIDGE.deck * scale - 0.2;
      // Centred on the crossing whatever the model's own origin: measured on its own, out of the turned slot.
      // A covered bridge (the owner's) where the ground deals one, else the plain bridge.
      const look = bridge.covered ? { asset: COVERED_BRIDGE.asset, params: { colorway: bridge.colorway } } : { asset: BRIDGE.asset };
      const slot = slotFor(standIn, look.asset, { width: BRIDGE.length * scale, ...(look.params ? { params: look.params } : {}) }, (holder, model) => {
        slot.remove(holder);
        holder.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(holder);
        model.position.x -= (box.min.x + box.max.x) / 2;
        model.position.z -= (box.min.z + box.max.z) / 2;
        slot.add(holder);
      }, { count: false });
      slot.position.set(bridge.x, ROAD_Y - BRIDGE.deck * scale, bridge.z);
      // The model's lane runs along its x; the crossing's direction is `yaw` from +z.
      slot.rotation.y = bridge.yaw - Math.PI / 2;
      group.add(slot);
      cullable(slot, bridge.x, bridge.z, bridge.span, "land", 420 * S);
    }
    // A lake's jetty: timber bays from the shore to the stop's end, a rowboat tied alongside, and at the jetty's foot
    // the plaque on its post (Hazard's, at the Mere).
    // (A landing, where a boat puts in on a water with no fishing yet, is the same timber jetty, with no boat or plaque.)
    for (const stop of (lie.waters?.stops || []).filter((s) => (s.kind === "jetty" || s.kind === "landing") && s.shore)) {
      const ux = Math.sin(stop.yaw);
      const uz = Math.cos(stop.yaw);
      const bay = 2 * PROP_SCALE;
      for (let d = bay / 2; d < stop.length; d += bay) {
        const x = stop.shore.x + ux * d;
        const z = stop.shore.z + uz * d;
        const deck = WATER + JETTY_DECK * S;
        const plank = mesh(new THREE.BoxGeometry(bay * 1.1, 0.25, bay), standard("#9A7550"));
        plank.position.y = deck - WATER - 0.12;
        // The model's own water line (its y = 0, which the fitting lifts to the bottom of its piles) put on the water.
        const slot = slotFor(plank, "lake-dock-run-f5380e", { width: bay * 1.2 }, (holder, model) => {
          model.position.y = 0;
        }, { count: false });
        slot.position.set(x, WATER, z);
        slot.rotation.y = stop.yaw;
        group.add(slot);
      }
      // Where the jetty's foot is a long walk from where the car parks (Cinder Springs' landing: the nearest lane that
      // is always there runs well back from the water), a worn footpath leads down to it from the lane.
      const walk = Math.hypot(stop.shore.x - stop.park.x, stop.shore.z - stop.park.z);
      if (walk > 16 * S) group.add(footpath(stop.park, stop.shore, walk, lie));
      if (!stop.boat) continue;
      const boat = slotFor(mesh(new THREE.BoxGeometry(1.2 * PROP_SCALE, 0.6, 3.4 * PROP_SCALE), standard("#8B5E3C")), "wooden-rowboat-916981", { width: 3.4 * PROP_SCALE }, null, { count: false });
      boat.position.set(stop.boat.x, WATER, stop.boat.z);
      boat.rotation.y = stop.yaw + 0.25;
      group.add(boat);
      // The Far Rower's boat is the Mere's postcard view (landmarkBounds below).
      landmarkSlots.set(`${stop.id}:rowboat`, boat);
      boat.visible = !away.has(`${stop.id}:rowboat`);
      // The owner's own plaque on its post (models/props/ministry-props.mjs, "plaque-post"; 2026-11-22), not a
      // fingerpost: a sloped brass-bezelled plaque facing the shore. The coelacanth's brass line is placed on its post
      // (src/game/overworld/waterside.js, PLAQUE_HEIGHT).
      if (!stop.plaque) continue;
      const plaque = slotFor(mesh(new THREE.BoxGeometry(1.4, 1, 0.2), standard("#B98A4E")), "own-ministry-props", { height: PLAQUE_HEIGHT * PROP_SCALE, params: { kind: "plaque-post" } }, null, { count: false });
      plaque.position.set(stop.plaque.x, Math.max(WATER, lie.heightAt(stop.plaque.x, stop.plaque.z)), stop.plaque.z);
      plaque.rotation.y = stop.yaw + Math.PI;
      group.add(plaque);
    }
    return group;
  }

  // A footpath across the grass from a lane to a jetty's foot: a flat ribbon on the ground, a little wavy, narrowing to
  // nothing at the lane's edge so it reads as worn in rather than laid.
  function footpath(from, to, length, lie) {
    const dx = (to.x - from.x) / length;
    const dz = (to.z - from.z) / length;
    const half = 0.55 * S;
    const start = ROAD_HALF_WIDTH;
    const n = Math.max(2, Math.ceil((length - start) / (1.5 * S)));
    const positions = [];
    const index = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const d = start + (length - start) * t;
      const wave = Math.sin(t * Math.PI * 2.2) * 1.2 * S * Math.sin(Math.PI * t);
      const cx = from.x + dx * d - dz * wave;
      const cz = from.z + dz * d + dx * wave;
      const w = half * Math.min(1, t * 6);
      for (const side of [-1, 1]) {
        const x = cx - dz * w * side;
        const z = cz + dx * w * side;
        positions.push(x, Math.max(WATER, lie.heightAt(x, z)) + 0.12, z);
      }
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const material = standard("#B8A578");
    const path = mesh(geometry, material);
    path.receiveShadow = true;
    path.name = "footpath";
    return path;
  }

  // A landmark of the map's own that a layer frames (the Mere's rowboat): its box on screen, as placed things give
  // theirs ({ x, y, width, height, inView }), or null.
  const landmarkSlots = new Map();
  const landmarkBox = new THREE.Box3();
  const landmarkPoint = new THREE.Vector3();
  function landmarkBounds(id, camera, width, height) {
    const slot = landmarkSlots.get(id);
    if (!slot || !slot.parent) return null;
    landmarkBox.setFromObject(slot);
    if (landmarkBox.isEmpty()) return null;
    // A boat lies low on the water: its picture is the boat at its mooring, so the box stands at least half as tall
    // as the boat is long (the water and bank round it), as a standing landmark's would.
    const long = Math.max(landmarkBox.max.x - landmarkBox.min.x, landmarkBox.max.z - landmarkBox.min.z);
    landmarkBox.max.y = Math.max(landmarkBox.max.y, landmarkBox.min.y + long * 0.5);
    return projectBox(landmarkBox, camera, width, height, landmarkPoint);
  }

  // A landmark of the map's own away from its place for a while (the Far Rower's boat, while the player rows it).
  const away = new Set();
  function setLandmarkAway(id, on) {
    if (on) away.add(id);
    else away.delete(id);
    const slot = landmarkSlots.get(id);
    if (slot) slot.visible = !away.has(id);
  }

  return {
    landmarkBounds,
    setLandmarkAway,
    buildWaters,
    buildRoadside,
    buildBorder,
    buildLandmarks,
    rebuildAdSigns,
    // Where the Border Crossing's booth and Legation stand, for the signs (null until built).
    borderSpots: () => borderSpots,
    // The landmarks' turning and bobbing.
    tick(t, dt) {
      for (const tick of landmarkTicks) tick(t, dt);
      for (const tick of gateTicks) tick(t, dt);
    },
    setBorderView,
    // Where the billboards' faces are on screen, or null with ads off.
    updateAds: (camera, width, height) => (adSigns ? adSigns.update(camera, width, height) : null),
    dispose() {
      landmarkSlots.clear();
      if (adSigns) adSigns.dispose();
    },
  };
}