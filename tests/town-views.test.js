import { describe, expect, it, vi } from "vitest";
import { EYE, LOOK, STREET, TILT, TOWN_VIEWS, streetGoal, townView } from "@/game/town/camera";
import { createWalkInput } from "@/game/walk-input";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { VIEW_CHOICES } from "@/components/game/town/ViewChooser";
import { t } from "@/lib/i18n";

// Puttington's three views (src/game/town/camera.js; owner, 2026-11-23): overhead, over the shoulder, through the eyes.
const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
const goal = (kind, position, facing, view) => {
  const pos = vec();
  const look = vec();
  streetGoal(kind, position, facing, view, pos, look);
  return { pos, look };
};

describe("town views", () => {
  it("has three, overhead first and by default, and reads anything else as overhead", () => {
    expect(TOWN_VIEWS).toEqual(["overhead", "street", "eye"]);
    expect(DEFAULT_SETTINGS.townView).toBe("overhead");
    expect(townView("street")).toBe("street");
    expect(townView("eye")).toBe("eye");
    for (const odd of [undefined, null, "", "first-person", 3]) expect(townView(odd)).toBe("overhead");
  });

  it("offers the same three in the chooser, each with words in English", () => {
    expect(VIEW_CHOICES.map((choice) => choice.value)).toEqual(TOWN_VIEWS);
    for (const { label, sub } of VIEW_CHOICES) {
      expect(t(label, "en")).not.toBe(label);
      expect(t(sub, "en")).not.toBe(sub);
    }
    for (const key of ["townViewTitle", "townViewKey", "townViewNote", "setTownView", "setTownViewSub", "townToMapShort"]) expect(t(key, "en")).not.toBe(key);
  });

  it("looks the way the citizen faces through their eyes, from their eyes' height", () => {
    // Facing +z (0 radians).
    const { pos, look } = goal("eye", { x: 2, z: 3 }, 0);
    expect(pos.y).toBe(EYE.height);
    expect(pos.x).toBeCloseTo(2);
    expect(pos.z).toBeCloseTo(3 + EYE.ahead);
    expect(look.z).toBeGreaterThan(pos.z + 5);
    expect(look.x).toBeCloseTo(pos.x);
    expect(look.y).toBeCloseTo(EYE.height);
  });

  it("stands behind the citizen and to their right over the shoulder, looking past them", () => {
    // Facing north (-z, PI radians): behind is +z, their right is +x.
    const { pos, look } = goal("street", { x: 0, z: 0 }, Math.PI);
    expect(pos.z).toBeCloseTo(STREET.back);
    expect(pos.x).toBeCloseTo(STREET.side);
    expect(pos.y).toBe(STREET.up);
    expect(look.z).toBeLessThan(pos.z - 5);
    expect(look.y).toBeLessThan(pos.y);
  });

  it("turns with the player's drag and looks up and down only so far", () => {
    const ahead = goal("eye", { x: 0, z: 0 }, 0).look;
    const turned = goal("eye", { x: 0, z: 0 }, 0, { yaw: Math.PI / 2 }).look;
    expect(turned.x).toBeGreaterThan(ahead.x + 5);
    const pitch = (tilt) => {
      const { pos, look } = goal("eye", { x: 0, z: 0 }, 0, { tilt });
      return Math.atan2(look.y - pos.y, look.z - pos.z);
    };
    // The ends of the drag's own range reach the limits (and nothing goes past them).
    expect(pitch(TILT.max)).toBeCloseTo(-LOOK.down, 5);
    expect(pitch(TILT.min)).toBeCloseTo(LOOK.up, 5);
    expect(pitch(99)).toBeCloseTo(-LOOK.down, 5);
    expect(pitch(-99)).toBeCloseTo(LOOK.up, 5);
    // A drag down looks down, as it tips the overhead view down.
    expect(pitch(1.2)).toBeLessThan(0);
  });

  it("lets a pinch bring the shoulder view in or out only a little", () => {
    const near = goal("street", { x: 0, z: 0 }, 0, { zoom: 0.01 }).pos;
    const far = goal("street", { x: 0, z: 0 }, 0, { zoom: 99 }).pos;
    expect(-near.z).toBeCloseTo(STREET.back * STREET.zoomMin);
    expect(-far.z).toBeCloseTo(STREET.back * STREET.zoomMax);
  });
});

