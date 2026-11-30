import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { TRANSLATIONS } from "@/lib/strings";
import { DAILY_SOURCES, SHOW_PAY } from "@/economy/sources";
import { FACT_KINDS } from "@/lib/facts";
import { FINISH_DESIGNS } from "@/economy/finish";
import { SHOW_PRIZES, showPrizeFor } from "@/economy/prizes";
import { hasDecalArt } from "@/lib/decal-art";
import { decalById } from "@/lib/cosmetics";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { emptySave, playerView, withDayClaims } from "@/lib/save";
import { allShopPieces } from "@/economy/shop";
import { CARS } from "@/lib/garage";
import { claimedCoins } from "@/economy/wallet";
import { rowsOf } from "@/rpg/runtime";
import { TRACKS } from "@/rpg/tracks";
import { temperamentOf } from "@/people/temperament";
import {
  ROSETTES,
  SHOW_CLAIMS,
  bestOf,
  claimsFor,
  colourOf,
  entryNumber,
  entryOf,
  judge,
  judgesOf,
  markOf,
  nextShow,
  noticeOn,
  remarkKey,
  rivalEntry,
  rivalResult,
  rosetteFor,
  showOn,
  showWeekend,
  tasteKey,
  tasteOf,
  withShown,
  sheetOf,
  tipKey,
  specialOf,
  specialWon,
  plaquesOf,
  askOf,
  SPECIAL_FAMILIES,
  FACTORY_FAMILY,
  OWNER_ASKS,
} from "@/rpg/pastimes/show";

const en = TRANSLATIONS.en;
const ALL = { paint: true, finish: true };
const NOV = showWeekend("2026-11");

describe("when the show is", () => {
  it("is the last Saturday and Sunday of the month that both fall in it", () => {
    expect(NOV).toEqual({ month: "2026-11", sat: "2026-11-28", sun: "2026-11-29" });
    // January 2027 ends on a Sunday the 31st: the 30th and 31st.
    expect(showWeekend("2027-01")).toMatchObject({ sat: "2027-01-30", sun: "2027-01-31" });
    // October 2026 ends on a Saturday the 31st: its Sunday is November's, so the weekend before.
    expect(showWeekend("2026-10")).toMatchObject({ sat: "2026-10-24", sun: "2026-10-25" });
    for (let m = 1; m <= 12; m++) {
      const show = showWeekend(`2027-${String(m).padStart(2, "0")}`);
      const d = Number(show.sat.slice(8));
      // Never the 1st (a new province) nor the 8th to the 15th (the ballot).
      expect(d).toBeGreaterThan(15);
      expect(show.sun.slice(0, 7)).toBe(show.month);
    }
  });

  it("is on only those two days, with the notice from the Monday before", () => {
    expect(showOn("2026-11-28")).toEqual(NOV);
    expect(showOn("2026-11-29")).toEqual(NOV);
    expect(showOn("2026-11-27")).toBeNull();
    expect(showOn("2026-11-30")).toBeNull();
    expect(noticeOn("2026-11-22")).toBeNull();
    expect(noticeOn("2026-11-23")).toEqual(NOV);
    expect(nextShow("2026-11-18")).toEqual(NOV);
    expect(nextShow("2026-11-30").month).toBe("2026-12");
  });
});

describe("the judges", () => {
  it("are three Puttington townsfolk of different temperaments, the same for everyone", () => {
    for (const month of ["2026-11", "2026-12", "2027-01", "2027-02"]) {
      const judges = judgesOf(month);
      expect(judges).toEqual(judgesOf(month));
      expect(judges).toHaveLength(3);
      for (const j of judges) {
        expect(j.person).toMatch(/^(keeper|walker):/);
        expect(j.temperament).toBe(temperamentOf(j.person));
      }
      expect(new Set(judges.map((j) => j.temperament)).size).toBe(3);
    }
  });

  it("number the entry the same all month", () => {
    expect(entryNumber("2026-11", "a")).toBe(entryNumber("2026-11", "a"));
    expect(entryNumber("2026-11", "a")).not.toBe(13);
  });
});

