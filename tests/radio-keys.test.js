import { describe, expect, it, vi } from "vitest";
import { radioKeys, radioTab, radioTarget } from "@/design/radio";

describe("a radio group's keys (docs/milestones-review.md, K5)", () => {
  it("moves on with Right and Down, back with Left and Up, wrapping round", () => {
    expect(radioTarget("ArrowRight", 3, 0)).toBe(1);
    expect(radioTarget("ArrowDown", 3, 2)).toBe(0);
    expect(radioTarget("ArrowLeft", 3, 0)).toBe(2);
    expect(radioTarget("ArrowUp", 3, 1)).toBe(0);
  });

  it("goes to the ends with Home and End, and ignores every other key", () => {
    expect(radioTarget("Home", 4, 2)).toBe(0);
    expect(radioTarget("End", 4, 0)).toBe(3);
    expect(radioTarget("Enter", 4, 0)).toBeNull();
    expect(radioTarget("a", 4, 0)).toBeNull();
    expect(radioTarget("ArrowRight", 0, 0)).toBeNull();
  });

  it("starts from the first choice when none is chosen", () => {
    expect(radioTarget("ArrowRight", 3, -1)).toBe(1);
    expect(radioTarget("ArrowRight", 3, 7)).toBe(1);
  });

  it("gives the chosen choice the only Tab stop, or the first when none is", () => {
    expect([0, 1, 2].map((i) => radioTab(i, 1, 3))).toEqual([-1, 0, -1]);
    expect([0, 1, 2].map((i) => radioTab(i, -1, 3))).toEqual([0, -1, -1]);
    expect([0, 1, 2].map((i) => radioTab(i, 5, 3))).toEqual([0, -1, -1]);
  });

  it("chooses and focuses the new choice, and leaves modified keys alone", () => {
    const radios = [{ focus: vi.fn() }, { focus: vi.fn() }];
    const choose = vi.fn();
    const onRadio = { closest: () => ({}) };
    const event = { key: "ArrowRight", target: onRadio, preventDefault: vi.fn(), currentTarget: { querySelectorAll: () => radios } };
    radioKeys(event, 2, 0, choose);
    expect(choose).toHaveBeenCalledWith(1);
    expect(radios[1].focus).toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();

    const ctrl = { ...event, ctrlKey: true, preventDefault: vi.fn() };
    choose.mockClear();
    radioKeys(ctrl, 2, 0, choose);
    expect(choose).not.toHaveBeenCalled();
    expect(ctrl.preventDefault).not.toHaveBeenCalled();

    const elsewhere = { ...event, target: { closest: () => null }, preventDefault: vi.fn() };
    radioKeys(elsewhere, 2, 0, choose);
    expect(choose).not.toHaveBeenCalled();
    expect(elsewhere.preventDefault).not.toHaveBeenCalled();
  });
});