describe("keys held to walk (walk-input.js steer)", () => {
  // A canvas that only keeps its listeners.
  function rig({ paused = false } = {}) {
    const listeners = {};
    const canvas = { addEventListener: (type, fn) => (listeners[type] = fn), removeEventListener: (type) => delete listeners[type] };
    const cam = { view: { base: 0, goalYaw: 0, dragged: false, away: false }, heading: () => 0, turn() {}, zoom() {}, recenter() {}, size: () => ({ width: 390, height: 844 }) };
    const input = createWalkInput({ canvas, cam, emit() {}, isPaused: () => paused, isActive: () => true, onTap() {} });
    const key = (type, k, extra = {}) => listeners[type]?.({ key: k, code: extra.code, preventDefault() {}, repeat: false, ...extra });
    return { key, input, listeners };
  }

  it("holds a way while a key is down, and lets it go on key up", () => {
    const { key, input } = rig();
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    key("keydown", "w", { code: "KeyW" });
    key("keydown", "w", { code: "KeyW", repeat: true });
    expect(input.steer()).toEqual({ side: 0, forward: 1 });
    key("keyup", "w", { code: "KeyW" });
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
  });

  it("goes diagonally with two keys, and two opposite keys cancel", () => {
    const { key, input } = rig();
    key("keydown", "w", { code: "KeyW" });
    key("keydown", "ArrowRight", { code: "ArrowRight" });
    expect(input.steer()).toEqual({ side: 1, forward: 1 });
    key("keydown", "s", { code: "KeyS" });
    expect(input.steer()).toEqual({ side: 1, forward: 0 });
  });

  it("knows W A S D by where they are on the keyboard (AZERTY types z q s d there)", () => {
    const { key, input } = rig();
    key("keydown", "z", { code: "KeyW" });
    key("keydown", "q", { code: "KeyA" });
    expect(input.steer()).toEqual({ side: -1, forward: 1 });
  });

  it("lets everything go when the canvas loses focus or a dialog resets it, and leaves the browser's shortcuts alone", () => {
    const { key, input, listeners } = rig();
    key("keydown", "d", { code: "KeyD" });
    listeners.blur();
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    key("keydown", "d", { code: "KeyD" });
    input.reset();
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    key("keydown", "s", { code: "KeyS", ctrlKey: true });
    key("keydown", "a", { code: "KeyA", metaKey: true });
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
  });

  it("holds nothing while paused", () => {
    const { key, input } = rig({ paused: true });
    key("keydown", "w", { code: "KeyW" });
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
  });
});

