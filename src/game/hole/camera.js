// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// THE CAMERA: following the ball, or one fixed shot of the whole hole (reduced motion), or the menu's turning
// diorama ("orbit"); the opening sweep from the cup back to the tee; a long lane's own pan and zoom; the
// parade's shot; and, once the ball is down, the picture sliding up so the cup sits above the result sheet.
//
// BEHIND THE BALL, FACING THE HOLE (owner, 2026-11-16, option 3): whenever the ball comes to rest (and on the tee),
// the follow camera swings round to sit directly behind it, facing the cup if nothing solid stands on the straight
// line between them (walls, the course's edges, planters), and otherwise facing the way play runs across the pad
// it rests on (straight up the lane on a hole without pads). Rolling, a shaped hole's camera turns with the route as
// before and a plain hole's keeps its facing. The putt's drag turns with the view (`aimTurn`), so dragging straight
// back always aims where the camera faces. Calm camera (the overview) is unchanged. At rest it draws back just far
// enough to keep the flag in the picture (`restFit`, player feedback of 2026-12-01).
// Its state the rest of the engine reads or sets is one rig: zoom, peek (along a long lane), shake, the view.
import { PARADE_TILT, clamp } from "./util";
import { courseOf, padAt } from "../course";

// The way play runs across a pad, as a direction on the ground (n is toward -z, as the tee-to-cup default).
const HEADINGS = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, s: { x: 0, z: 1 }, w: { x: -1, z: 0 } };

