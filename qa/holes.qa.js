// The full inspection of the hole generator. Slow on purpose; run it with `npm run qa:holes`.
// It writes picture sheets to qa/out/ and prints the numbers. tests/holes.test.js checks the same promises on
// a smaller sample every time the tests run.
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { atlasSvg, holeSvg } from "./atlas";
import { fewestStrokes } from "./fewest";
import { AIM_SPREAD, PACE_SPREAD, playRound, surveyHole } from "@/game/caddie";
import { createSeededRng } from "@/game/rng";
import { LAYOUT_IDS, generateHole } from "@/game/generator";
import { getDailyHole } from "@/lib/holes";
import { SEASONAL_THEMES, getDeterministicCalendar } from "@/lib/game-data/calendar";

const OUT = new URL("./out/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const rounds = (hole) => `pro ${hole.rating.pro}, club avg ${hole.rating.average.toFixed(1)}`;
const caption = (hole) => [hole.title, `par ${hole.par} · ${rounds(hole)}`];

it("draws the next four weeks of daily holes", () => {
  const start = process.env.QA_START ? new Date(process.env.QA_START) : new Date();
  const cards = [];
  for (let d = 0; d < 28; d++) {
    const cal = getDeterministicCalendar(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + d)));
    const hole = getDailyHole(cal);
    cards.push(holeSvg(hole, [`${cal.dateKey.slice(5)} ${hole.title}`, `par ${hole.par} · ${cal.specialEvent.short}`]));
  }
  writeFileSync(`${OUT}daily-28-days.svg`, atlasSvg(cards, 7, "Puttlandia: the next 28 daily holes, straight from the generator"));
});

it("draws six of every layout", () => {
  for (const id of LAYOUT_IDS) {
    const cards = [];
    for (let i = 0; i < 6; i++) {
      const hole = generateHole(`ATLAS-${id}-${i}`, { layout: id, theme: SEASONAL_THEMES[i % SEASONAL_THEMES.length] });
      cards.push(holeSvg(hole, caption(hole)));
    }
    writeFileSync(`${OUT}layout-${id}.svg`, atlasSvg(cards, 6));
  }
});

// --- Second opinions on par ----------------------------------------------------------------------------
// The generator sets par from twenty club rounds. These two checks use different rounds and a different
// method, so that if par is wrong they will say so.

// 1. A club player: takes the caddie's advice, but every stroke is off line and off pace by a random
//    amount (bell-shaped, as wild as the generator's club player; less after a ball in the water). Forty
//    rounds a hole, with different dice and a different bell from the ones the generator used.
function clubPlayer(hole, rounds = 40) {
  const survey = surveyHole(hole);
  const rng = createSeededRng(`${hole.seed}|second-opinion`);
  const bell = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const scores = [];
  for (let i = 0; i < rounds; i++) {
    const round = playRound(
      survey,
      (stroke, careful) => {
        const focus = careful ? 0.4 : 1;
        const aim = bell() * AIM_SPREAD * focus;
        return { cos: Math.cos(aim), sin: Math.sin(aim), power: 1 + bell() * PACE_SPREAD * focus };
      },
      5 + Math.floor(rng() * 180),
      () => 120 + Math.floor(rng() * 240)
    );
    scores.push(round.finished ? round.strokes : 11);
  }
  scores.sort((a, b) => a - b);
  const mean = scores.reduce((sum, v) => sum + v, 0) / rounds;
  return { mean, worst: scores[rounds - 1], slog: scores.filter((v) => v >= 9).length, aces: scores.filter((v) => v === 1).length / rounds, atPar: scores.filter((v) => v <= hole.par).length / rounds };
}

// 2. Brute force: qa/fewest.js.

it("checks par two other ways, on a year of daily holes", () => {
  const rows = [];
  const byLayout = {};
  const parMix = {};
  const tries = {};
  const gap = {};
  let fewestChecked = 0;
  let slogRounds = 0;
  let fallbacks = 0;
  const started = Date.now();
  let generating = 0;
  for (let d = 0; d < 365; d++) {
    const cal = getDeterministicCalendar(new Date(Date.UTC(2026, 10, 6 + d)));
    const t0 = Date.now();
    const hole = getDailyHole(cal);
    generating += Date.now() - t0;
    const par = hole.par - (cal.specialEvent.modifier === "forgiving_par" ? 1 : 0);
    const club = clubPlayer({ ...hole, par });
    const row = { date: cal.dateKey, layout: hole.layout, par, generatorAverage: hole.rating.average, clubMean: club.mean, atPar: club.atPar, aces: club.aces, worst: club.worst, slog: club.slog };
    if (d % 6 === 0) {
      row.fewest = fewestStrokes(hole);
      fewestChecked += 1;
      gap[par - row.fewest] = (gap[par - row.fewest] || 0) + 1;
    }
    rows.push(row);
    const L = (byLayout[hole.layout] ||= { n: 0, par: 0, club: 0, atPar: 0, aces: 0 });
    L.n += 1;
    L.par += par;
    L.club += club.mean;
    L.atPar += club.atPar;
    L.aces += club.aces;
    parMix[par] = (parMix[par] || 0) + 1;
    tries[hole.rating.attempts] = (tries[hole.rating.attempts] || 0) + 1;
    slogRounds += club.slog;
    if (hole.rating.fallback) fallbacks += 1;
  }
  const summary = {};
  for (const [id, L] of Object.entries(byLayout)) summary[id] = { holes: L.n, "average par": (L.par / L.n).toFixed(2), "club player average": (L.club / L.n).toFixed(2), "par or better": `${Math.round((100 * L.atPar) / L.n)}%`, "holes in one": `${((100 * L.aces) / L.n).toFixed(1)}%` };
  const all = rows.length;
  const mean = (key) => rows.reduce((sum, row) => sum + row[key], 0) / all;
  const off = rows.filter((row) => Math.abs(row.clubMean - row.par) > 1.25);
  const lines = [
    `365 daily holes, from 2026-11-06`,
    `par mix: ${Object.entries(parMix).map(([par, n]) => `par ${par}: ${n} (${Math.round((100 * n) / all)}%)`).join(", ")}`,
    `tries needed: ${Object.entries(tries).map(([n, count]) => `${n}: ${count}`).join(", ")}; emergency empty lanes: ${fallbacks}`,
    `time to generate and rate a hole: ${(generating / all).toFixed(1)} ms on average`,
    `second-opinion club player (40 fresh rounds a hole): averages ${(mean("clubMean") - mean("par")).toFixed(2)} against par, makes par or better in ${Math.round(100 * mean("atPar"))}% of rounds, a hole in one in ${(100 * mean("aces")).toFixed(1)}%`,
    `rounds of 9 strokes or more: ${slogRounds} of ${all * 40} (${((100 * slogRounds) / (all * 40)).toFixed(2)}%)`,
    `holes where that average is more than 1.25 strokes from par: ${off.length}${off.length ? ` (${off.map((row) => `${row.date} ${row.layout} par ${row.par} avg ${row.clubMean.toFixed(1)}`).join("; ")})` : ""}`,
    `brute force on ${fewestChecked} holes, par minus the fewest strokes possible: ${Object.entries(gap).map(([g, n]) => `${g} under: ${n}`).join(", ")}`,
    `whole check took ${((Date.now() - started) / 1000).toFixed(0)} s`,
  ];
  console.table(summary);
  console.log(lines.join("\n"));
  writeFileSync(`${OUT}report.txt`, `${lines.join("\n")}\n\n${JSON.stringify(summary, null, 1)}\n`);
  writeFileSync(`${OUT}par-check.json`, JSON.stringify(rows, null, 1));
});
