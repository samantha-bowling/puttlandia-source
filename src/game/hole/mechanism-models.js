// Part of the hole engine (src/game/engine.js). three.js is injected, never imported (cdn.js says why).
//
// THE MECHANISMS' MODELS (owner, 2026-11-26): the owner's own models (public/models/, "own-<name>") drawn over the
// stand-ins hole/devices.js makes, the way hole/heroes.js draws the heroes. A re-skin: drawing only, nothing here
// changes how a hole plays, and what a player sees is still what the ball meets (docs/models/hazards-holes-handoff.md,
// "Re-skins").
//
//   spinner        turnstile       its arms follow the physics' own bar (`spinnerAt`), at the spinner's reach; only a
//                                  two-armed spinner (the model always has both arms, and a one-armed spinner's
//                                  other half is not there for the ball)
//   attractor      big-magnet      just past the nearest rail (within 1.6), else where the pillar stood; it turns
//                                  slowly to face the ball. The rings stay, at the pull
//   timed wall     pop-up-board    a board that is not a hero's gate or lips (those carry `hz`): it rises while
//                                  the wall stands and sinks below the turf while it is down, with a small dip first
//   wind           updraft-fan     set flush in the turf at the upwind end, the blades spinning while it blows
//                  lawn-sprinkler  on the Summer Fete's holes (its sprinkler run), outside the rail upwind
//   current        wave-machine    outside the rail, facing across the lane, the paddle following the swing
//
// Two models stay unused, on purpose: the flume run has side walls a conveyor does not have (drawing them would show
// a wall the ball never meets, and adding them would change how holes play), and a stand-in stays wherever a model
// has not arrived (or never does).
import { cyclePart, currentSway, spinnerAt } from "../mechanisms";
import { loadAssetModule, spawnAsset } from "../polyfork";
import { courseOf, onCourse } from "../course";
import { tellOf } from "./devices";

const DEG = Math.PI / 180;
// The pop-up board's travel: 0 standing, -0.62 under the turf (the model's own rig).
const BOARD_DOWN = -0.62;
const BOARD_WIDTH = 2;
const FAN_ACROSS = 1.8;

