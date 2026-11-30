import { existsSync } from "node:fs";
import { frontierProvinces } from "@/lib/desk-chapter";
import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { BUILT_IN_FRONTIER, allProvinces } from "@/lib/world";
import { districtTheme } from "@/game/district-generate";
import { dealChapter } from "@/lib/chapters/deal";
import { dealInputsFor } from "@/lib/chapters/district";
import { ALMANAC } from "@/lib/chapters/almanac";
import { CURIO_KINDS, CURIO_OF, curioOf } from "@/lib/chapters/curios";
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { HOME, HOME_PIECES } from "@/game/home-layout";
import { CABINET_SHOWS, cabinetOf, framedChampionOf } from "@/rpg/compendium/cabinet";
import { cabinetHolds, framedCardOnSill, heldPieces, keepsakesOf } from "@/rpg/keepsakes";

// Milestone 7's keepsakes (docs/design/m7-compendium.md B19; the canvas, "Keepsakes from the compendium"): the cabinet
// of curiosities, one curio for each dealt province counted, and the newest champion's framed card on the sill.

const en = TRANSLATIONS.en;
const AT = Date.parse("2026-11-20T12:00:00Z");
const playing = () => accept(emptyState(), AT);

// In the desk's own order: the order the provinces arrive (frontierProvinces, the province calendar).
const frontierOrder = frontierProvinces().map((f) => f.id);
const frontier = allProvinces({ now: new Date("2026-11-15T12:00:00Z") })
  .filter((p) => p.kind === "frontier")
  .slice(0, BUILT_IN_FRONTIER)
  .sort((a, b) => frontierOrder.indexOf(a.id) - frontierOrder.indexOf(b.id));
const PACKS = [];
for (const province of frontier) {
  const inputs = dealInputsFor(province.id);
  PACKS.push(dealChapter({ province: province.id, theme: districtTheme(province), district: inputs.district, temperaments: inputs.temperaments, before: PACKS, built: ["deliveries"] }).pack);
}
const done = (state, id, day) => ({ ...state, quests: { ...state.quests, [id]: { s: 9, step: "", n: 0, at: day, done: day, cast: {}, c: {}, thanked: false, aside: false } } });

describe("the curios", () => {
  it("give every almanac keepsake, in every theme, a curio of a known kind (append only, by position)", () => {
    for (const [theme, almanac] of Object.entries(ALMANAC)) {
      expect(CURIO_OF[theme]?.length, theme).toBe(almanac.keepsakes.length);
      for (const kind of CURIO_OF[theme]) expect(CURIO_KINDS).toContain(kind);
    }
    expect(curioOf("nowhere", 0)).toBe("card");
  });
});

describe("the cabinet of curiosities", () => {
  it("holds nothing until a dealt province is counted, and nothing for someone not playing", () => {
    expect(cabinetOf(playing(), { packs: PACKS })).toEqual([]);
    expect(cabinetOf(done(emptyState(), `chapter-${PACKS[0].province}`, "2026-12-01"), { packs: PACKS })).toEqual([]);
    // Volume One's chapters give their own keepsakes, never a curio.
    expect(cabinetOf(done(playing(), "fondant", "2026-12-01"), { packs: PACKS })).toEqual([]);
  });

  it("holds one curio for each counted province, newest first, with its part number and its almanac's words", () => {
    let state = playing();
    state = done(state, `chapter-${PACKS[2].province}`, "2026-12-01");
    state = done(state, `chapter-${PACKS[0].province}`, "2026-12-09");
    const held = cabinetOf(state, { packs: PACKS });
    expect(held.map((c) => c.n)).toEqual([1, 3]);
    for (const item of held) {
      const pack = PACKS[item.n - 1];
      const keepsake = ALMANAC[pack.theme].keepsakes[pack.almanac[4]];
      expect(item).toEqual({ n: item.n, province: pack.province, key: keepsake.key, curio: curioOf(pack.theme, pack.almanac[4]) });
      expect(en[item.key]).toBeTruthy();
    }
  });

  it("is a garden piece, the Catalogue's keepsake, held from the first counted part", () => {
    const row = KEEPSAKE_ITEMS.find((item) => item.id === "keepsake-m7-curio-cabinet");
    expect(row).toMatchObject({ mark: null, parts: true, piece: "curiocabinet" });
    expect(HOME_PIECES.curiocabinet).toMatchObject({ tab: "garden", kind: "keepsake" });
    expect(en.homePiece_curiocabinet).toBeTruthy();
    expect(en.homePieceMid_curiocabinet).toBeTruthy();
    // The tray and a tour's card show its own picture.
    expect(existsSync(`public${HOME_PIECES.curiocabinet.thumb}`)).toBe(true);
    // With the live PACKS (none yet) nobody holds it.
    expect(keepsakesOf(playing()).map((k) => k.id)).not.toContain("keepsake-m7-curio-cabinet");
    expect(heldPieces(playing()).curiocabinet).toBeUndefined();
    expect(cabinetHolds(playing())).toEqual([]);
    expect(CABINET_SHOWS).toBe(12);
  });
});

