// Decals and trims, the car's Finish past paint (docs/design/m5-pastimes.md 7.10; owner, 2026-11-14): the vetted designs,
// when they go on sale and at what price, the monthly deal and the desk's checks, the save, and the drawing on a car.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { FIXED } from "@/economy/collections";
import { FINISH_OPENS, finishIsOpen } from "@/economy/config";
import { onSale, priceFor } from "@/economy/counter";
import { dealCollection, recipeFor } from "@/economy/dealer";
import { FINISH_PAIR_CONTRAST, finishKey, finishPairs } from "@/economy/dealer";
import { DESK_THEMES, entryProblems, reservedFor, shopOutboxLines } from "@/economy/desk-shop";
import { FINISH_DESIGNS, MASCOTS, MOTIFS, TRIM_PARTS, designById, finishLook } from "@/economy/finish";
import { THEME_WORDS } from "@/economy/words";
import { stockOn } from "@/economy/shop";
import { THREE_MODULE_URL } from "@/game/cdn";
import { dressCar, undressCar } from "@/game/car-finish";
import { decalById, trimById } from "@/lib/cosmetics";
import { contrastOf, hasDecalArt, hasMotifArt, outlineFor } from "@/lib/decal-art";
import { CARS, FINISH_BAND, finishedCar, garagePartsOpen, paintedCar } from "@/lib/garage";
import { emptySave, playerView, withEquip } from "@/lib/save";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

