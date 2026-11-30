import { describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { TOWN } from "@/game/town-layout";
import { setPlaced, getPlaced } from "@/lib/placed";
import { emptyLedger, recordFact } from "@/lib/ledger";
import { GREEN_CLEARS, ROW_SLOTS, judgesOf, noticeOn, rowRosette } from "@/rpg/pastimes/show";

// The car show's week and weekend in town (gap review 2026-11-23, item 5; m5 7.2, 7.5, 7.6): the Gazette's notice,
// the judges' lines, the Garage's dot, the Green dressed (bunting, rosettes on the cars, the playground cleared, the
// judges in person at the table), and the row laid out as an even fan (owner, 2026-11-23).

const en = TRANSLATIONS.en;
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
// November 2026: the show is Saturday 28 and Sunday 29; the week starts Monday 23.
const MONDAY = "2026-11-23";
const WEDNESDAY = "2026-11-25";
const SATURDAY = "2026-11-28";
const BEFORE = "2026-11-20";

describe("show week", () => {
  it("runs from the Monday before to the show's Sunday", () => {
    expect(noticeOn(BEFORE)).toBeNull();
    expect(noticeOn(MONDAY)?.month).toBe("2026-11");
    expect(noticeOn("2026-11-29")?.month).toBe("2026-11");
    expect(noticeOn("2026-11-30")).toBeNull();
  });

  it("puts the pink dot on the Garage until the car has been shown that month", async () => {
    const { activitiesFor } = await import("@/rpg/mount");
    const at = (state, day) => activitiesFor(state, { today: day }).filter((a) => a.place === "garage");
    expect(at(playing(), BEFORE)).toEqual([]);
    expect(at(playing(), WEDNESDAY).map((a) => a.id)).toEqual(["show|2026-11"]);
    const shown = { ...playing(), show: { "2026-11": { best: 1, day: SATURDAY } } };
    expect(at(shown, SATURDAY)).toEqual([]);
    expect(at({ ...playing(), optIn: "off" }, WEDNESDAY)).toEqual([]);
  });

  it("has each judge say their taste in town, with words for every temperament and stage", async () => {
    const { judgeOffers, judgeSaysKey } = await import("@/rpg/ui/Show");
    expect(judgeOffers(playing(), BEFORE)).toEqual([]);
    const offers = judgeOffers(playing(), WEDNESDAY);
    expect(offers.map((o) => o.to)).toEqual(judgesOf("2026-11").map((j) => j.person));
    for (const o of offers) expect(en[o.key], o.key).toBeTruthy();
    for (const t of ["proper", "mischief", "sunny", "shy", "prickly"])
      for (const open of [{}, { paint: true }, { paint: true, finish: true }]) expect(en[judgeSaysKey(t, open)], `${t} ${JSON.stringify(open)}`).toBeTruthy();
    expect(judgeOffers({ ...playing(), optIn: "off" }, WEDNESDAY)).toEqual([]);
  });

  it("has a judge say it once a day, the first talk of the day, so their other lines are heard after", async () => {
    const { judgeOffers } = await import("@/rpg/ui/Show");
    const [first] = judgesOf("2026-11");
    const talked = recordFact(emptyLedger(), { fact: { kind: "town.talked", data: { person: first.person } }, device: "dev-a", day: WEDNESDAY, at: 1 });
    const state = { ...playing(), ledger: talked };
    expect(judgeOffers(state, WEDNESDAY).map((o) => o.to)).not.toContain(first.person);
    // The next day, again.
    expect(judgeOffers(state, "2026-11-26").map((o) => o.to)).toContain(first.person);
  });

  it("gives the Gazette one line: the judges, with 'the', in the week; the Green on the weekend", async () => {
    const { showNotices } = await import("@/rpg/ui/Show");
    expect(showNotices(playing(), { day: BEFORE, lang: "en" })).toEqual([]);
    const week = showNotices(playing(), { day: WEDNESDAY, lang: "en" });
    expect(week).toHaveLength(1);
    expect(week[0].kind).toBe("line");
    expect(week[0].text).toMatch(/[Tt]he .+, the .+ and the /);
    // A ribbon, as the show's prize is called (British spelling, American words).
    expect(en.showGazetteWeek).not.toMatch(/rosette/i);
    const weekend = showNotices(playing(), { day: SATURDAY, lang: "en" });
    expect(weekend[0].text).toBe(en.showGazetteOn);
  });
});

describe("the Green on show weekend", () => {
  it("brings walkers to the table in person and leaves keepers at their counters (owner, 2026-11-24)", async () => {
    const { standsInPerson } = await import("@/rpg/ui/Show");
    expect(standsInPerson("walker:hiker")).toBe(true);
    expect(standsInPerson("keeper:garage")).toBe(false);
    expect(standsInPerson(undefined)).toBe(false);
  });

  it("deals the townsfolk cars Highly Commended to First Prize, the same for everyone", () => {
    for (const month of ["2026-11", "2026-12", "2027-01"]) for (const i of [0, 1]) expect([0, 1, 2]).toContain(rowRosette(month, i));
    expect(rowRosette("2026-11", 0)).toBe(rowRosette("2026-11", 0));
  });

  it("lays the row out as an even fan: two each side, one across the path, no two cars within 0.9 m", () => {
    expect(ROW_SLOTS).toHaveLength(5);
    expect(ROW_SLOTS[0]).toEqual([0, 4.0, 0]);
    // Mirrored pairs.
    expect(ROW_SLOTS[2]).toEqual([-ROW_SLOTS[1][0], ROW_SLOTS[1][1], -ROW_SLOTS[1][2]]);
    expect(ROW_SLOTS[4]).toEqual([-ROW_SLOTS[3][0], ROW_SLOTS[3][1], -ROW_SLOTS[3][2]]);
    // Car footprints (4.7 by 2.0 m), separated on some axis by at least 0.9 m, whichever way a turn is read.
    const L = 4.7;
    const W = 2.0;
    const corners = ([s, b, deg], sign) => {
      const t = (sign * deg * Math.PI) / 180;
      const ax = [Math.sin(t), Math.cos(t)];
      const ay = [Math.cos(t), -Math.sin(t)];
      const pts = [];
      for (const dl of [-L / 2, L / 2]) for (const dw of [-W / 2, W / 2]) pts.push([s + ax[0] * dl + ay[0] * dw, b + ax[1] * dl + ay[1] * dw]);
      return { pts, axes: [ax, ay] };
    };
    for (const sign of [1, -1])
      for (let i = 0; i < 5; i++)
        for (let j = i + 1; j < 5; j++) {
          const a = corners(ROW_SLOTS[i], sign);
          const b = corners(ROW_SLOTS[j], sign);
          const gap = Math.max(
            ...[...a.axes, ...b.axes].map((axis) => {
              const pa = a.pts.map(([x, y]) => x * axis[0] + y * axis[1]);
              const pb = b.pts.map(([x, y]) => x * axis[0] + y * axis[1]);
              return Math.max(Math.min(...pb) - Math.max(...pa), Math.min(...pa) - Math.max(...pb));
            })
          );
          expect(gap, `${i}-${j}`).toBeGreaterThanOrEqual(0.9);
        }
  });

  it("clears only the playground pieces the town keeps aside", () => {
    const aside = TOWN.village.filter((v) => v.aside).map((v) => v.id);
    expect([...GREEN_CLEARS].sort()).toEqual([...aside].sort());
    expect(aside).not.toContain("park");
  });

  it("keeps who a placed thing stands for, and what it clears", () => {
    setPlaced("test-show", [
      { id: "judge", place: "puttington", spot: "green", stands: "keeper:garage", clears: ["park-swings", "Not An Id!"] },
      { id: "bad", place: "puttington", spot: "green", stands: "<script>" },
    ]);
    const mine = getPlaced().filter((e) => e.source === "test-show");
    expect(mine.find((e) => e.id === "judge")).toMatchObject({ stands: "keeper:garage", clears: ["park-swings"] });
    expect(mine.find((e) => e.id === "bad").stands).toBeUndefined();
    setPlaced("test-show", [{ id: "many", place: "puttington", spot: "green", clears: Array.from({ length: 30 }, (_, i) => `piece-${i % 20}`) }]);
    expect(getPlaced().find((e) => e.id === "many").clears).toHaveLength(16);
    setPlaced("test-show", []);
  });
});