describe("the framed card on the sill", () => {
  it("is the newest champion met, by the day their epilogue was done", () => {
    expect(framedChampionOf(playing())).toBeNull();
    let state = done(playing(), "champion-fondant-hills", "2026-12-01");
    expect(framedChampionOf(state)).toMatchObject({ province: "fondant-hills", card: 5 });
    state = done(state, "champion-pink-beak-atoll", "2026-12-05");
    expect(framedChampionOf(state).province).toBe("pink-beak-atoll");
    expect(framedChampionOf(done(emptyState(), "champion-fondant-hills", "2026-12-01"))).toBeNull();
  });

  it("is the Catalogue's keepsake, on the right-hand sill once an epilogue is done", () => {
    expect(KEEPSAKE_ITEMS.find((item) => item.id === "keepsake-m7-framed-card")).toMatchObject({ mark: null, epilogue: true, sillRight: true });
    // Both on the cottage's one front window, right of the door, the card left of the pencil (the owner, 2026-11-24:
    // the pencil's sill "left of the door" was bare wall).
    expect(HOME.sillRight.x).toBeGreaterThan(HOME.door.x);
    expect(HOME.sillRight.x).toBeLessThan(HOME.sill.x);
    expect(framedCardOnSill(playing())).toBeNull();
    const state = done(playing(), "champion-fondant-hills", "2026-12-01");
    expect(keepsakesOf(state).map((k) => k.id)).toContain("keepsake-m7-framed-card");
    expect(framedCardOnSill(state).province).toBe("fondant-hills");
  });
});

describe("the words", () => {
  it("are in English and pass the voice rules", () => {
    for (const key of ["homePiece_curiocabinet", "cabFrom", "cabIntro", "cabTag", "cabFoot"]) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key].replace(/\{n\}/g, "12")), key).toEqual([]);
    }
  });
});

