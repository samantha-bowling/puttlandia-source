import { describe, expect, it } from "vitest";
import { ACE_TIMING } from "@/lib/ace";
import { FANFARE_BEATS, FANFARE_KINDS, FANFARE_PEAK, fanfareLength, fanfarePlan, renderFanfare } from "@/lib/fanfare";

// The hole's own music (src/lib/fanfare.js): the chip fanfare for any ball sunk, and timed to an ace's parade.

describe("the chip fanfare", () => {
  const rate = 22050;

  it("keeps time with the parades: the stamp lands on the Ministry's stamp", () => {
    for (const kind of ["full", "short", "champion"]) {
      expect(FANFARE_BEATS[kind]).toEqual({ pop: ACE_TIMING[kind].pop, cheer: ACE_TIMING[kind].cheer, stamp: ACE_TIMING[kind].stamp });
      const plan = fanfarePlan(kind);
      expect(plan.pickup).toBe(ACE_TIMING[kind].pop);
      expect(plan.tune).toBe(ACE_TIMING[kind].cheer);
      expect(plan.stamp).toBe(ACE_TIMING[kind].stamp);
    }
  });

  it("fits its tune between the cheer and the stamp, the short parade's too", () => {
    expect(fanfarePlan("full").stamp - fanfarePlan("full").tune).toBeGreaterThanOrEqual(1.92);
    expect(fanfarePlan("short").stamp - fanfarePlan("short").tune).toBeGreaterThanOrEqual(0.16 * 5);
  });

  it("is the same every time, rings for its length, has headroom and nothing broken", () => {
    for (const kind of FANFARE_KINDS) {
      const once = renderFanfare(kind, rate);
      expect(once.length, kind).toBe(Math.round(rate * fanfareLength(kind)));
      const again = renderFanfare(kind, rate);
      for (let i = 0; i < once.length; i += 503) expect(again[i]).toBe(once[i]);
      let peak = 0;
      let energy = 0;
      for (const x of once) {
        expect(Number.isFinite(x)).toBe(true);
        peak = Math.max(peak, Math.abs(x));
        energy += x * x;
      }
      expect(peak, kind).toBeCloseTo(FANFARE_PEAK[kind], 5);
      expect(Math.sqrt(energy / once.length), kind).toBeGreaterThan(0.02);
      expect(Math.abs(once[once.length - 1]), kind).toBeLessThan(0.01);
    }
  });

  it("refuses a kind it does not have", () => {
    expect(() => renderFanfare("kazoo", rate)).toThrow();
  });
});

// Which sound a sunk ball makes (owner, 2026-11-16): the fanfare for an ace only; the bright chime aces used to have
// for par or better; the plain chime over par.
describe("the cup's sounds", () => {
  it("are chosen in the engine as the owner asked", async () => {
    const { readFileSync } = await import("node:fs");
    const engine = readFileSync(new URL("../src/game/engine.js", import.meta.url), "utf8");
    expect(engine).toContain("soundFX.playHoleIn(isAce || card <= hole.par);");
    expect(engine).not.toMatch(/playHoleMusic\("bogey"\)/);
    expect(engine).toMatch(/else if \(isAce\) soundFX\.playHoleMusic\("holed"\);/);
  });
});
