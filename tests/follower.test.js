import { beforeEach, describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { PLANS, PLAN_OF, createPoser, isRun, posesFor, readJoints, walkPaceOf } from "@/game/companion-rig";

// The game's own copy of three.js (never an npm package: see AGENTS.md), loaded from where the site serves it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// Polyfork, stood in for: a duck's module (its rig names the joints and their axes) and a duck made of named nodes.
// `arrives` is flipped by a test that wants the model never to come.
const polyfork = vi.hoisted(() => ({ arrives: true }));
const DUCK_RIG = {
  LeftUpLeg: { axis: "x", range: [-60, 60] },
  LeftLeg: { axis: "x", range: [0, 90] },
  RightUpLeg: { axis: "x", range: [-60, 60] },
  RightLeg: { axis: "x", range: [0, 90] },
  Neck: { axis: "x", range: [-40, 40] },
  Head: { axis: "y", range: [-40, 40] },
  Tail: { axis: "x", range: [-30, 30] },
};
function duck() {
  const model = new THREE.Group();
  model.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.5), new THREE.MeshBasicMaterial()));
  for (const name of Object.keys(DUCK_RIG)) {
    const node = new THREE.Object3D();
    node.name = name;
    model.add(node);
  }
  return model;
}
vi.mock("@/game/polyfork", () => ({
  loadAssetModule: () => (polyfork.arrives ? Promise.resolve({ rig: DUCK_RIG }) : new Promise(() => {})),
  spawnAsset: () => duck(),
}));
const { createFollower } = await import("@/game/follower");

const kit = {
  mesh: (geometry, material) => new THREE.Mesh(geometry, material),
  standard: (colour) => new THREE.MeshBasicMaterial({ color: colour }),
  disposeTree: () => {},
};
const SPEC = { asset: "duck-base", params: {}, size: 0.62, standIn: { body: "#FFFFFF", light: "#F2B544" } };
const DT = 1 / 60;
const settle = () => new Promise((done) => setTimeout(done, 0));

// How far a joint is turned from its rest, in degrees about the x axis.
const turned = (node) => (2 * Math.atan2(node.quaternion.x, node.quaternion.w) * 180) / Math.PI;

async function follower({ reducedMotion = false } = {}) {
  const scene = new THREE.Scene();
  const it = createFollower({ THREE, scene, kit, reducedMotion });
  it.set(SPEC);
  await settle();
  const root = scene.children[0];
  const body = root.children[0];
  const joint = (name) => body.getObjectByName(name);
  // The citizen walks north at `speed` metres a second for `seconds`, then (with speed 0) stands.
  const citizen = { x: 0, z: 0 };
  const walk = (seconds, speed, each) => {
    for (let t = 0; t < seconds; t += DT) {
      citizen.z += speed * DT;
      it.update(DT, { x: citizen.x, z: citizen.z, facing: 0 });
      each?.();
    }
  };
  return { it, scene, root, body, joint, walk };
}

beforeEach(() => {
  polyfork.arrives = true;
});

