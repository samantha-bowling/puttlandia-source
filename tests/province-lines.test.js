// A province's own lines for its locals (src/people/province-lines.js): given on the day only, from the batch's day,
// within the voice rules, one cheeky line per province, and never changing what anyone was dealt.
import { describe, expect, it } from "vitest";
import { DISTRICTS, fairDistricts } from "@/game/district-layout";
import { LOCAL_EACH, PROVINCE_LINE_BATCHES, cheekyHolder, provinceLinesOn } from "@/people/province-lines";
import { touchKey } from "@/lib/district-touches";
import { districtPeople } from "@/people/registry";
import { usesGolfWord, voiceProblems } from "@/dialogue/voice";

const batch = PROVINCE_LINE_BATCHES[0];
const on = batch.since;
const before = "2026-11-27";
const walkable = [...Object.values(DISTRICTS), ...fairDistricts(2026)];
const withLines = walkable.filter((d) => batch.provinces[touchKey(d.id)]);

describe("a province's own lines", () => {
  it("are for provinces whose people are dealt, and every one of those has them", () => {
    for (const key of Object.keys(batch.provinces)) expect(walkable.some((d) => touchKey(d.id) === key), key).toBe(true);
    for (const district of walkable.filter((d) => d.residents.some((r) => r.generated))) expect(batch.provinces[touchKey(district.id)], district.id).toBeTruthy();
  });

  it("come on their day, never before, and leave the dealt lines alone", () => {
    for (const district of withLines) {
      const was = districtPeople(district, { day: before });
      const now = districtPeople(district, { day: on });
      const bare = districtPeople(district);
      now.forEach((person, i) => {
        expect(person.quips.slice(0, was[i].quips.length), person.key).toEqual(was[i].quips);
        for (const key of was[i].quips) expect(person.lines[key]).toBe(was[i].lines[key]);
        // Without a day, nobody gains a line (the dealt cast is checked that way).
        expect(bare[i].quips.length).toBeLessThanOrEqual(was[i].quips.length);
      });
      expect(was.some((p) => p.quips.some((k) => /-p\d+-/.test(k)))).toBe(false);
    }
  });

  it("give each role its share, and one cheeky line to one local", () => {
    for (const district of withLines) {
      const mine = batch.provinces[touchKey(district.id)];
      const holder = cheekyHolder(district.id);
      expect(district.residents.some((r) => r.id === holder), `${district.id}: ${holder}`).toBe(true);
      let cheeky = 0;
      for (const resident of district.residents) {
        const said = provinceLinesOn(district.id, resident, on);
        const own = said.quips.filter((k) => !k.endsWith("-c"));
        expect(own.length, `${district.id} ${resident.id}`).toBe(resident.role === "local" ? Math.min(LOCAL_EACH, mine.local.length) : mine[resident.role].length);
        if (said.cheeky) cheeky++;
      }
      expect(cheeky, district.id).toBe(mine.cheeky ? 1 : 0);
      expect(provinceLinesOn(district.id, district.residents[0], before).quips).toEqual([]);
    }
  });

  it("keep the voice rules, the cheeky line a clean golf joke", () => {
    for (const district of withLines) {
      for (const person of districtPeople(district, { day: on })) {
        expect(voiceProblems(person, (key) => person.lines[key]), person.key).toEqual([]);
        if (person.cheeky) expect(usesGolfWord(person.lines[person.cheeky]), person.key).toBe(true);
      }
    }
  });
});
