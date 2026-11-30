import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import tailwind from "../tailwind.config.js";
import { COLOR, FONT_SIZE, LAYER, RADIUS, TAP_MIN } from "../src/design/tokens.js";
import { cn } from "../src/lib/utils.js";

// The design system, kept true (docs/design-system.md, src/design/README.md). The game's screens were written before
// the tokens had names, so what is already off the scale is listed in tests/fixtures/design-exceptions.json, per file,
// each with its reason in tests/fixtures/design-exception-reasons.json. A file may only ever have fewer. If this fails,
// use a token. If you removed some, you can record the lower numbers (recording never raises one, and drops the reason
// of anything that has none left):
//   DESIGN_RECORD=1 npx vitest run tests/design-system.test.js

const ROOT = join(import.meta.dirname, "..");
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const FIXTURE = "tests/fixtures/design-exceptions.json";
const REASONS = "tests/fixtures/design-exception-reasons.json";

// What DESIGN_RECORD=1 writes: each file at the lower of its limit and what it has now. A file with none left drops
// out; one not in the list, or over its limit, stays where it was, so the test still fails for it.
function lowered(before, now) {
  const out = {};
  for (const [rule, byFile] of Object.entries(before)) {
    out[rule] = {};
    for (const [path, limit] of Object.entries(byFile)) {
      const n = Math.min(limit, now[rule]?.[path] ?? 0);
      if (n > 0) out[rule][path] = n;
    }
  }
  return out;
}

// The reasons that still have an exception to explain, and no others.
function reasonsFor(reasons, allowed) {
  const out = {};
  for (const [rule, byFile] of Object.entries(reasons)) {
    out[rule] = {};
    for (const [path, why] of Object.entries(byFile)) if (allowed[rule]?.[path]) out[rule][path] = why;
  }
  return out;
}

function files(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) files(path, out);
    else if (/\.jsx$/.test(name)) out.push(path);
  }
  return out;
}
// Ministry Permits' screens (src/rpg) joined on 2026-11-19 (mobile sweep review, new finding 7).
const SCREENS = [...files("src/routes"), ...files("src/components/game"), ...files("src/design"), ...files("src/rpg")];

const flat = (object) => Object.values(object).flatMap((value) => (typeof value === "string" ? [value] : flat(value)));
const TOKEN_HEX = new Set(flat(COLOR).map((hex) => hex.toUpperCase()));
const px = (values) => new Set(Object.values(values).map((value) => parseInt(value, 10)));
const SIZES = px(FONT_SIZE);
const RADII = px(RADIUS);
const LAYERS = new Set(Object.values(LAYER).map(Number));
const count = (text, pattern, keep = () => true) => [...text.matchAll(pattern)].filter(keep).length;
// A written-out font size, in px or rem (text-[13px], text-[10.5px], text-[1.6rem]), and its size in pixels.
const WRITTEN_SIZE = /\btext-\[(\d+(?:\.\d+)?)(px|rem)\]/g;
const pxOf = (m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1);
// The smallest words may be: the scale's smallest size (docs/design-system.md, defect G).
const FLOOR = Math.min(...SIZES);

// Each opening <button> or <Link>, attributes and all, reading past any `>` inside braces.
// (Defined before RULES, which counts what is too small to press.)
function tapTargets(text) {
  const found = [];
  for (const start of text.matchAll(/<(?:button|Link)(?=[\s>])/g)) {
    let depth = 0;
    let at = start.index + start[0].length;
    for (; at < text.length; at++) {
      const char = text[at];
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else if (char === ">" && depth === 0) break;
    }
    found.push(text.slice(start.index, at));
  }
  return found;
}

