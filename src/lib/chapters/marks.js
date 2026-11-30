// The marks that count a chapter (docs/design/m7-compendium.md 4.6, I1): Volume One's founding chapters' own marks, then
// `chapter:<province>` for every dealt pack, in PACKS order. One list, read by papers (src/lib/papers.js), the Census
// Book and Standing, so a chapter is counted the same way everywhere. Main's side and pure.

import { PACKS } from "@/lib/chapters/packs";

// Volume One's chapters that count a province (milestone 4 writes their quests; the marks are fixed here).
export const FOUNDING_CHAPTER_MARKS = Object.freeze(["volume-one:atoll", "volume-one:fondant", "volume-one:canton", "volume-one:dairy"]);

// A dealt chapter's finish mark.
export const chapterMarkOf = (province) => `chapter:${province}`;

// Every chapter mark, founding first, then the dealt ones in approval order.
export function chapterMarks(packs = PACKS) {
  return [...FOUNDING_CHAPTER_MARKS, ...packs.map((p) => chapterMarkOf(p.province))];
}

// The province a chapter mark counts, or null.
export function provinceOfMark(mark) {
  const text = String(mark || "");
  if (text.startsWith("chapter:")) return text.slice("chapter:".length) || null;
  const founding = { "volume-one:atoll": "pink-beak-atoll", "volume-one:fondant": "fondant-hills", "volume-one:canton": "windmill-canton", "volume-one:dairy": "lunar-dairy" };
  return founding[text] || null;
}
