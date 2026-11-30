import { describe, expect, it } from "vitest";
import { ALL_HEARD, COWS, HIGH, LENGTH, LOW, VERSES, VERSE_LENGTH, deal, emptySong, heardBits, outcomeOf, step, verseAt } from "@/rpg/customs/song";
import { CUSTOMS, wayOf } from "@/rpg/customs/index";
import { HUM_SCALE, humStep } from "@/lib/sound";

// Milestone 3 step 3.8c (docs/design/m3b-customs.md 4): The Song for the Cows.

const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 11, 1) + i * 86400000).toISOString().slice(0, 10));
const DAY = days[0];

// Sing a recorded performance: [[seconds, pitch or null], ...] in tenths of a second.
function sing(dealt, plan) {
  let song = emptySong();
  for (const [secs, pitch] of plan) for (let i = 0; i < secs * 10; i++) song = step(dealt, song, { pitch, dt: 0.1 });
  return song;
}
const rest = (n) => [[n, null]];

describe("The Song for the Cows: tonight", () => {
  it("is the same verses and moods for everyone on a night; four nights in a row hear all eleven", () => {
    expect(deal(DAY)).toEqual(deal(DAY));
    for (let start = 0; start < 8; start++) {
      const bits = days.slice(start, start + 4).reduce((b, d) => heardBits(deal(d), b), 0);
      expect(bits).toBe(ALL_HEARD);
    }
    for (const d of days) {
      const dealt = deal(d);
      expect(new Set(dealt.verses).size).toBe(3);
      for (const v of dealt.verses) expect(v >= 0 && v < VERSES).toBe(true);
      for (const cow of COWS) expect(dealt.moods[cow]).toBeGreaterThanOrEqual(0.75);
      expect(dealt.earthrise).toBeGreaterThan(0);
      expect(dealt.earthrise).toBeLessThan(LENGTH);
    }
  });

  it("knows which verse is being sung", () => {
    expect(verseAt(0)).toEqual({ k: 0, through: 0 });
    expect(verseAt(VERSE_LENGTH * 1.5)).toEqual({ k: 1, through: 0.5 });
    expect(verseAt(LENGTH).k).toBe(2);
  });
});

describe("The Song for the Cows: the cows", () => {
  const dealt = deal(DAY);

  it("never walk away, whatever is sung", () => {
    let song = emptySong();
    let before = { ...song.cows };
    for (let i = 0; i < LENGTH * 10; i++) {
      const pitch = i % 37 < 20 ? (i % 11) / 10 : null;
      song = step(dealt, song, { pitch, dt: 0.1 });
      for (const cow of COWS) expect(song.cows[cow]).toBeGreaterThanOrEqual(before[cow]);
      before = { ...song.cows };
    }
  });

  it("each come for what they like: Buttercup high, Clover low, Primrose the quiet after singing", () => {
    const high = sing(dealt, [[8, 0.9]]);
    expect(high.cows.buttercup).toBeGreaterThan(high.cows.clover);
    const low = sing(dealt, [[8, 0.1]]);
    expect(low.cows.clover).toBeGreaterThan(low.cows.buttercup);
    const quiet = sing(dealt, [[3, 0.5], ...rest(3)]);
    const middle = sing(dealt, [[3, 0.5]]);
    expect(quiet.cows.primrose).toBeGreaterThan(middle.cows.primrose);
    // Silence alone, never having sung, brings nobody.
    expect(sing(dealt, rest(20)).cows).toEqual({ buttercup: 0, clover: 0, primrose: 0 });
  });

  it("stop for Earthrise, and singing does nothing while they watch", () => {
    const at = dealt.earthrise;
    let song = sing(dealt, [[Math.floor(at), 0.9]]);
    const watching = step(dealt, { ...song, t: at + 1 }, { pitch: 0.9, dt: 0.5 });
    expect(watching.cows).toEqual(song.cows);
  });
});

describe("The Song for the Cows: the seven outcomes", () => {
  const dealt = deal(DAY);
  const turns = (n) => Array.from({ length: n }, () => [[4, 0.95], [4, 0.05], [3, 0.5], [3, null]]).flat();

  it("names each from a recorded song, in order", () => {
    expect(outcomeOf(dealt, sing(dealt, rest(LENGTH)))).toBe("quiet");
    expect(outcomeOf(dealt, sing(dealt, [[LENGTH, HIGH + 0.2]]))).toBe("aria");
    expect(outcomeOf(dealt, sing(dealt, [[LENGTH, LOW - 0.2]]))).toBe("bassline");
    expect(outcomeOf(dealt, sing(dealt, Array.from({ length: 10 }, () => [[3, 0.5], [3, null]]).flat()))).toBe("interval");
    const all = sing(dealt, turns(5));
    const allIn = all.home.length === 3;
    expect(allIn).toBe(true);
    expect(["encore", "harmony"]).toContain(outcomeOf(dealt, all));
    // All in by the end of the second verse is an encore; later, harmony.
    expect(outcomeOf(dealt, { ...all, home: COWS.map((cow) => ({ cow, t: 30 })) })).toBe("encore");
    expect(outcomeOf(dealt, { ...all, home: COWS.map((cow, i) => ({ cow, t: 30 + i * 10 })) })).toBe("harmony");
  });

  it("gives The Whole Song once all eleven are heard, and only once", () => {
    const song = sing(dealt, rest(LENGTH));
    const others = ALL_HEARD & ~heardBits(dealt);
    expect(outcomeOf(dealt, song, { heardBefore: others })).toBe("wholeSong");
    expect(outcomeOf(dealt, song, { heardBefore: others, seen: ["wholeSong"] })).toBe("quiet");
    expect(outcomeOf(dealt, song, { heardBefore: 0 })).toBe("quiet");
  });

  it("says which way each went, and every one is in the registry", () => {
    for (const id of ["encore", "harmony", "wholeSong"]) expect(wayOf("lunar-dairy", id)).toBe("beautifully");
    for (const id of ["aria", "bassline", "interval", "quiet"]) expect(wayOf("lunar-dairy", id)).toBe("charmingly");
    expect(Object.keys(CUSTOMS["lunar-dairy"].outcomes)).toHaveLength(7);
  });
});

describe("The hum", () => {
  it("snaps every pitch to the five-note scale, low to high", () => {
    expect(humStep(0)).toBe(0);
    expect(humStep(1)).toBe(HUM_SCALE.length - 1);
    expect(humStep(-3)).toBe(0);
    expect(humStep(9)).toBe(HUM_SCALE.length - 1);
    expect(humStep("x")).toBe(0);
    for (let i = 1; i < HUM_SCALE.length; i++) expect(HUM_SCALE[i]).toBeGreaterThan(HUM_SCALE[i - 1]);
  });
});
