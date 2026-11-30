import { describe, expect, it } from "vitest";
import { allProvinceProfiles, provinceProfile } from "@/lib/provinces";
import { PROVINCE_RELATIONS, PROVINCE_RELATION_KINDS, RELATION_TRACKS, STORY_RELATIONS, relationBetween, relationId, relationsOf } from "@/lib/relations";
import { allProvinces } from "@/lib/world";

// The relations contract (src/lib/relations.js, docs/social-web-2.md): province relations are the province
// system's, what the story needs is the Compendium's, and this test keeps them in step both ways.

const provinceIds = new Set(allProvinces().map((province) => province.id));

describe("the relationship steps", () => {
  it("are the warm and rival tracks, each step named once", () => {
    expect(Object.keys(RELATION_TRACKS)).toEqual(["warm", "rival"]);
    const steps = Object.values(RELATION_TRACKS).flat();
    expect(new Set(steps).size).toBe(steps.length);
    expect(RELATION_TRACKS.warm[0]).toBe("stranger");
  });
});

describe("province relations", () => {
  it("each join two different, real provinces under the id their names make", () => {
    for (const rel of PROVINCE_RELATIONS) {
      expect(provinceIds.has(rel.a), rel.id).toBe(true);
      expect(provinceIds.has(rel.b), rel.id).toBe(true);
      expect(rel.a < rel.b, `${rel.id}: a before b`).toBe(true);
      expect(rel.id).toBe(relationId(rel.a, rel.b));
      expect(PROVINCE_RELATION_KINDS).toContain(rel.kind);
      expect(rel.since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("are one per pair of provinces", () => {
    const ids = PROVINCE_RELATIONS.map((rel) => rel.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("begin with the Atoll and the Canton's quarrel over the Great Duck Race", () => {
    expect(relationBetween("windmill-canton", "pink-beak-atoll")).toMatchObject({ kind: "rivalry", subject: "duck-race", story: "volume-two" });
    expect(relationsOf("pink-beak-atoll").map((rel) => rel.id)).toEqual(["rel:pink-beak-atoll|windmill-canton"]);
  });

  it("are carried by the province registry", () => {
    for (const profile of allProvinceProfiles()) expect(profile.relations, profile.identity.id).toEqual(relationsOf(profile.identity.id));
    expect(provinceProfile("windmill-canton").relations).toHaveLength(1);
  });
});

describe("what the story needs", () => {
  it("has unique ids, each naming a volume", () => {
    expect(new Set(STORY_RELATIONS.map((need) => need.id)).size).toBe(STORY_RELATIONS.length);
    for (const need of STORY_RELATIONS) expect(need.for, need.id).toMatch(/^volume-/);
  });

  it("is in the world, with the kind the story expects", () => {
    for (const need of STORY_RELATIONS) {
      const rel = PROVINCE_RELATIONS.find((entry) => entry.id === need.rel);
      expect(rel, `${need.id}: the world has no ${need.rel} (docs/social-web-2.md)`).toBeTruthy();
      expect(rel.kind, need.id).toBe(need.kind);
    }
  });

  it("and every relation a story tells is one the story asks for", () => {
    for (const rel of PROVINCE_RELATIONS.filter((entry) => entry.story)) {
      expect(STORY_RELATIONS.some((need) => need.rel === rel.id && need.for === rel.story), rel.id).toBe(true);
    }
  });
});
