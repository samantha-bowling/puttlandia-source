import { describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { THREE_MODULE_URL } from "@/game/cdn";
import { PLAN_OF, PLANS, readJoints, posesFor } from "@/game/companion-rig";
import { BOAT_SEAT, CAR_SEATS, RIDES, RIDE_POSES, boatMetres, clipTo, placeInBoat, placeInCar, poseRider, rideOf, seatFromBox } from "@/game/companion-ride";
import { COMPANION_POOL, STAYS_HOME, kindOf, staysHome } from "@/rpg/companions/pool";
import { adopt, alongCompanion, dealNames, dealOffer, goesOut, paradeCompanion, setAlong, setTee, teeCompanion } from "@/rpg/companions/care";
import { emptyMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Companions riding along (owner, 2026-11-30; docs/companions.md, section 8): the water's kinds stay at home, the
// gull, the owl and the frogs walk, and a companion sits at a car's window or in the boat's bow.

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

const DAY = "2026-11-30";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
function household(kinds) {
  const offer = dealOffer("device-a", 0)[0];
  let state = adopt(playing(), { offer, name: dealNames("device-a", offer)[0], id: "c00000001", today: DAY, seed: "device-a" });
  const list = kinds.map((kind, n) => ({ id: `c0000001${n}`, kind, coat: kindOf(kind).coats[0].id, name: "biscuit", since: DAY }));
  // The water's kinds first, so the household's "first" is one of them.
  return { ...state, companions: { ...state.companions, list: [...list, ...state.companions.list] } };
}

describe("the water's kinds stay at home", () => {
  it("names the koi and the sea turtle, both real kinds", () => {
    expect([...STAYS_HOME].sort()).toEqual(["koi", "sea-turtle"]);
    for (const id of STAYS_HOME) expect(kindOf(id), id).toBeTruthy();
    expect(staysHome("koi")).toBe(true);
    expect(staysHome("duck")).toBe(false);
  });

  it("never comes along, never sits by the tee and sits out the ace parade", () => {
    let state = household(["koi", "sea-turtle"]);
    for (const id of ["c00000010", "c00000011"]) {
      expect(setAlong(state, id, true, 5)).toBe(state);
      expect(setTee(state, id, true, 5)).toBe(state);
    }
    // The parade takes the next companion that goes out.
    expect(paradeCompanion(state).id).toBe("c00000001");
    // A save that already has one switched on (from before the rule) is not followed.
    state = { ...state, companions: { ...state.companions, along: { id: "c00000010", at: 1 }, tee: { id: "c00000011", at: 1 } } };
    expect(alongCompanion(state)).toBe(null);
    expect(teeCompanion(state)).toBe(null);
    // Switching off is always allowed.
    expect(setAlong(state, "c00000010", false, 6).companions.along.id).toBe("");
    // Every other kind goes out.
    for (const kind of COMPANION_POOL) expect(goesOut({ id: "x", kind: kind.id }), kind.id).toBe(!STAYS_HOME.includes(kind.id));
  });

  it("has its words for the companion page", () => {
    const line = TRANSLATIONS.en.compStaysHome;
    expect(line).toContain("{name}");
    expect(lineProblems(line)).toEqual([]);
  });
});

describe("walking", () => {
  it("walks the gull and the owl on their hind-leg names", () => {
    expect(PLAN_OF["herring-gull-base"]).toBe("biped");
    expect(PLAN_OF["owl-base"]).toBe("biped");
    expect(PLANS.biped.legs.map(([upper]) => upper)).toEqual(["LeftHindUpLeg", "RightHindUpLeg"]);
  });

  it("gives a left-only rig its right side, so both legs step", () => {
    const model = new THREE.Group();
    for (const name of ["LeftHindUpLeg", "RightHindUpLeg", "LeftEar", "RightEar"]) {
      const node = new THREE.Group();
      node.name = name;
      model.add(node);
    }
    const joints = readJoints(THREE, model, { rig: { LeftHindUpLeg: { axis: "x", range: [-60, 60] }, LeftEar: { axis: "z", range: [0, 40] } } });
    expect(joints.get("RightHindUpLeg")).toMatchObject({ flip: 1 });
    expect(joints.get("RightHindUpLeg").axis.x).toBe(1);
    // A turn about z mirrors the other way round.
    expect(joints.get("RightEar")).toMatchObject({ flip: -1 });
    // A model without the right-hand node gets nothing made up.
    expect(readJoints(THREE, new THREE.Group(), { rig: { LeftHindUpLeg: { axis: "x" } } }).size).toBe(0);
  });

  it("sits the long-legged grazers lying down", () => {
    for (const asset of ["deer-base", "spectral-stag-d19dc1", "goat-base", "cow-base"]) {
      const sit = posesFor(asset, "quad").sit;
      expect(sit.joints.LeftFrontElbow, asset).toBeGreaterThan(90);
      expect(sit.body.y, asset).toBeLessThan(0);
    }
    // Nobody else's sit changed.
    expect(posesFor("dog-base", "quad").sit.body.y).toBe(-0.13);
  });
});

describe("riding along", () => {
  const cars = (() => {
    const text = readFileSync(resolve("src/lib/garage.js"), "utf8");
    return [...text.matchAll(/asset:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
  })();

  it("has a seat in every car of the motor pool", () => {
    expect(cars.length).toBeGreaterThan(0);
    for (const asset of cars) expect(Object.hasOwn(CAR_SEATS, asset), asset).toBe(true);
    for (const [asset, seat] of Object.entries(CAR_SEATS)) {
      if (seat.seat) expect(seat.seat, asset).toHaveLength(3);
      else {
        expect(seat.head, asset).toHaveLength(3);
        expect(seat.sill, asset).toBeLessThan(seat.head[1]);
        expect(seat.back, asset).toBeLessThan(seat.front);
        expect(seat.head[2], asset).toBeGreaterThan(seat.back);
        expect(seat.head[2], asset).toBeLessThan(seat.front);
      }
    }
  });

  it("tunes only real kinds, with known fields", () => {
    const fields = ["scale", "lift", "out", "ahead", "turn", "pose", "boat", "cars"];
    for (const [kind, ride] of Object.entries(RIDES)) {
      expect(kindOf(kind), kind).toBeTruthy();
      expect(staysHome(kind), kind).toBe(false);
      for (const key of Object.keys(ride)) expect(fields, `${kind}.${key}`).toContain(key);
      for (const asset of Object.keys(ride.cars || {})) expect(Object.hasOwn(CAR_SEATS, asset), `${kind} ${asset}`).toBe(true);
      if (ride.pose) expect(RIDE_POSES).toContain(ride.pose);
    }
  });

  it("works out a kind's ride, with its car's and the boat's own", () => {
    expect(rideOf("dog")).toEqual({ scale: 1, lift: 0, out: 0, ahead: 0, turn: 0, pose: "sit" });
    expect(rideOf("nobody-at-all").scale).toBe(1);
    expect(rideOf("royal-giraffe", "car", "own-golf-cart").scale).toBeLessThan(rideOf("royal-giraffe", "car", "compact-hatchback-386417").scale);
    // A long companion fits behind the rower.
    expect(boatMetres(1, rideOf("moon-cow", "boat"))).toBeCloseTo(BOAT_SEAT.longest * BOAT_SEAT.perMetre);
    expect(boatMetres(0.34, rideOf("hedgehog", "boat"))).toBeCloseTo(0.34 * BOAT_SEAT.perMetre);
  });

  // A stand-in animal: a body and a head on a Head joint, about 0.6 long.
  function animal() {
    const made = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.6), new THREE.MeshStandardMaterial());
    body.position.y = 0.15;
    const head = new THREE.Group();
    head.name = "Head";
    head.position.set(0, 0.35, 0.3);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshStandardMaterial()));
    made.add(body, head);
    return made;
  }

  it("puts its head at the window, clipped to the sill and the pillars", () => {
    const seat = CAR_SEATS["compact-hatchback-386417"];
    const space = new THREE.Group();
    space.scale.setScalar(1.6);
    space.rotation.y = 0.7;
    space.updateMatrixWorld(true);
    const rider = poseRider(THREE, animal(), { rig: {} }, { asset: "dog-base", metres: 0.6, pose: "stand" });
    const planes = placeInCar(THREE, rider, space, seat, rideOf("dog"));
    space.updateMatrixWorld(true);
    const head = rider.head();
    expect(head.x).toBeCloseTo(seat.head[0]);
    expect(head.y).toBeCloseTo(seat.head[1]);
    expect(head.z).toBeCloseTo(seat.head[2]);
    expect(planes).toEqual([
      { normal: [0, 1, 0], constant: -seat.sill },
      { normal: [0, 0, -1], constant: seat.front },
      { normal: [0, 0, 1], constant: -seat.back },
    ]);
    const clip = clipTo(THREE, rider.group, space, planes);
    const meshes = [];
    rider.group.traverse((node) => node.isMesh && meshes.push(node));
    expect(meshes.every((m) => m.material.clippingPlanes.length === 3)).toBe(true);
    // In the world, kept in step with the car: the sill's plane passes through the sill's height on the map.
    meshes[0].onBeforeRender();
    const onSill = space.localToWorld(new THREE.Vector3(0, seat.sill, 0));
    expect(meshes[0].material.clippingPlanes[0].distanceToPoint(onSill)).toBeCloseTo(0);
    // Something put on later (a worn model arriving) is clipped the same.
    const late = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial());
    rider.group.add(late);
    clip.add(late);
    expect(late.material.clippingPlanes).toBe(meshes[0].material.clippingPlanes);
    clip.free();
  });

  it("rests a small one on the sill rather than floating", () => {
    const seat = CAR_SEATS["compact-hatchback-386417"];
    const space = new THREE.Group();
    const rider = poseRider(THREE, animal(), { rig: {} }, { asset: "own-hedgehog", metres: 0.2, pose: "stand" });
    placeInCar(THREE, rider, space, seat, rideOf("hedgehog"));
    space.remove(rider.group);
    rider.group.updateMatrixWorld(true);
    expect(new THREE.Box3().setFromObject(rider.group).min.y).toBeCloseTo(seat.sill - 0.06);
  });

  it("sits on an open car's seat, unclipped, and in the boat's bow", () => {
    const space = new THREE.Group();
    const rider = poseRider(THREE, animal(), { rig: {} }, { asset: "dog-base", metres: 0.6 });
    expect(placeInCar(THREE, rider, space, CAR_SEATS["convertible-60s-b76f89"], rideOf("dog"))).toEqual([]);
    expect(rider.group.position.toArray()).toEqual(CAR_SEATS["convertible-60s-b76f89"].seat);
    const boat = new THREE.Group();
    const inBoat = poseRider(THREE, animal(), { rig: {} }, { asset: "dog-base", metres: 2 });
    placeInBoat(THREE, inBoat, boat, 10, rideOf("dog", "boat"));
    expect(inBoat.group.position.z).toBeCloseTo(BOAT_SEAT.at[2] * 10);
    expect(inBoat.group.parent).toBe(boat);
  });

  it("works out a window for a car it does not know", () => {
    const seat = seatFromBox(new THREE.Box3(new THREE.Vector3(-1, 0, -2), new THREE.Vector3(1, 1.6, 2)));
    expect(seat.sill).toBeLessThan(seat.head[1]);
    expect(seat.back).toBeLessThan(seat.front);
  });
});

