// Milestone 5's keepsakes in the garden (docs/design/m5-pastimes.md 5.11; the canvas, Keep boards): each stands on a
// Polyfork model, dressed with what makes it this keepsake. A dresser runs on the model as spawned (before it is fitted
// to the garden), measuring the named part it dresses, so it holds at any size. Browser only (canvas textures).
//   hammerpic     the art easel holding a framed painting of a hammer, signed
//   recipe        the cake stand with a sponge under its cloche, the recipe card propped against the foot
//   rosetteboard  the notice board with the month's best rosettes pinned along it (`rosettes`: their colours)
// And milestone 7's (docs/design/m7-compendium.md B19), on the owner's own models (public/models/):
//   curiocabinet  the cabinet of curiosities: a curio from the kit at each `slot-N`, its part number on `tag-face-N`,
//                 the cabinet's name on the brass `plate-face` (`curios`: [{ kind, tag }], newest first; `plate`)
//   framedcard    the newest champion's card, drawn on the frame's `card-face` (`card`: { official, title, rows, signed })
// And Volume Two's (docs/design/m8-volume-two.md 6.2):
//   photo1990     the ruling's photograph in the framed card: the finish of 1990, two rubber ducks bill to bill and a
//                 mallard a clear length ahead, signed in pink, on its `card-face`
//   casefile      the case file's `front-face`: SUSPENDED in grey, and RACE RESUMED over it once the finale is done
//                 (`resumed`; `caseWords`: { suspended, resumed }, the strings' words)

import { PLACE_COLOURS, ROSETTE_ASSET, ROSETTE_MIDDLE, rosetteLook } from "@/lib/rosette";

function canvasTexture(THREE, draw, w, h) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The painting: a hammer, in oils, on a pale sky, signed and dated.
function drawPainting(g, w, h) {
  g.fillStyle = "#F1EDE4";
  g.fillRect(0, 0, w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#BFD9EE");
  sky.addColorStop(1, "#E9D9B8");
  g.fillStyle = sky;
  g.fillRect(24, 24, w - 48, h - 48);
  g.save();
  g.translate(w / 2, h / 2 + 10);
  g.rotate(-0.5);
  g.lineWidth = 8;
  g.strokeStyle = "#3B2410";
  g.fillStyle = "#9A6438";
  g.beginPath();
  g.roundRect(-20, -40, 40, 230, 14);
  g.fill();
  g.stroke();
  g.fillStyle = "#8C939A";
  g.beginPath();
  g.roundRect(-95, -95, 190, 64, 12);
  g.fill();
  g.stroke();
  g.fillStyle = "#B8BEC4";
  g.fillRect(-85, -88, 120, 14);
  g.restore();
  g.fillStyle = "#3B2410";
  g.font = "italic 34px Georgia, serif";
  g.fillText("Hammer, 2026", w - 230, h - 50);
}

// The recipe card: the Clubhouse sponge, in the Proprietor's hand.
function drawCard(g, w, h) {
  g.fillStyle = "#FFFDF6";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#CC2A5C";
  g.fillRect(0, 0, w, 18);
  g.fillStyle = "#1F1B4D";
  g.font = "bold 46px Georgia, serif";
  g.fillText("Clubhouse Sponge", 30, 90);
  g.font = "italic 26px Georgia, serif";
  g.fillStyle = "#5A5680";
  g.fillText("(a copy. guard it with your life)", 30, 130);
  g.strokeStyle = "#CFE0F5";
  g.lineWidth = 3;
  for (let y = 175; y < h - 20; y += 44) {
    g.beginPath();
    g.moveTo(24, y);
    g.lineTo(w - 24, y);
    g.stroke();
  }
  g.fillStyle = "#2A3F8F";
  g.font = "bold 32px 'Comic Sans MS', cursive";
  ["4 eggs, 1 sponge", "a pinch of yes", "a second sponge (!!)", "bake until proud"].forEach((line, i) => g.fillText(line, 34, 166 + i * 44));
}

function partBox(THREE, root, name) {
  root.updateMatrixWorld(true);
  let found = null;
  root.traverse((node) => {
    if (!found && node.name === name) found = node;
  });
  return new THREE.Box3().setFromObject(found || root);
}

// A pleated rosette with forked tails, about 0.2 across and 0.36 tall at scale 1, facing +z: the car show's rosette
// everywhere it is seen (the board in the garden; the screens' pictures are renders of this, public/rosettes). `best`
// is Best in Show's, three tiers: pink pleats round gold round the white middle, pink and gold tails. `label` (a
// texture) is printed on the white middle, for the pictures.
export const ROSETTE_COLOURS = PLACE_COLOURS;
export function rosetteMesh(THREE, fill, { best = false, label = null } = {}) {
  const g = new THREE.Group();
  const satin = (colour) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45 });
  const pleats = (r, depth, colour, z) => {
    const points = [];
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2;
      const at = i % 2 ? r * 0.9 : r;
      points.push(new THREE.Vector2(Math.cos(a) * at, Math.sin(a) * at));
    }
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth, bevelEnabled: false }), satin(colour));
    mesh.position.z = z;
    return mesh;
  };
  g.add(pleats(best ? 0.112 : 0.1, 0.012, fill, 0));
  if (best) {
    const ink = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.006, 8, 32), satin("#1F1B4D"));
    ink.position.z = 0.013;
    g.add(ink, pleats(0.08, 0.008, "#F2D785", 0.012));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 8, 32), satin("#1F1B4D"));
  ring.position.z = best ? 0.022 : 0.014;
  const middle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 28), label ? [satin("#FFFFFF"), new THREE.MeshStandardMaterial({ map: label, roughness: 0.6 }), satin("#FFFFFF")] : satin("#FFFFFF"));
  middle.rotation.x = Math.PI / 2;
  middle.position.z = best ? 0.024 : 0.016;
  const tails = best ? [fill, "#F2D785"] : [fill, fill];
  [-1, 1].forEach((side, i) => {
    const tail = new THREE.Shape([new THREE.Vector2(-0.03, 0), new THREE.Vector2(0.03, 0), new THREE.Vector2(0.035, -0.22), new THREE.Vector2(0, -0.18), new THREE.Vector2(-0.035, -0.22)]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(tail, { depth: 0.006, bevelEnabled: false }), satin(tails[i]));
    mesh.position.set(side * 0.035, -0.04, -0.006);
    mesh.rotation.z = side * 0.18;
    g.add(mesh);
  });
  g.add(ring, middle);
  return g;
}

