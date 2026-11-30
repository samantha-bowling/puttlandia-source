import { describe, expect, it, vi } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";

// Review A5 (2026-11-17): fantasy opens with a finished volume, Freedom of a Province or a championship. The Post
// Office's pink dot for the Letters Patent, and the garden gate's for a new tier, must count the provinces too, as the
// papers themselves do; before, only a finished volume lit them.

vi.mock("@/rpg/companions/pedigree", async (importOriginal) => ({
  ...(await importOriginal()),
  // One province at Freedom: 60 stars is 120 standing points.
  worldProvinces: () => [{ id: "lunar-dairy", name: "Lunar Dairy", provinceStars: 120 }], // 60 at 2 Standing points a star
}));

const DAY = "2026-11-17";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } }, companions: { list: [], deal: 0 } });

describe("the Letters Patent's cue through Freedom of a Province", () => {
  it("lights the Post Office and the garden gate when a province's Freedom opened fantasy", async () => {
    const { activitiesFor, homeWaits } = await import("@/rpg/mount");
    const { progressOf } = await import("@/rpg/progress");
    const { worldProvinces } = await import("@/rpg/companions/pedigree");
    const state = playing();
    expect(progressOf(state, { provinces: worldProvinces() }).freedoms).toBe(1);
    expect(activitiesFor(state, { today: DAY }).some((a) => a.id === "patent" && a.place === "post")).toBe(true);
    expect(homeWaits(state, DAY)).toBe(true);
  });
});
