// How the championship blueprint does: par, spread, robot tries and time for a run of seeds.
//   npx vite-node qa/boss.qa.js [count]
import { mkdirSync, writeFileSync } from "node:fs";
import { generateHole } from "@/game/generator";
import { atlasSvg, holeSvg } from "./atlas.js";

const count = Number(process.argv[2]) || 12;
const rows = [];
for (let i = 0; i < count; i++) {
  const t = Date.now();
  const hole = generateHole(`${process.argv[3] || "BOSS-qa"}-${i}`, { layout: "championship", targetPar: 5 });
  rows.push({ seed: i, layout: hole.layout, par: hole.par, avg: hole.rating.average, luck: hole.rating.luck, pro: hole.rating.pro, tries: hole.rating.attempts, fallback: hole.rating.fallback, ms: Date.now() - t, obstacles: hole.obstacles.map((o) => o.type).join(",") });
}
console.table(rows);
const pars = rows.reduce((acc, r) => ((acc[r.par] = (acc[r.par] || 0) + 1), acc), {});
console.log("pars", pars, "mean ms", Math.round(rows.reduce((a, r) => a + r.ms, 0) / rows.length));

// A sheet of the first eight, from above: qa/out/layout-championship.svg
const holes = Array.from({ length: 8 }, (_, i) => generateHole(`BOSS-qa-${i}`, { layout: "championship", targetPar: 5 }));
mkdirSync("qa/out", { recursive: true });
writeFileSync("qa/out/layout-championship.svg", atlasSvg(holes.map((hole) => holeSvg(hole, [`par ${hole.par}`, `average ${hole.rating.average}`])), 8, "Championship holes"));
