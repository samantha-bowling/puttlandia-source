import { describe, expect, it } from "vitest";
import golden from "./fixtures/townsfolk-golden.json";
import { CITIZEN_POOL, RETIRED_CITIZENS, citizenById, citizenParams, dealApplicants } from "@/game/citizens";
import { TOWN } from "@/game/town-layout";
import { nextLine, sanitizeChatter } from "@/dialogue/engine";
import { CAST } from "@/people/cast";
import { everyone, personByKey, townHouseholds, townPeople } from "@/people/registry";

// Walkers whose body has been swapped since golden.json was recorded: who they are, and the body they wore.
// The trainspotter's old body offered only a kid or a teen, against the pool's rule (2026-11-06).
const WORE = { trainspotter: "trainspotter-ffd141" };

// What everyone says, nine taps in a row, in three situations: the same runs golden.json recorded before the
// registry existed.
const SCENARIOS = [[], ["event:windmill_friday", "season:harvest", "time:morning", "played"], ["ace", "back", "newcomer", "streak", "time:night", "season:frost", "event:extra_gnomes", "notPlayed"]];
function runs(person) {
  return SCENARIOS.map((list) => {
    const tags = new Set(list);
    let memory = {};
    const said = [];
    for (let i = 0; i < 9; i += 1) {
      const step = nextLine({ person, tags, memory, seed: "golden", today: "2026-11-06" });
      said.push(step.quip);
      memory = step.memory;
    }
    return said;
  });
}

describe("the people registry", () => {
  it("holds everyone once, each under a key that says who they are", () => {
    const all = everyone();
    expect(new Set(all.map((person) => person.key)).size).toBe(all.length);
    for (const person of all) expect(person.key).toMatch(/^(keeper:[a-z]+|walker:[a-z-]+|home:[a-z0-9-]+)$/);
    expect(townPeople().length).toBe(TOWN.buildings.filter((b) => b.keeper).length + TOWN.walkers.length);
    expect(personByKey("keeper:records")?.id).toBe("professor-14dc4d");
    expect(personByKey("walker:hiker")?.id).toBe("hiker-3d1a41");
    expect(personByKey("nobody")).toBe(null);
  });

  it("has words for everyone who stands in the town, and no words for anyone who does not", () => {
    const keepers = TOWN.buildings.filter((b) => b.keeper).map((b) => b.id);
    expect(Object.keys(CAST.keepers).sort()).toEqual([...keepers].sort());
    expect(Object.keys(CAST.walkers).sort()).toEqual(TOWN.walkers.map((w) => w.who).sort());
    expect(new Set(TOWN.walkers.map((w) => w.who)).size).toBe(TOWN.walkers.length);
    expect(Object.keys(CAST.households).sort()).toEqual(townHouseholds().map((h) => h.id).sort());
  });

  it("casts only bodies from the approved pool", () => {
    const approved = new Set(CITIZEN_POOL.map((entry) => entry.id));
    for (const person of townPeople()) expect(approved.has(person.id), person.key).toBe(true);
  });

  it("keeps the walkers in their layout order, which decides who a phone leaves out", () => {
    expect(townPeople().filter((p) => p.kind === "walker").map((p) => p.order)).toEqual(TOWN.walkers.map((_, i) => i));
  });
});

// Lines added since the golden was recorded (the dialogue expansion, 2026-11-23, owner) are fine; losing or reordering
// one is not. A person keeps every line they had, everyday lines at the start and topical lines in their old order.
// Everyone is still replayed with the lines the golden recorded, so the rotation itself stays pinned.
function keepsWhatTheyHad(person, before, label) {
  expect(person.quips.slice(0, before.quips.length), label).toEqual(before.quips);
  const kept = person.topical.filter(([, key]) => before.topical.some(([, old]) => old === key));
  expect(kept, label).toEqual(before.topical);
}

describe("the refactor changed nothing anyone says", () => {
  it("gives every keeper and household exactly the lines, in exactly the order, recorded before it", () => {
    for (const [key, before] of Object.entries(golden.exact)) {
      const person = personByKey(key);
      expect(person, key).toBeTruthy();
      expect(person.id, key).toBe(before.id);
      keepsWhatTheyHad(person, before, key);
      // Replayed with the lines they had then, so the engine's rotation stays pinned for everyone.
      expect(runs({ ...person, quips: before.quips, topical: before.topical }), key).toEqual(before.runs);
    }
    expect(Object.keys(golden.exact).length).toBe(everyone().filter((p) => p.kind !== "walker").length);
  });

  // A walker's key is now who they are, not their place in the list, and the shuffle is seeded by the key:
  // so their lines and topical order are the same, and only the order of everyday lines differs, once.
  it("gives every walker the same lines, and the same topical lines first", () => {
    for (const [id, before] of Object.entries(golden.walkers)) {
      const person = townPeople().find((p) => p.kind === "walker" && (p.id === id || WORE[p.who] === id));
      expect(person, id).toBeTruthy();
      keepsWhatTheyHad(person, before, id);
      const now = runs({ ...person, quips: before.quips, topical: before.topical });
      now.forEach((said, i) => {
        const topicalBefore = before.runs[i].filter((key) => !before.quips.includes(key));
        expect(said.filter((key) => !before.quips.includes(key)), id).toEqual(topicalBefore);
        expect(said.every((key) => before.quips.includes(key) || topicalBefore.includes(key)), id).toBe(true);
      });
    }
    expect(Object.keys(golden.walkers).length).toBe(TOWN.walkers.length);
  });

  it("forgets what the old walker keys heard", () => {
    const out = sanitizeChatter({ "walker:3": { cycle: 1, heard: [], last: null, topical: {} }, "walker:hiker": { cycle: 1, heard: [], last: null, topical: {} } });
    expect(Object.keys(out)).toEqual(["walker:hiker"]);
  });
});

describe("the approved pool is grown-ups only", () => {
  it("builds any body whose default is a teen as an adult, and never sets a child's age", () => {
    for (const id of ["porter-e4e566", "spectator-d086fe"]) expect(citizenParams(id).age, id).toBe("adult");
    for (const entry of [...CITIZEN_POOL, ...RETIRED_CITIZENS]) expect(["kid", "teen"]).not.toContain(citizenParams(entry.id).age);
    expect(citizenParams("villager-40255c")).toEqual({});
    expect(citizenParams("nobody")).toEqual({});
  });

  it("never deals a retired body, but still knows one a player already chose", () => {
    const retired = new Set(RETIRED_CITIZENS.map((entry) => entry.id));
    for (const entry of CITIZEN_POOL) expect(retired.has(entry.id), entry.id).toBe(false);
    for (let round = 0; round < 20; round += 1) for (const applicant of dealApplicants("device-1", round)) expect(retired.has(applicant.id)).toBe(false);
    expect(citizenById("trainspotter-ffd141")?.title).toBe("Trainspotter");
  });
});