describe("the thumbstick at street level (walk-input.js)", () => {
  // A 400 x 800 canvas at the page's top left, a stick allowed or not, and what it says to draw.
  function rig({ here = true } = {}) {
    const listeners = {};
    const canvas = { addEventListener: (type, fn) => (listeners[type] = fn), removeEventListener: (type) => delete listeners[type], getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }) };
    const cam = { view: { base: 0, goalYaw: 0, dragged: false, away: false }, heading: () => 0, turns: 0, turn() { cam.turns += 1; }, zoom() {}, recenter() {}, size: () => ({ width: 400, height: 800 }) };
    const said = [];
    const taps = [];
    const input = createWalkInput({ canvas, cam, emit: (name, state) => name === "stick" && said.push(state), isPaused: () => false, isActive: () => true, onTap: (x, y) => taps.push([x, y]), stickHere: () => here });
    const touch = (type, id, x, y, pointerType = "touch") => listeners[type]?.({ pointerId: id, pointerType, clientX: x, clientY: y });
    return { input, touch, said, taps, cam };
  }

  it("holds a stick where a thumb goes down at the lower left, and walks the way it is pushed", () => {
    const { input, touch, said } = rig();
    touch("pointerdown", 1, 80, 650);
    expect(said.at(-1)).toMatchObject({ active: true, x: 80, y: 650, dx: 0, dy: 0 });
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    touch("pointermove", 1, 80, 600);
    const up = input.steer();
    expect(up.forward).toBeGreaterThan(0.9);
    expect(up.side).toBeCloseTo(0);
    expect(up.jog).toBeUndefined();
    touch("pointerup", 1, 80, 600);
    expect(said.at(-1)).toEqual({ active: false });
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
  });

  it("jogs when pushed past the ring, and the ring follows a thumb that wanders far", () => {
    const { input, touch, said } = rig();
    touch("pointerdown", 1, 80, 650);
    touch("pointermove", 1, 160, 650);
    const pushed = input.steer();
    expect(pushed.side).toBeCloseTo(1);
    expect(pushed.jog).toBe(true);
    touch("pointermove", 1, 300, 650);
    const ring = said.at(-1);
    expect(300 - ring.x).toBeCloseTo(52 * 1.7);
    expect(ring.dx).toBeCloseTo(52);
  });

  it("leaves the rest of the screen to taps and drags, and a second thumb turns the view while the first walks", () => {
    const { input, touch, taps, cam } = rig();
    touch("pointerdown", 1, 300, 200);
    touch("pointerup", 1, 300, 200);
    expect(taps).toHaveLength(1);
    touch("pointerdown", 2, 80, 650);
    touch("pointermove", 2, 80, 600);
    touch("pointerdown", 3, 300, 300);
    touch("pointermove", 3, 340, 300);
    expect(cam.turns).toBe(1);
    expect(input.steer().forward).toBeGreaterThan(0.9);
  });

  it("still takes a quick tap at the lower left as a tap", () => {
    const { touch, taps, said } = rig();
    touch("pointerdown", 1, 80, 650);
    touch("pointerup", 1, 82, 651);
    expect(taps).toEqual([[82, 651]]);
    expect(said.at(-1)).toEqual({ active: false });
  });

  it("is not there looking down, nor for a mouse", () => {
    const off = rig({ here: false });
    off.touch("pointerdown", 1, 80, 650);
    expect(off.said).toHaveLength(0);
    const mouse = rig();
    mouse.touch("pointerdown", 1, 80, 650, "mouse");
    expect(mouse.said).toHaveLength(0);
    mouse.touch("pointermove", 1, 80, 600, "mouse");
    expect(mouse.input.steer()).toEqual({ side: 0, forward: 0 });
  });
});

