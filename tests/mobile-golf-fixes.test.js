// The mobile sweep's Track A (planning doc mobile-sweep-work-plan): the pure parts of its fixes.
import { describe, expect, it } from "vitest";
import { createSignSettle } from "@/lib/sign-layout";
import { expressTo } from "@/lib/town-express";

const at = (x, y = 100) => [{ id: "building:post", x, y, visible: true }];

describe("the town's signs wait for the curtain and the camera (#6)", () => {
  it("stays hidden while the curtain covers the screen, however still the camera is", () => {
    const settle = createSignSettle();
    for (let t = 0; t < 5000; t += 16) expect(settle(at(50), t, true)).toBe(false);
  });

  it("shows once the labels have held still after the curtain went", () => {
    const settle = createSignSettle({ hold: 300 });
    let t = 0;
    // The camera still easing in: the sign moves every frame.
    for (let x = 0; x < 40; x += 2, t += 16) expect(settle(at(x), t, false)).toBe(false);
    const stopped = t;
    let shown = false;
    for (; t < 2000 && !shown; t += 16) shown = settle(at(40), t, false);
    expect(shown).toBe(true);
    expect(t - stopped).toBeGreaterThanOrEqual(300);
    // And stays shown when the camera moves later (a walk).
    expect(settle(at(400), t + 16, false)).toBe(true);
  });

  it("shows within the cap even if the camera never settles", () => {
    const settle = createSignSettle({ cap: 1000 });
    let shown = false;
    let t = 0;
    for (; t < 3000 && !shown; t += 16) shown = settle(at(t), t, false);
    expect(shown).toBe(true);
    expect(t).toBeLessThanOrEqual(1032);
  });
});

describe("going straight in (#14)", () => {
  it("skips the Garage's dialog, which is only a door to the Garage", () => {
    expect(expressTo("garage", { day: "2026-11-19" })).toBe("/garage");
  });

  it("skips the Pro Shop's only once it trades", () => {
    expect(expressTo("proshop", { day: "2026-11-19" })).toBeNull();
    expect(expressTo("proshop", { day: "2026-11-23" })).toBe("/shop");
  });

  it("keeps the dialog when something waits there, or for any other business", () => {
    expect(expressTo("garage", { day: "2026-11-19", scene: true })).toBeNull();
    expect(expressTo("garage", { day: "2026-11-19", waiting: true })).toBeNull();
    for (const id of ["records", "post", "clubhouse", "workshop", "gazette", "booth", "plot"]) expect(expressTo(id, { day: "2026-11-23" })).toBeNull();
  });
});

describe("the quarterly update schedule is told where players look (#18)", async () => {
  const { TRANSLATIONS } = await import("@/lib/strings");
  const { TERMS } = await import("@/lib/legal");
  const en = TRANSLATIONS.en;
  it("is at the Post Office, in Settings and in the Gazette, and says the same thing in each", () => {
    for (const key of ["updateScheduleLine", "updateScheduleSettings", "gazetteScheduleLine"]) {
      expect(en[key]).toMatch(/four times a year/);
      expect(en[key]).toMatch(/early in 2027/);
    }
  });
  it("is in the terms of play", () => {
    const section = TERMS.sections.find(([head]) => head === "How often the game is updated");
    expect(section?.[1]).toMatch(/four times a year/);
    expect(section?.[1]).toMatch(/early 2027/);
  });
});
