import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry, sanitizeMinistry, withStandingSeen } from "@/lib/ministry-record";
import { nextStanding } from "@/rpg/ui/Standing";

// Milestone 3 step 3.6 (docs/design/m3a-ground.md 4.3): the day each Standing step was first seen, and which step's
// moment comes next.

const rec = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });

describe("Standing's days", () => {
  it("mark every step up to the one seen, keeping days already there", () => {
    let r = withStandingSeen(rec(), "fondant-hills", 0, "2026-11-02");
    r = withStandingSeen(r, "fondant-hills", 2, "2026-11-13");
    expect(r.standingAt).toEqual({ "fondant-hills": { 0: "2026-11-02", 1: "2026-11-13", 2: "2026-11-13" } });
    expect(withStandingSeen(r, "Fondant!", 1, "2026-11-13")).toBe(r);
    expect(withStandingSeen(r, "fondant-hills", 5, "2026-11-13")).toBe(r);
    expect(withStandingSeen(r, "fondant-hills", 1, "soon")).toBe(r);
  });

  it("are cleaned and joined keeping the earlier day, the same either way", () => {
    const a = withStandingSeen(rec(), "lunar-dairy", 1, "2026-11-10");
    const b = withStandingSeen(rec(), "lunar-dairy", 2, "2026-11-08");
    expect(mergeMinistry(a, b).standingAt).toEqual(mergeMinistry(b, a).standingAt);
    expect(mergeMinistry(a, b).standingAt["lunar-dairy"]).toEqual({ 0: "2026-11-08", 1: "2026-11-08", 2: "2026-11-08" });
    const raw = { ...rec(), standingAt: { "lunar-dairy": { 1: "2026-11-10", 9: "2026-11-10", 2: "nope" }, __proto__x: { 1: "2026-11-10" }, "Bad Id": { 1: "2026-11-10" } } };
    expect(sanitizeMinistry(raw).standingAt).toEqual({ "lunar-dairy": { 1: "2026-11-10" } });
    expect(sanitizeMinistry(rec())).not.toHaveProperty("standingAt");
  });
});

describe("the next Standing moment", () => {
  const provinces = [{ id: "fondant-hills" }, { id: "lunar-dairy" }];
  it("lands the first province above every step its record has seen, at its current step", () => {
    expect(nextStanding(provinces, { "fondant-hills": { step: 0 }, "lunar-dairy": { step: 0 } }, {})).toBeNull();
    expect(nextStanding(provinces, { "fondant-hills": { step: 1 } }, {})).toEqual({ province: provinces[0], step: 1 });
    expect(nextStanding(provinces, { "fondant-hills": { step: 3 } }, { "fondant-hills": { 0: "d", 1: "d" } })).toEqual({ province: provinces[0], step: 3 });
    expect(nextStanding(provinces, { "fondant-hills": { step: 1 }, "lunar-dairy": { step: 2 } }, { "fondant-hills": { 0: "d", 1: "d" } })).toEqual({ province: provinces[1], step: 2 });
    expect(nextStanding(provinces, { "fondant-hills": { step: 2 } }, { "fondant-hills": { 0: "d", 1: "d", 2: "d" } })).toBeNull();
  });
});
