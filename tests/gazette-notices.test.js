import { afterEach, describe, expect, it, vi } from "vitest";
import { noticesFor, resetGazetteNotices, setGazetteNotices } from "@/lib/gazette-notices";

// The Gazette's notices (src/lib/gazette-notices.js): a layer's lines in the player's own copy, capped by the paper.

afterEach(() => resetGazetteNotices());

const DAY = "2026-11-20";
const line = (id, text = "A gnome was reported in two places at once.") => ({ id, kind: "line", text });
const ballot = (id) => ({ id, kind: "ballot", question: "A statue for the square?", options: [{ id: "yes", text: "Yes" }, { id: "no", text: "No" }], chosen: null, onChoose: () => {} });

describe("the Gazette's notices", () => {
  it("are nothing at all with no layer", () => {
    expect(noticesFor(DAY)).toEqual({ line: null, ballot: null, circular: null });
  });

  it("print one line a day and one ballot, whatever is offered", () => {
    setGazetteNotices("a", () => [line("a1"), line("a2"), ballot("b1")]);
    setGazetteNotices("b", () => [line("b1"), ballot("b2")]);
    const { line: l, ballot: b } = noticesFor(DAY);
    expect(["a1", "a2", "b1"]).toContain(l.id);
    expect(["b1", "b2"]).toContain(b.id);
  });

  it("pick the day's line by the day's seed, the same however the sources were added", () => {
    setGazetteNotices("a", () => [line("a1"), line("a2")]);
    setGazetteNotices("b", () => [line("b1")]);
    const first = noticesFor(DAY).line.id;
    resetGazetteNotices();
    setGazetteNotices("b", () => [line("b1")]);
    setGazetteNotices("a", () => [line("a2"), line("a1")]);
    expect(noticesFor(DAY).line.id).toBe(first);
    const days = ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25"].map((d) => noticesFor(d).line.id);
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it("drop what is not a notice, and a source that fails", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setGazetteNotices("bad", () => {
      throw new Error("no");
    });
    setGazetteNotices("odd", () => [{ id: "x", kind: "headline", text: "LEAD STORY" }, { id: "y", kind: "line", text: " " }, { ...ballot("z"), options: [{ id: "only", text: "Only" }] }]);
    expect(noticesFor(DAY)).toEqual({ line: null, ballot: null, circular: null });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("print one Court Circular a day, and only a well-made one", () => {
    setGazetteNotices("a", () => [{ id: "c1", kind: "circular", head: "Court Circular", text: "By command of the Crown." }, { id: "c2", kind: "circular", head: "Court Circular", text: " " }]);
    expect(noticesFor(DAY).circular).toMatchObject({ id: "c1", source: "a" });
    expect(noticesFor(DAY).line).toBe(null);
  });

  it("go when their layer goes", () => {
    const stop = setGazetteNotices("a", () => [line("a1")]);
    expect(noticesFor(DAY).line.id).toBe("a1");
    stop();
    expect(noticesFor(DAY).line).toBe(null);
  });
});