// The owner's rosette for a place, its disc's middle at the origin (as rosetteMesh's), or rosetteMesh when the kit has
// not come.
function prizeRosette(THREE, kit, place) {
  const create = kit && (kit.default || kit.createAsset);
  if (typeof create === "function") {
    try {
      const made = create(rosetteLook(place));
      if (made) {
        const g = new THREE.Group();
        made.position.y = -ROSETTE_MIDDLE;
        g.add(made);
        return g;
      }
    } catch (err) {
      console.warn(`[puttlandia] The rosette could not be made for "${place}", using a plain one.`, err);
    }
  }
  return rosetteMesh(THREE, PLACE_COLOURS[place] || PLACE_COLOURS.commended, { best: place === "best" });
}

// A curio's colour when the kit cannot come (the kit's own defaults), and a plain shape for it.
const CURIO_COLOURS = Object.freeze({ glove: "#b63735", shell: "#f9f5ec", stone: "#8a7d6e", acorn: "#7c6a4e", jar: "#b8d8e6", card: "#f9f5ec", packet: "#e8a825", token: "#2a3f8f", ribbon: "#b63735", stick: "#7c6a4e", spoon: "#e8e4de", spool: "#b63735", lantern: "#e1af0f", cone: "#e8a825" });
const ROUND_CURIOS = new Set(["stone", "acorn", "token", "shell"]);
function plainCurio(THREE, kind) {
  const material = new THREE.MeshStandardMaterial({ color: CURIO_COLOURS[kind] || "#f9f5ec", roughness: 0.85, flatShading: true });
  const round = ROUND_CURIOS.has(kind);
  const geometry = round ? new THREE.SphereGeometry(0.04, 8, 6) : new THREE.BoxGeometry(0.07, 0.1, 0.05);
  const curio = new THREE.Mesh(geometry, material);
  curio.position.y = round ? 0.04 : 0.05;
  curio.castShadow = true;
  return curio;
}
// One curio from the kit (public/models/curios.mjs), or a plain one.
function curioMesh(THREE, kit, kind) {
  const create = kit && (kit.default || kit.createAsset);
  if (typeof create === "function") {
    try {
      const made = create({ kind });
      if (made) return made;
    } catch (err) {
      console.warn(`[puttlandia] The curio kit could not make "${kind}", using a plain one.`, err);
    }
  }
  return plainCurio(THREE, kind);
}
// Paint a named face of the model with a texture of its own (the face's own material is the model's shared one).
function paintFace(THREE, face, texture) {
  if (!face?.isMesh || !texture) return;
  face.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 });
  face.userData.keepsakeOwned = true;
}
// Fit a line of text to a width, from a starting size down.
function fitFont(g, text, max, size, family, weight = "") {
  let px = size;
  do {
    g.font = `${weight} ${px}px ${family}`.trim();
    if (g.measureText(text).width <= max) break;
    px -= 2;
  } while (px > 10);
  return px;
}
const HAND = "Caveat, 'Segoe Print', 'Bradley Hand', cursive";
// A texture in the hand: the page's Caveat may still be on its way when the model arrives, so it is drawn again, in
// its letters, once it is here (as the town's arch board is, src/game/town/models.js).
function handTexture(THREE, draw, w, h) {
  const texture = canvasTexture(THREE, draw, w, h);
  if (texture && typeof document !== "undefined" && document.fonts?.load) {
    document.fonts.load("bold 60px Caveat").then(
      () => {
        const canvas = texture.image;
        draw(canvas.getContext("2d"), canvas.width, canvas.height);
        texture.needsUpdate = true;
      },
      () => {},
    );
  }
  return texture;
}
// A cabinet tag: "No. 5" in ink on cream card.
function drawTag(text) {
  return (g, w, h) => {
    g.fillStyle = "#F9F5EC";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#C9B98F";
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = "#1F1B4D";
    fitFont(g, text, w - 24, 60, HAND, "bold");
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 2);
  };
}
// The brass plate: the cabinet's name, engraved.
function drawPlate(text) {
  return (g, w, h) => {
    const brass = g.createLinearGradient(0, 0, 0, h);
    brass.addColorStop(0, "#E9C766");
    brass.addColorStop(0.55, "#C9A24A");
    brass.addColorStop(1, "#9C7A2E");
    g.fillStyle = brass;
    g.fillRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitFont(g, text, w - 40, 54, "Georgia, serif", "italic bold");
    g.fillStyle = "rgba(255,241,184,0.6)";
    g.fillText(text, w / 2, h / 2 + 2);
    g.fillStyle = "#4A3412";
    g.fillText(text, w / 2, h / 2);
  };
}
// The champion's card, as on the honours board: the official line, the championship, par and strokes, signed at the foot.
function drawChampionCard({ official = "", title = "", rows = [], signed = "" }) {
  return (g, w, h) => {
    const left = 28;
    const wide = w - left * 2;
    g.fillStyle = "#FFFBEA";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1F1B4D";
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    fitFont(g, official, wide, 28, "'Courier New', monospace", "bold");
    g.fillText(official, left, 62);
    // The championship's name, over up to three lines.
    const words = String(title).split(/\s+/).filter(Boolean);
    const lines = [];
    g.font = "italic bold 48px Georgia, serif";
    for (const word of words) {
      const last = lines[lines.length - 1];
      if (last && g.measureText(`${last} ${word}`).width <= wide) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    // Three lines are set smaller, so the scores and the signature still fit below.
    const shown = lines.slice(0, 3);
    if (lines.length > 3) shown[2] = `${shown[2]}\u2026`;
    const size = shown.length > 2 ? 38 : 48;
    const lead = shown.length > 2 ? 42 : 52;
    shown.forEach((line, i) => {
      fitFont(g, line, wide, size, "Georgia, serif", "italic bold");
      g.fillText(line, left, 128 + i * lead);
    });
    let y = 128 + (shown.length - 1) * lead + 66;
    for (const [label, value] of rows.slice(0, 2)) {
      g.font = "bold 28px 'Courier New', monospace";
      g.fillStyle = "#1F1B4D";
      g.textAlign = "left";
      g.fillText(String(label), left, y);
      g.font = `bold 60px ${HAND}`;
      g.fillStyle = "#2B3A8C";
      g.textAlign = "right";
      g.fillText(String(value), w - left, y + 6);
      g.fillStyle = "#C9B98F";
      g.fillRect(left, y + 18, wide, 3);
      y += 70;
    }
    g.textAlign = "left";
    g.fillStyle = "#2B3A8C";
    fitFont(g, signed, wide, 58, HAND, "bold");
    g.fillText(signed, left, Math.min(h - 36, Math.max(y + 40, h - 60)));
  };
}

// The ruling's photograph (Volume Two): an old colour print of the finish, faded towards sepia, signed in pink.
function drawPhoto1990(g, w, h) {
  g.fillStyle = "#D9CDB3";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#A9B48A";
  g.fillRect(0, 0, w, h * 0.32);
  g.strokeStyle = "#6E7A4E";
  g.lineWidth = w * 0.012;
  for (const x of [0.07, 0.11, 0.15, 0.75, 0.8, 0.86, 0.91]) {
    g.beginPath();
    g.moveTo(w * x, h * 0.32);
    g.quadraticCurveTo(w * (x + 0.01), h * 0.2, w * (x - 0.005), h * 0.11);
    g.stroke();
  }
  const water = g.createLinearGradient(0, h * 0.3, 0, h);
  water.addColorStop(0, "#B9C9C0");
  water.addColorStop(1, "#8FA7A0");
  g.fillStyle = water;
  g.fillRect(0, h * 0.3, w, h * 0.7);
  // The finish post, and its line across the water.
  g.fillStyle = "#5A4632";
  g.fillRect(w * 0.66, h * 0.2, w * 0.02, h * 0.6);
  // The mallard, ahead.
  const duck = (x, y, k, body, head, bill) => {
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(x, y, w * 0.1 * k, h * 0.055 * k, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = head;
    g.beginPath();
    g.arc(x + w * 0.08 * k, y - h * 0.06 * k, w * 0.038 * k, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = bill;
    g.beginPath();
    g.moveTo(x + w * 0.11 * k, y - h * 0.065 * k);
    g.lineTo(x + w * 0.16 * k, y - h * 0.055 * k);
    g.lineTo(x + w * 0.11 * k, y - h * 0.045 * k);
    g.closePath();
    g.fill();
  };
  duck(w * 0.76, h * 0.6, 1.1, "#7A5B3E", "#6B4E35", "#C99A3A");
  duck(w * 0.38, h * 0.62, 0.8, "#E8C45A", "#E8C45A", "#D9803A");
  duck(w * 0.4, h * 0.76, 0.8, "#E8C45A", "#E8C45A", "#D9803A");
  g.fillStyle = "rgba(201,166,107,0.16)";
  g.fillRect(0, 0, w, h);
  // Signed on behalf of the flamingos, in pink.
  g.strokeStyle = "#e98aa6";
  g.lineWidth = w * 0.012;
  g.beginPath();
  g.moveTo(w * 0.08, h * 0.92);
  g.bezierCurveTo(w * 0.18, h * 0.84, w * 0.24, h * 0.98, w * 0.34, h * 0.88);
  g.stroke();
}
// The case file's front: its stamps, the grey one it came with and, once the race is resumed, the pink one over it.
function drawCaseFront(resumed, words = {}) {
  return (g, w, h) => {
    g.fillStyle = "#F9F5EC";
    g.fillRect(0, 0, w, h);
    const stamp = (text, colour, turn, y, alpha) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(w / 2, y);
      g.rotate(turn);
      g.strokeStyle = colour;
      g.fillStyle = colour;
      g.lineWidth = 6;
      fitFont(g, text, w * 0.8, 54, "'Courier New', monospace", "bold");
      const tw = g.measureText(text).width;
      g.strokeRect(-tw / 2 - 12, -34, tw + 24, 62);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 0, 0);
      g.restore();
    };
    stamp(String(words.suspended || "Suspended").toUpperCase(), "#8A8A8A", -0.08, h * 0.42, resumed ? 0.55 : 0.85);
    if (resumed) stamp(String(words.resumed || "Race Resumed").toUpperCase(), "#e98aa6", 0.06, h * 0.6, 0.95);
  };
}

// The photograph as a texture of its own, for the framed card's understudy while the model comes (null without a page).
export const photoTexture = (THREE) => canvasTexture(THREE, drawPhoto1990, 400, 520);

const DRESSERS = {
  hammerpic(THREE, model) {
    const b = partBox(THREE, model, "board");
    const size = b.getSize(new THREE.Vector3());
    const mid = b.getCenter(new THREE.Vector3());
    const frame = new THREE.Mesh(new THREE.BoxGeometry(size.x + 0.05, size.y + 0.05, 0.03), new THREE.MeshStandardMaterial({ color: "#C99A3A", metalness: 0.4, roughness: 0.35 }));
    frame.position.set(mid.x, mid.y, b.max.z + 0.016);
    model.add(frame);
    const map = canvasTexture(THREE, drawPainting, 512, 512);
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 0.96, size.y * 0.96), new THREE.MeshStandardMaterial(map ? { map, roughness: 0.9 } : { color: "#E9D9B8" }));
    picture.position.set(mid.x, mid.y, b.max.z + 0.033);
    model.add(picture);
  },
  recipe(THREE, model) {
    const b = new THREE.Box3().setFromObject(model);
    const size = b.getSize(new THREE.Vector3());
    const top = b.min.y + size.y * 0.36;
    const r = size.x * 0.27;
    let y = top;
    for (const [h, colour] of [
      [0.09, "#E3A857"],
      [0.03, "#CC2A5C"],
      [0.09, "#E3A857"],
      [0.022, "#FFF8E7"],
    ]) {
      const layer = new THREE.Mesh(new THREE.CylinderGeometry(r, r, size.y * h, 28), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8 }));
      layer.position.y = y + (size.y * h) / 2;
      y += size.y * h;
      model.add(layer);
    }
    const map = canvasTexture(THREE, drawCard, 512, 360);
    const w = size.x * 0.62;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.7), new THREE.MeshStandardMaterial(map ? { map, side: THREE.DoubleSide, roughness: 0.95 } : { color: "#FFFDF6", side: THREE.DoubleSide }));
    card.position.set(size.x * 0.36, b.min.y + w * 0.32, b.max.z * 0.9);
    card.rotation.set(-0.3, -0.35, 0.03);
    model.add(card);
  },
  rosetteboard(THREE, model, { rosettes = [], kits = {} } = {}) {
    const b = partBox(THREE, model, "board");
    const size = b.getSize(new THREE.Vector3());
    const mid = b.getCenter(new THREE.Vector3());
    const k = Math.min((size.y * 0.4) / 0.34, (size.x * 0.24) / 0.2);
    rosettes.slice(0, 6).forEach((place, i) => {
      const r = prizeRosette(THREE, kits[ROSETTE_ASSET], place);
      r.scale.setScalar(k);
      r.position.set(mid.x - size.x * 0.3 + (i % 3) * size.x * 0.3, mid.y + size.y * 0.2 - Math.floor(i / 3) * size.y * 0.46, b.max.z + 0.01);
      r.rotation.z = [0.08, -0.06, 0.1, -0.08, 0.05, -0.1][i];
      model.add(r);
    });
  },
  curiocabinet(THREE, model, { curios = [], kits = {}, plate = "" } = {}) {
    const kit = kits["own-curios"];
    curios.slice(0, 12).forEach((held, i) => {
      const kind = typeof held === "string" ? held : held?.kind;
      const slot = model.getObjectByName(`slot-${i}`);
      if (!slot || !kind) return;
      const curio = curioMesh(THREE, kit, kind);
      curio.rotation.y = [0.3, -0.25, 0.15, -0.35, 0.2, -0.1][i % 6];
      slot.add(curio);
      if (held?.tag) paintFace(THREE, model.getObjectByName(`tag-face-${i}`), handTexture(THREE, drawTag(held.tag), 256, 128));
    });
    if (plate) paintFace(THREE, model.getObjectByName("plate-face"), canvasTexture(THREE, drawPlate(plate), 640, 120));
  },
  framedcard(THREE, model, { card = null } = {}) {
    if (!card) return;
    paintFace(THREE, model.getObjectByName("card-face"), handTexture(THREE, drawChampionCard(card), 400, 520));
  },
  photo1990(THREE, model) {
    paintFace(THREE, model.getObjectByName("card-face"), canvasTexture(THREE, drawPhoto1990, 400, 520));
  },
  casefile(THREE, model, { resumed = false, caseWords = {} } = {}) {
    paintFace(THREE, model.getObjectByName("front-face"), canvasTexture(THREE, drawCaseFront(resumed, caseWords), 512, 256));
  },
};

// Every material a dresser made is the keepsake's own (not the kit's shared ones): marked, so it can be let go with it.
function own(root, from) {
  root.traverse((node) => {
    if (node.isMesh && !from.has(node)) node.userData.keepsakeOwned = true;
  });
}
// Let go of the dressing's own materials and textures (the caller disposes the geometry with the tree).
export function releaseKeepsake(root) {
  root?.traverse?.((node) => {
    if (!node.userData?.keepsakeOwned) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      material?.map?.dispose?.();
      material?.dispose?.();
    }
  });
}

// Dress a spawned model as its keepsake (`dress`: a DRESSERS key); a failure leaves the model as it is.
export function dressKeepsake(THREE, model, dress, options = {}) {
  const dresser = DRESSERS[dress];
  if (!dresser || !model) return model;
  const before = new Set();
  model.traverse((node) => before.add(node));
  try {
    dresser(THREE, model, options);
    own(model, before);
  } catch (err) {
    console.warn(`[puttlandia] Could not dress the keepsake "${dress}".`, err);
  }
  return model;
}