describe("the vetted designs", () => {
  it("are append-only: every id the first list had is still there, in order", () => {
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/finish-designs.json", import.meta.url), "utf8"));
    expect(FINISH_DESIGNS.slice(0, fixture.length).map((d) => d.id)).toEqual(fixture);
  });

  it("each has a unique id and name, a colour, and something to draw", () => {
    expect(new Set(FINISH_DESIGNS.map((d) => d.id)).size).toBe(FINISH_DESIGNS.length);
    expect(new Set(FINISH_DESIGNS.map((d) => d.name)).size).toBe(FINISH_DESIGNS.length);
    for (const d of FINISH_DESIGNS) {
      expect(d.color).toMatch(/^#[0-9A-F]{6}$/);
      if (d.kind === "decal") {
        expect(hasDecalArt(d.id), d.id).toBe(true);
        expect(["flank", "sill", "bonnet"]).toContain(d.anchor);
        for (const key of ["u", "w", "aspect"]) expect(d[key]).toBeGreaterThan(0);
      } else {
        expect(d.kind).toBe("trim");
        expect(finishLook({ kind: "trim", design: d.id })?.part, d.id).toBeTruthy();
      }
    }
  });

  it("each car has its measured band, low below high", () => {
    for (const car of CARS) {
      const band = FINISH_BAND[car.id];
      expect(band, car.id).toHaveLength(2);
      expect(band[1]).toBeGreaterThan(band[0]);
    }
  });
});

describe("on sale", () => {
  it("from FINISH_OPENS, with the shop and stage 2, never before", () => {
    expect(FINISH_OPENS).toBe("2026-11-23");
    expect(finishIsOpen("2026-11-22")).toBe(false);
    expect(garagePartsOpen("2026-11-22")).toBe(false);
    expect(garagePartsOpen("2026-11-23")).toBe(true);
    const before = onSale(stockOn("2026-11-22", { opens: "2026-11-01" }));
    expect(before.some((p) => p.kind === "decal" || p.kind === "trim")).toBe(false);
    // Asked for stage 1 by name: none, whatever the day.
    expect(onSale(stockOn("2026-11-25", { stage: 1 })).some((p) => p.kind === "decal" || p.kind === "trim")).toBe(false);
  });

  it("opens with Pinstripe and Whitewalls at 150 on the permanent shelf, and Flames and the Hood Duck at 1,000", () => {
    const stock = stockOn("2026-11-23");
    const byName = Object.fromEntries(onSale(stock).filter((p) => p.kind === "decal" || p.kind === "trim").map((p) => [p.name, p]));
    expect(Object.keys(byName).sort()).toEqual(["Flames", "Hood Duck", "Pinstripe", "Whitewalls"]);
    expect(priceFor(byName.Pinstripe)).toBe(150);
    expect(priceFor(byName.Whitewalls)).toBe(150);
    expect(priceFor(byName.Flames)).toBe(1000);
    expect(priceFor(byName["Hood Duck"])).toBe(1000);
    expect(stock.penny.map((p) => p.name)).toEqual(expect.arrayContaining(["Pinstripe", "Whitewalls"]));
    for (const piece of Object.values(byName)) {
      expect(designById(piece.design)?.kind).toBe(piece.kind);
      expect((piece.kind === "decal" ? decalById : trimById)(piece.id)?.id).toBe(piece.id);
    }
  });
});

describe("the generator", () => {
  it("has art for every motif and a shape for every mascot, and its lists are append-only", () => {
    for (const motif of MOTIFS) expect(hasMotifArt(motif.id), motif.id).toBe(true);
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/finish-generator.json", import.meta.url), "utf8"));
    expect(MOTIFS.slice(0, fixture.motifs.length).map((m) => m.id)).toEqual(fixture.motifs);
    expect(TRIM_PARTS.slice(0, fixture.parts.length).map((p) => p.id)).toEqual(fixture.parts);
    expect(MASCOTS.slice(0, fixture.mascots.length).map((m) => m.id)).toEqual(fixture.mascots);
  });

  it("gives every decal an outline that stands out from its own main colour", () => {
    for (const main of ["#FFFFFF", "#E0F2FE", "#FDE68A", "#1E1B4B", "#0F172A", "#DC2626"]) expect(contrastOf(main, outlineFor(main))).toBeGreaterThanOrEqual(3);
  });

  it("deals one decal and one trim a month from December 2026, in the theme's colours, named from its words", () => {
    expect(recipeFor("2026-11").some((row) => row.kind === "decal")).toBe(false);
    for (const theme of ["frost", "harvest", "sport", "night"]) {
      const deal = dealCollection({ month: "2026-12", theme, reserved: reservedFor() });
      const finish = deal.items.filter((p) => p.kind === "decal" || p.kind === "trim");
      expect(finish.map((p) => p.kind).sort()).toEqual(["decal", "trim"]);
      const pairs = finishPairs(theme);
      for (const p of finish) {
        expect(p.design).toBeUndefined();
        expect(finishLook(p), p.name).toBeTruthy();
        expect(THEME_WORDS[theme].some((word) => p.name.startsWith(`${word} `)), p.name).toBe(true);
        if (p.colors?.length === 2) {
          expect(pairs.some(([a, b]) => a === p.colors[0] && b === p.colors[1])).toBe(true);
          expect(contrastOf(...p.colors)).toBeGreaterThanOrEqual(FINISH_PAIR_CONTRAST);
        }
      }
    }
  });

  it("passes the desk's checks, and the Outbox writes what the car draws", () => {
    for (const theme of ["frost", "garden", "city"]) {
      const entry = { ...dealCollection({ month: "2026-12", theme, reserved: reservedFor({ months: [] }) }), theme };
      expect(entryProblems(entry, { months: [] }), theme).toEqual([]);
      const lines = shopOutboxLines(entry, { months: [] }).join("\n");
      expect(lines).toMatch(/motif: "/);
      expect(lines).toMatch(/part: "/);
    }
  });

  it("refuses a decal or trim with colours not the month's, a pair too alike, a made-up name, a wrong number or a repeat", () => {
    const entry = { ...dealCollection({ month: "2026-12", theme: "frost", reserved: reservedFor() }), theme: "frost" };
    const decal = entry.items.find((p) => p.kind === "decal");
    const slot = Number(decal.id.split("-").pop());
    const swap = (patch) => ({ ...entry, items: entry.items.map((p) => (p === decal ? { ...p, ...patch } : p)) });
    const fails = (patch) => entryProblems(swap(patch)).some((problem) => problem.startsWith(`piece ${slot}`));
    expect(fails({ colors: ["#FF00FF", decal.colors[1]], color: "#FF00FF" })).toBe(true);
    expect(fails({ colors: [decal.colors[0], decal.colors[0]] })).toBe(true);
    expect(fails({ name: `Hot ${decal.name}` })).toBe(true);
    expect(fails({ motif: "rocket" })).toBe(true);
    expect(fails({ design: "flames" })).toBe(true);
    expect(fails({ motif: "roundel", number: 120, name: `Snowglobe No. 120` })).toBe(true);
    // The same combination in a later month is a repeat.
    const later = { ...entry, month: "2027-02", items: entry.items.map((p) => ({ ...p, id: p.id.replace("2026-12", "2027-02") })) };
    expect(entryProblems(later, { months: [{ ...entry, ready: "2026-11-20" }], reserved: reservedFor({ months: [{ ...entry, ready: "2026-11-20" }] }) }).some((problem) => problem.includes("look") || problem === "pieces" || problem.startsWith("piece"))).toBe(true);
  });

  it("deals a long run of months with no repeated combination or name, and never runs dry", () => {
    const months = [];
    let month = "2026-12";
    for (let i = 0; i < 24; i++) {
      const theme = DESK_THEMES[i % DESK_THEMES.length];
      const deal = dealCollection({ month, theme, reserved: reservedFor({ months }) });
      expect(deal.short.filter((slot) => ["decal", "trim"].includes(recipeFor(month)[slot - 1].kind)), month).toEqual([]);
      months.push({ ...deal, theme: deal.theme, ready: `${month}-01` });
      month = `${Number(month.slice(0, 4)) + (month.slice(5) === "12" ? 1 : 0)}-${String((Number(month.slice(5)) % 12) + 1).padStart(2, "0")}`;
    }
    const finish = months.flatMap((row) => row.items).filter((p) => p.kind === "decal" || p.kind === "trim");
    expect(new Set(finish.map(finishKey)).size).toBe(finish.length);
    expect(new Set(finish.map((p) => p.name)).size).toBe(finish.length);
  });
});

describe("the save", () => {
  it("puts a decal or trim on, and takes it off with an empty id", () => {
    let save = emptySave("d");
    save = withEquip(save, "car_decal", "shop-opening-9");
    expect(save.equip.car_decal).toBe("shop-opening-9");
    save = withEquip(save, "car_trim", "shop-penny-13");
    save = withEquip(save, "car_decal", "");
    expect(save.equip.car_decal).toBe("");
    expect(save.equip.car_trim).toBe("shop-penny-13");
  });

  it("shows only a decal or trim the player holds", () => {
    const save = withEquip(withEquip(emptySave("d"), "car_decal", "shop-opening-9"), "car_trim", "shop-penny-13");
    const view = playerView(save);
    expect(view.equipped_car_decal).toBe("");
    expect(view.equipped_car_trim).toBe("");
  });
});

describe("the car wearing it", () => {
  it("is the painted car unchanged with no decal or trim", () => {
    const car = CARS[0];
    expect(finishedCar(car, {})).toEqual(paintedCar(car, null));
  });

  it("carries the designs and the car's band, and a name for the whole finish", () => {
    const car = CARS[2];
    const worn = finishedCar(car, { decal: decalById("shop-opening-9"), trim: trimById("shop-penny-13") });
    expect(worn.decal.design).toBe("flames");
    expect(worn.trim).toMatchObject({ part: "rings", colors: ["#FFFFFF"] });
    expect(worn.band).toEqual(FINISH_BAND[car.id]);
    expect(worn.finish).toBe("|flames|rings::#FFFFFF:");
  });
});

// A stand-in car the shape of the motor pool's: long along z, front at +z, on y = 0, four `wheel-*` nodes.
function standInCar() {
  const model = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 4), new THREE.MeshStandardMaterial());
  body.position.set(0, 0.85, 0);
  model.add(body);
  for (const [x, z] of [
    [0.9, 1.3],
    [-0.9, 1.3],
    [0.9, -1.3],
    [-0.9, -1.3],
  ]) {
    const wheel = new THREE.Group();
    wheel.name = `wheel-${x > 0 ? "r" : "l"}${z > 0 ? "f" : "r"}`;
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12), new THREE.MeshStandardMaterial());
    tyre.rotation.z = Math.PI / 2;
    wheel.add(tyre);
    wheel.position.set(x, 0.35, z);
    model.add(wheel);
  }
  return model;
}

