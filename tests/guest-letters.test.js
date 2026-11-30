import { beforeEach, describe, expect, it, vi } from "vitest";

// Guests' letters to the Ministry, during the beta only (owner, 2026-11-16; src/lib/guest-letters.js).

const store = new Map();
globalThis.window = { localStorage: { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key), clear: () => store.clear() } };

const created = [];
let refuse = false;
vi.mock("@/lib/player-data", () => ({
  createGuestLetter: vi.fn(async (row) => {
    if (refuse) throw new Error("offline");
    created.push(row);
    return { id: "x" };
  }),
}));

const { GUEST_LETTERS_UNTIL, GUEST_SENDER, cleanGuestRecord, guestLetterProblem, guestLetterRow, guestLetters, guestLettersOpen, guestRecord, postGuestLetter, readGuestLetter } = await import("@/lib/guest-letters");
const { betaNote } = await import("@/components/game/BetaCard");

const BEFORE = Date.parse("2026-11-20T18:00:00Z");
const LAST_MINUTE = Date.parse("2026-12-01T07:59:00Z"); // 11:59 pm, November 30, Pacific
const AFTER = Date.parse("2026-12-01T08:00:00Z"); // midnight, December 1, Pacific
const SENDER = "gabcdef123456";

const row = (overrides = {}) => ({
  id: "65a1b2c3d4e5f6a7b8c9d0e1",
  created_date: "2026-11-20T18:00:00.000Z",
  sender: SENDER,
  letter_json: JSON.stringify({ id: "anything", kind: "bug", text: "The windmill ate my ball", day: "2030-01-01", at: 9e15, context: { screen: "play:daily", version: 3, graphics: "auto", browser: "Safari 18 on iOS" } }),
  ...overrides,
});

