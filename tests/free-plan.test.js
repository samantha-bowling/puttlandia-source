import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Puttlandia runs on the Base44 Free plan, where server functions, server routes and workflows stop
// working (docs/player-data.md). These checks fail the moment any of them comes back, or a data rule is
// left open by accident.

const ROOT = join(import.meta.dirname, "..");
const read = (path) => readFileSync(join(ROOT, path), "utf8");

function files(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) files(path, out);
    else if (/\.(js|jsx)$/.test(name)) out.push(path);
  }
  return out;
}

// Base44's own starter files: they define the plumbing for server code but the game never uses it.
const PLATFORM_FILES = new Set(["src/lib/auth-middleware.js", "src/start.js", "src/server.js"]);

// Operations deliberately open to everyone, signed in or not, and why. Everything shared between players travels in
// links; the one open door is the beta's guest mailbox, which nobody but the owner can read, and only until the beta ends.
const OPEN_ON_PURPOSE = {
  "GuestLetter.create": "Guests' letters to the Ministry during the beta (src/lib/guest-letters.js). Closed from 1 December 2026.",
};

const OWNER = { created_by_id: "{{user.id}}" };
const ADMIN = { user_condition: { role: "admin" } };
const OWNER_OR_ADMIN = { $or: [OWNER, ADMIN] };

const OPERATIONS = ["read", "create", "update", "delete"];

