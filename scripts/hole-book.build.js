// Makes the hole book: `npm run holes:book`. docs/themed-challenges.md, "Pre-made holes"; src/lib/hole-book.js.
//
// Runs the very code the game runs (src/lib/hole-jobs.js) for every hole that can be known in advance, with a
// store that writes down every hole the generator makes under its own key, and saves them as books:
//   world.json          every province's places at every tier and every championship, on the first day of each
//                       month in the range (so each fair in the range is in it), and the tester pack
//   days-YYYY-MM.json   each day's daily and remix, and each week's three, in that month
// Also writes each book's jobs, so tests/hole-book.test.js can check nothing is missing without making anything.
//
//   BOOK_FROM=2026-11-01 BOOK_MONTHS=38 npm run holes:book
// The range defaults to this month and every month after it to BOOK_THROUGH (src/lib/hole-book.js; six months at
// the least), so the plain command makes the book that ships and never a shorter one. Rebuild whenever the holes
// change (the tests say so: a book made by other code is refused by the game and fails the tests).
//
// A long range takes hours on one processor, so it can be made in parts, side by side, each writing only its own files:
//   BOOK_ONLY=world                 only world.json, for the whole range (BOOK_FROM, BOOK_MONTHS)
//   BOOK_ONLY=days                  only the days, for the months BOOK_DAYS_FROM (a month, YYYY-MM-01; default
//                                   BOOK_FROM) and the BOOK_DAYS_MONTHS after it (default BOOK_MONTHS)
// Without BOOK_ONLY everything is made, and every book already there is cleared away first, as before. In parts,
// nothing else is cleared: make every part of the range, and remove by hand any month's book no longer wanted.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { HOLE_FINGERPRINT, forgetMadeHoles, setHoleStore } from "@/game/generator";
import { GENERATOR_VERSION } from "@/game/version";
import { BOOK_FORMAT, BOOK_THROUGH, bookFits } from "@/lib/hole-book";
import { runHoleJob } from "@/lib/hole-jobs";
import { TEST_PACK_SIZE } from "@/lib/holes";
import { MAX_TIER } from "@/lib/world-progress";
import { cleanMonth } from "@/lib/province-kit";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";

const DIR = new URL("../src/game/hole-book/", import.meta.url).pathname;
const ymd = (date) => date.toISOString().slice(0, 10);