// Each press target's written height under TAP_MIN, as "h-9" or "min-h-[30px]".
function smallTargets(text) {
  const small = [];
  for (const tag of tapTargets(text)) {
    for (const match of tag.matchAll(/(?<![\w:[-])(?:min-)?h-(\d+(?:\.5)?|\[\d+px\])(?![\w-])/g)) {
      const size = match[1].startsWith("[") ? parseInt(match[1].slice(1), 10) : Number(match[1]) * 4;
      // min-h-0 only lifts flex's minimum (a flex-1 backdrop that fills the screen): not a small target. h-0 still counts.
      if (match[0] === "min-h-0") continue;
      if (size < TAP_MIN) small.push(match[0]);
    }
  }
  return small;
}

const RULES = {
  tokenHex: (text) => count(text, /#[0-9a-fA-F]{6}\b/g, (m) => TOKEN_HEX.has(m[0].toUpperCase())),
  // Off the scale and at or above the floor: display sizes, mostly. Under the floor is its own rule, so a file cannot
  // swap a big number for words too small to read and stay within its allowance.
  fontSize: (text) => count(text, WRITTEN_SIZE, (m) => !SIZES.has(pxOf(m)) && pxOf(m) >= FLOOR),
  belowFloor: (text) => count(text, WRITTEN_SIZE, (m) => pxOf(m) < FLOOR),
  radius: (text) => count(text, /\brounded(?:-[tb])?-\[(\d+)px\]/g, (m) => !RADII.has(Number(m[1]))),
  layer: (text) => count(text, /\bz-(?:\d+|\[\d+\])(?![\w-])/g),
  popText: (text) => count(text, /(?<![\w-])text-pop(?![\w-])/g),
  // A value written out that has a name: text-[13px] where text-note exists, rounded-[18px] for rounded-control,
  // z-20 for z-hud. Allowed nowhere (docs/design-system.md, K): use the name.
  named: (text) =>
    count(text, WRITTEN_SIZE, (m) => SIZES.has(pxOf(m))) +
    count(text, /\brounded(?:-[a-z]{1,2})?-\[(\d+)px\]/g, (m) => RADII.has(Number(m[1]))) +
    count(text, /(?<![\w-])z-(?:\[(\d+)\]|(\d+))(?![\w-])/g, (m) => LAYERS.has(Number(m[1] || m[2]))),
  // Something to press under TAP_MIN. Allowed only where the list says why (the test below names each one).
  tap: (text) => smallTargets(text).length,
};

function measure() {
  const result = {};
  for (const [rule, check] of Object.entries(RULES)) {
    result[rule] = {};
    for (const path of SCREENS) {
      const n = check(read(path));
      if (n) result[rule][path] = n;
    }
  }
  return result;
}

describe("the tokens", () => {
  it("keep the variables high contrast swaps in step", () => {
    const css = read("src/index.css");
    for (const name of ["ink", "paper", "dim", "lip", "news", "letter", "manila", "manilaInk", "baize"]) {
      const triple = css.match(new RegExp(`--pl-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: (\\d+) (\\d+) (\\d+);`)).slice(1).map(Number);
      const hex = COLOR[name].slice(1).match(/../g).map((part) => parseInt(part, 16));
      expect(triple, name).toEqual(hex);
    }
  });

  it("reach Tailwind", () => {
    const { colors, fontSize, borderRadius, zIndex } = tailwind.theme.extend;
    expect(colors.pop).toEqual({ DEFAULT: COLOR.pop, deep: COLOR.popDeep });
    expect(colors.tint).toEqual(COLOR.tint);
    // The desks: variables, so high contrast reaches them (the words on the baize are white, --pl-on-baize).
    expect(colors.manila).toEqual({ DEFAULT: "rgb(var(--pl-manila) / <alpha-value>)", ink: "rgb(var(--pl-manila-ink) / <alpha-value>)" });
    expect(colors.baize).toEqual({ DEFAULT: "rgb(var(--pl-baize) / <alpha-value>)", on: "rgb(var(--pl-on-baize) / <alpha-value>)" });
    expect(fontSize).toEqual(FONT_SIZE);
    expect(zIndex).toEqual(LAYER);
    for (const [name, value] of Object.entries(RADIUS)) expect(borderRadius[name]).toBe(value);
  });

  it("keep the pairs that have to pass", () => {
    const luminance = (hex) => {
      const [r, g, b] = hex.slice(1).match(/../g).map((part) => {
        const c = parseInt(part, 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(contrast(COLOR.ink, COLOR.pop), "a number on the pink badge").toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLOR.popDeep, COLOR.paper), "pink words on paper").toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLOR.switchOff, "#FFFFFF"), "a switch that is off").toBeGreaterThanOrEqual(3);
    expect(contrast(COLOR.ink, COLOR.news), "ink on newsprint").toBeGreaterThanOrEqual(7);
    expect(contrast(COLOR.dim, COLOR.news), "dim words on newsprint").toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLOR.pen, COLOR.letter), "handwriting on a letter").toBeGreaterThanOrEqual(7);
    expect(contrast(COLOR.dim, COLOR.letter), "dim words on a letter").toBeGreaterThanOrEqual(4.5);
  });

  it("do not borrow a name from the colours", () => {
    const { colors } = tailwind.theme.extend;
    for (const name of Object.keys(FONT_SIZE)) expect(colors[name], `text-${name} would be a colour too`).toBeUndefined();
  });

  it("are understood by cn, so a size and a colour can sit together", () => {
    expect(cn("text-note text-dim")).toBe("text-note text-dim");
    expect(cn("text-note", "text-page")).toBe("text-page");
    expect(cn("rounded-card", "rounded-sheet")).toBe("rounded-sheet");
    expect(cn("z-hud", "z-dialog")).toBe("z-dialog");
  });
});

