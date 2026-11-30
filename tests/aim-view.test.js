// Aiming follows the view: dragging straight back sends the ball straight up the screen, whichever way the camera
// faces (a shaped hole's turned sections, or a view kept after looking round). src/game/hole/camera.js `aimTurn`.
// And at rest the camera sits behind the ball facing the cup when the line is clear, otherwise the way play runs
// (owner, 2026-11-16, option 3).
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { createHoleCamera } from "@/game/hole/camera";
import { runHoleJob } from "@/lib/hole-jobs";
import { getDailyHole } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { createWorld } from "@/game/physics";

// The game's own copy of three.js (never an npm package: see AGENTS.md), loaded from where the site serves it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

function rigFor(hole, ball) {
  const camera = new THREE.PerspectiveCamera(50, 0.5, 0.1, 500);
  const events = [];
  const world = createWorld(hole);
  world.ball = { ...world.ball, ...ball };
  const view = createHoleCamera({
    THREE,
    camera,
    renderer: { setSize() {} },
    container: { clientWidth: 400, clientHeight: 800 },
    hole,
    world,
    cameraMode: "follow",
    topReserve: 0,
    reducedMotion: false,
    emit: (name, value) => events.push([name, value]),
    party: { reframe: () => null, frame: () => null, phase: () => null },
    elapsed: () => 0,
  });
  view.initCamera();
  const settle = () => {
    for (let i = 0; i < 600; i++) view.update(1 / 60);
  };
  // Where the camera looks, flat on the ground.
  const facing = () => {
    const d = camera.getWorldDirection(new THREE.Vector3());
    const l = Math.hypot(d.x, d.z);
    return [d.x / l, d.z / l];
  };
  // Where a drag straight back (down the screen) sends the ball: dragToVelocity's angle for it is PI, turned.
  const pullBack = () => {
    const angle = Math.PI + view.aimTurn();
    return [Math.sin(angle), Math.cos(angle)];
  };
  // The flat direction from the ball to the cup.
  const toCup = () => {
    const dx = hole.cup.x - world.ball.x;
    const dz = hole.cup.z - world.ball.z;
    const l = Math.hypot(dx, dz);
    return [dx / l, dz / l];
  };
  return { view, world, settle, facing, pullBack, toCup, events };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

// A fixed shaped hole: 25 November 2026's daily (a "route" layout). Not today's: a test that took the real date
// played a different hole every day, most of them not shaped, and some slow to make (27 November's took a minute).
let shaped = null;
const shapedHole = () => (shaped ||= getDailyHole(getDeterministicCalendar(new Date("2026-11-25T18:00:00Z"))));

describe("aiming follows the view", () => {
  it("faces the cup from behind the ball when the line is clear, and straight back aims there", () => {
    const hole = { width: 6, length: 16, tee: { x: -1.5, z: 6 }, cup: { x: 1.5, z: -6 }, walls: [], obstacles: [] };
    const { settle, facing, pullBack, toCup } = rigFor(hole, hole.tee);
    settle();
    expect(dot(facing(), toCup())).toBeGreaterThan(0.995);
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.995);
  });

  it("faces up the lane, not the cup, when a wall stands in the way", () => {
    const hole = {
      width: 6,
      length: 16,
      tee: { x: -1.5, z: 6 },
      cup: { x: 1.5, z: -6 },
      walls: [{ x1: -3, z1: 0, x2: 2, z2: 0 }],
      obstacles: [],
    };
    const { view, settle, facing, pullBack } = rigFor(hole, hole.tee);
    settle();
    expect(facing()[1]).toBeLessThan(-0.995);
    expect(view.aimTurn()).toBe(0);
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.995);
  });

  it("swings round to the cup again once the ball comes to rest somewhere new", () => {
    const hole = { width: 6, length: 16, tee: { x: -1.5, z: 6 }, cup: { x: 1.5, z: -6 }, walls: [], obstacles: [] };
    const { world, settle, facing, toCup } = rigFor(hole, hole.tee);
    settle();
    world.ball.x = 2.5;
    world.ball.z = 1;
    settle();
    expect(dot(facing(), toCup())).toBeGreaterThan(0.995);
  });

  it("on a shaped hole, faces the way play runs where the cup is out of sight", () => {
    // This week's second Clubhouse hole (2026-11-16, version 4): north from the tee, then east along p1.
    const hole = runHoleJob({ kind: "weekly", date: "2026-11-16" })[1];
    const pad = hole.pads.find((entry) => entry.dir === "e");
    expect(pad).toBeTruthy();
    const { settle, facing, pullBack, toCup, world } = rigFor(hole, { x: pad.x, z: pad.z });
    settle();
    // Whichever the rule picked, straight back aims where the camera faces.
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.99);
    // And it picked one of the two: the cup, or east along the pad.
    const cup = dot(facing(), toCup()) > 0.99;
    const east = facing()[0] > 0.99;
    expect(cup || east).toBe(true);
    expect(world.moving).toBe(false);
  });

  it("on a shaped hole, faces up the first leg from a tee that cannot see round the corner", () => {
    const hole = shapedHole();
    // The fixed day's hole is shaped; if the generator ever stops making it so, this says so rather than passing.
    expect(hole.pads).toBeTruthy();
    const { settle, facing, pullBack } = rigFor(hole, hole.tee);
    settle();
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.99);
  });

  it("aims from the view kept after looking round, until behind the ball", () => {
    const hole = shapedHole();
    const { view, settle, facing, pullBack, events } = rigFor(hole, hole.tee);
    settle();
    view.lookAround(true);
    view.orbitBy(1.1, 0.2);
    view.zoomLook(1.6);
    settle();
    const looked = facing();
    view.lookAround(false);
    expect(view.rig.look).toBeNull();
    expect(view.rig.held).toBeTruthy();
    expect(events).toContainEqual(["held", true]);
    settle();
    // The camera stays where it was left, and straight back follows it.
    expect(dot(facing(), looked)).toBeGreaterThan(0.999);
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.99);
    // The wheel still zooms the kept view.
    const before = view.rig.held.distance;
    view.zoomLook(0.8);
    expect(view.rig.held.distance).toBeLessThan(before);
    // Looking round again starts from it; behind the ball lets it go.
    const kept = view.rig.held.yaw;
    view.lookAround(true);
    expect(view.rig.held).toBeNull();
    expect(view.rig.look.yaw).toBe(kept);
    view.lookAround(false);
    view.behindBall();
    expect(view.rig.held).toBeNull();
    expect(events.at(-1)).toEqual(["held", false]);
    settle();
    expect(dot(facing(), pullBack())).toBeGreaterThan(0.99);
  });

  it("lets the fly-over take the camera back", () => {
    const hole = runHoleJob({ kind: "weekly", date: "2026-11-16" })[1];
    const { view } = rigFor(hole, hole.tee);
    view.lookAround(true);
    view.lookAround(false);
    expect(view.rig.held).toBeTruthy();
    view.flyOver(true);
    expect(view.rig.held).toBeNull();
  });
});
