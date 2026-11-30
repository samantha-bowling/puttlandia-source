// Signature challenges (docs/themed-challenges.md): one per province, built from mechanisms. Each must make a
// sound, fair hole with itself in it, in the band it is asked for. Which province uses which is its course block
// (src/lib/province-courses.js); here a stub course hands each signature in.
import { describe, expect, it } from "vitest";
import { SIGNATURES, SIGNATURE_IDS, beatVersions } from "@/game/beats";
import COSTS from "@/game/beat-costs.json";
import { BANDS, composeHole } from "@/game/composer";
import { MECHANISM_KINDS } from "@/game/mechanisms";
import { allProvinces } from "@/lib/world";
import { SEASONS_THEME_IDS } from "./fixtures/signature-places.js";

const made = SIGNATURE_IDS.map((id) => ({ id, result: composeHole(`SIGNATURE-${id}`, { band: "testing", course: { version: 1, signature: { beat: id } } }) }));

describe("signatures", () => {
  it("make a hole with themselves in it, every one", () => {
    for (const { id, result } of made) {
      expect(result, id).toBeTruthy();
      expect(result.hole.sections.some((s) => s.beat === id && s.signature), id).toBe(true);
    }
  });

  it("make fair holes: finished every round, skill more than luck, never mostly wet", () => {
    for (const { id, result } of made) {
      const { rating } = result;
      expect(rating.ok, id).toBe(true);
      expect(rating.pro, id).toBeLessThanOrEqual(rating.par);
      expect(rating.luck, id).toBeLessThanOrEqual(1.3);
      expect(rating.wet, id).toBeLessThanOrEqual(0.5);
    }
  });

  it("land near their band: none more than three-quarters of a stroke outside it", () => {
    const [lo, hi] = BANDS.testing;
    for (const { id, result } of made) {
      const avg = result.rating.average;
      expect(avg < lo ? lo - avg : avg >= hi ? avg - hi : 0, id).toBeLessThanOrEqual(0.75);
    }
  });

  it("use only mechanisms the physics knows", () => {
    for (const { result } of made) for (const m of result.hole.mechanisms || []) expect(MECHANISM_KINDS).toContain(m.kind);
  });

  it("are each proposed for a real province or fair", () => {
    const places = new Set([...allProvinces({ now: new Date(Date.UTC(2026, 10, 8)) }).map((p) => p.id), ...SEASONS_THEME_IDS]);
    for (const [id, sig] of Object.entries(SIGNATURES)) expect(places.has(sig.province), `${id}: ${sig.province}`).toBe(true);
  });

  it("are in the measured cost table, at the versions in the code", () => {
    for (const id of SIGNATURE_IDS) expect(COSTS.costs[`sig:${id}`], id).toBeTruthy();
    expect(COSTS.versions, "rebuild the table with npm run qa:courses").toEqual(beatVersions());
  });
});
