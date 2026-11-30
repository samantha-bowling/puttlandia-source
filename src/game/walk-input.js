// Touch, mouse and keys in a scene a citizen walks round (Puttington, src/game/town.js, the districts,
// src/game/district.js, and the garden, src/game/home.js): a press that barely moves is a tap ("go there"); one finger
// or the mouse dragged turns the view; two fingers pinch to zoom; the wheel zooms. W A S D and the arrow keys are held
// to walk (src/game/steer.js says how): `steer()` gives the way held, each frame. Q and E turn the view, + and - zoom,
// 0 or Home bring it back. Once a press has turned into a drag it is never a tap.
//
// `cam` is the scene's camera rig ({ view, turn, zoom, recenter, size }). `isPaused()` stops everything while a
// dialog is up; `isActive()` says whether the view can be moved and the citizen walked (false while choosing a
// citizen). `onTap(clientX, clientY)` handles a tap.
//
// The thumbstick (owner, 2026-11-24: on by default at street level): where `stickHere()` allows it, a finger put
// down on the lower left of the screen holds a stick there instead (STICK_ZONE), pushed the way to walk; pushed past
// its ring, a jog. It is not one of the pointers that turn or pinch, so the other thumb can look round while it
// walks. A quick tap there is still a tap. `emit("stick", { active, x, y, dx, dy, r })` says where to draw it: its
// middle (x, y, from the canvas's top left) and the knob's offset, in CSS pixels.
//
// A controller (src/game/gamepad.js) is read by `update(dt)`, once a frame: the left stick walks with the keys and
// the stick, the right stick turns and tilts the view, the bumpers turn it an eighth (as Q and E), up and down on
// the cross zoom (as + and -), the right stick pressed in brings it back (as 0), X held jogs (as Shift), and A calls
// `onAct()`: whatever is in front of the citizen.
import { PAD, createPadReader, markPadScene, padOnPage } from "./gamepad";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const STICK = { radius: 52, dead: 0.18, jog: 1.35, slack: 1.7, zone: { x: 0.45, y: 0.45 }, tapMs: 300, tapPx: 10 };