describe("the companion at the citizen's heels", () => {
  it("walks on its legs: they swing, one forward as the other goes back, and a bird rolls as it goes", async () => {
    const { joint, body, walk } = await follower();
    const left = [];
    const right = [];
    const roll = [];
    walk(2, 3, () => {
      left.push(turned(joint("LeftUpLeg")));
      right.push(turned(joint("RightUpLeg")));
      roll.push(body.rotation.z);
    });
    expect(Math.max(...left)).toBeGreaterThan(15);
    expect(Math.min(...left)).toBeLessThan(-15);
    // Opposite legs: where the left is well forward, the right is back.
    const forward = left.map((deg, i) => [deg, right[i]]).filter(([deg]) => deg > 15);
    expect(forward.length).toBeGreaterThan(0);
    expect(forward.every(([, other]) => other < 0)).toBe(true);
    expect(Math.max(...roll.map(Math.abs))).toBeGreaterThan(0.05);
  });

  it("steps no faster than a screen can show, however fast the citizen goes", async () => {
    const { joint, walk } = await follower();
    walk(1, 4);
    let crossings = 0;
    let last = turned(joint("LeftUpLeg"));
    walk(2, 4, () => {
      const now = turned(joint("LeftUpLeg"));
      if (Math.sign(now) !== Math.sign(last) && Math.abs(now - last) > 0.01) crossings += 1;
      last = now;
    });
    // 3.4 cycles a second at most: two crossings a cycle, over two seconds.
    expect(crossings).toBeGreaterThan(8);
    expect(crossings).toBeLessThanOrEqual(15);
  });

  it("sits when the citizen has stopped, as the garden's birds sit, and gets up when they walk on", async () => {
    const { joint, body, walk } = await follower();
    walk(1, 3);
    walk(3, 0);
    const sit = posesFor("duck-base", "bird").sit;
    expect(turned(joint("LeftUpLeg"))).toBeCloseTo(sit.joints.LeftUpLeg, 0);
    expect(turned(joint("RightLeg"))).toBeCloseTo(sit.joints.RightLeg, 0);
    expect(body.position.y).toBeCloseTo(sit.body.y * SPEC.size, 2);
    expect(body.rotation.z).toBe(0);
    const up = [];
    walk(1.5, 3, () => up.push(turned(joint("LeftUpLeg"))));
    expect(Math.max(...up.slice(-45))).toBeGreaterThan(15);
    expect(body.position.y).toBeGreaterThanOrEqual(0);
  });

  it("stands a moment before it sits, so a pause in a walk is not a sit", async () => {
    const { joint, body, walk } = await follower();
    walk(1, 3);
    // The follower takes a moment to catch up, then stands: well inside that, it has not begun to sit.
    walk(0.5, 0);
    expect(Math.abs(turned(joint("LeftLeg")))).toBeLessThan(40);
    expect(body.position.y).toBeGreaterThan(-0.05);
  });

  it("keeps still under reduced motion: no bob and no roll, though its legs still carry it", async () => {
    const { joint, body, walk } = await follower({ reducedMotion: true });
    const seen = { roll: 0, bob: 0, swing: 0 };
    walk(2, 3, () => {
      seen.roll = Math.max(seen.roll, Math.abs(body.rotation.z));
      seen.bob = Math.max(seen.bob, Math.abs(body.position.y));
      seen.swing = Math.max(seen.swing, Math.abs(turned(joint("LeftUpLeg"))));
    });
    expect(seen.roll).toBe(0);
    expect(seen.bob).toBe(0);
    expect(seen.swing).toBeGreaterThan(15);
  });

  it("keeps walking from frame to frame: its uneven steps to keep up never drop its legs to rest mid-stride", async () => {
    for (const reducedMotion of [false, true]) {
      const { joint, walk } = await follower({ reducedMotion });
      walk(1, 3);
      // At a walk the two legs are never both at rest together, except as the cycle passes through its middle; a
      // frame that dropped the walk would put every joint at rest at once.
      let rests = 0;
      walk(2, 3, () => {
        if (turned(joint("LeftUpLeg")) === 0 && turned(joint("LeftLeg")) === 0 && turned(joint("Tail")) === 0) rests += 1;
      });
      expect(rests, `reduced motion ${reducedMotion}`).toBe(0);
    }
  });

  it("hops along as a whole while its model has not arrived, as it always has", async () => {
    polyfork.arrives = false;
    const { body, walk } = await follower();
    let hop = 0;
    walk(1, 3, () => {
      hop = Math.max(hop, body.position.y);
    });
    expect(hop).toBeGreaterThan(0.04);
    expect(hop).toBeLessThanOrEqual(0.06 + 1e-9);
    expect(body.rotation.z).toBe(0);
    walk(2, 0);
    expect(body.position.y).toBe(0);
  });

  it("is taken out of the scene whole, and a new one starts from rest", async () => {
    const { it: one, scene, walk } = await follower();
    walk(1, 3);
    one.set(null);
    expect(scene.children).toHaveLength(0);
    one.set(SPEC);
    await settle();
    const legs = scene.children[0].children[0].getObjectByName("LeftUpLeg");
    expect(turned(legs)).toBe(0);
  });
});

describe("the companions' rigs, shared by the garden and the follower", () => {
  it("has a body plan for every animal, and every plan is one it knows", () => {
    for (const [asset, plan] of Object.entries(PLAN_OF)) expect(PLANS[plan], asset).toBeTruthy();
  });

  it("walks a bird's two legs half a cycle apart and wags as it goes", () => {
    const model = duck();
    const joints = readJoints(THREE, model, { rig: DUCK_RIG });
    const poser = createPoser(THREE);
    poser.gait(joints, "bird", Math.PI / 2);
    expect(turned(model.getObjectByName("LeftUpLeg"))).toBeCloseTo(PLANS.bird.swing, 3);
    expect(turned(model.getObjectByName("RightUpLeg"))).toBeCloseTo(-PLANS.bird.swing, 3);
    poser.rest(joints);
    expect(turned(model.getObjectByName("LeftUpLeg"))).toBe(0);
    // A run is the same walk, wider.
    poser.gait(joints, "bird", Math.PI / 2, 1.35);
    expect(turned(model.getObjectByName("LeftUpLeg"))).toBeCloseTo(PLANS.bird.swing * 1.35, 3);
  });

  it("mirrors a right-hand joint whose range runs the other way from its twin", () => {
    const model = new THREE.Group();
    for (const name of ["LeftWing", "RightWing"]) {
      const node = new THREE.Object3D();
      node.name = name;
      model.add(node);
    }
    const joints = readJoints(THREE, model, { rig: { LeftWing: { axis: "x", range: [0, -80] }, RightWing: { axis: "x", range: [0, 80] } } });
    expect(joints.get("LeftWing").flip).toBe(1);
    expect(joints.get("RightWing").flip).toBe(-1);
  });

  it("says what a walk and a run are for each plan", () => {
    expect(walkPaceOf("bird", 0.62)).toBeCloseTo(0.682, 3);
    expect(walkPaceOf("quad", 1)).toBeCloseTo(1.4, 3);
    expect(isRun("bird", 0.62, 1)).toBe(false);
    expect(isRun("bird", 0.62, 3)).toBe(true);
  });
});
