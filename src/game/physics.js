// Deterministic putting physics. No rendering, no three.js: pure state in, events out, so the rules can be
// unit-tested, and so a robot can play a hole thousands of times to check it (see caddie.js).
//
// The world advances in FIXED 1/60 s ticks (the engine runs as many ticks as real time requires), so ball
// speed does not depend on the display's refresh rate.
//
// Only + - * / and Math.sqrt are used on positions and speeds. Those five are specified to the last bit, so a
// putt rolls identically in every browser; Math.sin and friends are not, and are kept out of this file.
//
// What a hole is made of:
//   the lane      a rectangle, `width` x `length`, walled all round. Tee toward +z, cup toward -z.
//   walls         thin interior walls: segments {x1, z1, x2, z2}, any angle
//   blocks        raised planters: rectangles {x, z, w, d} (centre and size), solid
//   water         ponds: rectangles {x, z, w, d}. A ball in the pond costs a stroke and goes back
//   obstacles     round things {type, x, z}: windmill, gnome, flamingo, bumper, boost, molasses, ramp
//                 `axis` ("x" or "z") turns a windmill's tunnel or a bumper's beat: a windmill's tunnel runs along z
//                 and a bumper slides along x unless told otherwise
//
// A shaped hole (docs/course-pieces.md) adds, through src/game/course.js:
//   pads          the turf, as rectangles joined edge to edge, each with a height and a tilt. Their outer sides
//                 (and any side where neighbours meet at different heights) are edges: walls that stop a ball
//                 in the air as well as on the ground. A tilted pad rolls the ball toward its low side.
//   pipes         one-way: a ball that rolls into the mouth comes out of the exit a moment later
// And mechanisms (src/game/mechanisms.js): conveyors, currents, surfaces, gusts, geysers, magnets, and walls and
// ponds that come and go on a clock. A hole without pads or mechanisms is played by exactly the code it always was.
import { courseOf, padAt } from "@/game/course";
import { applyDrives, applyFriction, applyWindInAir, collideMovers, isCarried, isOn, launch, prepareMechanisms } from "@/game/mechanisms";

export const PHYS = {
  tick: 1 / 60,
  ballRadius: 0.28,
  friction: 0.978,
  wallRestitution: 0.85,
  wallInset: 0.32,
  wallThickness: 0.45,
  stopSpeed: 0.002,
  minPuttSpeed: 0.015,
  maxPuttSpeed: 0.46,
  // Boost pads and flamingos can add speed; nothing ever travels faster than this.
  maxSpeed: 0.62,
  cupRadius: 0.58,
  cupMaxSpeed: 0.35,
  bumperTravel: 1.35,
  // Ramps: a ball arriving at least this fast takes off, and flies for this many ticks over everything.
  rampLaunchSpeed: 0.13,
  airTicks: 22,
  airHeight: 1.5,
  // The windmill's shutters are up for this share of each quarter turn of the sails.
  windmillOpenShare: 0.38,
  // How far off the tunnel's centre line a ball may arrive and still be let through.
  windmillMouth: 0.55,
  // Slopes: the speed a tilt of 1 (a metre of rise per metre) adds each tick, downhill. Rolling, not sliding:
  // five sevenths of gravity, in metres per tick per tick. A 1-in-20 slope curls a slow putt and barely
  // touches a firm one.
  slopeG: 0.0019,
  // A ball can come to rest on a tilt gentler than this (a sidehill, up to 1 in 20); on a steeper one (a climb)
  // it keeps rolling until it meets a wall or flat turf, or has crept for `creepTicks`, so a ball can never roll
  // for ever.
  restTilt: 0.05,
  // Below this speed a ball on a gentle slope grips the turf instead of being pushed downhill.
  slopeGrip: 0.01,
  creepTicks: 240,
  // Pipes: how near a mouth's centre a rolling ball is swallowed, and what it keeps of its speed.
  pipeMouth: 0.45,
  pipeKeep: 0.8,
  pipeMinSpeed: 0.12,
};