// The car engine itself (src/game/overworld/car.js), with Polyfork stood in for: the companion at the window, into
// the boat's bow when the player puts out, lying down at anchor, and back in the car on landing.
vi.mock("@/game/polyfork", () => ({
  loadAssetModule: async (asset) => ({ asset, rig: asset.includes("hatchback") || asset.includes("rowboat") || asset.startsWith("own-") ? {} : { Neck: { axis: "x" }, Head: { axis: "x" } }, createAsset: () => fakeModel(asset) }),
  loadHelperModule: async () => null,
  spawnAsset: (mod) => mod.createAsset(),
  assetModuleReady: () => false,
  helperModuleReady: () => false,
}));
function fakeModel(asset) {
  const g = new THREE.Group();
  g.name = asset;
  const isCar = asset.includes("hatchback") || asset.includes("rowboat");
  const mesh = new THREE.Mesh(isCar ? new THREE.BoxGeometry(2, 1.6, 4) : new THREE.BoxGeometry(0.25, 0.5, 0.8), new THREE.MeshStandardMaterial());
  mesh.position.y = isCar ? 0.8 : 0.25;
  g.add(mesh);
  if (!isCar) {
    const neck = new THREE.Group();
    neck.name = "Neck";
    neck.position.set(0, 0.45, 0.3);
    const head = new THREE.Group();
    head.name = "Head";
    head.position.set(0, 0.1, 0.05);
    neck.add(head);
    g.add(neck);
  }
  return g;
}