export function createMechanismModels({ THREE, hole, world, course, surfaceAt, standIns, timedWalls, reducedMotion, popIn }) {
  const entries = [];
  const theme = hole.theme?.id || "";

  // Load a model and stand it in `place(holder, model)`; hide `hide` once it is there.
  function stand(assetId, params, place, hide, entry) {
    entries.push(entry);
    loadAssetModule(assetId).then((mod) => {
      if (entry.disposed || !mod) return;
      const model = spawnAsset(mod, params);
      if (!model) return;
      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      const holder = new THREE.Group();
      holder.add(model);
      place(holder, model);
      course.add(holder);
      entry.model = model;
      entry.holder = holder;
      for (const name of entry.rig || []) entry.parts[name] = model.getObjectByName(name);
      hide();
      if (popIn) popIn(holder);
    });
  }
  const hideAll = (list) => () => {
    for (const object of list || []) object.visible = false;
  };

  for (const m of hole.mechanisms || []) {
    const y = surfaceAt(m.x, m.z);
    if (m.kind === "spinner" && m.arms === 2) {
      // The model's arm is 1.6 to 3; a shorter spinner (a twin's) is drawn to its own reach.
      const arm = Math.max(1.6, Math.min(3, m.arm));
      const entry = { m, kind: "spinner", rig: ["arms"], parts: {}, scale: m.arm / arm };
      stand(
        "own-turnstile",
        { arm, style: /canton|windmill/.test(theme) ? "gear" : "maypole", colorway: /canton|windmill/.test(theme) ? "canton" : "spring" },
        (holder) => {
          holder.position.set(m.x, y, m.z);
          holder.scale.set(entry.scale, 1, entry.scale);
        },
        hideAll(standIns.get(m)),
        entry,
      );
    } else if (m.kind === "attractor") {
      const entry = { m, kind: "magnet", rig: ["magnet"], parts: {}, facing: 0 };
      // Just past the nearest rail, off the turf, where there is a rail within 1.6 (owner, 2026-11-27): in the lane the
      // model looked like something the ball would hit, and the ball rolls through it. Its rings stay at the pull.
      // A magnet out in the middle of a wide lane stays where it pulls, as the pillar did.
      let at = { x: m.x, z: m.z };
      const shape = courseOf(hole);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let found = null;
        for (let step = 0.25; step <= 1.6 && !found; step += 0.05) {
          if (!onCourse(shape, m.x + dx * step, m.z + dz * step, 0)) found = { x: m.x + dx * (step + 0.75), z: m.z + dz * (step + 0.75), d: step };
        }
        if (found && (!at.d || found.d < at.d)) at = found;
      }
      stand("own-big-magnet", {}, (holder) => holder.position.set(at.x, surfaceAt(at.x, at.z), at.z), hideAll(standIns.get(m)), entry);
    } else if (m.kind === "wind") {
      const dir = unit(m.drift);
      const span = Math.abs(dir.x) * m.w + Math.abs(dir.z) * m.d;
      const across = Math.abs(dir.z) * m.w + Math.abs(dir.x) * m.d;
      // A sprinkler only where its spot upwind is off the turf (the Fete's sprinkler run reaches rail to rail), so
      // it never stands where a ball rolls.
      const sx = m.x - dir.x * (span / 2 + 0.55);
      const sz = m.z - dir.z * (span / 2 + 0.55);
      const sprinklers = theme === "summer-fair" && !onCourse(courseOf(hole), sx, sz, 0);
      if (sprinklers) {
        // Outside the rail, upwind: the water comes from its nozzles across the lane.
        const x = sx;
        const z = sz;
        const entry = { m, kind: "sprinkler", rig: ["head"], parts: {} };
        stand("own-lawn-sprinkler", { colorway: "fete" }, (holder) => holder.position.set(x, surfaceAt(x, z), z), hideAll(standIns.get(m)), entry);
      } else {
        // Flush in the turf along the upwind edge, one fan to every couple of metres of it: a grille the ball rolls
        // over, never a lump in its way.
        const count = Math.max(1, Math.round(across / 2.4));
        const size = Math.min(1, (across / count - 0.2) / FAN_ACROSS, (span - 0.2) / FAN_ACROSS);
        let first = true;
        for (let i = 0; i < count; i++) {
          const off = ((i + 0.5) / count - 0.5) * across;
          const x = m.x - dir.x * (span / 2 - (FAN_ACROSS * size) / 2 - 0.1) - dir.z * off;
          const z = m.z - dir.z * (span / 2 - (FAN_ACROSS * size) / 2 - 0.1) + dir.x * off;
          const entry = { m, kind: "fan", rig: ["blades"], parts: {}, spin: 0 };
          stand(
            "own-updraft-fan",
            {},
            (holder) => {
              // The housing is 0.35 tall: sunk so its grille sits a hair above the turf.
              holder.position.set(x, surfaceAt(x, z) - 0.34 * size, z);
              holder.scale.setScalar(size);
            },
            first ? hideAll(standIns.get(m)) : () => {},
            entry,
          );
          first = false;
        }
      }
    } else if (m.kind === "current") {
      // Outside the rail on one side, facing across the lane; its paddle follows the swing.
      const dir = unit(m.drift);
      const span = Math.abs(dir.x) * m.w + Math.abs(dir.z) * m.d;
      const x = m.x + dir.x * (span / 2 + 0.6);
      const z = m.z + dir.z * (span / 2 + 0.6);
      // Only where that is off the turf: never a machine in the way of a ball.
      if (onCourse(courseOf(hole), x, z, 0)) continue;
      const entry = { m, kind: "wave", rig: ["paddle", "crank"], parts: {} };
      stand(
        "own-wave-machine",
        {},
        (holder) => {
          holder.position.set(x, surfaceAt(x, z), z);
          // Its front (+z) toward the lane.
          holder.rotation.y = Math.atan2(-dir.x, -dir.z);
        },
        () => {},
        entry,
      );
    }
  }

  // Boards that come and go: a pop-up board for each that is not a hero's own (those carry `hz`, and the hero's model
  // draws them). The course lists timed walls in the order of the hole's walls.
  const timedSpecs = (hole.walls || []).filter((wall) => wall.timed);
  timedWalls.forEach(({ board, ghost, timed }, i) => {
    const wall = timedSpecs[i];
    if (!wall || wall.hz) return;
    const length = Math.sqrt((wall.x2 - wall.x1) * (wall.x2 - wall.x1) + (wall.z2 - wall.z1) * (wall.z2 - wall.z1));
    if (!(length > 0.3) || length > 3.2) return;
    const entry = { kind: "board", timed, rig: ["board"], parts: {} };
    stand(
      "own-pop-up-board",
      { colorway: /midnight|haunt/.test(theme) ? "haunted" : "stadium" },
      (holder) => {
        holder.position.set(board.position.x, board.position.y, board.position.z);
        holder.rotation.y = board.rotation.y;
        holder.scale.set(length / BOARD_WIDTH, 1, 1);
      },
      () => {
        board.userData.replaced = true;
        board.visible = false;
        ghost.visible = false;
      },
      entry,
    );
  });

  let last = world.time;
  function update() {
    const time = world.time;
    const step = Math.max(0, Math.min(0.1, time - last));
    last = time;
    for (const entry of entries) {
      if (!entry.model) continue;
      const { m, parts } = entry;
      if (entry.kind === "spinner" && parts.arms) {
        // The bar the physics turns, exactly: never stilled, it is what the ball meets.
        const { tail, tip } = spinnerAt(m, time);
        parts.arms.rotation.y = Math.atan2(-(tip.z - tail.z), tip.x - tail.x);
      } else if (entry.kind === "magnet" && parts.magnet && !reducedMotion) {
        const ball = world.ball;
        if (ball && Number.isFinite(ball.x)) {
          const want = Math.atan2(ball.x - m.x, ball.z - m.z);
          let turn = want - entry.facing;
          while (turn > Math.PI) turn -= 2 * Math.PI;
          while (turn < -Math.PI) turn += 2 * Math.PI;
          entry.facing += turn * Math.min(1, step * 1.5);
          parts.magnet.rotation.y = entry.facing;
        }
      } else if (entry.kind === "fan" && parts.blades) {
        const { on, warn } = tellOf(m, time);
        // Winding up through the tell, flat out while it blows, winding down after.
        const target = on ? 1 : warn * 0.6;
        entry.spin += (target - entry.spin) * Math.min(1, step * 4);
        if (!reducedMotion) parts.blades.rotation.y += entry.spin * step * 14;
      } else if (entry.kind === "sprinkler" && parts.head && !reducedMotion) {
        const { on, warn } = tellOf(m, time);
        parts.head.rotation.y += (on ? 1 : warn * 0.5) * step * 6;
      } else if (entry.kind === "wave") {
        const s = currentSway(m, time);
        if (parts.paddle) parts.paddle.rotation.x = s * 22 * DEG;
        if (parts.crank && !reducedMotion) parts.crank.rotation.x = cyclePart({ period: m.period, share: 1, phase: m.phase || 0 }, time) * 2 * Math.PI;
      } else if (entry.kind === "board" && parts.board) {
        const { on, warn } = tellOf(entry.timed, time);
        // Standing while the wall is up; a small dip before it sinks (or a rise before it comes up).
        const tell = reducedMotion ? 0 : warn * 0.08;
        parts.board.position.y = on ? -tell : BOARD_DOWN + tell;
      }
    }
  }

  function dispose() {
    for (const entry of entries) entry.disposed = true;
  }

  return { update, dispose, entries };
}

function unit(v) {
  const length = Math.sqrt(v.x * v.x + v.z * v.z) || 1;
  return { x: v.x / length, z: v.z / length };
}
