import { describe, expect, it } from "vitest";
import { DISTRICTS, FAIRS, ownDistrict } from "@/game/district-layout";
import { cleanSummary, lookChanges, lookCounts, lookMark, lookPlaces, lookPrint, lookStates, lookSummary, looksMessage } from "@/lib/desk-looks";
import { TRANSLATIONS } from "@/lib/strings";

const EN = TRANSLATIONS.en;

const places = lookPlaces(2026);
const mark = (row, status, extra = {}) => ({ id: `m-${row.id}`, kind: "look", key: row.id, status, data: { ...lookMark(row, status === "needs" ? "needs" : "approved", "", "2026-11-12").data, ...extra } });

describe("looks on the owner's desk", () => {
  it("lists every hand-made district and every season's fair once, each with a name", () => {
    expect(places.length).toBe(Object.keys(DISTRICTS).length + Object.keys(FAIRS).length);
    expect(new Set(places.map((place) => place.id)).size).toBe(places.length);
    for (const place of places) expect(place.name, place.id).not.toBe(place.id);
  });

  it("gives a fair the same fingerprint every year, since only its people change", () => {
    for (const season of Object.keys(FAIRS)) expect(lookPrint(ownDistrict(`${season}-fair-2027`)), season).toBe(lookPrint(ownDistrict(`${season}-fair-2026`)));
  });

  it("gives every place a fingerprint of its own", () => {
    const prints = places.map((place) => lookPrint(place.district));
    expect(new Set(prints).size).toBe(prints.length);
  });

  it("moves the fingerprint when the look moves, and not when only the cast does", () => {
    const base = DISTRICTS["soggy-bottom"];
    expect(lookPrint({ ...base, residents: [] })).toBe(lookPrint(base));
    expect(lookPrint({ ...base, ground: "#000000" })).not.toBe(lookPrint(base));
    expect(lookPrint({ ...base, props: base.props.slice(1) })).not.toBe(lookPrint(base));
  });

  it("starts every place fresh, and keeps an approval only for the version approved", () => {
    expect(lookStates(places, []).every((row) => row.state === "fresh")).toBe(true);
    const [first] = lookStates(places, []);
    const marks = [mark(first, "approved")];
    expect(lookStates(places, marks).find((row) => row.id === first.id).state).toBe("approved");
    const edited = places.map((place) => (place.id === first.id ? { ...place, district: { ...place.district, ground: "#123456" } } : place));
    const row = lookStates(edited, marks).find((item) => item.id === first.id);
    expect(row.state).toBe("changed");
    expect(row.changes.map((change) => change.kind)).toEqual(["colours"]);
  });

  it("says in words what changed: colours, things added and taken away, buildings, the layout", () => {
    const before = lookSummary(DISTRICTS["soggy-bottom"]);
    const after = { ...before, colours: { ...before.colours, ground: "#000000" }, props: { ...before.props, "lily-pads-b0c5d0": (before.props["lily-pads-b0c5d0"] || 0) + 2, "bunting-run-2ac207": 0 }, buildings: [...before.buildings, "new-hut"], streets: before.streets + 1 };
    const changes = lookChanges(before, after);
    expect(changes.map((change) => change.kind)).toEqual(["colours", "added", "removed", "buildings", "layout"]);
    expect(changes[1].vars.list).toContain("2 lily pads");
    for (const change of changes) expect(EN[change.key], change.key).toBeTruthy();
    expect(lookChanges(before, before).map((change) => change.kind)).toEqual(["moved"]);
  });

  it("orders changed, needs work, fresh, approved, and counts them", () => {
    const rows = lookStates(places, []);
    const marks = [mark(rows[0], "approved", { print: "00000000" }), mark(rows[1], "needs"), mark(rows[2], "approved")];
    const states = lookStates(places, marks);
    expect(states.slice(0, 2).map((row) => row.state)).toEqual(["changed", "needs"]);
    expect(states.at(-1).state).toBe("approved");
    expect(lookCounts(states)).toMatchObject({ changed: 1, needs: 1, approved: 1, waiting: places.length - 1 });
  });

  it("trusts nothing a stored mark says", () => {
    const [row] = lookStates(places, []);
    const hostile = [{ kind: "look", key: row.id, status: "needs", data: { print: "<script>", day: "tomorrow", note: "line one\nline two\u0007" + "x".repeat(400), summary: { props: { "<b>": 3, ok: -1, "real-asset": 2 }, colours: { ground: "red" }, buildings: ["fine", 5, "<i>"] } } }];
    const read = lookStates(places, hostile).find((item) => item.id === row.id);
    expect(read.day).toBe("");
    expect([...read.note].every((ch) => ch.charCodeAt(0) >= 32)).toBe(true);
    expect(read.note.length).toBeLessThanOrEqual(280);
    expect(cleanSummary(hostile[0].data.summary)).toEqual({ buildings: ["fine"], streets: 0, features: 0, gates: 0, props: { "real-asset": 2 }, colours: {} });
  });

  it("writes an approval or a request for work, and nothing else", () => {
    const [row] = lookStates(places, []);
    expect(lookMark(row, "approved", "ignored", "2026-11-12").data).toMatchObject({ print: row.print, note: "", day: "2026-11-12" });
    expect(lookMark(row, "needs", "  The toad   should be green ", "2026-11-12").data.note).toBe("The toad should be green");
    expect(() => lookMark(row, "declined", "", "2026-11-12")).toThrow();
  });

  it("copies the notes asking for work as one message, naming each place's file", () => {
    const rows = lookStates(places, []);
    const marks = [{ ...mark(rows[0], "needs"), data: { ...mark(rows[0], "needs").data, note: "Greener toad" } }];
    const text = looksMessage(lookStates(places, marks));
    expect(text).toContain("Greener toad");
    expect(text).toContain(rows[0].district.id);
    expect(looksMessage(lookStates(places, []))).toBe("");
  });
});
