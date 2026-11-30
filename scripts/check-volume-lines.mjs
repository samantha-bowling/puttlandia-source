/* global process, console */
// Checks a volume's read-through document (docs/volumes/<id>-lines.md) against the game's own voice rules
// (src/dialogue/voice.js): every line in a "| `key` | who | line |" or "| `key` | line |" table, for the blocklist and,
// for bubble lines, the 130-character limit. Narrator and closing lines are scene-card text, listed when long but not
// failed. Run: node scripts/check-volume-lines.mjs docs/volumes/volume-two-lines.md
import { readFileSync } from "node:fs";
import { lineProblems, MAX_LINE_LENGTH } from "../src/dialogue/voice.js";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/check-volume-lines.mjs <lines.md>");
  process.exit(2);
}
const rows = readFileSync(file, "utf8").split("\n").map((l) => l.match(/^\| `([A-Za-z0-9_]+)` \|(.*)\|\s*$/)).filter(Boolean);
const keys = new Set();
let failed = 0;
const long = [];
let words = 0;
for (const [, key, rest] of rows) {
  const cells = rest.split("|").map((c) => c.trim());
  const line = cells[cells.length - 1];
  const who = cells.length > 1 ? cells[0] : "(docket)";
  if (keys.has(key)) { console.log(`DUPLICATE ${key}`); failed++; }
  keys.add(key);
  words += line.split(/\s+/).filter(Boolean).length;
  const card = /narrator|closing|recipe card|Gazette|\(title\)/.test(who);
  const problems = lineProblems(line, { max: card ? 10000 : MAX_LINE_LENGTH });
  if (problems.length) { console.log(`FAIL ${key} (${who}): ${JSON.stringify(problems)}`); failed++; }
  if (card && line.length > MAX_LINE_LENGTH) long.push(`${key} ${line.length}`);
}
console.log(`${rows.length} lines, ${words} words, ${failed} problems`);
if (long.length) console.log(`Scene-card lines over ${MAX_LINE_LENGTH} (allowed, not bubbles): ${long.join(", ")}`);
process.exit(failed ? 1 : 0);
