// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
//
// The camera: a three-quarter view that follows the citizen, turned, tilted and zoomed by the player, swung to
// the town side out on the Big Loop, framing the applicants while one is chosen. The sun's shadows and the fog
// follow the view.
//
// Three views (the player's setting, TOWN_VIEWS; owner 2026-11-23): "overhead", the three-quarter view above;
// "street", over the citizen's shoulder at street level; "eye", through their eyes. At street level the camera looks
// the way the citizen faces: a drag looks round (sideways, and up and down a little) and the next walk looks ahead
// again. A layer's framing (a conversation, a photo) and choosing a citizen are the same in every view.
import { TOWN } from "../town-layout";
import { APPLICANT_Z } from "./constants";
import { lineupDistance, lineupInsets } from "../lineup";
import { createShotHolder } from "../camera-shot";
import { TALK_LENS, clearBank, clearTalk, cleanFrame, frameGoal, frameRate } from "../framing";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const TOWN_VIEWS = Object.freeze(["overhead", "street", "eye"]);
export const townView = (view) => (TOWN_VIEWS.includes(view) ? view : "overhead");

// Street level, in metres. STREET: behind the citizen's shoulder (back, to the right, up), looking a little down
// past them. EYE: the height of a citizen's eyes. LOOK: how far up and down a drag can look (radians, up first).
export const STREET = Object.freeze({ back: 3.2, side: 0.7, up: 2.3, drop: 0.9, ahead: 10, zoomMin: 0.7, zoomMax: 1.6 });
export const EYE = Object.freeze({ height: 1.55, ahead: 0.15, near: 0.3 });
export const LOOK = Object.freeze({ up: 0.3, down: 0.45 });
// Zooming carries on from one view into the next (owner, 2026-11-23): pinch in past the overhead view's closest and
// the camera comes down over the citizen's shoulder; past the shoulder view's closest, into their eyes; pinch out and
// it goes back up. PUSH is how far past an end a pinch must go before the view changes (a zoom factor, multiplied up
// over the pinch), so a pinch that stops at an end does not flicker between two views.
export const PUSH = 0.82;
export const ZOOM_LADDER = Object.freeze(["overhead", "street", "eye"]);
// The player's tilt (view.tilt), as a drag sets it: 1 is level; the ends look as far down and up as LOOK allows.
export const TILT = Object.freeze({ min: 0.55, max: 1.6 });

// Where the camera goes at street level, and what it looks at. `facing` is the citizen's (radians about Y, as the
// citizen's root turns: 0 faces +z); `yaw` and `tilt` are the player's drag on top of it (view.yaw, view.tilt).
// Writes into goalPos and goalLook (anything with set(x, y, z)). PURE.
export function streetGoal(kind, position, facing, { yaw = 0, tilt = 1, zoom = 1 } = {}, goalPos, goalLook) {
  const heading = facing + yaw;
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  // A drag down (tilt above 1) looks down, as it tips the overhead view down; a drag up looks up.
  const pitch = tilt >= 1 ? -clamp((tilt - 1) / (TILT.max - 1), 0, 1) * LOOK.down : clamp((1 - tilt) / (1 - TILT.min), 0, 1) * LOOK.up;
  if (kind === "eye") {
    goalPos.set(position.x + fx * EYE.ahead, EYE.height, position.z + fz * EYE.ahead);
    const reach = STREET.ahead;
    goalLook.set(goalPos.x + fx * reach * Math.cos(pitch), EYE.height + Math.sin(pitch) * reach, goalPos.z + fz * reach * Math.cos(pitch));
    return;
  }
  const back = STREET.back * clamp(zoom, STREET.zoomMin, STREET.zoomMax);
  // To the citizen's right: facing +z, their right is -x.
  const rx = -fz;
  const rz = fx;
  goalPos.set(position.x - fx * back + rx * STREET.side, STREET.up, position.z - fz * back + rz * STREET.side);
  const reach = STREET.ahead;
  goalLook.set(goalPos.x + fx * reach, STREET.up - STREET.drop + Math.tan(pitch) * reach, goalPos.z + fz * reach);
}

