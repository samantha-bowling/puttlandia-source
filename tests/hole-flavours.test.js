import { describe, expect, it } from "vitest";
import { holeDress, setHoleDress } from "@/lib/hole-aids";
import { createFlavours } from "@/game/hole/flavours";

// Milestone 3 step 3.6: the flavour permits drawn on the hole (src/game/hole/flavours.js). Drawing only: the world is
// frozen here, so any write to it throws.

class Obj {
  constructor() {
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { Object.assign(this, { x, y, z }); }, setScalar(v) { Object.assign(this, { x: v, y: v, z: v }); } };
    this.children = [];
    this.visible = true;
    this.material = { opacity: 0 };
  }
  add(...kids) {
    this.children.push(...kids);
  }
}
const Geo = class {};
const THREE = { Group: Obj, RingGeometry: Geo, PlaneGeometry: Geo, SphereGeometry: Geo, CylinderGeometry: Geo, CircleGeometry: Geo };
const kit = { standard: () => ({}), flat: () => ({ opacity: 0 }), mesh: () => new Obj(), decal: () => new Obj() };

const deepFreeze = (o) => {
  for (const v of Object.values(o)) if (v && typeof v === "object") deepFreeze(v);
  return Object.freeze(o);
};

function build(ids, ball = { x: 0, z: 2, vx: 0, vz: -1, pipe: null }) {
  const hole = deepFreeze({ par: 2, tee: { x: 0, z: 8 }, cup: { x: 0, z: 0 } });
  const scene = new Obj();
  const course = new Obj();
  const mill = { obs: deepFreeze({ type: "windmill", x: 0, z: 4, radius: 0.8 }), root: new Obj(), slot: new Obj(), spec: {} };
  const bird = { obs: deepFreeze({ type: "flamingo", x: 1, z: 3, radius: 0.5 }), root: new Obj(), slot: new Obj(), spec: { lift: 0 } };
  const flag = { root: new Obj() };
  const flavours = createFlavours({ THREE, hole, scene, course, visuals: [mill, bird], flag, ...kit, surfaceAt: () => 0, reducedMotion: false, dress: new Set(ids) });
  const world = deepFreeze({ ball, sunk: false });
  return { flavours, scene, course, mill, bird, flag, world };
}

describe("the hole's dress", () => {
  it("is what a layer sets, cleaned, and gone when it is cleared", () => {
    const stop = setHoleDress("test", ["iced-cup", "Bad Id", 7, "moon-dust"]);
    expect([...holeDress()]).toEqual(["iced-cup", "moon-dust"]);
    stop();
    expect(holeDress().size).toBe(0);
    setHoleDress("test", ["courtesy-bow"]);
    setHoleDress("test", []);
    expect(holeDress().size).toBe(0);
  });
});

describe("the flavour permits on the hole", () => {
  it("draw nothing when none is on", () => {
    const { flavours, scene, course, flag, world } = build([]);
    flavours.update(1 / 60, 1, world);
    flavours.finish(1);
    flavours.reset();
    expect(scene.children.length + course.children.length).toBe(0);
    expect(flag.root.position.y).toBe(0);
  });

  it("only draw, never touching the world, whatever is on", () => {
    const { flavours, scene, course, world } = build(["iced-cup", "courtesy-bow", "standing-ovation", "moon-dust"]);
    expect(course.children.length).toBeGreaterThan(0);
    expect(scene.children.length).toBeGreaterThan(0);
    expect(() => {
      for (let i = 0; i < 120; i++) flavours.update(1 / 60, i / 60, world);
      flavours.finish(2);
      for (let i = 0; i < 200; i++) flavours.update(1 / 60, 2 + i / 60, world);
      flavours.reset();
    }).not.toThrow();
  });

  it("bow a windmill once the ball has gone past it, and stand it straight on a new start", () => {
    const near = build(["courtesy-bow"], { x: 0, z: 4.2, vx: 0, vz: -1 });
    near.flavours.update(1 / 60, 0, near.world);
    expect(near.mill.root.rotation.x).toBe(0);
    const past = { ...near.world, ball: { x: 0, z: 1, vx: 0, vz: -1 } };
    near.flavours.update(0.3, 0.3, deepFreeze(past));
    expect(near.mill.root.rotation.x).toBeLessThan(0);
    near.flavours.reset();
    expect(near.mill.root.rotation.x).toBe(0);
  });

  it("applaud par or better, never worse", () => {
    const good = build(["standing-ovation"]);
    good.flavours.finish(3);
    good.flavours.update(0.5, 1, good.world);
    expect(good.course.children.every((g) => !g.visible)).toBe(true);
    good.flavours.finish(2);
    good.flavours.update(0.5, 1, good.world);
    expect(good.course.children.some((g) => g.visible)).toBe(true);
  });
});
