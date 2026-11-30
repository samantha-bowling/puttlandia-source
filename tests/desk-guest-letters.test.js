import { describe, expect, it, vi } from "vitest";

// The desk reads guests' beta letters beside the account letters (src/lib/desk-data.js, src/lib/guest-letters.js).

const GUEST_ROWS = [
  { id: "a1", created_date: "2026-11-10T10:00:00.000Z", sender: "gaaaaaaaaaaaa", letter_json: JSON.stringify({ kind: "bug", text: "Ball fell through the bridge" }) },
  { id: "a2", created_date: "2026-11-11T10:00:00.000Z", sender: "gaaaaaaaaaaaa", letter_json: JSON.stringify({ kind: "bug", text: "Ball fell through the bridge again" }) },
  { id: "b1", created_date: "2026-11-12T10:00:00.000Z", sender: "gbbbbbbbbbbbb", letter_json: JSON.stringify({ kind: "thanks", text: "Lovely little nation" }) },
  { id: "late", created_date: "2026-12-02T10:00:00.000Z", sender: "gbbbbbbbbbbbb", letter_json: JSON.stringify({ kind: "idea", text: "Posted by hand after the beta" }) },
];
let guestRows = GUEST_ROWS;

vi.mock("@/lib/player-data", () => ({
  allProfiles: async () => [],
  allDeskMarks: async () => [],
  allGuestLetters: async () => {
    if (guestRows === null) throw new Error("unreadable");
    return guestRows;
  },
  allTerrainCandidates: async () => [],
  createDeskMark: async () => ({}),
  updateDeskMark: async () => ({}),
  deleteProfile: async () => ({}),
  getProfile: async () => ({}),
  readProfile: () => ({ save: {} }),
}));

const { loadDesk } = await import("@/lib/desk-data");

describe("the desk's letters", () => {
  it("include guests' beta letters, marked as a guest's, each browser counted as one writer, none after the beta", async () => {
    guestRows = GUEST_ROWS;
    const data = await loadDesk();
    expect(data.letters.map((letter) => letter.text)).toEqual(["Lovely little nation", "Ball fell through the bridge again", "Ball fell through the bridge"]);
    expect(data.letters.every((letter) => letter.guest === true && !("sender" in letter))).toBe(true);
    const writers = new Set(data.letters.map((letter) => data.from.get(letter.id)));
    expect(writers.size).toBe(2);
  });

  it("still open when the guests' table cannot be read", async () => {
    guestRows = null;
    const data = await loadDesk();
    expect(data.letters).toEqual([]);
  });
});
