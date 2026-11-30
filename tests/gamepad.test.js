import { afterEach, describe, expect, it, vi } from "vitest";
import { BUTTON, createPadReader, stick } from "@/game/gamepad";
import { createWalkInput } from "@/game/walk-input";
import { padOverDialog } from "@/components/game/PadMenus";

// A controller the test holds: sticks and buttons by name, read through a stand-in navigator.
function fakePad() {
  const state = { axes: [0, 0, 0, 0], down: new Set(), stamp: 0 };
  const nav = {
    getGamepads: () => [
      {
        connected: true,
        mapping: "standard",
        timestamp: (state.stamp += 1),
        axes: state.axes,
        buttons: Object.keys(BUTTON).map((name) => ({ pressed: state.down.has(name), value: state.down.has(name) ? 1 : 0 })),
      },
    ],
  };
  return { state, nav };
}

describe("reading a controller (gamepad.js)", () => {
  it("ignores a stick resting a little off the middle, and reaches 1 at the rim", () => {
    expect(stick(0.1, 0.12)).toEqual({ x: 0, y: 0 });
    const rim = stick(0, -1);
    expect(rim.y).toBeCloseTo(-1);
    expect(stick(0, 0.6).y).toBeCloseTo(0.5);
  });

  it("says which buttons were pressed since the last read, not those already held when reading began", () => {
    const { state, nav } = fakePad();
    state.down.add("a");
    const reader = createPadReader({ nav });
    expect(reader.read().pressed.size).toBe(0);
    expect(reader.read().pressed.size).toBe(0);
    state.down.delete("a");
    reader.read();
    state.down.add("a");
    expect([...reader.read().pressed]).toEqual(["a"]);
  });

  it("reads nothing with no controller there", () => {
    expect(createPadReader({ nav: { getGamepads: () => [null] } }).read()).toBeNull();
    expect(createPadReader({ nav: {} }).read()).toBeNull();
  });
});

describe("a controller in a scene (walk-input.js update)", () => {
  function rig({ paused = false } = {}) {
    const { state, nav } = fakePad();
    const canvas = { addEventListener() {}, removeEventListener() {} };
    const turns = [];
    const zooms = [];
    let recentred = 0;
    const cam = { view: { base: 0, goalYaw: 0, dragged: false, away: false }, heading: () => 0, turn: (yaw, tilt = 0) => turns.push([yaw, tilt]), zoom: (f) => zooms.push(f), recenter: () => (recentred += 1), size: () => ({ width: 400, height: 800 }) };
    const acts = [];
    const input = createWalkInput({ canvas, cam, emit() {}, isPaused: () => paused, isActive: () => true, onTap() {}, onAct: () => acts.push(1), nav });
    const frame = () => input.update(1 / 60);
    return { state, input, frame, turns, zooms, acts, recentred: () => recentred };
  }

  it("walks with the left stick, and jogs with X held", () => {
    const { state, input, frame } = rig();
    frame();
    state.axes[1] = -1;
    frame();
    expect(input.steer().forward).toBeCloseTo(1);
    expect(input.steer().jog).toBeUndefined();
    state.down.add("x");
    frame();
    expect(input.steer().jog).toBe(true);
    state.axes[1] = 0;
    state.down.clear();
    frame();
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
  });

  it("looks round with the right stick, turns an eighth with the bumpers, zooms on the cross, and comes back with the right stick pressed in", () => {
    const { state, frame, turns, zooms, recentred } = rig();
    frame();
    state.axes[2] = 1;
    frame();
    expect(turns.at(-1)[0]).toBeLessThan(0);
    state.axes[2] = 0;
    state.down.add("lb");
    frame();
    expect(turns.at(-1)[0]).toBeCloseTo(Math.PI / 4);
    frame();
    expect(turns.filter(([yaw]) => Math.abs(yaw - Math.PI / 4) < 1e-9)).toHaveLength(1);
    state.down = new Set(["up"]);
    frame();
    expect(zooms).toEqual([0.85]);
    state.down = new Set(["rs"]);
    frame();
    expect(recentred()).toBe(1);
  });

  it("does what is in front once for each press of A", () => {
    const { state, frame, acts } = rig();
    frame();
    state.down.add("a");
    frame();
    frame();
    expect(acts).toHaveLength(1);
  });

  it("does nothing while a dialog is up", () => {
    const { state, input, frame, acts, turns } = rig({ paused: true });
    frame();
    state.axes[1] = -1;
    state.axes[2] = 1;
    state.down.add("a");
    frame();
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    expect(acts).toHaveLength(0);
    expect(turns).toHaveLength(0);
  });
});

