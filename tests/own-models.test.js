// Our own models (models/, served from public/models/ as asset ids `own-<slug>`; src/game/polyfork.js). The served
// copy must match the source exactly (`npm run models:sync` copies them), and each module must keep the shape every
// loader in the game expects: createAsset (also the default export), rig and params, importing nothing but three.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isOwnModel, ownModelUrl, ASSET_ID } from "@/game/polyfork";

const sources = () =>
  readdirSync("models")
    .filter((batch) => statSync(join("models", batch)).isDirectory())
    .flatMap((batch) => readdirSync(join("models", batch)).filter((f) => f.endsWith(".mjs") && f !== "serve.mjs").map((f) => ({ file: f, path: join("models", batch, f) })));

describe("our own models", () => {
  it("are served exactly as they are in models/ (run npm run models:sync)", () => {
    const list = sources();
    expect(list.length).toBeGreaterThan(0);
    for (const { file, path } of list) expect(readFileSync(join("public/models", file), "utf8"), file).toBe(readFileSync(path, "utf8"));
    // Every one is listed in the served folder's README, as the curio kit's are.
    const readme = readFileSync("public/models/README.md", "utf8");
    for (const { file } of list) expect(readme, file).toContain(`\`${file}\``);
  });

  it("keep the module shape and import only three", () => {
    for (const { file, path } of sources()) {
      const text = readFileSync(path, "utf8");
      expect(text, file).toMatch(/export function createAsset\(/);
      expect(text, file).toMatch(/export default createAsset/);
      expect(text, file).toMatch(/export const rig\b/);
      expect(text, file).toMatch(/export const params\b/);
      const imports = [...text.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)].map((m) => m[1]);
      for (const spec of imports) expect(["three", "three/addons/utils/BufferGeometryUtils.js"], `${file} imports ${spec}`).toContain(spec);
      expect(text, file).not.toMatch(/\bfetch\(|import\(|XMLHttpRequest|localStorage/);
      expect(ASSET_ID.test(`own-${file.replace(/\.mjs$/, "")}`), file).toBe(true);
    }
  });

  it("load from this site, never Polyfork", () => {
    expect(isOwnModel("own-bonnet-mascot")).toBe(true);
    expect(isOwnModel("own-")).toBe(false);
    expect(isOwnModel("cupcake-827a79")).toBe(false);
    expect(ownModelUrl("own-bonnet-mascot")).toBe("/models/bonnet-mascot.mjs");
  });
});
