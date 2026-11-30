import { useEffect } from "react";
import { createPadReader, firstPad, padOnPage, setPadOnPage } from "@/game/gamepad";

// A controller on the screens (owner, 2026-11-24). In the 3D scenes the scene reads it itself (src/game/walk-input.js,
// src/game/hole/input.js); everywhere else, and over the scenes when asked, it moves round the page as a keyboard's
// Tab and Enter do, with the keyboard's focus ring:
// - over a dialog: the cross moves between its buttons, A presses the one in focus, B (or Start) closes it as Escape
//   does;
// - on a screen with no scene: the cross moves to the nearest button that way, A presses it, B goes back (the
//   screen's back button, data-pad-back), the right stick scrolls;
// - over a scene: Select (the View button) hands the controller to the buttons over it (the Docket, the provinces),
//   and B or Select hands it back to the scene.
// Nothing runs until a controller has been connected.
const FOCUSABLE = 'button:not([disabled]), a[href], [role="button"]:not([aria-disabled="true"]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
// Pixels a second the right stick scrolls a page, pushed fully.
const SCROLL = 900;

// The dialog on top: the last one open in the page.
export function topDialog(doc = document) {
  const open = [...doc.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((el) => el.getAttribute("data-state") !== "closed" && !el.hidden);
  return open.length ? open[open.length - 1] : null;
}

// Its buttons and fields, in order, that can take focus and are not hidden.
export function focusablesIn(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest("[hidden], [inert]") && el.getAttribute("aria-hidden") !== "true" && !(el.hasAttribute && el.hasAttribute("data-pad-scene")));
}

const showFocus = (doc) => {
  doc.documentElement.dataset.input = "keyboard";
};
const WAYS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// One frame of a controller over a dialog: what was pressed ({ pressed: Set }), the dialog, the page's document.
export function padOverDialog(pressed, dialog, doc = document) {
  if (!dialog || !pressed?.size) return false;
  const items = focusablesIn(dialog);
  const active = doc.activeElement;
  const inside = active && dialog.contains(active) && active !== dialog;
  // B, or Start (which paused a hole: src/game/hole/input.js), closes the dialog as Escape does.
  if (pressed.has("b") || pressed.has("start")) {
    (inside ? active : dialog).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    return true;
  }
  const step = pressed.has("down") || pressed.has("right") ? 1 : pressed.has("up") || pressed.has("left") ? -1 : 0;
  if (step && items.length) {
    showFocus(doc);
    const at = inside ? items.indexOf(active) : -1;
    const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
    items[next].focus();
    return true;
  }
  if (pressed.has("a")) {
    showFocus(doc);
    if (inside && typeof active.click === "function") active.click();
    else if (items.length) items[0].focus();
    return true;
  }
  return false;
}

// Of `items` (each with a box: { x, y, width, height }), the nearest from `from`'s box the way [dx, dy] goes: its
// middle must lie that way, and a button straight on counts nearer than one off to the side. Null if none.
export function nextThatWay(from, items, [dx, dy], boxOf = (el) => el.getBoundingClientRect()) {
  const a = boxOf(from);
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const b = boxOf(el);
    if (!b.width && !b.height) continue;
    const ox = b.x + b.width / 2 - ax;
    const oy = b.y + b.height / 2 - ay;
    const along = ox * dx + oy * dy;
    if (along <= 1) continue;
    const across = Math.abs(ox * dy - oy * dx);
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

// The nearest thing that scrolls round `el` (a long list, the page itself).
function scrollerOf(el, doc) {
  for (let node = el; node && node !== doc.body; node = node.parentElement) {
    const style = doc.defaultView?.getComputedStyle?.(node);
    if (style && /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return doc.scrollingElement || doc.documentElement;
}

// One frame of a controller on a screen with no dialog up: the read ({ pressed, right }), the page's document, the
// canvas of a scene on it (if any), and the frame's seconds.
export function padOnScreen(pad, { doc = document, scene = null, dt = 1 / 60 } = {}) {
  const { pressed, right } = pad;
  // Most frames nothing is pressed: look at nothing.
  if (!pressed.size && !(right?.y && !scene)) return false;
  // Over a scene, the buttons wait for Select; B or Select hands the controller back.
  if (scene && !padOnPage()) {
    if (!pressed.has("back")) return false;
    const items = focusablesIn(doc.body);
    if (!items.length) return false;
    setPadOnPage(true);
    showFocus(doc);
    items[0].focus();
    return true;
  }
  if (scene && (pressed.has("back") || pressed.has("b"))) {
    setPadOnPage(false);
    if (typeof scene.focus === "function") scene.focus({ preventScroll: true });
    return true;
  }
  if (!scene && padOnPage()) setPadOnPage(false);
  const items = focusablesIn(doc.body);
  const active = doc.activeElement;
  const onOne = Boolean(active && active !== doc.body && items.includes(active));
  for (const [name, way] of Object.entries(WAYS)) {
    if (!pressed.has(name)) continue;
    showFocus(doc);
    const next = onOne ? nextThatWay(active, items, way) : items[0];
    if (next) next.focus();
    return true;
  }
  if (pressed.has("a") && onOne && typeof active.click === "function") {
    showFocus(doc);
    active.click();
    return true;
  }
  if (pressed.has("b") && !scene) {
    const back = doc.querySelector("[data-pad-back]");
    if (back) {
      back.click();
      return true;
    }
  }
  if (right?.y && !scene) {
    const scroller = scrollerOf(onOne ? active : doc.body, doc);
    scroller.scrollTop += right.y * SCROLL * dt;
    return true;
  }
  return false;
}

export default function PadMenus() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return undefined;
    const reader = createPadReader();
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = 0;
      const pad = reader.read();
      if (!pad) {
        setPadOnPage(false);
        return;
      }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      const dialog = topDialog();
      if (dialog) padOverDialog(pad.pressed, dialog);
      else padOnScreen(pad, { scene: document.querySelector("[data-pad-scene]"), dt });
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("gamepadconnected", start);
    if (firstPad()) start();
    return () => {
      window.removeEventListener("gamepadconnected", start);
      if (raf) cancelAnimationFrame(raf);
      setPadOnPage(false);
    };
  }, []);
  return null;
}
