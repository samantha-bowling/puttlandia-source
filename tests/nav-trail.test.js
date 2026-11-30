import { describe, expect, it } from "vitest";
import { cleanTrail, isPlace, placeBefore, visit } from "@/lib/nav-trail";

// Back goes where the player was (owner, 2026-11-16): src/lib/nav-trail.js.
const walk = (...hrefs) => hrefs.reduce((trail, href) => visit(trail, href), []);

describe("the trail Back follows", () => {
  it("goes back to the place before, not to the menu", () => {
    const trail = walk("/", "/town", "/town?at=post", "/friends");
    expect(trail).toEqual(["/", "/town?at=post", "/friends"]);
    expect(placeBefore(trail, "/friends")).toBe("/town?at=post");
    expect(placeBefore(visit(trail, "/town?at=post"), "/town?at=post")).toBe("/");
  });

  it("shrinks when the player goes back, by a Back key or the browser's", () => {
    const trail = walk("/", "/town?at=post", "/friends", "/town?at=post");
    expect(trail).toEqual(["/", "/town?at=post"]);
  });

  it("never loops: coming back to a place by any door cuts the trail back to it", () => {
    // Puttington, into the Pro Shop, then the shop's own link to town (not Back): Back from town is the menu.
    const trail = walk("/", "/town?at=proshop", "/shop", "/town");
    expect(trail).toEqual(["/", "/town"]);
    expect(placeBefore(trail, "/town")).toBe("/");
    expect(walk("/", "/town", "/shop", "/garage", "/town", "/world")).toEqual(["/", "/town", "/world"]);
  });

  it("never comes back into a hole or a sign-in page", () => {
    expect(isPlace("/play?mode=daily")).toBe(false);
    expect(isPlace("/login")).toBe(false);
    const trail = walk("/", "/play?mode=daily", "/town", "/passport");
    expect(trail).toEqual(["/", "/town", "/passport"]);
    // From a hole, Back is the last place visited.
    expect(placeBefore(trail, "/play?mode=daily")).toBe("/passport");
  });

  it("has nowhere to go on the first screen of a visit, so the screen's usual place is used", () => {
    expect(placeBefore(walk("/passport"), "/passport")).toBe(null);
    expect(placeBefore([], "/passport")).toBe(null);
  });

  it("keeps only addresses in the game, and only twenty", () => {
    expect(cleanTrail(["https://evil.example", "//evil.example", "/\\evil.example", 7, "/town"])).toEqual(["/town"]);
    expect(walk(...Array.from({ length: 30 }, (_, i) => (i % 2 ? `/a${i}` : `/b${i}`)))).toHaveLength(20);
  });
});
