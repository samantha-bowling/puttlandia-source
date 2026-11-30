import { describe, expect, it, vi } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { openKinds } from "@/rpg/companions/care";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10, the catalogue: The koi, who lives in the pond. Each kind on its Polyfork model, in the pool and on the desk's list,
// open at its tier's unlock and not before, and every word of it in the voice.

const KINDS = [
  ["koi", "koi-base"],
];

describe("The koi, who lives in the pond", () => {
  it.each(KINDS)("%s is a eccentric kind on its own model, on the desk's list", (id, asset) => {
    const kind = kindOf(id);
    expect(kind).toMatchObject({ tier: "eccentric", asset });
    expect(COMPANION_KINDS.find((k) => k.id === id)).toMatchObject({ tier: "eccentric", asset });
    expect(kind.coats.length).toBeGreaterThanOrEqual(5);
    expect(kind.size).toBeGreaterThan(0.3);
    expect(kind.size).toBeLessThanOrEqual(1);
  });

  it("opens at its tier's unlock and not before", () => {
    const ids = KINDS.map(([id]) => id);
    expect(openKinds({ grade: 5 }, "eccentric").map((k) => k.id)).toEqual(expect.arrayContaining(ids));
    expect(openKinds({ grade: 4 }, "eccentric").map((k) => k.id).filter((id) => ids.includes(id))).toEqual([]);
  });

  it.each(KINDS)("%s speaks in the voice, with every word it needs", (id) => {
    const en = TRANSLATIONS.en;
    const kind = kindOf(id);
    const keys = [
      `compKind_${id}`,
      ...kind.coats.map((c) => c.word),
      ...kind.lines,
      ...Object.values(kind.voice),
      ...(kind.steward ? [kind.steward] : []),
      `compGreet_${id}`,
      ...["feed", "brush", "play"].flatMap((act) => [`compLoved_${id}_${act}`, `compPolite_${id}_${act}`]),
      ...Object.values(kind.care).flatMap((list) => list.flatMap((c) => [c.label, c.thing])),
    ];
    for (const key of keys) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    }
  });
});

describe("the koi's pond", () => {
  it("lives in the pond: it swims at home, and is offered on the lawn in a fair's bag", async () => {
    const { companionSpec, offerSpecs } = await import("@/rpg/ui/Companion");
    expect(kindOf("koi")).toMatchObject({ home: "pond", tier: "eccentric", asset: "koi-base" });
    expect(companionSpec({ id: "c00000001", kind: "koi", coat: "kohaku" })).toMatchObject({ swim: true, asset: "koi-base" });
    const [offered] = offerSpecs([{ kind: "koi", coat: "kohaku" }]);
    expect(offered).toMatchObject({ swim: false, bag: true });
    expect(companionSpec({ id: "c00000002", kind: "goat", coat: "cream" }).swim).toBeUndefined();
  });

  it("keeps to the water wherever it is sent, and laps inside the stones", async () => {
    // The hearts draw on a canvas; here, one that draws nothing.
    const ctx = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    vi.doMock("@/game/polyfork", () => ({ loadAssetModule: () => new Promise(() => {}), spawnAsset: () => null }));
    // The game's own three.js, as the browser loads it (public/vendor; src/game/cdn.js).
    const { THREE_VERSION } = await import("@/game/cdn");
    const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);
    const { createCompanions } = await import("@/game/home-companions");
    const kit = {
      standard: (color) => new THREE.MeshStandardMaterial({ color }),
      mesh: (geometry, material) => new THREE.Mesh(geometry, material),
      disposeTree: () => {},
    };
    const pond = { x: 2, z: -1, rx: 1.6, rz: 1.1 };
    const free = (p) => ({ x: p.x, z: p.z });
    const garden = createCompanions({ THREE, scene: new THREE.Scene(), kit, reducedMotion: true, isDisposed: () => false, place: free, route: (a, b) => [b], pond, gate: { x: -4, z: 4 }, bounds: { x: 6, z: 6 } });
    garden.set([{ id: "c00000001", asset: "koi-base", size: 0.5, params: {}, swim: true }, { id: "c00000002", asset: "goat-base", size: 0.85, params: {}, x: -3, z: 2 }]);
    const inside = (p) => ((p.x - pond.x) / pond.rx) ** 2 + ((p.z - pond.z) / pond.rz) ** 2 <= 0.79 ** 2 + 1e-6;
    expect(garden.swims("c00000001")).toBe(true);
    expect(garden.swims("c00000002")).toBe(false);
    expect(inside(garden.where("c00000001"))).toBe(true);
    // Called to be cared for by someone far up the lawn: it comes to the near edge, and never leaves the water.
    garden.comeFor("c00000001", { x: -3, z: 3 });
    for (let i = 0; i < 400; i++) garden.update(1 / 30, { citizen: { x: -3, z: 3 } });
    const at = garden.where("c00000001");
    expect(inside(at)).toBe(true);
    expect(Math.hypot(at.x - -3, at.z - 3)).toBeLessThan(Math.hypot(pond.x - -3, pond.z - 3));
    // Loved: a lap of the pond, inside the stones.
    garden.react("c00000001", "loved");
    for (let i = 0; i < 600; i++) {
      garden.update(1 / 30, { citizen: { x: -3, z: 3 } });
      expect(inside(garden.where("c00000001"))).toBe(true);
    }
    vi.doUnmock("@/game/polyfork");
    vi.unstubAllGlobals();
  });
});
