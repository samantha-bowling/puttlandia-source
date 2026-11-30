import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Said } from "@/design/scene";
import { FRAGILE, RECIPIENTS } from "@/rpg/pastimes/deliveries";
import { LAYER_FIGURES } from "@/people/figures";
import { personByKey } from "@/people/registry";
import { MINISTRY_VOICES, OWN_VOICES, voiceParts } from "@/lib/voices";

// The voices guard (owner, 2026-11-19; docs/voices.md, "Adding a speaker"): a screen that shows someone speaking
// says it aloud in their voice, or says in a comment why it is silent. So a new screen, or a new character, cannot
// arrive without a voice by accident.
//
// What counts as someone speaking on the page:
//   a speech bubble   the tail corner: three equal rounded corners and a small one (rounded-[16px_16px_16px_4px])
//   a speaker's line  their name in bold before a colon (<b>{name}:</b> their words)
//   a scene's bubble <SpeechBubble> without a voice= (src/design/scene.jsx)
// Each must be a <Said> (src/design/scene.jsx): the element itself, or the element it sits in; or carry a comment,
// on its line or in the three above, written as a comment (// or {/* */}) that starts "voice:" and says how it is
// voiced ("voice: said by useSpokenLine(...) above") or why it is silent ("voice: silent, written in their hand").

// The tail corner, on whichever corner: three equal rounded corners and one small one. Or a bubble's tail by its own
// class (rounded-bl-* or rounded-br-*, as the shop counter's keeper has).
const tailed = (line) =>
  [...line.matchAll(/rounded-\[(\d+)px_(\d+)px_(\d+)px_(\d+)px\]/g)].some((match) => {
    const corners = match.slice(1).map(Number);
    const small = corners.filter((n) => n <= 6);
    const big = corners.filter((n) => n > 6);
    return small.length === 1 && big.length === 3 && big.every((n) => n === big[0]) && big[0] >= 10;
  }) || /\brounded-(bl|br)-[a-z]/.test(line);

const SPEECH = [
  { what: "a speech bubble", re: { test: tailed } },
  // Their name in bold with the colon inside or just after it: <b>{name}:</b>, <b>{name}: </b>, <b>{name}</b>:
  { what: "a speaker's line", re: /<(b|strong)\b[^>]*>\s*\{.+?\}\s*:\s*<\/\1>|<(b|strong)\b[^>]*>\s*\{.+?\}\s*<\/\2>:(\s|\{)/ },
];
const COMMENT_BACK = 3;
// A real answer: not "voice: TODO" and the like.
const VOICE_COMMENT = /(\/\/|\{\/\*)\s*voice:\s*(?!(todo|tbd|fixme|xxx)\b)\S/i;
const TAG = /<[A-Za-z][\w.]*/;

// The JSX element a line sits in: the nearest line at or above it that opens a tag (for a speaker's line, the one
// above its own <b>).
function elementOf(lines, i, own) {
  for (let j = own ? i : i - 1; j >= 0 && j >= i - 8; j -= 1) {
    if (j === i && own && /<(b|strong)\b/.test(lines[j]) && !/<Said\b/.test(lines[j])) continue;
    if (TAG.test(lines[j])) return lines[j];
  }
  return "";
}

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(jsx|js)$/.test(name) ? [path] : [];
  });
}

const FILES = sources("src").map((path) => ({ path, lines: readFileSync(path, "utf8").split("\n") }));

