import { describe, expect, it } from "vitest";
import { openMinistryDoor } from "@/lib/ministry-door";

// The door to Ministry Permits (src/lib/ministry-door.js). In Node there is no browser, so the flag reads off.

describe("the door", () => {
  it("stays shut with the flag off, and says so", async () => {
    await expect(openMinistryDoor()).resolves.toBe(false);
  });
});