describe("the car engine's passenger seat and the boat", async () => {
  const { createCar } = await import("@/game/overworld/car");
  const flush = () => new Promise((r) => setTimeout(r, 0));
  function makeCar() {
    const scene = new THREE.Scene();
    const ground = { start: { x: 10, z: 10, heading: 0 }, waters: { stops: [{ id: "mere", kind: "jetty", berth: { x: 0, z: 0, yaw: 0 }, park: { x: 4, z: 4 }, road: { edge: { points: [] }, k: 0 } }] } };
    const kit = { standard: () => new THREE.MeshStandardMaterial(), mesh: (geo, mat) => new THREE.Mesh(geo, mat), disposeTree: () => {} };
    const driving = createCar({ THREE, scene, ...kit, shade: (c) => c, shadows: () => {}, settle: () => {}, assetProgress: { total: 0 }, built: { shadows: false }, reducedMotion: true, emit: () => {}, treeAt: () => null, start: null, camera: { yaw: () => 0, setLook: () => {}, snap: () => {}, looking: () => false }, onMove: () => {}, ground: () => ground, paused: () => false, elapsed: () => 0, disposed: () => false });
    return { scene, driving };
  }
  const named = (scene, name) => {
    const out = [];
    scene.traverse((node) => node.name === name && out.push(node));
    return out;
  };
  const shown = (node) => {
    for (let n = node; n; n = n.parent) if (!n.visible) return false;
    return true;
  };

  it("seats a companion at the window, takes it into the boat and brings it back", async () => {
    const { scene, driving } = makeCar();
    driving.setCar({ id: "hatchback", asset: "compact-hatchback-386417", params: {}, standIn: {} });
    await flush();
    driving.seat({ asset: "dog-base", params: {}, size: 0.9, kind: "dog", standIn: { body: "#C98B3E", light: "#F6EEDC" }, worn: [{ slot: "head", accessory: "hat", colours: ["#E04B5A", "#FFFFFF"] }, { slot: "neck", accessory: "bandana" }] });
    await flush();
    const [inCar] = named(scene, "dog-base");
    expect(inCar).toBeTruthy();
    // It wears its hat and bandana in the car too, clipped with it.
    expect(inCar.getObjectByName("Head").children.length).toBeGreaterThan(0);
    expect(inCar.getObjectByName("Neck").children.length).toBeGreaterThan(1);
    // Clipped to the window.
    let clipped = 0;
    inCar.traverse((node) => node.isMesh && (clipped += node.material.clippingPlanes?.length || 0));
    expect(clipped).toBeGreaterThan(0);
    expect(driving.board("mere")).toBe(true);
    await flush();
    const dogs = named(scene, "dog-base");
    expect(dogs).toHaveLength(2);
    // And in the boat.
    expect(dogs.find(shown).getObjectByName("Head").children.length).toBeGreaterThan(0);
    expect(dogs.filter(shown)).toHaveLength(1);
    expect(shown(inCar)).toBe(false);
    // At anchor it lies down: drawn again, still one in the boat.
    expect(driving.anchor(true)).toBe(true);
    await flush();
    expect(named(scene, "dog-base").filter(shown)).toHaveLength(1);
    driving.anchor(false);
    await flush();
    expect(driving.land("mere")).toBe(true);
    const after = named(scene, "dog-base");
    expect(after).toHaveLength(1);
    expect(shown(after[0])).toBe(true);
  });

  it("keeps a person in the passenger seat as before, and never takes them on the water", async () => {
    const { scene, driving } = makeCar();
    driving.setCar({ id: "hatchback", asset: "compact-hatchback-386417", params: {}, standIn: {} });
    await flush();
    driving.seat({ asset: "citizen-x", params: {}, pose: "Sitting", standIn: {} });
    await flush();
    expect(named(scene, "citizen-x")).toHaveLength(1);
    driving.board("mere");
    await flush();
    expect(named(scene, "citizen-x")).toHaveLength(1);
  });
});