const ZONE_TYPES = new Set(["boost", "molasses", "ramp"]);
const QUARTER_TURN = 1.5707963267948966;

export function isZone(type) {
  return ZONE_TYPES.has(type);
}

export function obstacleRadius(type) {
  if (type === "windmill") return 0.9;
  if (ZONE_TYPES.has(type)) return 0.85;
  return 0.55;
}

// The windmill lets a ball into its tunnel while the shutters are up: around every quarter turn of the sails.
export function windmillOpen(bladeAngle) {
  const turns = (bladeAngle || 0) / QUARTER_TURN;
  const part = turns - Math.floor(turns); // 0..1 through this quarter turn
  const fromOpen = part < 0.5 ? part : 1 - part;
  return fromOpen < PHYS.windmillOpenShare / 2;
}

// A smooth back-and-forth between -1 and 1, once per unit of `u`. (A sine wave, without Math.sin.)
function sway(u) {
  const part = u - Math.floor(u);
  const tri = part < 0.5 ? 4 * part - 1 : 3 - 4 * part;
  return tri * (1.5 - 0.5 * tri * tri);
}

const rectOf = (r) => ({ minX: r.x - r.w / 2, maxX: r.x + r.w / 2, minZ: r.z - r.d / 2, maxZ: r.z + r.d / 2 });

export function createWorld(hole) {
  const course = courseOf(hole);
  return {
    hole,
    time: 0,
    strokes: 0,
    obstaclesHit: 0,
    penalties: 0,
    sunk: false,
    moving: false,
    ball: { x: hole.tee.x, z: hole.tee.z, vx: 0, vz: 0, air: 0 },
    // Where the ball last sat still: a ball in the water is put back here.
    lastRest: { x: hole.tee.x, z: hole.tee.z },
    walls: (hole.walls || []).map((w) => ({
      ax: w.x1,
      az: w.z1,
      ex: w.x2 - w.x1,
      ez: w.z2 - w.z1,
      len2: (w.x2 - w.x1) * (w.x2 - w.x1) + (w.z2 - w.z1) * (w.z2 - w.z1),
      reach: PHYS.ballRadius + (w.t || PHYS.wallThickness) / 2,
      // A wall that comes and goes, and one that keeps more or less of the ball's speed than a board does.
      ...(w.timed ? { timed: w.timed } : {}),
      ...(w.k !== undefined ? { k: w.k } : {}),
    })),
    // The course's edges, as walls: the ball's centre is kept as far from one as from the old lane's side.
    edges: course.edges.map((edge) => ({
      ax: edge.x1,
      az: edge.z1,
      ex: edge.x2 - edge.x1,
      ez: edge.z2 - edge.z1,
      len2: (edge.x2 - edge.x1) * (edge.x2 - edge.x1) + (edge.z2 - edge.z1) * (edge.z2 - edge.z1),
      reach: PHYS.wallInset,
    })),
    course: course.tilted || course.pipes.length ? course : null,
    blocks: (hole.blocks || []).map(rectOf),
    water: (hole.water || []).map((w) => (w.timed ? { ...rectOf(w), timed: w.timed } : rectOf(w))),
    mech: prepareMechanisms(hole),
    obstacles: (hole.obstacles || []).map((obs) => ({
      ...obs,
      baseX: obs.x,
      baseZ: obs.z,
      bladeAngle: 0,
      radius: obstacleRadius(obs.type),
      isZone: isZone(obs.type),
      inside: false,
    })),
  };
}

export function resetBall(world) {
  world.ball = { x: world.hole.tee.x, z: world.hole.tee.z, vx: 0, vz: 0, air: 0 };
  world.lastRest = { x: world.hole.tee.x, z: world.hole.tee.z };
  world.strokes = 0;
  world.obstaclesHit = 0;
  world.penalties = 0;
  world.sunk = false;
  world.moving = false;
  for (const obs of world.obstacles) obs.inside = false;
}

