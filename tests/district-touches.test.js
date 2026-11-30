// Each district's own touches (src/lib/district-touches.js): every one names a building, a landmark and words that are
// really there, every walkable district has its own, and the readers give the right line.
import { describe, expect, it } from "vitest";
import { DISTRICTS, allDistricts, districtFor, fairDistricts } from "@/game/district-layout";
import { DEFAULT_CHALK, DEFAULT_PLAQUE, DISTRICT_TOUCHES, businessWords, chalkOn, counterOf, doorSign, plaqueOf, touchKey, touchesFor, touchesOf } from "@/lib/district-touches";
import { CHATTER_TAGS } from "@/dialogue/engine";
import { blockedWords, hasEmoji } from "@/dialogue/voice";
import { TRANSLATIONS } from "@/lib/strings";

const en = TRANSLATIONS.en;
const walkable = [...Object.values(DISTRICTS), ...fairDistricts(2026), ...fairDistricts(2027)];
const words = (key) => en[key];

describe("the districts' touches", () => {
  it("cover every walkable district, the fairs by season", () => {
    for (const district of walkable) expect(touchesFor(district.id), district.id).not.toBeNull();
    expect(touchKey("harvest-fair-2031")).toBe("harvest-fair");
    expect(touchKey("pink-beak-atoll")).toBe("pink-beak-atoll");
  });

  it("name only buildings, landmarks and words that are there", () => {
    for (const [key, touches] of Object.entries(DISTRICT_TOUCHES)) {
      const districts = walkable.filter((d) => touchKey(d.id) === key);
      expect(districts.length, key).toBeGreaterThan(0);
      for (const district of districts) {
        const counter = district.buildings.find((b) => b.id === touches.counter);
        expect(counter?.label, `${district.id}: the counter ${touches.counter} is a business`).toBeTruthy();
        for (const id of Object.keys(touches.doors)) {
          const building = district.buildings.find((b) => b.id === id);
          expect(building, `${district.id}: ${id}`).toBeTruthy();
          // A door sign is for a building with no dialog of its own.
          expect(building.label, `${district.id}: ${id} is a business`).toBeFalsy();
        }
        expect(district.landmark, `${district.id} has a landmark for its plaque`).toBeTruthy();
      }
      const keys = [touches.plaque, ...Object.values(touches.doors), ...touches.chalk.map((line) => line.key), ...(touches.label ? [touches.label, touches.sub] : [])];
      for (const k of keys) {
        expect(words(k), `${key}: ${k}`).toBeTruthy();
        expect(hasEmoji(words(k)), k).toBe(false);
        expect(blockedWords(words(k)), k).toEqual([]);
        expect(words(k).length, k).toBeLessThanOrEqual(130);
      }
      // One line for any day, and every tag one the day can have.
      expect(touches.chalk.filter((line) => !line.tag), key).toHaveLength(1);
      for (const line of touches.chalk.filter((l) => l.tag)) expect(CHATTER_TAGS, `${key} ${line.tag}`).toContain(line.tag);
    }
  });

  it("leave no named building a dead end", () => {
    // Every building with a name of its own (not a home, a hut or a gate lounge) is a business or has a sign.
    for (const district of walkable) {
      const touches = touchesFor(district.id);
      for (const building of district.buildings) {
        if (building.label || /^(home|hut|lounge)-/.test(building.id)) continue;
        expect(touches.doors[building.id], `${district.id}: ${building.id} has no sign`).toBeTruthy();
      }
    }
  });

  it("read as they should", () => {
    const cinder = districtFor("cinder-parish");
    const kiosk = cinder.buildings.find((b) => b.id === "kiosk");
    expect(counterOf(cinder)).toBe("kiosk");
    expect(businessWords("cinder-parish", kiosk)).toEqual({ label: "touch_cinder_counter", sub: "touch_cinder_counterSub" });
    // The founding four keep their own names.
    const tearoom = districtFor("fondant-hills").buildings.find((b) => b.id === "tearoom");
    expect(businessWords("fondant-hills", tearoom)).toEqual({ label: tearoom.label, sub: `${tearoom.label}Sub` });
    expect(businessWords("cinder-parish", { id: "bathhouse" })).toBeNull();
    expect(chalkOn("cinder-parish", [])).toBe("touch_cinder_chalk0");
    expect(chalkOn("cinder-parish", new Set(["weather:showers"]))).toBe("touch_cinder_chalk1");
    expect(chalkOn("nowhere", [])).toBe("touch_default_chalk0");
    expect(doorSign("cinder-parish", "bathhouse")).toBe("touch_cinder_door_bathhouse");
    expect(doorSign("cinder-parish", "kiosk")).toBeNull();
    expect(plaqueOf(districtFor("harvest-fair-2026"))).toBe("touch_harvestFair_plaque");
  });

  it("give a province that arrives with none of its own a counter, a board and a plaque", () => {
    // A monthly arrival the generated plan lays out (a terrain nobody has published, never in the game).
    const arrival = { assetId: "gingerbread-terrain-000000", title: "Gingerbread", name: "Gingerbread Gully", slotIndex: 0 };
    const generated = allDistricts({ extras: [arrival] }).filter((d) => d?.generated);
    expect(generated.length).toBeGreaterThan(0);
    for (const district of generated) {
      const touches = touchesOf(district);
      expect(district.buildings.find((b) => b.id === touches.counter)?.label, district.id).toBeTruthy();
      expect(touches.chalk).toBe(DEFAULT_CHALK);
      expect(chalkOn(district.id, ["weather:showers"])).toBe("touch_default_chalk1");
      expect(plaqueOf(district)).toBe(district.landmark ? DEFAULT_PLAQUE : null);
    }
    for (const key of [DEFAULT_PLAQUE, ...DEFAULT_CHALK.map((line) => line.key)]) expect(words(key), key).toBeTruthy();
  });
});
