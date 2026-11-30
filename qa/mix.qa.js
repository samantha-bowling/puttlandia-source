// The obstacle mix (owner, 2026-11-23): a sample of the hole book's jobs made afresh with this code, set against what
// the book holds (made before the mix), so pars and the mix can be compared before the books are made again.
// `npx vitest run --config vitest.qa.config.js qa/mix.qa.js`; qa/out/mix-*.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { setHoleStore } from "@/game/generator";
import { runHoleJob } from "@/lib/hole-jobs";
import { atlasSvg, holeSvg } from "./atlas";

const OUT = new URL("./out/", import.meta.url).pathname;
const DIR = new URL("../src/game/hole-book/", import.meta.url).pathname;
const TYPES = ["gnome", "flamingo", "molasses", "bumper", "boost", "ramp", "windmill"];
const ACTIVE = ["bumper", "boost", "ramp", "windmill"];

it("sets the new mix against the book", { timeout: 7200000 }, () => {
  mkdirSync(OUT, { recursive: true });
  const books = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(DIR + f, "utf8")));
  const days = books.filter((b) => b.name.startsWith("days-"));
  const world = books.find((b) => b.name === "world");
  const jobs = [];
  days.forEach((book, n) => {
    if (n % 2) return;
    for (const k of [n % 9, (n + 4) % 9]) jobs.push({ book, job: book.jobs[k * 3 + (n % 3)] });
  });
  world.jobs.filter((job) => job.kind === "world").forEach((job, i) => i % 12 === 0 && jobs.push({ book: world, job }));
  // One side per run (MIX_SIDE=book or fresh): the world keeps the holes it has made in memory, so a run cannot make
  // both.
  const side = process.env.MIX_SIDE === "book" ? "book" : "fresh";
  const holes = [];
  const cards = [];
  for (const { book, job } of jobs) {
    setHoleStore(side === "book" ? { read: (key) => book.holes[key] || null, write: () => {} } : { read: () => null, write: () => {} });
    const made = [runHoleJob(job)].flat().filter(Boolean);
    holes.push(...made);
    if (cards.length < 36) for (const h of made.slice(0, 1)) cards.push(holeSvg(h, [`${h.seed.slice(0, 26)}`, `${h.layout} · ${h.hero ? h.hero.hero : "no hero"} · par ${h.par}`, h.obstacles.map((o) => o.type).join(", ") || "nothing scattered"]));
  }
  setHoleStore(null);
  const sum = (holes) => {
    const out = { holes: holes.length, pars: {}, club: 0, perHole: 0, onlySmall: 0, noActive: 0, fallback: 0, mix: {} };
    for (const t of TYPES) out.mix[t] = 0;
    for (const h of holes) {
      out.pars[h.par] = (out.pars[h.par] || 0) + 1;
      out.club += h.rating.average;
      const types = h.obstacles.map((o) => o.type);
      out.perHole += types.length;
      for (const t of types) if (t in out.mix) out.mix[t] += 1;
      if (types.length && types.every((t) => t === "gnome" || t === "flamingo")) out.onlySmall += 1;
      if (!types.some((t) => ACTIVE.includes(t))) out.noActive += 1;
      if (h.rating.fallback) out.fallback += 1;
    }
    out.club = Number((out.club / holes.length).toFixed(2));
    out.perHole = Number((out.perHole / holes.length).toFixed(2));
    return out;
  };
  writeFileSync(`${OUT}mix-${side}.json`, JSON.stringify({ jobs: jobs.length, summary: sum(holes), pars: holes.map((h) => [h.seed, h.par]) }, null, 1));
  writeFileSync(`${OUT}mix-${side}.svg`, atlasSvg(cards, 6, side === "book" ? "Before the mix: the hole book" : "The obstacle mix: the same jobs made afresh"));
});
