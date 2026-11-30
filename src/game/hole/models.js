// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// POLYFORK MODELS on the hole: sizing a model to the manifest (`fitModel`), easing props in (`popIn`), every
// obstacle's built-in stand-in and its upgrade to the Polyfork model, and the scenery round the lane, placed
// from the seed before any model arrives so every player sees the same hole.
import { TAU, clamp, lerp } from "./util";
import { OBSTACLE_MODELS, TERRAIN_PROPS, WINDMILL_PLINTH_HEIGHT, resolveParams, sceneryForTheme } from "../asset-manifest";
import { roundedRect } from "../scene-kit";
import { makeBadge } from "./overlay";
import { createSpawnCache } from "../spawn-cache";
import { seasonalParams } from "../seasons";


// `season`: the season the hole's scenery wears (src/game/seasons.js placeSeason for its province, null for its own
// look). Scenery only: the obstacles, the course and everything the ball meets are never touched (rule 4).
export function createModels({ THREE, scene, hole, world, theme, season = null, palette, colorblind, reducedMotion, rng, standard, mesh, flat, decal, canvasTexture, disposeTree, course, capMaterial, ripples, GROUND_Y, PLANTER_H, surfaceAt }) {
  const halfW = hole.width / 2;
  const halfL = hole.length / 2;
  const tickers = []; // (elapsedSeconds, deltaSeconds) => void, run every rendered frame
  const pops = []; // props easing into the scene
  if (ripples.length && !reducedMotion) {
    tickers.push((t) => {
      for (const ripple of ripples) ripple.mesh.position.x = ripple.homeX + Math.sin(t * 0.9 + ripple.phase) * 0.25;
    });
  }

  // Scales a Polyfork model to the manifest's size and rests it on the ground. Returns a holder to position.
  function fitModel(model, spec) {
    if (spec.tilt) model.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    let scale = 1;
    if (spec.height) scale = spec.height / Math.max(size.y, 1e-4);
    else if (spec.width) scale = spec.width / Math.max(size.x, size.z, 1e-4);
    model.scale.setScalar(scale);
    // Assets sit on y=0 by convention; fixtures built at installed height, and anything we tilted, do not.
    if (Math.abs(box.min.y) > 0.02) model.position.y = -box.min.y * scale;
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = false;
      }
    });
    const holder = new THREE.Group();
    holder.add(model);
    holder.userData.height = size.y * scale;
    holder.userData.model = model;
    if (typeof model.userData.tick === "function") {
      const tick = model.userData.tick;
      holder.userData.tick = (t) => tick(t);
    }
    return holder;
  }

  function popIn(object) {
    if (reducedMotion) return;
    object.scale.setScalar(0.001);
    pops.push({ object, t: 0 });
  }

  // ---------------------------------------------------------------------------------------------
  // Obstacles: a built-in stand-in first (instant play, and the offline fallback), then the Polyfork model.
  // ---------------------------------------------------------------------------------------------
  function standIn(type) {
    const g = new THREE.Group();
    if (type === "windmill") {
      const tower = mesh(new THREE.CylinderGeometry(0.42, 0.64, 1.9, 8), standard(palette.cream));
      tower.position.y = 0.95;
      const cap = mesh(new THREE.ConeGeometry(0.56, 0.6, 8), standard(palette.wall));
      cap.position.y = 2.2;
      const sails = new THREE.Group();
      sails.name = "sails";
      sails.position.set(0, 1.55, 0.62);
      const bladeGeometry = new THREE.BoxGeometry(0.2, 1.15, 0.06);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        const blade = mesh(bladeGeometry, standard(palette.accent));
        blade.position.y = 0.66;
        arm.add(blade);
        sails.add(arm);
      }
      g.add(tower, cap, sails);
    } else if (type === "gnome") {
      const body = mesh(new THREE.CapsuleGeometry(0.34, 0.28, 4, 10), standard("#2563eb"));
      body.position.y = 0.5;
      const beard = mesh(new THREE.SphereGeometry(0.26, 10, 8), standard("#ffffff"));
      beard.position.set(0, 0.72, 0.16);
      const hat = mesh(new THREE.ConeGeometry(0.34, 0.7, 10), standard(palette.wall));
      hat.position.y = 1.2;
      g.add(body, beard, hat);
    } else if (type === "flamingo") {
      const body = mesh(new THREE.SphereGeometry(0.48, 12, 10), standard("#ec4899"));
      body.scale.set(1, 0.72, 0.9);
      body.position.y = 0.42;
      const neck = mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.6, 8), standard("#f472b6"));
      neck.position.set(0, 0.86, 0.26);
      const head = mesh(new THREE.SphereGeometry(0.16, 10, 8), standard("#ec4899"));
      head.position.set(0, 1.18, 0.32);
      g.add(body, neck, head);
    } else if (type === "bumper") {
      const cup = mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.6, 12), standard(palette.wall));
      cup.position.y = 0.3;
      const swirl = mesh(new THREE.SphereGeometry(0.5, 12, 8), standard(palette.cream));
      swirl.scale.y = 0.8;
      swirl.position.y = 0.72;
      g.add(cup, swirl);
    } else if (type === "boost") {
      const cup = mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.8, 12), standard(palette.cream));
      cup.position.y = 0.4;
      g.add(cup);
    } else if (type === "molasses") {
      const barrel = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.85, 12), standard("#8c6a4a"));
      barrel.rotation.z = Math.PI / 2;
      barrel.position.y = 0.36;
      g.add(barrel);
    } else {
      const hump = mesh(new THREE.SphereGeometry(0.88, 16, 8, 0, TAU, 0, Math.PI / 2), standard(palette.accent), { receive: true });
      hump.scale.y = 0.32;
      g.add(hump);
    }
    return g;
  }

  const visuals = world.obstacles.map((obs, index) => {
    const spec = OBSTACLE_MODELS[obs.type] || {};
    const root = new THREE.Group();
    root.position.set(obs.x, surfaceAt ? surfaceAt(obs.x, obs.z) : 0, obs.z);
    // A windmill's tunnel runs along its section, as physics has it; a boost pad's arrows and a ramp's arch point down
    // the section, or the way a builder turned them.
    if (obs.type === "windmill" && obs.axis === "x") root.rotation.y = Math.PI / 2;
    if ((obs.type === "boost" || obs.type === "ramp") && obs.facing) root.rotation.y = Math.atan2(-obs.facing.x, -obs.facing.z);
    course.add(root);

    const slot = new THREE.Group();
    if (spec.offset) slot.position.set(spec.offset[0], spec.offset[1], spec.offset[2]);
    if (spec.lift) slot.position.y = spec.lift;
    root.add(slot);

    const visual = {
      obs,
      spec,
      root,
      slot,
      spinNode: null,
      gates: [],
      chevrons: [],
      bonk: 0,
      bonkX: 0,
      bonkZ: 0,
      phase: index * 1.7,
      hop: obs.type === "ramp" ? 0.28 : 0,
      top: 1.2,
    };

    if (obs.type === "windmill") {
      // A plinth with a tunnel through it: the ball rolls under the mill while the shutters are up.
      const stone = standard(palette.wall);
      const sideW = 0.45;
      const tunnelW = 0.9;
      const tunnelH = 0.62;
      const depth = 1.3;
      for (const side of [-1, 1]) {
        const block = mesh(new THREE.BoxGeometry(sideW, WINDMILL_PLINTH_HEIGHT, depth), stone, { receive: true });
        block.position.set(side * (tunnelW / 2 + sideW / 2), WINDMILL_PLINTH_HEIGHT / 2, 0);
        root.add(block);
      }
      const lintel = mesh(new THREE.BoxGeometry(tunnelW, WINDMILL_PLINTH_HEIGHT - tunnelH, depth), stone);
      lintel.position.y = tunnelH + (WINDMILL_PLINTH_HEIGHT - tunnelH) / 2;
      root.add(lintel);
      const slab = mesh(new THREE.BoxGeometry(tunnelW + sideW * 2 + 0.16, 0.1, depth + 0.16), capMaterial);
      slab.position.y = WINDMILL_PLINTH_HEIGHT + 0.03;
      root.add(slab);
      const shutterTexture = canvasTexture(64, 64, (ctx) => {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = palette.ink;
        for (let i = -64; i < 128; i += 32) {
          ctx.beginPath();
          ctx.moveTo(i, 64);
          ctx.lineTo(i + 16, 64);
          ctx.lineTo(i + 80, 0);
          ctx.lineTo(i + 64, 0);
          ctx.closePath();
          ctx.fill();
        }
      });
      const shutterMaterial = new THREE.MeshStandardMaterial({ map: shutterTexture, roughness: 0.7 });
      for (const side of [-1, 1]) {
        // Pivot at the top of the tunnel so the shutter rolls up into the lintel.
        const pivot = new THREE.Group();
        pivot.position.set(0, tunnelH, side * (depth / 2 - 0.05));
        const shutter = mesh(new THREE.BoxGeometry(tunnelW, tunnelH, 0.07), shutterMaterial);
        shutter.position.y = -tunnelH / 2;
        pivot.add(shutter);
        root.add(pivot);
        visual.gates.push(pivot);
      }
      if (reducedMotion) {
        // With the sails drawn still, a lamp over the tunnel says when it is open: green, open; red, shut.
        const lampMaterial = new THREE.MeshStandardMaterial({ color: "#f43f5e", emissive: "#9f1239", roughness: 0.4 });
        const lamp = mesh(new THREE.SphereGeometry(0.22, 18, 14), lampMaterial);
        lamp.position.set(0, WINDMILL_PLINTH_HEIGHT + 0.32, depth / 2 + 0.05);
        root.add(lamp);
        visual.lamp = lampMaterial;
      }
    } else if (obs.type === "boost") {
      const pad = decal(new THREE.ShapeGeometry(roundedRect(THREE, 1.62, 1.62, 0.32)), flat(palette.ink), 0.006, 2);
      const face = decal(new THREE.ShapeGeometry(roundedRect(THREE, 1.44, 1.44, 0.26)), flat("#facc15"), 0.009, 3);
      root.add(pad, face);
      const chevron = new THREE.Shape();
      chevron.moveTo(-0.42, -0.1);
      chevron.lineTo(0, 0.2);
      chevron.lineTo(0.42, -0.1);
      chevron.lineTo(0.42, -0.26);
      chevron.lineTo(0, 0.04);
      chevron.lineTo(-0.42, -0.26);
      chevron.closePath();
      const chevronGeometry = new THREE.ShapeGeometry(chevron);
      // Four chevrons pointing out from the middle (owner, 2026-11-27): a boost pad speeds the ball up whichever way
      // it is going (physics: both speeds times 1.12), so it shows no one way. Shape +Y maps to world -Z once laid
      // flat; rotation.z turns a chevron in the pad's plane.
      const places = [0, 1, 2, 3].map((k) => ({ x: [0, 0.48, 0, -0.48][k], z: [-0.48, 0, 0.48, 0][k], turn: (-k * Math.PI) / 2, size: 0.5 }));
      for (const place of places) {
        const arrow = decal(chevronGeometry, flat(palette.ink, { transparent: true }), 0.012, 4);
        arrow.position.x = place.x;
        arrow.position.z = place.z;
        arrow.rotation.z = place.turn;
        arrow.scale.setScalar(place.size);
        root.add(arrow);
        visual.chevrons.push(arrow);
      }
    } else if (obs.type === "molasses") {
      const blob = (radius, wobble) => {
        const s = new THREE.Shape();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * TAU;
          const r = radius * (1 + wobble * Math.sin(a * 5 + index) + wobble * 0.6 * Math.sin(a * 3 + 1.3));
          if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        return new THREE.ShapeGeometry(s);
      };
      const rim = decal(blob(0.9, 0.07), flat("#fde68a"), 0.006, 2);
      const goo = decal(blob(0.82, 0.07), new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.12, metalness: 0.1 }), 0.009, 3);
      root.add(rim, goo);
    } else if (obs.type === "ramp") {
      const ring = decal(new THREE.RingGeometry(0.9, 1.0, 40), flat(palette.ink, { transparent: true, opacity: 0.5 }), 0.006, 2);
      root.add(ring);
    }

    slot.add(standIn(obs.type));
    visual.spinNode = slot.getObjectByName(spec.spin?.part || "");

    if (colorblind) {
      visual.badge = makeBadge(THREE, obs.type);
      root.add(visual.badge);
    }
    return visual;
  });

  function placeBadge(visual) {
    if (!visual.badge) return;
    const base = visual.obs.isZone ? 1.1 : visual.top + (visual.spec.lift || 0);
    visual.badge.position.set(0, base + 0.55, 0);
  }
  for (const visual of visuals) {
    visual.top = { windmill: 2.5, gnome: 1.5, flamingo: 1.3, bumper: 1.1 }[visual.obs.type] || 1;
    placeBadge(visual);
  }

  // Repeated models are built once and copied (spawn-cache.js).
  const shared = createSpawnCache();
  function upgradeObstacle(visual, mod) {
    const model = shared.spawn(mod, resolveParams(visual.spec.params, palette));
    if (!model) return;
    const holder = fitModel(model, visual.spec);
    disposeTree(visual.slot, { withMaterials: false });
    visual.slot.clear();
    visual.slot.add(holder);
    visual.spinNode = visual.spec.spin ? holder.getObjectByName(visual.spec.spin.part) : null;
    visual.top = holder.userData.height;
    if (visual.obs.type === "ramp") visual.hop = clamp(holder.userData.height * 0.9, 0.12, 0.45);
    if (holder.userData.tick) tickers.push(holder.userData.tick);
    placeBadge(visual);
    popIn(holder);
  }

  // ---------------------------------------------------------------------------------------------
  // Scenery: positions are decided now, from the seed, so every player sees the same province however
  // the network orders the downloads. Models drop in as their modules arrive.
  // ---------------------------------------------------------------------------------------------
  const sceneryPlan = new Map(); // assetId -> placements
  // Where the near and far scenery stands ({ x, z, r }): the hole-in-one crowd keeps clear of it too.
  const sceneryTaken = [];
  {
    const taken = sceneryTaken;
    const free = (x, z, r) => taken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r);
    for (const item of sceneryForTheme(theme.id)) {
      const footprint = (item.height || item.width || 1) * (item.band === "far" ? 0.45 : 0.32);
      for (let i = 0; i < item.count; i++) {
        let spot = null;
        for (let attempt = 0; attempt < 14 && !spot; attempt++) {
          const side = rng() < 0.5 ? -1 : 1;
          let x;
          let y = GROUND_Y;
          let z;
          if (item.band === "near") {
            if (rng() < 0.25) {
              x = (rng() - 0.5) * (hole.width + 5);
              z = -halfL - 1.6 - rng() * 2.6;
            } else {
              x = side * (halfW + 1.3 + rng() * 2.6);
              z = lerp(-halfL - 2.5, halfL - 0.5, rng());
            }
          } else if (item.band === "far") {
            if (rng() < 0.4) {
              x = (rng() - 0.5) * (hole.width + 18);
              z = -halfL - 5.5 - rng() * 8;
            } else {
              x = side * (halfW + 4.6 + rng() * 7);
              z = lerp(-halfL - 8, halfL - 4, rng());
            }
          } else if (item.band === "sky") {
            x = (rng() - 0.5) * 26;
            y = 5.5 + rng() * 5;
            z = -halfL - 6 - rng() * 12;
          } else {
            x = (rng() - 0.5) * 80;
            y = 10 + rng() * 9;
            z = -halfL - 26 - rng() * 22;
          }
          if (item.band === "sky" || item.band === "clouds" || free(x, z, footprint)) spot = { x, y, z };
        }
        if (!spot) continue;
        if (item.band === "near" || item.band === "far") taken.push({ x: spot.x, z: spot.z, r: footprint });
        const list = sceneryPlan.get(item.asset) || [];
        list.push({
          item,
          spot,
          yaw: rng() * TAU,
          size: 0.86 + rng() * 0.28,
          params: { ...(item.params || {}), ...(item.variants ? item.variants[i % item.variants.length] : {}) },
          phase: rng() * TAU,
        });
        sceneryPlan.set(item.asset, list);
      }
    }
  }

  // A shaped hole's garden: the ground its route wraps round (`offCourse`, src/game/routes.js) gets the
  // province's own near scenery, one piece to a plot, so the inside of a turn is planted rather than bare. The
  // set piece's plot is left to its landmark (src/game/engine.js).
  if (hole.offCourse?.length) {
    const garden = sceneryForTheme(theme.id).filter((item) => item.band === "near");
    const setPiece = hole.setPiece;
    const plots = hole.offCourse.filter((spot) => !setPiece || Math.abs(spot.x - setPiece.x) > 0.01 || Math.abs(spot.z - setPiece.z) > 0.01);
    plots.forEach((plot, index) => {
      if (!garden.length) return;
      const item = garden[index % garden.length];
      const list = sceneryPlan.get(item.asset) || [];
      list.push({
        item,
        spot: { x: plot.x + (rng() - 0.5) * plot.w * 0.3, y: GROUND_Y + 0.12, z: plot.z + (rng() - 0.5) * plot.d * 0.3 },
        yaw: rng() * TAU,
        size: 0.8 + rng() * 0.25,
        params: { ...(item.params || {}), ...(item.variants ? item.variants[index % item.variants.length] : {}) },
        phase: rng() * TAU,
      });
      sceneryPlan.set(item.asset, list);
    });
  }

  // Bushes on the planters and a duck or two on each pond, placed from the seed like everything else.
  {
    const plant = (prop, x, y, z, index) => {
      const list = sceneryPlan.get(prop.asset) || [];
      list.push({
        item: { ...prop, band: "course" },
        spot: { x, y, z },
        yaw: rng() * TAU,
        size: 0.85 + rng() * 0.3,
        params: { ...(prop.params || {}), ...(prop.variants ? prop.variants[index % prop.variants.length] : {}) },
        phase: rng() * TAU,
      });
      sceneryPlan.set(prop.asset, list);
    };
    for (const block of hole.blocks || []) {
      // A hero's own planters (its castle walls, a frog's body) carry its model, not plants (src/game/hole/heroes.js).
      if (block.hz) continue;
      const count = Math.max(1, Math.min(5, Math.round((block.w * block.d) / 7)));
      for (let i = 0; i < count; i++) {
        const x = block.x + (rng() - 0.5) * Math.max(0, block.w - 1.3);
        const z = block.z + (rng() - 0.5) * Math.max(0, block.d - 1.3);
        plant(TERRAIN_PROPS.planter, x, PLANTER_H + 0.08, z, i);
      }
    }
    (hole.water || []).forEach((pond, p) => {
      const count = pond.w * pond.d > 9 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const x = pond.x + (rng() - 0.5) * Math.max(0, pond.w - 1.2);
        const z = pond.z + (rng() - 0.5) * Math.max(0, pond.d - 1.2);
        plant(TERRAIN_PROPS.pond, x, 0.02, z, p + i);
      }
    });
  }

  const sceneryRoot = new THREE.Group();
  scene.add(sceneryRoot);
  const sceneryAnchors = []; // every placed prop, so the ones on the ground can be re-seated on terrain

  function spawnScenery(assetId, mod) {
    for (const placement of sceneryPlan.get(assetId) || []) {
      const { item, spot, phase } = placement;
      const model = shared.spawn(mod, seasonalParams(assetId, resolveParams(placement.params, palette), season));
      if (!model) continue;
      const holder = fitModel(model, {
        height: item.height ? item.height * placement.size : undefined,
        width: item.width ? item.width * placement.size : undefined,
      });
      const anchor = new THREE.Group();
      anchor.position.set(spot.x, spot.y, spot.z);
      anchor.rotation.y = placement.yaw;
      anchor.add(holder);
      sceneryRoot.add(anchor);
      sceneryAnchors.push({ anchor, spot, band: item.band });
      if (item.band === "clouds") {
        holder.traverse((node) => {
          if (node.isMesh) node.castShadow = false;
        });
      }

      if (holder.userData.tick) tickers.push(holder.userData.tick);
      if (!reducedMotion) {
        if (item.spin) {
          const node = holder.getObjectByName(item.spin.part);
          if (node) tickers.push((t, dt) => (node.rotation[item.spin.axis] += item.spin.speed * dt));
        }
        if (item.rock) {
          const node = holder.getObjectByName(item.rock.part);
          const amp = THREE.MathUtils.degToRad(item.rock.degrees);
          if (node) tickers.push((t) => (node.rotation[item.rock.axis] = Math.sin(t * item.rock.speed + phase) * amp));
        }
        if (item.bob || item.drift) {
          tickers.push((t) => {
            let x = spot.x;
            let y = spot.y;
            let z = spot.z;
            if (item.bob) y += Math.sin(t * item.bob.speed + phase) * item.bob.amp;
            if (item.drift) {
              x += Math.cos(t * item.drift.speed + phase) * item.drift.radius;
              z += Math.sin(t * item.drift.speed + phase) * item.drift.radius;
            }
            anchor.position.set(x, y, z);
          });
        }
      }
      popIn(holder);
    }
  }

  return { tickers, pops, fitModel, popIn, visuals, upgradeObstacle, sceneryPlan, sceneryAnchors, sceneryTaken, spawnScenery };
}
