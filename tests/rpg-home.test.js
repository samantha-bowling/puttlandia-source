import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept, decline } from "@/rpg/runtime";
import { sceneAt } from "@/rpg/quests/engine";
import { defsFor } from "@/rpg/quests/index";
import { questSeen, questTick } from "@/rpg/quests/runtime";
import { slotsFor } from "@/rpg/mount";
import { hasHome, townPlaceOf } from "@/rpg/home";
import { HomeDoor, HomeScreen } from "@/rpg/ui/Home";
import { TOWN, homeSpots, placedModels, plotPieces, plotSpot, villagePieces, villageSpurs } from "@/game/town-layout";

// The player's cottage (docs/home.md): it becomes theirs in the prologue, when the Clerk hands over the key; from then
// on its door is in Puttington, at the plot behind the golf ball, and the home screen is theirs.

const DAY = "2026-11-10";
const AT = Date.parse(`${DAY}T12:00:00Z`);
function read(state, building) {
  const scene = sceneAt(state.quests, defsFor(state.quests, DAY), { building });
  return questSeen(state, scene.quest, { now: AT }).state;
}

describe("the cottage becomes the player's", () => {
  it("when the Clerk hands over the key, and not before", () => {
    expect(hasHome(emptyState())).toBe(false);
    expect(hasHome(decline(emptyState(), AT))).toBe(false);
    let state = questTick(accept(emptyState(), AT), { now: AT }).state;
    expect(hasHome(state)).toBe(false);
    for (const building of ["records", "records"]) state = read(state, building);
    expect(hasHome(state)).toBe(false);
    state = read(state, "records"); // "It has a garden. The garden has opinions."
    expect(hasHome(state)).toBe(true);
    // The first visit plays the story's line at the cottage, and it stays theirs after.
    expect(sceneAt(state.quests, defsFor(state.quests, DAY), { building: "cottage" })).not.toBe(null);
    state = read(state, "cottage");
    expect(hasHome(state)).toBe(true);
  });

  it("opens its door in town and its screen, only then", () => {
    let state = questTick(accept(emptyState(), AT), { now: AT }).state;
    expect(slotsFor(state)["town.home"]).toBe(null);
    expect(slotsFor(state)["home.screen"]).toBe(null);
    for (const building of ["records", "records", "records"]) state = read(state, building);
    expect(slotsFor(state)["town.home"]).toBe(HomeDoor);
    expect(slotsFor(state)["home.screen"]).toBe(HomeScreen);
  });

  it("is walked to in town as the plot", () => {
    expect(townPlaceOf("cottage")).toBe("plot");
    expect(townPlaceOf("records")).toBe("records");
  });
});

describe("the plot behind the golf ball", () => {
  it("is a plot, not a home: nobody lives there, so it has no household, ties or fence", () => {
    const spot = TOWN.village.find((entry) => entry.id === TOWN.plot.home);
    expect(spot.kind).toBe("plot");
    expect(homeSpots().some((home) => home.id === spot.id)).toBe(false);
    expect(villagePieces().some((piece) => piece.id.startsWith(`${spot.id}:fence`))).toBe(false);
  });

  it("has a garden path to its door, and its board stands beside it", () => {
    const spur = villageSpurs().find((entry) => entry.id === TOWN.plot.home);
    expect(spur).toBeTruthy();
    const { door } = plotSpot();
    expect(Math.hypot(door.x, door.z)).toBeGreaterThan(TOWN.loop.radius);
    const [board] = plotPieces();
    expect(board.kind).toBe("board");
    expect(board.own).toBe(true);
    expect(placedModels().some((model) => model.id === board.id)).toBe(true);
  });
});
