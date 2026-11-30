import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGAL_CONTACT, PRIVACY, TERMS } from "@/lib/legal";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const all = (page) => [page.title, page.lead, ...page.sections.flat()].join(" ");

describe("the small print", () => {
  it("says what the owner agreed: who, how old, which law, how to reach us", () => {
    // Run by the owner herself rather than funcool games (owner, 2026-11-16).
    expect(all(TERMS)).toContain("Samantha Bowling");
    expect(all(TERMS)).toContain("at least 13");
    expect(all(TERMS)).toContain("State of California");
    expect(all(PRIVACY)).toContain("13 and over");
    expect(all(PRIVACY)).toContain(LEGAL_CONTACT);
    expect(read("docs/terms-and-privacy.md")).toContain(LEGAL_CONTACT);
  });

  it("promises no ads only while ads are off by default", () => {
    expect(all(PRIVACY)).toContain("no ads");
    expect(read("src/lib/ads/flag.js")).toMatch(/env\.VITE_ADS \|\| "off"/);
  });

  it("says pacing is read only as totals for groups, never one person, and never from a guest", () => {
    const text = all(PRIVACY);
    expect(text).toContain("only as totals for groups of at least five signed-in players, never one person's record");
    expect(text).toContain("a guest's progress never leaves their device");
  });

  it("can be reached from Settings, with a page for each", () => {
    const sheet = read("src/components/game/SettingsSheet.jsx");
    for (const page of ["terms", "privacy"]) {
      expect(sheet).toContain(`"/${page}"`);
      expect(existsSync(new URL(`../src/routes/${page}.jsx`, import.meta.url))).toBe(true);
    }
  });

  it("uses no emoji", () => {
    expect(all(TERMS) + all(PRIVACY)).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
