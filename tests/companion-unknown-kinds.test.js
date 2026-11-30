import { describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { alongCompanion, isKnown, paradeCompanion, teeCompanion } from "@/rpg/companions/care";
import { nameOf } from "@/rpg/ui/Companion";
import { homeWaits } from "@/rpg/mount";

// Review A4 and A9 (2026-11-17): the save keeps companions of kinds this copy does not know (a newer copy's, from
// another device), so they survive. Nothing that shows one may trip over it: not the car's passenger seat or the heels
// (which threw, and took the car's bought upgrades off the map), not the cottage's pink dot (which never cleared), not
// the parade. A name this copy does not know shows as the kind, never a raw key.

const DAY = "2026-11-17";
const playing = (companions) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } }, companions });
const newer = { id: "c00000001", kind: "glass-hedgehog", coat: "frosted", name: "zephyrine", since: DAY };
const goat = { id: "c00000002", kind: "goat", coat: "cream", name: "biscuit", since: DAY };

describe("a companion of a kind this copy does not know", () => {
  it("never comes along or sits by the tee, and the parade takes the first one it knows", () => {
    const state = playing({ list: [newer, goat], deal: 0, along: { id: newer.id, at: 1 }, tee: { id: newer.id, at: 1 } });
    expect(isKnown(newer)).toBe(false);
    expect(isKnown(goat)).toBe(true);
    expect(alongCompanion(state)).toBe(null);
    expect(teeCompanion(state)).toBe(null);
    expect(paradeCompanion(state)?.id).toBe(goat.id);
    expect(paradeCompanion(playing({ list: [newer], deal: 0 }))).toBe(null);
  });

  it("leaves no pink dot on the cottage that care could never clear", () => {
    expect(homeWaits(playing({ list: [newer], deal: 0 }), DAY)).toBe(false);
    expect(homeWaits(playing({ list: [newer, goat], deal: 0 }), DAY)).toBe(true);
  });

  it("is named by its kind when the name is one this copy has no words for", () => {
    expect(nameOf(goat, "en")).not.toMatch(/^compName_/);
    expect(nameOf({ ...goat, name: "zephyrine" }, "en")).toBe("Goat");
  });
});
