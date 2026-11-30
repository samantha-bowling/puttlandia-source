// The party engine's drawing (docs/economy.md, section 15.2): a Cheer or an Ace Party, built from its blocks
// (`partyOf` in src/economy/party.js) and thrown from a point on the ground. three.js is injected, never imported
// (cdn.js says why). Used by the hole (src/game/hole/celebration.js); the prize counter's pedestal and the desk's
// preview come later.
//
// SAFETY: the tier's budget is a ceiling, never a target: pieces in the air, a fountain's droplets included (fewer
// on a low-end device), how long it lasts, and how high anything goes (a launch range is scaled down so it peaks
// under the tier's height, and anything that rises fades out before it). The one exception is The Emerald
// Jubilee's beam, a Cheer from before the engine, which keeps its height and length (BEAM_HEIGHT, 2.9 seconds). Nothing flashes: a twinkle is a smooth swell at MOST_FLASHES_A_SECOND or fewer, and
// no colour or light switches on and off. Under reduced motion `play` shows the party still, as it is a moment
// after the burst, and nothing moves until it is stopped.
import { MOST_FLASHES_A_SECOND } from "@/economy/party";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A low-end device draws this share of the pieces (the graphics tier says which devices those are).
export const LOW_END_SHARE = 0.4;
// Where the pieces start, above the ground, and the last half second in which they shrink away.
const START_Y = 0.2;
const FADE_SECONDS = 0.5;
// The beam: as tall as The Emerald Jubilee's was, before the engine; and how long it lasts on a Cheer.
export const BEAM_HEIGHT = 9;
const CHEER_BEAM_SECONDS = 2.9;
// Pieces with no gravity slow down in the air (each tick keeps this share of the speed).
const DRAG = 0.95;
const ACE_DRAG = 0.975;
// Pieces fade out over the last this-many metres below the tier's height.
export const TOP_FADE = 0.6;
// The fountain: droplets in flight (out of the tier's count), each flight's time in seconds, and how high it goes.
const DROPLETS = 36;
const FOUNTAIN_FLIGHT = 1.7;
const FOUNTAIN_HEIGHT = 3.5;
// A still party (reduced motion) is drawn as it is this many ticks after the burst.
const STILL_TICKS = 30;

// The colours the pieces take, in turn: a party's own list when it has one (the free Cheers keep the colours
// they had before the engine), otherwise its two colours, each lightened, and white.
export function partyPalette(THREE, colors) {
  if (colors.length > 2) return colors.slice();
  const [a, b] = colors;
  const white = new THREE.Color("#ffffff");
  const light = (hex) => "#" + new THREE.Color(hex).lerp(white, 0.45).getHexString();
  return [a, b, light(a), light(b), "#ffffff"];
}

function geometryFor(THREE, shape) {
  const [w, h] = shape.size;
  if (shape.name === "bubble") return new THREE.SphereGeometry(w / 2, 8, 6);
  if (shape.name === "star") {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? w / 2 : w / 5;
      const a = (i / 10) * TAU + Math.PI / 2;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ShapeGeometry(star);
  }
  return new THREE.PlaneGeometry(w, h);
}