describe("the ace parade on a raised green", async () => {
  const { createAceParade } = await import("@/game/ace-parade");
  it("stands the citizen and the companion on the green's own height, on the turf", async () => {
    // A two-level hole: the green with the cup a step up.
    const hole = { seed: 1, width: 6, length: 20, cup: { x: 0, z: -6 }, tee: { x: 0, z: 8 }, pads: [{ id: "low", x: 0, z: 5, w: 6, d: 10, y: 0 }, { id: "green", x: 0, z: -5, w: 6, d: 10, y: 0.5 }] };
    const scene = new THREE.Scene();
    const parade = createAceParade({ THREE, scene, fitModel: (m) => m, disposeTree: () => {}, hole, reducedMotion: true, lowEnd: true, wide: false, isFree: () => true, groundAt: () => -0.42, citizen: "citizen-a", companion: () => ({ asset: "dog-base", size: 0.9 }) });
    await parade.prepare();
    const points = parade.framePoints();
    const onTurf = points.filter((p) => Math.abs(p.x - hole.cup.x) < 3 && Math.abs(p.z - hole.cup.z) < 3);
    expect(onTurf.length).toBeGreaterThanOrEqual(2);
    for (const p of onTurf) expect(p.y).toBeCloseTo(0.5);
    parade.dispose();
  });
});

