// The hole book: holes made, rated and checked ahead of time, shipped with the game, so a player never waits for
// the robot to play a hole they could have been given ready-made. docs/themed-challenges.md, "Pre-made holes".
//
// A book is exactly what the device's hole store keeps (src/lib/hole-service.js), made in advance: each hole filed
// under the generator's own key for it (`holeKey`), so asking for a booked hole costs nothing and gives the very
// hole the code would make. The generator is still the system; a book is its output, made early.
//
//   src/game/hole-book/world.json          every province's holes at every tier, and every championship, for the
//                                          fairs in the book's months too
//   src/game/hole-book/days-YYYY-MM.json   that month's daily, remix and weekly holes
//
// Made by `npm run holes:book` (scripts/hole-book.build.js) and checked by tests/hole-book.test.js. A book made
// by different code (another generator version, or a different HOLE_FINGERPRINT) is refused, never served: the
// worker then makes the hole as before.
import { HOLE_FINGERPRINT } from "@/game/generator";
import { GENERATOR_VERSION } from "@/game/version";

export const BOOK_FORMAT = 1;
// With fewer months than this booked ahead, the owner's desk says so: time enough to have the book made again.
export const BOOK_LOW_MONTHS = 6;
// The month the shipped book runs to (owner, 2026-11-10: the end of 2029). `npm run holes:book` makes every month
// from the one it is run in to this one unless told otherwise, and tests/hole-book.test.js holds the book to it.
// To run the book further, move this on and make the book again.
export const BOOK_THROUGH = "2029-12";

// Is this book made by this code? Anything else is refused.
export function bookFits(book) {
  return Boolean(book && book.format === BOOK_FORMAT && book.version === GENERATOR_VERSION && book.fingerprint === HOLE_FINGERPRINT && book.holes && typeof book.holes === "object");
}

// Booked holes, from every book put on the shelf.
export function createShelf() {
  const holes = new Map();
  const titles = [];
  return {
    // Returns true if the book was taken, false if it was refused.
    add(book) {
      if (!bookFits(book)) return false;
      for (const [key, made] of Object.entries(book.holes)) holes.set(key, made);
      titles.push(book.name);
      return true;
    },
    get(key) {
      return holes.get(key) || null;
    },
    has(key) {
      return holes.has(key);
    },
    get size() {
      return holes.size;
    },
    books: titles,
  };
}

// The book names a moment needs: the world, and the month's days and the next month's (a player who starts on the
// 31st plays tomorrow's hole from the next book).
export function booksFor(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const month = (year, index) => `${year + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  return ["world", `days-${month(y, m)}`, `days-${month(y, m + 1)}`];
}

// In the browser: load the books a moment needs onto a shelf. Each book is its own file, loaded only when asked
// for. Resolves to the names of the books taken; missing or refused books are simply not there.
// `import.meta.glob` is rewritten by the bundler (and by the test runner) into a list of loaders, one per file; it
// must be written out plainly for that to happen, so it is never tested for first.
const FILES = import.meta.glob("../game/hole-book/*.json");
// The months the game ships a book of days for ("YYYY-MM", in order), read from the files' names without loading any.
export function bookedMonths(files = FILES) {
  return Object.keys(files)
    .map((path) => /\/days-(\d{4}-\d{2})\.json$/.exec(path)?.[1])
    .filter(Boolean)
    .sort();
}

// How far ahead the book runs, for the owner's desk: { last, left } with `last` the last month in an unbroken run of
// booked months from this one ("YYYY-MM", or null when this month has no book) and `left` how many whole months
// after this one are booked. Past it, a device makes each day's hole itself, which on a phone is a wait.
export function bookStanding(months, now = new Date()) {
  const have = new Set(months);
  const name = (index) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  const start = now.getUTCFullYear() * 12 + now.getUTCMonth();
  if (!have.has(name(start))) return { last: null, left: 0 };
  let left = 0;
  while (have.has(name(start + left + 1))) left += 1;
  return { last: name(start + left), left };
}

export async function loadBooks(shelf, names) {
  const taken = [];
  for (const name of names) {
    const load = FILES[`../game/hole-book/${name}.json`];
    if (!load) continue;
    try {
      const module = await load();
      if (shelf.add(module.default || module)) taken.push(name);
    } catch {
      // A book that will not load is no worse than no book.
    }
  }
  return taken;
}
