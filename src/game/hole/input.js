// Part of the hole engine (src/game/engine.js), which wires the parts together.
//
// INPUT: drag back anywhere and release (touch or mouse), or aim with the keyboard. Letting go within the
// cancel ring calls a putt off, as does a second finger; with a mouse, so does the right button or Escape (owner,
// 2026-11-16: a way to let go on a computer without putting). On a long lane, while looking along it, a drag pans
// and two fingers zoom. `aim` is the aim as it stands (the overlay draws it).
//
// A controller (src/game/gamepad.js), read by `update(dt)` once a frame (owner, 2026-11-24): the left stick aims,
// and the cross nudges it (left and right a hair, up and down the power, as the arrow keys). Squeeze the right
// trigger to set the power and let go of it to putt; easing off it slowly instead lets the putt go by, as letting go
// inside the ring does. A putts at the power as it stands (for a controller whose triggers are only on or off), B
// calls the aim off. Y looks round (any hole, as the eye button does); there the right stick turns the camera and
// B or Y comes back. Start pauses, as Escape does.
import { BUZZ, buzz } from "@/lib/haptics";
import { soundFX } from "@/lib/sound";
import { CANCEL_PX, MAX_DRAG_PX } from "../putt-input";
import { PHYS, dragToVelocity } from "../physics";
import { clamp } from "./util";
import { createPadReader, markPadScene, padOnPage } from "../gamepad";

// The controller's putting (see the top of this file).
export const PAD_PUTT = Object.freeze({
  // Radians a second the left stick turns the aim, pushed fully; the cross nudges it by `nudge`.
  aimRate: 0.9,
  nudge: 0.01,
  // A trigger squeezed past `on` is setting the power. Let go of it (under `on`) and the putt goes at the most it
  // held in the last `release` seconds, if that is at least `least` and no less than `steady` of the most it held in
  // the last `recent` seconds. Eased off slowly, the last moments are well under what it held before: no putt.
  on: 0.06,
  least: 0.12,
  release: 0.1,
  recent: 0.35,
  steady: 0.6,
  // Radians a second the right stick turns the camera while looking round.
  look: 1.8,
});

