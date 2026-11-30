import { describe, expect, it } from "vitest";
import { REST_AFTER, REST_IN, REST_OUT, SPEED_PULL, WAKE, pitchDrop, restStep, smooth, widthScale } from "@/game/overworld/drive-camera";
import { COOLDOWN, DWELL, createBorderWatch } from "@/game/overworld/border-watch";
import { signFor } from "@/lib/province-mottos";
import { allProvinces, worldState } from "@/lib/world";
import { TRANSLATIONS } from "@/lib/strings";

// Moment 12 (docs/cinema.md; owner, 2026-11-27, decision 8): the map camera at speed and at rest, and the roadside sign.

function run(state, seconds, options, dt = 1 / 60) {
  let s = state;
  for (let t = 0; t < seconds - 1e-9; t += dt) s = restStep(s, dt, options);
  return s;
}

describe("the map camera's numbers", () => {
  it("draws back 22% at top speed and tips 3 degrees lower", () => {
    expect(SPEED_PULL).toBe(0.22);
    expect(widthScale(1, 0)).toBeCloseTo(1.22);
    expect(widthScale(0, 0)).toBe(1);
    expect(pitchDrop(1)).toBe(3);
    expect(pitchDrop(0)).toBe(0);
  });

  it("eases out a further 8% after 4 s at rest, over 1.5 s", () => {
    expect([REST_AFTER, REST_OUT, REST_IN, WAKE]).toEqual([4, 0.08, 1.5, 0.4]);
    let s = run({ still: 0, rest: 0 }, 3.9, {});
    expect(s.rest).toBe(0);
    s = run(s, 0.85, {});
    expect(s.rest).toBeGreaterThan(0.3);
    expect(s.rest).toBeLessThan(0.7);
    s = run(s, 1, {});
    expect(s.rest).toBe(1);
    expect(widthScale(0, s.rest)).toBeCloseTo(1.08);
  });

  it("comes back in 0.4 s when anything stirs, and starts the wait again", () => {
    let s = run({ still: 0, rest: 0 }, 6, {});
    s = run(s, 0.2, { active: true });
    expect(s.rest).toBeGreaterThan(0.4);
    expect(s.rest).toBeLessThan(0.6);
    s = run(s, 0.25, { active: true });
    expect(s.rest).toBe(0);
    expect(s.still).toBe(0);
  });

  it("never rests under Calm camera", () => {
    expect(run({ still: 0, rest: 0 }, 10, { calm: true })).toEqual({ still: 0, rest: 0 });
  });

  it("eases smoothly", () => {
    expect(smooth(0)).toBe(0);
    expect(smooth(1)).toBe(1);
    expect(smooth(0.5)).toBeCloseTo(0.5);
    expect(smooth(-1)).toBe(0);
  });
});

