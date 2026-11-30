// Companions in the garden (Ministry Permits, docs/rpg-design.md 12.2; docs/companions.md): each one a Polyfork animal
// at companion size, with a stand-in drawn from primitives until its model arrives (kept if the CDN cannot be
// reached). three.js is INJECTED, as everywhere in the engines (cdn.js says why).
//
// Polyfork's animals come rigged but with no clips, so everything here is posed from the named joints: a trot, a
// waddle, a hop, sitting, lying down to sleep, and the tricks the bond teaches. The body plans, the poses and the
// joints themselves are in companion-rig.js, shared with the companion at the citizen's heels in town (follower.js).
//
// What they do: potter about the garden, settle near the citizen, follow at a distance when the citizen walks off,
// sleep at night, come at a gallop when the citizen comes in at the gate, stand still to be cared for, and react: a
// hop and hearts (and for some, a lap of the pond) for something they love, a polite sniff for something they do not.
import { PLANS, PLAN_OF, createPoser, hatLiftFor, headFitFor, isRun, jointAxes, neckFitFor, placeWorn, posesFor, readJoints, walkPaceOf } from "./companion-rig";
import { loadAssetModule, spawnAsset } from "./polyfork";
import { ROSETTE_ASSET, ROSETTE_MIDDLE } from "@/lib/rosette";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, k) => a + (b - a) * k;

// Whether it gallops a lap of the pond for something it loves (the others hop on the spot).
const LAPS = new Set(["dog-base", "rabbit-base", "duck-base", "xoloitzcuintli-1cd7c8", "goat-base", "sheep-base", "herring-gull-base", "deer-base", "alpine-ibex-base", "turbo-snail-6b500c", "mountain-hare-base", "fox-base", "compsognathus-base", "koi-base"]);