export function createWalkInput({ canvas, cam, emit, isPaused, isActive, onTap, onAct = null, stickHere = () => false, nav }) {
  const { view } = cam;
  const pointers = new Map();
  let pinch = 0;
  let press = null;
  let stick = null; // { id, ox, oy, x, y, sx, sy, t, left, top }
  const padReader = createPadReader({ nav });
  let padHold = null; // { side, forward, jog } from a controller's left stick, this frame
  let pausedBefore = false;

  function stickStarts(event) {
    if (stick || event.pointerType !== "touch" || !stickHere()) return false;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    if (!rect || !rect.width || !rect.height) return false;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return x < rect.width * STICK.zone.x && y > rect.height * (1 - STICK.zone.y);
  }
  function sayStick() {
    if (!stick) {
      emit("stick", { active: false });
      return;
    }
    let dx = stick.x - stick.ox;
    let dy = stick.y - stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK.radius) {
      dx = (dx / len) * STICK.radius;
      dy = (dy / len) * STICK.radius;
    }
    emit("stick", { active: true, x: stick.ox - stick.left, y: stick.oy - stick.top, dx, dy, r: STICK.radius });
  }
  function letStickGo() {
    if (!stick) return;
    stick = null;
    sayStick();
  }

  function pinchSpan() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function onPointerDown(event) {
    if (isPaused()) return;
    if (stickStarts(event)) {
      const rect = canvas.getBoundingClientRect();
      stick = { id: event.pointerId, ox: event.clientX, oy: event.clientY, x: event.clientX, y: event.clientY, t: performance.now(), far: 0, left: rect.left, top: rect.top };
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // As below.
        }
      }
      sayStick();
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Some synthetic pointers cannot be captured; the drag still works while over the canvas.
      }
    }
    if (pointers.size === 1) press = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), drag: false };
    else {
      // A second finger: no tap now, and from here it is a pinch.
      if (press) press.drag = true;
      pinch = pinchSpan();
    }
  }
  function onPointerMove(event) {
    if (stick && event.pointerId === stick.id) {
      stick.x = event.clientX;
      stick.y = event.clientY;
      stick.far = Math.max(stick.far, Math.hypot(stick.x - stick.ox, stick.y - stick.oy));
      // A thumb that wanders well past the ring brings the stick with it, so pulling back always answers at once.
      const len = Math.hypot(stick.x - stick.ox, stick.y - stick.oy);
      const most = STICK.radius * STICK.slack;
      if (len > most) {
        stick.ox = stick.x - ((stick.x - stick.ox) / len) * most;
        stick.oy = stick.y - ((stick.y - stick.oy) / len) * most;
      }
      sayStick();
      return;
    }
    const was = pointers.get(event.pointerId);
    if (!was || isPaused() || !isActive()) return;
    const dx = event.clientX - was.x;
    const dy = event.clientY - was.y;
    was.x = event.clientX;
    was.y = event.clientY;
    if (pointers.size >= 2) {
      const span = pinchSpan();
      if (pinch > 0 && span > 0) cam.zoom(pinch / span);
      pinch = span;
      return;
    }
    if (!press || press.id !== event.pointerId) return;
    if (!press.drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 10) return;
    if (!press.drag) {
      press.drag = true;
      if (!view.dragged) {
        view.dragged = true;
        emit("camera", { away: view.away, dragged: true });
      }
    }
    cam.turn(-dx * (Math.PI / Math.max(320, cam.size().width)), dy * 0.004);
  }
  function onPointerUp(event) {
    if (stick && event.pointerId === stick.id) {
      const quick = performance.now() - stick.t < STICK.tapMs && stick.far < STICK.tapPx;
      letStickGo();
      if (quick && !isPaused() && isActive()) onTap(event.clientX, event.clientY);
      return;
    }
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!press || press.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    const held = performance.now() - press.t;
    const dragged = press.drag;
    press = null;
    if (!dragged && moved < 14 && held < 700) onTap(event.clientX, event.clientY);
  }
  function onPointerCancel(event) {
    if (stick && event.pointerId === stick.id) {
      letStickGo();
      return;
    }
    pointers.delete(event.pointerId);
    pinch = 0;
    press = null;
  }
  function onWheel(event) {
    if (isPaused() || !isActive()) return;
    event.preventDefault();
    cam.zoom(Math.exp(clamp(event.deltaY, -120, 120) * 0.0016));
  }
  // The walking keys held down, by where they are on the keyboard (event.code, so W A S D are the same keys on any
  // layout), else by what they type. A key let go anywhere, or the window losing focus, lets it go here too.
  const held = new Set();
  const WAYS = { KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right", ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  const BY_KEY = { w: "up", W: "up", s: "down", S: "down", a: "left", A: "left", d: "right", D: "right" };
  const wayOf = (event) => WAYS[event.code] || WAYS[event.key] || BY_KEY[event.key] || null;
  function onKeyUp(event) {
    const way = wayOf(event);
    if (way) held.delete(way);
    if (event.key === "Shift") held.delete("jog");
  }
  function letGo() {
    held.clear();
  }
  // The stick's push: { side, forward } each -1 to 1 past a dead middle, and jog when pushed past the ring.
  function stickHold() {
    if (!stick) return null;
    const dx = (stick.x - stick.ox) / STICK.radius;
    const dy = (stick.y - stick.oy) / STICK.radius;
    const len = Math.hypot(dx, dy);
    if (len < STICK.dead) return { side: 0, forward: 0, jog: false };
    // From the dead middle out to the ring, 0 to 1.
    const k = Math.min(1, (len - STICK.dead) / (1 - STICK.dead)) / len;
    return { side: dx * k, forward: -dy * k, jog: len > STICK.jog };
  }
  function onKeyDown(event) {
    if (!isActive()) return;
    // Q and E by where they are on the keyboard, as W A S D are (on AZERTY the key in A's place types "q").
    const turn = event.code ? { KeyQ: 1, KeyE: -1 }[event.code] : { q: 1, Q: 1, e: -1, E: -1 }[event.key];
    if (turn) {
      event.preventDefault();
      cam.turn((turn * Math.PI) / 4);
      return;
    }
    const zoom = { "+": 0.85, "=": 0.85, "-": 1.18, _: 1.18 }[event.key];
    if (zoom) {
      event.preventDefault();
      cam.zoom(zoom);
      return;
    }
    if (event.key === "0" || event.key === "Home") {
      event.preventDefault();
      cam.recenter();
      return;
    }
    // A shortcut (Ctrl+S, Cmd+A) is the browser's, not a step.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Shift held jogs, as X does on a controller.
    if (event.key === "Shift") {
      held.add("jog");
      return;
    }
    // W A S D as well as the arrows (owner, 2026-11-23), held to walk.
    const way = wayOf(event);
    if (!way) return;
    event.preventDefault();
    held.add(way);
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("blur", letGo);
  markPadScene(canvas);
  const win = typeof window !== "undefined" ? window : null;
  if (win) {
    win.addEventListener("keyup", onKeyUp);
    win.addEventListener("blur", letGo);
  }

  return {
    // The way held now: { side, forward }, each -1 to 1 (right and away from the camera are positive), the keys' and
    // the stick's together, with jog: true when the stick is pushed past its ring. Nothing is held while paused or
    // inactive.
    steer() {
      if ((!held.size && !stick && !padHold) || isPaused() || !isActive()) return { side: 0, forward: 0 };
      let side = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
      let forward = (held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0);
      let jog = held.has("jog");
      for (const extra of [stickHold(), padHold]) {
        if (!extra) continue;
        side += extra.side;
        forward += extra.forward;
        jog = jog || Boolean(extra.jog);
      }
      side = clamp(side, -1, 1);
      forward = clamp(forward, -1, 1);
      return jog && (side || forward) ? { side, forward, jog: true } : { side, forward };
    },
    // A frame's read of a controller, if there is one (see the top of this file).
    update(dt) {
      const pad = padReader.read();
      padHold = null;
      // The frame a dialog closes is the dialog's: the A or B that closed it must not act in the scene as well.
      const wasPaused = pausedBefore;
      pausedBefore = isPaused();
      if (!pad || pausedBefore || wasPaused || !isActive() || padOnPage()) return;
      const { left, right, down, pressed } = pad;
      if (left.x || left.y || down.has("x")) padHold = { side: left.x, forward: -left.y, jog: down.has("x") };
      if (right.x || right.y) {
        cam.turn(-right.x * PAD.look * dt, right.y * PAD.tilt * dt);
        if (!view.dragged) {
          view.dragged = true;
          emit("camera", { away: view.away, dragged: true });
        }
      }
      if (pressed.has("lb")) cam.turn(Math.PI / 4);
      if (pressed.has("rb")) cam.turn(-Math.PI / 4);
      if (pressed.has("up")) cam.zoom(0.85);
      if (pressed.has("down")) cam.zoom(1.18);
      if (pressed.has("rs")) cam.recenter();
      if (pressed.has("a") && onAct) onAct();
    },
    // Forgets any press in progress (a dialog has just opened over the scene), and any key held.
    reset() {
      press = null;
      pointers.clear();
      pinch = 0;
      held.clear();
      letStickGo();
      padHold = null;
    },
    dispose() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("blur", letGo);
      markPadScene(canvas, false);
      if (win) {
        win.removeEventListener("keyup", onKeyUp);
        win.removeEventListener("blur", letGo);
      }
    },
  };
}