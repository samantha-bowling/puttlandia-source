import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

const KIND_DEFAULTS = {
  glove: '#b63735',
  shell: '#f9f5ec',
  stone: '#8a7d6e',
  acorn: '#7c6a4e',
  jar: '#b8d8e6',
  card: '#f9f5ec',
  packet: '#e8a825',
  token: '#2a3f8f',
  ribbon: '#b63735',
  stick: '#7c6a4e',
  spoon: '#e8e4de',
  spool: '#b63735',
  lantern: '#e1af0f',
  cone: '#e8a825',
};

export const params = {
  kind: {
    type: 'choice',
    default: 'glove',
    options: Object.keys(KIND_DEFAULTS),
  },
  color: {
    type: 'color',
    default: KIND_DEFAULTS.glove,
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function pushPart(parts, geo, colorHex) {
  parts.push(paintGeometry(geo, colorHex));
  geo.dispose();
}

const BUILDERS = {
  // 1. Lumpy knitted mitten/glove lying flat
  glove(parts, mainColor) {
    const cream = '#f9f5ec';
    // Ribbed cuff
    const cuff = new THREE.BoxGeometry(0.056, 0.022, 0.024);
    cuff.translate(0, 0.011, 0.024);
    pushPart(parts, cuff, cream);

    // Plump main hand body
    const hand = new THREE.OctahedronGeometry(0.036, 1);
    hand.scale(0.86, 0.44, 1.08);
    hand.translate(0.002, 0.016, -0.010);
    pushPart(parts, hand, mainColor);

    // Angled thumb sticking out to the side
    const thumb = new THREE.CylinderGeometry(0.010, 0.012, 0.030, 5);
    thumb.rotateX(Math.PI / 2);
    thumb.rotateY(-0.55);
    thumb.translate(-0.030, 0.013, 0.002);
    pushPart(parts, thumb, mainColor);
  },

  // 2. Ribbed scallop shell standing slightly tilted on a small dark base
  shell(parts, mainColor) {
    const dark = '#33312f';
    const warmCream = '#e8e4de';

    // Tiny stand block so the shell displays upright toward the viewer
    const stand = new THREE.BoxGeometry(0.044, 0.010, 0.028);
    stand.translate(0, 0.005, 0);
    pushPart(parts, stand, dark);

    // Hinge ear base of scallop
    const hinge = new THREE.BoxGeometry(0.048, 0.016, 0.018);
    hinge.translate(0, 0.018, 0.002);
    pushPart(parts, hinge, warmCream);

    // 5 radiating fan ribs forming the scalloped shell silhouette
    const angles = [-0.52, -0.26, 0, 0.26, 0.52];
    const lengths = [0.064, 0.078, 0.084, 0.078, 0.064];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const len = lengths[i];
      const rib = new THREE.CylinderGeometry(0.011, 0.006, len, 5);
      rib.scale(1.0, 1.0, 0.65);
      rib.translate(0, len / 2, 0);
      rib.rotateZ(a);
      rib.rotateX(-0.18);
      rib.translate(0, 0.018, 0.003);
      pushPart(parts, rib, i % 2 === 0 ? mainColor : warmCream);
    }
  },

  // 3. Smooth flattened river pebble
  stone(parts, mainColor) {
    const pebble = new THREE.IcosahedronGeometry(0.046, 1);
    pebble.scale(1.02, 0.52, 0.80);
    // Flatten bottom vertices slightly so it sits stably
    const pos = pebble.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < -0.016) {
        pos.setY(i, -0.016);
      }
    }
    pushPart(parts, pebble, mainColor);
  },

  // 4. Plump acorn with dark wood cap and tiny stem
  acorn(parts, mainColor) {
    const capColor = '#574836';
    const stemColor = '#33312f';

    // Rounded tapered nut body
    const nutLower = new THREE.CylinderGeometry(0.032, 0.014, 0.040, 7);
    nutLower.translate(0, 0.020, 0);
    pushPart(parts, nutLower, mainColor);

    const nutUpper = new THREE.CylinderGeometry(0.031, 0.032, 0.024, 7);
    nutUpper.translate(0, 0.052, 0);
    pushPart(parts, nutUpper, mainColor);

    // Chunky domed cap overhanging the nut
    const capRim = new THREE.CylinderGeometry(0.038, 0.040, 0.022, 7);
    capRim.translate(0, 0.072, 0);
    pushPart(parts, capRim, capColor);

    const capTop = new THREE.CylinderGeometry(0.018, 0.038, 0.018, 7);
    capTop.translate(0, 0.092, 0);
    pushPart(parts, capTop, capColor);

    // Little angled stem
    const stem = new THREE.CylinderGeometry(0.005, 0.006, 0.022, 5);
    stem.rotateZ(-0.22);
    stem.translate(0.003, 0.109, 0);
    pushPart(parts, stem, stemColor);
  },

  // 5. Small corked glass jar with a cream paper label band
  jar(parts, mainColor) {
    const corkColor = '#7c6a4e';
    const labelColor = '#f9f5ec';

    // Jar body (pale blue glass vertex color)
    const body = new THREE.CylinderGeometry(0.034, 0.034, 0.078, 7);
    body.translate(0, 0.039, 0);
    pushPart(parts, body, mainColor);

    // Cream paper label band around the middle
    const band = new THREE.CylinderGeometry(0.0355, 0.0355, 0.034, 7);
    band.translate(0, 0.040, 0);
    pushPart(parts, band, labelColor);

    // Tapered shoulder & lip
    const shoulder = new THREE.CylinderGeometry(0.022, 0.034, 0.016, 7);
    shoulder.translate(0, 0.086, 0);
    pushPart(parts, shoulder, mainColor);

    const lip = new THREE.CylinderGeometry(0.026, 0.025, 0.010, 7);
    lip.translate(0, 0.098, 0);
    pushPart(parts, lip, mainColor);

    // Tapered wood cork stopper
    const cork = new THREE.CylinderGeometry(0.020, 0.016, 0.024, 6);
    cork.translate(0, 0.112, 0);
    pushPart(parts, cork, corkColor);
  },

  // 6. Folded paper card standing as a tent
  card(parts, mainColor) {
    const accent = '#2a3f8f';
    const backShade = '#e8e4de';
    const tilt = 0.28;

    // Front tent leaf
    const front = new THREE.BoxGeometry(0.084, 0.096, 0.005);
    front.rotateX(-tilt);
    front.translate(0, 0.048, 0.014);
    pushPart(parts, front, mainColor);

    // Subtle colored decorative stripe on front leaf (no text)
    const stripe = new THREE.BoxGeometry(0.068, 0.010, 0.004);
    stripe.rotateX(-tilt);
    stripe.translate(0, 0.068, 0.011);
    pushPart(parts, stripe, accent);

    // Rear tent leaf
    const back = new THREE.BoxGeometry(0.084, 0.096, 0.005);
    back.rotateX(tilt);
    back.translate(0, 0.048, -0.014);
    pushPart(parts, back, backShade);
  },

  // 7. Seed packet, slightly bent/curved standing upright
  packet(parts, mainColor) {
    const cream = '#f9f5ec';
    const accent = '#b63735';

    // Lower half tilted slightly forward
    const lower = new THREE.BoxGeometry(0.076, 0.056, 0.014);
    lower.rotateX(-0.09);
    lower.translate(0, 0.032, 0.002);
    pushPart(parts, lower, mainColor);

    // Upper half bent slightly back for lively paper curl
    const upper = new THREE.BoxGeometry(0.076, 0.056, 0.012);
    upper.rotateX(0.14);
    upper.translate(0, 0.082, 0.001);
    pushPart(parts, upper, mainColor);

    // Crimped cream top & bottom seals
    const topSeal = new THREE.BoxGeometry(0.078, 0.010, 0.014);
    topSeal.rotateX(0.14);
    topSeal.translate(0, 0.112, -0.003);
    pushPart(parts, topSeal, cream);

    const botSeal = new THREE.BoxGeometry(0.078, 0.008, 0.016);
    botSeal.translate(0, 0.004, 0.004);
    pushPart(parts, botSeal, cream);

    // Simple diamond emblem on front (no text)
    const badge = new THREE.BoxGeometry(0.022, 0.022, 0.005);
    badge.rotateZ(Math.PI / 4);
    badge.rotateX(0.05);
    badge.translate(0, 0.066, 0.009);
    pushPart(parts, badge, accent);
  },

  // 8. Round flat disc on a tiny stand, like a big button or badge
  token(parts, mainColor) {
    const brass = '#c9a24a';
    const standColor = '#574836';

    // Tiny wooden display stand
    const base = new THREE.BoxGeometry(0.054, 0.014, 0.034);
    base.translate(0, 0.007, 0);
    pushPart(parts, base, standColor);

    // Raised brass outer rim
    const rim = new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10);
    rim.rotateX(Math.PI / 2);
    rim.translate(0, 0.054, 0);
    pushPart(parts, rim, brass);

    // Coloured inner badge face
    const disc = new THREE.CylinderGeometry(0.034, 0.034, 0.015, 10);
    disc.rotateX(Math.PI / 2);
    disc.translate(0, 0.054, 0);
    pushPart(parts, disc, mainColor);
  },

  // 9. Rosette / ribbon with two tails
  ribbon(parts, mainColor) {
    const brass = '#e1af0f';
    const cream = '#f9f5ec';

    // Two angled ribbon tails reaching down to y = 0
    const leftTail = new THREE.BoxGeometry(0.022, 0.068, 0.008);
    leftTail.rotateZ(-0.18);
    leftTail.translate(-0.016, 0.034, -0.004);
    pushPart(parts, leftTail, mainColor);

    const rightTail = new THREE.BoxGeometry(0.022, 0.068, 0.008);
    rightTail.rotateZ(0.18);
    rightTail.translate(0.016, 0.034, -0.004);
    pushPart(parts, rightTail, mainColor);

    // Pleated rosette wheel
    const wheel = new THREE.CylinderGeometry(0.038, 0.038, 0.014, 10);
    wheel.rotateX(Math.PI / 2);
    wheel.translate(0, 0.084, 0.003);
    pushPart(parts, wheel, mainColor);

    // Brass ring & cream center button
    const ring = new THREE.CylinderGeometry(0.024, 0.024, 0.017, 8);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 0.084, 0.005);
    pushPart(parts, ring, brass);

    const center = new THREE.CylinderGeometry(0.014, 0.014, 0.019, 8);
    center.rotateX(Math.PI / 2);
    center.translate(0, 0.084, 0.006);
    pushPart(parts, center, cream);
  },

  // 10. Long thin stick leaning on a small block
  stick(parts, mainColor) {
    const blockColor = '#574836';
    const tipColor = '#f9f5ec';

    // Small chunky wooden support block
    const block = new THREE.BoxGeometry(0.038, 0.028, 0.034);
    block.translate(-0.018, 0.014, 0);
    pushPart(parts, block, blockColor);

    // Long thin stick leaning diagonally across the block
    const rod = new THREE.CylinderGeometry(0.007, 0.009, 0.118, 6);
    rod.rotateZ(0.72);
    rod.translate(0.006, 0.044, 0.002);
    pushPart(parts, rod, mainColor);

    // Tapered pale tip at the upper end
    const tip = new THREE.ConeGeometry(0.007, 0.018, 6);
    tip.rotateZ(0.72);
    tip.translate(-0.038, 0.088, 0.002);
    pushPart(parts, tip, tipColor);
  },

  // 11. Spoon lying on a little rest
  spoon(parts, mainColor) {
    const restColor = '#574836';

    // Little dark wood display rest block
    const rest = new THREE.BoxGeometry(0.024, 0.016, 0.032);
    rest.translate(-0.006, 0.008, 0);
    pushPart(parts, rest, restColor);

    // Spoon handle resting across the block
    const handle = new THREE.BoxGeometry(0.060, 0.007, 0.012);
    handle.rotateZ(0.14);
    handle.translate(-0.018, 0.020, 0);
    pushPart(parts, handle, mainColor);

    // Rounded oval spoon bowl at the right end
    const bowl = new THREE.CylinderGeometry(0.020, 0.015, 0.012, 8);
    bowl.scale(1.22, 1.0, 0.82);
    bowl.rotateZ(0.10);
    bowl.translate(0.026, 0.024, 0);
    pushPart(parts, bowl, mainColor);
  },

  // 12. Cotton reel / spool with turns of thread
  spool(parts, mainColor) {
    const woodColor = '#7c6a4e';
    const darkHole = '#33312f';

    // Bottom wooden flange
    const botFlange = new THREE.CylinderGeometry(0.034, 0.036, 0.014, 8);
    botFlange.translate(0, 0.007, 0);
    pushPart(parts, botFlange, woodColor);

    // Plump wound thread cylinder
    const thread = new THREE.CylinderGeometry(0.028, 0.028, 0.068, 8);
    thread.translate(0, 0.048, 0);
    pushPart(parts, thread, mainColor);

    // Top wooden flange
    const topFlange = new THREE.CylinderGeometry(0.036, 0.034, 0.014, 8);
    topFlange.translate(0, 0.089, 0);
    pushPart(parts, topFlange, woodColor);

    // Dark center axle hole cap on top
    const hole = new THREE.CylinderGeometry(0.010, 0.010, 0.004, 6);
    hole.translate(0, 0.096, 0);
    pushPart(parts, hole, darkHole);
  },

  // 13. Small lantern with warm yellow glass
  lantern(parts, mainColor) {
    const glowYellow = '#f5d76e';
    const dark = '#33312f';

    // Stepped brass base
    const base = new THREE.CylinderGeometry(0.034, 0.038, 0.018, 6);
    base.translate(0, 0.009, 0);
    pushPart(parts, base, mainColor);

    // Warm yellow lantern glass core
    const glass = new THREE.CylinderGeometry(0.026, 0.026, 0.056, 6);
    glass.translate(0, 0.046, 0);
    pushPart(parts, glass, glowYellow);

    // Two dark vertical guard bars on left & right extending up into the bail arch
    for (const sx of [-1, 1]) {
      const bar = new THREE.BoxGeometry(0.005, 0.058, 0.005);
      bar.translate(sx * 0.029, 0.046, 0);
      pushPart(parts, bar, dark);

      const bailArm = new THREE.BoxGeometry(0.004, 0.028, 0.004);
      bailArm.translate(sx * 0.017, 0.112, 0);
      pushPart(parts, bailArm, dark);
    }

    // Domed brass hood + chimney cap
    const hood = new THREE.CylinderGeometry(0.018, 0.036, 0.022, 6);
    hood.translate(0, 0.085, 0);
    pushPart(parts, hood, mainColor);

    const chimney = new THREE.CylinderGeometry(0.012, 0.016, 0.014, 4);
    chimney.translate(0, 0.103, 0);
    pushPart(parts, chimney, dark);

    // Connected top bail handle bar
    const handleTop = new THREE.BoxGeometry(0.038, 0.005, 0.005);
    handleTop.translate(0, 0.126, 0);
    pushPart(parts, handleTop, dark);
  },

  // 14. Small traffic cone (cab yellow with cream band)
  cone(parts, mainColor) {
    const cream = '#f9f5ec';
    const dark = '#33312f';

    // Square base pad
    const base = new THREE.BoxGeometry(0.082, 0.012, 0.082);
    base.translate(0, 0.006, 0);
    pushPart(parts, base, dark);

    // Lower yellow cone section
    const lower = new THREE.CylinderGeometry(0.026, 0.034, 0.034, 8);
    lower.translate(0, 0.012 + 0.017, 0);
    pushPart(parts, lower, mainColor);

    // Crisp cream reflective band
    const band = new THREE.CylinderGeometry(0.019, 0.026, 0.026, 8);
    band.translate(0, 0.046 + 0.013, 0);
    pushPart(parts, band, cream);

    // Upper yellow cone tip
    const upper = new THREE.CylinderGeometry(0.009, 0.019, 0.038, 8);
    upper.translate(0, 0.072 + 0.019, 0);
    pushPart(parts, upper, mainColor);
  },
};

export function createAsset(opts = {}) {
  const kind = BUILDERS[opts.kind] ? opts.kind : params.kind.default;
  const mainColor = opts.color ?? KIND_DEFAULTS[kind];

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `curio-${kind}`;

  const parts = [];
  BUILDERS[kind](parts, mainColor);

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  // Guarantee exact minY === 0 and centered on X and Z
  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  merged.translate(-cx, -bb.min.y, -cz);

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = kind;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