export function createHoleCamera({ THREE, camera, renderer, container, hole, world, cameraMode, topReserve, reducedMotion, emit, party, elapsed, surfaceAt = () => 0 }) {
  const halfW = hole.width / 2;
  const halfL = hole.length / 2;
  // A shaped hole turns: the follow camera turns with it, looking the way play runs across the pad the ball is on.
  const shape = Array.isArray(hole.pads) && hole.pads.length ? courseOf(hole) : null;
  const heading = { x: 0, z: -1 };
  // Where each of a shaped hole's sections is: the middle of its pads, on the turf. For the fly-over and for
  // looking round.
  const sectionSpots = shape
    ? (hole.sections || []).map((section) => {
        const pads = section.pads.map((id) => shape.pads.find((pad) => pad.id === id)).filter(Boolean);
        const x = pads.reduce((sum, pad) => sum + pad.x, 0) / (pads.length || 1);
        const z = pads.reduce((sum, pad) => sum + pad.z, 0) / (pads.length || 1);
        return { x, z, y: surfaceAt(x, z) };
      })
    : [];
  const nearestSection = (x, z) => {
    let best = -1;
    let bestD = Infinity;
    sectionSpots.forEach((spot, i) => {
      const d = (spot.x - x) * (spot.x - x) + (spot.z - z) * (spot.z - z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  function headingGoal(ball) {
    const pad = padAt(shape, ball.x, ball.z);
    return pad ? HEADINGS[pad.dir] || HEADINGS.n : null;
  }
  // Whether the straight line from (x, z) to the cup crosses nothing solid: interior walls, the course's edges or a
  // planter. Water and round obstacles do not count (the cup is still plainly the way to look past them). Checked
  // along three lines a ball's width apart, so a line that grazes a wall's end counts as blocked.
  function clearToCup(x, z) {
    const cx = hole.cup.x;
    const cz = hole.cup.z;
    let dx = cx - x;
    let dz = cz - z;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) return true;
    dx /= length;
    dz /= length;
    const segments = [...(world.walls || []), ...(world.edges || [])];
    for (const side of [-0.12, 0, 0.12]) {
      const ox = -dz * side;
      const oz = dx * side;
      if (lineBlocked(x + ox, z + oz, cx + ox, cz + oz, segments)) return false;
    }
    return true;
  }
  function lineBlocked(x1, z1, x2, z2, segments) {
    const rx = x2 - x1;
    const rz = z2 - z1;
    for (const seg of segments) {
      const denom = rx * seg.ez - rz * seg.ex;
      if (Math.abs(denom) < 1e-9) continue;
      const qx = seg.ax - x1;
      const qz = seg.az - z1;
      const t = (qx * seg.ez - qz * seg.ex) / denom;
      const u = (qx * rz - qz * rx) / denom;
      if (t > 0.001 && t < 0.999 && u >= 0 && u <= 1) return true;
    }
    for (const b of world.blocks || []) {
      // Liang-Barsky clip of the line against the planter's rectangle.
      let t0 = 0;
      let t1 = 1;
      let hit = true;
      for (const [p, q] of [[-rx, x1 - b.minX], [rx, b.maxX - x1], [-rz, z1 - b.minZ], [rz, b.maxZ - z1]]) {
        if (Math.abs(p) < 1e-9) {
          if (q < 0) hit = false;
          continue;
        }
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
      if (hit && t0 < t1) return true;
    }
    return false;
  }
  // The facing for a ball at rest: at the cup if the line is clear, otherwise the way play runs where it sits.
  // Worked out once per resting place.
  let restKey = "";
  const restHeading = { x: 0, z: -1 };
  function restGoal(ball) {
    const key = `${ball.x.toFixed(3)},${ball.z.toFixed(3)}`;
    if (key === restKey) return restHeading;
    restKey = key;
    if (clearToCup(ball.x, ball.z)) {
      const dx = hole.cup.x - ball.x;
      const dz = hole.cup.z - ball.z;
      const length = Math.hypot(dx, dz);
      if (length > 0.01) {
        restHeading.x = dx / length;
        restHeading.z = dz / length;
        return restHeading;
      }
    }
    const along = shape ? headingGoal(ball) : HEADINGS.n;
    Object.assign(restHeading, along || HEADINGS.n);
    return restHeading;
  }
  // Swing the camera's facing toward its goal; quicker once the ball rests, so the new view arrives before the aim.
  function swingHeading(dt) {
    const { ball } = world;
    const resting = !world.moving && !world.sunk;
    const goal = resting ? restGoal(ball) : shape ? headingGoal(ball) : null;
    if (!goal) return;
    // Turning right round (a ball that went past the cup) goes the long way smoothly, not through the ball.
    if (goal.x * heading.x + goal.z * heading.z < -0.95) {
      heading.x += -goal.z * 0.2;
      heading.z += goal.x * 0.2;
    }
    const k = 1 - Math.pow(1 - (resting ? 0.09 : 0.04), dt * 60);
    heading.x += (goal.x - heading.x) * k;
    heading.z += (goal.z - heading.z) * k;
    const length = Math.hypot(heading.x, heading.z) || 1;
    heading.x /= length;
    heading.z /= length;
  }
  const rig = {
    // How much the camera shakes (an obstacle's knock, the cup), dying away.
    shake: 0,
    viewW: 1,
    viewH: 1,
    // Where along a long lane the view has been panned to, or null to follow the ball.
    peek: null,
    // A long lane's zoom.
    zoom: 1,
    // A shaped hole's fly-over in progress, and looking round (null when following the ball).
    flight: null,
    look: null,
    // The view left after looking round, aimed from until the putt (null: behind the ball as usual).
    held: null,
    // Holding on the cup while a championship's card is up (`holdOnCup`), so its opening view shows the cup. The play
    // screen asks for it as the hole is ready, before the card arrives; the card lets go.
    onCup: false,
  };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  const projected = new THREE.Vector3();
  let portrait = false;
  // Once the ball is down, the picture slides up so the cup sits above the result sheet.
  const SUNK_SHIFT = 0.2;
  let viewShift = 0;
  let appliedShift = 0;
  // A slide of the picture held by a scene over the hole (the applicants' lineup, src/game/lineup.js): { x, y } in
  // pixels, kept whatever else the camera does, until it is let go (null). It replaces the sunk ball's slide.
  let nudge = null;
  let nudgeKey = null;
  function setNudge(next) {
    nudge = next && (next.x || next.y) ? { x: Math.round(next.x) || 0, y: Math.round(next.y) || 0 } : next ? { x: 0, y: 0 } : null;
  }
  function applyNudge() {
    if (nudge) {
      const key = `${nudge.x},${nudge.y},${rig.viewW},${rig.viewH}`;
      if (key === nudgeKey) return;
      nudgeKey = key;
      if (nudge.x || nudge.y) camera.setViewOffset(rig.viewW, rig.viewH, nudge.x, nudge.y, rig.viewW, rig.viewH);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      appliedShift = -1;
    } else if (nudgeKey !== null) {
      nudgeKey = null;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      appliedShift = 0;
    }
  }

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    rig.viewW = width;
    rig.viewH = height;
    // The orbit shot frames the hole in the part of the view below `topReserve`, then widens to the rest.
    const reserve = cameraMode === "orbit" ? clamp(topReserve, 0, 0.6) : 0;
    camera.clearViewOffset();
    camera.aspect = width / (height * (1 - reserve));
    portrait = width / height < 0.9;
    // Keep the whole width of the lane in view on tall phone screens.
    camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(26)) / camera.aspect)), 44, 66);
    camera.updateProjectionMatrix();
    if (cameraMode === "overview") frameWholeCourse();
    else if (cameraMode === "orbit") {
      camLook.set(0, 0.4, 0);
      // Fit the turf itself, edge to edge; scenery and tall props may spill past the frame.
      const fit = (yaw) => distanceToFit(orbitDir(yaw), 1, [0]);
      orbitDistance = Math.max(fit(-ORBIT_SWING), fit(0), fit(ORBIT_SWING));
      if (reserve) camera.setViewOffset(width, height * (1 - reserve), 0, -height * reserve, width, height);
      placeOrbit();
    }
    appliedShift = 0;
    nudgeKey = null;
    const paradeFrame = party.reframe();
    if (paradeFrame && cameraMode === "overview") cutTo(paradeFrame);
  }
  // One cut to a shot ({ look, dir, distance }), and no movement after it (reduced motion).
  function cutTo(frame) {
    camPos.copy(frame.look).addScaledVector(frame.dir, frame.distance);
    camLook.copy(frame.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // The nearest the camera can sit along `dir` from its target and still see the whole hole.
  const fitDir = new THREE.Vector3();
  function distanceToFit(dir, margin = 0.94, heights = [0, 3]) {
    fitDir.copy(dir).normalize();
    let distance = 10;
    for (; distance < 90; distance += 1) {
      camera.position.copy(camLook).addScaledVector(fitDir, distance);
      camera.lookAt(camLook);
      camera.updateMatrixWorld();
      let fits = true;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (const y of heights) {
            projected.set(sx * (halfW + 1), y, sz * (halfL + 1)).project(camera);
            if (Math.abs(projected.x) > margin || Math.abs(projected.y) > margin) fits = false;
          }
        }
      }
      if (fits) break;
    }
    return distance;
  }

  // One fixed camera that shows the entire hole: no following, no swoops. Used for reduced motion.
  function frameWholeCourse() {
    camLook.set(0, 0, -0.5);
    fitDir.set(0, 0.82, 0.57);
    camPos.copy(camLook).addScaledVector(fitDir.normalize(), distanceToFit(fitDir));
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // The menu's diorama shot: looking down the hole from behind the tee, swinging gently from side to side.
  const ORBIT_SWING = 0.5;
  const orbitVec = new THREE.Vector3();
  let orbitDistance = 30;
  function orbitDir(yaw) {
    return orbitVec.set(Math.sin(yaw) * 0.74, 0.67, Math.cos(yaw) * 0.74);
  }
  function placeOrbit() {
    const yaw = reducedMotion ? 0.32 : Math.sin(elapsed() * 0.16) * ORBIT_SWING;
    camLook.set(0, 0.4, 0);
    camPos.copy(camLook).addScaledVector(orbitDir(yaw).normalize(), orbitDistance);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // A long lane (a championship) has its own camera controls: the player can look at any part of it (`peek`,
  // a spot along the lane, dragged to pan), and zoom in or out (`zoom`). The follow camera also looks further
  // ahead on a long lane, toward the next section. Putting snaps back to the ball.
  const longLane = !shape && hole.length > 22;

  // THE FLY-OVER (a shaped hole's first visit, and on request): from above the cup, back along the route over
  // each section to the tee, naming each as it passes ("flyover" with the section's index, then null when done).
  const FLY_SECTION = 1.7; // seconds over each section
  function flyOver(on = true) {
    if (!shape || !sectionSpots.length || cameraMode !== "follow" || (on && reducedMotion)) {
      if (rig.flight) {
        rig.flight = null;
        emit("flyover", null);
      }
      return false;
    }
    if (!on) {
      if (rig.flight) {
        rig.flight = null;
        emit("flyover", null);
      }
      return true;
    }
    behindBall();
    const cupY = surfaceAt(hole.cup.x, hole.cup.z);
    const stops = [{ x: hole.cup.x, z: hole.cup.z, y: cupY, section: sectionSpots.length - 1 }];
    for (let i = sectionSpots.length - 1; i >= 0; i--) stops.push({ ...sectionSpots[i], section: i });
    stops.push({ x: hole.tee.x, z: hole.tee.z, y: surfaceAt(hole.tee.x, hole.tee.z), section: 0 });
    rig.flight = { stops, t: 0, said: -1 };
    camPos.set(hole.cup.x, cupY + 9, hole.cup.z + 6);
    camLook.set(hole.cup.x, cupY, hole.cup.z);
    return true;
  }
  const flyLook = new THREE.Vector3();
  function flightGoal(dt) {
    const flight = rig.flight;
    flight.t += dt / FLY_SECTION;
    const legs = flight.stops.length - 1;
    if (flight.t >= legs) {
      rig.flight = null;
      emit("flyover", null);
      return false;
    }
    const i = Math.floor(flight.t);
    const f = flight.t - i;
    // Eased between stops, so the camera lingers a moment over each.
    const e = f * f * (3 - 2 * f);
    const a = flight.stops[i];
    const b = flight.stops[i + 1];
    flyLook.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e);
    // Looking back toward the cup the way it came, from above and behind.
    let dx = a.x - b.x;
    let dz = a.z - b.z;
    const length = Math.hypot(dx, dz) || 1;
    dx /= length;
    dz /= length;
    goalLook.copy(flyLook);
    goalPos.set(flyLook.x - dx * 6.5, flyLook.y + 7.5, flyLook.z - dz * 6.5);
    const section = (f < 0.5 ? a : b).section;
    if (section !== flight.said) {
      flight.said = section;
      emit("flyover", section);
    }
    return true;
  }

  // THE CUP, HELD (a championship's card, when there is no fly-over: a later visit, reduced motion; R14 of the mobile
  // review, 2026-11-20): while the card is up the camera stays on the cup, looking in the way the ball arrives (along the
  // last section on a shaped hole, up the lane on a straight one); let go, it sweeps back behind the ball as it always
  // has. Drawing only.
  function holdOnCup(on = true) {
    if (cameraMode !== "follow") return false;
    behindBall();
    rig.onCup = Boolean(on);
    return true;
  }
  function cupGoal() {
    const cupY = surfaceAt(hole.cup.x, hole.cup.z);
    const from = sectionSpots.length ? sectionSpots[sectionSpots.length - 1] : hole.tee;
    let dx = hole.cup.x - from.x;
    let dz = hole.cup.z - from.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.5) {
      dx = 0;
      dz = -1;
    } else {
      dx /= length;
      dz /= length;
    }
    goalLook.set(hole.cup.x, cupY + 0.4, hole.cup.z);
    goalPos.set(hole.cup.x - dx * 7.5, cupY + 5.2, hole.cup.z - dz * 7.5);
  }

  // LOOKING ROUND (any hole the follow camera plays; owner, 2026-11-16, for obstacles in the way): the camera leaves
  // the ball and turns about a spot on the course. Drag to turn (`orbitBy`), pinch or wheel to zoom (`zoomLook`), two
  // fingers to slide (`slideBy`). Nothing putts while looking. "look" tells the screen which of a shaped hole's
  // sections the spot is nearest (-1 on a hole without them), or null, back to aiming.
  //
  // AIMING FROM WHERE YOU LOOKED (owner, 2026-11-16, to see the ball and the cup together): leaving the look keeps the
  // camera where it was left (`rig.held`) and the putt is aimed from there, the drag turned to match the view
  // (`aimTurn`). The putt, the fly-over, a reset or "behind the ball" (`behindBall`) put the camera back on the ball.
  function lookAround(on = true) {
    if (cameraMode !== "follow") return false;
    if (!on) {
      if (rig.look) {
        const { target, yaw, pitch, distance } = rig.look;
        rig.look = null;
        rig.held = { target: target.clone(), yaw, pitch, distance };
        emit("look", null);
        emit("held", true);
      }
      return true;
    }
    if (rig.flight) flyOver(false);
    if (rig.held) {
      // Back to looking round from the view held: the same view, now to be turned again.
      rig.look = { ...rig.held, target: rig.held.target.clone(), said: -2 };
      rig.held = null;
      emit("held", false);
      tellLook();
      return true;
    }
    const target = camLook.clone();
    const dx = camPos.x - target.x;
    const dy = camPos.y - target.y;
    const dz = camPos.z - target.z;
    const distance = Math.hypot(dx, dy, dz) || 12;
    rig.look = { target, yaw: Math.atan2(dx, dz), pitch: clamp(Math.asin(dy / distance), 0.2, 1.45), distance: clamp(distance, 5, 40), said: -2 };
    tellLook();
    return true;
  }
  function behindBall() {
    rig.onCup = false;
    if (rig.look) {
      rig.look = null;
      emit("look", null);
    }
    if (rig.held) {
      rig.held = null;
      emit("held", false);
    }
  }
  // How far the view is turned from the usual one (behind the ball, looking up the hole towards -z): the putt's
  // drag is turned by this, so dragging straight back always sends the ball straight up the screen.
  function aimTurn() {
    if (cameraMode !== "follow") return 0;
    if (rig.held) return rig.held.yaw;
    // A long lane's square-on pan looks up the lane.
    if (rig.peek !== null) return 0;
    const turn = Math.atan2(heading.x, heading.z) - Math.PI;
    // The same angle, from -PI to PI, and exactly 0 straight up the lane.
    const wrapped = Math.atan2(Math.sin(turn), Math.cos(turn));
    return Math.abs(wrapped) < 1e-9 ? 0 : wrapped;
  }
  function tellLook() {
    const section = nearestSection(rig.look.target.x, rig.look.target.z);
    if (section !== rig.look.said) {
      rig.look.said = section;
      emit("look", section);
    }
  }
  function orbitBy(dYaw, dPitch) {
    if (!rig.look) return;
    rig.look.yaw += dYaw;
    rig.look.pitch = clamp(rig.look.pitch + dPitch, 0.2, 1.45);
  }
  function zoomLook(factor) {
    const look = rig.look || rig.held;
    if (!look) return;
    look.distance = clamp(look.distance * factor, 5, 40);
  }
  // Slide the spot looked at across the ground, in screen terms (right, and away from the camera).
  function slideBy(right, away) {
    if (!rig.look) return;
    const { look } = rig;
    const scale = look.distance * 0.0025;
    const cos = Math.cos(look.yaw);
    const sin = Math.sin(look.yaw);
    look.target.x = clamp(look.target.x + (cos * right - sin * away) * scale, -halfW - 2, halfW + 2);
    look.target.z = clamp(look.target.z + (-sin * right - cos * away) * scale, -halfL - 2, halfL + 2);
    look.target.y = surfaceAt(look.target.x, look.target.z);
    tellLook();
  }
  function lookAtSection(index) {
    const spot = sectionSpots[index];
    if (!spot) return;
    if (!rig.look) lookAround(true);
    rig.look.target.set(spot.x, spot.y, spot.z);
    tellLook();
  }
  function setPeek(z) {
    if (z !== null && z !== undefined) rig.onCup = false;
    rig.peek = z === null || z === undefined ? null : clamp(z, -halfL + 2, halfL - 1);
    emit("peek", rig.peek);
  }

  function cameraGoal(dt = 1 / 60) {
    const { ball } = world;
    const aceFrame = party.frame();
    if (world.sunk && aceFrame) {
      // The parade: back far enough to see the whole crowd, swaying gently.
      const yaw = Math.sin(elapsed() * 0.3) * 0.12;
      goalLook.copy(aceFrame.look);
      goalPos.set(Math.sin(yaw) * 0.3, PARADE_TILT, 1).normalize().multiplyScalar(aceFrame.distance).add(aceFrame.look);
      return;
    }
    if (world.sunk) {
      // Close in on the cup, tight enough to stay clear of whatever obstacle stands nearest to it.
      const orbit = elapsed() * 0.35;
      const cupY = surfaceAt(hole.cup.x, hole.cup.z);
      goalPos.set(hole.cup.x + Math.sin(orbit) * 2.4, cupY + 2.5, hole.cup.z + 3.1 + Math.cos(orbit) * 0.5);
      goalLook.set(hole.cup.x, cupY + 1.15, hole.cup.z);
      return;
    }
    // Wide holes get a higher, further camera.
    const spread = clamp(hole.width / 8.5, 1, 1.25);
    const height = (portrait ? 10.5 : 8.6) * spread * rig.zoom;
    const back = (portrait ? 9.5 : 10.2) * spread * rig.zoom;
    if (rig.peek !== null) {
      // Looking at a part of the lane, square on.
      goalPos.set(0, height, rig.peek + back);
      goalLook.set(0, 0, rig.peek - (portrait ? 4.6 : 3.4));
      return;
    }
    // Directly behind the ball, looking the way the heading says; it swings round rather than cutting.
    swingHeading(dt);
    const floor = surfaceAt(ball.x, ball.z);
    const reach = (portrait ? 4.6 : 3.4) + (longLane ? 2.5 : 0);
    // At rest, drawn back just far enough that the flag stays in the picture while the player aims.
    const fit = !world.moving ? restFit(ball, floor, height, back, reach) : 1;
    goalPos.set(ball.x - heading.x * back * fit, floor + height * fit, ball.z - heading.z * back * fit);
    goalLook.set(ball.x + heading.x * reach * fit, floor, ball.z + heading.z * reach * fit);
  }

  // KEEP THE FLAG IN VIEW (player feedback, 2026-12-01): the follow camera sits about ten metres behind the ball, and
  // on a computer's wide, short picture a cup more than about 25 m away dropped off the top of the screen, so a player
  // aimed at a flag they could not see. Once the ball rests, the camera is drawn back and up along its own line, never
  // more than RESTFIT_MAX times, until the cup and the top of its flag are inside the picture (clear of the stroke
  // pill at the top). Worked out once per resting place, facing and picture size, for the facing the camera is
  // swinging to, so the view settles in one move. A cup behind the camera (a ball that ran past) changes nothing: the
  // swing turns to face it. Drawing only.
  const RESTFIT_MAX = 1.9;
  const FLAG_TOP = 2.9;
  const fitCamera = camera.clone();
  let fitKey = "";
  let fitValue = 1;
  function restFit(ball, floor, zoomedHeight, zoomedBack, reach) {
    // Worked out at the player's own zoom of 1 and then applied on top of it, so a player who zooms in still sees
    // closer than this (the flag may then go: their choice), and one who zooms out still sees further.
    const height = zoomedHeight / (rig.zoom || 1);
    const back = zoomedBack / (rig.zoom || 1);
    const goal = restGoal(ball);
    const key = `${restKey}|${goal.x.toFixed(3)},${goal.z.toFixed(3)}|${rig.viewW}x${rig.viewH}|${camera.fov.toFixed(2)}|${height.toFixed(2)},${back.toFixed(2)},${reach.toFixed(2)}`;
    if (key === fitKey) return fitValue;
    fitKey = key;
    fitValue = 1;
    const cupY = surfaceAt(hole.cup.x, hole.cup.z);
    // Only a cup ahead of the ball, along the way the camera will face.
    if ((hole.cup.x - ball.x) * goal.x + (hole.cup.z - ball.z) * goal.z <= 0) return fitValue;
    fitCamera.fov = camera.fov;
    fitCamera.aspect = camera.aspect;
    fitCamera.clearViewOffset();
    fitCamera.updateProjectionMatrix();
    for (let f = 1; f <= RESTFIT_MAX + 1e-6; f += 0.05) {
      fitCamera.position.set(ball.x - goal.x * back * f, floor + height * f, ball.z - goal.z * back * f);
      fitCamera.lookAt(ball.x + goal.x * reach * f, floor, ball.z + goal.z * reach * f);
      fitCamera.updateMatrixWorld();
      let inside = true;
      for (const y of [cupY, cupY + FLAG_TOP]) {
        projected.set(hole.cup.x, y, hole.cup.z).project(fitCamera);
        if (projected.z > 1 || Math.abs(projected.x) > 0.9 || projected.y > 0.72 || projected.y < -0.9) inside = false;
      }
      fitValue = f;
      if (inside) break;
    }
    return fitValue;
  }

  // A CINEMATIC SHOT (docs/cinema.md): a moment hands the camera a shot (src/game/shot.js createShot) and it is drawn
  // instead of the follow camera's goal until it is done or stopped; then the follow camera eases back from wherever
  // the shot left it. `onDone` is called once, whether the shot ran out or was stopped. Calm camera's overview takes a
  // shot too (a calm shot is a cut and a hold), and goes back to its one fixed frame after it. The menu's orbit never
  // takes one. Drawing only.
  let shotNow = null;
  function play(shot, onDone = null) {
    if (cameraMode === "orbit" || !shot || typeof shot.sample !== "function") return false;
    stopShot();
    shotNow = { shot, onDone };
    return true;
  }
  function stopShot() {
    if (!shotNow) return false;
    const { onDone } = shotNow;
    shotNow = null;
    if (cameraMode === "overview") frameWholeCourse();
    if (typeof onDone === "function") onDone();
    return true;
  }
  function drawShot(dt) {
    const pose = shotNow.shot.sample(dt);
    camPos.set(pose.eye.x, pose.eye.y, pose.eye.z);
    camLook.set(pose.look.x, pose.look.y, pose.look.z);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (shotNow.shot.done) stopShot();
  }

  function updateCamera(dt) {
    applyNudge();
    if (shotNow && cameraMode === "overview") return drawShot(dt);
    if (cameraMode === "overview") return;
    if (cameraMode === "orbit") {
      if (!reducedMotion) placeOrbit();
      return;
    }
    let quick = false;
    if (rig.flight && !world.moving && flightGoal(dt)) quick = true;
    else if (rig.flight) flyOver(false);
    if (!quick && rig.onCup && !world.moving && !world.sunk) {
      cupGoal();
      quick = true;
    }
    if (!quick && (rig.look || rig.held)) {
      const look = rig.look || rig.held;
      goalLook.copy(look.target);
      goalPos.set(
        look.target.x + Math.sin(look.yaw) * Math.cos(look.pitch) * look.distance,
        look.target.y + Math.sin(look.pitch) * look.distance,
        look.target.z + Math.cos(look.yaw) * Math.cos(look.pitch) * look.distance,
      );
      quick = true;
    }
    if (!quick) cameraGoal(dt);
    if (shotNow) {
      // A moment's shot holds the camera; the follow goal above keeps turning underneath, so the hand-back is smooth.
      drawShot(dt);
      return;
    }
    // The picture slides up for the result sheet; during the parade, only once the sheet is due.
    const sheetDue = world.sunk && (!party.frame() || party.phase() === "done");
    viewShift += ((sheetDue ? SUNK_SHIFT : 0) - viewShift) * (1 - Math.pow(1 - 0.05, dt * 60));
    if (!nudge && Math.abs(viewShift - appliedShift) > 0.0005) {
      appliedShift = viewShift;
      if (viewShift < 0.001) camera.clearViewOffset();
      else camera.setViewOffset(rig.viewW, rig.viewH, 0, rig.viewH * viewShift, rig.viewW, rig.viewH);
    }
    const k = 1 - Math.pow(1 - (quick ? 0.12 : 0.06), dt * 60);
    camPos.lerp(goalPos, k);
    camLook.lerp(goalLook, k);
    camera.position.copy(camPos);
    if (rig.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * rig.shake;
      camera.position.y += (Math.random() - 0.5) * rig.shake;
      rig.shake *= Math.pow(0.86, dt * 60);
    }
    camera.lookAt(camLook);
  }

  // Open on the cup, then sweep back to the tee: a look at the hole before the first putt.
  function initCamera() {
    resize();
    if (cameraMode !== "follow") return;
    // The tee's own facing from the start, so the opening sweep lands behind the ball facing the hole.
    Object.assign(heading, restGoal(world.ball));
    cameraGoal();
    camPos.set(hole.cup.x, 5.2, hole.cup.z + 7.5);
    camLook.set(hole.cup.x, 0.4, hole.cup.z);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  return { rig, resize, cutTo, frameWholeCourse, setPeek, update: updateCamera, initCamera, longLane, shaped: Boolean(shape), flyOver, holdOnCup, lookAround, behindBall, aimTurn, orbitBy, zoomLook, slideBy, lookAtSection, play, stopShot, playing: () => Boolean(shotNow), setNudge };
}