// Every place in one file that shows someone speaking with no voice: ["path:line shows ..."].
function findUnvoiced(path, lines) {
  const unvoiced = [];
  lines.forEach((line, i) => {
    const found = SPEECH.find((kind) => kind.re.test(line));
    if (!found) return;
    if (/<Said\b/.test(elementOf(lines, i, true))) return;
    if (lines.slice(Math.max(0, i - COMMENT_BACK), i + 1).some((near) => VOICE_COMMENT.test(near))) return;
    unvoiced.push(`${path}:${i + 1} shows ${found.what} with no voice`);
  });
  // A scene's bubble: its props, up to its closing, must give it a voice.
  lines.forEach((line, i) => {
    if (!/<SpeechBubble\b/.test(line) || path.endsWith("design/scene.jsx")) return;
    let props = "";
    for (let j = i; j < lines.length && j < i + 12; j += 1) {
      props += lines[j];
      // Its own closing: a line ending "/>" that opens no other tag (a mark={<Slot ... />} prop does), or </SpeechBubble>.
      if ((/\/>\s*[)}]*\s*$/.test(lines[j]) && !(j > i && TAG.test(lines[j]))) || /<\/SpeechBubble>/.test(lines[j])) break;
    }
    if (!/\bvoice=/.test(props) && !lines.slice(Math.max(0, i - COMMENT_BACK), i + 1).some((near) => VOICE_COMMENT.test(near))) unvoiced.push(`${path}:${i + 1} shows a speech bubble with no voice=`);
  });
  return unvoiced;
}