// `party`: what partyOf returned (null draws nothing, and this returns null). `at`: { x, z } on the ground.
export function createParty({ THREE, scene, party, at, reducedMotion = false, lowEnd = false, random = Math.random }) {
  if (!party || !scene) return null;
  const { budget, motion, extra } = party;
  const cheer = party.tier === "celebration";
  const palette = partyPalette(THREE, party.colors);
  const share = lowEnd ? LOW_END_SHARE : 1;
  const droplets = extra === "fountain" ? Math.round(DROPLETS * share) : 0;
  const total = Math.max(1, Math.round(budget.count * share) - droplets);
  const owned = []; // every geometry and material made here, disposed with the party
  const objects = []; // everything added to the scene
  const add = (object) => {
    object.visible = false;
    object.frustumCulled = false;
    scene.add(object);
    objects.push(object);
    return object;
  };
  const make = (thing) => (owned.push(thing), thing);
  const tmpColor = new THREE.Color();
  const dummy = new THREE.Object3D();

  // The shapes: one instanced mesh each, the pieces shared out between them.
  const groups = party.shapes.map((shape, s) => {
    const n = Math.floor(total / party.shapes.length) + (s === 0 ? total % party.shapes.length : 0);
    const bubble = shape.name === "bubble";
    const material = make(new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide, ...(bubble ? { transparent: true, opacity: 0.6, depthWrite: false } : {}) }));
    const mesh = add(new THREE.InstancedMesh(make(geometryFor(THREE, shape)), material, n));
    const pieces = [];
    for (let i = 0; i < n; i++) {
      mesh.setColorAt(i, tmpColor.set(palette[(i + s) % palette.length]));
      pieces.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, spin: 0, phase: 0 });
    }
    return { shape, mesh, pieces };
  });

  // The extra (an Ace Party's, or The Emerald Jubilee's beam).
  let beam = null;
  let rings = [];
  let fountain = null;
  if (extra === "beam") {
    beam = add(new THREE.Mesh(make(new THREE.CylinderGeometry(0.42, 0.42, 1, 20, 1, true)), make(new THREE.MeshBasicMaterial({ color: party.colors[0], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))));
    beam.position.set(at.x, 0, at.z);
  } else if (extra === "ring") {
    const geometry = make(new THREE.TorusGeometry(1, 0.07, 6, 40));
    rings = [0, 1].map((k) => {
      const ring = add(new THREE.Mesh(geometry, make(new THREE.MeshBasicMaterial({ color: party.colors[k], transparent: true, opacity: 0, depthWrite: false }))));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(at.x, START_Y, at.z);
      return ring;
    });
  } else if (extra === "fountain") {
    fountain = add(new THREE.InstancedMesh(make(new THREE.SphereGeometry(0.1, 6, 4)), make(new THREE.MeshBasicMaterial({ color: "#ffffff" })), droplets));
    for (let i = 0; i < droplets; i++) fountain.setColorAt(i, tmpColor.set(palette[i % palette.length]));
  }

  let t = 0; // seconds since the burst
  let life = 0; // seconds left
  let on = false;
  let still = false;
  let hidden = false;
  let lastNow = 0;
  const length = budget.life;
  const beamLength = beam && cheer ? CHEER_BEAM_SECONDS : length;
  // The Jubilee's beam as it was; an Ace Party's softer, as it stands for its whole length.
  const beamMost = cheer ? 0.55 : 0.4;
  // A launch range that would rise above the tier's height is scaled down so its fastest peaks under it, below the
  // band where pieces fade (scaled, not cut off, so the pieces still go up to different heights).
  const tallest = motion.gravity > 0 ? Math.sqrt(2 * motion.gravity * Math.max(0.2, budget.height - TOP_FADE - START_Y)) : Infinity;
  const upScale = Math.min(1, tallest / motion.up[1]);
  // An Ace Party's floating pieces carry further before they slow.
  const drag = cheer ? DRAG : ACE_DRAG;
  const between = ([lo, hi]) => lo + random() * (hi - lo);

  function launch() {
    for (const { shape, pieces } of groups) {
      pieces.forEach((p, i) => {
        const angle = random() * TAU;
        const out = between(motion.out);
        p.x = at.x;
        p.y = START_Y;
        p.z = at.z;
        p.vx = Math.cos(angle) * out;
        p.vz = Math.sin(angle) * out;
        p.vy = between(motion.up) * upScale;
        p.rx = shape.flutter ? random() * TAU : 0;
        p.ry = random() * TAU;
        p.spin = shape.flutter ? (random() - 0.5) * 0.5 : (random() - 0.5) * 0.08;
        p.phase = (i / Math.max(1, pieces.length)) * TAU;
      });
    }
  }

  // One tick (a 60th of a second) of flight for every piece.
  function stepPieces(steps, now) {
    for (const { pieces } of groups) {
      pieces.forEach((p, i) => {
        p.vy -= motion.gravity * steps;
        if (motion.slowest !== undefined) p.vy = Math.max(p.vy, motion.slowest);
        if (motion.gravity <= 0) {
          const keep = Math.pow(drag, steps);
          p.vx *= keep;
          p.vz *= keep;
          if (motion.gravity === 0) p.vy *= keep;
        }
        p.x += p.vx * steps + (motion.sway ? Math.sin(now * 3 + i) * motion.sway * steps : 0);
        p.y = Math.min(budget.height, p.y + p.vy * steps);
        if (motion.floor) p.y = Math.max(0.03, p.y);
        p.z += p.vz * steps;
        p.rx += p.spin * steps;
        p.ry += p.spin * 0.7 * steps;
      });
    }
  }

  function drawPieces(now) {
    const fade = still ? 1 : clamp(life / FADE_SECONDS, 0, 1);
    for (const { mesh, pieces } of groups) {
      pieces.forEach((p, i) => {
        // Anything near the top fades out rather than piling up against it.
        let scale = fade * clamp((budget.height - p.y) / TOP_FADE, 0, 1);
        // A twinkle swells and settles, MOST_FLASHES_A_SECOND changes a second at most.
        if (motion.twinkle && !still) scale *= 0.7 + 0.3 * Math.sin(TAU * (MOST_FLASHES_A_SECOND / 2) * now + p.phase);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = !hidden && on;
    }
  }

  function drawExtra() {
    if (beam) {
      const height = still ? BEAM_HEIGHT : Math.min(1, t * 2.4) * BEAM_HEIGHT;
      const swell = still ? 1 : 1 + Math.sin(t * TAU) * 0.06;
      beam.scale.set(swell, Math.max(0.001, height), swell);
      beam.position.y = height / 2;
      beam.material.opacity = still ? 0.4 : clamp((beamLength - t) * 0.55, 0, beamMost);
      beam.visible = on && !hidden && (still || t < beamLength);
    }
    rings.forEach((ring, k) => {
      const since = still ? 1.2 : t - k * 1.2;
      const k01 = clamp(since / 1.8, 0, 1);
      const radius = 0.3 + (1 - (1 - k01) * (1 - k01)) * 3.7;
      ring.scale.set(radius, radius, 1);
      ring.position.y = START_Y + k01 * 0.6;
      ring.material.opacity = still ? 0.4 : since < 0 ? 0 : 0.7 * (1 - k01);
      ring.visible = on && !hidden && since >= 0 && k01 < 1;
    });
    if (fountain) {
      const up = Math.sqrt(2 * 9.8 * FOUNTAIN_HEIGHT);
      for (let i = 0; i < droplets; i++) {
        const offset = (i / droplets) * FOUNTAIN_FLIGHT;
        const now = still ? FOUNTAIN_FLIGHT : t;
        const tau = (((now - offset) % FOUNTAIN_FLIGHT) + FOUNTAIN_FLIGHT) % FOUNTAIN_FLIGHT;
        const startedAt = now - tau;
        // In flight once its first start has come, and only flights that land before the party ends.
        const flying = now >= offset && startedAt <= length - FOUNTAIN_FLIGHT;
        const angle = (i * 2.399) % TAU;
        dummy.position.set(at.x + Math.cos(angle) * 0.9 * tau, Math.max(0, START_Y + up * tau - 4.9 * tau * tau), at.z + Math.sin(angle) * 0.9 * tau);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(flying ? 1 : 0);
        dummy.updateMatrix();
        fountain.setMatrixAt(i, dummy.matrix);
      }
      fountain.instanceMatrix.needsUpdate = true;
      fountain.visible = on && !hidden && (still || t < length);
    }
  }

  function stop() {
    on = false;
    still = false;
    life = 0;
    for (const object of objects) object.visible = false;
  }

  return {
    // Throw it. Under reduced motion: the party, still, until it is stopped.
    play() {
      launch();
      t = 0;
      life = length;
      on = true;
      still = Boolean(reducedMotion);
      if (still) stepPieces(STILL_TICKS, 0);
      drawPieces(0);
      drawExtra();
    },
    update(dt, now = 0) {
      if (!on) return;
      // A still party (reduced motion) never moves, but goes after its length like any other.
      if (still) {
        t += dt;
        if (t >= length) stop();
        return;
      }
      t += dt;
      life -= dt;
      lastNow = now;
      stepPieces(dt * 60, now);
      drawPieces(now);
      drawExtra();
      if (life <= 0 && t >= beamLength) stop();
      else if (life <= 0) for (const { mesh } of groups) mesh.visible = false;
    },
    // Out of a picture (the postcard's), and back.
    setHidden(value) {
      hidden = Boolean(value);
      if (on) {
        drawPieces(lastNow);
        drawExtra();
      }
    },
    stop,
    get active() {
      return on;
    },
    // For tests: how many pieces it throws (a fountain's droplets included), and whether any of it shows.
    pieces: () => groups.reduce((sum, group) => sum + group.pieces.length, 0) + droplets,
    showing: () => objects.some((object) => object.visible),
    dispose() {
      stop();
      for (const object of objects) {
        scene.remove(object);
        // An instanced mesh's own buffers (its matrices and colours) go with it.
        if (object.isInstancedMesh) object.dispose();
      }
      for (const thing of owned) thing.dispose();
      owned.length = 0;
    },
  };
}
