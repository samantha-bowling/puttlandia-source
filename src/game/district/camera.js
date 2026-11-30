// Part of a walkable district's engine (src/game/district.js), which wires these together. three.js is
// injected, never imported (cdn.js says why).
//
// The camera: a three-quarter view from the south that follows the citizen, turned, tilted and zoomed by the
// player, and brought back by recenter(). The sun's shadows and the fog follow the view. The same handling as
// Puttington's (src/game/town/camera.js), without the square's own framing.
import { createShotHolder } from "../camera-shot";
import { TALK_LENS, clearBank, clearTalk, cleanFrame, frameGoal, frameRate } from "../framing";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// `fogScale`: the day's weather brings the fog in (src/weather/weather.js LOOKS), as in Puttington; 1 on a fair day.
export function createDistrictCamera({ THREE, container, renderer, camera, scene, sun, reducedMotion, emit, getPosition, fogScale = 1 }) {
  const ZOOM_MIN = 0.55;
  const ZOOM_MAX = 2.4;
  const TILT_MIN = 0.55;
  const TILT_MAX = 1.6;
  // `base` is always 0 here (Puttington swings it round out on the Big Loop); the walk input reads it.
  const view = { yaw: 0, zoom: 1, tilt: 1, goalYaw: 0, goalZoom: 1, goalTilt: 1, away: false, dragged: false, base: 0 };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  const sunFocus = new THREE.Vector3();
  let snapCamera = true;
  let snapSun = true;
  const shots = createShotHolder();
  let viewW = 1;
  let viewH = 1;
  let halfHFov = 0.3;

  function resize() {
    viewW = Math.max(1, container.clientWidth);
    viewH = Math.max(1, container.clientHeight);
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    // Tall phone screens get a taller field of view, as in the town.
    camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(24)) / camera.aspect)), 40, 62);
    camera.updateProjectionMatrix();
    halfHFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    snapCamera = true;
  }

  function wrapAngle(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  function reportView() {
    const away = Math.abs(wrapAngle(view.goalYaw)) > 0.12 || Math.abs(view.goalZoom - 1) > 0.08 || Math.abs(view.goalTilt - 1) > 0.08;
    if (away === view.away) return;
    view.away = away;
    emit("camera", { away, dragged: view.dragged });
  }
  function turn(dYaw, dTilt = 0) {
    view.goalYaw += dYaw;
    view.goalTilt = clamp(view.goalTilt + dTilt, TILT_MIN, TILT_MAX);
    reportView();
  }
  function zoom(factor) {
    view.goalZoom = clamp(view.goalZoom * factor, ZOOM_MIN, ZOOM_MAX);
    reportView();
  }
  function recenter() {
    view.yaw = wrapAngle(view.yaw);
    view.goalYaw = 0;
    view.goalZoom = 1;
    view.goalTilt = 1;
    reportView();
  }

  // A layer's framing (src/game/framing.js): null for the usual view.
  let frame = null;
  function setFrame(next) {
    frame = clearTalk(THREE, scene, clearBank(THREE, scene, cleanFrame(next)));
  }

  function goal() {
    if (frame) {
      frameGoal(frame, view, goalPos, goalLook);
      return;
    }
    const position = getPosition();
    // Far enough back for a good stretch of the beach across the screen; the view leans a little towards the
    // middle of the district, so the lagoon stays in the picture.
    const halfVFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const distance = clamp(Math.max(7.5 / Math.tan(halfHFov), 9 / Math.tan(halfVFov)), 15, 36) * view.zoom;
    goalLook.set(position.x * 0.85, 1, position.z * 0.85 - 1);
    const across = distance * 0.69 * Math.cos((view.tilt - 1) * 0.5);
    const up = distance * 0.72 * view.tilt;
    goalPos.set(goalLook.x + Math.sin(view.yaw) * across, goalLook.y + up, goalLook.z + Math.cos(view.yaw) * across);
  }

  function updateSun() {
    if (Math.hypot(camLook.x - sunFocus.x, camLook.z - sunFocus.z) > 6 || snapSun) {
      snapSun = false;
      sunFocus.set(Math.round(camLook.x), 0, Math.round(camLook.z));
      sun.position.set(sunFocus.x + 14, 30, sunFocus.z + 16);
      sun.target.position.copy(sunFocus);
      sun.target.updateMatrixWorld();
    }
    const back = camPos.distanceTo(camLook);
    // A conversation draws the fog in by a quarter (milestone 6).
    const talk = frame?.kind === "talk" ? TALK_LENS.fog : 1;
    scene.fog.near = (40 + back * 1.2) * fogScale * talk;
    scene.fog.far = (150 + back * 2.4) * Math.max(fogScale, 0.45);
  }

  function update(dt) {
    if (reducedMotion) {
      view.yaw = view.goalYaw;
      view.zoom = view.goalZoom;
      view.tilt = view.goalTilt;
    } else {
      const k = 1 - Math.exp(-dt * 9);
      view.yaw += (view.goalYaw - view.yaw) * k;
      view.zoom += (view.goalZoom - view.zoom) * k;
      view.tilt += (view.goalTilt - view.tilt) * k;
    }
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
    goal();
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
    update,
    turn,
    zoom,
    recenter,
    // A cinematic shot (src/game/camera-shot.js): play(spec) settles true when it ends; stop(toEnd) for a skip.
    playShot: (spec) => shots.play(spec),
    stopShot: (toEnd) => shots.stop(toEnd),
    shotPlaying: () => shots.playing,
    view,
    wrapAngle, size: () => ({ width: viewW, height: viewH }), setFrame, framing: () => frame };
}