// `place(point)` moves a point to the nearest free spot in the garden and `route(from, to)` finds a way there (both from
// the engine, which knows what is placed where); `pond` is the pond's ellipse; `gate` where the citizen comes in.
// `door` is the cottage's front door (where the shelf hangs beside it, for a fantasy companion's teacup).
export function createCompanions({ THREE, scene, kit, reducedMotion = false, isDisposed, place, route, pond, gate, door = null, bounds: given }) {
  // The garden's edges: `west` and `east` across, `z` deep either way (or `x` either way across, for a garden centred
  // on x = 0).
  const bounds = { west: given.west ?? -given.x, east: given.east ?? given.x, z: given.z };
  const { standard, mesh, disposeTree } = kit;
  // Free a tree's geometry and its own materials, never the kit's shared, cached ones (the scene kit's rule: freeing
  // one makes three.js rebuild its shader later; review A11).
  const shared = () => new Set(kit.materials ? kit.materials.values() : []);
  function freeTree(root) {
    const keep = shared();
    disposeTree(root, { withMaterials: false });
    root.traverse((node) => {
      const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
      for (const m of mats) {
        if (keep.has(m)) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  }
  const actors = new Map(); // id -> actor
  const headPoint = new THREE.Vector3();

  // --- Hearts: a few sprites, shared, rising and fading over a companion's head ---
  const heartTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F0457A";
    ctx.beginPath();
    ctx.moveTo(32, 56);
    ctx.bezierCurveTo(6, 38, 2, 20, 16, 12);
    ctx.bezierCurveTo(26, 6, 32, 14, 32, 20);
    ctx.bezierCurveTo(32, 14, 38, 6, 48, 12);
    ctx.bezierCurveTo(62, 20, 58, 38, 32, 56);
    ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const hearts = [];
  function puffHearts(actor, n = 5) {
    if (reducedMotion) n = Math.min(n, 2);
    for (let i = 0; i < n; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture, transparent: true, depthWrite: false }));
      const s = actor.size * (0.16 + Math.random() * 0.1);
      sprite.scale.set(s, s, s);
      sprite.position.set(actor.pos.x + (Math.random() - 0.5) * actor.size * 0.6, (actor.perchY || 0) + actor.size * 0.7, actor.pos.z + (Math.random() - 0.5) * actor.size * 0.4);
      scene.add(sprite);
      hearts.push({ sprite, life: 1.4 + Math.random() * 0.6, age: -i * 0.12, rise: 0.45 + Math.random() * 0.35, drift: (Math.random() - 0.5) * 0.3 });
    }
  }
  function updateHearts(dt) {
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.age += dt;
      if (h.age < 0) {
        h.sprite.visible = false;
        continue;
      }
      h.sprite.visible = true;
      h.sprite.position.y += h.rise * dt;
      h.sprite.position.x += h.drift * dt;
      h.sprite.material.opacity = clamp(1 - h.age / h.life, 0, 1);
      if (h.age >= h.life) {
        scene.remove(h.sprite);
        h.sprite.material.dispose();
        hearts.splice(i, 1);
      }
    }
  }

  // --- Fish food: a pinch of flakes scattered on the water over a swimmer when it is fed (owner, 2026-11-18: the koi
  // eats fish food, drawn as a light effect, never a model). Drawing only; land animals' food is not drawn.
  const flakeTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(16, 16, 12, 8, 0.5, 0, Math.PI * 2);
    ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const FLAKE_COLOURS = ["#E0A85C", "#C9713A", "#EBC98A"];
  const WATER_Y = 0.05;
  const flakes = [];
  function scatterFood(id) {
    const actor = actors.get(id);
    if (!actor || !actor.spec.swim) return;
    const n = reducedMotion ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flakeTexture, color: FLAKE_COLOURS[i % FLAKE_COLOURS.length], transparent: true, depthWrite: false }));
      const s = 0.08 + Math.random() * 0.04;
      sprite.scale.set(s, s, s);
      const a = Math.random() * Math.PI * 2;
      const r = actor.size * (0.25 + Math.random() * 0.55);
      // Under reduced motion the flakes are simply on the water; otherwise they drop from the hand and land.
      const from = reducedMotion ? WATER_Y : 0.45 + Math.random() * 0.25;
      sprite.position.set(actor.pos.x + Math.cos(a) * r, from, actor.pos.z + Math.sin(a) * r);
      scene.add(sprite);
      flakes.push({ sprite, age: reducedMotion ? 0 : -i * 0.05, life: 2.6 + Math.random() * 0.8, fall: 1.1 + Math.random() * 0.4, wobble: Math.random() * 6 });
    }
  }
  function updateFlakes(dt) {
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.age += dt;
      if (f.age < 0) {
        f.sprite.visible = false;
        continue;
      }
      f.sprite.visible = true;
      const p = f.sprite.position;
      if (p.y > WATER_Y) p.y = Math.max(WATER_Y, p.y - f.fall * dt);
      else if (!reducedMotion) p.x += Math.sin(f.age * 2 + f.wobble) * 0.02 * dt;
      // Full until the last second, then gone (eaten, or sunk).
      f.sprite.material.opacity = clamp((f.life - f.age) / 1, 0, 1);
      if (f.age >= f.life) {
        scene.remove(f.sprite);
        f.sprite.material.dispose();
        flakes.splice(i, 1);
      }
    }
  }

  // --- A stand-in: a body, a head, four (or two) legs and a tail, in its colours ---
  function standIn(spec) {
    const g = new THREE.Group();
    const s = spec.size;
    const body = standard(spec.standIn?.body || "#C98B3E");
    const light = standard(spec.standIn?.light || "#F6EEDC");
    // A fish: a long, flattened body and a tail, low in the water.
    if (PLAN_OF[spec.asset] === "swim") {
      const fish = mesh(new THREE.SphereGeometry(0.5, 14, 8), body);
      fish.scale.set(s * 0.32, s * 0.2, s * 0.8);
      fish.position.y = s * 0.06;
      const tail = mesh(new THREE.ConeGeometry(s * 0.14, s * 0.26, 3), light);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, s * 0.06, -s * 0.48);
      g.add(fish, tail);
      return g;
    }
    const bird = ["bird", "biped"].includes(PLAN_OF[spec.asset]);
    const torso = mesh(new THREE.SphereGeometry(0.5, 12, 8), body);
    torso.scale.set(s * (bird ? 0.5 : 0.36), s * (bird ? 0.5 : 0.32), s * (bird ? 0.62 : 0.72));
    torso.position.y = s * (bird ? 0.32 : 0.42);
    const head = mesh(new THREE.SphereGeometry(0.5, 12, 8), bird ? body : light);
    head.scale.setScalar(s * (bird ? 0.28 : 0.3));
    head.position.set(0, s * (bird ? 0.62 : 0.62), s * (bird ? 0.22 : 0.36));
    g.add(torso, head);
    const legs = bird ? [[-0.08, 0], [0.08, 0]] : [[-0.1, 0.22], [0.1, 0.22], [-0.1, -0.22], [0.1, -0.22]];
    for (const [x, z] of legs) {
      const leg = mesh(new THREE.CylinderGeometry(s * 0.035, s * 0.03, s * (bird ? 0.2 : 0.3), 6), bird ? light : body);
      leg.position.set(x * s, s * (bird ? 0.1 : 0.15), z * s);
      g.add(leg);
    }
    return g;
  }

  // The fair's bag: water in clear plastic, knotted at the top with a ribbon. Its fish floats inside (`lift`).
  function fairBag(size) {
    const group = new THREE.Group();
    const r = size * 0.6;
    const clear = new THREE.MeshStandardMaterial({ color: "#E4F3FA", transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0, depthWrite: false });
    const water = new THREE.MeshStandardMaterial({ color: "#8FCDE8", transparent: true, opacity: 0.34, roughness: 0.1, metalness: 0, depthWrite: false });
    const bag = mesh(new THREE.SphereGeometry(r, 24, 16), clear, { cast: false, receive: false });
    bag.scale.set(1, 1.08, 0.82);
    bag.position.y = r * 1.04;
    const inside = mesh(new THREE.SphereGeometry(r * 0.93, 24, 12, 0, TAU, Math.PI * 0.32, Math.PI * 0.68), water, { cast: false, receive: false });
    inside.scale.set(1, 1.08, 0.82);
    inside.position.y = r * 1.04;
    const neck = mesh(new THREE.ConeGeometry(r * 0.22, r * 0.5, 12, 1, true), clear, { cast: false, receive: false });
    neck.rotation.x = Math.PI;
    neck.position.y = r * 2.3;
    const knot = mesh(new THREE.TorusGeometry(r * 0.09, r * 0.035, 8, 16), standard("#CC2A5C"));
    knot.position.y = r * 2.1;
    knot.rotation.x = Math.PI / 2;
    const shadow = mesh(new THREE.CircleGeometry(r * 0.75, 20), new THREE.MeshBasicMaterial({ color: "#1F1B4D", transparent: true, opacity: 0.12, depthWrite: false }), { cast: false, receive: false });
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    group.add(shadow, inside, bag, neck, knot);
    return { group, lift: r * 0.8 };
  }

  function makeActor(spec) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const stand = standIn(spec);
    body.add(stand);
    scene.add(root);
    const actor = {
      spec,
      id: spec.id,
      size: spec.size,
      plan: PLAN_OF[spec.asset] || "quad",
      root,
      body,
      stand,
      model: null,
      joints: new Map(), // name -> { node, rest, axis }
      pos: { x: spec.x ?? 0, z: spec.z ?? 0 },
      heading: spec.heading ?? 0,
      path: [],
      pace: 0, // metres a second it is moving now
      phase: 0,
      // What it is doing: "potter" (idle and wandering), "stay" (held still: offered, or being cared for), "come"
      // (to the gate), "lap" (round the pond), "sleep".
      doing: "potter",
      pose: null, // a held pose: "sit", "lie", "sleep", ...
      flash: null, // a pose for a moment: { name, left }
      hop: 0, // seconds left of a hop
      hops: 0, // hops still to come
      wait: 2 + Math.random() * 4, // seconds before it next wanders
      look: 0, // a little head turn, wandering
      weights: {}, // joint -> degrees, eased toward the pose
      bodyNow: { y: 0, pitch: 0, z: 0 },
      gone: false,
    };
    // A gentle routine (milestone 6): at its favourite time it is waiting by the gate, sitting, looking at it.
    if (spec.inTime && gate && spec.x === undefined) {
      actor.pos = { x: gate.x + 0.7, z: gate.z - 1.3 };
      actor.heading = Math.atan2(gate.x - actor.pos.x, gate.z - actor.pos.z);
      actor.pose = "sit";
      actor.waiting = true;
    }
    // The stag starts in its ring.
    if (spec.ring && fairy && spec.x === undefined && !actor.waiting) actor.pos = { x: fairy.at.x, z: fairy.at.z };
    // A swimmer starts in the pond, wherever it was told to stand (its offer's place, or the gate in its time).
    if (spec.swim) {
      actor.pos = spec.x === undefined && !actor.waiting ? inPond({ x: pond.x + (Math.random() - 0.5) * pond.rx, z: pond.z + (Math.random() - 0.5) * pond.rz }) : inPond(actor.pos);
      actor.waiting = false;
      actor.pose = null;
    }
    // Offered on the lawn, a swimmer waits in a fair's knotted bag of water (the mockup of 2026-11-16).
    if (spec.bag) {
      actor.bag = fairBag(spec.size);
      root.add(actor.bag.group);
    }
    root.position.set(actor.pos.x, 0, actor.pos.z);
    root.rotation.y = actor.heading;
    actors.set(spec.id, actor);
    dressActor(actor);
    loadModel(actor);
    return actor;
  }

  function loadModel(actor) {
    loadAssetModule(actor.spec.asset)
      .then((mod) => {
        if (!mod || actor.gone || isDisposed()) return;
        const model = spawnAsset(mod, actor.spec.params || {});
        if (!model) return;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        model.scale.setScalar(actor.size / Math.max(0.05, size.x, size.z));
        model.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = false;
          }
        });
        actor.joints = readJoints(THREE, model, mod);
        actor.neckFit = neckFitFor(THREE, model, actor.spec.asset);
        actor.headFit = headFitFor(THREE, model, actor.spec.asset);
        actor.body.remove(actor.stand);
        freeTree(actor.stand);
        actor.stand = null;
        actor.body.add(model);
        actor.model = model;
        dressActor(actor);
      })
      .catch(() => {
        // The stand-in stays.
      });
  }

  // --- What it wears (Ministry Permits milestone 6, step 6.15): small things from primitives, on its named joints
  // (or the stand-in's head), never better or worse. `spec.worn`: [{ slot: "neck" | "head", accessory, colours }].
  // `neck`: the neck's half width and half depth where the collar goes, in the garden's metres, when the model's neck
  // was measured (neckFitFor in companion-rig.js); without it, a ring the size of a companion of its size.
  function wornPiece(item, size, neck = null) {
    const g = new THREE.Group();
    const [a = "#E04B5A", b = "#FFFFFF"] = item.colours || [];
    if (item.slot === "head") {
      if (item.accessory === "feathered") {
        // The feathered hat: a rounded crown, a narrow brim and a feather at the side.
        const brim = mesh(new THREE.CylinderGeometry(size * 0.13, size * 0.13, size * 0.015, 18), standard(a));
        const crown = mesh(new THREE.SphereGeometry(size * 0.085, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(a));
        crown.scale.y = 1.25;
        const band = mesh(new THREE.CylinderGeometry(size * 0.088, size * 0.088, size * 0.02, 14), standard(b));
        band.position.y = size * 0.015;
        const feather = mesh(new THREE.ConeGeometry(size * 0.012, size * 0.09, 6), standard(b));
        feather.position.set(size * 0.09, size * 0.05, 0);
        feather.rotation.z = -0.35;
        g.add(brim, crown, band, feather);
      } else {
        // The straw hat: a boater.
        const brim = mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.16, size * 0.015, 18), standard(a));
        const crown = mesh(new THREE.CylinderGeometry(size * 0.08, size * 0.09, size * 0.08, 14), standard(a));
        crown.position.y = size * 0.045;
        const band = mesh(new THREE.CylinderGeometry(size * 0.091, size * 0.091, size * 0.02, 14), standard(b));
        band.position.y = size * 0.02;
        g.add(brim, crown, band);
      }
      upgradeWorn(g, item, size);
      return g;
    }
    const tube = size * (item.accessory === "scarf" ? 0.035 : 0.022);
    const inner = neck ? Math.max(neck.rx, neck.rz) : size * 0.09;
    const ring = mesh(new THREE.TorusGeometry(inner + tube * 0.8, tube, 8, 20), standard(a));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const front = (geometry, colour, y = 0) => {
      const m = mesh(geometry, standard(colour));
      m.position.set(0, y, inner + tube * 0.8);
      m.userData.front = true;
      g.add(m);
    };
    if (item.accessory === "bell") front(new THREE.SphereGeometry(size * 0.03, 10, 8), "#E5B93A", -size * 0.03);
    else if (item.accessory === "bow") front(new THREE.BoxGeometry(size * 0.12, size * 0.05, size * 0.02), b);
    else if (item.accessory === "rosette") front(new THREE.CylinderGeometry(size * 0.045, size * 0.045, size * 0.012, 14).rotateX(Math.PI / 2), b);
    else if (item.accessory === "scarf") front(new THREE.BoxGeometry(size * 0.05, size * 0.12, size * 0.02), b, -size * 0.06);
    else front(new THREE.ConeGeometry(size * 0.06, size * 0.08, 3).rotateX(Math.PI), b, -size * 0.03);
    g.userData.inner = inner;
    upgradeWorn(g, item, size, neck);
    return g;
  }
  // The owner's own wear (models/props/companion-wear.mjs, 2026-11-20) in place of the primitives above, when it arrives:
  // the bandana, the bow, the bell collar, both hats and the Freedom scarf (in its province's colours, 2026-11-22); and
  // the rival's rosette, the show's own rosette (models/props/prize-rosette.mjs, pinned) made small. Sized to the neck it
  // goes round (or the primitives' own measures), in the same two colours; the primitives stay if the model cannot load.
  const WEAR_ASSET = "own-companion-wear";
  // Batch 2 (2026-11-23): the daisy chain, bow tie, luggage tag and satchel go round the neck like the bandana; the bobble
  // hat, sports cap, goggles and party hat are made to the hats' 0.08 m.
  const WEAR_KIND = { bandana: "bandana", bow: "bow", bell: "bell-collar", hat: "straw-boater", feathered: "little-hat", scarf: "scarf", rosette: "rosette", daisies: "daisy-chain", bowtie: "bow-tie", tag: "luggage-tag", satchel: "satchel", bobble: "bobble-hat", cap: "sports-cap", goggles: "goggles", partyhat: "party-hat" };
  const HATS = new Set(["straw-boater", "little-hat", "bobble-hat", "sports-cap", "goggles", "party-hat"]);
  const ROUND_NECK = new Set(["bandana", "bell-collar", "scarf", "daisy-chain", "bow-tie", "luggage-tag", "satchel"]);
  // Pinned at the front of the band (it keeps its band, like the bow): its disc 0.19 across (src/lib/rosette.js).
  const ROSETTE_DISC = 0.19;
  function upgradeWorn(g, item, size, neck = null) {
    const kind = WEAR_KIND[item.accessory];
    if (!kind) return;
    const [a, b] = item.colours || [];
    loadAssetModule(kind === "rosette" ? ROSETTE_ASSET : WEAR_ASSET).then((mod) => {
      if (!mod || !g.parent || g.userData.freed || isDisposed()) return;
      let top = g;
      while (top.parent) top = top.parent;
      if (top !== scene) return; // its companion has left the garden
      // The collar's inside on the neck: measured, or as before for one not measured.
      const wanted = neck ? Math.max(neck.rx, neck.rz) * 1.03 : size * 0.11;
      const radius = Math.min(0.14, Math.max(0.03, wanted));
      const model =
        kind === "rosette"
          ? spawnAsset(mod, { form: "pinned", ...(b ? { ring: b, outer: b, tails: b } : {}), button: "#E5B93A" })
          : spawnAsset(mod, { kind, ...(ROUND_NECK.has(kind) ? { radius } : {}), ...(a ? { main: a } : {}), ...(b ? { detail: b } : {}) });
      if (!model) return;
      // The bow and the rosette are on the ring (it keeps its band, in the first colour); the rest replace the whole piece.
      for (const child of [...g.children]) {
        if ((kind === "bow" || kind === "rosette") && !child.userData.front) continue;
        child.geometry?.dispose();
        child.removeFromParent();
      }
      if (HATS.has(kind)) model.scale.setScalar((size * 0.32) / 0.08);
      else if (kind === "bow") {
        // Just proud of the band, so it shows on a furry chest.
        model.scale.setScalar(size / 0.6);
        model.position.set(0, 0, (g.userData.inner ?? size * 0.09) + size * 0.05);
      } else if (kind === "rosette") {
        const scale = (size * 0.13) / ROSETTE_DISC;
        model.scale.setScalar(scale);
        model.position.set(0, -ROSETTE_MIDDLE * scale, (g.userData.inner ?? size * 0.09) + size * 0.04);
      } else model.scale.setScalar(wanted / radius);
      model.userData.ownMaterials = true;
      model.name = "worn-model";
      g.add(model);
    });
  }
  function dressActor(actor) {
    for (const piece of actor.worn || []) {
      piece.parent?.remove(piece);
      piece.userData.freed = true;
      for (const child of piece.children) child.userData.freed = true;
      freeTree(piece);
    }
    actor.worn = [];
    for (const item of Array.isArray(actor.spec.worn) ? actor.spec.worn : []) {
      const joint = actor.model && actor.joints.get(item.slot === "head" ? "Head" : "Neck");
      // A model with nothing for the slot to hold on to (a crab's head, a frog's neck) wears nothing there, rather than
      // a piece floating where the stand-in's head was.
      if (actor.model && !joint) continue;
      // Sized in the garden's metres, whatever the model's own scale (placeWorn in companion-rig.js).
      const axes = joint ? jointAxes(THREE, joint.node) : null;
      const fit = item.slot === "neck" && joint ? actor.neckFit : null;
      // A collar on a neck wider than it is deep (or deeper than wide) is an oval (a tipped collar always is), never too flat.
      const neck = fit ? { rx: fit.rx * axes.x, rz: fit.rz * axes.z } : null;
      const piece = wornPiece(item, actor.size, neck);
      if (joint) {
        const holder = placeWorn(THREE, piece, { slot: item.slot, node: joint.node, neckFit: fit, headFit: item.slot === "head" ? actor.headFit : null, size: actor.size, lift: hatLiftFor(actor.spec.asset) });
        joint.node.add(holder);
        actor.worn.push(holder);
        continue;
      } else {
        // The stand-in: at its head (src above: the head sphere sits at 0.62 of its size, forward 0.36).
        piece.position.set(
          0,
          actor.size * (item.slot === "head" ? 0.76 : 0.5),
          actor.size * (item.slot === "head" ? 0.36 : 0.28),
        );
        actor.body.add(piece);
      }
      actor.worn.push(piece);
    }
  }

  function dropActor(actor) {
    actor.gone = true;
    scene.remove(actor.root);
    freeTree(actor.root);
    actors.delete(actor.id);
  }

  // The companions to show: [{ id, asset, params, size, standIn, x?, z?, heading? }]. Those already in stay where they
  // are; new ones arrive where they are put (or by the cottage door).
  // --- The travelling crate (Ministry Permits milestone 6, step 6.10): a Provincial companion waits in it at the gate
  // until the player taps it (the screen opens the certificate). Polyfork's slatted wooden crate (its lid a slide), drawn
  // from primitives until it arrives; its lid lifted once opened, humming with a small sway. It comes in the list as `{ id: "crate", crate: true, open }`;
  // tapping it reports the id "crate", as a companion would.
  let crate = null;
  const CRATE_ASSET = "wooden-crate-b9c96a";
  // How far the model's lid lifts when opened (its rig's whole slide).
  const CRATE_LIFT = 0.28;
  function setCrate(spec) {
    if (!spec || !gate) {
      if (crate) {
        scene.remove(crate.group);
        crate.group.traverse((node) => {
          if (node.userData.ownMaterials) node.traverse((part) => part.material?.dispose?.());
        });
        disposeTree(crate.group, { withMaterials: false });
        crate = null;
      }
      return;
    }
    if (!crate) {
      const group = new THREE.Group();
      const wood = standard("#B98A55");
      const slat = standard("#8E6236");
      const box = mesh(new THREE.BoxGeometry(0.7, 0.5, 0.55), wood);
      box.position.y = 0.25;
      group.add(box);
      for (const y of [0.08, 0.42]) {
        const band = mesh(new THREE.BoxGeometry(0.72, 0.06, 0.57), slat);
        band.position.y = y;
        group.add(band);
      }
      // Air holes on the front.
      for (const x of [-0.2, 0, 0.2]) {
        const hole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10).rotateX(Math.PI / 2), standard("#2A1E14"));
        hole.position.set(x, 0.3, 0.28);
        group.add(hole);
      }
      const lid = new THREE.Group();
      const top = mesh(new THREE.BoxGeometry(0.74, 0.05, 0.59), slat);
      top.position.set(0, 0, 0.295);
      lid.add(top);
      lid.position.set(0, 0.5, -0.295);
      group.add(lid);
      group.position.set(gate.x - 0.9, 0, gate.z - 1.1);
      group.rotation.y = Math.PI * 0.1;
      scene.add(group);
      crate = { group, lid, t: 0, modelLid: null };
      const made = crate;
      loadAssetModule(CRATE_ASSET).then((mod) => {
        if (!mod || crate !== made || isDisposed()) return;
        const model = spawnAsset(mod, {});
        const modelLid = model?.getObjectByName("lid");
        if (!model || !modelLid) return;
        for (const child of [...group.children]) {
          child.traverse((node) => node.geometry?.dispose());
          child.removeFromParent();
        }
        // The primitive crate's size: 0.7 wide (the model is 0.9).
        model.scale.setScalar(0.7 / 0.9);
        model.traverse((node) => {
          if (node.isMesh) node.castShadow = true;
        });
        model.userData.ownMaterials = true;
        group.add(model);
        made.modelLid = modelLid;
      });
    }
    crate.open = Boolean(spec.open);
  }
  function updateCrate(dt) {
    if (!crate) return;
    crate.t += dt;
    if (crate.modelLid) crate.modelLid.position.y += ((crate.open ? CRATE_LIFT : 0) - crate.modelLid.position.y) * Math.min(1, dt * 6);
    else crate.lid.rotation.x += ((crate.open ? -1.9 : 0) - crate.lid.rotation.x) * Math.min(1, dt * 6);
    // Humming: a small sway while closed.
    crate.group.rotation.z = !crate.open && !reducedMotion ? Math.sin(crate.t * 9) * 0.02 * (Math.sin(crate.t * 0.8) > 0.4 ? 1 : 0) : 0;
  }
  function crateUnder(clientX, clientY, rect, camera) {
    if (!crate) return false;
    headPoint.set(crate.group.position.x, 0.3, crate.group.position.z).project(camera);
    if (headPoint.z < -1 || headPoint.z > 1) return false;
    const x = rect.left + (headPoint.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-headPoint.y * 0.5 + 0.5) * rect.height;
    return Math.hypot(x - clientX, (y - clientY) * 0.8) < 60;
  }

  // --- The shelf by the cottage door (Ministry Permits milestone 6, step 6.10; the owner chose it on 2026-11-16): a
  // fantasy companion is found asleep in a teacup on it, under the eave, and stays there. A board on two brackets, and a
  // cup on its saucer for each companion perched: the owner's own teacup (models/props/teacup.mjs, 2026-11-20), drawn
  // from primitives until it arrives (`perch`:
  // 0 to 5 along the shelf: the four dragonlings, and room for two more). A perched companion keeps to its cup: it does
  // not wander, come or run laps.
  // Its left end beside the door frame; it grows to the right as cups are added, never over the door.
  const SHELF = door ? { left: door.x + 0.8, z: door.z - 0.45, y: 1.4 } : null;
  const CUP_STEP = 0.4;
  // Four dragonlings, and room for two more: two devices that each adopted the same one before they joined keep both
  // (review A6), and each still gets a cup of its own.
  const MAX_CUPS = 6;
  let shelf = null; // { group, cups }
  const TEACUP_ASSET = "own-teacup";
  const shelfWidth = (count) => count * CUP_STEP + 0.3;
  const shelfX = (count) => SHELF.left + shelfWidth(count) / 2;
  function seatOf(n) {
    const count = shelf?.cups || 1;
    // On the cup's inner floor (the teacup model's `seat`, 0.04 up; the understudy's floor matches).
    return { x: shelfX(count) + (n - (count - 1) / 2) * CUP_STEP, z: SHELF.z + 0.02, y: SHELF.y + 0.04 };
  }
  function setShelf(count) {
    if (shelf && shelf.cups === count) return;
    if (shelf) {
      scene.remove(shelf.group);
      // The teacup models' own material goes with them (the understudies' are the kit's, kept).
      shelf.group.traverse((node) => {
        if (node.userData.ownMaterials) node.traverse((part) => part.material?.dispose?.());
      });
      disposeTree(shelf.group, { withMaterials: false });
      shelf = null;
    }
    if (!count || !SHELF) return;
    const group = new THREE.Group();
    const wood = standard("#8E6236");
    const width = shelfWidth(count);
    const board = mesh(new THREE.BoxGeometry(width, 0.045, 0.3), wood);
    board.position.y = -0.0225;
    group.add(board);
    for (const x of [-width / 2 + 0.12, width / 2 - 0.12]) {
      const bracket = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.22), wood);
      bracket.position.set(x, -0.14, -0.04);
      group.add(bracket);
    }
    const china = standard("#FFFFFF");
    const gilt = standard("#FFC533");
    const band = standard("#E5DCFF");
    const inside = standard("#E8E1CE");
    for (let n = 0; n < count; n++) {
      const cup = new THREE.Group();
      cup.userData.cup = true;
      const saucer = mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.02, 20), china);
      saucer.position.y = 0.01;
      const body = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.07, 0), new THREE.Vector2(0.1, 0.03), new THREE.Vector2(0.12, 0.09), new THREE.Vector2(0.13, 0.13)], 20), china);
      body.position.y = 0.02;
      const floor = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.005, 20), inside);
      floor.position.y = 0.04;
      const rim = mesh(new THREE.TorusGeometry(0.13, 0.008, 6, 24).rotateX(Math.PI / 2), gilt);
      rim.position.y = 0.15;
      const stripe = mesh(new THREE.CylinderGeometry(0.117, 0.108, 0.025, 20, 1, true), band);
      stripe.position.y = 0.075;
      const handle = mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 12), china);
      handle.position.set(0.135, 0.09, 0);
      cup.add(saucer, body, floor, rim, stripe, handle);
      cup.position.set((n - (count - 1) / 2) * CUP_STEP, 0, 0.02);
      group.add(cup);
    }
    group.position.set(shelfX(count), SHELF.y, SHELF.z);
    scene.add(group);
    shelf = { group, cups: count };
    // Each cup's understudy swapped for the teacup model when it arrives (kept if it cannot load).
    loadAssetModule(TEACUP_ASSET).then((mod) => {
      if (!mod || !shelf || shelf.group !== group || isDisposed()) return;
      for (const cup of group.children.filter((node) => node.userData.cup)) {
        const model = spawnAsset(mod, { colorway: "lilac" });
        if (!model) continue;
        for (const child of [...cup.children]) {
          child.geometry?.dispose();
          child.removeFromParent();
        }
        model.traverse((node) => {
          if (node.isMesh) node.castShadow = true;
        });
        model.userData.ownMaterials = true;
        cup.add(model);
      }
    });
  }

  // --- The fairy ring (the spectral stag, step 6.10) ---
  // Its home: a ring of glowing bonnet mushrooms on a free patch of the lawn, found anew whenever it is drawn, so a piece
  // set down in Arrange never sits on it. From dusk to dawn the mushrooms glow and a soft light rises from the ring.
  const RING_ASSET = "glowing-bonnet-mushroom-13f518";
  const RING_AT = { x: -2.1, z: 1.8 };
  const RING_R = 0.62;
  const RING_LIGHT = "#A8F6FF";
  let fairy = null; // { group, at, light, lit, glow: [{ material, base }] }
  function setRing(on) {
    if (!on) {
      if (fairy) {
        scene.remove(fairy.group);
        freeTree(fairy.group);
        fairy = null;
      }
      return;
    }
    if (fairy) return;
    const at = place(RING_AT) || RING_AT;
    const group = new THREE.Group();
    group.position.set(at.x, 0, at.z);
    // In the scene only while the ring is lit, so by day it costs nothing (review A11).
    const light = new THREE.PointLight(RING_LIGHT, 0, 2.6, 1.6);
    light.position.set(0, 0.35, 0);
    fairy = { group, at: { x: at.x, z: at.z }, light, lit: 0, glow: [] };
    const STAGES = ["bell", "young", "open"];
    const spots = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU + (i % 2 ? 0.12 : -0.08);
      const r = RING_R * (0.92 + (i % 3) * 0.06);
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 0.3 + ((i * 7) % 5) * 0.04, stage: STAGES[i % 3], turn: a * 2.3 };
    });
    // Drawn from primitives at once, then each swapped for the real mushroom when it arrives.
    const capMat = standard("#EDE8EF");
    const stemMat = standard("#EDEBE7");
    for (const spot of spots) {
      const one = new THREE.Group();
      one.position.set(spot.x, 0, spot.z);
      one.rotation.y = spot.turn;
      const stem = mesh(new THREE.CylinderGeometry(0.008, 0.012, spot.h * 0.8, 6), stemMat, { cast: false });
      stem.position.y = spot.h * 0.4;
      const cap = mesh(new THREE.SphereGeometry(spot.h * 0.22, 10, 6, 0, TAU, 0, Math.PI / 2), capMat, { cast: false });
      cap.position.y = spot.h * 0.76;
      one.add(stem, cap);
      group.add(one);
      loadAssetModule(RING_ASSET)
        .then((mod) => {
          if (!mod || !fairy || fairy.group !== group || isDisposed()) return;
          const model = spawnAsset(mod, { stage: spot.stage, glow: "on", bend: 0.15 + (spot.turn % 0.4), stalk: 0.85 + (spot.h - 0.3) });
          if (!model) return;
          // Its own lights reach metres at its own scale: the ring's one light stands in for them all.
          const own = [];
          model.traverse((o) => {
            if (o.isLight) own.push(o);
            const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
            for (const m of mats) if (m.emissive && m.emissiveIntensity > 0) fairy.glow.push({ material: m, base: m.emissiveIntensity });
          });
          own.forEach((l) => l.parent?.remove(l));
          const box = new THREE.Box3().setFromObject(model);
          const tall = Math.max(0.05, box.max.y - box.min.y);
          model.scale.setScalar(spot.h / tall);
          for (const child of [...one.children]) one.remove(child);
          one.add(model);
          lightRing(fairy.lit);
        })
        .catch(() => {});
    }
    scene.add(group);
  }
  // How lit the ring is, 0 (day) to 1 (dusk to dawn).
  function lightRing(k) {
    if (!fairy) return;
    fairy.lit = k;
    fairy.light.intensity = k * 1.4;
    if (k > 0.001 && !fairy.light.parent) fairy.group.add(fairy.light);
    else if (k <= 0.001 && fairy.light.parent) fairy.group.remove(fairy.light);
    for (const g of fairy.glow) g.material.emissiveIntensity = g.base * k;
  }

  function set(all) {
    setCrate((all || []).find((spec) => spec?.crate));
    setRing((all || []).some((spec) => spec?.ring));
    const list = (all || []).filter((spec) => !spec?.crate);
    setShelf(Math.min(MAX_CUPS, list.filter((spec) => Number.isInteger(spec?.perch)).length));
    const wanted = new Map((list || []).map((spec) => [spec.id, spec]));
    for (const actor of [...actors.values()]) {
      const spec = wanted.get(actor.id);
      if (!spec || spec.asset !== actor.spec.asset || JSON.stringify(spec.params || {}) !== JSON.stringify(actor.spec.params || {})) dropActor(actor);
    }
    for (const spec of wanted.values()) {
      const actor = actors.get(spec.id);
      if (!actor) makeActor(spec);
      // A gentle routine's flags change from day to day, and what it wears can change (milestone 6): the companion
      // stays where it is.
      else {
        const dressed = JSON.stringify(actor.spec.worn || []) !== JSON.stringify(spec.worn || []);
        actor.spec = { ...actor.spec, inTime: Boolean(spec.inTime), settled: Boolean(spec.settled), worn: spec.worn, perch: spec.perch };
        if (dressed) dressActor(actor);
      }
    }
  }

  // --- Moving about ---
  function goTo(actor, to, pace) {
    if (actor.spec.swim) {
      actor.path = [inPond(to)];
      actor.pace = pace;
      return true;
    }
    const free = place(to);
    if (!free) return false;
    const way = route(actor.pos, free) || [free];
    actor.path = way.map((p) => ({ x: p.x, z: p.z }));
    actor.pace = pace;
    return true;
  }
  function walkPace(actor) {
    return walkPaceOf(actor.plan, actor.size);
  }
  function runPace(actor) {
    return actor.size * (actor.plan === "bird" ? 2.2 : 4.2);
  }

  // A spot near the citizen, a little to one side, facing them.
  function besideCitizen(citizen, actor, distance = 1.0) {
    const side = actor.id.charCodeAt(actor.id.length - 1) % 2 ? 1 : -1;
    const toward = Math.atan2(actor.pos.x - citizen.x, actor.pos.z - citizen.z);
    const a = Number.isFinite(toward) ? toward + side * 0.5 : side * 0.8;
    return { x: citizen.x + Math.sin(a) * distance, z: citizen.z + Math.cos(a) * distance };
  }

  // A swimmer keeps to the water (the koi, step 6.10): any point it is sent to becomes the nearest point in the pond, a
  // little inside the stones, so following, coming to the gate or to be cared for all bring it to the near edge.
  const SWIM_EDGE = 0.78;
  function inPond(to) {
    const u = (to.x - pond.x) / pond.rx;
    const v = (to.z - pond.z) / pond.rz;
    const r = Math.hypot(u, v);
    if (r <= SWIM_EDGE) return { x: to.x, z: to.z };
    return { x: pond.x + (u / r) * SWIM_EDGE * pond.rx, z: pond.z + (v / r) * SWIM_EDGE * pond.rz };
  }
  // How high a swimmer's root sits: just under the water's face, so its back shows and the rest is hidden.
  const SWIM_Y = -0.035;

  // A point round the pond, for a lap: eight points on an ellipse a little outside the stones (a swimmer's, inside).
  function pondLap(actor) {
    if (actor.spec.swim) {
      const start = Math.atan2((actor.pos.z - pond.z) / pond.rz, (actor.pos.x - pond.x) / pond.rx);
      return Array.from({ length: 9 }, (_, i) => {
        const a = start + (i / 8) * TAU;
        return { x: pond.x + Math.cos(a) * pond.rx * 0.55, z: pond.z + Math.sin(a) * pond.rz * 0.55 };
      });
    }
    const start = Math.atan2((actor.pos.z - pond.z) / pond.rz, (actor.pos.x - pond.x) / pond.rx);
    const out = [];
    for (let i = 1; i <= 9; i++) {
      const a = start + (i / 8) * TAU;
      out.push({ x: pond.x + Math.cos(a) * (pond.rx + 0.75), z: pond.z + Math.sin(a) * (pond.rz + 0.7) });
    }
    return out.filter((p) => p.x > bounds.west + 0.3 && p.x < bounds.east - 0.3 && Math.abs(p.z) < bounds.z - 0.3);
  }

  // --- Commands ---

  // Hold still where it is ("stay"), facing a point; or let it potter again (null).
  function hold(id, face = null, pose = null) {
    const actor = actors.get(id);
    if (!actor) return;
    if (face) {
      actor.doing = "stay";
      actor.path = [];
      actor.pace = 0;
      actor.face = face;
      actor.pose = pose;
    } else {
      actor.doing = "potter";
      actor.face = null;
      actor.pose = null;
      actor.wait = 1.5;
    }
  }

  // Come and stand by the citizen to be cared for (the screen holds it there until care is done).
  function comeFor(id, citizen) {
    const actor = actors.get(id);
    if (!actor) return;
    actor.doing = "stay";
    actor.pose = null;
    actor.face = { x: citizen.x, z: citizen.z };
    // In front of the citizen and to one side, toward the camera (which looks from the lane, +z), so neither hides
    // the other.
    const side = actor.pos.x >= citizen.x ? 1 : -1;
    goTo(actor, { x: citizen.x + side * (0.55 + actor.size * 0.45), z: citizen.z + 0.45 }, walkPace(actor) * 1.4);
  }

  // A reaction: "loved" (hearts, hops, and for some a lap of the pond), "polite" (a sniff), "glad" (hearts and a hop),
  // or a trick by name (sit, sitPretty, spin, bow).
  function react(id, how) {
    const actor = actors.get(id);
    if (!actor) return;
    if (how === "loved") {
      puffHearts(actor, actor.spec.inTime ? 8 : 6);
      actor.hops = 2;
      actor.flash = { name: "happy", left: 2.4 };
      if (!reducedMotion && LAPS.has(actor.spec.asset)) {
        actor.lapAfter = { back: { ...actor.pos }, face: actor.face, pose: actor.pose };
        actor.lapDelay = 0.9;
      }
    } else if (how === "glad") {
      // In its favourite time its reaction is a little bigger (a gentle routine).
      puffHearts(actor, actor.spec.inTime ? 6 : 4);
      actor.hops = 1;
      actor.flash = { name: "happy", left: 2 };
    } else if (how === "polite") {
      actor.flash = { name: "sniff", left: 1.8 };
    } else if (how === "spin") {
      actor.spin = reducedMotion ? 0 : 1.1;
      actor.flash = { name: "happy", left: 1.4 };
    } else if (posesFor(actor.spec.asset, actor.plan)[how]) {
      actor.flash = { name: how, left: 2.8 };
      if (how === "sitPretty" || how === "bow") puffHearts(actor, 2);
    }
  }

  // Heard the gate: come at a gallop to meet the citizen there, then hearts. `warmth` (docs/home.md 6.2: more excitedly
  // the longer they have been away, never less): 0 back the same day or the next, 1 after a few days, 2 after a week
  // or more. The welcome only ever grows with it.
  function welcome(actor) {
    const warmth = actor.greetWarmth || 0;
    actor.greetWarmth = 0;
    react(actor.id, warmth >= 1 ? "loved" : "glad");
    if (warmth >= 2) puffHearts(actor, 4);
  }
  function greet(id, warmth = 0) {
    const actor = actors.get(id);
    if (!actor) return;
    actor.greetWarmth = Math.max(0, Math.min(2, Math.floor(Number(warmth) || 0)));
    // Waiting by the gate already: up at once, a little gladder.
    if (actor.waiting) {
      actor.waiting = false;
      actor.pose = null;
      actor.wait = 4;
      welcome(actor);
      puffHearts(actor, 2);
      return;
    }
    actor.doing = "come";
    actor.pose = null;
    goTo(actor, { x: gate.x + 0.7, z: gate.z - 1.3 }, reducedMotion ? walkPace(actor) : runPace(actor));
  }

  // --- Each frame ---
  const poser = createPoser(THREE);
  const setJoint = (actor, name, degrees) => poser.turn(actor.joints, name, degrees);

  function update(dt, { citizen, night = false, dusk = night } = {}) {
    updateHearts(dt);
    updateFlakes(dt);
    updateCrate(dt);
    if (fairy) {
      const goal = dusk ? 1 : 0;
      if (Math.abs(fairy.lit - goal) > 0.001) lightRing(reducedMotion ? goal : fairy.lit + (goal - fairy.lit) * Math.min(1, dt * 0.8));
    }
    for (const actor of actors.values()) step(actor, dt, citizen, night, dusk);
  }

  function step(actor, dt, citizen, night, dusk = night) {
    // The stag keeps the night hours: it does not sleep then. By day it keeps to its ring, standing quietly (it still
    // comes when called to be cared for, and goes back after); from dusk it walks the garden.
    let inRing = false;
    if (actor.spec.ring && fairy) {
      night = false;
      if (!dusk && actor.doing === "potter" && !actor.waiting) {
        inRing = true;
        const d = Math.hypot(actor.pos.x - fairy.at.x, actor.pos.z - fairy.at.z);
        if (d > 0.25 && !actor.path.length) goTo(actor, fairy.at, walkPace(actor));
        else if (d <= 0.25) actor.pose = null;
      }
      // Its own light from dusk, carried with it; out of the scene by day (review A11).
      if (!actor.glow) {
        actor.glow = new THREE.PointLight(RING_LIGHT, 0, 3.2, 1.6);
        actor.glow.position.set(0, actor.size * 1.15, 0);
      }
      const goal = dusk ? 1.1 : 0;
      actor.glow.intensity += reducedMotion ? goal - actor.glow.intensity : (goal - actor.glow.intensity) * Math.min(1, dt * 0.8);
      if (actor.glow.intensity > 0.001 && !actor.glow.parent) actor.root.add(actor.glow);
      else if (actor.glow.intensity <= 0.001 && actor.glow.parent) actor.root.remove(actor.glow);
    }
    // What it means to do, before it moves.
    if (actor.lapDelay !== undefined) {
      actor.lapDelay -= dt;
      if (actor.lapDelay <= 0) {
        delete actor.lapDelay;
        const lap = pondLap(actor);
        if (lap.length > 4) {
          actor.doing = "lap";
          actor.path = [...lap, actor.lapAfter.back];
          actor.pace = runPace(actor);
        }
      }
    }
    if (actor.doing === "lap" && !actor.path.length) {
      actor.doing = "stay";
      actor.face = actor.lapAfter?.face || null;
      actor.pose = actor.lapAfter?.pose || null;
      if (!actor.face) actor.doing = "potter";
      delete actor.lapAfter;
    }
    if (actor.doing === "come" && !actor.path.length) {
      actor.doing = "potter";
      actor.wait = 4;
      if (citizen) actor.heading = Math.atan2(citizen.x - actor.pos.x, citizen.z - actor.pos.z);
      welcome(actor);
    }
    // Waiting by the gate: it stays sitting there until the citizen comes in (greet).
    if (actor.doing === "potter" && !actor.waiting && !inRing) {
      if (night && !actor.path.length) actor.pose = "sleep";
      else if (!night && actor.pose === "sleep") actor.pose = null;
      const far = citizen ? Math.hypot(citizen.x - actor.pos.x, citizen.z - actor.pos.z) : 0;
      actor.wait -= dt;
      if (citizen && far > 3.2 && !night && (!actor.path.length || actor.wait < 0)) {
        // Follow at a distance, never underfoot.
        if (goTo(actor, besideCitizen(citizen, actor, 1.3), far > 5 ? walkPace(actor) * 1.8 : walkPace(actor))) actor.pose = null;
        actor.wait = 1.2;
      } else if (actor.spec.settled && citizen && far < 3.2 && !actor.path.length && actor.wait < 0 && !night) {
        // Settled (three days in a row at its time): it lies down by the citizen's feet.
        if (far > 1.1) goTo(actor, besideCitizen(citizen, actor, 0.8), walkPace(actor));
        else actor.pose = actor.plan === "quad" ? "lie" : "sit";
        actor.wait = 6;
      } else if (!actor.path.length && actor.wait < 0 && !night) {
        const r = Math.random();
        if (r < 0.25) actor.pose = actor.plan === "quad" ? "lie" : "sit";
        else if (r < 0.4) actor.pose = "sit";
        else {
          actor.pose = null;
          const a = Math.random() * TAU;
          const d = 0.8 + Math.random() * 2.2;
          const near = citizen && far < 3.2 ? citizen : actor.pos;
          goTo(actor, { x: clamp(near.x + Math.sin(a) * d, bounds.west + 0.6, bounds.east - 0.6), z: clamp(near.z + Math.cos(a) * d, -bounds.z + 1.2, bounds.z - 0.6) }, walkPace(actor));
        }
        actor.wait = 5 + Math.random() * 9;
      }
    }

    // Perched in its teacup on the shelf: it stays there, asleep unless something wakes it for a moment.
    if (Number.isInteger(actor.spec.perch) && shelf) {
      const seat = seatOf(Math.min(actor.spec.perch, shelf.cups - 1));
      actor.path.length = 0;
      actor.pace = 0;
      actor.waiting = false;
      actor.doing = "perch";
      actor.pos.x = seat.x;
      actor.pos.z = seat.z;
      actor.perchY = seat.y;
      actor.heading = -0.35;
      actor.pose = "sleep";
    } else actor.perchY = actor.spec.swim ? SWIM_Y : 0;

    // Moving along its path.
    let moved = 0;
    let budget = actor.pace * dt;
    while (actor.path.length && budget > 0) {
      const next = actor.path[0];
      const dx = next.x - actor.pos.x;
      const dz = next.z - actor.pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= budget) {
        actor.pos.x = next.x;
        actor.pos.z = next.z;
        actor.path.shift();
        budget -= d;
        moved += d;
      } else {
        actor.pos.x += (dx / d) * budget;
        actor.pos.z += (dz / d) * budget;
        moved += budget;
        budget = 0;
      }
      if (d > 1e-4) {
        const diff = wrapAngle(Math.atan2(dx, dz) - actor.heading);
        actor.heading += reducedMotion ? diff : diff * Math.min(1, dt * 9);
      }
    }
    const moving = moved > 1e-5;
    if (!moving && actor.face) {
      const diff = wrapAngle(Math.atan2(actor.face.x - actor.pos.x, actor.face.z - actor.pos.z) - actor.heading);
      actor.heading += reducedMotion ? diff : diff * Math.min(1, dt * 5);
    }
    if (actor.spin > 0) {
      actor.spin -= dt;
      actor.heading += dt * TAU * 1.0;
    }

    // Hops: one after another, a little bounce each.
    if (actor.hop > 0) actor.hop -= dt;
    else if (actor.hops > 0 && !moving) {
      actor.hops -= 1;
      actor.hop = 0.36;
    }
    if (actor.flash) {
      actor.flash.left -= dt;
      if (actor.flash.left <= 0) actor.flash = null;
    }

    // The pose: the gait while moving; otherwise the held or flashed pose, eased.
    const plan = PLANS[actor.plan];
    const run = isRun(actor.plan, actor.size, actor.pace);
    if (moving) actor.phase += (moved / (actor.size * plan.stride * (run ? 1.5 : 1))) * TAU;
    const poseName = moving ? (actor.flash?.name === "happy" ? "happy" : null) : actor.flash?.name || actor.pose;
    const pose = poseName ? posesFor(actor.spec.asset, actor.plan)[poseName] : null;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
    const goal = pose?.joints || {};
    for (const name of new Set([...Object.keys(actor.weights), ...Object.keys(goal)])) {
      actor.weights[name] = lerp(actor.weights[name] || 0, goal[name] || 0, k);
      if (Math.abs(actor.weights[name]) < 0.05 && !goal[name]) delete actor.weights[name];
    }
    const bodyGoal = pose?.body || {};
    for (const key of ["y", "pitch", "z"]) actor.bodyNow[key] = lerp(actor.bodyNow[key], bodyGoal[key] || 0, k);

    if (actor.model) {
      poser.rest(actor.joints);
      for (const [name, deg] of Object.entries(actor.weights)) setJoint(actor, name, deg);
      if (moving) {
        // The walk (companion-rig.js), wider for a run.
        poser.gait(actor.joints, actor.plan, actor.phase, run ? 1.35 : 1);
      } else if (!poseName || poseName === "happy") {
        // Idle: breathing, a slow look about, the tail.
        const t = performance.now() / 1000 + actor.id.charCodeAt(1);
        setJoint(actor, "Head", Math.sin(t * 0.4) * 10);
        setJoint(actor, "Tail", Math.sin(t * (poseName === "happy" ? 14 : 2)) * (poseName === "happy" ? 22 : 6));
        if (actor.plan === "swim" && actor.pose !== "sleep") setJoint(actor, "TailEnd", Math.sin(t * 2 - 0.8) * 12);
      }
    }

    // The body: bob while moving, a hop, a waddle's roll, and the pose's lowering and tip.
    const hopY = actor.hop > 0 ? Math.sin((1 - actor.hop / 0.36) * Math.PI) * actor.size * 0.28 : 0;
    const bob = moving ? Math.abs(Math.sin(actor.phase)) * actor.size * (run ? 0.05 : 0.02) : 0;
    actor.body.position.set(0, actor.bodyNow.y * actor.size + hopY + bob, actor.bodyNow.z * actor.size);
    actor.body.rotation.x = actor.bodyNow.pitch * DEG;
    actor.body.rotation.z = moving && plan.roll ? Math.sin(actor.phase) * plan.roll * DEG : 0;
    actor.root.position.set(actor.pos.x, actor.perchY || 0, actor.pos.z);
    // In its bag, the fish floats in the water (the bag, on the root, stays on the lawn), side-on to the lane, as a
    // fair's goldfish is held up to be seen.
    if (actor.bag) {
      actor.body.position.y += actor.bag.lift;
      actor.body.rotation.y = Math.PI / 2 - actor.heading;
    }
    actor.root.rotation.y = actor.heading;
  }

  // Where a companion's head is on the screen ({ x, y, visible } in pixels of a view `w` by `h`).
  function screenOf(id, camera, w, h) {
    const actor = actors.get(id);
    if (!actor) return null;
    headPoint.set(actor.pos.x, (actor.perchY || 0) + actor.size * 0.95, actor.pos.z).project(camera);
    const visible = headPoint.z > -1 && headPoint.z < 1 && Math.abs(headPoint.x) < 1.1 && Math.abs(headPoint.y) < 1.1;
    return { x: (headPoint.x * 0.5 + 0.5) * w, y: (-headPoint.y * 0.5 + 0.5) * h, visible };
  }

  // The companion under a tap, if any (the nearest within reach of its middle on the screen).
  function under(clientX, clientY, rect, camera) {
    let best = null;
    if (crateUnder(clientX, clientY, rect, camera)) return "crate";
    let bestD = Infinity;
    for (const actor of actors.values()) {
      headPoint.set(actor.pos.x, (actor.perchY || 0) + actor.size * 0.4, actor.pos.z).project(camera);
      if (headPoint.z < -1 || headPoint.z > 1) continue;
      const x = rect.left + (headPoint.x * 0.5 + 0.5) * rect.width;
      const y = rect.top + (-headPoint.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(x - clientX, (y - clientY) * 0.8);
      const reach = Math.max(44, actor.size * 90);
      if (d < reach && d < bestD) {
        best = actor.id;
        bestD = d;
      }
    }
    return best;
  }

  return {
    set,
    update,
    hold,
    comeFor,
    react,
    scatterFood,
    greet,
    screenOf,
    under,
    has: (id) => actors.has(id),
    // Whether it lives in the pond (a swimmer is cared for at the pond's edge).
    swims: (id) => Boolean(actors.get(id)?.spec.swim),
    ids: () => [...actors.keys()],
    // Where one is, for the camera to frame it.
    where: (id) => {
      const actor = actors.get(id);
      return actor ? { x: actor.pos.x, z: actor.pos.z, size: actor.size, heading: actor.heading, upgraded: Boolean(actor.model) } : null;
    },
    state: () => [...actors.values()].map((a) => ({ id: a.id, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), doing: a.doing, pose: a.flash?.name || a.pose, upgraded: Boolean(a.model) })),
    // The garden was rearranged: the ring finds its patch of lawn again, so a piece set down on it moves it aside
    // (review A10).
    relayout() {
      if (!fairy) return;
      const lit = fairy.lit;
      setRing(false);
      setRing(true);
      lightRing(lit);
    },
    dispose() {
      setCrate(null);
      setShelf(0);
      setRing(false);
      for (const actor of [...actors.values()]) dropActor(actor);
      for (const h of hearts) {
        scene.remove(h.sprite);
        h.sprite.material.dispose();
      }
      hearts.length = 0;
      heartTexture.dispose();
      for (const f of flakes) {
        scene.remove(f.sprite);
        f.sprite.material.dispose();
      }
      flakes.length = 0;
      flakeTexture.dispose();
    },
  };
}