describe("drawing a trim on a car", () => {
  it("puts a whitewall on every wheel, on the wheel itself so it turns with it, and takes them all off again", () => {
    const model = standInCar();
    dressCar(THREE, model, { trim: finishLook(trimById("shop-penny-13")), band: [0.4, 1.3] });
    const rings = [];
    model.traverse((node) => node.name === "finish-whitewall" && rings.push(node));
    expect(rings).toHaveLength(4);
    for (const ring of rings) expect(ring.parent.name).toMatch(/^wheel-/);
    undressCar(model);
    const left = [];
    model.traverse((node) => (node.name === "finish-whitewall" || node.name === "finish") && left.push(node));
    expect(left).toEqual([]);
  });

  it("sits every mascot on top of the body, near the front", () => {
    for (const mascot of MASCOTS) {
      const model = standInCar();
      dressCar(THREE, model, { trim: finishLook({ kind: "trim", part: "mascot", mascot: mascot.id, colors: ["#FFD43B", "#F2622E"] }), band: [0.4, 1.3] });
      const made = model.getObjectByName("finish-mascot");
      expect(made, mascot.id).toBeTruthy();
      const at = new THREE.Vector3();
      made.getWorldPosition(at);
      expect(at.y).toBeCloseTo(1.35, 1);
      expect(at.z).toBeGreaterThan(0.5);
    }
  });

  it("makes a strip in each metal, and flaps with an emblem when they have a second colour", () => {
    for (const finish of ["chrome", "brass", "copper"]) {
      const model = standInCar();
      const group = dressCar(THREE, model, { trim: finishLook({ kind: "trim", part: "strip", finish, colors: [] }), band: [0.4, 1.3] });
      expect(group.children).toHaveLength(2);
    }
    const model = standInCar();
    const group = dressCar(THREE, model, { trim: finishLook({ kind: "trim", part: "flaps", colors: ["#DC2626", "#FEF3C7"] }), band: [0.4, 1.3] });
    expect(group.children).toHaveLength(2);
    for (const flap of group.children) expect(flap.children).toHaveLength(1);
  });

  it("draws nothing for an unknown design, and never touches the car's own meshes", () => {
    const model = standInCar();
    const before = [];
    model.traverse((node) => before.push(node.uuid));
    expect(dressCar(THREE, model, { decal: finishLook({ kind: "decal", motif: "rocket", colors: ["#FFFFFF", "#000000"] }), trim: finishLook({ kind: "trim", part: "jetpack", colors: [] }) })).toBeNull();
    const after = [];
    model.traverse((node) => after.push(node.uuid));
    expect(after).toEqual(before);
  });
});