describe("every screen that shows someone speaking says it aloud", () => {
  it("is a <Said>, or says how it is voiced or why it is silent", () => {
    const unvoiced = FILES.flatMap(({ path, lines }) => findUnvoiced(path, lines));
    expect(unvoiced, "Use <Said who={personKey} text={line}> (src/design/scene.jsx), or add a comment starting \"voice:\" saying how it is voiced or why it is silent").toEqual([]);
  });

  it("is not fooled by a <Said> or the word voice nearby", () => {
    const check = (text) => findUnvoiced("x.jsx", text.split("\n"));
    // An unrelated <Said> just above, and prose that happens to say "voice:", exempt nothing.
    expect(check(`<Said who="keeper:post" text={a} />\n<p className="rounded-[16px_16px_16px_4px]">{b}</p>`)).toHaveLength(1);
    expect(check(`// The Ministry's voice: dry and even\n<p className="rounded-[16px_16px_16px_4px]">{b}</p>`)).toHaveLength(1);
    expect(check(`const x = { voice: "a" };\n<p><b>{name}:</b> {line}</p>`)).toHaveLength(1);
    // Every way of writing a speaker's name is seen.
    expect(check(`<p><b>{t("viewGill", lang)}: </b>{line}</p>`)).toHaveLength(1);
    expect(check(`<p><b>{tf("who", lang, { n })}</b>: {line}</p>`)).toHaveLength(1);
    expect(check(`<b>{a}</b> : <span>{b}</span>`)).toHaveLength(0);
    // A bubble that is a <Said>, a speaker inside one, or one with its comment, passes.
    expect(check(`<Said who={k} text={l} className="rounded-[16px_16px_16px_4px]" />`)).toHaveLength(0);
    expect(check(`<Said who={k} text={l} className="x">\n  <b>{name}:</b>{" "}\n</Said>`)).toHaveLength(0);
    expect(check(`{/* voice: said by useSpokenLine(line) above */}\n<p className="rounded-[16px_16px_16px_4px]">{line}</p>`)).toHaveLength(0);
    // Other tail corners, and a bubble's tail by its own class.
    expect(check(`<p className="rounded-[16px_16px_4px_16px] bg-white">{b}</p>`)).toHaveLength(1);
    expect(check(`<p className="rounded-control rounded-bl-paper">{b}</p>`)).toHaveLength(1);
    expect(check(`<div className="rounded-[8px_8px_4px_4px]" />`)).toHaveLength(0);
    // A comment that only says it is not done yet is no answer.
    expect(check(`// voice: TODO\n<p className="rounded-[16px_16px_16px_4px]">{b}</p>`)).toHaveLength(1);
    // A one-line bubble inside {x && ...} cannot borrow a voice= from what follows.
    expect(check(`{a && <SpeechBubble name={a} line={b} />}\n<Other voice={k} />`)).toHaveLength(1);
    // A scene's bubble needs its voice.
    expect(check(`<SpeechBubble name={a} line={b}\n  mark={<Slot name="x" />}\n  leaving={c} />`)).toHaveLength(1);
    expect(check(`<SpeechBubble name={a} line={b}\n  mark={<Slot name="x" />}\n  voice={k} />`)).toHaveLength(0);
  });

  it("only ever voices lines picked by the dialogue engine through a voiced bubble or hook", () => {
    const silent = [];
    for (const { path, lines } of FILES) {
      const text = lines.join("\n");
      if (!/\bspeak\(\{/.test(text) || path.includes("dialogue/") || path.includes("rpg/quests/")) continue;
      if (/useSpokenLine|<Said\b|SpeechBubble|sayAnswer|person: [a-z.]*key/.test(text) || VOICE_COMMENT.test(text)) continue;
      silent.push(path);
    }
    expect(silent).toEqual([]);
  });
});

describe("everyone voiced in the code has a voice the game knows", () => {
  // Their key in the registry, or a voice of their own, or the layer's speakers by their figures.
  const known = (key) => Boolean(OWN_VOICES[key] || LAYER_FIGURES[key] || MINISTRY_VOICES.includes(key) || personByKey(key));

  it("knows every speaker named in the code", () => {
    const strangers = [];
    for (const { path, lines } of FILES) {
      const text = lines.join("\n");
      const named = new Set();
      for (const match of text.matchAll(/who="([a-z][a-z0-9:-]+)"/g)) named.add(match[1]);
      for (const match of text.matchAll(/useSpokenLine\([^,]+,\s*"([a-z][a-z0-9:-]+)"/g)) named.add(match[1]);
      // A constant holding a key, passed as `who` or to useSpokenLine in the same file.
      for (const match of text.matchAll(/const ([A-Z_]+) = "([a-z]+:[a-z0-9:-]+)";/g)) {
        if (new RegExp(`who=\\{${match[1]}\\}|useSpokenLine\\([^)]*\\b${match[1]}\\b|voiceFor\\(${match[1]}\\)`).test(text)) named.add(match[2]);
      }
      for (const key of named) if (!known(key)) strangers.push(`${path}: ${key}`);
    }
    expect(strangers, "A new speaker needs a voice: a registry person, OWN_VOICES in src/lib/voices.js, or LAYER_FIGURES").toEqual([]);
  });

  it("has a voice of their own for everyone a parcel is for", () => {
    for (const who of [...RECIPIENTS, ...FRAGILE, "whoever"]) expect(OWN_VOICES[`recipient:${who}`], who).toBeTruthy();
    expect(Object.keys(OWN_VOICES).filter((key) => key.startsWith("recipient:")).sort()).toEqual([...RECIPIENTS, ...FRAGILE, "whoever"].map((who) => `recipient:${who}`).sort());
  });

  it("gives every voice of their own a temperament, and a range or none on purpose", () => {
    for (const [key, own] of Object.entries(OWN_VOICES)) {
      expect(["sunny", "shy", "prickly", "mischief", "proper"], key).toContain(own.temperament);
      expect([null, "masculine", "feminine"], key).toContain(own.figure);
      expect(voiceParts(key).from).toBe("own");
    }
  });
});

describe("<Said>", () => {
  it("shows the speaker's label, then their words for the eyes, and the whole line once for screen readers", () => {
    const html = renderToString(createElement(Said, { who: "keeper:post", text: "Lovely. Pull, then.", className: "card", live: true }, createElement("b", null, "Gill: ")));
    expect(html).toMatch(/^<p class="card" aria-live="polite"><b>Gill: <\/b><span aria-hidden="true">/);
    expect(html).toContain('<span class="sr-only">Lovely. Pull, then.</span>');
    expect(renderToString(createElement(Said, { who: null, text: "", as: "span" }))).toBe('<span><span aria-hidden="true"></span><span class="sr-only"></span></span>');
  });
});