// The owner's own models (public/models/, B19): served from this site under "own-" ids, dressed in the garden.
describe("the owner's models", () => {
  it("load from this site, and only for a plain own- id", async () => {
    const { ownModelUrl, ASSET_ID } = await import("@/game/polyfork");
    expect(ownModelUrl("own-curio-cabinet")).toMatch(/\/models\/curio-cabinet\.mjs$/);
    for (const bad of ["own-", "own-../x", "palm-tree-5d9b7a", "own-A", "own-x.mjs", null]) expect(ownModelUrl(bad), String(bad)).toBeNull();
    expect(ASSET_ID.test("own-framed-card")).toBe(true);
  });

  it("are on the site for every own- id the cottage asks for, and import only three", async () => {
    const { existsSync, readFileSync } = await import("node:fs");
    const ids = [HOME.framedCard.asset, HOME_PIECES.curiocabinet.asset, ...HOME_PIECES.curiocabinet.needs];
    expect(ids).toEqual(["own-framed-card", "own-curio-cabinet", "own-curios"]);
    for (const id of ids) {
      const file = `public/models/${id.slice(4)}.mjs`;
      expect(existsSync(file), file).toBe(true);
      const source = readFileSync(file, "utf8");
      const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
      expect(imports.every((spec) => spec === "three" || spec.startsWith("three/addons/")), file).toBe(true);
      expect(source, file).not.toMatch(/polyfork\.dev|fetch\(|import\(/);
      expect(source, file).toMatch(/export default createAsset/);
    }
    // Every curio kind the cabinet deals is one the kit makes.
    const kit = readFileSync("public/models/curios.mjs", "utf8");
    const builders = kit.slice(kit.indexOf("const BUILDERS = {"));
    for (const kind of CURIO_KINDS) expect(builders, kind).toMatch(new RegExp(`^\\s+${kind}\\(parts`, "m"));
  });

  it("are dressed with the player's words: the tags, the plate and the champion's card", async () => {
    const { cabinetLook, framedCardLook } = await import("@/rpg/ui/Keepsakes");
    expect(cabinetLook(playing(), "en")).toEqual({ curios: [], plate: en.homePiece_curiocabinet });
    expect(framedCardLook(playing(), "en")).toBeNull();
    const card = framedCardLook(done(playing(), "champion-fondant-hills", "2026-12-01"), "en");
    expect(card.official).toBe(en.chdCardOfficial);
    expect(card.title.length).toBeGreaterThan(0);
    expect(card.rows).toEqual([
      [en.chdCardPar, "5"],
      [en.chdCardStrokes, "5"],
    ]);
    expect(card.signed).not.toMatch(/[{}]/);
  });
});

// The dressings on a stand-in model with the named slots and faces (a three.js just big enough for them).
describe("the dressings", () => {
  const disposed = [];
  class Node {
    constructor(name = "") {
      this.name = name;
      this.children = [];
      this.userData = {};
      this.position = { set() {}, y: 0 };
      this.rotation = { y: 0, x: 0, z: 0 };
    }
    add(child) {
      this.children.push(child);
    }
    traverse(fn) {
      fn(this);
      for (const child of this.children) child.traverse(fn);
    }
    getObjectByName(name) {
      let found = null;
      this.traverse((node) => {
        if (!found && node.name === name) found = node;
      });
      return found;
    }
  }
  class Mesh extends Node {
    constructor(geometry, material) {
      super();
      this.isMesh = true;
      this.material = material;
    }
  }
  class Material {
    constructor(opts) {
      Object.assign(this, opts);
    }
    dispose() {
      disposed.push(this);
    }
  }
  class CanvasTexture {
    constructor(image) {
      this.image = image;
    }
    dispose() {
      disposed.push(this);
    }
  }
  const THREE = { Mesh, MeshStandardMaterial: Material, CanvasTexture, SphereGeometry: class {}, BoxGeometry: class {}, SRGBColorSpace: "srgb" };
  const shared = new Material({ shared: true });
  const cabinet = () => {
    const root = new Node("curio-cabinet");
    root.add(new Mesh(null, shared));
    for (let i = 0; i < 12; i += 1) {
      root.add(new Node(`slot-${i}`));
      const tag = new Mesh(null, shared);
      tag.name = `tag-face-${i}`;
      root.add(tag);
    }
    const plate = new Mesh(null, shared);
    plate.name = "plate-face";
    root.add(plate);
    return root;
  };
  const ctx = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 10 }) : key === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  const withDocument = async (fn) => {
    const before = globalThis.document;
    globalThis.document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
    try {
      return await fn();
    } finally {
      if (before === undefined) delete globalThis.document;
      else globalThis.document = before;
    }
  };

  it("puts a curio from the kit in each slot, tags it and names the plate; plain ones without the kit", async () => {
    const { dressKeepsake } = await import("@/game/keepsake-dress");
    await withDocument(() => {
      const made = [];
      const kit = { default: ({ kind }) => (made.push(kind), new Mesh(null, new Material({ kind }))) };
      const model = cabinet();
      dressKeepsake(THREE, model, "curiocabinet", { curios: [{ kind: "glove", tag: "No. 2" }, { kind: "jar", tag: "No. 1" }], kits: { "own-curios": kit }, plate: "The cabinet" });
      expect(made).toEqual(["glove", "jar"]);
      expect(model.getObjectByName("slot-0").children).toHaveLength(1);
      expect(model.getObjectByName("slot-2").children).toHaveLength(0);
      expect(model.getObjectByName("tag-face-0").material).not.toBe(shared);
      expect(model.getObjectByName("tag-face-2").material).toBe(shared);
      expect(model.getObjectByName("plate-face").material.map).toBeInstanceOf(CanvasTexture);
      const plain = cabinet();
      dressKeepsake(THREE, plain, "curiocabinet", { curios: ["stone"], kits: {} });
      expect(plain.getObjectByName("slot-0").children[0].isMesh).toBe(true);
    });
  });

  it("draws the champion's card on the frame, and lets go of what it painted but never the model's own material", async () => {
    const { dressKeepsake, releaseKeepsake } = await import("@/game/keepsake-dress");
    await withDocument(() => {
      const frame = new Node("framed-card");
      const face = new Mesh(null, shared);
      face.name = "card-face";
      frame.add(face);
      dressKeepsake(THREE, frame, "framedcard", { card: { official: "OFFICIAL CARD", title: "A very long championship name indeed, longer than three lines can hold", rows: [["PAR", "5"]], signed: "R. Auditor, 1983" } });
      const painted = face.material;
      expect(painted).not.toBe(shared);
      disposed.length = 0;
      releaseKeepsake(frame);
      expect(disposed).toContain(painted);
      expect(disposed).toContain(painted.map);
      expect(disposed).not.toContain(shared);
      const bare = new Node("framed-card");
      const bareFace = new Mesh(null, shared);
      bareFace.name = "card-face";
      bare.add(bareFace);
      dressKeepsake(THREE, bare, "framedcard", {});
      expect(bareFace.material).toBe(shared);
    });
  });
});

// Every hand-made model the code asks for is on the site (AGENTS.md: the owner's hand-made models).
describe("the hand-made models folder", () => {
  it("has a module for every own- id in the code, and a README line for every module", async () => {
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const ids = new Set();
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(js|jsx)$/.test(name)) for (const m of readFileSync(path, "utf8").matchAll(/["'`]own-([a-z0-9][a-z0-9-]*)["'`]/g)) ids.add(m[1]);
      }
    };
    walk("src");
    const files = readdirSync("public/models").filter((f) => f.endsWith(".mjs"));
    for (const id of ids) expect(files, id).toContain(`${id}.mjs`);
    const readme = readFileSync("public/models/README.md", "utf8");
    for (const file of files) expect(readme, file).toContain(`\`${file}\``);
  });
});
