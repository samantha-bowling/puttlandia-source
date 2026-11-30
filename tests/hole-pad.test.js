import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUTTON } from "@/game/gamepad";
import { PAD_PUTT, createHoleInput } from "@/game/hole/input";

// A buzz reads the player's settings, which want a real page; here it does nothing.
vi.mock("@/lib/haptics", () => ({ BUZZ: { tick: 6, full: 14 }, buzz() {} }));

// A controller the test holds, and a hole's input round it: the ball at the middle, the cup straight up the lane.
function rig({ shaped = false } = {}) {
  const state = { axes: [0, 0, 0, 0], down: new Set(), rt: 0, stamp: 0 };
  const nav = {
    getGamepads: () => [
      {
        connected: true,
        mapping: "standard",
        timestamp: (state.stamp += 1),
        axes: state.axes,
        buttons: Object.keys(BUTTON).map((name) => (name === "rt" ? { pressed: state.rt > 0.5, value: state.rt } : { pressed: state.down.has(name), value: state.down.has(name) ? 1 : 0 })),
      },
    ],
  };
  const canvas = { addEventListener() {}, removeEventListener() {}, style: {} };
  const putts = [];
  const aim = { active: false, source: null, angle: Math.PI, power: 0, startX: 0, startY: 0, pointerId: null };
  const view = { rig: { look: null, peek: null, held: null }, setPeek() {}, longLane: false, shaped, lookAround: vi.fn(() => true), orbitBy() {}, behindBall() {} };
  const input = createHoleInput({
    canvas,
    hole: { cup: { x: 0, z: -6 }, length: 12 },
    world: { ball: { x: 0, z: 0 } },
    interactive: true,
    emit() {},
    overlay: { clearAim() {} },
    aim,
    view,
    putt: (vx, vz) => putts.push({ vx, vz }),
    canPutt: () => true,
    paused: () => false,
    nav,
  });
  const frame = (n = 1) => {
    for (let i = 0; i < n; i++) input.update(1 / 60);
  };
  return { state, frame, putts, aim, view };
}

describe("putting with a controller (hole/input.js)", () => {
  beforeEach(() => vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }));
  afterEach(() => vi.unstubAllGlobals());

  it("aims at the cup when first touched, and the left stick turns the aim", () => {
    const { state, frame, aim } = rig();
    frame();
    state.axes[0] = -1;
    frame(30);
    expect(aim.source).toBe("pad");
    // At the cup is straight down -z (angle pi); half a second of full left turns it by aimRate / 2.
    expect(aim.angle).toBeCloseTo(Math.PI + PAD_PUTT.aimRate * 0.5, 1);
  });

  it("putts at the power the right trigger held, when it is let go", () => {
    const { state, frame, putts } = rig();
    frame();
    for (const v of [0.2, 0.4, 0.6, 0.6, 0.6]) {
      state.rt = v;
      frame();
    }
    state.rt = 0;
    frame();
    expect(putts).toHaveLength(1);
    const speed = Math.hypot(putts[0].vx, putts[0].vz);
    const full = (() => {
      const r = rig();
      r.frame();
      r.state.rt = 1;
      r.frame(3);
      r.state.rt = 0;
      r.frame();
      return Math.hypot(r.putts[0].vx, r.putts[0].vz);
    })();
    expect(speed / full).toBeCloseTo(0.6, 2);
    expect(putts[0].vz).toBeLessThan(0);
  });

  it("lets the putt go by when the trigger is eased off slowly", () => {
    const { state, frame, putts } = rig();
    frame();
    state.rt = 0.6;
    frame(5);
    for (let v = 0.55; v > 0; v -= 0.02) {
      state.rt = v;
      frame();
    }
    state.rt = 0;
    frame();
    expect(putts).toHaveLength(0);
  });

  it("putts with A at the power the cross set, for triggers that are only on or off", () => {
    const { state, frame, putts, aim } = rig();
    frame();
    state.down.add("up");
    frame();
    state.down.clear();
    frame();
    expect(aim.power).toBeCloseTo(0.55);
    state.down.add("a");
    frame();
    expect(putts).toHaveLength(1);
  });

  it("calls the aim off with B", () => {
    const { state, frame, putts, aim } = rig();
    frame();
    state.rt = 0.5;
    frame(3);
    state.down.add("b");
    frame();
    expect(aim.active).toBe(false);
    state.rt = 0;
    state.down.clear();
    frame();
    expect(putts).toHaveLength(0);
  });

  it("looks round with Y, on any hole, as the eye button does", () => {
    const plain = rig();
    plain.frame();
    plain.state.down.add("y");
    plain.frame();
    expect(plain.view.lookAround).toHaveBeenCalledWith(true);
  });
});

describe("coming back from the pause menu (hole/input.js)", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, dispatchEvent: vi.fn() });
    vi.stubGlobal("KeyboardEvent", class {
      constructor(type, init) {
        Object.assign(this, { type }, init);
      }
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("does not pause again with the Start that closed the menu", () => {
    const state = { down: new Set(), stamp: 0 };
    const nav = { getGamepads: () => [{ connected: true, mapping: "standard", timestamp: (state.stamp += 1), axes: [0, 0, 0, 0], buttons: Object.keys(BUTTON).map((name) => ({ pressed: state.down.has(name), value: state.down.has(name) ? 1 : 0 })) }] };
    let paused = true;
    const input = createHoleInput({
      canvas: { addEventListener() {}, removeEventListener() {}, style: {} },
      hole: { cup: { x: 0, z: -6 }, length: 12 },
      world: { ball: { x: 0, z: 0 } },
      interactive: true,
      emit() {},
      overlay: { clearAim() {} },
      aim: { active: false, source: null, angle: 0, power: 0, pointerId: null },
      view: { rig: { look: null, peek: null, held: null }, setPeek() {}, longLane: false, shaped: false, lookAround() {}, orbitBy() {}, behindBall() {} },
      putt() {},
      canPutt: () => true,
      paused: () => paused,
      nav,
    });
    input.update(1 / 60);
    // The menu closes (another reader saw Start first) before this one's next frame.
    paused = false;
    state.down.add("start");
    input.update(1 / 60);
    expect(window.dispatchEvent).not.toHaveBeenCalled();
    state.down.clear();
    input.update(1 / 60);
    state.down.add("start");
    input.update(1 / 60);
    expect(window.dispatchEvent).toHaveBeenCalledTimes(1);
  });
});