describe("the taste (7.4)", () => {
  const quietPaint = { kind: "paint", color: "#9AA7B0" };
  const loudPaint = { kind: "paint", color: "#E8173A" };
  const brightPaint = { kind: "paint", color: "#7FD3F2" };
  it("reads a tone and a family from any colour", () => {
    expect(colourOf("#1F1B4D").family).toBe("ink");
    expect(colourOf("#FFFFFF").family).toBe("white");
    expect(colourOf("#E8173A")).toEqual({ tone: "loud", family: "warm" });
    expect(tasteOf(quietPaint).tone).toBe("quiet");
    expect(tasteOf(brightPaint).tone).toBe("bright");
    expect(tasteOf({ kind: "decal", design: "flames" })).toEqual({ tone: "loud", family: "warm" });
    expect(tasteOf({ kind: "trim", design: "whitewalls" })).toEqual({ tone: "quiet", family: "white" });
    expect(tasteOf(null)).toBeNull();
  });

  it("marks by temperament, 0 to 2, never by how they feel about you", () => {
    const e = (o) => entryOf({ car: "hatchback", open: ALL, ...o });
    expect(markOf("proper", e({ waxed: true, trim: { kind: "trim", design: "whitewalls" } }))).toBe(2);
    expect(markOf("proper", e({}))).toBe(0);
    expect(markOf("mischief", e({ paint: loudPaint, decal: { kind: "decal", design: "seven" } }))).toBe(2);
    expect(markOf("sunny", e({ companion: true, paint: brightPaint }))).toBe(2);
    expect(markOf("shy", e({ paint: quietPaint }))).toBe(2);
    expect(markOf("shy", e({ paint: quietPaint, decal: { kind: "decal", design: "flames" } }))).toBe(1);
    // Prickly: all one family and waxed, or nothing.
    const ink = { paint: { kind: "paint", color: "#1F1B4D" }, decal: { kind: "decal", design: "pinstripe" }, trim: { kind: "trim", design: "mud-flaps" } };
    expect(markOf("prickly", e({ ...ink, waxed: true }))).toBe(2);
    expect(markOf("prickly", e({ ...ink }))).toBe(0);
  });

  it("asks only for what is on sale: wax and the companion before the paint counter, 7.4's 'before' column before decals", () => {
    const early = entryOf({ car: "hatchback", waxed: true, companion: true, open: {} });
    for (const t of ["proper", "mischief", "sunny", "shy", "prickly"]) expect(markOf(t, early)).toBe(2);
    const paintOnly = { paint: true, finish: false };
    expect(markOf("prickly", entryOf({ car: "hatchback", waxed: true, open: paintOnly }))).toBe(2);
    expect(markOf("mischief", entryOf({ car: "hatchback", paint: { color: "#9AA7B0" }, open: paintOnly }))).toBe(1);
  });

  it("counts the convertible's finish double, to at most 2", () => {
    const e = entryOf({ car: "convertible", waxed: true, open: ALL });
    expect(markOf("proper", e)).toBe(2);
    expect(markOf("proper", { ...e, car: "hatchback" })).toBe(1);
  });
});

describe("the rosette and the pay", () => {
  it("everyone gets one", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(rosetteFor)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    expect(ROSETTES).toEqual(["hc", "second", "first", "best"]);
  });

  it("pays by rosette through four day claims on the Saturday, a better one only the difference", () => {
    expect(SHOW_PAY).toEqual([100, 175, 250, 300]);
    const first = claimsFor(NOV, 2);
    expect(first.map(([s]) => s)).toEqual(["show_0", "show_1", "show_2"]);
    expect(first.every(([, day]) => day === "2026-11-28")).toBe(true);
    expect(first.reduce((n, [, , c]) => n + c, 0)).toBe(250);
    expect(claimsFor(NOV, 3).reduce((n, [, , c]) => n + c, 0)).toBe(300);
    for (const [source, , coins] of claimsFor(NOV, 3)) expect(DAILY_SOURCES[source].most).toBe(coins);
    expect(SHOW_CLAIMS.every((id) => DAILY_SOURCES[id])).toBe(true);
  });

  it("keeps the month's best in the shipped show field, and joins two devices to the better", () => {
    let state = { ...emptyMinistry(), optIn: "accepted" };
    state = withShown(state, { show: NOV, day: "2026-11-28", rosette: 1 });
    state = withShown(state, { show: NOV, day: "2026-11-29", rosette: 0 });
    expect(bestOf(state, "2026-11")).toEqual({ best: 1, at: "2026-11-28" });
    state = withShown(state, { show: NOV, day: "2026-11-29", rosette: 3 });
    expect(bestOf(state, "2026-11")).toEqual({ best: 3, at: "2026-11-29" });
    const other = withShown({ ...emptyMinistry(), optIn: "accepted" }, { show: NOV, day: "2026-11-28", rosette: 2 });
    const joined = mergeMinistry(sanitizeMinistry(state), sanitizeMinistry(other));
    expect(joined.show["2026-11"]).toEqual({ best: 3, at: "2026-11-29" });
  });
});

