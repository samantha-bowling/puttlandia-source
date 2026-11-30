// A game controller (the browser's Gamepad API): Xbox, PlayStation and Switch Pro controllers all report the same
// "standard" layout, named here by the Xbox face (A below, B right, X left, Y above). Read once a frame by whoever
// is listening (src/game/walk-input.js in a scene, src/components/game/PadMenus.jsx over a dialog); nothing is
// read until a controller has been touched, so a page without one costs nothing.
//
// What a scene does with it (owner, 2026-11-24): the left stick walks (src/game/steer.js), the right stick looks,
// the bumpers turn the view an eighth, up and down on the cross zoom (and so change views), the right stick
// pressed in brings the view back, X held jogs, A does what is in front of the citizen. Over a dialog, A presses
// the button in focus, B closes it, the cross moves between its buttons.

export const BUTTON = Object.freeze({ a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 });
const NAMES = Object.keys(BUTTON);

export const PAD = Object.freeze({
  // How far a stick must lean before it counts (worn sticks rest a little off the middle).
  dead: 0.2,
  // Radians a second the right stick turns the view, and the share of a tilt it gives a second, pushed fully.
  look: 2.6,
  tilt: 1.2,
  // A trigger counts as pressed past this.
  trigger: 0.5,
});

// The first connected controller with the standard layout (or, failing that, any), else null.
export function firstPad(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav || typeof nav.getGamepads !== "function") return null;
  let list;
  try {
    list = nav.getGamepads();
  } catch {
    return null;
  }
  let any = null;
  for (const pad of list || []) {
    if (!pad || !pad.connected) continue;
    if (pad.mapping === "standard") return pad;
    any = any || pad;
  }
  return any;
}

// A stick's lean past the dead middle, rescaled so just past it is 0 and the rim is 1, the way kept.
export function stick(x, y, dead = PAD.dead) {
  const len = Math.hypot(x, y);
  if (len < dead) return { x: 0, y: 0 };
  const k = Math.min(1, (len - dead) / (1 - dead)) / len;
  return { x: x * k, y: y * k };
}

// Reads a controller a frame at a time: { left, right, down, pressed, triggers } — the sticks ({ x, y }, y down),
// the buttons held (a Set of names), those pressed since the last read, and how far each trigger is squeezed
// ({ lt, rt }, 0 to 1; a controller whose triggers are only on or off gives 0 or 1). Null while no controller is there. A button already
// held when reading starts is not "pressed" (the A that opened a scene does not also act in it).
export function createPadReader({ nav } = {}) {
  let was = null;
  let lastStamp = -1;
  return {
    read() {
      const pad = firstPad(nav);
      if (!pad) {
        was = null;
        return null;
      }
      const down = new Set();
      NAMES.forEach((name, i) => {
        const button = pad.buttons?.[i];
        if (!button) return;
        const value = typeof button === "object" ? button.value : button;
        const on = typeof button === "object" ? Boolean(button.pressed) || value > PAD.trigger : value > PAD.trigger;
        if (on) down.add(name);
      });
      const pressed = new Set();
      if (was) for (const name of down) if (!was.has(name)) pressed.add(name);
      was = down;
      const axes = pad.axes || [];
      const left = stick(axes[0] || 0, axes[1] || 0);
      const right = stick(axes[2] || 0, axes[3] || 0);
      if (pad.timestamp !== lastStamp && (down.size || left.x || left.y || right.x || right.y)) markPadUsed(pad.id);
      lastStamp = pad.timestamp;
      const squeeze = (i) => {
        const button = pad.buttons?.[i];
        if (!button) return 0;
        const value = typeof button === "object" ? button.value : button;
        return Math.max(0, Math.min(1, Number(value) || (button.pressed ? 1 : 0)));
      };
      return { left, right, down, pressed, triggers: { lt: squeeze(BUTTON.lt), rt: squeeze(BUTTON.rt) } };
    },
  };
}

// When a controller was last used, so a buzz (src/lib/haptics.js) can rumble it instead of, or as well as, a phone.
let usedAt = -Infinity;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
export function markPadUsed(id) {
  usedAt = now();
  notePad(id);
}
export function padInUse(withinMs = 60000) {
  return now() - usedAt < withinMs;
}

// A buzz on the controller: `pattern` as navigator.vibrate takes it (ms, or [on, off, on, ...]), played as one
// rumble as long as its "on" parts, a little stronger for a longer buzz. Decoration: anything wrong is ignored.
export function rumblePad(pattern, nav) {
  if (!padInUse()) return;
  const pad = firstPad(nav);
  const actuator = pad?.vibrationActuator;
  if (!actuator || typeof actuator.playEffect !== "function") return;
  const parts = Array.isArray(pattern) ? pattern : [pattern];
  const duration = parts.reduce((sum, ms, i) => (i % 2 === 0 ? sum + ms : sum), 0);
  if (!(duration > 0)) return;
  const strength = Math.min(1, 0.35 + duration / 80);
  try {
    const played = actuator.playEffect("dual-rumble", { startDelay: 0, duration: Math.max(20, duration * 2), weakMagnitude: strength, strongMagnitude: strength * 0.5 });
    if (played && typeof played.catch === "function") played.catch(() => {});
  } catch {
    // A controller that cannot rumble.
  }
}

// Whether a controller is on the page's buttons rather than in the scene (src/components/game/PadMenus.jsx: Select
// in a scene hands it to the buttons over it, B hands it back). The scenes ignore it while it is.
let onPage = false;
export function padOnPage() {
  return onPage;
}
export function setPadOnPage(value) {
  onPage = Boolean(value);
}
// A scene's canvas says it reads a controller itself (data-pad-scene), so the page's buttons wait for Select.
export function markPadScene(canvas, on = true) {
  if (!canvas || typeof canvas.setAttribute !== "function") return;
  if (on) canvas.setAttribute("data-pad-scene", "");
  else canvas.removeAttribute("data-pad-scene");
}

// Which way the screens show their button prompts (src/design/pad.jsx): whether a controller is what the player is
// using now (it was touched more recently than the mouse, a finger or a key), and which kind, from its name, so the
// prompts read as the buttons in hand: "xbox" (the standard layout's own names, and any controller not known),
// "playstation" or "switch". Read through usePad (src/lib/use-pad.js).
let padNow = Object.freeze({ active: false, family: "xbox" });
const padListeners = new Set();
export function padFamily(id = "") {
  const name = String(id).toLowerCase();
  if (/054c|playstation|dualsense|dualshock/.test(name)) return "playstation";
  if (/057e|nintendo|switch|pro controller|joy-con/.test(name)) return "switch";
  return "xbox";
}
function setPadNow(next) {
  if (next.active === padNow.active && next.family === padNow.family) return;
  padNow = Object.freeze(next);
  for (const fn of padListeners) fn();
}
function notePad(id) {
  setPadNow({ active: true, family: id === undefined ? padNow.family : padFamily(id) });
}
let awayInstalled = false;
function installAway() {
  if (awayInstalled || typeof window === "undefined") return;
  awayInstalled = true;
  // The game's own Escape for a controller's B or Start (PadMenus, hole/input.js) is not the player picking up a keyboard.
  const away = (event) => {
    if (event && event.isTrusted === false) return;
    setPadNow({ active: false, family: padNow.family });
  };
  window.addEventListener("pointerdown", away, { capture: true, passive: true });
  window.addEventListener("keydown", away, { capture: true });
}
export function padNowState() {
  return padNow;
}
export function subscribePad(fn) {
  installAway();
  padListeners.add(fn);
  return () => padListeners.delete(fn);
}