describe("by the tee", async () => {
  const { createSpectator } = await import("@/game/hole/spectator");
  it("sits on the grass, and stands for a hole-in", async () => {
    const hole = { width: 4, length: 20, cup: { x: 0, z: -8 }, tee: { x: 0, z: 8 } };
    const world = { ball: { x: 0, z: 8 }, moving: false, sunk: false };
    const scene = new THREE.Scene();
    const rig = { LeftHindUpLeg: { axis: "x" }, RightHindUpLeg: { axis: "x" }, LeftHindLeg: { axis: "x" }, RightHindLeg: { axis: "x" } };
    const spectator = createSpectator({ THREE, scene, hole, world, lowEnd: false, interactive: true, reducedMotion: false, fitModel: (m) => m, disposeTree: () => {}, standard: () => new THREE.MeshStandardMaterial(), mesh: (g, m) => new THREE.Mesh(g, m), groundAt: () => 0, isFree: () => true });
    const polyfork = await import("@/game/polyfork");
    const real = polyfork.loadAssetModule;
    // A dog whose rig has hind legs, to fold.
    const dog = () => {
      const g = fakeModel("dog-base");
      for (const name of Object.keys(rig)) {
        const n = new THREE.Group();
        n.name = name;
        g.add(n);
      }
      return g;
    };
    vi.spyOn(polyfork, "loadAssetModule").mockImplementation(async (asset) => (asset === "dog-base" ? { rig, createAsset: dog } : real(asset)));
    spectator.set({ asset: "dog-base", size: 0.9, atTee: true });
    await new Promise((r) => setTimeout(r, 0));
    spectator.update(0.016);
    const [model] = (() => {
      const out = [];
      scene.traverse((n) => n.name === "dog-base" && out.push(n));
      return out;
    })();
    expect(model).toBeTruthy();
    const hip = model.getObjectByName("LeftHindUpLeg");
    expect(hip.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.5);
    // Holed: it stands up.
    world.sunk = true;
    for (let i = 0; i < 12; i++) spectator.update(0.05);
    expect(hip.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(0.1);
    spectator.dispose();
    vi.restoreAllMocks();
  });
});

describe("what it wears, everywhere", async () => {
  const { cleanWorn } = await import("@/game/companion-wear");
  const { spectatorSpec } = await import("@/rpg/ui/HoleCompanion");
  const { createFollower } = await import("@/game/follower");
  it("cleans what a layer hands over", () => {
    expect(cleanWorn(null)).toEqual([]);
    expect(cleanWorn([{ slot: "head", accessory: "hat", colours: ["#E04B5A", "red", "#FFFFFF", "#000000"] }, { slot: "head", accessory: "cap" }, { slot: "tail", accessory: "bow" }, { slot: "neck", accessory: "<script>" }])).toEqual([{ slot: "head", accessory: "hat", colours: ["#E04B5A", "#FFFFFF"] }]);
  });

  it("takes what the companion wears to the tee and the parade", () => {
    const state = household([]);
    const id = state.companions.list[0].id;
    const dressed = { ...state, companions: { ...state.companions, list: state.companions.list.map((c) => (c.id === id ? { ...c, worn: { neck: "", head: "cap", at: 1 } } : c)) } };
    const held = [{ id: "cap", colours: ["#B63735", "#F9F5EC"] }];
    expect(spectatorSpec(dressed, held).worn).toEqual([{ slot: "head", accessory: "cap", colours: ["#B63735", "#F9F5EC"] }]);
    // A thing no longer held is not drawn.
    expect(spectatorSpec(dressed).worn).toBeUndefined();
  });

  it("wears it at the citizen's heels", async () => {
    const scene = new THREE.Scene();
    const kit = { mesh: (g, m) => new THREE.Mesh(g, m), standard: () => new THREE.MeshStandardMaterial(), disposeTree: () => {} };
    const follower = createFollower({ THREE, scene, kit, reducedMotion: true });
    follower.set({ asset: "dog-base", params: {}, size: 0.9, standIn: {}, worn: [{ slot: "head", accessory: "hat" }] });
    await new Promise((r) => setTimeout(r, 0));
    const dogs = [];
    scene.traverse((n) => n.name === "dog-base" && dogs.push(n));
    expect(dogs).toHaveLength(1);
    expect(dogs[0].getObjectByName("Head").children.length).toBeGreaterThan(0);
    follower.dispose();
  });
});
