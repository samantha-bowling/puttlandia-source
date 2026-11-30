// The hole book matches the code: a sample of its jobs made afresh, here, comes out exactly as booked. (A
// separate file, so nothing booked is in the generator's memory when the sample is made.)
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { setHoleStore } from "@/game/generator";
import { runHoleJob } from "@/lib/hole-jobs";

const DIR = new URL("../src/game/hole-book/", import.meta.url).pathname;
const books = readdirSync(DIR)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(`${DIR}${file}`, "utf8")));

// The sample: every ninth job of the world (places, tiers, championships and fairs among them), and one job from
// every month of days the book covers, a daily, a remix and a week's three in turn, on a day that moves through
// the month. The book runs three years ahead, so every ninth job of everything would be some four hundred holes
// made afresh: twenty minutes and more. One a month keeps this a few minutes and leaves no month unsampled.
//
//   HOLE_DRIFT=all npx vitest run tests/hole-book-drift.test.js
// makes EVERY job afresh instead (hours on one processor: as long as making the book). Worth running once before
// the holes are frozen at launch, and after anything that should not have changed a hole.
const ALL = process.env.HOLE_DRIFT === "all";
const KINDS = ["daily", "remix", "weekly"];
function sample() {
  const worldJobs = books.filter((book) => !book.name.startsWith("days-")).flatMap((book) => book.jobs);
  const months = books.filter((book) => book.name.startsWith("days-")).sort((a, b) => (a.name < b.name ? -1 : 1));
  if (ALL) return { world: worldJobs, days: months.flatMap((book) => book.jobs) };
  const days = months.map((book, n) => {
    const kind = book.jobs.filter((job) => job.kind === KINDS[n % KINDS.length]);
    return kind[(n * 5) % kind.length];
  });
  return { world: worldJobs.filter((_, i) => i % 9 === 0), days };
}

it("makes the same holes, made afresh, as the book holds", () => {
  const made = {};
  const jobs = sample();
  // The sample reaches every part of the book: the world, every month of days, and each kind of day's job.
  expect(jobs.world.length).toBeGreaterThan(20);
  expect(new Set(jobs.days.map((job) => job.kind))).toEqual(new Set(KINDS));
  const months = books.filter((book) => book.name.startsWith("days-")).map((book) => book.month).sort();
  expect([...new Set(jobs.days.map((job) => job.date.slice(0, 7)))].sort()).toEqual(months);
  setHoleStore({ read: () => null, write: (key, hole) => (made[key] = hole) });
  try {
    for (const job of [...jobs.world, ...jobs.days]) runHoleJob(job);
  } finally {
    setHoleStore(null);
  }
  const keys = Object.keys(made);
  expect(keys.length).toBeGreaterThan(60);
  for (const key of keys) {
    const booked = books.find((book) => book.holes[key])?.holes[key];
    expect(booked, `not in the book: ${key.slice(0, 80)}`).toBeTruthy();
    expect(JSON.parse(JSON.stringify(made[key])), key.slice(0, 80)).toEqual(booked);
  }
}, ALL ? 21600000 : 5400000); // version 4: about half an hour or more on a 2-core machine
