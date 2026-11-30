// Records Polyfork models in tests/fixtures/district-catalogue.json: their class, kit, real size and knobs, read
// from Polyfork's catalogue. A checking tool, not part of the game.
//
//   node qa/catalogue-add.js <asset-id> [<asset-id> ...]
//
// Needs to reach https://polyfork.dev (behind a proxy: NODE_USE_ENV_PROXY=1, and NODE_EXTRA_CA_CERTS if it has its own CA). Existing entries are left as they are; new ones are appended in the
// file's newer style, so the diff is only what was added.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../tests/fixtures/district-catalogue.json", import.meta.url);
const ids = process.argv.slice(2);
if (!ids.length) {
  console.error("Usage: node qa/catalogue-add.js <asset-id> ...");
  process.exit(1);
}

const kindOf = (knob) => (knob.type === "choice" ? knob.options : knob.type === "range" ? "range" : knob.type === "color" ? "color" : knob.type === "toggle" || knob.type === "bool" || knob.type === "boolean" ? "toggle" : knob.type);

async function entry(id) {
  const asset = await (await fetch(`https://polyfork.dev/api/assets/${id}`)).json();
  if (!asset?.id) throw new Error(`${id}: not in Polyfork's catalogue`);
  const res = await fetch(`https://polyfork.dev/cdn/${id}-params.json`);
  const params = res.ok ? (await res.json()).params || {} : {};
  const { x, y, z } = asset.size_m;
  return { class: asset.class, kit: asset.kit || null, size_m: [x, y, z], skeleton: Boolean(asset.has_skeleton), knobs: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, kindOf(v)])) };
}

let text = readFileSync(FILE, "utf8");
const have = JSON.parse(text).assets;
const blocks = [];
for (const id of ids) {
  if (have[id]) {
    console.log(`${id}: already recorded`);
    continue;
  }
  const body = JSON.stringify(await entry(id), null, 2).replace(/\n/g, "\n    ");
  blocks.push(`    ${JSON.stringify(id)}: ${body}`);
  console.log(`${id}: added`);
}
if (blocks.length) {
  const tail = "\n  }\n}";
  const end = text.trimEnd();
  if (!end.endsWith(tail.trim()) && !end.endsWith(tail)) throw new Error("unexpected end of the catalogue file");
  const cut = end.lastIndexOf("\n  }");
  text = `${end.slice(0, cut)},\n${blocks.join(",\n")}${end.slice(cut)}${text.endsWith("\n") ? "\n" : ""}`;
  text = text.replace(/"recorded": "[0-9-]+"/, `"recorded": "${new Date().toISOString().slice(0, 10)}"`);
  JSON.parse(text);
  writeFileSync(FILE, text);
}
