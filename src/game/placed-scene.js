// Placed things in a walkable scene (Puttington, src/game/town.js, and the districts, src/game/district.js): the
// props a layer stands out in the world with `setPlaced` (src/lib/placed.js). One placing routine, shared by both
// engines. three.js is injected, never imported (cdn.js says why).
//
// Each thing gets a stand-in from primitives at once (a little body and a cap, in its colour), and its Polyfork
// model when that arrives; if the CDN cannot be reached, the stand-in stays. A thing with `glint` sparkles now
// and then once the citizen is that close; a change in `dip` dips it once (a float going under). A tappable thing
// has an invisible box round it for the tap. A `params.shape: "shadow"` is a fish's shadow in the water (Ministry
// Permits' fishing): a dark shape `height` metres long, lying on the water, circling in to where it stands over
// `params.swim` seconds.
import { loadAssetModule, spawnAsset } from "./polyfork";
import { dressCar, undressCar } from "./car-finish";
import { cropAssets, dressCrop } from "./crop-dress";
import { CAR_SEATS, clipTo, placeInCar, poseRider, rideOf } from "./companion-ride";
import { cleanWorn, createWear } from "./companion-wear";

const TAU = Math.PI * 2;
const DIP_SECONDS = 0.7;

// `resolve(entry)`: where the thing stands, { x, z, y?, face? } (y: the ground's height there, 0 when left out; face: radians about Y), or null when its spot is not
// in this scene. `fitModel` from src/game/fit-model.js; `kit` the scene's kit ({ standard, mesh, disposeTree }).
// `makeFigure` (src/game/figures.js), when the scene has one: a thing with `figure` ({ id, params }: a citizen body
// from the pool) stands as a person, posed and breathing with the scene's clips, instead of a prop.
export function createPlacedScene({ THREE, scene, kit, fitModel, tickers = null, reducedMotion = false, isDisposed = () => false, resolve, makeFigure = null }) {
  const { standard, mesh, disposeTree } = kit;
  const things = new Map(); // "source:id" -> { entry, root, body, hit, glint, model, gone, dip, dipAt, x, z }
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  const sparkleMaterial = new THREE.MeshBasicMaterial({ color: "#FFF4C2", transparent: true, opacity: 0, depthWrite: false });
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const sparkleGeometry = new THREE.OctahedronGeometry(0.09, 0);

  const keyOf = (entry) => `${entry.source}:${entry.id}`;
  // Things the scene has hidden for now ("source:id"): a stand-in for someone who is there in person (`stands`).
  let hidden = new Set();

  // A fish's shadow: a long, soft oval with a tail, flat on the water, its own see-through material (dropped with it).
  const shadowColor = new THREE.Color("#14233A");
  // One outline, nose to forked tail, so nothing overlaps and darkens.
  function shadowShape(h) {
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: shadowColor, transparent: true, opacity: 0, depthWrite: false });
    const L = h;
    const W = h * 0.36;
    // Drawn with the nose at -y, which lies along +z once laid flat on the water.
    const outline = new THREE.Shape();
    outline.moveTo(0, -L / 2);
    outline.quadraticCurveTo(W / 2, -L * 0.3, W * 0.46, -L * 0.02);
    outline.quadraticCurveTo(W * 0.4, L * 0.22, W * 0.1, L * 0.32);
    outline.quadraticCurveTo(W * 0.3, L * 0.42, W * 0.42, L / 2);
    outline.quadraticCurveTo(W * 0.12, L * 0.44, 0, L * 0.4);
    outline.quadraticCurveTo(-W * 0.12, L * 0.44, -W * 0.42, L / 2);
    outline.quadraticCurveTo(-W * 0.3, L * 0.42, -W * 0.1, L * 0.32);
    outline.quadraticCurveTo(-W * 0.4, L * 0.22, -W * 0.46, -L * 0.02);
    outline.quadraticCurveTo(-W / 2, -L * 0.3, 0, -L / 2);
    const fish = new THREE.Mesh(new THREE.ShapeGeometry(outline, 8), material);
    fish.rotation.x = -Math.PI / 2;
    group.add(fish);
    group.position.y = 0.02;
    group.userData.shadow = material;
    return group;
  }

  function standIn(entry) {
    const h = entry.height;
    if (entry.params?.shape === "shadow") return shadowShape(h);
    const group = new THREE.Group();
    const color = entry.params?.color || "#F0527A";
    // `params.shape: "plate"`: a small plate fixed round a post, its height `h`, seen from any side (a brass line on a
    // plaque's post).
    if (entry.params?.shape === "plate") {
      group.add(mesh(new THREE.BoxGeometry(h * 2.6, h, h * 2.6), standard(color)));
      return group;
    }
    // Bunting hung between posts (`params.hung`): a cord at its height and a row of pennants in its colours.
    const hung = entry.params?.hung;
    if (hung && Number(hung.span) > 0 && Number(hung.at) > 0) {
      const span = Number(hung.span);
      const cord = mesh(new THREE.BoxGeometry(span, 0.03, 0.03), standard("#7E6E59"));
      cord.position.y = Number(hung.at);
      group.add(cord);
      const flags = Array.isArray(entry.params.flags) && entry.params.flags.length ? entry.params.flags : [color];
      const n = Math.max(3, Math.round(span / 0.45));
      for (let k = 0; k < n; k++) {
        const flag = mesh(new THREE.ConeGeometry(0.14, 0.34, 3), standard(flags[k % flags.length]));
        flag.rotation.x = Math.PI;
        flag.position.set(-span / 2 + ((k + 0.5) * span) / n, Number(hung.at) - 0.2, 0);
        group.add(flag);
      }
      return group;
    }
    // A post with a lamp on top (`params.shape: "post"`): a pole and a globe.
    if (entry.params?.shape === "post") {
      const pole = mesh(new THREE.CylinderGeometry(0.06, 0.08, h * 0.9, 8), standard(color));
      pole.position.y = h * 0.45;
      const globe = mesh(new THREE.SphereGeometry(0.22, 12, 8), standard(entry.params?.cap || "#FFF8E7"));
      globe.position.y = h * 0.93;
      group.add(pole, globe);
      return group;
    }
    const body = mesh(new THREE.CylinderGeometry(h * 0.22, h * 0.3, h * 0.62, 10), standard(color));
    body.position.y = h * 0.31;
    const cap = mesh(new THREE.ConeGeometry(h * 0.26, h * 0.42, 10), standard(entry.params?.cap || "#FFF8E7"));
    cap.position.y = h * 0.62 + h * 0.2;
    group.add(body, cap);
    return group;
  }

  // Words on a model's named `sign-face`, in ink on cream, as the town's arch board is painted: the material made is
  // the thing's own and goes with it. Browser only (a canvas); nothing where there is no document or no such face.
  function paintSign(model, words) {
    const face = model.getObjectByName?.("sign-face");
    if (!face?.isMesh || typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#F9F5EC";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#2a3f8f";
    g.lineWidth = 10;
    g.strokeRect(12, 12, 488, 232);
    g.fillStyle = "#1F1B4D";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let px = 92;
    do {
      g.font = `bold ${px}px Georgia, serif`;
      if (g.measureText(words).width <= 460) break;
      px -= 4;
    } while (px > 24);
    g.fillText(words, 256, 132);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    face.material = material;
    return material;
  }

  // Where a thing stands: the spot's point, moved by `params.offset` [side, back] (in metres from where the spot puts it:
  // along a row, side to the thing's right as it faces the spot, and back away from the spot; for things bigger than a
  // nudge, such as cars parked in a row), raised by `params.lift` (metres up, at its own scale: a ribbon pinned on a
  // landmark's chest) and turned by `params.turn`. { at: { x, y, z, turn }, scale }, or null when the spot is not here.
  // One routine for building a thing and for moving one (review 2026-11-23: moving a person dropped the offset).
  function whereFor(entry) {
    const found = resolve(entry);
    if (!found) return null;
    const at = { ...found };
    const [side, back] = Array.isArray(entry.params?.offset) ? entry.params.offset.map((n) => (Number.isFinite(n) ? n : 0)) : [0, 0];
    if (side || back) {
      const face = at.face || 0;
      at.x += Math.cos(face) * side - Math.sin(face) * back;
      at.z += -Math.sin(face) * side - Math.cos(face) * back;
    }
    const scale = Number(entry.params?.scale) > 0 ? Number(entry.params.scale) : 1;
    const lift = Number.isFinite(entry.params?.lift) ? entry.params.lift * scale : 0;
    return { at: { x: at.x, y: (Number.isFinite(at.y) ? at.y : 0) + lift, z: at.z, turn: (entry.params?.turn || 0) + (at.face || 0) }, scale };
  }

  function build(entry) {
    const placedAt = whereFor(entry);
    if (!placedAt) return null;
    const { at, scale } = placedAt;
    const root = new THREE.Group();
    root.position.set(at.x, at.y, at.z);
    root.rotation.y = at.turn;
    root.userData.placed = keyOf(entry);
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    // A figure hidden from the start (it stands in for someone the town has out in person, `stands`) is not built
    // until it is shown: a citizen's body is a few hundred KB to fetch and a build on a phone (review 2026-11-24).
    const waiting = Boolean(entry.figure && makeFigure && hidden.has(keyOf(entry)));
    const person = entry.figure && makeFigure && !waiting ? makeFigure({ id: entry.figure.id, params: entry.figure.params || {} }) : null;
    // A person with `figure.act` ("Sitting") is posed so, when the scene's figures have that clip.
    if (person && entry.figure.act) person.act(entry.figure.act);
    const stand = person || waiting ? null : standIn(entry);
    if (person || stand) body.add(person ? person.root : stand);
    root.add(body);
    const thing = { entry, root, body, stand, person, waiting, hit: null, glint: null, model: null, gone: false, dip: entry.dip, dipAt: -1, x: at.x, z: at.z, next: 1 + (at.x * 7 + at.z * 3) % 2.5, scale, age: 0, shadow: stand?.userData?.shadow || null };
    if (entry.tap) {
      const h = entry.height * scale;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.7, h * 0.9), Math.max(0.9, h * 1.3), Math.max(0.7, h * 0.9)), hitMaterial);
      hit.position.y = Math.max(0.45, h * 0.65);
      hit.userData.placed = thing.root.userData.placed;
      root.add(hit);
      thing.hit = hit;
    }
    if (entry.glint) {
      const glint = new THREE.Mesh(sparkleGeometry, sparkleMaterial.clone());
      glint.position.set(entry.height * 0.25 * scale, entry.height * 1.05 * scale, 0);
      glint.visible = false;
      root.add(glint);
      thing.glint = glint;
    }
    root.visible = !hidden.has(keyOf(entry));
    scene.add(root);
    if (entry.asset && !person) {
      // `crop`: a plant's vegetables (src/game/crop-dress.js), their models fetched with the plant's and dressed on
      // before it is fitted, as the garden does (the Produce Show's plates on the judging table).
      const needs = entry.crop ? cropAssets(entry.crop) : [];
      Promise.all([loadAssetModule(entry.asset), ...needs.map((id) => loadAssetModule(id))])
        .then(([mod, ...kits]) => {
          if (thing.gone || isDisposed() || !mod) return;
          const model = spawnAsset(mod, entry.params?.model || {});
          if (!model) return;
          if (entry.crop) dressCrop(THREE, model, entry.crop, Object.fromEntries(needs.map((id, n) => [id, kits[n]]).filter(([, k]) => k)), spawnAsset);
          // A car with its Finish on (a decal, a trim: `finish`, as src/lib/garage.js's finishedCar gives them), drawn
          // before it is fitted, as the Garage's turntable does (milestone 5's car show: your car on the Green).
          if (entry.finish && (entry.finish.decal || entry.finish.trim)) dressCar(THREE, model, entry.finish);
          thing.dressed = entry.finish ? model : null;
          // `params.rig`: the model's named parts turned by degrees about their rig's axis (y), as its `rig` export
          // allows: the canal lock's gate leaves standing open (`{ leafLeft: 80, leafRight: -80 }`).
          for (const [name, degrees] of Object.entries(entry.params?.rig || {})) {
            const part = model.getObjectByName?.(name);
            if (part && Number.isFinite(Number(degrees))) part.rotation.y = (Number(degrees) * Math.PI) / 180;
          }
          // `params.sign`: words painted on the model's own `sign-face` (the course's name on the canal lock).
          if (typeof entry.params?.sign === "string" && entry.params.sign) thing.signed = paintSign(model, entry.params.sign);
          // `params.fixedScale`: a fixed size rather than a height, for a thing whose own size is the point (a
          // vegetable on a show plate, as big as it grew). `params.hung` ({ span, at, sag }): bunting, stretched along its cord between two posts and tied on at `at`
          // metres, as the town hangs its own (fitModel's `hung`), never stood on the ground.
          const hung = entry.params?.hung;
          const holder = fitModel(model, hung && Number(hung.span) > 0 && Number(hung.at) > 0 ? { hung: { span: Number(hung.span), at: Number(hung.at), sag: Number(hung.sag) > 0 ? Number(hung.sag) : 1 } } : Number(entry.params?.fixedScale) > 0 ? { fixedScale: Number(entry.params.fixedScale) } : { height: entry.height });
          body.remove(stand);
          disposeTree(stand, { withMaterials: false });
          body.add(holder);
          thing.model = holder;
          // `rider`: a companion at a car's passenger window (src/game/companion-ride.js; your car on the Green with the
          // companion along, 2026-11-30), in the car model's own metres, so it is fitted with the car.
          const rider = Object.hasOwn(CAR_SEATS, entry.asset) ? riderOf(entry) : null;
          if (rider)
            loadAssetModule(rider.asset)
              .then((riderMod) => {
                if (thing.gone || isDisposed() || !riderMod) return;
                const made = spawnAsset(riderMod, rider.params);
                if (!made) return;
                const ride = rideOf(rider.kind, "car", entry.asset);
                const metres = rider.size * ride.scale;
                const posed = poseRider(THREE, made, riderMod, { asset: rider.asset, metres, pose: ride.pose });
                let clip = null;
                const wear = createWear({ THREE, kit: { mesh, standard }, isDisposed: () => thing.gone || isDisposed(), adopt: (part) => clip?.add(part) });
                wear.dress({ model: posed.model, joints: posed.joints, neckFit: posed.neckFit, headFit: posed.headFit, asset: rider.asset, size: metres, worn: rider.worn });
                const planes = placeInCar(THREE, posed, model, CAR_SEATS[entry.asset], ride);
                clip = clipTo(THREE, posed.group, model, planes);
                thing.riderFree = clip.free;
              })
              .catch(() => {});
        })
        .catch(() => {});
    }
    return thing;
  }
  // A placed car's companion, cleaned: { asset, params, size, kind } or null.
  function riderOf(entry) {
    const r = entry.rider;
    if (!r || typeof r !== "object" || !/^[a-z0-9-]{3,80}$/.test(String(r.asset)) || !(Number(r.size) > 0 && Number(r.size) <= 1.5)) return null;
    return { asset: r.asset, params: r.params && typeof r.params === "object" ? r.params : {}, size: Number(r.size), kind: /^[a-z0-9-]{2,60}$/.test(String(r.kind)) ? r.kind : "", worn: cleanWorn(r.worn) };
  }

  // `all`: the scene is going, so the kit's shared materials go too (a thing taken away while the scene stays
  // leaves them in the kit's cache, for the next).
  function drop(thing, all = false) {
    thing.gone = true;
    if (thing.person) {
      thing.body.remove(thing.person.root);
      thing.person.dispose();
    }
    scene.remove(thing.root);
    if (thing.dressed) undressCar(thing.dressed);
    if (thing.riderFree) thing.riderFree();
    if (thing.signed) {
      thing.signed.map?.dispose();
      thing.signed.dispose();
    }
    if (thing.hit) thing.hit.geometry.dispose();
    if (thing.shadow) thing.shadow.dispose();
    if (thing.glint) thing.glint.material.dispose();
    // A model that animates itself (a show plate's floating vegetables, its sparks) stops with it: the fitter put its
    // ticker on the scene's list.
    if (tickers)
      thing.root.traverse((node) => {
        const at = node.userData?.ticker ? tickers.indexOf(node.userData.ticker) : -1;
        if (at >= 0) tickers.splice(at, 1);
      });
    disposeTree(thing.root, { withMaterials: all || Boolean(thing.model) });
  }

  // Draw exactly `list` (the entries of src/lib/placed.js for this scene's place). Things already standing stay
  // put; a changed one is rebuilt, a changed `dip` only dips.
  function set(list) {
    const wanted = new Map((list || []).map((entry) => [keyOf(entry), entry]));
    for (const [key, thing] of things) {
      const next = wanted.get(key);
      if (!next) {
        drop(thing);
        things.delete(key);
        continue;
      }
      // A person who only changes pose or place (stands up to hold a fish) is moved and re-posed, not built again.
      const figureOnly = (f) => (f ? JSON.stringify({ ...f, act: null }) : null);
      if (thing.person && next.figure && figureOnly(next.figure) === figureOnly(thing.entry.figure) && ["asset", "height", "tap", "glint"].every((k) => next[k] === thing.entry[k])) {
        const placedAt = whereFor(next);
        if (placedAt) {
          const { at } = placedAt;
          thing.root.position.set(at.x, at.y, at.z);
          thing.root.rotation.y = at.turn;
          thing.x = at.x;
          thing.z = at.z;
        }
        if ((next.figure.act || null) !== (thing.entry.figure?.act || null)) thing.person.act(next.figure.act || null);
        thing.entry = next;
        continue;
      }
      const moved = ["spot", "nudge", "asset", "height", "tap", "glint"].some((k) => next[k] !== thing.entry[k]) || JSON.stringify(next.params || null) !== JSON.stringify(thing.entry.params || null) || JSON.stringify(next.figure || null) !== JSON.stringify(thing.entry.figure || null) || JSON.stringify(next.finish || null) !== JSON.stringify(thing.entry.finish || null) || JSON.stringify(next.crop || null) !== JSON.stringify(thing.entry.crop || null);
      if (moved) {
        drop(thing);
        things.delete(key);
      } else {
        if (next.dip !== thing.dip) {
          thing.dip = next.dip;
          thing.dipAt = 0;
        }
        thing.entry = next;
      }
    }
    for (const [key, entry] of wanted) {
      if (things.has(key)) continue;
      const thing = build(entry);
      if (thing) things.set(key, thing);
    }
  }

  // `near`: where the citizen is, for the glints.
  // A shadow circles in to the float over its `swim` seconds, fading in, and then keeps a slow tight circle round it
  // (with reduced motion it only fades in, a little off the float, and keeps still).
  function swim(thing, dt) {
    thing.age += dt;
    const h = thing.entry.height;
    const approach = Math.max(0.1, Number(thing.entry.params?.swim) || 1.6);
    const scale = thing.scale || 1;
    thing.shadow.opacity = Math.min(1, thing.age / 0.6) * 0.42;
    if (reducedMotion) {
      thing.body.position.set(h * 0.9 * scale, 0, 0);
      return;
    }
    const left = Math.max(0, 1 - thing.age / approach);
    const r = h * (0.6 + 1.0 * left) * scale;
    const turn = (thing.angle ?? ((thing.x * 13 + thing.z * 7) % TAU)) + dt * (0.9 + 1.4 * left) / Math.max(0.6, h);
    thing.angle = turn;
    thing.body.position.set(Math.cos(turn) * r, 0, Math.sin(turn) * r);
    thing.body.rotation.y = -turn; // along the circle, nose first
  }

  function update(dt, elapsed, near) {
    for (const thing of things.values()) {
      if (thing.shadow) {
        swim(thing, dt);
        continue;
      }
      if (thing.person) thing.person.update(dt);
      // `sunk`: a float pulled right under stays under (a fish's pull, not a nibble's dip) until the entry says not.
      const sunk = Boolean(thing.entry.sunk);
      if (thing.dipAt >= 0) {
        thing.dipAt += dt;
        const t = Math.min(1, thing.dipAt / DIP_SECONDS);
        // Down quickly, up slowly; in calm mode, one small step down and back. Sunk, it goes down and stays.
        if (sunk && t >= 0.35) thing.dipAt = -1;
        else thing.body.position.y = reducedMotion ? (t < 1 ? -0.06 : 0) : -Math.sin(Math.PI * Math.pow(t, 0.6)) * 0.14;
        if (t >= 1) {
          thing.dipAt = -1;
          thing.body.position.y = 0;
        }
      }
      if (sunk && thing.dipAt < 0) thing.body.position.y = reducedMotion ? -0.06 : -0.17;
      if (thing.glint) {
        const close = near && Math.hypot(near.x - thing.x, near.z - thing.z) < thing.entry.glint;
        if (!close || reducedMotion) {
          thing.glint.visible = Boolean(close && reducedMotion);
          thing.glint.material.opacity = close && reducedMotion ? 0.8 : 0;
          continue;
        }
        // Every couple of seconds a short twinkle.
        const phase = (elapsed + thing.next) % 2.6;
        const on = phase < 0.45 ? Math.sin((phase / 0.45) * Math.PI) : 0;
        thing.glint.visible = on > 0.01;
        thing.glint.material.opacity = on;
        thing.glint.rotation.y = elapsed * 3;
        thing.glint.scale.setScalar(0.6 + on * 0.8);
      }
    }
  }

  // The tappable thing a ray hits first, as its entry, or null.
  function pick(raycaster) {
    const hits = [...things.values()].filter((t) => t.hit && t.root.visible).map((t) => t.hit);
    if (!hits.length) return null;
    const hit = raycaster.intersectObjects(hits, false)[0];
    if (!hit) return null;
    return things.get(hit.object.userData.placed)?.entry || null;
  }

  // A thing's box on screen, in pixels of a view `width` x `height`: { x, y, width, height, inView }, or null.
  // `id` is "source:id", or a bare id when only one source has it.
  function boundsOf(id, camera, width, height) {
    const thing = things.get(id) || [...things.values()].find((t) => t.entry.id === id);
    if (!thing) return null;
    box.setFromObject(thing.body);
    if (box.isEmpty()) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let behind = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      if (corner.z > 1) behind++;
      const sx = (corner.x * 0.5 + 0.5) * width;
      const sy = (-corner.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
    const inView = behind === 0 && maxX > 0 && minX < width && maxY > 0 && minY < height;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, inView };
  }

  function state() {
    return [...things.values()].map((t) => ({ key: keyOf(t.entry), x: t.x, z: t.z, upgraded: Boolean(t.model) }));
  }

  function dispose() {
    for (const thing of things.values()) drop(thing, true);
    things.clear();
    sparkleGeometry.dispose();
    sparkleMaterial.dispose();
    hitMaterial.dispose();
  }

  // Hide exactly these things ("source:id"), showing the rest.
  function setHidden(keys) {
    hidden = new Set(keys || []);
    for (const [key, thing] of things) {
      thing.root.visible = !hidden.has(key);
      // Shown at last: the figure that waited is built now.
      if (thing.waiting && !hidden.has(key) && !thing.gone) {
        thing.waiting = false;
        const figure = thing.entry.figure;
        thing.person = makeFigure({ id: figure.id, params: figure.params || {} });
        if (figure.act) thing.person.act(figure.act);
        thing.body.add(thing.person.root);
      }
    }
  }

  // Where a thing stands now: { x, y, z, face }, or null.
  function spotOf(key) {
    const thing = things.get(key);
    if (!thing) return null;
    const p = thing.root.position;
    return { x: p.x, y: p.y, z: p.z, face: thing.root.rotation.y };
  }

  return { set, update, pick, boundsOf, state, dispose, setHidden, spotOf, count: () => things.size };
}

// A spot's ground point, nudged: `nudge` 0 is the spot itself, 1 to 7 a step of `step` metres round it, each a
// different way. PURE.
export function nudged(point, nudge = 0, step = 0.9) {
  if (!point) return null;
  if (!nudge) return { ...point };
  const a = ((nudge - 1) / 7) * TAU;
  return { ...point, x: point.x + Math.sin(a) * step, z: point.z + Math.cos(a) * step };
}

// A three.js Box3's box on screen, in pixels of a view `width` x `height`, through `camera`: { x, y, width, height,
// inView }. `v` is a spare Vector3. Shared by the engines' boundsOf.
export function projectBox(box, camera, width, height, v) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let behind = 0;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
    if (v.z > 1) behind++;
    const sx = (v.x * 0.5 + 0.5) * width;
    const sy = (-v.y * 0.5 + 0.5) * height;
    minX = Math.min(minX, sx);
    maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy);
    maxY = Math.max(maxY, sy);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, inView: behind === 0 && maxX > 0 && minX < width && maxY > 0 && minY < height };
}

