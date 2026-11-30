// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
//
// Every Polyfork model in the square, and the understudy each shows until it arrives: the fountain, the shops,
// the street furniture and greenery, the bunting, the Big Loop's attractions, the village, the road arch and the
// daily exhibit. Also the loading itself: the square's models first, the outskirts once those are in.
import { loadAssetModule } from "../polyfork";
import { createSpawnCache } from "../spawn-cache";
import { createModelFitter } from "../fit-model";
import { placeSeason, seasonalParams } from "../seasons";
import { buildingStandIn as makeBuildingStandIn } from "../stand-ins";
import {
  TOWN,
  buildingPosition,
  buildingYaw,
  buntingSpans,
  landmarkPosition,
  propPosition,
  propYaw,
  villagePieces,
} from "../town-layout";

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// onSettled() runs each time every model asked for so far has arrived (or failed).
export function createTownModels({ THREE, scene, kit, palette, today, reducedMotion, coarsePointer, emit, isDisposed, boardText, boardBackText, onSettled }) {
  const { standard, mesh, decal, disposeTree } = kit;
  let archTexture = null;
  let archBackTexture = null;
  // ---------------------------------------------------------------------------------------------
  // Polyfork models
  // ---------------------------------------------------------------------------------------------
  const tickers = []; // (elapsedSeconds, deltaSeconds) => void, run every rendered frame
  const assetProgress = { total: 0, loaded: 0, failed: 0 };

  // Rests a Polyfork model on the ground at the size the layout asks for (src/game/fit-model.js).
  const fitModel = createModelFitter(THREE, tickers);
  // Repeated models are built once and copied (spawn-cache.js).
  // On a phone the square holds its swaying models still (town/merge.js), so those are shared there too.
  const shared = createSpawnCache({ holdStill: coarsePointer });
  // The year on the square's models (src/game/seasons.js): Puttington follows it. Which asset a module is, kept as it
  // arrives, so a slot's model takes its season by its own id.
  const season = placeSeason("puttington", today.weather?.season);
  const assetOf = new WeakMap();

  // Swaps a slot's understudy for the real thing.
  function upgradeSlot(slot, mod, spec) {
    const model = shared.spawn(mod, seasonalParams(assetOf.get(mod), spec.params, season));
    if (!model || isDisposed()) return null;
    const holder = fitModel(model, spec);
    for (const child of [...slot.children]) {
      slot.remove(child);
      disposeTree(child, { withMaterials: false });
    }
    slot.add(holder);
    slot.userData.upgraded = true;
    return holder;
  }

  // Knobs with a `tint` take today's province colours.
  function tinted(params, tint) {
    if (!tint || !today.colours) return params;
    const out = { ...params };
    for (const knob of Object.keys(tint)) if (today.colours[tint[knob]]) out[knob] = today.colours[tint[knob]];
    return out;
  }

  // Two batches. The square's own models come first (the loading curtain waits for those); what stands out
  // past the Big Loop (the attractions and the village) is asked for only once they have all arrived, or after
  // a few seconds whatever happens, so the square is ready sooner, most of all on a phone.
  const OUTSKIRTS_AFTER_MS = 6000;
  const deferred = [];
  let outskirtsStarted = false;
  function startOutskirts() {
    if (outskirtsStarted || isDisposed()) return;
    outskirtsStarted = true;
    for (const [assetId, onLoaded] of deferred.splice(0)) requestAsset(assetId, onLoaded);
  }
  const outskirtsTimer = setTimeout(startOutskirts, OUTSKIRTS_AFTER_MS);
  function requestAsset(assetId, onLoaded, { outskirts = false } = {}) {
    if (outskirts && !outskirtsStarted) {
      deferred.push([assetId, onLoaded]);
      return;
    }
    assetProgress.total += 1;
    loadAssetModule(assetId).then((mod) => {
      if (isDisposed()) return;
      let ok = false;
      if (mod && typeof mod === "object") assetOf.set(mod, assetId);
      if (mod) {
        try {
          ok = onLoaded(mod) !== false;
        } catch (err) {
          console.warn(`[puttlandia] Could not place Polyfork asset "${assetId}", keeping the stand-in.`, err);
        }
      }
      if (ok) assetProgress.loaded += 1;
      else assetProgress.failed += 1;
      emit("assets", { ...assetProgress });
      if (assetProgress.loaded + assetProgress.failed === assetProgress.total) onSettled();
    });
  }

  // ---------------------------------------------------------------------------------------------
  // The fountain
  // ---------------------------------------------------------------------------------------------
  const fountainSlot = new THREE.Group();
  scene.add(fountainSlot);
  {
    const r = TOWN.fountain.radius;
    const g = new THREE.Group();
    const basin = mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.55, 20), standard(palette.cream), { receive: true });
    basin.position.y = 0.275;
    const water = mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.1, 20), standard(palette.water, { roughness: 0.3 }), { cast: false });
    water.position.y = 0.52;
    const column = mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.5, 10), standard(palette.cream));
    column.position.y = 1.2;
    const bowl = mesh(new THREE.CylinderGeometry(0.9, 0.35, 0.3, 14), standard(palette.cream));
    bowl.position.y = 2;
    const spout = mesh(new THREE.SphereGeometry(0.3, 10, 8), standard(palette.water, { roughness: 0.3 }));
    spout.position.y = 2.3;
    g.add(basin, water, column, bowl, spout);
    fountainSlot.add(g);
    if (!reducedMotion) tickers.push((t) => !fountainSlot.userData.upgraded && (spout.position.y = 2.3 + Math.sin(t * 2.4) * 0.06));
  }
  requestAsset(TOWN.fountain.asset, (mod) => Boolean(upgradeSlot(fountainSlot, mod, { width: TOWN.fountain.radius * 2, params: TOWN.fountain.params })));

  // ---------------------------------------------------------------------------------------------
  // Buildings
  // ---------------------------------------------------------------------------------------------
  const buildingStandIn = (spec) => makeBuildingStandIn(THREE, kit, palette, spec);

  const buildingSlots = new Map(); // id -> { building, slot, width, depth, height }
  function placeBuilding(entry) {
    const at = buildingPosition(entry.building, entry.depth);
    entry.slot.position.set(at.x, 0, at.z);
    // Polyfork models face +Z; turn that to the fountain (or, for the garage, to the road).
    entry.slot.rotation.y = buildingYaw(entry.building);
  }
  for (const building of TOWN.buildings) {
    const slot = new THREE.Group();
    slot.userData.buildingId = building.id;
    slot.add(buildingStandIn(building.standIn));
    const entry = { building, slot, width: building.standIn.w, depth: building.standIn.d, height: building.standIn.h };
    placeBuilding(entry);
    buildingSlots.set(building.id, entry);
    scene.add(slot);
    requestAsset(building.asset, (mod) => {
      const spec = building.height ? { height: building.height } : { maxWidth: building.maxWidth };
      const holder = upgradeSlot(slot, mod, { ...spec, params: tinted(building.params, building.tint) });
      if (!holder) return false;
      entry.width = holder.userData.width;
      entry.depth = holder.userData.depth;
      entry.height = holder.userData.height;
      placeBuilding(entry);
      return true;
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Street furniture and greenery
  // ---------------------------------------------------------------------------------------------
  function propStandIn(prop) {
    const g = new THREE.Group();
    if (prop.kind === "bench") {
      const w = prop.width;
      // Park green, like the model's colourway.
      const slats = prop.params?.iron || palette.wood;
      const seat = mesh(new THREE.BoxGeometry(w, 0.1, 0.5), standard(slats));
      seat.position.y = 0.46;
      const back = mesh(new THREE.BoxGeometry(w, 0.5, 0.09), standard(slats));
      back.position.set(0, 0.8, -0.22);
      const legs = mesh(new THREE.BoxGeometry(w * 0.86, 0.42, 0.4), standard(palette.ink));
      legs.position.y = 0.21;
      g.add(seat, back, legs);
    } else if (prop.kind === "lamp") {
      const pole = mesh(new THREE.CylinderGeometry(0.07, 0.1, prop.height * 0.86, 8), standard(palette.ink));
      pole.position.y = prop.height * 0.43;
      const globe = mesh(new THREE.SphereGeometry(0.3, 12, 8), standard(palette.cream, { emissive: "#FFE9A8", emissiveIntensity: 0.5 }), { cast: false });
      globe.position.y = prop.height * 0.92;
      g.add(pole, globe);
    } else if (prop.kind === "planter") {
      const box = mesh(new THREE.BoxGeometry(prop.width, 0.5, prop.width * 0.6), standard(palette.wood));
      box.position.y = 0.25;
      g.add(box);
      ["#F0527A", "#FFC533", "#B9A6FF"].forEach((color, i) => {
        const bloom = mesh(new THREE.SphereGeometry(0.22, 8, 6), standard(color));
        bloom.position.set((i - 1) * prop.width * 0.3, 0.62, 0);
        g.add(bloom);
      });
    } else if (prop.kind === "tree") {
      const h = prop.height;
      const trunk = mesh(new THREE.CylinderGeometry(h * 0.035, h * 0.05, h * 0.45, 7), standard(palette.bark));
      trunk.position.y = h * 0.225;
      const canopy = mesh(new THREE.IcosahedronGeometry(h * 0.3, 0), standard(palette.leaf));
      canopy.position.y = h * 0.66;
      const tuft = mesh(new THREE.IcosahedronGeometry(h * 0.2, 0), standard(palette.leafLight));
      tuft.position.set(h * 0.14, h * 0.82, h * 0.06);
      g.add(trunk, canopy, tuft);
    } else if (prop.kind === "bush") {
      const bush = mesh(new THREE.IcosahedronGeometry(prop.height * 0.62, 0), standard(palette.leafLight));
      bush.scale.y = 0.8;
      bush.position.y = prop.height * 0.42;
      g.add(bush);
    } else if (prop.kind === "signpost") {
      const pole = mesh(new THREE.CylinderGeometry(0.07, 0.08, prop.height, 8), standard(palette.bark));
      pole.position.y = prop.height / 2;
      g.add(pole);
      [0.9, 0.7].forEach((y, i) => {
        const board = mesh(new THREE.BoxGeometry(1.1, 0.26, 0.06), standard(i ? palette.cream : palette.gold));
        board.position.set(i ? -0.35 : 0.35, prop.height * y, 0);
        g.add(board);
      });
    } else if (prop.kind === "mailbox") {
      const post = mesh(new THREE.BoxGeometry(0.14, prop.height * 0.55, 0.14), standard(palette.ink));
      post.position.y = prop.height * 0.275;
      const box = mesh(new THREE.BoxGeometry(0.5, prop.height * 0.45, 0.42), standard("#F0527A"));
      box.position.y = prop.height * 0.775;
      g.add(post, box);
    }
    return g;
  }

  // Things that move by themselves: sails, pinwheels, clock hands, balloons, a turntable.
  const motions = []; // { slot, spec, base, spinNode, rockNode }
  function watchMotion(slot, spec) {
    if (reducedMotion || !(spec.spin || spec.rock || spec.bob || spec.drift || spec.turn)) return null;
    const entry = { slot, spec, base: slot.position.clone(), spinNode: null, rockNode: null };
    motions.push(entry);
    return entry;
  }
  function findMotionParts(entry, holder) {
    if (!entry) return;
    if (entry.spec.spin) entry.spinNode = holder.getObjectByName(entry.spec.spin.part) || null;
    if (entry.spec.rock) entry.rockNode = holder.getObjectByName(entry.spec.rock.part) || null;
  }
  tickers.push((t, dt) => {
    for (const entry of motions) {
      const { spec, slot, base } = entry;
      if (entry.spinNode) entry.spinNode.rotation[spec.spin.axis] += spec.spin.speed * dt;
      if (entry.rockNode) entry.rockNode.rotation[spec.rock.axis] = Math.sin(t * spec.rock.speed) * spec.rock.degrees * DEG;
      if (spec.turn) slot.rotation.y += spec.turn * dt;
      if (spec.bob || spec.drift) {
        let x = base.x;
        let y = base.y;
        let z = base.z;
        if (spec.drift) {
          x += Math.cos(t * spec.drift.speed + base.x) * spec.drift.radius;
          z += Math.sin(t * spec.drift.speed + base.x) * spec.drift.radius;
        }
        if (spec.bob) y += Math.sin(t * spec.bob.speed + base.x * 1.7) * spec.bob.amp;
        slot.position.set(x, y, z);
      }
    }
  });

  // Things placed like props but worked out here: the bunting between the lamps and under the arch, and the
  // Big Loop's attractions.
  const extras = [];
  // Polyfork builds a run to the nearest half metre it offers (2 to 6 m); the engine stretches the rest.
  const runLength = (span) => clamp(Math.round(span * 2) / 2, 2, 6);
  const hang = (span, at) => ({ span, at, sag: TOWN.bunting.sag });
  for (const span of buntingSpans()) {
    extras.push({ kind: "decor", asset: TOWN.bunting.asset, x: span.x, z: span.z, width: span.length, ry: span.yaw / DEG, hung: hang(span.length, TOWN.bunting.at), params: { ...TOWN.bunting.params, length: runLength(span.length) } });
  }
  const arch = TOWN.arch;
  const archSpan = arch.halfSpan * 2 - arch.post;
  extras.push({ kind: "decor", asset: TOWN.bunting.asset, x: 0, z: arch.z, width: archSpan, ry: 0, hung: hang(archSpan, arch.bunting), params: { ...TOWN.bunting.params, length: runLength(archSpan) }, arch: true });
  for (const landmark of TOWN.landmarks) {
    if (!landmark.asset) continue;
    const at = landmarkPosition(landmark);
    // The Lost Windmill (src/weather/weather.js): on that day the windmill is gone, and a Ministry sign stands
    // on its pad. The pad stays, so nothing else moves.
    if (landmark.id === "windmill" && today.weather?.look?.noWindmill) {
      extras.push({ kind: "decor", asset: TOWN.forSale.asset, x: at.x, z: at.z, ry: (at.yaw * 180) / Math.PI, fit: TOWN.forSale.fit, params: { colorway: "contractor-green", face: "contractor" } });
      continue;
    }
    const spin = landmark.spin && !landmark.spin.self ? landmark.spin : undefined;
    extras.push({
      kind: "decor",
      asset: landmark.asset,
      x: at.x,
      z: at.z,
      y: landmark.pedestal ? landmark.pedestal.h : landmark.pond ? -0.25 : 0,
      ry: at.yaw / DEG,
      height: landmark.height,
      width: landmark.width,
      params: landmark.params,
      spin,
      bob: landmark.bob,
      turn: landmark.spin && landmark.spin.self ? landmark.spin.speed : undefined,
      pad: landmark.pad,
    });
  }

  // The village round the Big Loop. On a phone the small things (fences, mailboxes, picnic tables, libraries)
  // stay away, to keep the square quick.
  // Today's removal vans and empty-house signs are part of it (today.chronicle, from src/lib/town-day.js).
  for (const piece of villagePieces({ chronicle: today.chronicle })) {
    if (piece.detail && coarsePointer) continue;
    extras.push({ kind: "decor", asset: piece.asset, x: piece.x, z: piece.z, ry: piece.yaw / DEG, fit: piece.fit, params: piece.params, ...(piece.own ? { own: true } : {}), ...(piece.aside ? { aside: true, id: piece.id } : {}) });
  }

  // Ground under things that stand off the paving: a round patch of paving, so nothing floats on the lawn.
  function pad(x, z, diameter) {
    const r = diameter / 2;
    const rim = decal(new THREE.CircleGeometry(r + 0.18, 32), palette.pavingDark, -0.095, { order: 2 });
    rim.position.set(x, -0.095, z);
    const top = decal(new THREE.CircleGeometry(r, 32), palette.paving, -0.09, { order: 3 });
    top.position.set(x, -0.09, z);
    scene.add(rim, top);
  }
  // A striped drum to stand something on.
  function pedestal(x, z, r, h) {
    const parts = [
      [r * 1.06, r * 1.12, h * 0.3, h * 0.15, palette.cream],
      [r, r, h * 0.45, h * 0.525, palette.pop],
      [r * 1.08, r * 1.02, h * 0.25, h * 0.875, palette.gold],
    ];
    for (const [top, bottom, tall, y, colour] of parts) {
      const drum = mesh(new THREE.CylinderGeometry(top, bottom, tall, 24), standard(colour), { receive: true });
      drum.position.set(x, y, z);
      scene.add(drum);
    }
  }
  for (const entry of [...TOWN.props, ...extras]) {
    if (!entry.pad) continue;
    const at = propPosition(entry);
    pad(at.x, at.z, entry.pad);
  }
  // A spill on the grass on the side a leaning thing tips to: a long blob and two smaller drops.
  for (const [index, entry] of TOWN.props.entries()) {
    if (!entry.puddle) continue;
    const at = propPosition(entry);
    const yaw = propYaw(entry, index);
    // The model's -x, turned by its yaw: the way its top leans.
    const ux = -Math.cos(yaw);
    const uz = Math.sin(yaw);
    const { colour, length, width, at: out } = entry.puddle;
    const blob = (along, across, sx, sz) => {
      const spot = decal(new THREE.CircleGeometry(1, 28), colour, -0.08, { order: 3 });
      spot.scale.set(sx, sz, 1);
      spot.rotation.z = yaw;
      spot.position.set(at.x + ux * along - uz * across, -0.08, at.z + uz * along + ux * across);
      scene.add(spot);
    };
    blob(out, 0, length / 2, width / 2);
    blob(out + length * 0.42, width * 0.3, width * 0.32, width * 0.26);
    blob(out - length * 0.38, -width * 0.25, width * 0.22, width * 0.18);
  }
  for (const landmark of TOWN.landmarks) {
    const at = landmarkPosition(landmark);
    if (landmark.pedestal) pedestal(at.x, at.z, landmark.pedestal.r, landmark.pedestal.h);
    if (landmark.pond) {
      const rim = decal(new THREE.CircleGeometry(landmark.pond.r + 0.35, 40), palette.cream, -0.095, { order: 2 });
      rim.position.set(at.x, -0.095, at.z);
      const water = decal(new THREE.CircleGeometry(landmark.pond.r, 40), palette.water, -0.09, { order: 3 });
      water.position.set(at.x, -0.09, at.z);
      scene.add(rim, water);
    }
    if (landmark.shape === "golfball") {
      // A golf ball the size of a shed, on its tee. Faceted, so the light picks out something like dimples.
      const tee = new THREE.Group();
      tee.position.set(at.x, 0, at.z);
      const peg = mesh(new THREE.CylinderGeometry(0.35, 0.18, landmark.tee, 12), standard(palette.pop));
      peg.position.y = landmark.tee / 2;
      const cup = mesh(new THREE.CylinderGeometry(landmark.ball * 0.55, 0.35, 0.5, 20), standard(palette.pop));
      cup.position.y = landmark.tee + 0.05;
      const ball = mesh(new THREE.IcosahedronGeometry(landmark.ball, 2), standard("#FFFFFF", { roughness: 0.55 }));
      ball.position.y = landmark.tee + landmark.ball * 0.92;
      tee.add(peg, cup, ball);
      scene.add(tee);
      pad(at.x, at.z, landmark.ball * 2.4);
    }
  }

  // The arch where the road leaves the square: two candy-striped posts and a sign board. It stands down while
  // the applicants are lined up: the camera looks at them from the road, straight through the board.
  const archGroup = new THREE.Group();
  scene.add(archGroup);
  {
    const stripes = 7;
    const seg = arch.height / stripes;
    for (const side of [-1, 1]) {
      for (let i = 0; i < stripes; i++) {
        const piece = mesh(new THREE.CylinderGeometry(arch.post / 2, arch.post / 2, seg, 12), standard(i % 2 ? palette.pop : palette.cream));
        piece.position.set(side * arch.halfSpan, seg * (i + 0.5), arch.z);
        archGroup.add(piece);
      }
      const knob = mesh(new THREE.SphereGeometry(arch.post * 0.75, 12, 8), standard(palette.gold));
      knob.position.set(side * arch.halfSpan, arch.height + arch.board.h + 0.1, arch.z);
      archGroup.add(knob);
    }
    const fontFor = (px) => `700 ${px}px DynaPuff, 'Atkinson Hyperlegible Next', system-ui, sans-serif`;
    // One painted face of the board: the words as large as fit, painted again in DynaPuff once it is here.
    const boardFace = (text) => {
      const label = document.createElement("canvas");
      label.width = 512;
      label.height = 76;
      const ctx = label.getContext("2d");
      const paint = () => {
        ctx.fillStyle = palette.gold;
        ctx.fillRect(0, 0, 512, 76);
        ctx.fillStyle = palette.ink;
        // As large as fits: a longer translation gets a smaller size rather than running off the board.
        let fontSize = 46;
        ctx.font = fontFor(fontSize);
        while (fontSize > 18 && ctx.measureText(text).width > 512 - 36) {
          fontSize -= 2;
          ctx.font = fontFor(fontSize);
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 256, 40);
      };
      paint();
      const texture = new THREE.CanvasTexture(label);
      texture.colorSpace = THREE.SRGBColorSpace;
      // The page's DynaPuff may still be on its way: paint again once it is here, in its letters.
      if (typeof document !== "undefined" && document.fonts && document.fonts.load) {
        document.fonts.load(fontFor(46), text).then(() => {
          if (isDisposed()) return;
          paint();
          texture.needsUpdate = true;
        }, () => {});
      }
      return texture;
    };
    // The square is at the origin and the road runs south (+z) from the arch, so the box's +z face is the one read
    // arriving from the road and its -z face the one read from the square, looking out along the road.
    archTexture = boardFace(boardText);
    archBackTexture = boardFace(boardBackText);
    const fromSquare = new THREE.MeshStandardMaterial({ map: archTexture, roughness: 0.8 });
    const fromRoad = new THREE.MeshStandardMaterial({ map: archBackTexture, roughness: 0.8 });
    const edge = standard(palette.ink);
    // BoxGeometry's groups run +x, -x, +y, -y, +z, -z.
    const board = mesh(new THREE.BoxGeometry(arch.board.w, arch.board.h, 0.18), [edge, edge, edge, edge, fromRoad, fromSquare]);
    board.position.set(0, arch.height + arch.board.h / 2, arch.z);
    archGroup.add(board);
  }

  const propSlots = [];
  // Each TOWN.props entry keeps its own index (for propYaw) even when a phone leaves some out.
  const listed = TOWN.props.map((prop, index) => ({ prop, index })).filter(({ prop }) => !(prop.detail && coarsePointer));
  [...listed, ...extras.map((prop) => ({ prop, index: -1 }))].forEach(({ prop, index }) => {
    const at = propPosition(prop);
    const slot = new THREE.Group();
    // What stands here, for inspecting the layout once the models are in.
    slot.userData.prop = { kind: prop.kind, asset: prop.asset };
    slot.position.set(at.x, prop.y || 0, at.z);
    slot.rotation.y = index >= 0 ? propYaw(prop, index) : ((prop.ry || 0) * DEG);
    // Decoration has no understudy: it simply appears when it arrives.
    if (prop.kind !== "decor") slot.add(propStandIn(prop));
    if (prop.arch) archGroup.add(slot);
    else scene.add(slot);
    propSlots.push({ prop, slot, motion: watchMotion(slot, prop) });
  });
  // One request per model and batch, however many places it stands in. Past the Big Loop is the second batch.
  const propsByAsset = new Map();
  const beyondLoop = TOWN.loop.radius + TOWN.loop.width / 2;
  for (const entry of propSlots) {
    const at = entry.slot.position;
    const outskirts = !entry.prop.sky && Math.hypot(at.x, at.z) > beyondLoop;
    const key = `${entry.prop.asset}|${outskirts}`;
    if (!propsByAsset.has(key)) propsByAsset.set(key, { assetId: entry.prop.asset, outskirts, entries: [] });
    propsByAsset.get(key).entries.push(entry);
  }
  for (const { assetId, outskirts, entries } of propsByAsset.values()) {
    requestAsset(assetId, (mod) => {
      let placed = 0;
      for (const { prop, slot, motion } of entries) {
        const size = prop.hung ? { hung: prop.hung } : prop.fit ? prop.fit : prop.height ? { height: prop.height } : { width: prop.width };
        const holder = upgradeSlot(slot, mod, { ...size, params: tinted(prop.params, prop.tint), noShadow: prop.sky });
        if (!holder) continue;
        // Tipped over about its own base (see `lean` in the layout).
        if (prop.lean) holder.rotation.z = prop.lean * DEG;
        findMotionParts(motion, holder);
        placed += 1;
      }
      return placed > 0;
    }, { outskirts });
  }

  // ---------------------------------------------------------------------------------------------
  // The daily touch: today's event on a turntable beside the Starter's Booth (see `daily` in the layout)
  // ---------------------------------------------------------------------------------------------
  {
    const daily = TOWN.daily;
    const shown = daily.events[today.event] || null;
    if (shown) {
      const ex = daily.exhibit;
      const model = daily.models[shown];
      const band = (today.colours && today.colours.wall) || palette.pop;
      const h = ex.plinth.height;
      const r = ex.plinth.radius;
      for (const [top, bottom, tall, y, colour] of [
        [r * 1.08, r * 1.14, h * 0.3, h * 0.15, palette.cream],
        [r, r, h * 0.45, h * 0.525, band],
        [r * 1.1, r * 1.04, h * 0.25, h * 0.875, palette.gold],
      ]) {
        const drum = mesh(new THREE.CylinderGeometry(top, bottom, tall, 20), standard(colour), { receive: true });
        drum.position.set(ex.x, y, ex.z);
        scene.add(drum);
      }
      const slot = new THREE.Group();
      slot.position.set(ex.x, h, ex.z);
      scene.add(slot);
      const motion = watchMotion(slot, { spin: model.spin, turn: ex.turn });
      requestAsset(model.asset, (mod) => {
        const holder = upgradeSlot(slot, mod, { height: model.show, params: model.params });
        findMotionParts(motion, holder);
        return Boolean(holder);
      });
    }
  }


  return {
    tickers,
    assetProgress,
    fitModel,
    buildingSlots,
    propSlots,
    archGroup,
    startOutskirts,
    dispose() {
      clearTimeout(outskirtsTimer);
      if (archTexture) archTexture.dispose();
      if (archBackTexture) archBackTexture.dispose();
    },
  };
}