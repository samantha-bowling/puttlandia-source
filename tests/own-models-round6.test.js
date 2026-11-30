import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Round 6's two machines, the owner's own models (public/models/; planning doc model-brief-postmark-and-meter in the
// project): on the site, importing only three.js, and with the parts and faces the screens ask for by name.
const MODELS = {
  "postmark-machine": { parts: { lever: "x", head: "y" }, faces: ["nameplate-face"], colorways: ["post-red", "navy", "cream"] },
  "taxi-meter": { parts: { flag: "z" }, faces: ["window-face", "drum-face"], colorways: ["cab-yellow", "black", "cream"] },
};

describe("round 6's own models", () => {
  for (const [name, want] of Object.entries(MODELS)) {
    const file = `public/models/${name}.mjs`;
    it(`${name} is on the site, imports only three, and has the parts and faces the screens use`, () => {
      expect(existsSync(file), file).toBe(true);
      const source = readFileSync(file, "utf8");
      const imports = [...source.matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
      expect(imports.length).toBeGreaterThan(0);
      expect(imports.every((spec) => spec === "three" || spec.startsWith("three/addons/")), file).toBe(true);
      expect(source).toMatch(/export function createAsset/);
      expect(source).toMatch(/export default createAsset/);
      for (const [part, axis] of Object.entries(want.parts)) {
        expect(source, `${name}: rig ${part}`).toMatch(new RegExp(`${part}:\\s*\\{\\s*axis:\\s*'${axis}'`));
        expect(source, `${name}: a Group named ${part}`).toMatch(new RegExp(`\\.name = '${part}'`));
      }
      for (const face of want.faces) expect(source, `${name}: face ${face}`).toContain(`'${face}'`);
      for (const colorway of want.colorways) expect(source, `${name}: colorway ${colorway}`).toContain(`'${colorway}'`);
      // Nothing fetched and no textures: the house style.
      expect(source).not.toMatch(/fetch\(|TextureLoader|https?:\/\//);
    });
  }

  it("are what the screens ask for", () => {
    expect(readFileSync("src/rpg/ui/Rides.jsx", "utf8")).toContain('asset="own-taxi-meter"');
    expect(readFileSync("src/rpg/ui/Views.jsx", "utf8")).toContain('asset="own-postmark-machine"');
  });
});
