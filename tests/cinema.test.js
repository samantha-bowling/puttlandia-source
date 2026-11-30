import { beforeEach, describe, expect, it } from "vitest";
import { MOMENTS, STORAGE_KEY, SUBJECT_LIMIT, cleanSeen, createStage, due, forgetCinema, hasSeen, markSeen, momentOf, playStyle, stageFor } from "@/lib/cinema";
import { EASES, createShot } from "@/game/shot";
import { MOMENT_SOUND_KINDS } from "@/lib/sound";

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

const A = { eye: { x: 0, y: 10, z: 10 }, look: { x: 0, y: 0, z: 0 }, fov: 50 };
const B = { eye: { x: 10, y: 2, z: 0 }, look: { x: 1, y: 0, z: 1 }, fov: 30 };

describe("the moments", () => {
  it("are listed once each, with a calm rule", () => {
    const ids = MOMENTS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MOMENTS) {
      expect(["cut", "skip"]).toContain(m.calm);
      expect(m.seconds).toBeGreaterThanOrEqual(0);
    }
  });

  it("keep their ids (they are stored on devices)", () => {
    // Append only: a new moment goes at the end of this list too.
    expect(MOMENTS.map((m) => m.id)).toEqual(["lipout", "replay", "ghost", "birdie", "pipe-exit", "establish", "photo", "chapter-close", "stakes", "hole-card", "unveil", "border", "ace"]);
  });

  it("play in full, or as Calm camera says", () => {
    expect(playStyle("lipout")).toBe("full");
    expect(playStyle("lipout", { reducedMotion: true })).toBe("cut");
    expect(playStyle("pipe-exit", { reducedMotion: true })).toBe("skip");
    expect(() => momentOf("nope")).toThrow();
  });
});

describe("the stage", () => {
  it("holds one moment at a time", () => {
    const stage = createStage();
    const seen = [];
    stage.subscribe((id) => seen.push(id));
    const release = stage.claim("birdie");
    expect(release).toBeTypeOf("function");
    expect(stage.claim("lipout")).toBeNull();
    expect(stage.playing).toBe("birdie");
    release();
    release();
    expect(stage.playing).toBeNull();
    expect(stage.claim("lipout")).toBeTypeOf("function");
    expect(seen).toEqual(["birdie", null, "lipout"]);
  });

  it("is one per screen, shared by everything on it", () => {
    expect(stageFor("play")).toBe(stageFor("play"));
    expect(stageFor("play")).not.toBe(stageFor("town"));
    const release = stageFor("play").claim("ace");
    expect(stageFor("play").claim("stakes")).toBeNull();
    release();
  });
});

describe("once-only moments", () => {
  beforeEach(() => {
    globalThis.window = { localStorage: fakeStorage() };
    forgetCinema();
  });

  it("are shown once per subject", () => {
    expect(due("establish", "fondant-hills")).toBe(true);
    expect(markSeen("establish", "fondant-hills")).toBe(true);
    expect(due("establish", "fondant-hills")).toBe(false);
    expect(due("establish", "windmill-canton")).toBe(true);
    expect(hasSeen("establish", "fondant-hills")).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toEqual({ establish: ["fondant-hills"] });
  });

  it("never note a moment that plays every time, or a subject that is not an id", () => {
    expect(markSeen("birdie", "x")).toBe(false);
    expect(due("birdie", "x")).toBe(true);
    expect(markSeen("unveil", "<b>")).toBe(false);
    expect(markSeen("unveil", "")).toBe(false);
    expect(markSeen("unveil", undefined)).toBe(false);
    expect(markSeen("unveil", null)).toBe(false);
  });

  it("follow another tab's sign-out (nothing is kept in memory)", () => {
    markSeen("establish", "fondant-hills");
    window.localStorage.removeItem(STORAGE_KEY);
    markSeen("establish", "windmill-canton");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toEqual({ establish: ["windmill-canton"] });
  });

  it("clean what is stored, and keep only the newest", () => {
    expect(cleanSeen(null)).toEqual({});
    expect(cleanSeen([1])).toEqual({});
    expect(cleanSeen({ birdie: ["a"], establish: ["a", "a", 3, "b c", "b"], nope: ["x"] })).toEqual({ establish: ["a", "b"] });
    for (let i = 0; i < SUBJECT_LIMIT + 5; i++) markSeen("establish", `d${i}`);
    expect(hasSeen("establish", "d0")).toBe(false);
    expect(hasSeen("establish", `d${SUBJECT_LIMIT + 4}`)).toBe(true);
  });

  it("survive a broken store", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    expect(due("unveil", "statue")).toBe(true);
    window.localStorage.setItem = () => {
      throw new Error("full");
    };
    expect(markSeen("unveil", "statue")).toBe(true);
  });
});

describe("a shot", () => {
  it("moves from one pose to the other, then holds", () => {
    const shot = createShot({ from: A, to: B, seconds: 1, hold: 0.5 });
    expect(shot.sample(0).eye).toEqual(A.eye);
    const mid = shot.sample(0.5);
    expect(mid.eye.x).toBeCloseTo(5);
    expect(mid.fov).toBeCloseTo(40);
    expect(shot.done).toBe(false);
    expect(shot.sample(0.5).eye).toEqual(B.eye);
    expect(shot.done).toBe(false);
    shot.sample(0.5);
    expect(shot.done).toBe(true);
    expect(shot.sample(10).eye).toEqual(B.eye);
  });

  it("is a cut under Calm camera", () => {
    const shot = createShot({ from: A, to: B, seconds: 3, hold: 0.25, calm: true });
    expect(shot.sample(0).eye).toEqual(B.eye);
    expect(shot.seconds).toBe(0.25);
  });

  it("can be skipped, and can curve through a pose", () => {
    const via = { eye: { x: 0, y: 30, z: 0 }, look: { x: 0, y: 0, z: 0 } };
    const shot = createShot({ from: A, to: B, via, seconds: 2, ease: "linear" });
    expect(shot.sample(1).eye.y).toBeGreaterThan(10);
    expect(shot.skip().eye).toEqual(B.eye);
    expect(shot.done).toBe(true);
  });

  it("refuses a pose that is not one", () => {
    expect(() => createShot({ from: A, to: { eye: B.eye } })).toThrow();
    expect(() => createShot({ from: A, to: B, ease: "wobble" })).toThrow();
  });

  it("eases from 0 to 1", () => {
    for (const ease of Object.values(EASES)) {
      expect(ease(0)).toBeCloseTo(0);
      expect(ease(1)).toBeCloseTo(1);
    }
  });
});

describe("the moments' sounds", () => {
  it("keep their kinds", () => {
    expect(MOMENT_SOUND_KINDS).toEqual(["groan", "claps", "stakes", "card", "arrive", "swish", "catch", "rare"]);
  });
});
