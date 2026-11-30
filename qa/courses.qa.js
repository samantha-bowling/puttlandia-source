// The slow inspection of shaped holes (docs/course-pieces.md, section 7): `npm run qa:courses`.
//   1. Measures what every beat and green costs in strokes, and writes src/game/beat-costs.json, the table the
//      composer budgets with. Rebuild it whenever a beat's version changes (a test says when).
//   2. Makes holes in every band and reports par, difficulty, luck, water and timing, per shape and per beat.
//   3. Draws picture sheets of them to qa/out/.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { atlasSvg, holeSvg } from "./atlas";
import { BEATS, GREENS, SIGNATURES, beatVersions } from "@/game/beats";
import { rateHole } from "@/game/caddie";
import { BANDS, composeHole, levelsOf, makeHole, regionsOf } from "@/game/composer";
import { SIGNATURE_IDS } from "@/game/beats";
import { classifyRoute, growRoute, routeToCourse } from "@/game/routes";
import { SEASONAL_THEMES } from "@/lib/game-data/calendar";

const OUT = new URL("./out/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const COST_FILE = new URL("../src/game/beat-costs.json", import.meta.url).pathname;
const SEEDS = Number(process.env.QA_SEEDS || 16);
// QA_ONLY="sig:tumbleweed,beat:gate" measures only those and merges them into the table as it is (every other
// cost, the base and the features are kept). For a new or changed beat, without measuring everything again.
const ONLY = process.env.QA_ONLY ? new Set(process.env.QA_ONLY.split(",").map((id) => id.trim())) : null;
const wanted = (id) => !ONLY || ONLY.has(id);
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const r2 = (v) => Math.round(v * 100) / 100;

it("measures what each beat and green costs", { timeout: 3600000 }, () => {
  const deltas = {};
  const bases = {};
  const featureRows = [];
  const note = (id, level, value) => {
    deltas[id] = deltas[id] || [];
    deltas[id][level] = deltas[id][level] || [];
    deltas[id][level].push(value);
  };
  for (const band of ["steady", "testing", "feature"]) {
    for (let s = 0; s < SEEDS; s++) {
      const seed = `COST-${band}-${s}`;
      const route = growRoute(seed, band);
      if (!route) continue;
      const course = routeToCourse(route);
      const regions = regionsOf(route, course);
      const plain = () => {
        const deal = regions.map((region) => (region ? { id: region.forced ? `beat:${region.forced}` : "beat:open", level: 0 } : null));
        deal.push({ id: "green:plain", level: 0 });
        deal.greenIndex = regions.length;
        return deal;
      };
      const rate = (deal) => {
        const made = makeHole(seed, route, course, regions, deal, 0);
        if (made.failed !== undefined) return null;
        const verdict = rateHole(made.hole);
        return verdict.ok ? verdict.average : null;
      };
      const base = rate(plain());
      if (base === null) continue;
      const legs = String(route.legs.length);
      const tags = classifyRoute(route).tags;
      (bases[legs] = bases[legs] || []).push({ base, tags });
      featureRows.push({ legs, base, tags });
      // Each beat, in the longest section it fits, at each level.
      const open = regions.map((region, index) => ({ region, index })).filter(({ region }) => region && !region.forced).sort((a, b) => b.region.length - a.region.length);
      for (const [id, beat] of Object.entries(BEATS)) {
        if (!wanted(`beat:${id}`)) continue;
        const target = open.find(({ region }) => beat.need <= region.length);
        if (!target) continue;
        const levels = levelsOf({ id: `beat:${id}` }, target.region, route.size);
        for (let level = id === "open" ? 1 : 0; level <= levels; level++) {
          const deal = plain();
          deal[target.index] = { id: `beat:${id}`, level };
          const value = rate(deal);
          if (value !== null) note(`beat:${id}`, level, value - base);
        }
      }
      // And every province's signature, the same way.
      for (const [id, sig] of Object.entries(SIGNATURES)) {
        if (!wanted(`sig:${id}`)) continue;
        const target = open.find(({ region }) => sig.need <= region.length);
        if (!target) continue;
        const levels = levelsOf({ id: `sig:${id}` }, target.region, route.size);
        for (let level = 0; level <= levels; level++) {
          const deal = plain();
          deal[target.index] = { id: `sig:${id}`, level };
          const value = rate(deal);
          if (value !== null) note(`sig:${id}`, level, value - base);
        }
      }
      for (const id of Object.keys(GREENS)) {
        if (!wanted(`green:${id}`)) continue;
        const levels = levelsOf({ id: `green:${id}` }, null, route.size);
        for (let level = id === "plain" ? 1 : 0; level <= levels; level++) {
          const deal = plain();
          deal[deal.greenIndex] = { id: `green:${id}`, level };
          const value = rate(deal);
          if (value !== null) note(`green:${id}`, level, value - base);
        }
      }
    }
  }
  const costs = {};
  for (const [id, levels] of Object.entries(deltas)) {
    costs[id] = [];
    for (let level = 0; level < levels.length; level++) costs[id][level] = levels[level] ? r2(mean(levels[level])) : level ? costs[id][level - 1] : 0;
    // A harder level never costs less than the one before it.
    for (let level = 1; level < costs[id].length; level++) costs[id][level] = Math.max(costs[id][level], costs[id][level - 1]);
  }
  costs["beat:open"] = costs["beat:open"] || [0];
  costs["beat:open"][0] = 0;
  costs["green:plain"] = costs["green:plain"] || [0];
  costs["green:plain"][0] = 0;
  const base = {};
  for (const [legs, rows] of Object.entries(bases)) base[legs] = r2(mean(rows.filter((row) => !row.tags.length).map((row) => row.base)) || mean(rows.map((row) => row.base)));
  const features = {};
  for (const tag of ["climb", "sidehill", "pipe", "fork"]) {
    const rows = featureRows.filter((row) => row.tags.includes(tag) && base[row.legs] !== undefined);
    features[tag] = rows.length ? r2(mean(rows.map((row) => row.base - base[row.legs]))) : 0;
  }
  if (ONLY) {
    // Merge: only what was asked for is new; everything else is the table as it stood.
    const before = JSON.parse(readFileSync(COST_FILE, "utf8"));
    const merged = { ...before, versions: beatVersions(), costs: { ...before.costs } };
    for (const id of ONLY) if (costs[id]) merged.costs[id] = costs[id];
    writeFileSync(COST_FILE, `${JSON.stringify(merged, null, 2)}\n`);
    return;
  }
  const table = {
    note: "Measured by qa/courses.qa.js (npm run qa:courses). Do not edit by hand: rebuild it whenever a beat's version changes.",
    measured: true,
    seeds: SEEDS,
    versions: beatVersions(),
    base,
    features,
    costs,
  };
  writeFileSync(COST_FILE, `${JSON.stringify(table, null, 2)}\n`);
  writeFileSync(`${OUT}beat-costs.txt`, JSON.stringify(table, null, 2));
});

it("makes holes in every band and reports on them", { timeout: 3600000 }, () => {
  const rows = [];
  const lines = [];
  for (const band of Object.keys(BANDS)) {
    const cards = [];
    const count = band === "championship" ? 8 : Number(process.env.QA_HOLES || 24);
    for (let i = 0; i < count; i++) {
      const t0 = Date.now();
      const made = composeHole(`QA-${band}-${i}`, { band });
      const ms = Date.now() - t0;
      if (!made) {
        rows.push({ band, failed: true, ms });
        continue;
      }
      const { hole, rating } = made;
      const [lo, hi] = BANDS[band];
      rows.push({ band, shape: hole.shape, tags: hole.tags, par: rating.par, average: rating.average, luck: rating.luck, wet: rating.wet, inBand: rating.average >= lo && rating.average < hi, miss: made.miss, attempts: made.attempts, ms, beats: hole.sections.map((s) => s.beat), green: hole.sections.find((s) => s.green)?.green });
      hole.theme = SEASONAL_THEMES[i % SEASONAL_THEMES.length];
      cards.push(holeSvg(hole, [`${band} · ${hole.shape}${hole.tags.length ? ` (${hole.tags.join(", ")})` : ""}`, `par ${rating.par} · avg ${rating.average.toFixed(2)} · luck ${rating.luck.toFixed(2)} · ${ms} ms`]));
    }
    writeFileSync(`${OUT}courses-${band}.svg`, atlasSvg(cards, 4, `Shaped holes, ${band} band: grown routes and dealt beats, straight from the composer`));
    const mine = rows.filter((row) => row.band === band && !row.failed);
    const ms = rows.filter((row) => row.band === band).map((row) => row.ms).sort((a, b) => a - b);
    lines.push(
      `${band}: ${mine.length}/${rows.filter((row) => row.band === band).length} made, ${mine.filter((row) => row.inBand).length} in band, par ${JSON.stringify(Object.fromEntries([2, 3, 4, 5].map((p) => [p, mine.filter((row) => row.par === p).length])))}, avg ${mean(mine.map((r) => r.average)).toFixed(2)}, luck max ${Math.max(...mine.map((r) => r.luck)).toFixed(2)}, wet max ${Math.max(...mine.map((r) => r.wet)).toFixed(2)}, tries ${mean(mine.map((r) => r.attempts)).toFixed(1)}, ms median ${ms[Math.floor(ms.length / 2)]} worst ${ms[ms.length - 1]}`
    );
  }
  const made = rows.filter((row) => !row.failed);
  const tally = (key) => {
    const out = {};
    for (const row of made) for (const value of [].concat(row[key])) out[value] = (out[value] || 0) + 1;
    return JSON.stringify(out);
  };
  lines.push(`shapes ${tally("shape")}`, `tags ${tally("tags")}`, `beats ${tally("beats")}`, `greens ${tally("green")}`);
  writeFileSync(`${OUT}courses-report.txt`, lines.join("\n"));
  console.log(lines.join("\n"));
});

it("draws every province's signature in a hole of its own", { timeout: 3600000 }, () => {
  const cards = [];
  const lines = [];
  for (const [index, id] of SIGNATURE_IDS.entries()) {
    const t0 = Date.now();
    const made = composeHole(`SIGNATURE-${id}`, { band: "testing", course: { version: 1, signature: { beat: id } } });
    const ms = Date.now() - t0;
    if (!made) {
      lines.push(`${id}: none`);
      continue;
    }
    const { hole, rating } = made;
    hole.theme = SEASONAL_THEMES[index % SEASONAL_THEMES.length];
    const sig = SIGNATURES[id];
    cards.push(holeSvg(hole, [`${id} (${sig.province})`, `par ${rating.par} · avg ${rating.average.toFixed(2)} · luck ${rating.luck.toFixed(2)} · wet ${rating.wet.toFixed(2)}`]));
    lines.push(`${id}: par ${rating.par} avg ${rating.average.toFixed(2)} luck ${rating.luck.toFixed(2)} wet ${rating.wet.toFixed(2)} tries ${made.attempts} ${ms} ms`);
  }
  writeFileSync(`${OUT}courses-signatures.svg`, atlasSvg(cards, 6, "Every province's signature, each in a par 4 grown and rated by the composer"));
  writeFileSync(`${OUT}courses-signatures.txt`, lines.join("\n"));
});