describe("the screens", () => {
  it("use no stock Tailwind colours", () => {
    const stock = /\b(?:bg|text|border|ring|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
    expect(SCREENS.filter((path) => stock.test(read(path)))).toEqual([]);
  });

  it("put nothing white on pink, which does not pass", () => {
    const bad = /\bbg-pop\b(?![\w/-])[^"`]*\btext-white\b|\btext-white\b[^"`]*\bbg-pop\b(?![\w/-])/;
    expect(SCREENS.filter((path) => bad.test(read(path)))).toEqual([]);
  });

  it(`have nothing to press under ${TAP_MIN}px, but what the list allows and explains`, () => {
    const allowed = existsSync(join(ROOT, FIXTURE)) ? JSON.parse(read(FIXTURE)).tap ?? {} : {};
    const small = [];
    for (const path of SCREENS) {
      if (allowed[path]) continue; // counted, and held to its number, by the exceptions test below
      for (const size of smallTargets(read(path))) small.push(`${path}: ${size}`);
    }
    expect(small).toEqual([]);
  });

  it("only ever have fewer exceptions than the list allows", () => {
    const now = measure();
    const before = existsSync(join(ROOT, FIXTURE)) ? JSON.parse(read(FIXTURE)) : {};
    // Recording only ever lowers a number: a file over its limit, or not in the list, is never written up to it.
    if (process.env.DESIGN_RECORD) {
      const after = lowered(before, now);
      writeFileSync(join(ROOT, FIXTURE), `${JSON.stringify(after, null, 2)}\n`);
      if (existsSync(join(ROOT, REASONS))) writeFileSync(join(ROOT, REASONS), `${JSON.stringify(reasonsFor(JSON.parse(read(REASONS)), after), null, 2)}\n`);
    }
    const allowed = existsSync(join(ROOT, FIXTURE)) ? JSON.parse(read(FIXTURE)) : {};
    const over = [];
    for (const [rule, byFile] of Object.entries(now)) {
      for (const [path, n] of Object.entries(byFile)) {
        const limit = allowed[rule]?.[path] ?? 0;
        if (n > limit) over.push(`${rule}: ${path} has ${n}, allowed ${limit}`);
      }
    }
    expect(over).toEqual([]);
  });

  it("say why each exception is there, and keep no reason for one that has gone", () => {
    const allowed = JSON.parse(read(FIXTURE));
    const reasons = JSON.parse(read(REASONS));
    const missing = [];
    for (const [rule, byFile] of Object.entries(allowed)) {
      expect(Object.keys(RULES), `${rule} is not a rule`).toContain(rule);
      for (const path of Object.keys(byFile)) {
        const why = reasons[rule]?.[path];
        if (typeof why !== "string" || why.trim().length < 12) missing.push(`${rule}: ${path}`);
      }
    }
    expect(missing, "an exception with no reason").toEqual([]);
    const stale = Object.entries(reasons).flatMap(([rule, byFile]) => Object.keys(byFile).filter((path) => !allowed[rule]?.[path]).map((path) => `${rule}: ${path}`));
    expect(stale, "a reason with no exception left").toEqual([]);
  });

  it("list nothing that is no longer there", () => {
    const allowed = JSON.parse(read(FIXTURE));
    const gone = Object.values(allowed).flatMap((byFile) => Object.keys(byFile)).filter((path) => !existsSync(join(ROOT, path)));
    expect(gone).toEqual([]);
  });
});

describe("recording the exceptions", () => {
  it("only ever lowers a number, and never adds a file", () => {
    const before = { fontSize: { "a.jsx": 3, "b.jsx": 2, "gone.jsx": 1 }, layer: { "a.jsx": 1 } };
    const now = { fontSize: { "a.jsx": 1, "b.jsx": 5, "new.jsx": 2 }, layer: {}, radius: { "a.jsx": 4 } };
    expect(lowered(before, now)).toEqual({ fontSize: { "a.jsx": 1, "b.jsx": 2 }, layer: {} });
  });

  it("keeps the reasons of what is left, and only those", () => {
    const reasons = { fontSize: { "a.jsx": "the wordmark", "gone.jsx": "an old one" }, layer: { "a.jsx": "the map" } };
    expect(reasonsFor(reasons, { fontSize: { "a.jsx": 1 }, layer: {} })).toEqual({ fontSize: { "a.jsx": "the wordmark" }, layer: {} });
  });

  it("measures sizes written in rem and with a decimal, and keeps the floor its own rule", () => {
    const text = '<p className="text-[10.5px] text-[1.6rem] text-[13px] text-[1rem] text-[34px] text-[11px]" />';
    expect(RULES.belowFloor(text)).toBe(2);
    expect(RULES.fontSize(text)).toBe(2);
    expect(RULES.named(text)).toBe(2);
  });

  it("counts what is too small to press", () => {
    expect(RULES.tap('<button type="button" className="h-9 px-3" /><button className="min-h-[30px]" /><button className="h-11" />')).toBe(2);
    expect(RULES.tap('<button type="button" className="min-h-0 flex-1" />')).toBe(0);
    expect(RULES.tap('<button type="button" className="h-0 py-3" />')).toBe(1);
  });
});

describe("the token classes written out in src/index.css", () => {
  it("match the tokens exactly, so neither can drift", async () => {
    const { FONT_SIZE, RADIUS } = await import("@/design/tokens");
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    for (const [name, size] of Object.entries(FONT_SIZE)) expect(css, name).toContain(`:where(.text-${name}) {\n    font-size: ${size};`);
    for (const [name, size] of Object.entries(RADIUS)) expect(css, name).toContain(`:where(.rounded-${name}) {\n    border-radius: ${size};`);
    expect(css).toContain(`:where(.rounded-t-sheet) {\n    border-top-left-radius: ${RADIUS.sheet};\n    border-top-right-radius: ${RADIUS.sheet};`);
    const { LAYER } = await import("@/design/tokens");
    for (const [name, z] of Object.entries(LAYER)) expect(css, name).toContain(`:where(.z-${name}) {\n    z-index: ${z};`);
    expect(css).toContain(`:where(.data-\\[pin\\=true\\]\\:z-pin[data-pin="true"]) {\n    z-index: ${LAYER.pin};`);
  });
});

