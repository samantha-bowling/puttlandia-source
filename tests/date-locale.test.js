import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dateLocale, LANGUAGES } from "@/lib/i18n";

// Milestone 5 final review, M5F-01: Decree's code ("putt") is not a locale tag, and Intl throws on it, so the show
// screens and the Rosette Board crashed for a Decree player. Dates are written through dateLocale(), never the
// player's language code.
const files = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.(js|jsx)$/.test(name) ? [path] : [];
});

describe("written dates", () => {
  it("dateLocale writes a date in every language", () => {
    for (const { code: lang } of LANGUAGES) {
      expect(() => new Date("2026-11-28T12:00:00Z").toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" })).not.toThrow();
    }
  });

  it("no date or number is written in the player's language code", () => {
    const bad = files("src").filter((path) => /toLocale\w*String\((\s*lang\s*[,)]|[^)]*:\s*lang\s*[,)])/.test(readFileSync(path, "utf8")) || /Intl\.\w+\(\s*lang\b/.test(readFileSync(path, "utf8")));
    expect(bad).toEqual([]);
  });
});