// Six hours: the whole shipped range, made afresh on one processor, is about three.
it("makes the hole book", { timeout: 21600000 }, () => {
  const now = new Date();
  const from = process.env.BOOK_FROM ? new Date(`${process.env.BOOK_FROM}T00:00:00Z`) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [throughYear, throughMonth] = BOOK_THROUGH.split("-").map(Number);
  const toThrough = (throughYear - from.getUTCFullYear()) * 12 + throughMonth - from.getUTCMonth();
  const months = Number(process.env.BOOK_MONTHS || Math.max(6, toThrough));
  const only = process.env.BOOK_ONLY || "";
  if (only && only !== "world" && only !== "days") throw new Error(`BOOK_ONLY is "world" or "days", not "${only}"`);
  const daysFrom = only === "days" && process.env.BOOK_DAYS_FROM ? new Date(`${process.env.BOOK_DAYS_FROM}T00:00:00Z`) : from;
  const daysMonths = only === "days" && process.env.BOOK_DAYS_MONTHS ? Number(process.env.BOOK_DAYS_MONTHS) : months;
  // EVERY BOOK HOLDS EVERY HOLE ITS OWN JOBS NEED. The game loads the world, this month's days and next month's, and
  // nothing else, so a week that began last month must be in this month's book too. The generator remembers the holes
  // it has made and hands a remembered one back without asking the store, so a hole made for one month's book would
  // never be written into the next (found 2026-11-10: most months that begin mid-week were missing that week's three
  // holes, and a phone made them itself). So: the generator's memory is cleared before each book, and the store below
  // hands back any hole already made in this run and writes it into the book that asked.
  //
  //   BOOK_REUSE=1   also start from the books already there that this code made (the same fingerprint), so only
  //                  holes not yet booked are made: to add months, or to mend a book, in minutes. A hole is reused
  //                  under its own key, which names everything that decides it. Without it every hole is made afresh.
  const all = new Map();
  if (process.env.BOOK_REUSE === "1" && existsSync(DIR)) {
    for (const file of readdirSync(DIR).filter((name) => name.endsWith(".json"))) {
      const old = JSON.parse(readFileSync(`${DIR}${file}`, "utf8"));
      if (bookFits(old)) for (const [key, made] of Object.entries(old.holes)) all.set(key, made);
    }
  }
  //   BOOK_CACHE=path  also write each hole made to that file as it is made (a line each, with the fingerprint), and
  //                  start from it under BOOK_REUSE: a run cut short (a session's ten-minute limit, a restart) loses
  //                  nothing, and the next run carries on. Remove the file once the books are made.
  const cache = process.env.BOOK_CACHE || "";
  if (cache && process.env.BOOK_REUSE === "1" && existsSync(cache)) {
    for (const line of readFileSync(cache, "utf8").split("\n")) {
      if (!line) continue;
      try {
        const { f, k, h } = JSON.parse(line);
        if (f === HOLE_FINGERPRINT && k && h) all.set(k, h);
      } catch {
        // a line cut short when the run was stopped
      }
    }
  }
  const reused = all.size;
  let written = null;
  setHoleStore({
    read: (key) => {
      const had = all.get(key) || null;
      if (had && written) written[key] = had;
      return had;
    },
    write: (key, made) => {
      all.set(key, made);
      if (cache) appendFileSync(cache, `${JSON.stringify({ f: HOLE_FINGERPRINT, k: key, h: made })}\n`);
      if (written) written[key] = made;
    },
  });
  const book = (name, range) => ({ format: BOOK_FORMAT, name, version: GENERATOR_VERSION, fingerprint: HOLE_FINGERPRINT, ...range, jobs: [], holes: {} });
  let filling = null;
  const run = (target, job) => {
    if (filling !== target) forgetMadeHoles();
    filling = target;
    written = target.holes;
    runHoleJob(job);
    target.jobs.push(job);
  };
  const report = [];
  const started = Date.now();

  // The world, as it stands on the first of each month in the range (which fair is on changes with the season),
  // and every approved province (src/lib/approved-terrain.js) as it stands once it has arrived, however far ahead
  // its month is: its holes are fixed the day it is approved.
  const files = [];
  if (only !== "days") {
    const world = book("world", { from: ymd(from), months });
    const seen = new Set();
    const moments = [];
    for (let m = 0; m < months; m++) moments.push(new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + m, 1, 12)));
    for (const entry of EXTRAS) {
      const month = cleanMonth(entry.releases);
      if (!month) continue;
      const [y, mm] = month.split("-").map(Number);
      moments.push(new Date(Date.UTC(y, mm - 1, 2, 12)));
    }
    for (const moment of moments) {
      for (const province of allProvinces({ now: moment, extras: EXTRAS })) {
        for (const poi of [...province.pois, province.boss]) {
          for (let tier = 1; tier <= (poi.boss ? 1 : MAX_TIER); tier++) {
            const id = `${poi.id}|${tier}`;
            if (seen.has(id)) continue;
            seen.add(id);
            run(world, { kind: "world", poi: poi.id, tier, now: moment.getTime() });
          }
        }
      }
    }
    // The tester pack: the same holes for every tester, in the world book so they are on every device.
    for (let n = 1; n <= TEST_PACK_SIZE; n++) run(world, { kind: "testpack", hole: n });
    files.push(["world", world]);
  }

  // The days, a book a month.
  for (let m = 0; m < (only === "world" ? 0 : daysMonths); m++) {
    const first = new Date(Date.UTC(daysFrom.getUTCFullYear(), daysFrom.getUTCMonth() + m, 1));
    const name = `days-${first.toISOString().slice(0, 7)}`;
    const days = book(name, { month: first.toISOString().slice(0, 7) });
    for (let d = new Date(first); d.getUTCMonth() === first.getUTCMonth(); d.setUTCDate(d.getUTCDate() + 1)) {
      const date = ymd(d);
      run(days, { kind: "daily", date });
      run(days, { kind: "remix", date });
      run(days, { kind: "weekly", date });
    }
    files.push([name, days]);
  }

  // Out with the old books, in with the new.
  mkdirSync(DIR, { recursive: true });
  if (!only) for (const file of readdirSync(DIR)) if (file.endsWith(".json")) rmSync(`${DIR}${file}`);
  for (const [name, content] of files) {
    const text = JSON.stringify(content);
    writeFileSync(`${DIR}${name}.json`, text);
    report.push(`${name}: ${Object.keys(content.holes).length} holes, ${content.jobs.length} jobs, ${(text.length / 1024).toFixed(0)} KB`);
  }
  report.push(`made in ${((Date.now() - started) / 1000).toFixed(0)} s${reused ? `, starting from ${reused} holes already booked` : ""}`);
  mkdirSync(new URL("../qa/out/", import.meta.url).pathname, { recursive: true });
  const part = only ? `-${only}${only === "days" ? `-${ymd(daysFrom).slice(0, 7)}` : ""}` : "";
  writeFileSync(new URL(`../qa/out/hole-book${part}.txt`, import.meta.url).pathname, report.join("\n"));
  console.log(report.join("\n"));
});
