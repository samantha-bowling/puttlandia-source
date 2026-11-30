import { beforeEach, describe, expect, it } from "vitest";
import { clearActivity, cuedPlace, getActivities, outstandingPlaces, setActivities } from "@/lib/activities";

describe("activities", () => {
  beforeEach(() => {
    setActivities("main", []);
    setActivities("rpg", []);
  });

  it("marks the places that have something outstanding", () => {
    setActivities("main", [{ id: "a", place: "post" }]);
    setActivities("rpg", [{ id: "b", place: "records" }]);
    expect([...outstandingPlaces(getActivities())].sort()).toEqual(["post", "records"]);
  });

  it("a source replaces only its own activities, and completed ones drop out", () => {
    setActivities("main", [{ id: "a", place: "post" }, { id: "c", place: "booth" }]);
    setActivities("rpg", [{ id: "b", place: "records" }]);
    setActivities("main", [{ id: "c", place: "booth" }]);
    expect([...outstandingPlaces(getActivities())].sort()).toEqual(["booth", "records"]);
  });

  it("dismisses one activity and keeps the rest", () => {
    setActivities("main", [{ id: "a", place: "post" }, { id: "b", place: "post" }]);
    clearActivity("main", "a");
    expect(outstandingPlaces(getActivities()).has("post")).toBe(true);
    clearActivity("main", "b");
    expect(outstandingPlaces(getActivities()).size).toBe(0);
  });

  it("keeps the same list when nothing changed", () => {
    setActivities("main", [{ id: "a", place: "post" }]);
    const before = getActivities();
    setActivities("main", [{ id: "a", place: "post" }]);
    expect(getActivities()).toBe(before);
  });
});

describe("the one arrow", () => {
  it("points at the most useful thing to do next", () => {
    expect(cuedPlace(new Set(["gazette", "post", "booth"]))).toBe("booth");
    expect(cuedPlace(new Set(["gazette", "clubhouse"]))).toBe("clubhouse");
  });

  it("points at a later layer's place only when nothing here is waiting", () => {
    expect(cuedPlace(new Set(["pet-parlour", "gazette"]))).toBe("gazette");
    expect(cuedPlace(new Set(["pet-parlour"]))).toBe("pet-parlour");
  });

  it("has nowhere to point when nothing is waiting", () => {
    expect(cuedPlace(new Set())).toBeNull();
  });
});
