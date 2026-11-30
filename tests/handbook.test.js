// The Visitor's Handbook and the credits (src/lib/handbook.js): every word is a string, every plate is a file of the
// size it says, and what waits for something (the shop, Ministry Permits) stays out until it holds.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHAPTERS, CREDITS, PLATES, TOUR_URL, chaptersFor, holds } from "@/lib/handbook";
import { TRANSLATIONS } from "@/lib/strings";
import { SHOP_OPENS } from "@/economy/config";

const en = TRANSLATIONS.en;
const file = (src) => new URL(`../public${src}`, import.meta.url);

// The width and height of a WebP, read from its header (VP8, VP8L or VP8X).
function webpSize(buffer) {
  const kind = buffer.toString("ascii", 12, 16);
  if (kind === "VP8 ") return { w: buffer.readUInt16LE(26) & 0x3fff, h: buffer.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (kind === "VP8X") return { w: 1 + buffer.readUIntLE(24, 3), h: 1 + buffer.readUIntLE(27, 3) };
  return null;
}

describe("the handbook", () => {
  it("has every word it names", () => {
    const keys = [
      ...CHAPTERS.flatMap((c) => [c.title, ...c.lines.map((line) => (typeof line === "string" ? line : line.key))].filter(Boolean)),
      ...Object.values(PLATES).flatMap((p) => [p.alt, p.caption]),
      ...CREDITS.flatMap((row) => [row.role, row.nameKey].filter(Boolean)),
    ];
    for (const key of keys) expect(en[key], key).toBeTruthy();
  });

  it("names only plates that exist, each a WebP of the size it says, under 150 KB", () => {
    for (const chapter of CHAPTERS) for (const name of chapter.plates) expect(PLATES[name], `${chapter.id}: ${name}`).toBeTruthy();
    for (const [name, plate] of Object.entries(PLATES)) {
      expect(existsSync(file(plate.src)), plate.src).toBe(true);
      const buffer = readFileSync(file(plate.src));
      expect(buffer.length, `${name} is under 150 KB`).toBeLessThan(150 * 1024);
      expect(webpSize(buffer), name).toEqual({ w: plate.w, h: plate.h });
    }
  });

  it("keeps the shop and Ministry Permits out until they hold", () => {
    const before = chaptersFor({ today: "2026-11-01", ministry: false });
    expect(before.some((c) => c.id === "ministry")).toBe(false);
    // With the layer off, chapter 11 is "coming soon"; with it on, the chapter itself, still number 11 (owner, 2026-11-26;
    // it was 10 until the tiers chapter went in after the provinces).
    expect(before.find((c) => c.id === "ministry-soon")?.n).toBe(11);
    expect(before.flatMap((c) => c.plates).some((p) => p.name === "shop")).toBe(false);
    expect(before.flatMap((c) => c.lines)).not.toContain("hbTown2");
    const after = chaptersFor({ today: SHOP_OPENS, ministry: true });
    expect(after.some((c) => c.id === "ministry")).toBe(true);
    expect(after.some((c) => c.id === "ministry-soon")).toBe(false);
    expect(after.find((c) => c.id === "ministry")?.n).toBe(11);
    expect(after.flatMap((c) => c.plates).some((p) => p.name === "shop")).toBe(true);
    expect(after.flatMap((c) => c.lines)).toContain("hbTown2");
    // The server renders with no day and the layer off: the shop waits.
    expect(holds("shop", {})).toBe(false);
    expect(holds("anything else", { today: SHOP_OPENS, ministry: true })).toBe(false);
  });

  it("numbers its chapters in the order shown, skipping picture-only rows", () => {
    const shown = chaptersFor({ today: "2026-11-01", ministry: false }).filter((c) => c.title);
    expect(shown.map((c) => c.n)).toEqual(shown.map((_, i) => i + 1));
  });

  it("stays light: at most three lines a chapter, none long", () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.lines.length, chapter.id).toBeLessThanOrEqual(3);
      for (const line of chapter.lines) {
        const key = typeof line === "string" ? line : line.key;
        expect(en[key].length, key).toBeLessThanOrEqual(130);
      }
    }
  });

  it("links the credits only to the owner's own sites, in a new tab", () => {
    const links = CREDITS.filter((row) => row.href).map((row) => row.href);
    // The studio and the tools it was built with are left out of the credits for the contest (owner, 2026-11-16); the
    // public source snapshot is the owner's own (2026-11-30).
    expect(links).toEqual(["https://samantha-bowling.com/", "https://github.com/samantha-bowling/puttlandia-source"]);
    const screen = readFileSync(new URL("../src/components/game/handbook/Credits.jsx", import.meta.url), "utf8");
    expect(screen).toMatch(/target="_blank" rel="noopener noreferrer"/);
  });

  it("links the full tour on YouTube from the cover, in a new tab and never embedded", () => {
    expect(TOUR_URL).toMatch(/^https:\/\/youtu\.be\//);
    const page = readFileSync(new URL("../src/components/game/handbook/Handbook.jsx", import.meta.url), "utf8");
    expect(page).toMatch(/href=\{TOUR_URL\} target="_blank" rel="noopener noreferrer"/);
    expect(page).not.toMatch(/<iframe/);
  });
});