describe("zooming from one view into the next (town/camera.js zoomTo)", async () => {
  const { resolve } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const { THREE_MODULE_URL } = await import("@/game/cdn");
  const { createTownCamera, PUSH, ZOOM_LADDER } = await import("@/game/town/camera");
  const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

  function rig({ mode = "walk", view = "overhead", facing = 0.4, at = { x: 1, z: 2 } } = {}) {
    const events = [];
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#ffffff", 40, 150);
    const state = { mode };
    const cam = createTownCamera({
      THREE,
      container: { clientWidth: 390, clientHeight: 844 },
      renderer: { setSize() {} },
      camera: new THREE.PerspectiveCamera(50, 390 / 844, 0.1, 400),
      scene,
      sun: new THREE.DirectionalLight(),
      archGroup: new THREE.Group(),
      reducedMotion: true,
      emit: (name, value) => events.push([name, value]),
      getMode: () => state.mode,
      getPosition: () => at,
      getFacing: () => facing,
      view,
    });
    cam.resize();
    const views = () => events.filter(([name]) => name === "view").map(([, kind]) => kind);
    // A pinch: many small steps, as walk-input.js sends them.
    const pinch = (factor, steps = 60) => {
      for (let i = 0; i < steps; i++) cam.zoom(factor);
    };
    return { cam, views, pinch, state, events };
  }

  it("goes overhead, over the shoulder, into the eyes as a pinch goes on, and back out the same way", () => {
    const { cam, views, pinch } = rig();
    expect(ZOOM_LADDER).toEqual(["overhead", "street", "eye"]);
    // Overhead from 1 to its closest (0.55), then PUSH past it.
    pinch(0.95, 16);
    expect(cam.kind()).toBe("street");
    // Over the shoulder from the usual distance to its near end, then PUSH past it.
    pinch(0.95, 11);
    expect(cam.kind()).toBe("eye");
    // There is nothing nearer than the eyes.
    pinch(0.95, 40);
    expect(cam.kind()).toBe("eye");
    pinch(1.05, 5);
    expect(cam.kind()).toBe("street");
    pinch(1.05, 20);
    expect(cam.kind()).toBe("overhead");
    expect(views()).toEqual(["street", "eye", "street", "overhead"]);
    // One long pinch carries on through every view.
    const long = rig();
    long.pinch(0.95, 80);
    expect(long.cam.kind()).toBe("eye");
    expect(long.views()).toEqual(["street", "eye"]);
  });

  it("does not change view for a pinch that only reaches the end of a view's zoom", () => {
    const { cam, views } = rig();
    // Down to the overhead view's closest (0.55), and a little past it, but not PUSH past it.
    while (cam.view.goalZoom > 0.5501) cam.zoom(0.97);
    const past = 0.99;
    let pushed = 1;
    while (pushed * past > PUSH + 0.02) {
      cam.zoom(past);
      pushed *= past;
    }
    expect(cam.kind()).toBe("overhead");
    // Pinching back out starts again from nothing.
    cam.zoom(1.02);
    for (let i = 0; i < 4; i++) cam.zoom(0.99);
    expect(cam.kind()).toBe("overhead");
    expect(views()).toEqual([]);
  });

  it("comes down behind the citizen, looking the way they face, and goes back up looking the same way", () => {
    const facing = 2.1;
    const { cam, pinch, events } = rig({ facing });
    // The player had turned the overhead view right round; coming down still puts the camera behind the citizen.
    cam.turn(2.4);
    cam.update(1 / 60);
    pinch(0.95, 16);
    expect(cam.kind()).toBe("street");
    expect(cam.wrapAngle(cam.heading() - (facing + Math.PI))).toBeCloseTo(0, 5);
    // At the usual distance, so nothing is "away" and the recenter key stays put.
    expect(cam.view.goalZoom).toBe(1);
    expect(events.filter(([name]) => name === "camera").at(-1)[1].away).toBe(false);
    cam.turn(0.6);
    pinch(0.95, 11);
    expect(cam.kind()).toBe("eye");
    expect(cam.wrapAngle(cam.heading() - (facing + Math.PI))).toBeCloseTo(0, 5);
    // Coming out of the eyes is arriving over the shoulder again: behind the citizen. Then up to overhead, which keeps
    // the way the camera looks.
    cam.turn(-0.5);
    pinch(1.05, 5);
    expect(cam.kind()).toBe("street");
    expect(cam.wrapAngle(cam.heading() - (facing + Math.PI))).toBeCloseTo(0, 5);
    const atStreet = cam.wrapAngle(cam.heading());
    pinch(1.05, 20);
    expect(cam.kind()).toBe("overhead");
    expect(cam.wrapAngle(cam.heading() - atStreet)).toBeCloseTo(0, 5);
  });

  it("keeps looking the same way coming back up out on the Big Loop, with no swing after", () => {
    // Out on the Big Loop the overhead view's base turn faces the town.
    const { cam, pinch } = rig({ facing: -1.2, at: { x: 26, z: 9 } });
    pinch(0.95, 16);
    expect(cam.kind()).toBe("street");
    cam.update(1 / 60);
    const before = cam.wrapAngle(cam.heading());
    pinch(1.05, 30);
    expect(cam.kind()).toBe("overhead");
    expect(cam.wrapAngle(cam.heading() - before)).toBeCloseTo(0, 5);
    // A second later the overhead view still looks that way (the base turn did not swing it round).
    for (let i = 0; i < 60; i++) cam.update(1 / 60);
    expect(cam.wrapAngle(cam.view.base + cam.view.yaw - before)).toBeCloseTo(0, 3);
  });

  it("forgets how far a pinch went past an end once the fingers pause", () => {
    let now = 1000;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
    try {
      const { cam } = rig();
      while (cam.view.goalZoom > 0.5501) cam.zoom(0.97);
      // Most of the way to PUSH, then a pause.
      cam.zoom(0.9);
      expect(cam.kind()).toBe("overhead");
      now += 1000;
      // A small new zoom on its own does not tip it over.
      cam.zoom(0.95);
      expect(cam.kind()).toBe("overhead");
    } finally {
      clock.mockRestore();
    }
  });

  it("leaves the view alone while choosing a citizen or while a layer frames the camera", () => {
    const choosing = rig({ mode: "choose" });
    choosing.pinch(0.9, 120);
    expect(choosing.cam.kind()).toBe("overhead");
    const framed = rig();
    framed.cam.setFrame({ kind: "stage", pos: { x: 0, y: 3, z: 6 }, look: { x: 0, y: 1, z: 0 } });
    expect(framed.cam.framing()).toBeTruthy();
    framed.pinch(0.9, 120);
    expect(framed.cam.kind()).toBe("overhead");
  });
});