describe("a controller over a dialog (PadMenus.jsx)", () => {
  // A dialog of three buttons in a stand-in document.
  function page() {
    const doc = { activeElement: null, documentElement: { dataset: {} } };
    const button = (name) => {
      const el = {
        name,
        clicks: 0,
        focus() {
          doc.activeElement = el;
        },
        click() {
          el.clicks += 1;
        },
        closest: () => null,
        getAttribute: () => null,
        dispatchEvent: (event) => dialog.heard.push(event.key),
      };
      return el;
    };
    const buttons = [button("cancel"), button("ok"), button("more")];
    const dialog = { heard: [], querySelectorAll: () => buttons, contains: (el) => buttons.includes(el), dispatchEvent: (event) => dialog.heard.push(event.key) };
    return { doc, dialog, buttons };
  }
  afterEach(() => vi.unstubAllGlobals());

  it("moves between the buttons on the cross, presses the one in focus with A, and shows the focus ring", () => {
    const { doc, dialog, buttons } = page();
    padOverDialog(new Set(["down"]), dialog, doc);
    expect(doc.activeElement).toBe(buttons[0]);
    padOverDialog(new Set(["right"]), dialog, doc);
    expect(doc.activeElement).toBe(buttons[1]);
    padOverDialog(new Set(["up"]), dialog, doc);
    padOverDialog(new Set(["up"]), dialog, doc);
    expect(doc.activeElement).toBe(buttons[2]);
    padOverDialog(new Set(["a"]), dialog, doc);
    expect(buttons[2].clicks).toBe(1);
    expect(doc.documentElement.dataset.input).toBe("keyboard");
  });

  it("closes the dialog with B, as Escape does", () => {
    vi.stubGlobal("KeyboardEvent", class {
      constructor(type, init) {
        this.type = type;
        Object.assign(this, init);
      }
    });
    const { doc, dialog } = page();
    expect(padOverDialog(new Set(["b"]), dialog, doc)).toBe(true);
    expect(dialog.heard).toEqual(["Escape"]);
  });

  it("does nothing with no dialog up", () => {
    const { doc } = page();
    expect(padOverDialog(new Set(["a"]), null, doc)).toBe(false);
  });
});

describe("coming back from a dialog (walk-input.js update)", () => {
  it("does not act with the A that closed the dialog", () => {
    const state = { down: new Set(), stamp: 0 };
    const nav = { getGamepads: () => [{ connected: true, mapping: "standard", timestamp: (state.stamp += 1), axes: [0, 0, 0, 0], buttons: Object.keys(BUTTON).map((name) => ({ pressed: state.down.has(name), value: state.down.has(name) ? 1 : 0 })) }] };
    let paused = true;
    const acts = [];
    const input = createWalkInput({ canvas: { addEventListener() {}, removeEventListener() {} }, cam: { view: {}, turn() {}, zoom() {}, recenter() {}, size: () => ({ width: 1, height: 1 }) }, emit() {}, isPaused: () => paused, isActive: () => true, onTap() {}, onAct: () => acts.push(1), nav });
    input.update(1 / 60);
    paused = false;
    state.down.add("a");
    input.update(1 / 60);
    expect(acts).toHaveLength(0);
    state.down.clear();
    input.update(1 / 60);
    state.down.add("a");
    input.update(1 / 60);
    expect(acts).toHaveLength(1);
  });
});

