import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { DESK_SLOTS, deskSlotOpen } from "@/lib/desk-slots";
import { FLAGS_OFF } from "@/lib/flags";

// The owner's desk's boundary (milestone 6, step 6.13; docs/design/m6-companions-conversations-desk.md 7). The owner
// wants no admin feature reachable by a bad actor: every power is in the data rules, the desk and src/rpg/ never import
// each other, nothing on a player's screen leads to the desk, and no debug control reaches a published build.

const SRC = join(__dirname, "..", "src");
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(js|jsx)$/.test(name) ? [path] : [];
  });
const rel = (path) => relative(SRC, path).split("\\").join("/");
const ALL = files(SRC);
const read = (path) => readFileSync(path, "utf8");
// Code without its comments, roughly: enough that a comment naming /surveyor is not a link.
const code = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

// The desk's own screens: its components, the surveyor's review pieces it shows, and its two routes.
const isDesk = (path) => rel(path).startsWith("components/game/desk/") || rel(path).startsWith("components/game/surveyor/") || /^routes\/surveyor(_\.builder)?\.jsx$/.test(rel(path));
// Its pure helpers (src/lib/desk*.js, and the citizen check's model check).
const isDeskLib = (path) => /^lib\/desk(-[a-z-]+)?\.js$/.test(rel(path)) || rel(path) === "lib/asset-check.js";
const isLayer = (path) => rel(path).startsWith("rpg/");
const IMPORTS_DESK = /["'`](?:@\/|\.{1,2}\/)(?:[^"'`\n]*\/)?components\/game\/(?:desk|surveyor)(?:\/|["'`])/;
const IMPORTS_DESK_LIB = /["'`]@\/lib\/desk(?:-[a-z-]+)?["'`]/;
const IMPORTS_RPG = /["'`](?:@\/|\.{1,2}\/|\/src\/)(?:[^"'`\n]*\/)?rpg(?:\/|["'`])/;

describe("the owner's desk's boundary", () => {
  it("is imported by nothing outside the desk but its route", () => {
    const offenders = ALL.filter((path) => !isDesk(path) && IMPORTS_DESK.test(read(path))).map(rel);
    expect(offenders).toEqual([]);
    // Its helpers are the desk's too: no player screen and no shared code but the desk's own reaches for them.
    const helpers = ALL.filter((path) => !isDesk(path) && !isDeskLib(path) && IMPORTS_DESK_LIB.test(read(path))).map(rel);
    expect(helpers).toEqual([]);
  });

  it("never imports src/rpg/, and src/rpg/ never imports the desk", () => {
    expect(ALL.filter((path) => (isDesk(path) || isDeskLib(path)) && IMPORTS_RPG.test(read(path))).map(rel)).toEqual([]);
    expect(ALL.filter((path) => isLayer(path) && (IMPORTS_DESK.test(read(path)) || IMPORTS_DESK_LIB.test(read(path)))).map(rel)).toEqual([]);
  });

  it("has no way in from a player's screen but the admin's own link", () => {
    // Known: the Records Office shows its link only to the admin; the guest prompt keeps away from the desk; the builder is
    // the desk's own page (/surveyor/builder). Anything else naming /surveyor is a new door and fails here.
    const known = { "components/game/town/RecordsOffice.jsx": 1, "components/game/GuestPrompt.jsx": 1, "components/game/builder/ProvinceBuilder.jsx": 1 };
    const found = {};
    for (const path of ALL.filter((file) => !isDesk(file) && !isDeskLib(file))) {
      const n = (code(path).match(/\/surveyor/g) || []).length;
      if (n) found[rel(path)] = n;
    }
    expect(found).toEqual(known);
    const records = code(join(SRC, "components/game/town/RecordsOffice.jsx"));
    expect(records).toMatch(/\{admin && \(\s*<Link to="\/surveyor"/);
    // The layer may name the desk only to keep quiet there (rpg/ui/Moments.jsx), never to lead to it.
    expect(ALL.filter((path) => isLayer(path) && /(?:to=|href=|navigate\(|location)[^\n]*surveyor/.test(code(path))).map(rel)).toEqual([]);
  });

  it("takes no action from the address: ?area= and ?tab= only choose what to show", () => {
    const route = code(join(SRC, "routes/surveyor.jsx"));
    const search = route.slice(route.indexOf("validateSearch"), route.indexOf("validateSearch") + 400);
    expect([...search.matchAll(/search\.([a-z]+)/g)].map((m) => m[1]).sort()).toEqual(["area", "area", "area", "tab", "tab", "tab"]);
  });

  it("draws the layer's desk slots only for the admin, with the layer on", () => {
    const on = { ministry: { enabled: true } };
    expect(deskSlotOpen(true, on)).toBe(true);
    expect(deskSlotOpen(false, on)).toBe(false);
    expect(deskSlotOpen(undefined, on)).toBe(false);
    expect(deskSlotOpen("admin", on)).toBe(false);
    expect(deskSlotOpen(true, FLAGS_OFF)).toBe(false);
    // Every place the desk draws one goes through that check.
    for (const path of ALL.filter(isDesk)) {
      for (const name of DESK_SLOTS) {
        const text = code(path);
        if (!text.includes(`"${name}"`)) continue;
        expect(text, rel(path)).toMatch(/deskSlotOpen\(desk\.isAdmin, readFlags\(\)\)/);
        expect(text.indexOf("deskSlotOpen("), rel(path)).toBeLessThan(text.indexOf(`<Slot name="${name}"`));
      }
    }
  });

  it("keeps every browser hook of the layer and the desk behind import.meta.env.DEV", () => {
    for (const path of ALL.filter((file) => isLayer(file) || isDesk(file) || isDeskLib(file))) {
      const lines = code(path).split("\n");
      lines.forEach((line, index) => {
        if (!/\b(?:window|globalThis|self)(?:\.[A-Za-z_$]+|\[[^\]]+\])\s*=(?!=)|Object\.assign\(\s*(?:window|globalThis|self)\b/.test(line)) return;
        const before = lines.slice(Math.max(0, index - 3), index + 1).join("\n");
        expect(before, `${rel(path)}:${index + 1}`).toMatch(/import\.meta\.env\??\.DEV/);
      });
    }
  });

  it("has no QA or debug control in the layer or on the desk", () => {
    const CONTROL = /\b(?:debug|cheat|grantWarrant|dealRivalNow|openTier|godMode)\b/i;
    const offenders = ALL.filter((path) => (isLayer(path) || isDesk(path) || isDeskLib(path)) && /<button[^>]*>[^<]*\b(?:debug|cheat|QA)\b/i.test(code(path)) || ((isLayer(path) || isDesk(path)) && /onClick=\{[^}]*\b(?:debug|cheat)\b/i.test(code(path))));
    expect(offenders.map(rel)).toEqual([]);
    expect(ALL.filter((path) => isLayer(path) && CONTROL.test(code(path).replace(/console\.debug/g, ""))).map(rel)).toEqual([]);
  });

  it("never lets the game read DeskMark", () => {
    // Only the desk, and the one module that reaches the entity for it (lib/player-data.js), name the entity in code.
    const readers = ALL.filter((path) => /\b(?:DeskMark|allDeskMarks|createDeskMark|updateDeskMark|deleteDeskMark)\b/.test(code(path)) && !isDesk(path) && !isDeskLib(path) && !["lib/player-data.js", "lib/strings.js"].includes(rel(path))).map(rel);
    expect(readers).toEqual([]);
  });
});
