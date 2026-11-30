// The hole book (src/lib/hole-book.js): holes made ahead of time and shipped. These checks read the books; they
// never make a hole, except the sample in tests/hole-book-drift.test.js that proves the books match the code.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { courseOf, onCourse } from "@/game/course";
import { CHAMPIONSHIP_UNDER_PAR_BY, HOLE_FINGERPRINT, UNDER_PAR_BY, forgetMadeHoles, onlyKept, setHoleStore } from "@/game/generator";
import { PHYS, obstacleRadius } from "@/game/physics";
import { GENERATOR_VERSION } from "@/game/version";
import { BOOK_FORMAT, BOOK_LOW_MONTHS, BOOK_THROUGH, bookFits, bookStanding, bookedMonths, booksFor, createShelf, loadBooks } from "@/lib/hole-book";
import { runHoleJob } from "@/lib/hole-jobs";
import { createHoleStore } from "@/lib/hole-service";
import { BOSS_PAR, MAX_TIER } from "@/lib/world-progress";
import { cleanMonth } from "@/lib/province-kit";
import { allProvinces, findPoi, isBossId, targetParFor, worldHoleShaped } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";

const DIR = new URL("../src/game/hole-book/", import.meta.url).pathname;
const books = readdirSync(DIR)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(`${DIR}${file}`, "utf8")));
const REBUILD = "the holes changed: rebuild the book with npm run holes:book";