describe("a controller on a screen (PadMenus.jsx padOnScreen)", () => {
  afterEach(async () => {
    const { setPadOnPage } = await import("@/game/gamepad");
    setPadOnPage(false);
  });
  // Buttons laid out in a grid, by name, at their middles.
  function screen(layout, { back = null } = {}) {
    const doc = { activeElement: null, documentElement: { dataset: {} }, body: null };
    const els = Object.entries(layout).map(([name, [x, y]]) => {
      const el = {
        name,
        clicks: 0,
        focus() {
          doc.activeElement = el;
        },
        click() {
          el.clicks += 1;
        },
        closest: () => null,
        getAttribute: () => null,
        hasAttribute: () => false,
        getBoundingClientRect: () => ({ x: x - 20, y: y - 10, width: 40, height: 20 }),
      };
      return el;
    });
    doc.body = { querySelectorAll: () => els };
    doc.querySelector = (sel) => (sel === "[data-pad-back]" ? back : null);
    const by = Object.fromEntries(els.map((el) => [el.name, el]));
    return { doc, by };
  }
  const press = (...names) => ({ pressed: new Set(names), right: { x: 0, y: 0 } });

  it("moves to the nearest button the way pressed, and A presses it", async () => {
    const { padOnScreen } = await import("@/components/game/PadMenus");
    const { doc, by } = screen({ topLeft: [50, 50], topRight: [250, 50], bottomLeft: [50, 200], bottomRight: [250, 210], farRight: [600, 60] });
    padOnScreen(press("down"), { doc });
    expect(doc.activeElement).toBe(by.topLeft);
    padOnScreen(press("right"), { doc });
    expect(doc.activeElement).toBe(by.topRight);
    padOnScreen(press("down"), { doc });
    expect(doc.activeElement).toBe(by.bottomRight);
    padOnScreen(press("left"), { doc });
    expect(doc.activeElement).toBe(by.bottomLeft);
    padOnScreen(press("a"), { doc });
    expect(by.bottomLeft.clicks).toBe(1);
    expect(doc.documentElement.dataset.input).toBe("keyboard");
  });

  it("goes back with B on a screen with a back button", async () => {
    const { padOnScreen } = await import("@/components/game/PadMenus");
    const back = { clicks: 0, click() {
      back.clicks += 1;
    } };
    const { doc } = screen({ one: [10, 10] }, { back });
    padOnScreen(press("b"), { doc });
    expect(back.clicks).toBe(1);
  });

  it("leaves a scene's buttons alone until Select, and B hands the controller back to the scene", async () => {
    const { padOnScreen } = await import("@/components/game/PadMenus");
    const { padOnPage } = await import("@/game/gamepad");
    const { doc, by } = screen({ docket: [50, 700], provinces: [300, 700] });
    const scene = { focused: 0, focus() {
      scene.focused += 1;
    } };
    expect(padOnScreen(press("down"), { doc, scene })).toBe(false);
    expect(doc.activeElement).toBeNull();
    padOnScreen(press("back"), { doc, scene });
    expect(padOnPage()).toBe(true);
    expect(doc.activeElement).toBe(by.docket);
    padOnScreen(press("right"), { doc, scene });
    expect(doc.activeElement).toBe(by.provinces);
    padOnScreen(press("b"), { doc, scene });
    expect(padOnPage()).toBe(false);
    expect(scene.focused).toBe(1);
  });
});

describe("a scene waits while the controller is on the page's buttons (walk-input.js)", () => {
  it("does not walk or act", async () => {
    const { setPadOnPage } = await import("@/game/gamepad");
    const state = { axes: [0, -1, 0, 0], down: new Set(), stamp: 0 };
    const nav = { getGamepads: () => [{ connected: true, mapping: "standard", timestamp: (state.stamp += 1), axes: state.axes, buttons: Object.keys(BUTTON).map((name) => ({ pressed: state.down.has(name), value: state.down.has(name) ? 1 : 0 })) }] };
    const acts = [];
    const input = createWalkInput({ canvas: { addEventListener() {}, removeEventListener() {} }, cam: { view: {}, turn() {}, zoom() {}, recenter() {}, size: () => ({ width: 1, height: 1 }) }, emit() {}, isPaused: () => false, isActive: () => true, onTap() {}, onAct: () => acts.push(1), nav });
    setPadOnPage(true);
    input.update(1 / 60);
    state.down.add("a");
    input.update(1 / 60);
    expect(input.steer()).toEqual({ side: 0, forward: 0 });
    expect(acts).toHaveLength(0);
    setPadOnPage(false);
  });
});

describe("button prompts follow the controller in hand (gamepad.js, design/pad.jsx)", () => {
  it("knows a PlayStation or Switch controller from its name, and calls anything else Xbox", async () => {
    const { padFamily } = await import("@/game/gamepad");
    expect(padFamily("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("playstation");
    expect(padFamily("Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)")).toBe("switch");
    expect(padFamily("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)")).toBe("xbox");
    expect(padFamily("8BitDo something")).toBe("xbox");
  });

  it("names the bottom button by where it is: A on Xbox, a cross on PlayStation, B on Switch", async () => {
    const { padFace } = await import("@/design/pad");
    expect(padFace("a", "xbox")).toBe("A");
    expect(padFace("a", "playstation")).toBe("cross");
    expect(padFace("a", "switch")).toBe("B");
    expect(padFace("b", "switch")).toBe("A");
    expect(padFace("rt", "playstation")).toBe("R2");
  });

  it("says a controller is in use once one is touched, and which kind", async () => {
    const { padNowState } = await import("@/game/gamepad");
    const nav = { getGamepads: () => [{ connected: true, mapping: "standard", id: "DualSense (Vendor: 054c)", timestamp: Math.random(), axes: [0, -1, 0, 0], buttons: [] }] };
    createPadReader({ nav }).read();
    expect(padNowState()).toEqual({ active: true, family: "playstation" });
  });
});
