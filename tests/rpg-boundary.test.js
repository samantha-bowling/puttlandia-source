import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The RPG layer's one rule (src/rpg/README.md, docs/rpg-design.md 4.4): nothing outside src/rpg/ imports it. Shared
// systems never depend on the layer, so turning it off leaves the game exactly as it is.

const ROOT = join(__dirname, "..", "src");

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(js|jsx)$/.test(name) ? [path] : [];
  });
}

// Any quoted path (import, dynamic import, import.meta.glob, a template literal, a re-export) that starts like a
// module path and has an "rpg" folder in it: "@/rpg/x", "../rpg", "@/lib/../rpg/ledger", `@/rpg/${name}`, "/src/rpg/*.js".
const IMPORTS_RPG = /["'`](?:@\/|\.{1,2}\/|\/src\/)(?:[^"'`\n]*\/)?rpg(?:\/|["'`])/;

// The one door (src/lib/ministry-door.js): the only file outside src/rpg/ that may load the layer, and only dynamically.
const DOOR = "lib/ministry-door.js";

describe("the RPG layer's boundary", () => {
  it("is imported by nothing outside src/rpg/ but its door", () => {
    const offenders = files(ROOT)
      .filter((path) => !relative(ROOT, path).startsWith("rpg/") && relative(ROOT, path) !== DOOR)
      .filter((path) => IMPORTS_RPG.test(readFileSync(path, "utf8")))
      .map((path) => relative(ROOT, path));
    expect(offenders, "only src/rpg/ may import src/rpg/").toEqual([]);
  });

  it("lets the door load the layer only dynamically, behind the flag", () => {
    const door = readFileSync(join(ROOT, DOOR), "utf8");
    const code = door.replace(/^\s*\/\/.*$/gm, "");
    expect(code).not.toMatch(/(from|import)\s+["'`][^"'`]*rpg/);
    expect(code).toMatch(/import\(\s*["']@\/rpg\/mount\.js["']\s*\)/);
    expect(code.indexOf("isMinistryOn()")).toBeGreaterThan(-1);
    expect(code.indexOf("isMinistryOn()")).toBeLessThan(code.indexOf('import("@/rpg/mount.js")'));
  });

  it("catches the ways an import could be written", () => {
    const caught = [
      'import { x } from "@/rpg/ledger";',
      'import x from "@/rpg";',
      'const m = import("@/rpg/tracks");',
      'import "../rpg/ledger";',
      'import "../../rpg";',
      'export { x } from "@/rpg/ledger";',
      'const all = import.meta.glob("../rpg/*.js");',
      'const all = import.meta.glob("/src/rpg/**/*.js");',
      "const m = import(`@/rpg/${name}`);",
      'import { x } from "@/lib/../rpg/ledger";',
    ];
    for (const line of caught) expect(IMPORTS_RPG.test(line), line).toBe(true);
    for (const line of ['import { x } from "@/lib/rpgish";', 'import { x } from "@/lib/relations";', 'const word = "the rpg layer";']) {
      expect(IMPORTS_RPG.test(line), line).toBe(false);
    }
  });
});