describe("a presentation", () => {
  it("is judged by the three with a remark for each, by Regard", () => {
    const judges = judgesOf("2026-11");
    const out = judge(judges, entryOf({ car: "hatchback", waxed: true, companion: true, open: {} }));
    expect(out.marks).toHaveLength(3);
    expect(out.sum).toBe(6);
    expect(out.rosette).toBe(3);
    for (const j of judges) for (const m of [0, 1, 2]) for (const band of ["warm", "neutral", "cool"]) expect(en[remarkKey(j.temperament, m, band)], remarkKey(j.temperament, m, band)).toBeTruthy();
  });

  it("files a judge's mark under them only for 1 or more, and warms them once a day", () => {
    expect(FACT_KINDS.find((k) => k.id === "show.judged")).toMatchObject({ subject: "person" });
    const fact = (person, mark) => ({ kind: "show.judged", data: { person, mark } });
    expect(rowsOf(fact("keeper:clubhouse", 2))).toHaveLength(1);
    expect(rowsOf(fact("keeper:clubhouse", 0))).toEqual([]);
    expect(rowsOf(fact("local:x:y", 2))).toEqual([]);
    expect(TRACKS.friendship.feeds.some((f) => f.kind === "show.judged" && f.by === "days")).toBe(true);
  });

  it("is the day's match with a rival, by rosette, the rival's entry the same for everyone", () => {
    const judges = judgesOf("2026-11");
    const a = rivalEntry("walker:magician", NOV, judges);
    expect(a).toEqual(rivalEntry("walker:magician", NOV, judges));
    expect(a.car).not.toBe("school-bus");
    expect(rivalResult(2, 1)).toBe("won");
    expect(rivalResult(1, 1)).toBe("halved");
    expect(rivalResult(0, 3)).toBe("lost");
    // A rival's show match is filed (the Magician may be a rival); a kind no match has is not.
    expect(rowsOf({ kind: "rival.played", data: { person: "walker:magician", kind: "show", result: "won" } })).toHaveLength(1);
    expect(rowsOf({ kind: "rival.played", data: { person: "walker:magician", kind: "zucchini", result: "won" } })).toEqual([]);
  });

  it("judges a rival by what is on sale that day, as it judges you (review S-01)", () => {
    const judges = judgesOf("2026-11");
    const early = rivalEntry("walker:magician", NOV, judges, {});
    expect(early.colour).toBeNull();
    expect(early.decal).toBeNull();
    const all = rivalEntry("walker:magician", NOV, judges, ALL);
    expect(all.colour).toMatch(/^#/);
    expect(all.car).toBe(early.car);
  });
});

describe("the prize decals", () => {
  afterEach(() => vi.useRealTimers());
  it("are appended to the vetted designs, drawn, and never sold", () => {
    for (const piece of SHOW_PRIZES) {
      const design = FINISH_DESIGNS.find((d) => d.id === piece.design);
      expect(design?.source).toBe("show");
      expect(hasDecalArt(piece.design)).toBe(true);
      expect(decalById(piece.id)).toEqual(piece);
      expect(piece.id).toMatch(/^[a-z][a-z0-9-]{1,39}$/);
    }
    expect(showPrizeFor("2026-11").name).toBe("The Bandstand");
    expect(showPrizeFor("2030-01")).toBeNull();
  });

  it("are held once the month's First Prize claim is filed, and count as owned, so they can go on the car (review S-07)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T15:00:00Z"));
    const piece = showPrizeFor("2026-11");
    const save = emptySave();
    expect(playerView(save).won).toEqual([]);
    // Second Prize only: not yet.
    const second = withDayClaims(save, claimsFor(NOV, 1)).save;
    expect(playerView(second).won).toEqual([]);
    const first = withDayClaims(second, claimsFor(NOV, 2)).save;
    expect(playerView(first).won).toEqual([piece.id]);
    expect(playerView(first).unlocked_cosmetics).toContain(piece.id);
    // December's is not held by November's claim.
    expect(playerView(first).won).not.toContain(showPrizeFor("2026-12").id);
  });

  it("pays only on the show's Saturday, however a save is written (review S-03)", () => {
    let save = emptySave();
    save = withDayClaims(save, claimsFor(NOV, 3)).save;
    expect(claimedCoins(save, "2026-12-01")).toBe(300);
    // The same four claims on every other day of the month count for nothing.
    for (let d = 1; d <= 30; d++) {
      const day = `2026-11-${String(d).padStart(2, "0")}`;
      if (day !== NOV.sat) save = withDayClaims(save, claimsFor({ ...NOV, sat: day }, 3)).save;
    }
    expect(claimedCoins(save, "2026-12-01")).toBe(300);
  });
});

