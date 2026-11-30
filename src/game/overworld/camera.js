// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// The CAMERA: behind and above the car. It can be turned and zoomed, and let go of to look round the map.
// Its state is one rig (`rig`), which the input reads and adjusts (turning, pinching, panning) and the rest of
// the engine reads (where the camera looks, how far it is zoomed, the size of the view). The sun, and the
// square of ground it casts shadows over, go with the view; so does the fog.
import { S, clamp, shortest } from "./constants";
import { TOP_SPEED } from "./car";
import { pitchDrop, restStep, widthScale } from "./drive-camera";

export function createMapCamera({ THREE, camera, scene, sun, sunOffset, container, renderer, reducedMotion, weatherTint, emit, car, setStick, ground, active = () => true }) {
  const rig = {
    // Where the camera looks.
    look: new THREE.Vector3(),
    zoom: 1,
    zoomGoal: 1,
    // Which way the camera is turned about the point it looks at: 0 looks north from the south, a quarter
    // turn on looks west from the east.
    yaw: 0,
    yawGoal: 0,
    // Looking round: the view has let go of the car, and a drag moves the map instead of steering.
    lookMode: false,
    free: { x: 0, z: 0 },
    followZoom: 1,
    // How far the camera has drawn back for speed, 0 to 1.
    pull: 0,
    // Parked and untouched: seconds still, and 0..1 how far the view has eased out for it (./drive-camera.js).
    still: 0,
    rest: 0,
    viewW: 1,
    viewH: 1,
    halfHFov: 0.3,
    // The next update jumps straight to where the camera should be.
    snap: true,
    // Metres of ground across the width of the screen at zoom 1.
    viewWidth: 60,
    // Pixels at the bottom of the view that the card is covering. The picture is slid up by half of that, so
    // the car sits in the middle of what is left.
    inset: 0,
    // How far below the middle of the open view the car sits, as a fraction of that view's height: 0 in the middle,
    // 1/6 in the lower third (a phone while driving, so more road shows ahead). Eased to `leadGoal`; none while
    // looking round or framed at a water.
    lead: 0,
    leadGoal: 0,
    // A layer's framing at one of the nation's waters (`setFrame`): { x, z, yaw, width, pitch }, or null. While it is
    // set the camera looks there, low and close, and the zoom and turn the player had are kept for after.
    frame: null,
    kept: null,
  };
  function applyInset() {
    const covered = clamp(rig.inset, 0, rig.viewH * 0.6);
    const shift = covered / 2 - rig.lead * (rig.viewH - covered);
    if (Math.abs(shift) > 0.5) camera.setViewOffset(rig.viewW, rig.viewH, 0, shift, rig.viewW, rig.viewH);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    rig.viewW = Math.max(1, container.clientWidth);
    rig.viewH = Math.max(1, container.clientHeight);
    renderer.setSize(rig.viewW, rig.viewH, false);
    camera.aspect = rig.viewW / rig.viewH;
    camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) / camera.aspect)), 34, 58);
    camera.updateProjectionMatrix();
    rig.halfHFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    // A phone sees about seven car lengths across; a wide window sees more of the country.
    rig.viewWidth = clamp(rig.viewW / 17, 42, 76);
    applyInset();
    rig.snap = true;
  }
  const setZoom = (value) => {
    // Out far enough to see a map drawn S times larger.
    rig.zoomGoal = clamp(value, 0.7, 7 * Math.sqrt(S) + 1);
  };

  // Lets go of the car to look round (or takes it up again). The view pulls back far enough to see a
  // province or two, and comes back to where it was.
  function setLook(on) {
    const next = Boolean(on);
    if (next === rig.lookMode) return;
    rig.lookMode = next;
    if (next) {
      rig.followZoom = rig.zoomGoal;
      rig.free.x = rig.look.x;
      rig.free.z = rig.look.z;
      if (rig.zoomGoal < 2.6) rig.zoomGoal = 3;
      setStick(null);
      emit("stick", null);
    } else rig.zoomGoal = rig.followZoom;
    emit("look", rig.lookMode);
  }
  // A layer frames a stop (the bank camera at a water, milestone 5): look at (x, z) from behind, turned `yaw`, with
  // `width` metres of ground across the view and the camera `pitch` degrees above the ground. Null gives the view back.
  function setFrame(next) {
    if (next && !rig.frame) rig.kept = { zoom: rig.zoomGoal, yaw: rig.yawGoal };
    rig.frame = next || null;
    if (next) rig.yawGoal = next.yaw;
    else if (rig.kept) {
      rig.zoomGoal = rig.kept.zoom;
      rig.yawGoal = rig.kept.yaw;
      rig.kept = null;
    }
  }

  // Glides the view to a point of the map (and lets go of the car, if it had not).
  function lookAt(x, z, zoomTo) {
    setLook(true);
    rig.free.x = x;
    rig.free.z = z;
    if (zoomTo) setZoom(zoomTo);
  }

  function updateCamera(dt) {
    const ease = (rate) => (rig.snap || reducedMotion ? 1 : 1 - Math.exp(-dt * rate));
    rig.zoom += (rig.zoomGoal - rig.zoom) * ease(8);
    rig.yaw += shortest(rig.yawGoal - rig.yaw) * ease(10);
    // Away from the camera, along the ground.
    const awayX = -Math.sin(rig.yaw);
    const awayZ = -Math.cos(rig.yaw);
    let tx;
    let tz;
    let ty;
    if (rig.frame) {
      tx = rig.frame.x;
      tz = rig.frame.z;
      ty = Math.max(0, ground().heightAt(rig.frame.x, rig.frame.z));
    } else if (rig.lookMode) {
      rig.free.x = clamp(rig.free.x, ground().bounds.minX, ground().bounds.maxX);
      rig.free.z = clamp(rig.free.z, ground().bounds.minZ, ground().bounds.maxZ);
      tx = rig.free.x;
      tz = rig.free.z;
      ty = Math.max(0, ground().heightAt(rig.free.x, rig.free.z));
    } else {
      // Look a little ahead of the car, more the faster it goes, and a little beyond it.
      const ahead = reducedMotion ? 0 : Math.min(1, car.speed / TOP_SPEED) * 8;
      tx = car.x + Math.sin(car.heading) * ahead + awayX * 2;
      tz = car.z + Math.cos(car.heading) * ahead + awayZ * 2;
      ty = car.y;
    }
    const k = ease(rig.lookMode ? 7 : 4.5);
    rig.look.x += (tx - rig.look.x) * k;
    rig.look.z += (tz - rig.look.z) * k;
    rig.look.y += (ty - rig.look.y) * ease(3);
    // The car low in the frame while driving on a phone; back to the middle to look round or at a water.
    const leadGoal = rig.lookMode || rig.frame ? 0 : rig.leadGoal;
    if (Math.abs(leadGoal - rig.lead) > 0.0005) {
      rig.lead += (leadGoal - rig.lead) * ease(2.2);
      if (Math.abs(leadGoal - rig.lead) <= 0.0005) rig.lead = leadGoal;
      applyInset();
    }
    // Draw back a little at speed, so there is more road to see.
    rig.pull += ((rig.lookMode || reducedMotion ? 0 : Math.min(1, car.speed / TOP_SPEED)) - rig.pull) * ease(1.8);
    // Parked and untouched for a while: ease out a little more, to see the country round the car (moment 12). Never
    // while looking round or framed at a water, and never under Calm camera.
    const resting = restStep(rig, dt, { active: rig.lookMode || Boolean(rig.frame) || active(), calm: reducedMotion });
    rig.still = resting.still;
    rig.rest = resting.rest;
    rig.snap = false;
    // Framed: as wide as the frame asks, eased in.
    if (rig.frame) rig.frameWidth = (rig.frameWidth ?? rig.viewWidth * rig.zoom) + (rig.frame.width - (rig.frameWidth ?? rig.viewWidth * rig.zoom)) * ease(4);
    else rig.frameWidth = null;
    const width = rig.frame ? rig.frameWidth : rig.viewWidth * rig.zoom * widthScale(rig.pull, rig.rest);
    const distance = width / 2 / Math.tan(rig.halfHFov);
    // Steeper when zoomed out, so the far view reads as a map; a frame says its own.
    const pitchGoal = rig.frame ? rig.frame.pitch : 50 + clamp((rig.zoom - 1) * 5, 0, 18) - pitchDrop(rig.pull);
    rig.pitch = rig.pitch === undefined ? pitchGoal : rig.pitch + (pitchGoal - rig.pitch) * ease(4);
    const pitch = THREE.MathUtils.degToRad(rig.pitch);
    const out = distance * Math.cos(pitch);
    camera.position.set(rig.look.x - awayX * out, rig.look.y + distance * Math.sin(pitch), rig.look.z - awayZ * out);
    camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
    scene.fog.near = (distance * 1.6 + 150 * S) * (weatherTint ? Math.max(weatherTint.fogScale, 0.5) : 1);
    scene.fog.far = (distance * 4 + 800 * S) * (weatherTint ? Math.max(weatherTint.fogScale, 0.6) : 1);

    // The sun, and the square of ground it casts shadows over, go with the view.
    const span = clamp(rig.viewWidth * rig.zoom * 0.9, 45, 190);
    const centreX = Math.round((rig.look.x + awayX * span * 0.25) / 2) * 2;
    const centreZ = Math.round((rig.look.z + awayZ * span * 0.25) / 2) * 2;
    sun.target.position.set(centreX, 0, centreZ);
    sun.position.set(centreX + sunOffset.x, sunOffset.y, centreZ + sunOffset.z);
    if (sun.castShadow && Math.abs(sun.shadow.camera.right - span) > 4) {
      sun.shadow.camera.left = -span;
      sun.shadow.camera.right = span;
      sun.shadow.camera.top = span;
      sun.shadow.camera.bottom = -span;
      sun.shadow.camera.updateProjectionMatrix();
    }
  }

  return { rig, applyInset, resize, setZoom, setLook, lookAt, setFrame, update: updateCamera };
}
