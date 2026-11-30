// The trailer's title cards: the only graphics the edit adds (trailer.md). Each is drawn in Chrome with the game's own
// fonts and colours and saved as a 1920x1080 picture with a clear background, for cut.js to lay over a beat.
//
// The look is the game's: the display line is the wordmark (ink letters, a fat paper outline, index.css `.wordmark`),
// the small line is a paper pill (primitives.jsx `Pill`), the address is the gold button. Words are the Ministry's:
// dry, short, never cheeky, no emoji. The wording is the owner's (her notes on the cuts, 2026-11-17 and 18): display
// lines carry no full stop, since they are not sentences, and Province and Championship take capitals. The province names are the game's own
// (strings.js `hbCapFondant` and its neighbours); the wordmark is `appName`.
//
//   node scripts/trailer/titles.js          every card, into out/titles/
//   node scripts/trailer/titles.js sheet    and out/titles/sheet.jpg, the cards over a grey ground, to look at
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { OUT, SIZE, prepare } from "./rig.js";

// tokens.js COLOR, by hand: the rig never imports from src/.
const INK = "#1F1B4D";
const PAPER = "#FFF8E7";
const LIP = "#E4DCC6";
const GOLD = "#FFC533";
const GOLD_LIP = "#D99700";

export const TITLES = join(OUT, "titles");

// A card is a column of parts at one place on the frame (`align: "end"` lines the parts up on their right-hand ends). Each part is saved as its own picture, laid out with the
// others hidden, so parts can arrive one after another and still sit where the whole card puts them.
// part: [kind, words, size in px]. Kinds: "word" (the wordmark style), "pill", "pills" (a row of them), "gold", and
// "row" (parts side by side: [kind, { part: [...] }]).
export const CARDS = {
  intro: { at: "crown", parts: { word: ["word", "Puttlandia", 184], line: ["pill", "A small nation that runs on mini golf.", 52] } },
  map: { at: "low", parts: { line: ["word", "A new Province joins every month", 94] } },
  capital: { at: "top", parts: { word: ["word", "Puttington, capital of Puttlandia", 88], line: ["pill", "Population: you, and everyone else.", 52] } },
  conquer: { at: "high", parts: { word: ["word", "Conquer a hole", 132] } },
  paper: { at: "low", parts: { word: ["word", "Puttington reads about it", 100] } },
  // What a championship is for, from the game's own account of it (strings.js cabinetEmpty).
  crown: { at: "low", parts: { word: ["word", "Every Province has a Championship", 90], line: ["pill", "Win it for the crown", 52] } },
  // In the corner the Workshop's blueprint leaves free, as large as fits there: the pill on two lines.
  build: { at: "corner", parts: { word: ["word", "Build a hole", 100], line: ["pill", "Send it to someone\nwho deserves it.", 46] } },
  // The pill sits under the right-hand end of the line, clear of the citizen's head on the bench (owner, 2026-11-18).
  stay: { at: "top", align: "end", parts: { word: ["word", "Put the putter down", 112], line: ["pill", "Stay a while", 52] } },
  discover: { at: "top", parts: { word: ["word", "Discover everything\nPuttlandia has to offer", 100] } },
  roads: { at: "top", parts: { word: ["word", "A companion and open roads", 104] } },
  locals: { at: "high", parts: { word: ["word", "Build relationships", 108], line: ["pill", "with local Puttingtons.", 52] } },
  // Top right, over the giant duck: clear of the fish, the citizen and the catch card.
  fishing: { at: "top-right", parts: { word: ["word", "Go fishing, and more...", 100] } },
  end: {
    at: "high",
    parts: {
      word: ["word", "Puttlandia", 230],
      tag: ["row", { come: ["word", "Come for the golf.", 62], stay: ["word", "Stay for everything else.", 62] }],
      lines: ["pills", ["Free in your browser."], 46],
      url: ["gold", "puttlandia.base44.app", 68],
      credits: ["pills", ["Built on Base44", "A Samantha Bowling production"], 32],
    },
  },
};