describe("the hole book", () => {
  it("has a world book and at least three months of days", () => {
    expect(books.some((book) => book.name === "world")).toBe(true);
    expect(books.filter((book) => book.name.startsWith("days-")).length).toBeGreaterThanOrEqual(3);
  });

  it("was made by this code: this generator version and these holes", () => {
    for (const book of books) {
      expect(book.format).toBe(BOOK_FORMAT);
      expect(book.version, `${book.name}: ${REBUILD}`).toBe(GENERATOR_VERSION);
      expect(book.fingerprint, `${book.name}: ${REBUILD}`).toBe(HOLE_FINGERPRINT);
      expect(bookFits(book)).toBe(true);
    }
  });

  it("holds every hole its jobs need, so the game never has to make one", () => {
    const shelf = createShelf();
    for (const book of books) shelf.add(book);
    setHoleStore(createHoleStore(null, { shelf }));
    try {
      for (const book of books) {
        for (const job of book.jobs) {
          const served = onlyKept(() => runHoleJob(job));
          expect(served.kept, `${book.name} ${JSON.stringify(job)}`).toBe(true);
          // And what a job hands the player is never the emergency lane (a week's job hands over three holes).
          for (const hole of [served.value].flat()) expect(hole.rating.fallback, `${book.name} ${JSON.stringify(job)} serves the emergency lane`).toBe(false);
        }
      }
    } finally {
      setHoleStore(null);
    }
  }, 120000);

  // The game loads three books and no others: the world, this month's days and next month's (`booksFor`). So each
  // month's own book has to hold every hole its own days ask for, a week that began the month before included. With
  // every book on one shelf (the test above) a hole missing from its month is found in its neighbour's and the gap
  // never shows; here each month is given only what the game would have. The generator's own memory is cleared for
  // each month, or a hole made for the month before would be handed back without the shelf being asked at all.
  it("gives each month every hole its days need from the three books the game loads then", () => {
    const world = books.find((book) => book.name === "world");
    const days = books.filter((book) => book.name.startsWith("days-")).sort((a, b) => (a.month < b.month ? -1 : 1));
    try {
      days.forEach((book, i) => {
        const shelf = createShelf();
        for (const loaded of [world, book, days[i + 1]]) if (loaded) shelf.add(loaded);
        // The names the game asks for on the month's first and last day are these and no more.
        const [y, m] = book.month.split("-").map(Number);
        expect(booksFor(new Date(Date.UTC(y, m - 1, 1)))).toEqual(["world", book.name, ...(days[i + 1] ? [days[i + 1].name] : [expect.any(String)])]);
        setHoleStore(createHoleStore(null, { shelf }));
        forgetMadeHoles();
        for (const job of book.jobs) expect(onlyKept(() => runHoleJob(job)).kept, `${book.name} alone does not hold ${JSON.stringify(job)}`).toBe(true);
      });
    } finally {
      setHoleStore(null);
      forgetMadeHoles();
    }
  }, 120000);

  it("covers every place at every tier and every championship, for each month it covers and every approved province", () => {
    const world = books.find((book) => book.name === "world");
    const jobs = new Set(world.jobs.map((job) => `${job.poi}|${job.tier}`));
    const [y, m] = world.from.split("-").map(Number);
    const moments = [];
    for (let k = 0; k < world.months; k++) moments.push(new Date(Date.UTC(y, m - 1 + k, 1, 12)));
    // Every approved province, however far ahead it arrives.
    for (const entry of EXTRAS) {
      const month = cleanMonth(entry.releases);
      if (month) moments.push(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 2, 12)));
    }
    for (const moment of moments) {
      for (const province of allProvinces({ now: moment, extras: EXTRAS })) {
        for (const poi of province.pois) for (let tier = 1; tier <= MAX_TIER; tier++) expect(jobs.has(`${poi.id}|${tier}`), `${poi.id} tier ${tier}`).toBe(true);
        expect(jobs.has(`${province.boss.id}|1`), province.boss.id).toBe(true);
      }
    }
  });

  // A championship's finish (silver, gold, holographic) is judged against par 5 wherever it is read back from the
  // player's best round (bossFinish in src/lib/world-progress.js), and the generator keeps "the nearest" par when it
  // misses the one asked for. So a championship that came out at any other par must never ship: a par 4 would hand
  // out a silver ball for a bogey (planning doc engines-adversarial-review, A3). Checked for every month the book covers
  // and every approved province, however far ahead it arrives.
  it("serves every championship at exactly par 5, with every finish in reach", () => {
    const world = books.find((book) => book.name === "world");
    const shelf = createShelf();
    shelf.add(world);
    setHoleStore(createHoleStore(null, { shelf }));
    const [y, m] = world.from.split("-").map(Number);
    const moments = [];
    for (let k = 0; k < world.months; k++) moments.push(new Date(Date.UTC(y, m - 1 + k, 1, 12)));
    for (const entry of EXTRAS) {
      const month = cleanMonth(entry.releases);
      if (month) moments.push(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 2, 12)));
    }
    const seen = new Set();
    // The store is put back whatever happens, so a failure here cannot leave the book serving a later test's holes.
    try {
      for (const moment of moments) {
        for (const province of allProvinces({ now: moment, extras: EXTRAS })) {
          if (seen.has(province.boss.id)) continue;
          seen.add(province.boss.id);
          const served = onlyKept(() => runHoleJob({ kind: "world", poi: province.boss.id, tier: 1, now: moment.getTime() }));
          // (The test above already served this job, and src/lib/world.js remembers a hole it has handed over, so
          // "kept" here only repeats that test's finding; the par and the perfect round are what this one adds.)
          expect(served.kept, `${province.boss.id}: ${REBUILD}`).toBe(true);
          expect(served.value.world.boss, province.boss.id).toBe(true);
          expect(served.value.par, `${province.boss.id} must be a par ${BOSS_PAR}`).toBe(BOSS_PAR);
          // And its best finish (two under par, the holographic ball) is a round that can be played.
          expect(served.value.rating.pro, `${province.boss.id}: the perfect round must be two under`).toBeLessThanOrEqual(BOSS_PAR - CHAMPIONSHIP_UNDER_PAR_BY);
        }
      }
    } finally {
      setHoleStore(null);
    }
    expect(seen.size).toBeGreaterThanOrEqual(16);
  }, 120000);

  // A place's hole is the par its tier asks for (`targetParFor`), and a shaped hole where one is asked for
  // (`worldHoleShaped`): never the straight lane the generator hands back when the composer cannot make a route
  // from a seed. The Grand Bleachers' first place shipped its third tier as one until the world tried further seeds
  // (planning doc engines-review-plan, section 7).
  it("serves every place at the par its tier asks for, shaped where a shaped hole is asked for", () => {
    const world = books.find((book) => book.name === "world");
    const shelf = createShelf();
    shelf.add(world);
    setHoleStore(createHoleStore(null, { shelf }));
    let places = 0;
    let shaped = 0;
    try {
      for (const job of world.jobs) {
        if (job.kind !== "world" || isBossId(job.poi)) continue;
        const { province, poi } = findPoi(job.poi, { now: new Date(job.now), extras: EXTRAS });
        const want = targetParFor(province, job.tier);
        const hole = runHoleJob(job);
        const where = `${job.poi} tier ${job.tier}`;
        expect(hole.par, `${where} must be a par ${want}`).toBe(want);
        places += 1;
        if (!worldHoleShaped(poi.index, job.tier, want)) continue;
        expect(hole.layout, `${where} must be a shaped hole`).toBe("route");
        shaped += 1;
      }
    } finally {
      setHoleStore(null);
    }
    expect(places).toBeGreaterThanOrEqual(144);
    expect(shaped).toBeGreaterThan(places / 2);
  }, 120000);

  it("covers every day of each month: the daily, the remix and the week's three", () => {
    for (const book of books.filter((b) => b.name.startsWith("days-"))) {
      const [y, m] = book.month.split("-").map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      for (let d = 1; d <= last; d++) {
        const date = `${book.month}-${String(d).padStart(2, "0")}`;
        for (const kind of ["daily", "remix", "weekly"]) expect(book.jobs.some((job) => job.kind === kind && job.date === date), `${kind} ${date}`).toBe(true);
      }
    }
  });

  it("holds only holes that keep every rule: finished by the robot, a fair par, on the turf", () => {
    const stoodIn = [];
    for (const book of books) {
      for (const [key, hole] of Object.entries(book.holes)) {
        const where = `${book.name} ${key.slice(0, 60)}`;
        // The emergency lane may be in the book only as a try a world hole moved on from (src/lib/world.js makes a
        // hole again on its next layout when nothing on the first could be kept): it is there so a device finds that
        // try already made. It is never what a job serves (the test above), and never in a book of days.
        if (hole.rating.fallback) {
          expect(book.name, where).toBe("world");
          stoodIn.push(where);
          continue;
        }
        expect(hole.par, where).toBeGreaterThanOrEqual(2);
        expect(hole.par, where).toBeLessThanOrEqual(6);
        // Every hole can be beaten: a perfect round comes in under par (planning doc engines-adversarial-review, A2), so
        // the third star is always there to be earned.
        // (Against the par the robot rated, not the one shown: a "forgiving par" day shows one more, and the key says
        // which days those are.)
        const gift = JSON.parse(key)[3] === "forgiving_par" ? 1 : 0;
        expect(hole.rating.pro, `${where}: the perfect round must beat par`).toBeLessThanOrEqual(hole.par - gift - UNDER_PAR_BY);
        expect(hole.rating.luck, where).toBeLessThanOrEqual(1.3);
        const course = courseOf(hole);
        expect(onCourse(course, hole.tee.x, hole.tee.z, PHYS.wallInset - 1e-6), `${where} tee`).toBe(true);
        expect(onCourse(course, hole.cup.x, hole.cup.z, PHYS.wallInset - 1e-6), `${where} cup`).toBe(true);
        for (const obs of hole.obstacles) expect(onCourse(course, obs.x, obs.z, obstacleRadius(obs.type) - 0.2), `${where} ${obs.type}`).toBe(true);
      }
    }
    // A handful at most: were it common, the layouts asked for a par would want looking at.
    expect(stoodIn.length, stoodIn.join("; ")).toBeLessThanOrEqual(6);
  });
});