describe("the border watch", () => {
  const open = (id) => ({ id, state: "open" });
  function drive(watch, steps) {
    const out = [];
    for (const [zone, at] of steps) {
      const said = watch.step(zone, at);
      if (said) out.push([said, at]);
    }
    return out;
  }

  it("never names the place the visit starts in", () => {
    const watch = createBorderWatch();
    expect(drive(watch, [[open("puttington"), 0], [open("puttington"), 2], [open("puttington"), 10]])).toEqual([]);
  });

  it("names a place after the car has been inside it 1.5 s, once", () => {
    expect(DWELL).toBe(1.5);
    const watch = createBorderWatch();
    const said = drive(watch, [[open("puttington"), 0], [open("fondant-hills"), 1], [open("fondant-hills"), 2.4], [open("fondant-hills"), 2.6], [open("fondant-hills"), 9]]);
    expect(said).toEqual([["fondant-hills", 2.6]]);
  });

  it("says nothing for wobbling along a border", () => {
    const watch = createBorderWatch();
    const steps = [[open("puttington"), 0]];
    for (let i = 1; i < 20; i++) steps.push([open(i % 2 ? "fondant-hills" : "puttington"), i * 0.5]);
    expect(drive(watch, steps)).toEqual([]);
  });

  it("not again for the same place within a minute", () => {
    expect(COOLDOWN).toBe(60);
    const watch = createBorderWatch();
    const said = drive(watch, [
      [open("puttington"), 0],
      [open("fondant-hills"), 1],
      [open("fondant-hills"), 3],
      [open("puttington"), 10],
      [open("puttington"), 12],
      [open("fondant-hills"), 20],
      [open("fondant-hills"), 23],
      [open("puttington"), 80],
      [open("fondant-hills"), 90],
      [open("fondant-hills"), 92],
    ]);
    expect(said).toEqual([["fondant-hills", 3], ["puttington", 12], ["fondant-hills", 92]]);
  });

  it("never names a locked block", () => {
    const watch = createBorderWatch();
    expect(drive(watch, [[open("puttington"), 0], [{ id: "upper-air", state: "locked" }, 1], [{ id: "upper-air", state: "locked" }, 5]])).toEqual([]);
  });

  it("starts again after a reset", () => {
    const watch = createBorderWatch();
    drive(watch, [[open("puttington"), 0]]);
    watch.reset();
    expect(drive(watch, [[open("lunar-dairy"), 100], [open("lunar-dairy"), 105]])).toEqual([]);
  });
});

describe("the roadside sign's words", () => {
  const en = TRANSLATIONS.en;
  const state = worldState({}, { now: new Date("2026-12-15T12:00:00Z") });

  it("names Puttington, the Welcome Gate and an open founding province, with a motto", () => {
    expect(signFor("puttington", state)).toMatchObject({ name: "Puttington", motto: en.signMotto_puttington });
    expect(signFor("border-crossing", state)).toMatchObject({ name: en.signWelcomeGate });
    const fondant = signFor("fondant-hills", state);
    expect(fondant.name).toBeTruthy();
    expect(fondant.motto).toBe(en.signMotto_fondant_hills);
    expect(fondant.band).toMatch(/^#/);
  });

  it("gives the live seasonal fair its season's motto, whatever the year in its id", () => {
    const fair = state.all.find((p) => p.kind === "season");
    expect(fair).toBeTruthy();
    expect(fair.id).toMatch(/-fair-\d{4}$/);
    expect(fair.state).toBe("open");
    expect(signFor(fair.id, state).motto).toBe(en[`signMotto_${fair.theme.id.replace(/-/g, "_")}`]);
    const summer = worldState({}, { now: new Date("2027-07-15T12:00:00Z") });
    const summerFair = summer.all.find((p) => p.kind === "season");
    expect(summerFair.theme.id).toBe("summer-fair");
    expect(signFor(summerFair.id, summer).motto).toBe(en.signMotto_summer_fair);
  });

  it("gives no sign for a locked province or an unknown place", () => {
    const locked = state.all.find((p) => p.state === "locked");
    if (locked) expect(signFor(locked.id, state)).toBeNull();
    expect(signFor("nowhere", state)).toBeNull();
    expect(signFor(null, state)).toBeNull();
  });

  it("has a motto for every built-in province, fair and approved arrival, in plain words", () => {
    const missing = [];
    for (const province of allProvinces({ now: new Date("2028-01-15") })) {
      const keys = [province.id, province.theme?.id].map((id) => `signMotto_${String(id).replace(/-/g, "_")}`);
      if (!keys.some((key) => en[key])) missing.push(province.id);
    }
    for (const fair of ["harvest-fair", "frost-fair", "blossom-fair", "summer-fair"]) if (!en[`signMotto_${fair.replace(/-/g, "_")}`]) missing.push(fair);
    expect(missing).toEqual([]);
    for (const [key, words] of Object.entries(en)) {
      if (!key.startsWith("signMotto_")) continue;
      expect(words.length).toBeLessThanOrEqual(48);
      expect(words).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    }
  });
});