describe("the shop's paints, as the judges see them (review S-02)", () => {
  it("are loud, bright and quiet among them, so every taste can be met", () => {
    const tones = new Set(allShopPieces().filter((p) => p.kind === "paint").map((p) => tasteOf(p).tone));
    expect([...tones].sort()).toEqual(["bright", "loud", "quiet"]);
    expect(tasteOf({ kind: "paint", color: "#78350F" }).tone).toBe("quiet");
    expect(tasteOf({ kind: "paint", color: "#FFF7ED" }).family).toBe("white");
    expect(tasteOf({ kind: "paint", color: "#FDE047" }).tone).toBe("bright");
  });
});

describe("the words", () => {
  it("has every taste line, no emoji, nothing left out", () => {
    for (const t of ["proper", "mischief", "sunny", "shy", "prickly"]) for (const open of [{ paint: true }, ALL, {}]) expect(en[tasteKey(t, open)]).toBeTruthy();
    const keys = Object.keys(en).filter((k) => k.startsWith("show"));
    for (const k of keys) expect(en[k]).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("never touches a ball, a hole or the generator", () => {
    for (const file of ["src/rpg/pastimes/show.js", "src/rpg/ui/Show.jsx"]) expect(readFileSync(file, "utf8")).not.toMatch(/@\/game\/(engine|physics|generator|hole)/);
  });
});

describe("the show as a real show (owner, 2026-11-18)", () => {
  const TEMPS = ["proper", "mischief", "sunny", "shy", "prickly"];
  const COLS = [{}, { paint: true }, ALL];
  const pieces = [null, { kind: "paint", color: "#E8173A" }, { kind: "paint", color: "#9AA7B0" }, { kind: "paint", color: "#FDE047" }];
  const decals = [null, { kind: "decal", design: "seven" }, { kind: "decal", design: "pinstripe" }];
  it("writes each judge's sheet from the same entry as the mark: every tick earns, every cross does not", () => {
    for (const t of TEMPS)
      for (const open of COLS)
        for (const paint of pieces)
          for (const decal of decals)
            for (const waxed of [false, true])
              for (const companion of [false, true]) {
                const e = entryOf({ car: "hatchback", paint, decal, trim: { kind: "trim", design: "mud-flaps" }, waxed, companion, open });
                const lines = sheetOf(t, e, { paint: "P", decal: "D", trim: "T", companion: "C" });
                const ticks = lines.filter((l) => l.ok).length;
                const mark = markOf(t, e);
                if (t === "prickly" && open.paint) expect(mark, JSON.stringify({ t, open })).toBe(ticks === lines.length ? 2 : 0);
                else expect(mark, JSON.stringify({ t, open, paint, decal, waxed, companion })).toBe(Math.min(2, ticks));
                for (const l of lines) {
                  expect(en[l.look], l.look).toBeTruthy();
                  if (l.found.key) expect(en[l.found.key], l.found.key).toBeTruthy();
                  if (l.found.tone) expect(en[l.found.tone], l.found.tone).toBeTruthy();
                  for (const f of l.found.families || []) expect(en[f], f).toBeTruthy();
                }
              }
  });

  it("says on the sheet when the convertible counted double, so a cross under Excellent reads true (review T-02)", () => {
    const trims = [null, { kind: "trim", design: "whitewalls" }, { kind: "trim", design: "mud-flaps" }];
    for (const t of TEMPS)
      for (const open of COLS)
        for (const paint of pieces)
          for (const decal of decals)
            for (const trim of trims)
              for (const waxed of [false, true]) {
                const e = entryOf({ car: "convertible", paint, decal, trim, waxed, companion: true, open });
                const lines = sheetOf(t, e, {});
                const mark = markOf(t, e);
                const own = lines.filter((l) => l.look !== "showLook_convertible");
                const ticks = own.filter((l) => l.ok).length;
                if (!(t === "prickly" && open.paint)) expect(mark).toBe(Math.min(2, ticks * 2));
                expect(lines.some((l) => l.look === "showLook_convertible")).toBe(mark === 2 && ticks > 0);
              }
    // A one-colour car, all of a piece, for the prickly judge.
    const ink = entryOf({ car: "hatchback", paint: { kind: "paint", color: "#1F1B4D" }, decal: { kind: "decal", design: "pinstripe" }, trim: { kind: "trim", design: "mud-flaps" }, waxed: true, open: ALL });
    expect(sheetOf("prickly", ink).every((l) => l.ok)).toBe(true);
    expect(markOf("prickly", ink)).toBe(2);
  });

  it("has a tip for every judge, in every column", () => {
    for (const t of TEMPS) for (const open of COLS) expect(en[tipKey(t, open)], tipKey(t, open)).toBeTruthy();
  });

  it("deals the month's special award, the same for everyone, won by its colour and a wax", () => {
    expect(specialOf("2026-11")).toBe(specialOf("2026-11"));
    for (const f of SPECIAL_FAMILIES) expect(en[`showSpecial_${f}`]).toBeTruthy();
    const fam = specialOf("2026-11");
    const colours = { warm: "#DC2626", yellow: "#FDE047", garden: "#4ADE80", canton: "#2A3F8F", pink: "#F48FB1", white: "#FFFFFF", ink: "#1F1B4D", chrome: "#9AA0AE" };
    const painted = entryOf({ car: "hatchback", paint: { kind: "paint", color: colours[fam] }, waxed: true, open: ALL });
    expect(painted.paint.family).toBe(fam);
    expect(specialWon("2026-11", painted)).toBe(true);
    expect(specialWon("2026-11", { ...painted, waxed: false })).toBe(false);
    // Factory colours count by each car's own family (review T-03): a two-tone never wins on them.
    const byFactory = Object.entries(FACTORY_FAMILY).find(([, f]) => f === fam);
    if (byFactory) expect(specialWon("2026-11", entryOf({ car: byFactory[0], waxed: true, open: ALL }))).toBe(true);
    expect(specialWon("2026-11", entryOf({ car: "camper", waxed: true, open: ALL }))).toBe(false);
    // Not before the paint counter opens, when the programme does not announce it (review T-10).
    expect(specialWon("2026-11", { ...painted, open: { paint: false, finish: false } })).toBe(false);
    for (const car of CARS) expect(Object.hasOwn(FACTORY_FAMILY, car.id), car.id).toBe(true);
  });

  it("hangs a dash plaque for every month entered, from the shipped record, newest first", () => {
    let state = { ...emptyMinistry(), optIn: "accepted" };
    expect(plaquesOf(state)).toEqual([]);
    state = withShown(state, { show: NOV, day: "2026-11-28", rosette: 1 });
    state = withShown(state, { show: showWeekend("2026-12"), day: "2026-12-26", rosette: 0 });
    expect(plaquesOf(state)).toEqual([{ month: "2026-12", best: 0 }, { month: "2026-11", best: 1 }]);
  });

  it("asks the owner one thing a walk-round, by one judge, from a short list", () => {
    for (let n = 0; n < 10; n++) {
      const a = askOf("2026-11", n);
      expect([0, 1, 2]).toContain(a.judge);
      expect(en[a.key]).toBeTruthy();
      expect(OWNER_ASKS.map((x) => x.key)).toContain(a.key);
    }
  });
});

describe("the Show tab's plaque board (UI pass round 4)", () => {
  it("shows the plaques won, then the coming months engraved, to fill a row of three", async () => {
    const { boardMonths } = await import("@/rpg/ui/Show");
    expect(boardMonths([], "2026-11")).toEqual([
      { month: "2026-11", won: false },
      { month: "2026-12", won: false },
      { month: "2027-01", won: false },
    ]);
    expect(boardMonths(["2026-10"], "2026-11").map((m) => m.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(boardMonths(["2026-10", "2026-11"], "2026-11").map((m) => [m.month, m.won])).toEqual([["2026-10", true], ["2026-11", true], ["2026-12", false]]);
    // A full row won: the next row starts with the next show.
    expect(boardMonths(["2026-10", "2026-11", "2026-12"], "2027-01").length).toBe(6);
    expect(boardMonths(["2026-12"], null)).toEqual([{ month: "2026-12", won: true }]);
  });
});
