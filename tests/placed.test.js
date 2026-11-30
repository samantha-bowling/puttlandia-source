import { afterEach, describe, expect, it, vi } from "vitest";
import { getPlaced, onPlacedTap, placedIn, resetPlaced, setPlaced, tapPlaced } from "@/lib/placed";

// Placed things (src/lib/placed.js; docs/design/m5-pastimes.md H1): each source replaces only its own.

afterEach(() => resetPlaced());

describe("setPlaced", () => {
  it("is empty until a layer places something", () => {
    expect(getPlaced()).toEqual([]);
  });

  it("replaces a source's list and leaves the others alone", () => {
    setPlaced("rpg-gnomes", [{ id: "g1", place: "puttington", spot: "green" }]);
    setPlaced("rpg-fishing", [{ id: "float", place: "puttington", spot: "duck-pond", dip: 2 }]);
    setPlaced("rpg-gnomes", [{ id: "g2", place: "puttington", spot: "fountain", nudge: 3 }]);
    expect(getPlaced().map((e) => `${e.source}:${e.id}`)).toEqual(["rpg-fishing:float", "rpg-gnomes:g2"]);
    setPlaced("rpg-gnomes", []);
    expect(getPlaced().map((e) => e.id)).toEqual(["float"]);
  });

  it("fills the defaults and drops entries without a place or spot", () => {
    setPlaced("a", [{ id: 1, place: "puttington", spot: "green", nudge: 11 }, { id: 2, place: "puttington" }, { id: 1, place: "x", spot: "y" }]);
    expect(getPlaced()).toEqual([{ source: "a", id: "1", place: "puttington", spot: "green", nudge: 3, height: 0.5, tap: false, dip: 0 }]);
  });

  it("does not tell anyone when nothing changed", () => {
    const list = [{ id: "g1", place: "puttington", spot: "green", params: { color: "#fff" } }];
    setPlaced("a", list);
    const before = getPlaced();
    setPlaced("a", [{ ...list[0], params: { color: "#fff" } }]);
    expect(getPlaced()).toBe(before);
    setPlaced("a", [{ ...list[0], dip: 1 }]);
    expect(getPlaced()).not.toBe(before);
  });

  it("filters by place", () => {
    setPlaced("a", [{ id: 1, place: "puttington", spot: "green" }, { id: 2, place: "stoneburrow", spot: "brook" }]);
    expect(placedIn(getPlaced(), "stoneburrow").map((e) => e.id)).toEqual(["2"]);
  });
});

describe("taps", () => {
  it("reach every listener, with the source", () => {
    const heard = vi.fn();
    const stop = onPlacedTap(heard);
    tapPlaced("rpg-gnomes", "g1");
    expect(heard).toHaveBeenCalledWith("g1", "rpg-gnomes");
    stop();
    tapPlaced("rpg-gnomes", "g1");
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