describe("the shelf", () => {
  it("refuses a book made by other code", () => {
    const shelf = createShelf();
    const book = books[0];
    expect(shelf.add({ ...book, fingerprint: "something else" })).toBe(false);
    expect(shelf.add({ ...book, version: GENERATOR_VERSION + 1 })).toBe(false);
    expect(shelf.size).toBe(0);
    expect(shelf.add(book)).toBe(true);
    expect(shelf.size).toBe(Object.keys(book.holes).length);
  });

  it("serves a booked hole before anything kept on the device", () => {
    const shelf = createShelf();
    shelf.add(books[0]);
    const [key, made] = Object.entries(books[0].holes)[0];
    const store = createHoleStore(null, { shelf });
    expect(store.read(key)).toBe(made);
  });

  it("loads books the way the game does, from the game's own files", async () => {
    const shelf = createShelf();
    const first = books.find((book) => book.name.startsWith("days-")).month;
    const taken = await loadBooks(shelf, booksFor(new Date(`${first}-15T12:00:00Z`)));
    expect(taken).toContain("world");
    expect(taken).toContain(`days-${first}`);
    expect(shelf.size).toBeGreaterThan(200);
  });

  it("asks for the world book and this month's and next month's days", () => {
    expect(booksFor(new Date(Date.UTC(2026, 11, 31)))).toEqual(["world", "days-2026-12", "days-2027-01"]);
  });
});

