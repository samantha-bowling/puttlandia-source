// The Province Builder (docs/province-builder.md): one layout format for the in-app builder, its drafts and the
// build-time command; deterministic scenes; checks that catch what they say; and nothing of it in the game.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import { addItem, moveItem, removeItem, updateItem } from "@/lib/province-builder/edit";
import { LAYOUT_FORMAT, exportLayout, importLayout, normaliseLayout, seedCommand } from "@/lib/province-builder/format";
import { generateLayout, layoutFromDistrict } from "@/lib/province-builder/generate";
import { planSvg } from "@/lib/province-builder/plan";
import { sceneOf } from "@/lib/province-builder/scene";
import { BUDGET, meshCount, validateScene } from "@/lib/province-builder/validate";
import { draftFields, layoutOfDraft } from "@/lib/province-drafts";
import { TRANSLATIONS } from "@/lib/strings";

const ROOT = join(import.meta.dirname, "..");
const errorsOf = (layout) => validateScene(sceneOf(layout)).filter((p) => p.level === "error");
const codes = (layout) => errorsOf(layout).map((p) => p.code);

describe("the layout format", () => {
  it("is normalised the same however often, and survives export and import unchanged", () => {
    const layout = generateLayout("PROVINCE-7");
    expect(normaliseLayout(layout)).toEqual(layout);
    expect(normaliseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
    const text = exportLayout(layout);
    expect(JSON.parse(text).format).toBe(LAYOUT_FORMAT);
    expect(importLayout(text).layout).toEqual(layout);
    expect(exportLayout(importLayout(text).layout)).toBe(text);
  });

  it("stores a draft as exactly the exported file", () => {
    const layout = generateLayout("DRAFT");
    const fields = draftFields(layout, 3);
    expect(fields.layout_json).toBe(exportLayout(layout));
    expect(fields).toMatchObject({ name: layout.name, province_id: layout.id, errors: 3 });
    expect(layoutOfDraft({ ...fields, id: "x" })).toEqual(importLayout(exportLayout(layout)).layout);
  });

  it("refuses what is not a layout, and tames what is out of range", () => {
    expect(importLayout("{").error).toBe("json");
    expect(importLayout(JSON.stringify({ format: "other" })).error).toBe("format");
    const wild = normaliseLayout({ terrain: { coast: { radius: 9999 } }, buildings: [{ x: "nope", w: -3, shape: "castle" }], gates: [{ at: 725 }] });
    expect(wild.terrain.coast.radius).toBe(60);
    expect(wild.buildings[0]).toMatchObject({ x: 0, w: 1.5, shape: "shop" });
    expect(wild.gates[0].at).toBe(5);
  });
});

describe("generated provinces", () => {
  it("are the same for the same seed, and different for another", () => {
    expect(generateLayout("A")).toEqual(generateLayout("A"));
    expect(sceneOf(generateLayout("A"))).toEqual(sceneOf(generateLayout("A")));
    expect(generateLayout("A")).not.toEqual(generateLayout("B"));
  });

  it("pass every check, with homes and dressing generated along the main street", () => {
    for (let i = 1; i <= 12; i++) {
      const layout = generateLayout(`PROVINCE-${i}`);
      expect(errorsOf(layout), layout.seed).toEqual([]);
      const scene = sceneOf(layout);
      expect(scene.homes.filter((h) => h.generated).length, layout.seed).toBeGreaterThanOrEqual(4);
      expect(scene.dressing.filter((d) => d.generated).length, layout.seed).toBeGreaterThanOrEqual(8);
      expect(scene.miniature.length, layout.seed).toBeGreaterThan(3);
      expect(meshCount(scene)).toBeLessThanOrEqual(BUDGET.phone);
    }
  });
});

describe("the checks", () => {
  const base = generateLayout("CHECKS");

  it("catch overlaps, water, the fence and a coast too small", () => {
    const shop = base.buildings[0];
    expect(codes({ ...base, homes: [{ id: "squatter", x: shop.x, z: shop.z }] })).toContain("overlap");
    const lobe = base.terrain.lagoon[0];
    expect(codes(updateItem(base, { list: "buildings", index: 0 }, { x: lobe.x, z: lobe.z }))).toContain("inWater");
    expect(codes(updateItem(base, { list: "buildings", index: 0 }, { x: 0, z: 68 }))).toContain("outside");
    expect(codes(normaliseLayout({ ...base, terrain: { ...base.terrain, coast: { radius: 14, bumps: [] } } }))).toContain("coastSmall");
  });

  it("catch what is missing: gates, a business, homes, paths", () => {
    expect(codes({ ...base, gates: [] })).toContain("noGate");
    expect(codes({ ...base, buildings: base.buildings.map((b) => ({ ...b, label: "" })) })).toContain("noBusiness");
    expect(codes({ ...base, generate: { ...base.generate, homes: 0 } })).toContain("fewHomes");
    expect(codes({ ...base, paths: [] })).toContain("noPath");
  });

  it("catch a door nobody can walk to, and a scene over the draw budget", () => {
    const shop = base.buildings[0];
    const ring = Array.from({ length: 20 }, (_, i) => ({ id: `wall-${i}`, kind: "bench", x: shop.x + Math.sin((i * Math.PI) / 10) * 6.5, z: shop.z - Math.cos((i * Math.PI) / 10) * 6.5 }));
    const walled = { ...base, dressing: [...base.dressing, ...ring], generate: { ...base.generate, dressing: 0 } };
    expect(codes(walled)).toContain("unreachable");
    const balls = Array.from({ length: 80 }, (_, i) => ({ id: `ball-${i}`, kind: "beach-ball", x: (i % 10) * 3 - 15, z: Math.floor(i / 10) * 3 + 5 }));
    const crowded = { ...base, dressing: [...base.dressing, ...balls] };
    expect(validateScene(sceneOf(crowded)).map((p) => p.code)).toEqual(expect.arrayContaining([expect.stringMatching(/^budget/)]));
  });

  it("have words for every problem", () => {
    for (const code of ["coastSmall", "pathShort", "outside", "inWater", "dryFloat", "overlap", "noGate", "gateBlocked", "unreachable", "noBusiness", "fewHomes", "noPath", "budgetPhone", "budgetDesktop", "noMiniature"]) {
      expect(TRANSLATIONS.en[`builderProblem_${code}`], code).toBeTruthy();
    }
  });
});

describe("editing", () => {
  it("adds, moves and removes pieces, and keeps the layout normalised", () => {
    const { layout, ref } = addItem(generateLayout("EDIT"), "homes", { x: 3, z: 9 });
    expect(layout.homes[ref.index]).toMatchObject({ x: 3, z: 9 });
    const moved = moveItem(layout, ref, 4.44, -2.06);
    expect(moved.homes[ref.index]).toMatchObject({ x: 4.4, z: -2.1 });
    expect(removeItem(moved, ref).homes.length).toBe(layout.homes.length - 1);
    const gate = moveItem(moved, { list: "gates", index: 0 }, 10, 0);
    expect(gate.gates[0].at).toBe(90);
    expect(normaliseLayout(gate)).toEqual(gate);
  });
});

describe("the Atoll read back into a layout", () => {
  it("keeps its coast, gates, streets, businesses and homes, and its generated dressing as it stands", () => {
    const layout = layoutFromDistrict(ATOLL, "Pink-Beak Atoll");
    expect(layout.terrain.coast).toEqual({ radius: ATOLL.coast.radius, bumps: ATOLL.coast.bumps });
    expect(layout.gates.map((g) => g.at)).toEqual(ATOLL.gates.map((g) => g.at));
    expect(layout.paths.map((p) => p.id)).toContain("main-street");
    expect(layout.buildings.map((b) => b.id)).toEqual(ATOLL.buildings.filter((b) => b.label).map((b) => b.id));
    const scene = sceneOf(layout);
    expect(scene.homes.length).toBeGreaterThanOrEqual(8);
    expect(scene.dressing.filter((d) => d.kind === "lamp").length).toBe(ATOLL.follies.filter((f) => f.kind === "lamp").length);
    expect(planSvg(scene)).toMatch(/^<svg /);
  });
});

describe("players never meet the builder", () => {
  function files(dir, out = []) {
    for (const name of readdirSync(join(ROOT, dir))) {
      const path = join(dir, name);
      if (statSync(join(ROOT, path)).isDirectory()) files(path, out);
      else if (/\.(js|jsx)$/.test(name)) out.push(path);
    }
    return out;
  }
  const BUILDER = [/^src\/lib\/province-builder\//, /^src\/components\/game\/builder\//, /^src\/routes\/surveyor_\.builder\.jsx$/, /^src\/lib\/province-drafts\.js$/, /^src\/components\/game\/surveyor\//];

  it("is imported only by the builder and the owner's desk", () => {
    const imports = /from\s+["']@\/(lib\/province-builder|lib\/province-drafts|components\/game\/builder\/)/;
    const offenders = files("src").filter((path) => !BUILDER.some((re) => re.test(path)) && imports.test(readFileSync(join(ROOT, path), "utf8")));
    expect(offenders).toEqual([]);
  });

  it("is behind the owner's sign-in, and its drafts are admin only", () => {
    expect(readFileSync(join(ROOT, "src/routes/surveyor_.builder.jsx"), "utf8")).toContain('user?.role !== "admin"');
    const entity = JSON.parse(readFileSync(join(ROOT, "base44/entities/ProvinceDraft.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
    for (const op of ["read", "create", "update", "delete"]) expect(entity.rls[op], op).toEqual({ user_condition: { role: "admin" } });
  });
});

describe("what an imported layout can do", () => {
  it("cannot hang the tab with two items on the longest id", () => {
    const id = "a".repeat(40);
    const layout = normaliseLayout({ buildings: [{ id }, { id }, { id }], homes: [{ id }], dressing: [{ id }] });
    const ids = [...layout.buildings, ...(layout.homes || []), ...(layout.dressing || [])].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const value of ids) expect(value.length).toBeLessThanOrEqual(40);
  });

  it("cannot run anything through the copied command", async () => {
    const { execFileSync } = await import("node:child_process");
    for (const seed of ["$(touch /tmp/pwned)", "`id`", "a'; id; echo 'b", 'x" && id && "']) {
      const line = seedCommand(seed).replace(" npm run province:build", ' printenv SEED');
      expect(execFileSync("sh", ["-c", line], { encoding: "utf8" }).trim()).toBe(seed);
    }
  });
});
