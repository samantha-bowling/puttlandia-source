import { describe, expect, it, vi } from "vitest";

// What the desk shows of a province must be what ships: the same district and cast once its line is in the code.
const LINE = { assetId: "brass-band-bay-terrain-9f8e7d", kit: "", title: "Brass Band Bay terrain", name: "Brass Band Bay", deal: { theme: "seaside", championship: [1, 2], ball: [3, 4, 0] }, releases: "2027-03" };

describe("a province not yet in the code", () => {
  it("is dealt from its own month and theme, not today's", async () => {
    vi.resetModules();
    vi.doMock("@/lib/approved-terrain", () => ({ APPROVED_TERRAIN: [] }));
    const { previewDistrict: preview } = await import("@/game/district-layout");
    const district = preview(LINE, []);
    expect(district.theme).toBe("seaside");
    expect(new Set(district.residents.map((resident) => resident.castOn))).toEqual(new Set(["2027-03-01"]));
    expect(district.id).toBe(`x-${LINE.assetId}`);
    expect(preview({ ...LINE, deal: { ...LINE.deal, theme: "frost" } }, []).theme).toBe("frost");
  });

  it("matches the shipped district exactly", async () => {
    vi.resetModules();
    vi.doMock("@/lib/approved-terrain", () => ({ APPROVED_TERRAIN: [] }));
    const before = await import("@/game/district-layout");
    const previewed = before.previewDistrict(LINE, []);
    vi.resetModules();
    vi.doMock("@/lib/approved-terrain", () => ({ APPROVED_TERRAIN: [LINE] }));
    const after = await import("@/game/district-layout");
    const web = await import("@/people/web");
    const shipped = after.districtFor(`x-${LINE.assetId}`, { now: new Date("2027-03-02T00:00:00Z") });
    expect(JSON.parse(JSON.stringify(previewed))).toEqual(JSON.parse(JSON.stringify(shipped)));
    expect(web.districtTemperaments(previewed, {})).toEqual(web.districtTemperaments(shipped));
  });
});