// How far ahead the book runs, as the owner's desk shows it (src/components/game/desk/ThisMonth.jsx).
describe("how far ahead the book runs", () => {
  it("knows the months it ships, from the files alone, and they are the books there are", () => {
    const months = bookedMonths();
    expect(months).toEqual(books.filter((book) => book.name.startsWith("days-")).map((book) => book.month).sort());
    expect(months).toEqual([...months].sort());
  });

  it("counts the months booked after this one, and stops at the first gap", () => {
    const months = ["2026-11", "2026-12", "2027-01", "2027-03"];
    expect(bookStanding(months, new Date("2026-11-20T12:00:00Z"))).toEqual({ last: "2027-01", left: 2 });
    expect(bookStanding(months, new Date("2026-12-31T23:59:59Z"))).toEqual({ last: "2027-01", left: 1 });
    expect(bookStanding(months, new Date("2027-01-01T00:00:00Z"))).toEqual({ last: "2027-01", left: 0 });
    expect(bookStanding(months, new Date("2027-02-01T00:00:00Z"))).toEqual({ last: null, left: 0 });
    expect(bookStanding(months, new Date("2027-03-15T00:00:00Z"))).toEqual({ last: "2027-03", left: 0 });
    expect(bookStanding([], new Date("2027-03-15T00:00:00Z"))).toEqual({ last: null, left: 0 });
  });

  // The book that ships runs years ahead (owner, 2026-11-10: to the end of 2029), so no phone makes its own daily.
  it("runs to the end of 2029 as shipped, with no month missing on the way", () => {
    // Counted from the book's own first month, so a book made again later (and longer) still passes.
    const months = bookedMonths();
    const standing = bookStanding(months, new Date(`${months[0]}-10T12:00:00Z`));
    expect(standing.last >= BOOK_THROUGH, `the book ends ${standing.last}`).toBe(true);
    expect(standing.left).toBe(months.length - 1);
    expect(standing.left).toBeGreaterThan(BOOK_LOW_MONTHS);
  });

  // The world book is made for a range of months too (which fair is on changes with the season): it must reach
  // every month there is a book of days for, or a month would have its days and not its fair's holes.
  it("has a world book that covers every month of days", () => {
    const world = books.find((book) => book.name === "world");
    const [y, m] = world.from.split("-").map(Number);
    const covered = new Set();
    for (let k = 0; k < world.months; k++) covered.add(new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7));
    for (const month of bookedMonths()) expect(covered.has(month), `the world book does not cover ${month}`).toBe(true);
  });
});
