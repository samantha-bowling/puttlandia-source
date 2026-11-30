// Part of the world map's engine (src/game/overworld.js), which wires the parts together.
//
// INPUT. Driving: keys, or a thumb anywhere as a stick. Looking round: a drag moves the map. Either way: a
// pinch or the wheel zooms; a two-finger twist, a right-button drag or Q and E turn the view. In a layer's free frame
// (the postcard camera at a water) a drag turns and tips the frame, and a pinch, the wheel or + and - bring it closer.
// Driving keys work wherever the focus is on the page, as long as it is not in a field.
import { clamp, shortest } from "./constants";

export function createInput({ canvas, emit, view, driving, paused }) {
  const { rig, setZoom, setLook } = view;
  const { keys } = driving;
  const KEY = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    s: "down",
    a: "left",
    d: "right",
    W: "up",
    S: "down",
    A: "left",
    D: "right",
  };
  const pointers = new Map();
  let pinch = null; // { distance, zoom, angle, yaw } as the two fingers went down
  let pan = null; // { id, x, y }: the finger moving the map
  let turning = null; // { id, x }: the right button turning the view
  let hasPanned = false;
  const twoFingers = () => {
    const [a, b] = [...pointers.values()];
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  function onPointerDown(event) {
    canvas.setPointerCapture?.(event.pointerId);
    if (event.pointerType === "mouse" && event.button === 2) {
      turning = { id: event.pointerId, x: event.clientX };
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      driving.setStick(null);
      pan = null;
      emit("stick", null);
      const fingers = twoFingers();
      pinch = { distance: fingers.distance, zoom: rig.zoomGoal, angle: fingers.angle, yaw: rig.yawGoal, width: rig.frame?.width };
    } else if (pointers.size === 1 && rig.frame?.free) {
      // A layer's free frame (the postcard camera at a water): a drag turns it and tips it, the car held still.
      pan = { id: event.pointerId, x: event.clientX, y: event.clientY, frame: true };
    } else if (pointers.size === 1 && !paused()) {
      if (rig.lookMode) pan = { id: event.pointerId, x: event.clientX, y: event.clientY };
      else {
        driving.setStick({ id: event.pointerId, x0: event.clientX, y0: event.clientY, dx: 0, dy: 0 });
        const rect = canvas.getBoundingClientRect();
        emit("stick", { x: event.clientX - rect.left, y: event.clientY - rect.top, dx: 0, dy: 0 });
      }
    }
  }
  function onPointerMove(event) {
    if (turning && turning.id === event.pointerId) {
      rig.yawGoal -= (event.clientX - turning.x) * 0.007;
      turning.x = event.clientX;
      return;
    }
    const last = pointers.get(event.pointerId);
    if (!last) return;
    last.x = event.clientX;
    last.y = event.clientY;
    if (pointers.size === 2 && pinch) {
      const fingers = twoFingers();
      if (rig.frame?.free) {
        if (pinch.distance > 10 && pinch.width) rig.frame.width = clamp((pinch.width * pinch.distance) / Math.max(10, fingers.distance), ...rig.frame.free.width);
      } else if (pinch.distance > 10) setZoom((pinch.zoom * pinch.distance) / Math.max(10, fingers.distance));
      // The map turns with the fingers.
      rig.yawGoal = pinch.yaw + shortest(fingers.angle - pinch.angle);
      return;
    }
    if (pan && pan.id === event.pointerId && pan.frame) {
      if (rig.frame?.free) {
        rig.yawGoal -= (event.clientX - pan.x) * 0.006;
        rig.frame.pitch = clamp(rig.frame.pitch + (event.clientY - pan.y) * 0.12, ...rig.frame.free.pitch);
      }
      pan.x = event.clientX;
      pan.y = event.clientY;
      return;
    }
    if (pan && pan.id === event.pointerId) {
      // The ground under the finger stays under the finger. (The view is tilted, so a pixel up the screen is
      // more ground than a pixel across it.)
      const metres = (rig.viewWidth * rig.zoom) / rig.viewW;
      const dx = (event.clientX - pan.x) * metres;
      const dy = (event.clientY - pan.y) * metres * 1.3;
      pan.x = event.clientX;
      pan.y = event.clientY;
      rig.free.x += -Math.cos(rig.yaw) * dx - Math.sin(rig.yaw) * dy;
      rig.free.z += Math.sin(rig.yaw) * dx - Math.cos(rig.yaw) * dy;
      if (!hasPanned) {
        hasPanned = true;
        emit("panned");
      }
      return;
    }
    const stick = driving.stick();
    if (stick && stick.id === event.pointerId) {
      stick.dx = event.clientX - stick.x0;
      stick.dy = event.clientY - stick.y0;
      const length = Math.hypot(stick.dx, stick.dy);
      const shown = Math.min(1, 56 / Math.max(length, 1));
      const rect = canvas.getBoundingClientRect();
      emit("stick", { x: stick.x0 - rect.left, y: stick.y0 - rect.top, dx: stick.dx * shown, dy: stick.dy * shown });
    }
  }
  function onPointerUp(event) {
    if (turning && turning.id === event.pointerId) turning = null;
    pointers.delete(event.pointerId);
    pinch = null;
    if (pan && pan.id === event.pointerId) pan = null;
    if (driving.stick() && driving.stick().id === event.pointerId) {
      driving.setStick(null);
      emit("stick", null);
    }
  }
  function onWheel(event) {
    event.preventDefault();
    if (rig.frame?.free) rig.frame.width = clamp(rig.frame.width * (event.deltaY > 0 ? 1.14 : 0.88), ...rig.frame.free.width);
    else setZoom(rig.zoomGoal * (event.deltaY > 0 ? 1.14 : 0.88));
  }
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onKeyDown(event) {
    const key = KEY[event.key];
    if (key) {
      event.preventDefault();
      keys.add(key);
    } else if (event.key === "+" || event.key === "=") setZoom(rig.zoomGoal * 0.85);
    else if (event.key === "-" || event.key === "_") setZoom(rig.zoomGoal * 1.18);
    else if (event.key === "q" || event.key === "Q") rig.yawGoal += Math.PI / 4;
    else if (event.key === "e" || event.key === "E") rig.yawGoal -= Math.PI / 4;
    else if (event.key === "m" || event.key === "M") setLook(!rig.lookMode);
  }
  function onKeyUp(event) {
    const key = KEY[event.key];
    if (key) keys.delete(key);
  }
  function onBlur() {
    keys.clear();
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);
  // Driving keys work wherever the focus is on the page, as long as it is not in a field.
  const typing = (event) => /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || "") || event.target?.isContentEditable;
  const onWindowKeyDown = (event) => {
    if (typing(event) || event.metaKey || event.ctrlKey || event.altKey) return;
    // A layer's free frame holds the car, but its + and - still bring it closer or further.
    if (rig.frame?.free && ["+", "=", "-", "_"].includes(event.key)) {
      event.preventDefault();
      rig.frame.width = clamp(rig.frame.width * (event.key === "+" || event.key === "=" ? 0.85 : 1.18), ...rig.frame.free.width);
      return;
    }
    if (paused()) return;
    onKeyDown(event);
  };
  window.addEventListener("keydown", onWindowKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  return {
    // A pan or a pinch is under way (the frame loop keeps drawing).
    busy: () => Boolean(pan || pinch),
    // Pausing lets go of a pan in progress.
    dropPan() {
      pan = null;
    },
    dispose() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onWindowKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