// The drawn decals (owner, 2026-12-01; src/lib/decal-designs.js): each drawing has its design's shape, so it fills the
// space the car and the transfer sheet give it, and the painter fills a motif in the month's colours and its outline.
describe("the drawn decal art", () => {
  it("has each drawing in its design's or motif's own shape", async () => {
    const { DESIGN_ART, MOTIF_ART } = await import("@/lib/decal-designs");
    for (const [id, art] of Object.entries(DESIGN_ART)) {
      const design = designById(id);
      expect(design?.kind, id).toBe("decal");
      expect(art.box[1] / art.box[0], id).toBeCloseTo(design.aspect, 2);
    }
    for (const [id, art] of Object.entries(MOTIF_ART)) {
      const motif = MOTIFS.find((m) => m.id === id);
      expect(motif, id).toBeTruthy();
      // A motif is drawn inside its outline's margin, a few pixels either way: its shape within a few hundredths.
      expect(Math.abs(art.box[1] / art.box[0] - motif.aspect), id).toBeLessThan(0.02);
    }
  });

  it("paints in the motif's two colours and outline, and says so", async () => {
    const { MOTIF_ART, paintArt } = await import("@/lib/decal-designs");
    const used = new Set();
    const ctx = new Proxy(
      {},
      {
        get: (target, key) => (key in target ? target[key] : () => {}),
        set: (target, key, value) => {
          if (key === "fillStyle" || key === "strokeStyle") used.add(value);
          target[key] = value;
          return true;
        },
      },
    );
    globalThis.Path2D = class {};
    try {
      expect(paintArt(ctx, MOTIF_ART.crown, 200, 150, { a: "#112233", b: "#445566", o: "#FFFFFF" })).toBe(true);
    } finally {
      delete globalThis.Path2D;
    }
    expect(used.has("#112233")).toBe(true);
    expect(used.has("#445566")).toBe(true);
    expect(used.has("#FFFFFF")).toBe(true);
    expect([...used].some((c) => ["a", "b", "o"].includes(c))).toBe(false);
  });
});
