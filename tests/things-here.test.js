import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { SOMETHING, thingWords, thingsIn } from "@/rpg/things-here";

const of = { gnome: (id) => `G(${id})`, water: (w) => `W(${w})`, person: (k) => `P(${k})`, champion: (id) => `C(${id})` };
const at = { "rpg-gnomes:dot": { x: 10, z: 0 }, "rpg-fishing:board:duck-pond": { x: 2, z: 0 }, "ministry-rides:sign": { x: 5, z: 0 } };
const list = [
  { source: "rpg-gnomes", id: "dot", place: "puttington", spot: "records", tap: true },
  { source: "rpg-fishing", id: "board:duck-pond", place: "puttington", spot: "duck-pond", tap: true },
  { source: "ministry-rides", id: "sign", place: "puttington", spot: "rank", tap: true },
  { source: "ministry-rides", id: "fare:walker:magician", place: "puttington", spot: "rank", tap: true },
  { source: "ministry-show", id: "row:0", place: "puttington", spot: "green", tap: false },
  { source: "rpg-gnomes", id: "barrow", place: "fondant-hills", spot: "x", tap: true },
  { source: "someone-new", id: "thing", place: "puttington", spot: "x", tap: true },
];

describe("things here (final review M5F-04, B-01)", () => {
  it("lists what can be tapped in the place, nearest first, one row for things that do the same", () => {
    const rows = thingsIn(list, "puttington", { here: { x: 0, z: 0 }, at: (e) => at[`${e.source}:${e.id}`] || null, of });
    expect(rows.map((r) => r.key)).toEqual(["rpg-fishing:board:duck-pond", "ministry-rides:sign", "rpg-gnomes:dot", "someone-new:thing"]);
    expect(rows[0]).toMatchObject({ name: "thingsFishBoard", args: { water: "W(puttington:duck-pond)" }, act: "thingsActFish" });
    expect(rows[2]).toMatchObject({ name: "thingsGnome", args: { name: "G(dot)" }, act: "thingsActCount" });
    // A thing nobody has words for is still listed.
    expect(rows[3]).toMatchObject(SOMETHING);
  });

  it("every name and action has words", () => {
    const en = TRANSLATIONS.en;
    const sources = ["rpg-gnomes", "rpg-fishing", "ministry-rides", "ministry-show", "ministry-champions", "rpg-peregrine", "ministry-spot-scenes", "custom-signs-dairy"];
    const ids = ["dot", "board:pond", "sign", "plate", "table", "mine", "rival:walker:x", "champ", "pere-rocket", "scene-x"];
    for (const source of sources)
      for (const id of ids) {
        const words = thingWords({ source, id, place: "puttington" }, of);
        if (!words) continue;
        expect(en[words.name], words.name).toBeTruthy();
        expect(en[words.act], words.act).toBeTruthy();
      }
    for (const key of [SOMETHING.name, SOMETHING.act, "thingsKey", "thingsTitle", "thingsNone"]) expect(en[key], key).toBeTruthy();
  });
});
