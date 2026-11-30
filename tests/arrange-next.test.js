import { expect, it } from "vitest";
import { askArrange, takeArrange } from "@/rpg/arrange-next";

it("opens Arrange once, and only soon after Put it out", () => {
  expect(takeArrange(1000)).toBe(false);
  askArrange(1000);
  expect(takeArrange(30000)).toBe(true);
  expect(takeArrange(30001)).toBe(false);
  askArrange(1000);
  expect(takeArrange(1000 + 61000)).toBe(false);
});