// Returns true when the stroke was taken.
export function puttWorld(world, vx, vz) {
  if (world.sunk) return false;
  if (Math.sqrt(vx * vx + vz * vz) < PHYS.minPuttSpeed) return false;
  world.lastRest = { x: world.ball.x, z: world.ball.z };
  world.ball.vx = vx;
  world.ball.vz = vz;
  world.ball.air = 0;
  world.strokes += 1;
  world.moving = true;
  return true;
}

// How high off the turf an airborne ball is: a simple arc over the flight.
export function ballHeight(world) {
  const { air } = world.ball;
  if (!air) return 0;
  const u = 1 - air / PHYS.airTicks;
  return 4 * PHYS.airHeight * u * (1 - u);
}

// Bounce the ball off a surface whose outward normal is (nx, nz).
function reflect(ball, nx, nz, restitution) {
  const into = ball.vx * nx + ball.vz * nz;
  if (into >= 0) return;
  ball.vx -= (1 + restitution) * into * nx;
  ball.vz -= (1 + restitution) * into * nz;
}

// Moves the ball one step and keeps it out of the lane's walls, the interior walls and the planters.
// Keeps the ball out of a list of wall segments. Returns true if it touched one.
function pushOffSegments(ball, segments, restitution) {
  let hit = false;
  for (const wall of segments) {
    let along = wall.len2 > 0 ? ((ball.x - wall.ax) * wall.ex + (ball.z - wall.az) * wall.ez) / wall.len2 : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const dx = ball.x - (wall.ax + wall.ex * along);
    const dz = ball.z - (wall.az + wall.ez * along);
    const dist2 = dx * dx + dz * dz;
    if (dist2 >= wall.reach * wall.reach) continue;
    let nx;
    let nz;
    if (dist2 > 1e-12) {
      const dist = Math.sqrt(dist2);
      nx = dx / dist;
      nz = dz / dist;
    } else {
      const len = Math.sqrt(wall.len2) || 1;
      nx = -wall.ez / len;
      nz = wall.ex / len;
    }
    ball.x = wall.ax + wall.ex * along + nx * wall.reach;
    ball.z = wall.az + wall.ez * along + nz * wall.reach;
    reflect(ball, nx, nz, restitution);
    hit = true;
  }
  return hit;
}

