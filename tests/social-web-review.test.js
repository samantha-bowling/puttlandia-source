import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// What an adversarial review of the social web caught (docs/social-web-2.md).
let grown = false;
vi.mock("@/game/district-layout", async (importOriginal) => {
  const actual = await importOriginal();
  const withStand = (district) => {
    if (!grown || !district?.generated) return district;
    const last = district.residents[district.residents.length - 1];
    return { ...district, residents: [...district.residents, { ...last, id: "late-stand", role: "local", addedOn: "2028-01-01" }] };
  };
  return { ...actual, allDistricts: (options) => actual.allDistricts(options).map(withStand), districtFor: (id, options) => withStand(actual.districtFor(id, options)) };
});

describe("a stand added later", () => {
  afterEach(() => {
    grown = false;
    vi.resetModules();
  });

  it("moves no cross-border tie that began before it", async () => {
    const day = "2027-06-01";
    vi.resetModules();
    const before = JSON.stringify((await import("@/people/world-web")).crossBorderTiesOn(day));
    grown = true;
    vi.resetModules();
    const after = JSON.stringify((await import("@/people/world-web")).crossBorderTiesOn(day));
    expect(before.length).toBeGreaterThan(2);
    expect(after).toBe(before);
  });
});

describe("a clean person among a province's locals", () => {
  const district = { id: "test-province", residents: ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, role: "local", castOn: "2027-01-01" })) };

  let CAST;
  beforeEach(async () => {
    vi.resetModules();
    ({ CAST } = await import("@/people/cast"));
  });
  afterEach(() => {
    delete CAST.locals["test-province"];
    delete CAST.localTies["test-province"];
  });

  it("is seen as clean", async () => {
    const { isClean } = await import("@/people/temperament");
    expect(isClean("local:test-province:a")).toBe(false);
    CAST.locals["test-province"] = { a: { clean: true } };
    expect(isClean("local:test-province:a")).toBe(true);
    expect(isClean("local:test-province:b")).toBe(false);
  });

  it("is never dealt a rival", async () => {
    const { RIVAL_KINDS, dealDistrictTies } = await import("@/people/world-web");
    CAST.locals["test-province"] = Object.fromEntries(district.residents.map((resident) => [resident.id, { clean: true }]));
    expect(dealDistrictTies(district).filter((tie) => RIVAL_KINDS.includes(tie.kind))).toEqual([]);
  });

  it("keeps a written rivalry off them, and their friendships on", async () => {
    const { writtenTies } = await import("@/people/world-web");
    CAST.locals["test-province"] = { a: { clean: true } };
    CAST.localTies["test-province"] = [["a", "b", "rival"], ["a", "c", "old-friends"], ["d", "e", "rival"]];
    expect(writtenTies(district).map((tie) => tie.kind).sort()).toEqual(["old-friends", "rival"]);
  });
});

describe("small things that would freeze on print", () => {
  it("starts a sentence with a capital, and leaves names alone", async () => {
    const { capitalSentences } = await import("@/people/web-news");
    expect(capitalSentences("the good bench. That's all. the Miller has asked for a recount.")).toBe("The good bench. That's all. The Miller has asked for a recount.");
    expect(capitalSentences("Ask the Miller of the West Mill")).toBe("Ask the Miller of the West Mill");
  });

  it("gives a tie older than the first rules a steady path, not a crash", async () => {
    const { feudEnding } = await import("@/people/warmth");
    expect(feudEnding({ id: "x", since: "2020-01-01", until: "2020-02-01" }).ending).toBeTruthy();
  });

  it("treats a district address like 'constructor' as no district", async () => {
    vi.resetModules();
    vi.doUnmock("@/game/district-layout");
    const { districtFor } = await import("@/game/district-layout");
    expect(districtFor("constructor")).toBeNull();
  });
});

describe("the Stargazer", () => {
  it("is clean, and in no rivalry or feud", async () => {
    vi.resetModules();
    vi.doUnmock("@/game/district-layout");
    const { isClean } = await import("@/people/temperament");
    const { RIVAL_KINDS, crossBorderTiesOn, districtTiesOn } = await import("@/people/world-web");
    const { feudsOn } = await import("@/people/web");
    const key = "local:lunar-dairy:stargazer";
    expect(isClean(key)).toBe(true);
    for (const day of ["2026-12-01", "2027-03-20", "2028-01-15"]) {
      const ties = [...districtTiesOn("lunar-dairy", day), ...crossBorderTiesOn(day)].filter((tie) => tie.a === key || tie.b === key);
      expect(ties.filter((tie) => RIVAL_KINDS.includes(tie.kind))).toEqual([]);
      expect(feudsOn(day).filter((feud) => feud.a === key || feud.b === key)).toEqual([]);
    }
  });
});
