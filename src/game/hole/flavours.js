// What an optional layer asks the hole to draw differently (src/lib/hole-aids.js `holeDress`): the Ministry's flavour
// permits (docs/design/m3a-ground.md 4.1; milestone 3 step 3.6). DRAWING ONLY: nothing here reads or writes the world
// except to look at where the ball is, and nothing changes the ball, the card or what can be seen of the hole.
//
//   iced-cup          icing and sprinkles over the cup's collar
//   courtesy-bow      each windmill nods once after the ball has gone past it (never while the ball is by its sails)
//   standing-ovation  two flamingos pop up behind the cup and hop on a good finish (par or better), and the hole's own
//                     flamingos hop with them
//   moon-dust         the flag floats as on the moon, and pale dust puffs where the ball has rolled
//
// Reduced motion: the icing and the dust are drawn still; there is no bow, no float, and the flamingos stand.

const ICING = "#FFF5FA";
const SPRINKLES = ["#F472B6", "#60A5FA", "#FACC15", "#34D399", "#A78BFA"];
const DUST = "#ECE8F6";
const DUST_COUNT = 28;

export function createFlavours({ THREE, hole, scene, course, visuals, flag, standard, mesh, flat, decal, surfaceAt, reducedMotion, dress }) {
  const on = (id) => dress.has(id);
  const cupY = surfaceAt(hole.cup.x, hole.cup.z);

  // --- The Iced Cup ---
  if (on("iced-cup")) {
    const icing = decal(new THREE.RingGeometry(0.41, 0.6, 32), flat(ICING), 0.006, 2);
    icing.position.set(hole.cup.x, 0.006 + cupY, hole.cup.z);
    course.add(icing);
    const sprinkle = new THREE.PlaneGeometry(0.03, 0.09);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.2;
      const r = 0.46 + (i % 4) * 0.032;
      const bit = decal(sprinkle, flat(SPRINKLES[i % SPRINKLES.length]), 0.0065, 3);
      bit.position.set(hole.cup.x + Math.cos(angle) * r, 0.0065 + cupY, hole.cup.z + Math.sin(angle) * r);
      bit.rotation.z = angle * 2.3;
      course.add(bit);
    }
  }

  // --- The Courtesy Bow ---
  const mills = on("courtesy-bow") ? visuals.filter((v) => v.obs?.type === "windmill") : [];
  for (const mill of mills) {
    mill.bowNear = false;
    mill.bowT = 0;
    // Nod in the mill's own frame (after its turn to face the lane), whichever way it faces.
    mill.root.rotation.order = "YXZ";
  }

  // --- The Standing Ovation ---
  const crowd = [];
  if (on("standing-ovation")) {
    // Behind the cup, looking back down the lane at the player.
    const dx = hole.cup.x - hole.tee.x;
    const dz = hole.cup.z - hole.tee.z;
    const len = Math.hypot(dx, dz) || 1;
    const ax = dx / len;
    const az = dz / len;
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const body = mesh(new THREE.SphereGeometry(0.34, 12, 10), standard("#ec4899"));
      body.scale.set(1, 0.72, 0.9);
      body.position.y = 0.62;
      const neck = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.46, 8), standard("#f472b6"));
      neck.position.set(0, 0.98, 0.18);
      const head = mesh(new THREE.SphereGeometry(0.12, 10, 8), standard("#ec4899"));
      head.position.set(0, 1.22, 0.24);
      const leg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), standard("#f9a8d4"));
      leg.position.y = 0.21;
      g.add(body, neck, head, leg);
      const x = hole.cup.x + ax * 1.5 - az * side * 1.1;
      const z = hole.cup.z + az * 1.5 + ax * side * 1.1;
      g.position.set(x, surfaceAt(x, z), z);
      g.rotation.y = Math.atan2(-ax, -az);
      g.scale.setScalar(0.001);
      g.visible = false;
      course.add(g);
      crowd.push({ g, phase: side > 0 ? 0 : 0.7 });
    }
  }
  const flock = on("standing-ovation") ? visuals.filter((v) => v.obs?.type === "flamingo") : [];
  let ovation = 0; // seconds left

  // --- The Moon Dust ---
  const dust = [];
  let lastDust = null;
  if (on("moon-dust")) {
    const geometry = new THREE.CircleGeometry(0.16, 12);
    for (let i = 0; i < DUST_COUNT; i++) {
      const puff = decal(geometry, flat(DUST, { transparent: true, opacity: 0 }), 0.012, 5);
      puff.visible = false;
      scene.add(puff);
      dust.push({ mesh: puff, life: 0 });
    }
  }
  let dustCursor = 0;
  const flagBase = flag.root.position.y;

  return {
    // Every frame, after the hole's own visuals.
    update(dt, elapsed, world) {
      const { ball } = world;
      if (!reducedMotion) {
        for (const mill of mills) {
          const reach = (mill.obs.radius || 1) + 1;
          const d = Math.hypot(ball.x - mill.obs.x, ball.z - mill.obs.z);
          if (d < reach) {
            // Back by the sails: stand straight at once.
            mill.bowNear = true;
            if (mill.bowT > 0) {
              mill.bowT = 0;
              mill.root.rotation.x = 0;
            }
          } else if (mill.bowNear && d > reach + 0.8) {
            mill.bowNear = false;
            mill.bowT = 1;
          }
          if (mill.bowT > 0) {
            mill.bowT = Math.max(0, mill.bowT - dt / 1.1);
            mill.root.rotation.x = -Math.sin((1 - mill.bowT) * Math.PI) * 0.16;
          }
        }
      }
      if (ovation > 0) {
        ovation = Math.max(0, ovation - dt);
        const t = 2.6 - ovation;
        for (const { g, phase } of crowd) {
          g.visible = ovation > 0;
          const grow = Math.min(1, t / 0.35) * Math.min(1, ovation / 0.35);
          g.scale.setScalar(Math.max(0.001, grow));
          if (!reducedMotion) {
            g.children[0].position.y = 0.62 + Math.abs(Math.sin(elapsed * 9 + phase)) * 0.12;
            g.rotation.z = Math.sin(elapsed * 7 + phase) * 0.12;
          }
        }
        if (!reducedMotion) for (const bird of flock) bird.slot.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.15 * Math.min(1, ovation);
      }
      if (dust.length) {
        if (!reducedMotion) flag.root.position.y = flagBase + 0.08 + Math.sin(elapsed * 1.3) * 0.06;
        // Never by the cup, so the hole is never veiled.
        const byCup = Math.hypot(ball.x - hole.cup.x, ball.z - hole.cup.z) < 0.7;
        const moving = Math.hypot(ball.vx, ball.vz) > 0.05 && !world.sunk && !ball.pipe && !byCup;
        if (moving && (!lastDust || Math.hypot(ball.x - lastDust.x, ball.z - lastDust.z) > 0.35)) {
          lastDust = { x: ball.x, z: ball.z };
          const puff = dust[dustCursor];
          dustCursor = (dustCursor + 1) % dust.length;
          puff.life = 1;
          puff.mesh.visible = true;
          puff.mesh.position.set(ball.x, 0.012 + surfaceAt(ball.x, ball.z), ball.z);
        }
        for (const puff of dust) {
          if (puff.life <= 0) continue;
          puff.life = Math.max(0, puff.life - dt * 0.4);
          puff.mesh.visible = puff.life > 0;
          puff.mesh.material.opacity = puff.life * 0.55;
          puff.mesh.scale.setScalar(reducedMotion ? 1 : 1.6 - puff.life * 0.6);
        }
      }
    },
    // The ball is in: applause for par or better.
    finish(strokes) {
      if ((crowd.length || flock.length) && strokes <= hole.par) ovation = 2.6;
    },
    // A new start: the windmills stand straight, the dust settles, the crowd sits down.
    reset() {
      ovation = 0;
      lastDust = null;
      for (const mill of mills) {
        mill.bowNear = false;
        mill.bowT = 0;
        mill.root.rotation.x = 0;
      }
      for (const { g } of crowd) {
        g.visible = false;
        g.scale.setScalar(0.001);
      }
      for (const bird of flock) bird.slot.position.y = bird.spec?.lift || 0;
      for (const puff of dust) {
        puff.life = 0;
        puff.mesh.visible = false;
      }
    },
  };
}