const PLACE = {
  crown: "top:52px;left:0;right:0;align-items:center;gap:14px;",
  top: "top:84px;left:0;right:0;align-items:center;",
  "top-right": "top:56px;right:64px;align-items:flex-end;",
  high: "top:120px;left:0;right:0;align-items:center;",
  low: "bottom:84px;left:0;right:0;align-items:center;",
  "low-left": "bottom:84px;left:96px;align-items:flex-start;",
  corner: "bottom:48px;left:40px;align-items:flex-start;gap:12px;",
};

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function part(key, [kind, words, size]) {
  // A row is parts side by side, each saved on its own, so one can arrive before the other.
  if (kind === "row") return `<div class="row">${Object.entries(words).map(([each, value]) => part(each, value)).join("")}</div>`;
  const open = `<div data-part="${key}" class="${kind}${kind === "pill" && words.includes("\n") ? " lines" : ""}" style="font-size:${size}px">`;
  if (kind === "pills") return `${open}${words.map((each) => `<span>${escape(each)}</span>`).join("")}</div>`;
  return `${open}${escape(words).replace(/\n/g, "<br>")}</div>`;
}

function page(card, css) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}
    html, body { margin: 0; width: ${SIZE.width}px; height: ${SIZE.height}px; background: transparent; overflow: hidden; }
    .card { position: absolute; display: flex; flex-direction: column; gap: 26px; ${PLACE[card.at]} }
    .inner { display: flex; flex-direction: column; gap: inherit; align-items: inherit; }
    .inner.end { align-items: flex-end; }
    .inner.end > .pill { margin-right: 0.14em; }
    .word { font-family: "DynaPuff"; font-weight: 700; line-height: 1.08; color: ${INK}; white-space: nowrap; text-align: center;
      -webkit-text-stroke: 0.16em ${PAPER}; paint-order: stroke fill; padding: 0.1em 0.12em; }
    .pill, .pills span { font-family: "Atkinson Hyperlegible Next"; font-weight: 800; line-height: 1; color: ${INK};
      background: ${PAPER}; border-radius: 999px; padding: 0.42em 0.85em 0.46em; box-shadow: 0 0.12em 0 ${LIP}; white-space: nowrap; }
    .pill.lines { border-radius: 0.75em; line-height: 1.18; padding: 0.4em 0.8em 0.46em; }
    .pills { display: flex; gap: 0.5em; }
    .row { display: flex; gap: 0.1em; }
    .gold { font-family: "DynaPuff"; font-weight: 600; line-height: 1; color: ${INK}; background: ${GOLD};
      border-radius: 0.5em; padding: 0.34em 0.7em 0.4em; box-shadow: 0 0.12em 0 ${GOLD_LIP}; white-space: nowrap; margin: 10px 0 14px; }
    [data-hide] { visibility: hidden; }
  </style></head><body><div class="card"><div class="inner${card.align === "end" ? " end" : ""}">${Object.entries(card.parts).map(([key, value]) => part(key, value)).join("")}</div></div></body></html>`;
}

export const cardFile = (name, key) => join(TITLES, `${name}-${key}.png`);

async function main() {
  const sheet = process.argv[2] === "sheet";
  const { css } = prepare();
  mkdirSync(TITLES, { recursive: true });
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--hide-scrollbars"] });
  const view = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
  const whole = [];
  for (const [name, card] of Object.entries(CARDS)) {
    await view.setContent(page(card, css));
    await view.evaluate(() => document.fonts.ready);
    for (const key of Object.entries(card.parts).flatMap(([each, value]) => (value[0] === "row" ? Object.keys(value[1]) : [each]))) {
      await view.evaluate((shown) => {
        for (const each of document.querySelectorAll("[data-part]")) each.toggleAttribute("data-hide", each.dataset.part !== shown);
      }, key);
      await view.screenshot({ path: cardFile(name, key), omitBackground: true });
    }
    if (sheet) {
      await view.evaluate(() => {
        for (const each of document.querySelectorAll("[data-part]")) each.removeAttribute("data-hide");
        document.body.style.background = "#6FA8A0";
      });
      const file = join(TITLES, `whole-${name}.jpg`);
      await view.screenshot({ path: file, type: "jpeg", quality: 85 });
      whole.push(file);
    }
  }
  await browser.close();
  if (sheet) {
    const inputs = whole.flatMap((file) => ["-i", file]);
    const columns = 3;
    const rows = Math.ceil(whole.length / columns);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", `${whole.map((_, i) => `[${i}:v]scale=640:360[s${i}]`).join(";")};${whole.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${whole.length}:layout=${whole.map((_, i) => `${(i % columns) * 640}_${Math.floor(i / columns) * 360}`).join("|")}:fill=black[out]`, "-map", "[out]", "-frames:v", "1", "-s", `${columns * 640}x${rows * 360}`, join(TITLES, "sheet.jpg")]);
  }
  console.log(`titles: ${Object.keys(CARDS).length} cards in ${TITLES}`);
}

if (process.argv[1] && process.argv[1].endsWith("titles.js")) await main();