// getMode() is "walk" or "choose"; getPosition() is the citizen's position.
// `fogScale`: the day's weather brings the fog in (src/weather/weather.js LOOKS); 1 on a fair day.
// `getFacing()` is the citizen's facing (radians, as above); `view` the starting view (TOWN_VIEWS).
export function createTownCamera({ THREE, container, renderer, camera, scene, sun, archGroup, reducedMotion, emit, getMode, getPosition, getFacing = () => Math.PI, view: startView = "overhead", fogScale = 1 }) {
  let kind = townView(startView);
  // ---------------------------------------------------------------------------------------------
  // Camera: a three-quarter view that follows the citizen. It starts from the south; a drag turns it all the
  // way round, a pinch or the wheel zooms, and recenterCamera() brings it back to the starting view.
  // ---------------------------------------------------------------------------------------------
  const ZOOM_MIN = 0.55;
  const ZOOM_MAX = 2.6;
  const TILT_MIN = TILT.min;
  const TILT_MAX = TILT.max;
  const view = { yaw: 0, zoom: 1, tilt: 1, goalYaw: 0, goalZoom: 1, goalTilt: 1, away: false, dragged: false, base: 0 };
  const sunFocus = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  let snapCamera = true;
  let viewW = 1;
  let viewH = 1;
  let halfHFov = 0.3;

  function resize() {
    viewW = Math.max(1, container.clientWidth);
    viewH = Math.max(1, container.clientHeight);
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    // Tall phone screens get a taller field of view, as in the hole engine.
    camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(24)) / camera.aspect)), 40, 62);
    camera.updateProjectionMatrix();
    halfHFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    // The slide is measured in pixels of this size of view: work it out again.
    offsetApplied = "0,0";
    camera.clearViewOffset();
    snapCamera = true;
  }

  // Pixels of the view that the chooser covers: the title at the top, its panel at the bottom. The applicants
  // are framed in what is left between them.
  // On a computer the panel sits at the lower left (`left`), and the row is framed beside it.
  const chooserInsets = { top: 0, bottom: 0, left: 0 };
  let offsetApplied = "0,0";
  // Walking at street level on a phone (owner, 2026-11-30; docs/town-views.md, "Walking on a phone"): the citizen sits
  // a little low in the view so more of the way ahead shows. A fraction of the view's height, eased to `leadGoal`
  // (setLead); none overhead, through the eyes, while the view is turned away, while a layer frames a picture, or with
  // calm camera.
  let lead = 0;
  let leadGoal = 0;
  function updateLead(dt) {
    const want = kind === "street" && getMode() === "walk" && !frame && !view.away && !reducedMotion ? leadGoal : 0;
    if (Math.abs(want - lead) <= 0.0005) {
      lead = want;
      return;
    }
    lead += (want - lead) * (1 - Math.exp(-dt * 2.2));
  }
  function applyViewOffset() {
    const mode = getMode();
    const slide = mode === "choose" ? lineupInsets({ width: viewW, height: viewH, ...chooserInsets }) : { x: 0, y: Math.round(-lead * viewH) };
    const key = `${slide.x},${slide.y}`;
    if (key === offsetApplied) return;
    offsetApplied = key;
    if (slide.x || slide.y) camera.setViewOffset(viewW, viewH, slide.x, slide.y, viewW, viewH);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  // A layer's framing (src/game/framing.js): null for the usual view.
  let frame = null;
  // A view chosen while a framing holds the camera: the player's turn starts over once it lets go (setView).
  let resetAfterFrame = false;
  function setFrame(next) {
    frame = clearTalk(THREE, scene, clearBank(THREE, scene, cleanFrame(next)));
    if (!frame && resetAfterFrame) {
      resetAfterFrame = false;
      resetTurn();
    }
  }

  function cameraGoal() {
    const mode = getMode();
    const position = getPosition();
    if (frame && mode === "walk") {
      frameGoal(frame, view, goalPos, goalLook);
      return;
    }
    if (kind !== "overhead" && mode === "walk") {
      streetGoal(kind, position, getFacing(), view, goalPos, goalLook);
      return;
    }
    if (mode === "choose") {
      // Two things have to fit: the three of them across the width of the screen, and one of them, name tag
      // and all, in the height left between the title and the panel. On a phone the width decides; on a wide
      // window the height does. The view is then slid so that band, not the screen, is what they are centred in.
      const { freeW, freeH } = lineupInsets({ width: viewW, height: viewH, ...chooserInsets });
      const { distance, lookY } = lineupDistance({ halfHFov, fovDeg: camera.fov, freeW, freeH });
      goalLook.set(0, lookY, APPLICANT_Z);
      goalPos.set(0, goalLook.y + distance * 0.2, APPLICANT_Z + distance * 0.98);
      return;
    }
    // Far enough back to see most of the square across the screen's width. In the square the view leans
    // towards the middle of it; out on the Big Loop it settles on the citizen.
    const out = clamp((Math.hypot(position.x, position.z) - 11) / 9, 0, 1);
    // Out on the Big Loop there is only the citizen and the attractions to frame: closer in.
    // On a wide screen the width is never short; there the height decides, so the shops round the square
    // stay in the picture rather than only the paving.
    const halfVFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const distance = clamp(Math.max(9 / Math.tan(halfHFov), 11.5 / Math.tan(halfVFov)), 19, 44) * view.zoom * (1 - 0.3 * out);
    goalLook.set(position.x * (0.78 + 0.22 * out), 1, (position.z * 0.6 - 1.4) * (1 - out) + position.z * out);
    const across = distance * 0.69 * Math.cos((view.tilt - 1) * 0.5);
    const up = distance * 0.72 * view.tilt;
    const yaw = view.base + view.yaw;
    goalPos.set(goalLook.x + Math.sin(yaw) * across, goalLook.y + up, goalLook.z + Math.cos(yaw) * across);
  }

  function wrapAngle(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  // Tells the page whether the view has been turned or zoomed away from the starting one (the button that
  // brings it back shows only then), and whether anyone has dragged yet (the hint goes after the first).
  const awayNow = () => Math.abs(wrapAngle(view.goalYaw)) > 0.12 || Math.abs(view.goalZoom - 1) > 0.08 || Math.abs(view.goalTilt - 1) > 0.08;
  function reportView({ always = false } = {}) {
    const away = awayNow();
    if (away === view.away && !always) return;
    view.away = away;
    emit("camera", { away, dragged: view.dragged });
  }

  function turnView(dYaw, dTilt = 0) {
    view.goalYaw += dYaw;
    view.goalTilt = clamp(view.goalTilt + dTilt, TILT_MIN, TILT_MAX);
    reportView();
  }
  // Each view's zoom: overhead from ZOOM_MIN (closest) to ZOOM_MAX; over the shoulder, a little either way; through
  // the eyes, none. Past an end, the pinch builds up `push`; far enough past, the view changes (zoomTo).
  const zoomRange = (k) => (k === "street" ? [STREET.zoomMin, STREET.zoomMax] : k === "eye" ? [1, 1] : [ZOOM_MIN, ZOOM_MAX]);
  let push = 1;
  let lastZoomAt = -Infinity;
  // A pause this long ends a pinch: what it pushed past an end is forgotten, so the next zoom starts from nothing.
  const PINCH_GAP_MS = 250;
  function zoomView(factor) {
    if (!(factor > 0) || factor === 1) return;
    const inward = factor < 1;
    const at = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (at - lastZoomAt > PINCH_GAP_MS) push = 1;
    lastZoomAt = at;
    if ((push < 1 && !inward) || (push > 1 && inward)) push = 1;
    const [lo, hi] = zoomRange(kind);
    const atEnd = inward ? view.goalZoom <= lo + 1e-4 : view.goalZoom >= hi - 1e-4;
    if (!atEnd) {
      view.goalZoom = clamp(view.goalZoom * factor, lo, hi);
      push = 1;
      reportView();
      return;
    }
    // A layer's framing or choosing a citizen holds the camera: only the walking view changes by zoom.
    if (frame || getMode() !== "walk") return;
    const step = ZOOM_LADDER.indexOf(kind) + (inward ? 1 : -1);
    if (step < 0 || step >= ZOOM_LADDER.length) return;
    push *= factor;
    if (inward ? push > PUSH : push < 1 / PUSH) return;
    push = 1;
    zoomTo(ZOOM_LADDER[step]);
  }
  // From one view into the next by zoom. Coming down (over the shoulder, into the eyes) the camera goes straight behind
  // the citizen, looking the way they face, at the usual distance (owner, 2026-11-23): the glide there is the camera
  // easing. Going back up, the overhead view keeps looking the way the camera was, and comes in at its closest, so the
  // way out is one movement. Tells the page (emit "view"), which keeps it as the player's setting.
  function zoomTo(next) {
    const heading = headingNow();
    kind = next;
    applyNear();
    view.tilt = view.goalTilt = 1;
    if (kind === "overhead") {
      // The base turn goes straight to where it would be (out on the Big Loop, facing the town), so the view does not
      // swing round after the change.
      view.base = baseYawGoal();
      view.yaw = view.goalYaw = wrapAngle(heading - view.base);
      view.zoom = view.goalZoom = ZOOM_MIN;
    } else {
      view.yaw = view.goalYaw = 0;
      view.zoom = view.goalZoom = 1;
    }
    push = 1;
    emit("view", kind);
    reportView({ always: true });
  }
  // Which way the camera looks, as the overhead view's turn says it (0 looks north, to -z).
  function headingNow() {
    return kind === "overhead" ? view.base + view.yaw : getFacing() + Math.PI + view.yaw;
  }
  // Another view: from where the camera is, it eases there (in one step with calm camera). The player's turn and
  // zoom start over, since they mean something else in each.
  function setView(next) {
    const wanted = townView(next);
    if (wanted === kind) return;
    kind = wanted;
    applyNear();
    // A layer's framing (a photo being lined up) keeps its own turn until it ends.
    if (frame) resetAfterFrame = true;
    else resetTurn();
  }
  function resetTurn() {
    view.yaw = view.goalYaw = 0;
    view.zoom = view.goalZoom = 1;
    view.tilt = view.goalTilt = 1;
    view.away = false;
    emit("camera", { away: false, dragged: view.dragged });
  }
  // Through the citizen's eyes a lamp post or a neighbour can be a hand's width away: what is closer than that is
  // not drawn, rather than filling the screen.
  function applyNear() {
    const near = kind === "eye" ? EYE.near : 0.1;
    if (camera.near === near) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  applyNear();
  // A new walk at street level looks ahead again.
  function lookAhead() {
    if (kind === "overhead") return;
    view.goalYaw = 0;
    view.goalTilt = 1;
    reportView();
  }
  function recenterCamera() {
    // The short way round, so a view turned three-quarters of the way swings back a quarter.
    view.yaw = wrapAngle(view.yaw);
    view.goalYaw = 0;
    view.goalZoom = 1;
    view.goalTilt = 1;
    reportView();
  }

  // Out on the Big Loop the camera swings round to the town side of the citizen, high over the rooftops and
  // looking out, so the attractions are in view beyond them and nothing stands in between. In the square it
  // looks from the south. A player's own turn is kept on top of that.
  function baseYawGoal() {
    if (frame) return view.base;
    // At street level the drag is on top of the citizen's facing (streetGoal), not of this.
    if (kind !== "overhead") return 0;
    const mode = getMode();
    const position = getPosition();
    if (mode !== "walk" || Math.hypot(position.x, position.z) < TOWN.walkRadius + 3.5) return 0;
    return Math.atan2(-position.x, -position.z);
  }
  function updateView(dt) {
    const toward = wrapAngle(baseYawGoal() - view.base);
    view.base += reducedMotion || snapCamera ? toward : toward * (1 - Math.exp(-dt * 1.4));
    if (reducedMotion) {
      view.yaw = view.goalYaw;
      view.zoom = view.goalZoom;
      view.tilt = view.goalTilt;
      return;
    }
    const k = 1 - Math.exp(-dt * 9);
    view.yaw += (view.goalYaw - view.yaw) * k;
    view.zoom += (view.goalZoom - view.zoom) * k;
    view.tilt += (view.goalTilt - view.tilt) * k;
  }

  // The sun and its shadows go where the camera is looking, so the Big Loop has shadows too. It moves in
  // jumps, not continuously, so the shadows of things standing still do not crawl as the citizen walks.
  function updateSun() {
    const spread = clamp(26 * Math.max(1, view.zoom * 0.9), 26, 44);
    if (sun.shadow.camera.right !== spread) {
      sun.shadow.camera.left = -spread;
      sun.shadow.camera.right = spread;
      sun.shadow.camera.top = spread;
      sun.shadow.camera.bottom = -spread;
      sun.shadow.camera.updateProjectionMatrix();
    }
    if (Math.hypot(camLook.x - sunFocus.x, camLook.z - sunFocus.z) > 6 || snapSun) {
      snapSun = false;
      sunFocus.set(Math.round(camLook.x), 0, Math.round(camLook.z));
      sun.position.set(sunFocus.x + 14, 30, sunFocus.z + 16);
      sun.target.position.copy(sunFocus);
      sun.target.updateMatrixWorld();
    }
    // Fog keeps its distance from the camera, so zooming out does not fade the town away.
    // At street level the fog is as it is from close in: the view down the street is what it is for.
    const back = kind === "overhead" || frame ? camPos.distanceTo(camLook) : 0;
    // A conversation draws the fog in by a quarter (milestone 6).
    const talk = frame?.kind === "talk" ? TALK_LENS.fog : 1;
    scene.fog.near = (40 + back * 1.2) * fogScale * talk;
    scene.fog.far = (150 + back * 2.4) * Math.max(fogScale, 0.45);
  }
  let snapSun = true;
  const shots = createShotHolder();

  function updateCamera(dt) {
    const mode = getMode();
    archGroup.visible = mode !== "choose";
    updateLead(dt);
    applyViewOffset();
    updateView(dt);
    cameraGoal();
    // A cinematic shot (docs/cinema.md) holds the camera while it plays; then the usual goal takes over from there.
    const held = shots.step(dt, { eye: camPos, look: camLook });
    if (held) {
      camPos.set(held.eye.x, held.eye.y, held.eye.z);
      camLook.set(held.look.x, held.look.y, held.look.z);
      snapCamera = false;
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      updateSun();
      return;
    }
    if (snapCamera || reducedMotion) {
      camPos.copy(goalPos);
      camLook.copy(goalLook);
      snapCamera = false;
    } else {
      const k = 1 - Math.exp(-dt * frameRate(frame));
      camPos.lerp(goalPos, k);
      camLook.lerp(goalLook, k);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    updateSun();
  }

  return {
    resize,
    update: updateCamera,
    turn: turnView,
    zoom: zoomView,
    recenter: recenterCamera,
    setView,
    lookAhead,
    // Which way the camera looks, as a turn of the overhead view would say it (0 looks north, to -z).
    heading: () => (kind === "overhead" ? view.base + view.goalYaw : getFacing() + Math.PI + view.goalYaw),
    // How close the camera is to where the citizen's eyes are (town.js shows their figure until it is there).
    distanceTo: (x, y, z) => Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z),
    kind: () => kind,
    // A cinematic shot (src/game/camera-shot.js): play(spec) settles true when it ends; stop(toEnd) for a skip.
    playShot: (spec) => shots.play(spec),
    stopShot: (toEnd) => shots.stop(toEnd),
    shotPlaying: () => shots.playing,
    view,
    wrapAngle,
    setFrame,
    framing: () => frame,
    snap() {
      snapCamera = true;
    },
    size: () => ({ width: viewW, height: viewH }),
    setLead(fraction) {
      leadGoal = Math.min(0.15, Math.max(0, Number(fraction) || 0));
    },
    setChooserInsets(top, bottom, left = 0) {
      if (Math.abs(top - chooserInsets.top) < 1 && Math.abs(bottom - chooserInsets.bottom) < 1 && Math.abs(left - chooserInsets.left) < 1) return false;
      chooserInsets.top = top;
      chooserInsets.bottom = bottom;
      chooserInsets.left = left;
      return true;
    },
  };
}
