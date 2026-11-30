import { applyWorldResult } from "@/lib/world";

// Shared by the tests/world*.test.js files.
export const november = { now: new Date(Date.UTC(2026, 10, 6)) };

// Play a hole in the given number of strokes, straight into the progress.
export const play = (progress, poiId, tier, strokes, par = 3) => applyWorldResult(progress, poiId, tier, strokes, par, november);