describe("on the Free plan", () => {
  const source = files("src").filter((path) => !PLATFORM_FILES.has(relative(ROOT, join(ROOT, path))));

  it("no game code is server code", () => {
    const offenders = source.filter((path) => !path.endsWith(".server.js") && /createServerFn\s*\(|asServiceRole|\bcreateServerOnlyFn\b/.test(read(path)));
    expect(offenders).toEqual([]);
  });

  it("nothing imports server-only code", () => {
    const offenders = source.filter((path) => /from\s+["'][^"']*\.server["']/.test(read(path)) && !path.endsWith(".server.js") && !path.includes("error-capture"));
    expect(offenders).toEqual([]);
  });

  it("there are no server routes and no workflows", () => {
    expect(existsSync(join(ROOT, "src/routes/api")) ? readdirSync(join(ROOT, "src/routes/api")) : []).toEqual([]);
    expect(existsSync(join(ROOT, "base44/workflows")) ? readdirSync(join(ROOT, "base44/workflows")) : []).toEqual([]);
    expect(existsSync(join(ROOT, "base44/functions")) ? readdirSync(join(ROOT, "base44/functions")) : []).toEqual([]);
  });

  it("only src/lib/player-data.js talks to the entities", () => {
    const offenders = source.filter((path) => path !== "src/lib/player-data.js" && /base44\.entities|\.entities\.[A-Z]/.test(read(path)));
    expect(offenders).toEqual([]);
  });

  it("every entity has a rule for every operation, and only the listed ones are open", () => {
    const dir = join(ROOT, "base44/entities");
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".jsonc") || name === "User.jsonc") continue;
      const text = readFileSync(join(dir, name), "utf8").replace(/^\s*\/\/.*$/gm, "");
      const entity = JSON.parse(text);
      for (const op of OPERATIONS) {
        const rule = entity.rls?.[op];
        const key = `${entity.name}.${op}`;
        expect(rule, `${key} has no rule`).not.toBeUndefined();
        const open = rule === true || (rule && typeof rule === "object" && Object.keys(rule).length === 0);
        if (open) expect(OPEN_ON_PURPOSE[key], `${key} is open to everyone`).toBeTruthy();
        // `false` is not enforced on create and update: close an operation with the admin rule instead.
        if (op === "create" || op === "update") expect(rule, `${key} is false, which is not enforced`).not.toBe(false);
      }
    }
  });

  it("no player can read another player's records", () => {
    // Base44 shows a record's creator email to whoever can read it, so every read rule is the owner, the
    // owner or an admin, or admins only.
    const allowed = [OWNER, ADMIN, OWNER_OR_ADMIN].map((rule) => JSON.stringify(rule));
    for (const name of readdirSync(join(ROOT, "base44/entities"))) {
      if (!name.endsWith(".jsonc") || name === "User.jsonc") continue;
      const entity = JSON.parse(read(`base44/entities/${name}`).replace(/^\s*\/\/.*$/gm, ""));
      expect(allowed, `${entity.name}.read`).toContain(JSON.stringify(entity.rls.read));
    }
  });

  it("holes are generated in the player's browser, never during the server render", () => {
    // A hole is play-tested by the robot as it is made: tens of milliseconds each. See src/lib/use-in-browser.js.
    const offenders = files("src/routes").filter((path) => /useMemo\(\s*\(\)\s*=>\s*(getDailyHole|getWeeklyHoles|getRemixHole|getDuelHole|getWorldHole|generateHole)/.test(read(path)));
    expect(offenders).toEqual([]);
  });

  it("approved terrain is in the code, valid, and never repeats", async () => {
    const { APPROVED_TERRAIN } = await import("@/lib/approved-terrain");
    const { knownTerrainIds } = await import("@/lib/world");
    const known = new Set(knownTerrainIds());
    const seen = new Set();
    for (const entry of APPROVED_TERRAIN) {
      expect(entry.assetId).toMatch(/^[a-z0-9-]{3,80}$/);
      // A terrain the world already uses comes again only retuned, its knobs set (owner, 2026-11-24).
      if (known.has(entry.assetId)) expect(Object.keys(entry.retune || {}).length, `${entry.assetId} is already in the world, and not retuned`).toBeGreaterThan(0);
      expect(seen.has(entry.assetId), `${entry.assetId} is listed twice`).toBe(false);
      seen.add(entry.assetId);
    }
  });

  it("the desk's marks are the owner's alone, on exactly the terrain worklist's rules", () => {
    const entity = (name) => JSON.parse(read(`base44/entities/${name}.jsonc`).replace(/^\s*\/\/.*$/gm, ""));
    expect(entity("DeskMark").rls).toEqual(entity("TerrainCandidate").rls);
    for (const op of OPERATIONS) expect(entity("DeskMark").rls[op], op).toEqual(ADMIN);
  });

  it("the guest mailbox is the owner's to read, and open to guests only until the beta ends", async () => {
    const { GUEST_LETTERS_UNTIL } = await import("@/lib/guest-letters");
    const letter = JSON.parse(read("base44/entities/GuestLetter.jsonc").replace(/^\s*\/\/.*$/gm, ""));
    for (const op of ["read", "update", "delete"]) expect(letter.rls[op], op).toEqual(ADMIN);
    expect(GUEST_LETTERS_UNTIL).toBe(Date.parse("2026-12-01T08:00:00Z"));
    // From 1 December 2026 (midnight Pacific), this fails until GuestLetter.create is closed to admins only and the
    // entry above is removed: owner, 2026-11-16, "a signed-in account is needed to provide feedback starting December 1st".
    if (Date.now() >= GUEST_LETTERS_UNTIL) {
      expect(letter.rls.create, "the beta is over: close GuestLetter.create to admins only").toEqual(ADMIN);
      expect(OPEN_ON_PURPOSE["GuestLetter.create"], "the beta is over: remove GuestLetter.create from OPEN_ON_PURPOSE").toBeUndefined();
    } else {
      // Open, or closed early by the owner.
      expect([JSON.stringify({}), JSON.stringify(ADMIN)]).toContain(JSON.stringify(letter.rls.create));
    }
  });

  it("a passport is written only by its owner", () => {
    const profile = JSON.parse(read("base44/entities/PlayerProfile.jsonc").replace(/^\s*\/\/.*$/gm, ""));
    expect(profile.rls.create).toEqual(OWNER);
    expect(profile.rls.update).toEqual(OWNER);
    expect(profile.rls.read).toEqual(OWNER_OR_ADMIN);
  });

  it("an ace's picture is the player's own, like their passport", () => {
    const photo = JSON.parse(read("base44/entities/AcePhoto.jsonc").replace(/^\s*\/\/.*$/gm, ""));
    const profile = JSON.parse(read("base44/entities/PlayerProfile.jsonc").replace(/^\s*\/\/.*$/gm, ""));
    expect(photo.rls).toEqual(profile.rls);
  });
});
