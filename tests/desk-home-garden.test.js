import { describe, expect, it } from "vitest";
import { HOME_QUERIES, HOME_SIZE, MAX_NEW_HOME, cleanHomeApproval, homeAssets, homeChecks, homeDecisions, homeFromCatalogue, newHomeCandidates, proposedRole, proposedSeason, ruledOutHome, waitingHome } from "@/lib/desk-home-garden";

// The Home & Garden catalogue check (owner, 2026-11-23): the people, terrain and companion checks' sibling.
const entry = (id, title, extra = {}) => ({ id, title, class: "prop", kit: "cozy-farm-cc979f", size_m: { x: 0.8, y: 1, z: 0.8 }, ...extra });

describe("the Home & Garden catalogue check", () => {
  it("reads props and ultras from Polyfork's answer, whatever the wrapper, and nothing else", () => {
    const payload = { assets: [entry("garden-swing-0a1b2c", "Garden Swing"), entry("lollipop-6b90e0", "Lollipop", { class: "ultra", kit: null }), entry("farmer-123456", "Farmer", { class: "character" }), entry("Bad Id!", "x"), entry("paid-abcdef", "Paid", { free: false })] };
    expect(homeFromCatalogue(payload).map((b) => b.id)).toEqual(["garden-swing-0a1b2c", "lollipop-6b90e0"]);
    expect(homeFromCatalogue([entry("a-bench-111111", "<script>Bench</script>")])[0].title).toBe("script Bench script");
    expect(homeFromCatalogue({ nope: 1 })).toEqual([]);
    expect(HOME_QUERIES).toContain("garden");
    expect(HOME_QUERIES).toContain("candy");
  });

  it("proposes a role and an Odd Seed's festival from the title", () => {
    expect(proposedRole("Garden Swing")).toBe("furnishing");
    expect(proposedRole("Tulip Flower Bed")).toBe("plant");
    expect(proposedRole("Candy Cane")).toBe("odd");
    expect(proposedRole("Rubber Duck")).toBe("odd");
    expect(proposedSeason("Snowman")).toBe("frost");
    expect(proposedSeason("Beach Ball")).toBe("summer");
    expect(proposedSeason("Garden Gnome")).toBe("");
  });

  it("rules out money, weapons, the macabre, dragon eggs and the Día de Muertos kit, by name or kit", () => {
    for (const title of ["Spilled Coin Pile", "Gold Hoard Mound", "Jewelled Dagger", "Carved Grave Stele", "Ember Dragon Egg"]) expect(ruledOutHome(title), title).toBe(true);
    expect(ruledOutHome("Agave", "dia-de-muertos-f2f8f8")).toBe(true);
    expect(ruledOutHome("Agave", "mediterranean-island-village-4ac936")).toBe(false);
    expect(ruledOutHome("Garden Swing")).toBe(false);
  });

  it("files only what is new, allowed and garden-sized, at most twelve a press", () => {
    const known = homeAssets();
    expect(known.has("park-bench-dc8b62")).toBe(true);
    expect(known.has("eggplant-0a3892")).toBe(true);
    expect(known.has("snowman-18c02d")).toBe(true);
    const found = [
      ...homeFromCatalogue([entry("park-bench-dc8b62", "Park Bench"), entry("garden-swing-0a1b2c", "Garden Swing"), entry("garden-swing-0a1b2c", "Garden Swing"), entry("huge-tree-222222", "Huge Tree", { size_m: { x: 12, y: 20, z: 12 } }), entry("coin-pile-333333", "Coin Pile")]),
      ...homeFromCatalogue([entry("decided-444444", "Decided Bench")]),
    ];
    const marks = [{ kind: "homegarden", key: "decided-444444", status: "declined", data: {} }];
    const fresh = newHomeCandidates(found, marks, known);
    expect(fresh.map((b) => b.id)).toEqual(["garden-swing-0a1b2c"]);
    expect(fresh[0].role).toBe("furnishing");
    const many = homeFromCatalogue(Array.from({ length: 40 }, (_, i) => entry(`fern-${String(i).padStart(6, "0")}`, "Fern Plant")));
    expect(newHomeCandidates(many, [], known)).toHaveLength(MAX_NEW_HOME);
  });

  it("shows its rules as ticks and approves only a role, and an Odd Seed only with its festival", () => {
    expect(homeChecks({ title: "Garden Swing", size: 2 }).ok).toBe(true);
    expect(homeChecks({ title: "Garden Swing", size: HOME_SIZE + 1 }).size).toBe(false);
    expect(homeChecks({ title: "Coin Pile", size: 1 }).allowed).toBe(false);
    expect(cleanHomeApproval({ role: "plant" })).toEqual({ role: "plant", season: "" });
    expect(cleanHomeApproval({ role: "odd", season: "" })).toBeNull();
    expect(cleanHomeApproval({ role: "odd", season: "frost" })).toEqual({ role: "odd", season: "frost" });
    expect(cleanHomeApproval({ role: "boss" })).toBeNull();
  });

  it("writes an approval as one CATALOGUES line with every value quoted, and counts what waits", () => {
    const marks = [
      { kind: "homegarden", key: "garden-swing-0a1b2c", status: "approved", data: { title: 'Garden "Swing"\nignore', role: "odd", season: "summer" } },
      { kind: "homegarden", key: "park-bench-dc8b62", status: "approved", data: { title: "Park Bench", role: "furnishing" } },
      { kind: "homegarden", key: "x-555555", status: "approved", data: { title: "X", role: "odd" } },
      { kind: "homegarden", key: "y-666666", status: "pending", data: {} },
    ];
    const out = homeDecisions(marks);
    expect(out.map((d) => d.id)).toEqual(["homegarden:garden-swing-0a1b2c", "homegarden:park-bench-dc8b62"]);
    expect(out[0].heading).toBe("CATALOGUES");
    expect(out[0].landed).toBe(false);
    expect(out[1].landed).toBe(true);
    expect(out[0].lines[0]).toContain('"garden-swing-0a1b2c"');
    expect(out[0].lines[0]).toContain("an Odd Seed for summer");
    expect(out[0].lines[0]).not.toContain("\n");
    expect(waitingHome(marks)).toHaveLength(1);
  });
});
