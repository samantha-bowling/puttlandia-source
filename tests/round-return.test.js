import { describe, expect, it } from "vitest";
import { roundReturn } from "@/routes/play";
import { splitHref } from "@/lib/nav-trail";

// Where Continue, Quit and Back go from a hole (owner, 2026-11-16): never the menu by accident.
describe("leaving a hole", () => {
  const menu = { to: "/" };
  const clubhouse = splitHref("/modes");
  const postOffice = splitHref("/friends");
  const passport = splitHref("/passport");

  it("goes on to Puttington after the daily or quick play started from the menu", () => {
    expect(roundReturn("daily", false, menu)).toEqual({ to: "/town", search: undefined });
    expect(roundReturn("quick", false, null)).toEqual({ to: "/town", search: undefined });
  });

  it("goes back where it was started from anywhere else", () => {
    expect(roundReturn("daily", false, clubhouse)).toEqual(clubhouse);
    expect(roundReturn("weekly", false, clubhouse)).toEqual(clubhouse);
    expect(roundReturn("remix", false, clubhouse)).toEqual(clubhouse);
    expect(roundReturn("duel", false, postOffice)).toEqual(postOffice);
    expect(roundReturn("daily", true, passport)).toEqual(passport);
    expect(splitHref("/town?at=post")).toEqual({ to: "/town", search: { at: "post" } });
  });

  it("keeps a map hole, a built hole and a draft on their own screens", () => {
    expect(roundReturn("world", false, menu).to).toBe("/world");
    expect(roundReturn("custom", false, clubhouse).to).toBe("/community");
    expect(roundReturn("draft", false, clubhouse).to).toBe("/builder");
  });

  it("goes to the menu only on a visit that started on the hole", () => {
    expect(roundReturn("weekly", false, null)).toEqual({ to: "/", search: undefined });
  });
});
