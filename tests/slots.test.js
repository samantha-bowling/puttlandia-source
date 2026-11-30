import { afterEach, describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { Slot, SlotGuard, clearSlotsForTests, fillSlot, slotItems } from "@/lib/slots";

// Slots (src/lib/slots.jsx): where an optional layer's pieces appear on shared screens.

afterEach(() => clearSlotsForTests());

const Hello = ({ who = "you" }) => h("span", null, "hello ", who);
const Bye = () => h("span", null, "bye");

describe("slots", () => {
  it("are empty until filled, and draw nothing", () => {
    expect(slotItems("town.docket")).toEqual([]);
    expect(renderToString(h(Slot, { name: "town.docket" }))).toBe("");
  });

  it("hold items in order, replace an item with the same id, and take one out", () => {
    const removeHello = fillSlot("town.docket", { id: "hello", order: 2, Component: Hello });
    fillSlot("town.docket", { id: "bye", order: 1, Component: Bye });
    expect(slotItems("town.docket").map((item) => item.id)).toEqual(["bye", "hello"]);
    fillSlot("town.docket", { id: "bye", order: 3, Component: Bye });
    expect(slotItems("town.docket").map((item) => item.id)).toEqual(["hello", "bye"]);
    removeHello();
    removeHello();
    expect(slotItems("town.docket").map((item) => item.id)).toEqual(["bye"]);
  });

  it("are empty in the server render, even when filled", () => {
    fillSlot("town.docket", { id: "hello", Component: Hello });
    expect(renderToString(h(Slot, { name: "town.docket", who: "Sam" }))).toBe("");
  });

  it("refuse an item without an id or a Component", () => {
    expect(() => fillSlot("x", { Component: Hello })).toThrow();
    expect(() => fillSlot("x", { id: "a" })).toThrow();
  });

  it("draw nothing for a piece that throws, and leave the rest of the screen be", () => {
    expect(SlotGuard.getDerivedStateFromError(new Error("oops"))).toEqual({ failed: true });
    const guard = new SlotGuard({ label: "x/y", children: "drawn" });
    expect(guard.render()).toBe("drawn");
    guard.state = SlotGuard.getDerivedStateFromError(new Error("oops"));
    expect(guard.render()).toBeNull();
  });
});