function travel(world, share, restitution) {
  const { hole, ball } = world;
  ball.x += ball.vx * share;
  ball.z += ball.vz * share;
  let hit = false;

  const halfW = hole.width / 2 - PHYS.wallInset;
  const halfL = hole.length / 2 - PHYS.wallInset;
  if (ball.x < -halfW) {
    ball.x = -halfW;
    if (ball.vx < 0) ball.vx = -ball.vx * restitution;
    hit = true;
  } else if (ball.x > halfW) {
    ball.x = halfW;
    if (ball.vx > 0) ball.vx = -ball.vx * restitution;
    hit = true;
  }
  if (ball.z < -halfL) {
    ball.z = -halfL;
    if (ball.vz < 0) ball.vz = -ball.vz * restitution;
    hit = true;
  } else if (ball.z > halfL) {
    ball.z = halfL;
    if (ball.vz > 0) ball.vz = -ball.vz * restitution;
    hit = true;
  }
  // A shaped hole's edges, on the ground and in the air alike: nothing flies off the course.
  if (world.edges.length && pushOffSegments(ball, world.edges, restitution)) hit = true;
  // In the air, only the lane's own walls matter.
  if (ball.air > 0) return hit;

  for (const wall of world.walls) {
    if (wall.timed && !isOn(wall.timed, world.time)) continue;
    let along = wall.len2 > 0 ? ((ball.x - wall.ax) * wall.ex + (ball.z - wall.az) * wall.ez) / wall.len2 : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const dx = ball.x - (wall.ax + wall.ex * along);
    const dz = ball.z - (wall.az + wall.ez * along);
    const dist2 = dx * dx + dz * dz;
    if (dist2 >= wall.reach * wall.reach) continue;
    let nx;
    let nz;
    if (dist2 > 1e-12) {
      const dist = Math.sqrt(dist2);
      nx = dx / dist;
      nz = dz / dist;
    } else {
      // Dead centre on the wall: leave square to it.
      const len = Math.sqrt(wall.len2) || 1;
      nx = -wall.ez / len;
      nz = wall.ex / len;
    }
    ball.x = wall.ax + wall.ex * along + nx * wall.reach;
    ball.z = wall.az + wall.ez * along + nz * wall.reach;
    reflect(ball, nx, nz, wall.k !== undefined ? wall.k : restitution);
    hit = true;
  }

  const r = PHYS.ballRadius;
  for (const block of world.blocks) {
    const qx = ball.x < block.minX ? block.minX : ball.x > block.maxX ? block.maxX : ball.x;
    const qz = ball.z < block.minZ ? block.minZ : ball.z > block.maxZ ? block.maxZ : ball.z;
    const dx = ball.x - qx;
    const dz = ball.z - qz;
    const dist2 = dx * dx + dz * dz;
    if (dist2 >= r * r) continue;
    let nx = 0;
    let nz = 0;
    if (dist2 > 1e-12) {
      const dist = Math.sqrt(dist2);
      nx = dx / dist;
      nz = dz / dist;
      ball.x = qx + nx * r;
      ball.z = qz + nz * r;
    } else {
      // Inside the planter (it landed there): out through the nearest side.
      const left = ball.x - block.minX;
      const right = block.maxX - ball.x;
      const up = ball.z - block.minZ;
      const down = block.maxZ - ball.z;
      const least = Math.min(left, right, up, down);
      if (least === left) {
        nx = -1;
        ball.x = block.minX - r;
      } else if (least === right) {
        nx = 1;
        ball.x = block.maxX + r;
      } else if (least === up) {
        nz = -1;
        ball.z = block.minZ - r;
      } else {
        nz = 1;
        ball.z = block.maxZ + r;
      }
    }
    reflect(ball, nx, nz, restitution);
    hit = true;
  }
  return hit;
}

// A ball must never come to rest inside a windmill, out of sight and with no way out but along the tunnel:
// one that stops in there is carried out of the nearer mouth.
function leaveTunnel(world) {
  const { ball } = world;
  for (const obs of world.obstacles) {
    if (obs.type !== "windmill" || !obs.inside) continue;
    const dx = ball.x - obs.x;
    const dz = ball.z - obs.z;
    const clear = obs.radius + 0.25 + 0.02;
    if (dx * dx + dz * dz >= clear * clear) continue;
    if (obs.axis === "x") {
      ball.z = obs.z;
      ball.x = obs.x + (dx < 0 ? -clear : clear);
    } else {
      ball.x = obs.x;
      ball.z = obs.z + (dz < 0 ? -clear : clear);
    }
    obs.inside = false;
  }
}

