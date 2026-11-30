// Part of the hole engine (src/game/engine.js). three.js is injected, never imported (cdn.js says why).
//
// THE MECHANISMS, drawn (src/game/mechanisms.js plays them; docs/themed-challenges.md says what each is). Every
// one is drawn from the physics' own clock (`world.time`), so what a player sees is what the ball meets, and every
// timed one gives a TELL about a second before it changes: a geyser swells, a phantom wall flickers, a flag lifts
// before a gust, a wet sheen runs ahead of the tide. These are stand-ins in primitives; Polyfork's pieces replace
// them one by one (docs/course-pieces.md, Phase C) without changing what they say.
//
// Drawing only: nothing here changes how a hole plays.
import { PHYS } from "../physics";
import { cyclePart, currentSway, pendulumAt, roverAt, spinnerAt } from "../mechanisms";
import { clamp } from "./util";

// How long before a timed thing changes its tell begins, in seconds of the world's clock.
export const TELL_LEAD = 1;

// Where a timed thing stands: on or off, and how close it is to changing (0 far off, 1 about to), so a tell can
// build. `timed` is { period, share, phase? }.
export function tellOf(timed, time, lead = TELL_LEAD) {
  if (!timed || !(timed.period > 0)) return { on: true, warn: 0 };
  const part = cyclePart(timed, time);
  const on = part < timed.share;
  const toChange = (on ? timed.share - part : 1 - part) * timed.period;
  return { on, warn: clamp(1 - toChange / Math.min(lead, timed.period / 3), 0, 1) };
}

// Where a launcher's thrown ball comes down: its throw for as long as it flies.
export function landingOf(m) {
  const ticks = m.air || PHYS.airTicks;
  return { x: m.x + m.throw.x * ticks, z: m.z + m.throw.z * ticks };
}

const lengthOf = (v) => Math.hypot(v.x, v.z) || 1;

