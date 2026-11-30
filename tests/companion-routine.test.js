import { describe, expect, it } from "vitest";
import { dayKeyOf, dayNumber, mergeLedgers } from "@/rpg/ledger";
import { handleFact, rowsOf } from "@/rpg/runtime";
import { ROUTINE_BONUS, trackOf } from "@/rpg/tracks";
import { CARE_WAYS, kindOf } from "@/rpg/companions/pool";
import { adopt, care, companionsOf, dealNames, dealOffer, lovedChoice } from "@/rpg/companions/care";
import { RHYTHM_MAX, ROUTINE_TIMES, everSettled, favouriteTime, rhythmLevel, routineData, routineOf } from "@/rpg/companions/routine";
import { emptyMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// A gentle routine (Ministry Permits milestone 6, step 6.16; rpg-design 12.2).

const DAY = "2026-11-11";
const nextDay = (n) => dayKeyOf(dayNumber(DAY) + n);
const HOUR = { morning: 9, afternoon: 14, evening: 19, night: 23 };
const localAt = (day, hour) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour);
};
const id = "c00000001";
const fav = favouriteTime(id);
const off = ROUTINE_TIMES.find((time) => time !== fav);

function adopted() {
  const state = { ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } };
  const offer = dealOffer("device-a", 0)[0];
  return adopt(state, { offer, name: dealNames("device-a", offer)[0], id, today: DAY, seed: "device-a" });
}
// One quick feed on a day, at a time of day, on a device.
function fed(state, day, time, device = "a") {
  const entry = companionsOf(state)[0];
  const choice = kindOf(entry.kind).care.feed.find((c) => c.id !== lovedChoice(entry, "feed")).id;
  const out = care(state, { id, way: "feed", choice, today: day, now: localAt(day, HOUR[time]) });
  return handleFact(out.state, out.fact, { device, now: Date.parse(`${day}T12:00:00Z`) });
}
const points = (state) => trackOf(state.ledger, "bond", id).points;

describe("a gentle routine", () => {
  it("gives each companion a favourite time from its id, the same every time", () => {
    expect(ROUTINE_TIMES).toContain(fav);
    expect(favouriteTime(id)).toBe(fav);
    const all = new Set(Array.from({ length: 40 }, (_, i) => favouriteTime(`c${String(i).padStart(8, "0")}`)));
    expect(all.size).toBe(4);
  });

  it("adds one from the second day in a row in its time, two from the fourth, and nothing out of it", () => {
    let inTime = adopted();
    let outOfTime = adopted();
    const gained = [];
    for (let d = 0; d < 6; d++) {
      const before = points(inTime);
      inTime = fed(inTime, nextDay(d), fav);
      outOfTime = fed(outOfTime, nextDay(d), off);
      gained.push(points(inTime) - before);
    }
    const plain = 3; // a quick feed: 2 for the day, 1 for the way
    expect(gained).toEqual([plain, plain + ROUTINE_BONUS[0], plain + ROUTINE_BONUS[0], plain + ROUTINE_BONUS[0] + ROUTINE_BONUS[1], plain + 2, plain + 2]);
    expect(points(outOfTime)).toBe(6 * plain);
  });

  it("loses nothing on a missed day: the rhythm simply starts again", () => {
    let state = adopted();
    for (let d = 0; d < 4; d++) state = fed(state, nextDay(d), fav);
    const kept = points(state);
    state = fed(state, nextDay(5), fav); // a day missed
    expect(points(state)).toBe(kept + 3);
    expect(rhythmLevel(state.ledger, id, nextDay(5))).toBe(1);
    expect(rhythmLevel(state.ledger, id, nextDay(6))).toBe(2);
  });

  it("counts a day once across two devices", () => {
    let a = adopted();
    let b = adopted();
    a = fed(a, DAY, fav, "a");
    a = fed(a, nextDay(1), fav, "a");
    b = fed(b, nextDay(1), fav, "b");
    const both = { ...a, ledger: mergeLedgers(a.ledger, b.ledger) };
    expect(points(both)).toBe(points(a));
  });

  it("shows settled from the third day, and the page's line stays once earned", () => {
    let state = adopted();
    for (let d = 0; d < 3; d++) state = fed(state, nextDay(d), fav);
    expect(routineOf(state.ledger, id, nextDay(2), localAt(nextDay(2), HOUR[fav]))).toMatchObject({ settled: true, level: 3, inTime: true });
    expect(routineOf(state.ledger, id, nextDay(3), localAt(nextDay(3), HOUR[off])).settled).toBe(false);
    expect(everSettled(state.ledger, id)).toBe(true);
    expect(everSettled(adopted().ledger, id)).toBe(false);
  });

  it("files its rows only for a real companion and a level in range", () => {
    const rows = (rhythm) => rowsOf({ kind: "companion.cared", data: { companion: id, how: "feed", loved: false, when: fav, rhythm } }).map((r) => r.data.companion);
    expect(rows(2)).toEqual([id, `${id}:feed`, `${id}:rhythm:1`, `${id}:rhythm:2`]);
    expect(rows(99)).toHaveLength(2 + RHYTHM_MAX);
    expect(rows(-3)).toHaveLength(2);
    expect(rows("4")).toHaveLength(2);
    expect(routineData(adopted().ledger, id, DAY, localAt(DAY, HOUR[off]))).toEqual({ when: off });
  });

  it("never names the hour on screen", () => {
    const line = TRANSLATIONS.en.compRoutine;
    expect(lineProblems(line.replace("{name}", "Biscuit"))).toEqual([]);
    for (const word of ["morning", "afternoon", "evening", "night", "o'clock", "am", "pm"].map((w) => ` ${w} `)) expect(` ${line.toLowerCase().replace(/[.,]/g, "")} `).not.toContain(word);
    expect(CARE_WAYS).toContain("feed");
  });
});