// Advances the world by one tick. `animate: false` freezes moving obstacles: for tests only. The game never
// freezes them, not even for reduced motion, because the robot rated every hole with them moving.
// Events: wall | hit {obstacle} | zone {obstacle} | launch | land | water | sunk | stopped
export function stepWorld(world, { animate = true } = {}) {
  const events = [];
  const { hole, ball } = world;
  world.time += 0.016;

  if (animate) {
    for (const obs of world.obstacles) {
      if (obs.type === "windmill") {
        obs.bladeAngle += 0.035 * (obs.speed || 1);
      } else if (obs.type === "bumper") {
        // A sliding bumper patrols either side of where it was placed, and never leaves the turf.
        const reach = obs.travel === undefined ? PHYS.bumperTravel : obs.travel;
        // `dir: -1` starts the beat the other way: a mirrored hole's bumpers mirror the original's exactly.
        const offset = sway(world.time * 0.35 * (obs.speed || 1) + 0.25) * reach * (obs.dir === -1 ? -1 : 1);
        if (obs.axis === "z") {
          const limit = Math.max(0, hole.length / 2 - obs.radius - 0.1);
          obs.z = Math.max(-limit, Math.min(limit, obs.baseZ + offset));
        } else {
          const limit = Math.max(0, hole.width / 2 - obs.radius - 0.1);
          obs.x = Math.max(-limit, Math.min(limit, obs.baseX + offset));
        }
      }
    }
  }

  if (world.sunk) return events;

  // In a pipe: out of sight until it comes out of the exit.
  if (ball.pipe) {
    if (ball.pipe.ticks > 1) {
      // Replaced, not changed, so a copy of the world (the robot's trial shots) never shares the count.
      ball.pipe = { ...ball.pipe, ticks: ball.pipe.ticks - 1 };
      return events;
    }
    const pipe = world.course.pipes[ball.pipe.index];
    ball.x = pipe.out.x;
    ball.z = pipe.out.z;
    ball.vx = pipe.dir.x * ball.pipe.speed;
    ball.vz = pipe.dir.z * ball.pipe.speed;
    ball.pipe = null;
    events.push({ type: "pipe-out", pipe: pipe });
    return events;
  }

  const speed = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
  // On a steep slope a slow ball keeps rolling, unless it is held against a wall or has crept long enough.
  const pad = world.course && world.course.tilted && world.moving && !ball.air ? padAt(world.course, ball.x, ball.z) : null;
  const steep = pad && pad.tilt && (pad.tilt.x * pad.tilt.x + pad.tilt.z * pad.tilt.z > PHYS.restTilt * PHYS.restTilt);
  // So does one being carried (a conveyor, a current, a gust).
  const carried = world.mech && world.moving && !ball.air && isCarried(world.mech, ball, world.time);
  const creeping = (steep || carried) && !ball.pinned && (ball.creep || 0) < PHYS.creepTicks;
  if (creeping && speed < 0.01) ball.creep = (ball.creep || 0) + 1;
  if (speed <= PHYS.stopSpeed && !ball.air && !creeping) {
    ball.vx = 0;
    ball.vz = 0;
    if (world.moving) {
      world.moving = false;
      ball.creep = 0;
      leaveTunnel(world);
      events.push({ type: "stopped" });
    }
    return events;
  }

  // A hole can ask for livelier rebounds (the pinball remix). Walls never return more speed than they took.
  const liveliness = hole.bounce || 1;
  const restitution = Math.min(0.97, PHYS.wallRestitution * liveliness);

  // Fast balls move in two or three short steps, so nothing thin is ever skipped over.
  const steps = speed > 0.44 ? 3 : speed > 0.22 ? 2 : 1;
  let hitWall = false;
  for (let i = 0; i < steps; i++) hitWall = travel(world, 1 / steps, restitution) || hitWall;
  if (hitWall) events.push({ type: "wall" });
  if (world.course || world.mech) ball.pinned = hitWall;

  if (ball.air > 0) {
    // Flying: nothing on the ground can touch it, and the air does not slow it much. A gust still can.
    if (world.mech) applyWindInAir(world.mech, ball, world.time, PHYS.friction);
    ball.air -= 1;
    if (ball.air === 0) events.push({ type: "land" });
    return events;
  }

  if (world.mech) applyFriction(world.mech, ball, PHYS.friction);
  else {
    ball.vx *= PHYS.friction;
    ball.vz *= PHYS.friction;
  }

  // Downhill. On a slope gentle enough to rest on, a slow ball grips the turf and is not pushed (otherwise it
  // would crawl down a sidehill for ever, a hair above the speed at which a ball stops).
  if (world.course && world.course.tilted) {
    const under = padAt(world.course, ball.x, ball.z);
    const gentle = under && under.tilt && under.tilt.x * under.tilt.x + under.tilt.z * under.tilt.z <= PHYS.restTilt * PHYS.restTilt;
    if (under && under.tilt && !(gentle && speed < PHYS.slopeGrip)) {
      ball.vx -= under.tilt.x * PHYS.slopeG;
      ball.vz -= under.tilt.z * PHYS.slopeG;
    }
  }

  // Carried, pushed or pulled; or thrown by a geyser.
  if (world.mech) {
    applyDrives(world.mech, ball, world.time, PHYS.friction);
    const thrower = launch(world.mech, ball, world.time, PHYS.airTicks);
    if (thrower) {
      events.push({ type: "launch", mechanism: thrower });
      return events;
    }
  }

  for (const obs of world.obstacles) {
    const dx = ball.x - obs.x;
    const dz = ball.z - obs.z;
    // Compared squared, so the square root is only taken for an obstacle the ball is actually touching.
    const reach = obs.radius + 0.25;
    const touching = dx * dx + dz * dz < reach * reach;

    if (obs.isZone) {
      if (touching) {
        if (obs.type === "boost") {
          ball.vx *= 1.12;
          ball.vz *= 1.12;
        } else if (obs.type === "molasses") {
          ball.vx *= 0.84;
          ball.vz *= 0.84;
        } else if (!obs.inside && speed >= PHYS.rampLaunchSpeed) {
          ball.air = PHYS.airTicks;
          events.push({ type: "launch", obstacle: obs });
        } else if (speed < PHYS.rampLaunchSpeed) {
          // Too slow to take off: the hump just takes the pace off the ball.
          ball.vx *= 0.94;
          ball.vz *= 0.94;
        }
        if (!obs.inside) events.push({ type: "zone", obstacle: obs });
      }
      obs.inside = touching;
      if (ball.air > 0) return events;
      continue;
    }

    if (!touching) {
      obs.inside = false;
      continue;
    }
    if (obs.type === "windmill") {
      // The mill is a block with a tunnel through it, running up and down the lane. A ball that arrives at
      // the mouth while the shutters are up is let in, and the tunnel carries it through.
      const across = obs.axis === "x" ? dz : dx;
      if (!obs.inside && windmillOpen(obs.bladeAngle) && Math.abs(across) < PHYS.windmillMouth) obs.inside = true;
      if (obs.inside) {
        if (obs.axis === "x") {
          ball.z += (obs.z - ball.z) * 0.3;
          ball.vz *= 0.6;
        } else {
          ball.x += (obs.x - ball.x) * 0.3;
          ball.vx *= 0.6;
        }
        continue;
      }
    }

    const dist = Math.sqrt(dx * dx + dz * dz);
    const nx = dx / (dist || 1);
    const nz = dz / (dist || 1);
    const bounce = (obs.type === "flamingo" ? 1.18 : 0.92) * liveliness;
    const kick = Math.max(0.14, speed * bounce);
    ball.vx = nx * kick;
    ball.vz = nz * kick;
    ball.x = obs.x + nx * (obs.radius + 0.28);
    ball.z = obs.z + nz * (obs.radius + 0.28);
    world.obstaclesHit += 1;
    events.push({ type: "hit", obstacle: obs });
  }

  // A tumbleweed or a cog's arm.
  if (world.mech) {
    const mover = collideMovers(world.mech, ball, world.time, PHYS.ballRadius);
    if (mover) {
      world.obstaclesHit += 1;
      events.push({ type: "hit", mechanism: mover });
    }
  }

  const now = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
  if (now > PHYS.maxSpeed) {
    ball.vx *= PHYS.maxSpeed / now;
    ball.vz *= PHYS.maxSpeed / now;
  }

  // Into a pipe's mouth.
  if (world.course && world.course.pipes.length) {
    const pipes = world.course.pipes;
    for (let index = 0; index < pipes.length; index++) {
      const px = ball.x - pipes[index].in.x;
      const pz = ball.z - pipes[index].in.z;
      if (px * px + pz * pz >= PHYS.pipeMouth * PHYS.pipeMouth) continue;
      // A mouth that opens and shuts (the frog's) takes a ball only while open; its shut lips are a timed wall.
      if (pipes[index].timed && !isOn(pipes[index].timed, world.time)) continue;
      // A speed gate (the loop-de-loop): too slow, and the ball climbs part way and rolls back out of the mouth.
      if (pipes[index].gate && speed < pipes[index].gate) {
        const u = speed > 1e-9 ? speed : 1;
        const ux = speed > 1e-9 ? ball.vx / u : -pipes[index].dir.x;
        const uz = speed > 1e-9 ? ball.vz / u : -pipes[index].dir.z;
        const back = speed * pipes[index].back;
        ball.x = pipes[index].in.x - ux * (PHYS.pipeMouth + 0.02);
        ball.z = pipes[index].in.z - uz * (PHYS.pipeMouth + 0.02);
        ball.vx = -ux * back;
        ball.vz = -uz * back;
        events.push({ type: "pipe-refused", pipe: pipes[index] });
        continue;
      }
      const keep = speed * PHYS.pipeKeep;
      ball.pipe = { index, ticks: pipes[index].delay, speed: Math.min(PHYS.maxPuttSpeed, keep > PHYS.pipeMinSpeed ? keep : PHYS.pipeMinSpeed) };
      ball.x = pipes[index].in.x;
      ball.z = pipes[index].in.z;
      ball.vx = 0;
      ball.vz = 0;
      for (const obs of world.obstacles) obs.inside = false;
      events.push({ type: "pipe-in", pipe: pipes[index] });
      return events;
    }
  }

  for (const pond of world.water) {
    if (pond.timed && !isOn(pond.timed, world.time)) continue;
    if (ball.x <= pond.minX || ball.x >= pond.maxX || ball.z <= pond.minZ || ball.z >= pond.maxZ) continue;
    // In the drink: one penalty stroke, and the ball goes back to where it was hit from.
    world.strokes += 1;
    world.penalties += 1;
    events.push({ type: "water", x: ball.x, z: ball.z });
    ball.x = world.lastRest.x;
    ball.z = world.lastRest.z;
    // A ball that had come to rest on dry flats the tide has since covered goes ashore at the nearest edge, so it
    // is never put back into the water it was just taken out of.
    if (pond.timed && ball.x > pond.minX && ball.x < pond.maxX && ball.z > pond.minZ && ball.z < pond.maxZ) {
      const toLeft = ball.x - pond.minX;
      const toRight = pond.maxX - ball.x;
      const toTop = ball.z - pond.minZ;
      const toBottom = pond.maxZ - ball.z;
      const least = Math.min(toLeft, toRight, toTop, toBottom);
      const clear = PHYS.ballRadius + 0.15;
      if (least === toLeft) ball.x = pond.minX - clear;
      else if (least === toRight) ball.x = pond.maxX + clear;
      else if (least === toTop) ball.z = pond.minZ - clear;
      else ball.z = pond.maxZ + clear;
      world.lastRest = { x: ball.x, z: ball.z };
    }
    ball.vx = 0;
    ball.vz = 0;
    world.moving = false;
    for (const obs of world.obstacles) obs.inside = false;
    events.push({ type: "stopped" });
    return events;
  }

  const cx = ball.x - hole.cup.x;
  const cz = ball.z - hole.cup.z;
  if (cx * cx + cz * cz < PHYS.cupRadius * PHYS.cupRadius && speed < PHYS.cupMaxSpeed) {
    world.sunk = true;
    world.moving = false;
    ball.x = hole.cup.x;
    ball.z = hole.cup.z;
    ball.vx = 0;
    ball.vz = 0;
    events.push({ type: "sunk" });
  }

  return events;
}

// Drag vector (screen pixels, start minus current) to a putt velocity. Pull back to shoot forward.
// (Input only, so ordinary trigonometry is fine here.)
export function dragToVelocity(dx, dy, maxDragPx = 150) {
  const dist = Math.hypot(dx, dy);
  const power = Math.min(dist, maxDragPx) / maxDragPx;
  const angle = Math.atan2(dx, dy);
  return {
    power,
    angle,
    vx: Math.sin(angle) * power * PHYS.maxPuttSpeed,
    vz: Math.cos(angle) * power * PHYS.maxPuttSpeed,
  };
}