export function createDevices({ THREE, hole, world, course, palette, highContrast, reducedMotion, standard, mesh, flat, surfaceAt, timedWalls = [], timedPonds = [] }) {
  const updates = [];
  // A mechanism's stand-in meshes, for a hero's model to hide when it arrives (hole/heroes.js).
  const standIns = new Map();
  const lift = (x, z) => surfaceAt(x, z);
  const chevronShape = (() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.18, -0.22);
    shape.lineTo(0.02, 0);
    shape.lineTo(-0.18, 0.22);
    shape.lineTo(-0.06, 0.22);
    shape.lineTo(0.14, 0);
    shape.lineTo(-0.06, -0.22);
    shape.closePath();
    return shape;
  })();
  const chevronGeometry = new THREE.ShapeGeometry(chevronShape);
  chevronGeometry.rotateX(-Math.PI / 2);

  // A flat rectangle lying on the turf, a hair above it.
  function patch(m, material, y = 0.006) {
    const plane = mesh(new THREE.PlaneGeometry(m.w, m.d), material, { cast: false, receive: true });
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(m.x, lift(m.x, m.z) + y, m.z);
    plane.renderOrder = 2;
    course.add(plane);
    return plane;
  }

  // Chevrons that slide across an area the way it pushes, at a pace that matches the push. `strength(time)` is
  // -1 to 1 (a current swinging), or 1 for a steady belt.
  function chevrons(m, color, strength) {
    const dir = { x: m.drift.x / lengthOf(m.drift), z: m.drift.z / lengthOf(m.drift) };
    const span = Math.abs(dir.x) * m.w + Math.abs(dir.z) * m.d;
    const across = Math.abs(dir.z) * m.w + Math.abs(dir.x) * m.d;
    const rows = Math.max(1, Math.round(across / 1.2));
    const count = Math.max(2, Math.round(span / 0.9));
    const material = flat(color, { transparent: true, opacity: 0.85, depthWrite: false });
    const marks = [];
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < count; i++) {
        const mark = new THREE.Mesh(chevronGeometry, material);
        mark.renderOrder = 3;
        course.add(mark);
        marks.push({ mark, row: (r + 0.5) / rows - 0.5, i });
      }
    }
    const heading = Math.atan2(-dir.z, dir.x);
    const pace = (lengthOf(m.drift) / 0.016) * 30;
    let travel = 0;
    let last = world.time;
    updates.push(() => {
      const s = strength(world.time);
      travel += (world.time - last) * pace * s;
      last = world.time;
      for (const { mark, row, i } of marks) {
        let u = ((i / count + travel / span) % 1 + 1) % 1;
        u -= 0.5;
        const x = m.x + dir.x * u * span - dir.z * row * across;
        const z = m.z + dir.z * u * span + dir.x * row * across;
        mark.position.set(x, lift(x, z) + 0.012, z);
        mark.rotation.y = s < 0 ? heading + Math.PI : heading;
        // Fading at the ends of the strip, and with the push: a slack current shows slack chevrons.
        const edge = 1 - Math.abs(u) * 2;
        mark.visible = true;
        mark.scale.setScalar(clamp(edge * 3, 0, 1) * (0.45 + 0.55 * Math.abs(s)));
      }
    });
  }

  for (const m of hole.mechanisms || []) {
    if (m.kind === "conveyor") {
      patch(m, standard("#8a6e4b"), 0.004);
      chevrons(m, "#f3e2c0", () => 1);
    } else if (m.kind === "current") {
      patch(m, flat(highContrast ? "#1d4ed8" : "#5fb0dc", { transparent: true, opacity: 0.8, depthWrite: false }), 0.004);
      chevrons(m, "#ffffff", (time) => currentSway(m, time));
      // A float that bobs the way the water is about to go.
      const float = mesh(new THREE.SphereGeometry(0.16, 10, 8), standard("#e85a4f", { roughness: 0.5 }));
      course.add(float);
      const dir = { x: m.drift.x / lengthOf(m.drift), z: m.drift.z / lengthOf(m.drift) };
      const reach = (Math.abs(dir.x) * m.w + Math.abs(dir.z) * m.d) * 0.3;
      updates.push(() => {
        const s = currentSway(m, world.time + 0.4);
        const x = m.x + dir.x * reach * s;
        const z = m.z + dir.z * reach * s;
        float.position.set(x, lift(x, z) + 0.12, z);
      });
    } else if (m.kind === "surface") {
      if (m.grain) {
        patch(m, standard("#e6d7b0"), 0.004);
        // Raked lines along the grain.
        const g = { x: m.grain.x / lengthOf(m.grain), z: m.grain.z / lengthOf(m.grain) };
        const along = Math.abs(g.x) * m.w + Math.abs(g.z) * m.d;
        const across = Math.abs(g.z) * m.w + Math.abs(g.x) * m.d;
        const lines = Math.max(2, Math.round(across / 0.35));
        const lineMaterial = flat("#c4ae7c");
        for (let i = 0; i < lines; i++) {
          const off = ((i + 0.5) / lines - 0.5) * across;
          const x = m.x - g.z * off;
          const z = m.z + g.x * off;
          const line = new THREE.Mesh(new THREE.PlaneGeometry(along - 0.1, 0.05), lineMaterial);
          line.rotation.set(-Math.PI / 2, 0, Math.atan2(-g.z, g.x));
          line.position.set(x, lift(x, z) + 0.009, z);
          line.renderOrder = 3;
          course.add(line);
        }
      } else if (m.friction > PHYS.friction) {
        // Slick: pale, glossy, with long reflection streaks.
        const ice = patch(m, standard("#d6eef8", { roughness: 0.12, metalness: 0.05 }), 0.004);
        ice.receiveShadow = true;
        const streak = flat("#ffffff", { transparent: true, opacity: 0.75, depthWrite: false });
        for (let i = 0; i < 3; i++) {
          const x = m.x + (i - 1) * m.w * 0.22;
          const z = m.z + (i - 1) * m.d * 0.18;
          const line = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(m.w, m.d) * 0.5, 0.08), streak);
          line.rotation.set(-Math.PI / 2, 0, 0.35);
          line.position.set(x, lift(x, z) + 0.009, z);
          line.renderOrder = 3;
          course.add(line);
        }
      } else {
        // Sticky: gloopy and glossy, with slow bubbles.
        patch(m, standard("#f2a7c4", { roughness: 0.25 }), 0.004);
        const bubbles = [];
        for (let i = 0; i < 3; i++) {
          const bubble = mesh(new THREE.SphereGeometry(0.09, 8, 6), standard("#f8cfe0", { roughness: 0.2 }), { cast: false });
          course.add(bubble);
          bubbles.push({ bubble, x: m.x + (i - 1) * m.w * 0.28, z: m.z + ((i % 2) - 0.5) * m.d * 0.4, phase: i * 0.37 });
        }
        updates.push(() => {
          for (const b of bubbles) {
            const u = reducedMotion ? 0.5 : (world.time * 0.4 + b.phase) % 1;
            b.bubble.scale.setScalar(0.4 + u);
            b.bubble.position.set(b.x, lift(b.x, b.z) + 0.02, b.z);
          }
        });
      }
    } else if (m.kind === "wind") {
      // A flag at the upwind corner that lifts before each gust and streams while it blows, and streaks that
      // cross the area while it is on.
      const dir = { x: m.drift.x / lengthOf(m.drift), z: m.drift.z / lengthOf(m.drift) };
      const px = m.x - dir.x * (m.w / 2) * 0.9 + dir.z * (m.w / 2) * 0.9;
      const pz = m.z - dir.z * (m.d / 2) * 0.9 - dir.x * (m.d / 2) * 0.9;
      const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), standard("#6b5b45"));
      pole.position.set(px, lift(px, pz) + 0.8, pz);
      const pennant = mesh(new THREE.ConeGeometry(0.16, 0.7, 4), standard("#e85a4f", { roughness: 0.6 }));
      const flagRoot = new THREE.Group();
      flagRoot.position.set(px, lift(px, pz) + 1.45, pz);
      pennant.rotation.z = -Math.PI / 2;
      pennant.position.x = 0.35;
      flagRoot.add(pennant);
      course.add(pole, flagRoot);
      // The fan's or sprinkler's model replaces the flag (hole/mechanism-models.js); the streaks stay.
      standIns.set(m, [pole, flagRoot]);
      const heading = Math.atan2(-dir.z, dir.x);
      const streakMaterial = flat("#ffffff", { transparent: true, opacity: 0, depthWrite: false });
      const streaks = [];
      for (let i = 0; i < 4; i++) {
        const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.06), streakMaterial);
        streak.rotation.set(-Math.PI / 2, 0, heading);
        streak.renderOrder = 3;
        course.add(streak);
        streaks.push({ streak, row: (i + 0.5) / 4 - 0.5, phase: i * 0.29 });
      }
      const span = Math.abs(dir.x) * m.w + Math.abs(dir.z) * m.d;
      const across = Math.abs(dir.z) * m.w + Math.abs(dir.x) * m.d;
      updates.push(() => {
        const { on, warn } = tellOf(m, world.time);
        // Limp when calm, lifting through the tell, streaming in the gust; dropping as the gust ends.
        const blow = on ? 1 - warn * 0.6 : warn;
        flagRoot.rotation.y = heading;
        flagRoot.rotation.z = -1.2 * (1 - blow);
        streakMaterial.opacity = on ? 0.75 : 0;
        for (const s of streaks) {
          const u = (((world.time * 0.9 + s.phase) % 1) + 1) % 1 - 0.5;
          const x = m.x + dir.x * u * span - dir.z * s.row * across;
          const z = m.z + dir.z * u * span + dir.x * s.row * across;
          s.streak.position.set(x, lift(x, z) + 0.25, z);
        }
      });
    } else if (m.kind === "launcher") {
      // A pool with a spout that swells through the tell and stands tall while it erupts, and a faint ring
      // where a thrown ball comes down.
      const y = lift(m.x, m.z);
      const pool = mesh(new THREE.CylinderGeometry(m.r, m.r * 1.08, 0.08, 24), standard("#f4f8fb", { roughness: 0.3 }), { cast: false, receive: true });
      pool.position.set(m.x, y + 0.04, m.z);
      const rim = mesh(new THREE.TorusGeometry(m.r, 0.07, 6, 24), standard(palette.wall));
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(m.x, y + 0.08, m.z);
      const spout = mesh(new THREE.CylinderGeometry(m.r * 0.35, m.r * 0.6, 1, 12), standard("#ffffff", { roughness: 0.35, transparent: true, opacity: 0.9 }), { cast: false });
      course.add(pool, rim, spout);
      const land = landingOf(m);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28), flat("#ffffff", { transparent: true, opacity: 0.55, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(land.x, lift(land.x, land.z) + 0.01, land.z);
      ring.renderOrder = 3;
      course.add(ring);
      updates.push(() => {
        const { on, warn } = tellOf(m, world.time);
        const height = on ? 1.8 - warn * 1.2 : 0.05 + warn * 0.35;
        spout.scale.y = height;
        spout.scale.x = spout.scale.z = on ? 1 : 0.7 + warn * 0.5;
        spout.position.set(m.x, y + 0.08 + height / 2, m.z);
        spout.visible = height > 0.06;
      });
    } else if (m.kind === "attractor") {
      // A magnet's pillar, and rings that ripple inward, closer together where the pull is strongest.
      const y = lift(m.x, m.z);
      const pillar = mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 12), standard("#3a6ea5", { roughness: 0.3, metalness: 0.4 }));
      pillar.position.set(m.x, y + 0.25, m.z);
      course.add(pillar);
      // The magnet's model replaces the pillar; the rings stay, to show its reach.
      standIns.set(m, [pillar]);
      const rings = [];
      for (let i = 0; i < 4; i++) {
        const material = flat("#5e8fb8", { transparent: true, opacity: 0.5, depthWrite: false });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 40), material);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(m.x, y + 0.012, m.z);
        ring.renderOrder = 3;
        course.add(ring);
        rings.push({ ring, material, phase: i / 4 });
      }
      updates.push(() => {
        for (const r of rings) {
          const u = reducedMotion ? r.phase : (((r.phase - world.time * 0.35) % 1) + 1) % 1;
          // Squared, so the rings bunch up near the magnet.
          const radius = Math.max(0.3, m.reach * u * u);
          r.ring.scale.setScalar(radius);
          r.material.opacity = 0.55 * (1 - u);
        }
      });
    } else if (m.kind === "rover") {
      // Its whole path painted faintly on the turf, and the rover itself going along it.
      const dot = flat("#ffffff", { transparent: true, opacity: 0.45, depthWrite: false });
      for (let i = 0; i + 1 < m.path.length; i++) {
        const a = m.path[i];
        const b = m.path[i + 1];
        const steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
        for (let k = 0; k <= steps; k++) {
          const x = a.x + ((b.x - a.x) * k) / steps;
          const z = a.z + ((b.z - a.z) * k) / steps;
          const mark = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), dot);
          mark.rotation.x = -Math.PI / 2;
          mark.position.set(x, lift(x, z) + 0.01, z);
          mark.renderOrder = 3;
          course.add(mark);
        }
      }
      const body = mesh(new THREE.IcosahedronGeometry(m.radius, 0), standard("#c8a46a", { flatShading: true }));
      course.add(body);
      let rollAngle = 0;
      let prev = roverAt(m, world.time);
      updates.push(() => {
        const at = roverAt(m, world.time);
        rollAngle += Math.hypot(at.x - prev.x, at.z - prev.z) / m.radius;
        prev = at;
        body.position.set(at.x, lift(at.x, at.z) + m.radius, at.z);
        body.rotation.x = rollAngle;
      });
    } else if (m.kind === "pendulum") {
      // Stand-in (hole/heroes.js draws the clock over it): the bob, seen as a bar across the gate, and its swing
      // painted faintly on the turf.
      const y = lift(m.x, m.z);
      const bob = mesh(new THREE.BoxGeometry(m.half * 2, 0.5, m.t || 0.25), standard("#e1af0f", { roughness: 0.4, metalness: 0.3 }));
      if (m.axis === "z") bob.rotation.y = Math.PI / 2;
      const reach = m.length * Math.sin(m.swing) + m.half;
      const track = new THREE.Mesh(new THREE.PlaneGeometry(m.axis === "z" ? 0.06 : reach * 2, m.axis === "z" ? reach * 2 : 0.06), flat("#ffffff", { transparent: true, opacity: 0.45, depthWrite: false }));
      track.rotation.x = -Math.PI / 2;
      track.position.set(m.x, y + 0.01, m.z);
      track.renderOrder = 3;
      course.add(bob, track);
      standIns.set(m, [bob, track]);
      updates.push(() => {
        const at = pendulumAt(m, world.time);
        bob.position.set(at.x, y + 0.3, at.z);
      });
    } else if (m.kind === "turntable") {
      // Stand-in: a striped disc turning with the physics' clock.
      const y = lift(m.x, m.z);
      const disc = new THREE.Group();
      const base = mesh(new THREE.CylinderGeometry(m.r, m.r, 0.04, 40), standard("#f9f5ec", { roughness: 0.5 }), { cast: false, receive: true });
      disc.add(base);
      for (let i = 0; i < 4; i++) {
        const wedge = mesh(new THREE.CylinderGeometry(m.r * 0.98, m.r * 0.98, 0.045, 10, 1, false, (i * Math.PI) / 2, Math.PI / 4), standard("#b63735", { roughness: 0.5 }), { cast: false });
        disc.add(wedge);
      }
      disc.position.set(m.x, y + 0.02, m.z);
      course.add(disc);
      standIns.set(m, [disc]);
      updates.push(() => {
        if (reducedMotion) return;
        disc.rotation.y = -((m.dir === -1 ? -1 : 1) * world.time * 2 * Math.PI) / m.period;
      });
    } else if (m.kind === "spinner") {
      // A post, the turning bar, and the circle it sweeps painted faintly on the turf.
      const y = lift(m.x, m.z);
      const post = mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.7, 10), standard("#5a4632"));
      post.position.set(m.x, y + 0.35, m.z);
      const sweep = new THREE.Mesh(new THREE.RingGeometry(m.arm - 0.04, m.arm + 0.04, 48), flat("#ffffff", { transparent: true, opacity: 0.45, depthWrite: false }));
      sweep.rotation.x = -Math.PI / 2;
      sweep.position.set(m.x, y + 0.01, m.z);
      sweep.renderOrder = 3;
      const span = m.arms === 2 ? m.arm * 2 : m.arm;
      const bar = mesh(new THREE.BoxGeometry(span, 0.22, 0.16), standard("#8a6e4b"));
      course.add(post, sweep, bar);
      // The turnstile's model replaces the post and the bar; the sweep stays.
      standIns.set(m, [post, bar]);
      updates.push(() => {
        const { tail, tip } = spinnerAt(m, world.time);
        const cx = (tail.x + tip.x) / 2;
        const cz = (tail.z + tip.z) / 2;
        bar.position.set(cx, y + 0.2, cz);
        bar.rotation.y = Math.atan2(-(tip.z - tail.z), tip.x - tail.x);
      });
    }
  }

  // Timed walls: solid while up, a ghost outline while down, flickering through the tell.
  for (const { board, timed, ghost } of timedWalls) {
    updates.push(() => {
      // A wall a hero's model now draws (a castle's gate, a frog's lips: hole/heroes.js) stays hidden.
      if (board.userData.replaced) {
        board.visible = false;
        ghost.visible = false;
        return;
      }
      const { on, warn } = tellOf(timed, world.time);
      const flicker = warn > 0 && !reducedMotion && Math.floor(world.time * 16) % 2 === 0;
      board.visible = on !== flicker;
      ghost.visible = !board.visible;
    });
  }

  // Timed water: full while on, drained to wet sand while off; a sheen creeps in ahead of the tide.
  for (const { water, sheen, timed, ripples = [] } of timedPonds) {
    updates.push(() => {
      const { on, warn } = tellOf(timed, world.time);
      water.visible = on;
      for (const ripple of ripples) ripple.visible = on;
      sheen.visible = !on && warn > 0;
      sheen.scale.setScalar(0.3 + warn * 0.7);
    });
  }

  // Pipes on a straight lane (version 4: a frog's, a tunnel door's, a loop's): a dark mouth and a spout at the exit.
  // A shaped hole draws its own (hole/shaped.js).
  if (!hole.pads) {
    const mouthMaterial = flat("#1f1b4d");
    const spoutMaterial = standard(palette.accent, { roughness: 0.45 });
    for (const pipe of hole.pipes || []) {
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.43, 24), mouthMaterial);
      mouth.rotation.x = -Math.PI / 2;
      mouth.position.set(pipe.in.x, lift(pipe.in.x, pipe.in.z) + 0.012, pipe.in.z);
      mouth.renderOrder = 3;
      const spout = mesh(new THREE.TorusGeometry(0.36, 0.1, 8, 20), spoutMaterial);
      spout.position.set(pipe.out.x - pipe.dir.x * 0.3, lift(pipe.out.x, pipe.out.z) + 0.3, pipe.out.z - pipe.dir.z * 0.3);
      spout.rotation.y = Math.atan2(pipe.dir.x, pipe.dir.z);
      course.add(mouth, spout);
    }
  }

  return {
    update() {
      for (const fn of updates) fn();
    },
    standIns,
  };
}