export function createHoleInput({ canvas, hole, world, interactive, emit, overlay, aim, view, putt, canPutt, paused, nav }) {
  const { rig, setPeek, longLane } = view;
  // Fingers down while looking round a shaped hole, and the last pinch's span and middle.
  const look = { points: new Map(), span: 0, mid: null, slide: false };
  const pinchOf = (points) => {
    const [a, b] = [...points.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const midOf = (points) => {
    const [a, b] = [...points.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const pan = { pointerId: null, startY: 0, startPeek: 0, points: new Map(), pinch: 0, startZoom: 1 };
  const pinchSpan = () => {
    const [a, b] = [...pan.points.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  function cancelAim() {
    if (aim.pointerId !== null) {
      try {
        canvas.releasePointerCapture(aim.pointerId);
      } catch {
        // The pointer may already be gone.
      }
    }
    aim.pointerId = null;
    aim.active = false;
    overlay.clearAim();
    canvas.style.cursor = "grab";
    emit("aim", null);
    emit("press", null);
  }


  // Where the finger went down (for the cancel ring), whether it is still inside the ring, and the last
  // quarter of power passed (for a tick under the thumb).
  // A drag is in screen terms; turned by the way the camera faces, so straight back is always straight up the screen.
  const turned = (v) => {
    const turn = view.aimTurn ? view.aimTurn() : 0;
    if (!turn) return v;
    const angle = v.angle + turn;
    return { power: v.power, angle, vx: Math.sin(angle) * v.power * PHYS.maxPuttSpeed, vz: Math.cos(angle) * v.power * PHYS.maxPuttSpeed };
  };
  let inside = true;
  let quarter = 0;
  function onPointerDown(event) {
    // A second finger while aiming calls the putt off.
    if (aim.pointerId !== null && aim.source === "pointer" && event.pointerId !== aim.pointerId) {
      cancelAim();
      return;
    }
    // Looking round a shaped hole: one finger turns the camera, two pinch and slide.
    if (rig.look && !paused()) {
      // With a mouse, the right button (or Shift) slides the spot looked at, as two fingers do.
      look.slide = event.pointerType === "mouse" && (event.button === 2 || event.shiftKey);
      look.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      look.span = look.points.size === 2 ? pinchOf(look.points) : 0;
      look.mid = look.points.size === 2 ? midOf(look.points) : null;
      return;
    }
    // Looking round a long lane: a drag pans along it instead of aiming.
    if (rig.peek !== null && !paused()) {
      pan.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pan.points.size === 2) {
        // Two fingers: pinch to zoom.
        pan.pointerId = null;
        pan.pinch = pinchSpan();
        pan.startZoom = rig.zoom;
      } else if (pan.pointerId === null) {
        pan.pointerId = event.pointerId;
        pan.startY = event.clientY;
        pan.startPeek = rig.peek;
      }
      return;
    }
    // A mouse's other buttons while aiming call it off too (a mouse is one pointer, so this is the same pointer);
    // they never start a putt.
    if (event.pointerType === "mouse" && event.button !== 0) {
      if (aim.pointerId !== null && aim.source === "pointer") cancelAim();
      return;
    }
    if (paused() || !canPutt() || aim.pointerId !== null) return;
    inside = true;
    quarter = 0;
    if (event.pointerType !== "mouse") emit("press", { x: event.clientX, y: event.clientY, inside: true });
    soundFX.init();
    aim.pointerId = event.pointerId;
    aim.source = "pointer";
    aim.startX = event.clientX;
    aim.startY = event.clientY;
    aim.power = 0;
    aim.active = true;
    canvas.style.cursor = "grabbing";
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events have no capturable pointer; dragging still works through the window listeners.
    }
    emit("aim", 0);
  }

  function onPointerMove(event) {
    if (look.points.has(event.pointerId)) {
      const before = look.points.get(event.pointerId);
      look.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (look.points.size === 1 && look.slide) {
        view.slideBy(before.x - event.clientX, before.y - event.clientY);
      } else if (look.points.size === 1) {
        const w = Math.max(1, rig.viewW);
        view.orbitBy(((before.x - event.clientX) / w) * Math.PI, ((event.clientY - before.y) / w) * Math.PI * 0.6);
      } else if (look.points.size === 2) {
        const span = pinchOf(look.points);
        const mid = midOf(look.points);
        if (look.span > 0 && span > 0) view.zoomLook(look.span / span);
        if (look.mid) view.slideBy(look.mid.x - mid.x, look.mid.y - mid.y);
        look.span = span;
        look.mid = mid;
      }
      return;
    }
    if (pan.points.has(event.pointerId)) {
      pan.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pan.points.size === 2 && pan.pinch > 0) {
        rig.zoom = clamp((pan.startZoom * pan.pinch) / Math.max(1, pinchSpan()), 0.7, 1.8);
        return;
      }
    }
    if (pan.pointerId === event.pointerId) {
      // Dragging down the screen pulls the far end of the lane into view.
      setPeek(pan.startPeek - ((event.clientY - pan.startY) / Math.max(1, rig.viewH)) * hole.length * 0.9 * rig.zoom);
      return;
    }
    if (aim.pointerId !== event.pointerId) return;
    // A mouse's right button pressed while the left is held arrives as a move, not a press: it calls the putt off.
    if (event.pointerType === "mouse" && event.buttons & 2) {
      cancelAim();
      return;
    }
    const v = turned(dragToVelocity(aim.startX - event.clientX, aim.startY - event.clientY, MAX_DRAG_PX));
    aim.angle = v.angle;
    aim.power = v.power;
    emit("aim", Math.round(v.power * 100));
    const nowInside = Math.hypot(aim.startX - event.clientX, aim.startY - event.clientY) < CANCEL_PX;
    if (nowInside !== inside) {
      inside = nowInside;
      if (event.pointerType !== "mouse") emit("press", { x: aim.startX, y: aim.startY, inside });
    }
    const passed = Math.min(4, Math.floor(v.power * 4 + 1e-6));
    if (passed > quarter) buzz(passed === 4 ? BUZZ.full : BUZZ.tick);
    quarter = passed;
  }

  function onPointerUp(event) {
    if (look.points.has(event.pointerId)) {
      look.points.delete(event.pointerId);
      look.span = 0;
      look.mid = null;
      return;
    }
    if (pan.points.has(event.pointerId)) {
      pan.points.delete(event.pointerId);
      if (pan.pointerId === event.pointerId) pan.pointerId = null;
      pan.pinch = 0;
      return;
    }
    if (aim.pointerId !== event.pointerId) return;
    aim.pointerId = null;
    canvas.style.cursor = "grab";
    const dx = aim.startX - event.clientX;
    const dy = aim.startY - event.clientY;
    aim.active = false;
    overlay.clearAim();
    emit("aim", null);
    emit("press", null);
    // Let go inside the ring (a mouse needs only a few pixels): no putt.
    if (event.type === "pointercancel" || Math.hypot(dx, dy) < (event.pointerType === "mouse" ? 8 : CANCEL_PX)) return;
    const v = turned(dragToVelocity(dx, dy, MAX_DRAG_PX));
    putt(v.vx, v.vz);
  }

  // The wheel zooms a long lane's camera.
  function onWheel(event) {
    if (rig.look || rig.held) {
      view.zoomLook(event.deltaY > 0 ? 1.08 : 1 / 1.08);
      return;
    }
    if (!longLane) return;
    rig.zoom = clamp(rig.zoom * (event.deltaY > 0 ? 1.08 : 1 / 1.08), 0.7, 1.8);
  }

  function onKeyDown(event) {
    const key = event.key;
    // Looking round a shaped hole: the arrows turn the camera, Escape goes back to aiming.
    if (rig.look) {
      const turns = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] };
      if (turns[key]) view.orbitBy(turns[key][0], turns[key][1]);
      else if (key === "Escape") view.lookAround(false);
      else return;
      event.preventDefault();
      return;
    }
    // Aiming from a view held after looking round: Escape puts the camera back behind the ball.
    if (rig.held && key === "Escape" && !aim.active) {
      view.behindBall();
      event.preventDefault();
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(key)) return;
    event.preventDefault();
    if (paused() || !canPutt()) return;
    if (aim.source !== "keyboard" || !aim.active) {
      aim.source = "keyboard";
      aim.active = true;
      aim.angle = Math.atan2(hole.cup.x - world.ball.x, hole.cup.z - world.ball.z);
      aim.power = 0.5;
    }
    if (key === "ArrowLeft") aim.angle += 0.05;
    else if (key === "ArrowRight") aim.angle -= 0.05;
    else if (key === "ArrowUp") aim.power = clamp(aim.power + 0.05, 0.1, 1);
    else if (key === "ArrowDown") aim.power = clamp(aim.power - 0.05, 0.1, 1);
    else {
      putt(Math.sin(aim.angle) * aim.power * PHYS.maxPuttSpeed, Math.cos(aim.angle) * aim.power * PHYS.maxPuttSpeed);
      return;
    }
    emit("aim", Math.round(aim.power * 100));
  }

  // Escape calls a dragged putt off, wherever the keyboard's focus is (the drag runs on the window).
  function onWindowKey(event) {
    if (event.key !== "Escape" || aim.pointerId === null || aim.source !== "pointer") return;
    event.preventDefault();
    cancelAim();
  }
  // The right button's menu never opens over the hole: it calls a putt off instead.
  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    if (aim.source === "keyboard" && aim.active) {
      aim.active = false;
      overlay.clearAim();
      emit("aim", null);
    }
  }

  // --- A controller -------------------------------------------------------------------------------------------
  const padReader = createPadReader({ nav });
  let padClock = 0;
  let squeeze = []; // { t, v }: the trigger over the last moments
  let squeezing = false;
  let padQuarter = 0;
  let pausedBefore = false;
  const padPutt = (power) => {
    const p = clamp(power, 0.05, 1);
    putt(Math.sin(aim.angle) * p * PHYS.maxPuttSpeed, Math.cos(aim.angle) * p * PHYS.maxPuttSpeed);
  };
  function startPadAim() {
    aim.source = "pad";
    aim.active = true;
    aim.angle = Math.atan2(hole.cup.x - world.ball.x, hole.cup.z - world.ball.z);
    aim.power = 0.5;
    padQuarter = 0;
    soundFX.init();
    emit("aim", Math.round(aim.power * 100));
  }
  function updatePad(dt) {
    const pad = padReader.read();
    padClock += dt;
    if (!pad || !interactive) return;
    const { left, right, pressed, triggers } = pad;
    // The frame play comes back is the dialog's: the press that closed the pause menu (Start, or A on Resume) has not
    // been seen here while paused if the menu closed before this frame, and must not pause again or putt.
    const wasPaused = pausedBefore;
    pausedBefore = paused();
    if (pausedBefore || wasPaused || padOnPage()) {
      squeeze = [];
      squeezing = false;
      return;
    }
    // Start pauses, as Escape does (the page listens for it).
    if (pressed.has("start") && typeof window !== "undefined") {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
      return;
    }
    // Looking round: the right stick turns, B or Y comes back.
    if (rig.look) {
      if (right.x || right.y) view.orbitBy(-right.x * PAD_PUTT.look * dt, -right.y * PAD_PUTT.look * 0.6 * dt);
      if (pressed.has("b") || pressed.has("y")) view.lookAround(false);
      return;
    }
    // Y looks round, on any hole (as the eye button does).
    if (pressed.has("y") && !(aim.active && aim.source === "pad") && view.lookAround(true)) return;
    // From a view held after looking round, B (with no aim) puts the camera back behind the ball.
    if (rig.held && pressed.has("b") && !aim.active) {
      view.behindBall();
      return;
    }
    // A long lane: the right stick looks along it (up, towards the far end), from wherever the ball is.
    if (longLane && right.y) setPeek((rig.peek ?? world.ball.z) + right.y * hole.length * 0.6 * dt);
    if (!canPutt()) {
      if (aim.source === "pad" && aim.active) cancelAim();
      squeeze = [];
      squeezing = false;
      return;
    }
    const rt = triggers.rt;
    const touched = left.x || rt > PAD_PUTT.on || ["a", "left", "right", "up", "down"].some((name) => pressed.has(name));
    if (touched && !(aim.source === "pad" && aim.active)) {
      // A drag or the keys in hand keep it.
      if (aim.active && aim.source !== "pad") return;
      startPadAim();
    }
    if (!(aim.source === "pad" && aim.active)) return;
    if (pressed.has("b")) {
      cancelAim();
      squeeze = [];
      squeezing = false;
      return;
    }
    const before = aim.power;
    aim.angle -= left.x * PAD_PUTT.aimRate * dt;
    if (pressed.has("left")) aim.angle += PAD_PUTT.nudge;
    if (pressed.has("right")) aim.angle -= PAD_PUTT.nudge;
    if (pressed.has("up")) aim.power = clamp(aim.power + 0.05, 0.1, 1);
    if (pressed.has("down")) aim.power = clamp(aim.power - 0.05, 0.1, 1);
    if (rt > PAD_PUTT.on) {
      squeezing = true;
      aim.power = clamp(rt, 0.05, 1);
      squeeze.push({ t: padClock, v: rt });
      squeeze = squeeze.filter((entry) => entry.t >= padClock - PAD_PUTT.recent);
    } else if (squeezing) {
      squeezing = false;
      const mostSince = (seconds) => squeeze.reduce((m, entry) => (entry.t >= padClock - seconds - 1e-9 ? Math.max(m, entry.v) : m), 0);
      const held = mostSince(PAD_PUTT.release);
      const earlier = mostSince(PAD_PUTT.recent);
      squeeze = [];
      if (held >= PAD_PUTT.least && held >= earlier * PAD_PUTT.steady) {
        padPutt(held);
        return;
      }
    }
    if (pressed.has("a")) {
      padPutt(aim.power);
      return;
    }
    if (aim.power !== before) {
      emit("aim", Math.round(aim.power * 100));
      const passed = Math.min(4, Math.floor(aim.power * 4 + 1e-6));
      if (passed > padQuarter) buzz(passed === 4 ? BUZZ.full : BUZZ.tick);
      padQuarter = passed;
    }
  }

  if (interactive) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("keydown", onKeyDown);
    canvas.addEventListener("blur", onBlur);
    canvas.addEventListener("contextmenu", onContextMenu);
    markPadScene(canvas);
    // First, before the page's own Escape (which pauses): this one says it was used.
    window.addEventListener("keydown", onWindowKey, { capture: true });
  }

  return {
    cancelAim,
    // A frame's read of a controller (called paused or not, so a button held over the pause menu is not taken as
    // pressed again when play resumes).
    update: updatePad,
    dispose() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("blur", onBlur);
      canvas.removeEventListener("contextmenu", onContextMenu);
      markPadScene(canvas, false);
      window.removeEventListener("keydown", onWindowKey, { capture: true });
    },
  };
}
