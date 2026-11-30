// The story-roles contract (src/lib/story-roles.js, docs/province-residents.md): every district's people fill
// valid roles, every district meets the baseline unless it is still waiting for its anchors, and every casting
// need the story makes is met.
import { describe, expect, it } from "vitest";
import { DISTRICTS, allDistricts, districtFor, fairDistricts } from "@/game/district-layout";
import { allProvinceProfiles } from "@/lib/provinces";
import { BASELINE_ROLES, DISTRICT_ROLES, PENDING_ANCHORS, ROLE_KINDS, STORY_CASTING, baselineProblems, businessesOf, castFor, roleProblems, rolesFor } from "@/lib/story-roles";

const november = { now: new Date(Date.UTC(2026, 10, 8)) };
// Every season's fair, not only the one on now.
const everyDistrict = () => [...new Set([...Object.values(DISTRICTS), ...allDistricts(november), ...fairDistricts(2026)])];

describe("the roles", () => {
  it("are defined once, and a district fills only those it can", () => {
    for (const role of DISTRICT_ROLES) expect(ROLE_KINDS[role], role).toBeTruthy();
    expect(DISTRICT_ROLES).not.toContain("delegate");
    for (const role of Object.keys(BASELINE_ROLES)) expect(DISTRICT_ROLES).toContain(role);
  });
});

describe("every district's people", () => {
  it("fill valid roles, with each keeper at a business of their own", () => {
    for (const district of everyDistrict()) expect(roleProblems(district), district.id).toEqual([]);
  });

  it("meet the baseline: a keeper per business, a greeter, a custodian and two locals", () => {
    for (const district of everyDistrict()) {
      if (PENDING_ANCHORS[district.id]) continue;
      expect(baselineProblems(district), district.id).toEqual([]);
    }
  });

  it("put nobody in two roles, and nobody in a role twice", () => {
    for (const district of everyDistrict()) {
      const ids = rolesFor(district).map((entry) => entry.id);
      expect(new Set(ids).size, district.id).toBe(ids.length);
    }
  });

  it("give the Atoll's lifeguard the Lifeguard Tower and the swimmer a local's part, as before", () => {
    const atoll = DISTRICTS["pink-beak-atoll"];
    expect(rolesFor(atoll).slice(0, 2)).toEqual([
      { id: "swimmer", role: "local", building: null, story: [] },
      { id: "lifeguard", role: "keeper", building: "lookout", story: [] },
    ]);
    expect(atoll.buildings.find((b) => b.id === "lookout").keeper).toBe("lifeguard");
  });

  // docs/founding-casts.md: who fills which role in the founding four.
  it("cast the founding four as the RPG side wrote them", () => {
    const of = (id, role) => castFor(DISTRICTS[id], { role }).map((entry) => entry.id);
    expect(of("pink-beak-atoll", "greeter")).toEqual(["beach-warden"]);
    expect(of("pink-beak-atoll", "custodian")).toEqual(["flamingo-registrar"]);
    expect(of("fondant-hills", "greeter")).toEqual(["village-crier"]);
    expect(of("fondant-hills", "custodian")).toEqual(["head-judge"]);
    expect(of("windmill-canton", "greeter")).toEqual(["lock-keeper"]);
    expect(of("windmill-canton", "custodian")).toEqual(["turn-counter"]);
    expect(of("lunar-dairy", "greeter")).toEqual(["moonwalk-guide"]);
    expect(of("lunar-dairy", "custodian")).toEqual(["herd-singer"]);
    for (const district of Object.values(DISTRICTS)) {
      for (const building of businessesOf(district)) expect(building.keeper, `${district.id} ${building.id}`).toBeTruthy();
    }
  });
});

describe("the anchors still to be written", () => {
  it("are none: the founding four meet the baseline, and the list only ever stays empty or shrinks", () => {
    expect(PENDING_ANCHORS).toEqual({});
  });
});

describe("the story's casting needs", () => {
  it("have unique ids, each naming a story and asking for a role or an anchor", () => {
    const ids = STORY_CASTING.map((need) => need.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const need of STORY_CASTING) {
      expect(need.for, need.id).toBeTruthy();
      expect(Boolean(need.role) !== Boolean(need.anchor), need.id).toBe(true);
      if (need.role) expect(DISTRICT_ROLES, need.id).toContain(need.role);
    }
  });

  it("are every one met by the province's district", () => {
    const unmet = STORY_CASTING.filter((need) => !castFor(districtFor(need.province, november), need).length).map((need) => need.id);
    expect(unmet, "a district lacks a person the story needs (docs/province-residents.md)").toEqual([]);
  });

  it("can always be met for a baseline role in a generated district", () => {
    for (const district of allDistricts(november).filter((d) => d.generated)) {
      for (const role of Object.keys(BASELINE_ROLES)) expect(castFor(district, { role }).length, `${district.id} ${role}`).toBeGreaterThan(0);
      for (const building of businessesOf(district)) expect(castFor(district, { role: "keeper", building: building.id }).length, `${district.id} ${building.id}`).toBe(1);
    }
  });
});

describe("the province registry", () => {
  it("carries each district's roles beside its places", () => {
    for (const profile of allProvinceProfiles(november)) expect(profile.story.roles, profile.identity.id).toEqual(rolesFor(profile.district));
  });
});