describe("guests' letters", () => {
  beforeEach(() => {
    created.length = 0;
    refuse = false;
    window.localStorage.clear();
  });

  it("are taken until midnight Pacific time at the start of December 1, and not after", () => {
    expect(GUEST_LETTERS_UNTIL).toBe(Date.parse("2026-12-01T00:00:00-08:00"));
    expect(guestLettersOpen(BEFORE)).toBe(true);
    expect(guestLettersOpen(LAST_MINUTE)).toBe(true);
    expect(guestLettersOpen(AFTER)).toBe(false);
    const record = cleanGuestRecord(null);
    expect(guestLetterProblem({ kind: "bug", text: "hello" }, record, LAST_MINUTE)).toBe(null);
    expect(guestLetterProblem({ kind: "bug", text: "hello" }, record, AFTER)).toBe("closed");
  });

  it("end with the beta, and the beta stamp ends with them, by date alone", async () => {
    const { BETA_ENDS, inBeta } = await import("@/lib/beta");
    expect(GUEST_LETTERS_UNTIL).toBe(BETA_ENDS);
    expect(inBeta(LAST_MINUTE)).toBe(true);
    expect(inBeta(AFTER)).toBe(false);
  });

  it("leave the stamp off the menu since 30 November, while guests may still post until the beta ends (owner)", async () => {
    const { showBetaStamp, inBeta } = await import("@/lib/beta");
    expect(showBetaStamp(LAST_MINUTE)).toBe(false);
    expect(inBeta(LAST_MINUTE)).toBe(true);
  });

  it("say so on the beta card: guests may post until November 30, then sign in; signed-in players are not told", () => {
    expect(betaNote(false, BEFORE)).toBe("betaGuestNote");
    expect(betaNote(false, AFTER)).toBe("betaClosedNote");
    expect(betaNote(true, BEFORE)).toBe("betaSignedNote");
    expect(betaNote(true, AFTER)).toBe("betaSignedNote");
  });

  it("are refused when empty, of no known kind, or past the day's allowance of three", () => {
    const record = cleanGuestRecord({ sender: SENDER, days: ["2026-11-20", "2026-11-20"] });
    expect(guestLetterProblem({ kind: "rant", text: "hi" }, record, BEFORE)).toBe("kind");
    expect(guestLetterProblem({ kind: "idea", text: "   " }, record, BEFORE)).toBe("empty");
    expect(guestLetterProblem({ kind: "idea", text: "hi" }, record, BEFORE)).toBe(null);
    const full = cleanGuestRecord({ sender: SENDER, days: ["2026-11-20", "2026-11-20", "2026-11-20"] });
    expect(guestLetterProblem({ kind: "idea", text: "hi" }, full, BEFORE)).toBe("today");
  });

  it("carry the letter, cleaned as a save's letter is, and a random code: nothing else", () => {
    const made = guestLetterRow({ kind: "bug", text: "  Bad\u0000 ball  ", context: { screen: "play:daily", browser: "Mozilla/5.0 (secret)", name: "Sam" }, email: "a@b.c" }, SENDER, BEFORE, "abc123");
    expect(Object.keys(made).sort()).toEqual(["letter_json", "sender"]);
    expect(JSON.parse(made.letter_json)).toEqual({ id: "abc123", kind: "bug", text: "Bad ball", day: "2026-11-20", at: BEFORE, context: { screen: "play:daily" } });
    expect(guestLetterRow({ kind: "bug", text: "hi" }, "not-a-code", BEFORE)).toBe(null);
  });

  it("are posted once, with a fresh code kept in this browser, and the allowance spent only on a letter that arrived", async () => {
    refuse = true;
    expect(await postGuestLetter({ kind: "idea", text: "More windmills" }, BEFORE)).toBe(false);
    expect(guestRecord().days).toEqual([]);
    refuse = false;
    expect(await postGuestLetter({ kind: "idea", text: "More windmills" }, BEFORE)).toBe(true);
    expect(created).toHaveLength(1);
    const { sender } = guestRecord();
    expect(sender).toMatch(GUEST_SENDER);
    expect(created[0].sender).toBe(sender);
    await postGuestLetter({ kind: "idea", text: "Two" }, BEFORE);
    await postGuestLetter({ kind: "idea", text: "Three" }, BEFORE);
    expect(await postGuestLetter({ kind: "idea", text: "Four" }, BEFORE)).toBe(false);
    expect(created).toHaveLength(3);
    expect(created.every((entry) => entry.sender === sender)).toBe(true);
    expect(await postGuestLetter({ kind: "idea", text: "Too late" }, AFTER)).toBe(false);
    expect(created).toHaveLength(3);
  });

  it("are read on the desk by the platform's own date, never the browser's, and none dated after the beta", () => {
    const letter = readGuestLetter(row());
    expect(letter).toMatchObject({ id: "guest-65a1b2c3d4e5f6a7b8c9d0e1", kind: "bug", text: "The windmill ate my ball", day: "2026-11-20", at: BEFORE, guest: true, sender: SENDER });
    expect(readGuestLetter(row({ created_date: "2026-12-01T08:00:00.000Z" }))).toBe(null);
    expect(readGuestLetter(row({ created_date: "2026-12-01T07:59:59.000Z" }))).not.toBe(null);
    expect(readGuestLetter(row({ sender: "Sam <a@b.c>" }))).toBe(null);
    expect(readGuestLetter(row({ letter_json: "{not json" }))).toBe(null);
    expect(readGuestLetter(row({ letter_json: JSON.stringify({ kind: "bug", text: "" }) }))).toBe(null);
    expect(readGuestLetter(row({ created_date: undefined }))).toBe(null);
  });

  it("read the platform's time as UTC, as Base44 writes it (no offset, microseconds)", () => {
    // 3:20 pm on November 16 in Bellevue: still the 16th in UTC, so the desk shows it today, not tomorrow.
    const letter = readGuestLetter(row({ created_date: "2026-11-16T23:20:00.123456" }));
    expect(letter.at).toBe(Date.parse("2026-11-16T23:20:00.123Z"));
    expect(letter.day).toBe("2026-11-16");
    expect(readGuestLetter(row({ created_date: "2026-12-01T07:59:59.999999" }))).not.toBe(null);
    expect(readGuestLetter(row({ created_date: "2026-12-01T08:00:00.000000" }))).toBe(null);
    expect(readGuestLetter(row({ created_date: "2026-11-16T15:20:00-08:00" })).at).toBe(Date.parse("2026-11-16T23:20:00Z"));
  });

  it("from one browser are capped on the desk at three a day and twenty in all, whatever was written by hand", () => {
    const rows = [];
    for (let day = 1; day <= 10; day++) {
      for (let n = 0; n < 5; n++) rows.push(row({ id: `r${day}x${n}`, created_date: `2026-11-${String(day).padStart(2, "0")}T1${n}:00:00.000Z` }));
    }
    rows.push(row({ id: "other", sender: "gzzzzzzzzzzzz" }));
    const letters = guestLetters(rows);
    const mine = letters.filter((letter) => letter.sender === SENDER);
    expect(mine).toHaveLength(20);
    const perDay = new Map();
    for (const letter of mine) perDay.set(letter.day, (perDay.get(letter.day) || 0) + 1);
    expect(Math.max(...perDay.values())).toBe(3);
    expect(letters.some((letter) => letter.sender === "gzzzzzzzzzzzz")).toBe(true);
    expect(letters.map((letter) => letter.at)).toEqual([...letters.map((letter) => letter.at)].sort((x, y) => y - x));
  });
});
