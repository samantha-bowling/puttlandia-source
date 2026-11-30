import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { lookHash, lookOf, photoOf, portraitLooks, portraitSlug } from "@/rpg/portraits";
import MADE from "@/rpg/portraits.json";
import { portraitOf } from "@/design/scene";

// Speakers' own portraits (the owner, 2026-11-24, option A with face and build tweaks): rendered ahead of time by
// `npm run portraits`. A look changed without rendering again falls back to the stock photograph; this says so.
describe("speakers' own portraits", () => {
  const looks = portraitLooks();

  it("are rendered for everyone who speaks, from the look they have now (else run `npm run portraits`)", () => {
    expect(looks.length).toBeGreaterThan(15);
    for (const look of looks) {
      expect(MADE[look.slug], look.who).toBe(look.hash);
      expect(existsSync(`public/portraits/${look.slug}.webp`), look.slug).toBe(true);
      expect(photoOf(look.who)).toBe(`/portraits/${look.slug}.webp?v=${look.hash}`);
    }
    // Nothing listed that nobody uses.
    expect(Object.keys(MADE).sort()).toEqual(looks.map((l) => l.slug).sort());
  });

  it("tell apart the people who share a body (the owner's read-through, 2026-11-24)", () => {
    const pairs = [
      ["keeper:records", "local:pink-beak-atoll:tribunal-clerk", "local:fondant-hills:head-judge"],
      ["fold", "local:fondant-hills:bandmaster"],
      ["local:windmill-canton:west-miller", "local:pink-beak-atoll:kiosk-keeper"],
      ["local:windmill-canton:east-miller", "local:fondant-hills:tearoom-proprietor"],
      ["local:pink-beak-atoll:sandcastle-architect", "local:lunar-dairy:herd-singer"],
      ["keeper:gazette", "local:windmill-canton:stallholder"],
      ["keeper:clubhouse", "local:lunar-dairy:milkbar-keeper"],
    ];
    for (const group of pairs) {
      expect(new Set(group.map((who) => lookOf(who).body)).size, group.join()).toBe(1);
      expect(new Set(group.map((who) => lookHash(lookOf(who)))).size, group.join()).toBe(group.length);
    }
  });

  it("are none for the narrator, and know a look by its knobs in any order", () => {
    expect(photoOf("narrator")).toBeNull();
    expect(portraitSlug("local:pink-beak-atoll:kiosk-keeper")).toBe("local_pink-beak-atoll_kiosk-keeper");
    expect(lookHash({ body: "barista-505240", params: { a: 1, b: 2 } })).toBe(lookHash({ body: "barista-505240", params: { b: 2, a: 1 } }));
  });

  // Adversarial review (2026-11-24): a body id can come from a save; it never points the page anywhere else.
  it("take only the game's own portraits or a plain body id as a photograph", () => {
    expect(portraitOf("barista-505240")).toBe("https://polyfork.dev/files/barista-505240/renders/hero.png");
    expect(portraitOf("/portraits/fold.webp?v=abc")).toBe("/portraits/fold.webp?v=abc");
    for (const bad of ["https://evil.example/x.png", "//evil.example/x.png", "/api/admin", "../x", "a/b", "javascript:alert(1)", "x\"onerror=1", 5]) {
      expect(portraitOf(bad), String(bad)).toBeNull();
    }
  });
});
