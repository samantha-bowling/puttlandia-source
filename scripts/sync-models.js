// Copies our own models' modules (models/<batch>/<slug>.mjs) to public/models/<slug>.mjs, where the game loads them
// from as asset id `own-<slug>` (src/game/polyfork.js). Run after changing anything in models/: `npm run models:sync`.
// tests/own-models.test.js fails when the two differ. Renders, previews and READMEs stay in models/ (not served).
// A served model with no source in models/ (the milestone 7 curio kit) is left alone. Each one also needs its line in
// public/models/README.md.
import { copyFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SOURCE = "models";
const TARGET = "public/models";
mkdirSync(TARGET, { recursive: true });
const wanted = new Set();
for (const batch of readdirSync(SOURCE)) {
  const dir = join(SOURCE, batch);
  if (!statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".mjs") || file === "serve.mjs") continue;
    if (wanted.has(file)) throw new Error(`Two models are called ${file}: slugs must be unique across models/.`);
    wanted.add(file);
    copyFileSync(join(dir, file), join(TARGET, file));
  }
}
console.log(`models:sync: ${wanted.size} models in ${TARGET}`);
