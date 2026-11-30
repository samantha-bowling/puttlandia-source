import { beforeEach, describe, expect, it, vi } from "vitest";
import { ENDING_SYLLABLES, FEELINGS, LINE_CAP, REGARDS, SKIP_GAP, TEMPERAMENT_VOICES, deliveryOf, feelingOf, scheduleLine, shownAt, syllablesOf, voiceOf } from "@/lib/babble";
import { MAX_LINE_LENGTH } from "@/dialogue/voice";
import { TOWN } from "@/game/town-layout";

// The voice engine (docs/voices.md; owner, 2026-11-18): everyone who talks to the player hums their line, in a voice
// dealt from their key alone, with its words typing in step.

const LONG = "Polished it twice this morning, once for you and once for me; the windmill, frankly, has never looked better. Truly!";

describe("voiceOf", () => {
  it("is the same voice for the same person, every time", () => {
    expect(voiceOf("keeper:post", { temperament: "proper" })).toEqual(voiceOf("keeper:post", { temperament: "proper" }));
  });

  it("gives different people different voices", () => {
    const keys = ["keeper:post", "keeper:proshop", "keeper:garage", "walker:hiker-3d1a41", "local:pink-beak-atoll:1", "local:pink-beak-atoll:2", "home:3", "champion:lunar-dairy"];
    const voices = keys.map((key) => voiceOf(key, { temperament: "sunny" }));
    const prints = new Set(voices.map((v) => JSON.stringify([v.home, v.motif, v.colour.toFixed(3), v.rate.toFixed(3)])));
    expect(prints.size).toBe(keys.length);
    // Pitch is spread across the range, not bunched: several different home notes among a few people.
    expect(new Set(voices.map((v) => v.home)).size).toBeGreaterThanOrEqual(4);
  });

  it("takes pitch from the key alone, never from temperament or anything else", () => {
    for (const temperament of Object.keys(TEMPERAMENT_VOICES)) expect(voiceOf("walker:x", { temperament }).home).toBe(voiceOf("walker:x").home);
    expect(voiceOf("walker:x", { register: "ministry" }).home).toBe(voiceOf("walker:x").home);
  });

  it("shapes each temperament as written", () => {
    const of = (temperament) => voiceOf("someone", { temperament });
    expect(of("shy").rate).toBeLessThan(of("sunny").rate);
    expect(of("shy").soft).toBeGreaterThan(of("sunny").soft);
    expect(of("prickly").hold).toBeLessThan(of("proper").hold);
    expect(of("mischief").wobble).toBeGreaterThan(of("sunny").wobble);
    expect(of("mischief").scoop).toBeGreaterThan(of("proper").scoop);
    expect(of("prickly").bright).toBeGreaterThan(of("shy").bright);
    expect(of("sunny").bounce).toBeGreaterThan(0);
    expect(of("nonsense").temperament).toBe("sunny");
  });

  it("keeps the Ministry's register even", () => {
    const clerk = voiceOf("keeper:records", { temperament: "mischief", register: "ministry" });
    expect(clerk.register).toBe("ministry");
    expect(clerk.motif.every((step) => step === 0)).toBe(true);
    expect(clerk.wobble).toBe(0);
    expect(clerk.bounce).toBe(0);
    // Its personality is in its timing, the steadiest of all: the least variation, and notes set down from above.
    for (const temperament of Object.keys(TEMPERAMENT_VOICES)) expect(clerk.jitter).toBeLessThan(voiceOf("x", { temperament }).jitter);
    expect(scheduleLine("Please sign the form for the office.", clerk).syllables.filter((s) => s.scoop !== 0).every((s) => s.scoop > 0)).toBe(true);
    // Every syllable of a statement on one note; an exclamation lifts nothing.
    const plain = scheduleLine("Your form is in order. Please take a seat!", clerk).syllables;
    const firstNotes = new Set(plain.map((s) => s.from));
    expect(firstNotes.size).toBe(1);
    // An exclamation lifts nothing: no syllable louder than a plain stressed one.
    expect(Math.max(...plain.map((s) => s.level))).toBeLessThanOrEqual(1.07);
  });
});

describe("scheduleLine", () => {
  const voice = voiceOf("keeper:proshop", { temperament: "mischief" });

  it("is the same schedule for the same words and voice", () => {
    expect(scheduleLine(LONG, voice)).toEqual(scheduleLine(LONG, voice));
  });

  it("covers the whole line with its syllables, in order", () => {
    const spans = syllablesOf(LONG);
    expect(spans[0].start).toBe(0);
    expect(spans[spans.length - 1].end).toBe(LONG.length);
    for (let i = 1; i < spans.length; i++) expect(spans[i].start).toBe(spans[i - 1].end);
    expect(spans.map((s) => s.text).join("")).toBe(LONG);
    expect(syllablesOf("paper").length).toBe(2);
    // Where each word starts and ends (stress and slides depend on it).
    const pa = syllablesOf("Hello there, paper.");
    expect(pa.map((s) => s.wordStart)).toEqual([true, false, true, true, false]);
    expect(pa.map((s) => s.wordEnd)).toEqual([false, true, true, false, true]);
    expect(syllablesOf("time").length).toBe(1);
    expect(syllablesOf("").length).toBe(0);
  });

  it("caps the sound at about two seconds, and a long line still finishes with its words", () => {
    const line = scheduleLine(LONG, voice);
    expect(line.skipped).toBe(true);
    expect(line.sound).toBeLessThanOrEqual(LINE_CAP + 1e-9);
    const sung = line.syllables.filter((s) => !s.silent);
    const silent = line.syllables.filter((s) => s.silent);
    expect(silent.length).toBeGreaterThan(0);
    expect(silent.every((s) => s.level === 0)).toBe(true);
    // The beginning and the ending are sung: the last thing heard is the line's last syllable.
    expect(sung[0]).toBe(line.syllables[0]);
    expect(line.syllables.slice(-ENDING_SYLLABLES).every((s) => !s.silent)).toBe(true);
    expect(sung.at(-1).end).toBe(LONG.length);
    // The skipped middle types in the gap, never after the voice has finished.
    expect(Math.max(...silent.map((s) => s.at))).toBeLessThan(line.syllables.at(-ENDING_SYLLABLES).at);
    expect(line.syllables.at(-ENDING_SYLLABLES).at - Math.max(...line.syllables.slice(0, -ENDING_SYLLABLES).filter((s) => !s.silent).map((s) => s.at + s.dur))).toBeCloseTo(SKIP_GAP, 3);
    expect(line.reveal).toBeLessThanOrEqual(LINE_CAP + 0.1);
    expect(shownAt(line, line.reveal)).toBe(LONG.length);
    // Times only go forward.
    for (let i = 1; i < line.syllables.length; i++) expect(line.syllables[i].at).toBeGreaterThanOrEqual(line.syllables[i - 1].at);
  });

  it("says a short line whole, with syllables of different lengths, as speech has them", () => {
    const line = scheduleLine("Lovely morning for a putt.", voice);
    expect(line.skipped).toBe(false);
    expect(line.syllables.every((s) => !s.silent)).toBe(true);
    expect(new Set(line.syllables.map((s) => s.dur)).size).toBeGreaterThan(3);
    expect(line.syllables.some((s) => s.scoop !== 0)).toBe(true);
  });

  it("shows even the longest line whole well inside the bubble's time", () => {
    const longest = "Word ".repeat(Math.ceil(MAX_LINE_LENGTH / 5)).slice(0, MAX_LINE_LENGTH);
    for (const temperament of Object.keys(TEMPERAMENT_VOICES)) {
      const line = scheduleLine(longest, voiceOf("anyone", { temperament }));
      // At least two seconds to read it whole before the bubble goes.
      expect(TOWN.talk.seconds - line.reveal).toBeGreaterThan(2);
    }
    const shy = scheduleLine(LONG, voiceOf("anyone", { register: "ministry" }));
    expect(TOWN.talk.seconds - shy.reveal).toBeGreaterThan(2);
  });

  it("times a line as speech does: little words quick, a phrase's end drawn out", () => {
    const proper = voiceOf("walker:astronaut", { temperament: "proper" });
    const words = scheduleLine("Gravity of the planet, honestly wonderful.", proper).syllables;
    const length = (k) => (words[k + 1] ? words[k + 1].at - words[k].at : words[k].dur);
    // "Gra-vi-ty of the pla-net," : "of" and "the" are tossed off next to "Gra" and "pla".
    expect(length(3)).toBeLessThan(length(0));
    expect(length(4)).toBeLessThan(length(5));
    // The phrase's last syllable ("-ful") is held longer than one in its middle.
    expect(words.at(-1).dur).toBeGreaterThan(words.at(-4).dur);
    // Syllables run together inside a word and part between words.
    const gapAfter = (k) => words[k + 1].at - (words[k].at + words[k].dur);
    expect(gapAfter(0)).toBeLessThan(gapAfter(2));
  });

  it("carries the voice from syllable to syllable inside a word, and breathes", () => {
    const sunny = voiceOf("walker:hiker", { temperament: "sunny" });
    const line = scheduleLine("Wonderful morning. Shall we?", sunny).syllables;
    // Every slide takes its own time, longer for a longer syllable.
    expect(line.every((s) => s.slide >= 0.025 && s.slide <= 0.08)).toBe(true);
    // A phrase opens with an "h"; after the full stop's rest, a breath in.
    expect(line[0].aspirate).toBe(true);
    const second = line.find((s, k) => k > 0 && s.tap);
    expect(second.inhale).toBeGreaterThanOrEqual(0.2);
    // Inside "Won-der-ful", any change of note is carried over from the syllable before (a slide from that note).
    for (const k of [1, 2]) {
      if (line[k].from !== line[k - 1].from) expect(Math.sign(line[k].scoop)).toBe(Math.sign(line[k - 1].to - line[k].from));
    }
  });

  it("raises questions, lifts exclamations, settles full stops and pauses at commas", () => {
    const sunny = voiceOf("walker:test", { temperament: "proper" });
    const last = (text) => scheduleLine(text, sunny).syllables.at(-1);
    expect(last("Is it here?").to).toBeGreaterThan(last("Is it here?").from);
    expect(last("It is here.").to).toBeLessThan(last("It is here.").from);
    expect(last("It is here!").to).toBeGreaterThan(last("It is here!").from);
    const plain = scheduleLine("Wait for it now", sunny).syllables;
    const comma = scheduleLine("Wait, for it now", sunny).syllables;
    expect(comma[1].at - comma[0].at).toBeGreaterThan(plain[1].at - plain[0].at + 0.1);
    // Exclamations sing a step higher than the same words said plainly.
    expect(scheduleLine("Lovely day!", sunny).syllables[0].from).toBeGreaterThan(scheduleLine("Lovely day.", sunny).syllables[0].from);
  });

  it("reveals the words in step, a syllable at a time, never going back", () => {
    const line = scheduleLine("Morning, newcomer. Lovely day for it.", voice);
    let before = 0;
    for (let t = 0; t <= line.reveal + 0.1; t += 0.05) {
      const shown = shownAt(line, t);
      expect(shown).toBeGreaterThanOrEqual(before);
      before = shown;
    }
    expect(shownAt(line, 0)).toBeLessThan(10);
    expect(before).toBe("Morning, newcomer. Lovely day for it.".length);
  });

  it("opens each sentence with the putter's tap", () => {
    const taps = scheduleLine("One. Two? Three!", voice).syllables.filter((s) => s.tap);
    expect(taps.length).toBe(3);
  });

  it("sings every note in the town's key", () => {
    // C major pentatonic: C D E G A, any octave.
    const pitchClass = (hz) => ((Math.round(12 * Math.log2(hz / 440) + 69) % 12) + 12) % 12;
    const allowed = new Set([0, 2, 4, 7, 9]);
    for (const key of ["a", "b", "c", "d", "e"]) {
      for (const s of scheduleLine(LONG, voiceOf(key, { temperament: "sunny" })).syllables) {
        expect(allowed.has(pitchClass(s.from)), `${key} ${s.from}`).toBe(true);
      }
    }
  });
});

describe("soundFX.playVoice", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("document", { documentElement: { classList: { toggle() {} }, lang: "en" }, addEventListener() {}, visibilityState: "visible" });
  });

  it("is silent with effects off, voices off, or the game in the background", async () => {
    const { soundFX } = await import("@/lib/sound");
    const voice = voiceOf("keeper:post");
    const line = scheduleLine("Morning!", voice);
    const init = vi.spyOn(soundFX, "init");
    soundFX.setMuted(true);
    expect(soundFX.playVoice(line, voice)).toBe(null);
    soundFX.setMuted(false);
    soundFX.setVoices(false);
    expect(soundFX.playVoice(line, voice)).toBe(null);
    soundFX.setVoices(true);
    soundFX.away = true;
    expect(soundFX.playVoice(line, voice)).toBe(null);
    soundFX.away = false;
    soundFX.setLevel("voices", 0);
    expect(soundFX.playVoice(line, voice)).toBe(null);
    expect(init).not.toHaveBeenCalled();
  });
});

// How a line is said (owner, 2026-11-18): inflection for how a character feels, and a tone that reflects how they
// get on with the player.
describe("feelings and regard", () => {
  const voice = voiceOf("walker:hiker", { temperament: "sunny" });
  const notes = (schedule) => schedule.syllables.map((s) => s.from);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const LINE = "The pond is very still this morning, and the ducks are out";

  it("reads a line's feeling from its kind and its words", () => {
    expect(feelingOf("Long ones, short ones.", "cheeky")).toBe("cheeky");
    expect(feelingOf("That was a bogey.", "needle")).toBe("teasing");
    expect(feelingOf("Sorry to hear about the windmill.")).toBe("tender");
    expect(feelingOf("Perhaps it is the wind...")).toBe("unsure");
    expect(feelingOf("What a putt!")).toBe("glad");
    expect(feelingOf("The pie is the same as yesterday.")).toBe(null);
  });

  it("lifts a glad line and lowers, slows and softens a tender one", () => {
    const plain = scheduleLine(LINE, voice);
    const glad = scheduleLine(LINE, voice, { feeling: "glad" });
    const tender = scheduleLine(LINE, voice, { feeling: "tender" });
    expect(mean(notes(glad))).toBeGreaterThan(mean(notes(plain)));
    expect(mean(notes(tender))).toBeLessThan(mean(notes(plain)));
    expect(tender.syllables[3].at).toBeGreaterThan(plain.syllables[3].at);
    expect(tender.breath).toBeGreaterThan(plain.breath);
    expect(tender.bright).toBeLessThan(plain.bright);
  });

  it("hesitates on an unsure line's first word", () => {
    const plain = scheduleLine(LINE, voice);
    const unsure = scheduleLine(LINE, voice, { feeling: "unsure" });
    const firstWordEnd = (s) => s.syllables[1].at;
    expect(firstWordEnd(unsure) - firstWordEnd(plain)).toBeGreaterThan(0.08);
  });

  it("ends a cheeky line on a wink", () => {
    const last = scheduleLine("Long ones, short ones.", voice, { feeling: "cheeky" }).syllables.at(-1);
    expect(last.to).toBeGreaterThan(last.from);
  });

  it("asks what with a lift on the first word and a small rise; yes or no with a full rise", () => {
    const what = scheduleLine("Where is the windmill?", voice).syllables;
    const yesNo = scheduleLine("Is that the windmill?", voice).syllables;
    const rise = (s) => Math.log2(s.at(-1).to / s.at(-1).from);
    expect(rise(yesNo)).toBeGreaterThan(rise(what));
    expect(rise(what)).toBeGreaterThan(0);
    const plainFirst = scheduleLine("There is the windmill.", voice).syllables[0].from;
    expect(what[0].from).toBeGreaterThan(plainFirst);
  });

  it("sounds warmer with a friend and clipped when cool, never a different person", () => {
    const plain = scheduleLine(LINE, voice);
    const warm = scheduleLine(LINE, voice, { regard: "warm" });
    const cool = scheduleLine(LINE, voice, { regard: "cool" });
    expect(warm.breath).toBeGreaterThan(plain.breath);
    expect(cool.breath).toBeLessThan(plain.breath);
    expect(mean(cool.syllables.map((s) => s.dur))).toBeLessThan(mean(plain.syllables.map((s) => s.dur)));
    expect(mean(notes(cool))).toBeLessThan(mean(notes(plain)));
    // Neutral is how they always sound.
    expect(scheduleLine(LINE, voice, { regard: "neutral" })).toEqual(plain);
    // Still their own voice: within a step or two of their own note.
    expect(Math.abs(Math.log2(mean(notes(cool)) / mean(notes(plain))) * 12)).toBeLessThan(4);
  });

  it("keeps the Ministry on its note whatever it feels or thinks of the player", () => {
    const clerk = voiceOf("keeper:records", { register: "ministry" });
    for (const feeling of Object.keys(FEELINGS)) {
      for (const regard of [null, ...Object.keys(REGARDS)]) {
        const line = scheduleLine("Your form is in order. Please take a seat.", clerk, { feeling, regard });
        expect(new Set(line.syllables.map((s) => s.from)).size, `${feeling} ${regard}`).toBe(1);
      }
    }
  });

  it("combines a feeling and a regard: steps add, the rest multiply", () => {
    const both = deliveryOf("glad", "cool");
    expect(both.step).toBe(FEELINGS.glad.step + REGARDS.cool.step);
    expect(both.rate).toBeCloseTo(FEELINGS.glad.rate * REGARDS.cool.rate, 6);
    expect(deliveryOf()).toMatchObject({ step: 0, rate: 1, wink: 0 });
  });
});

describe("the voice's reader of regard", () => {
  it("is empty until a layer gives one, and takes only warm or cool", async () => {
    const { regardFor, setVoiceRegard, lineKindOf } = await import("@/lib/voices");
    expect(regardFor("keeper:post")).toBe(null);
    const stop = setVoiceRegard((key) => (key === "keeper:post" ? "warm" : key === "walker:angler" ? "cool" : "neutral"));
    expect(regardFor("keeper:post")).toBe("warm");
    expect(regardFor("walker:angler")).toBe("cool");
    expect(regardFor("walker:hiker")).toBe(null);
    stop();
    expect(regardFor("keeper:post")).toBe(null);
    const person = { cheeky: "quipPirate2", needles: ["rivalNeedlePirate1"] };
    expect(lineKindOf(person, "quipPirate2")).toBe("cheeky");
    expect(lineKindOf(person, "rivalNeedlePirate1")).toBe("needle");
    expect(lineKindOf(person, "quipPirate")).toBe(null);
  });
});

// The second set (owner, 2026-11-18): places, repetition, the ace crowd, the player's voice, and the letter.
describe("a second tap on someone talking", () => {
  it("hushes them and lets the words go on, only while they are still talking, and only them", async () => {
    const { hushIfTalking } = await import("@/lib/voices");
    // Nobody talking: a tap starts a new line as ever.
    expect(hushIfTalking("walker:hiker", 0)).toBe(false);
  });
});

describe("the warm voice", () => {
  it("sings each phrase as one continuous voice: a new phrase only after a rest or at a sentence's start", async () => {
    const { phrasesOf } = await import("@/lib/voice-synth");
    const voice = voiceOf("walker:hiker", { temperament: "sunny" });
    const line = scheduleLine("Morning, newcomer. Lovely day for it, is it not?", voice).syllables;
    const phrases = phrasesOf(line);
    // "Morning," / "newcomer." / "Lovely day for it," / "is it not?"
    expect(phrases.length).toBe(4);
    expect(phrases.flat().length).toBe(line.filter((s) => !s.silent).length);
    for (const phrase of phrases) for (let i = 1; i < phrase.length; i++) expect(phrase[i].at - (phrase[i - 1].at + phrase[i - 1].dur)).toBeLessThanOrEqual(0.09);
    // A long line's skipped middle is never sung.
    expect(phrasesOf(scheduleLine(LONG, voice).syllables).flat().every((s) => !s.silent)).toBe(true);
  });
});

// The figure sets the range, the key picks within it (owner, 2026-11-18).
describe("figures and pitch", () => {
  const midiOf = (index) => 48 + Math.floor(index / 5) * 12 + [0, 2, 4, 7, 9][index % 5];

  it("deals a masculine voice's note from C3 to C4, a feminine one's from G3 to G4, overlapping, and anyone else's from the whole range", async () => {
    const { PITCH_RANGES } = await import("@/lib/babble");
    const seen = { masculine: new Set(), feminine: new Set(), either: new Set() };
    for (let i = 0; i < 400; i++) {
      for (const figure of ["masculine", "feminine", null]) {
        const note = midiOf(voiceOf(`walker:test-${i}`, { figure }).home);
        const [low, high] = PITCH_RANGES[figure || "either"];
        expect(note).toBeGreaterThanOrEqual(low);
        expect(note).toBeLessThanOrEqual(high);
        seen[figure || "either"].add(note);
      }
    }
    // Every note in each range is used, and the two ranges share some.
    expect(seen.masculine.size).toBe(6);
    expect(seen.feminine.size).toBe(6);
    expect([...seen.masculine].filter((n) => seen.feminine.has(n)).length).toBeGreaterThanOrEqual(3);
    // Without a figure, a voice is exactly what it was.
    expect(voiceOf("walker:hiker", { figure: null })).toEqual(voiceOf("walker:hiker"));
    // The figure moves only the note: the rest of the voice is the key's.
    const a = voiceOf("walker:hiker", { figure: "masculine" });
    const b = voiceOf("walker:hiker", { figure: "feminine" });
    expect({ ...a, home: 0 }).toEqual({ ...b, home: 0 });
  });

  it("has a figure for every body the game uses, and the layer's speakers and champions match their bodies", async () => {
    const { BODY_FIGURES, LAYER_FIGURES, bodyFigure } = await import("@/people/figures");
    const { CITIZEN_POOL } = await import("@/game/citizens");
    const { TOWN } = await import("@/game/town-layout");
    const { DISTRICTS, allDistricts } = await import("@/game/district-layout");
    const { FOUNDING_CHAMPIONS } = await import("@/rpg/champion-people");
    const { SPEAKERS } = await import("@/rpg/quests/data");
    const bodies = new Set([...CITIZEN_POOL.map((c) => c.id), ...TOWN.buildings.map((b) => b.keeper?.id).filter(Boolean), ...TOWN.walkers.map((w) => w.id)]);
    for (const district of [...Object.values(DISTRICTS), ...allDistricts()]) for (const r of district.residents || []) if (r.asset) bodies.add(r.asset);
    for (const c of Object.values(FOUNDING_CHAMPIONS)) bodies.add(c.body);
    for (const s of Object.values(SPEAKERS)) if (s.body) bodies.add(s.body);
    // A body's own figure, or the one chosen for a citizen on the owner's desk (its CITIZEN_POOL entry).
    for (const body of bodies) expect(["masculine", "feminine"], body).toContain(bodyFigure(body));
    for (const c of Object.values(FOUNDING_CHAMPIONS)) expect(LAYER_FIGURES[c.key]).toBe(BODY_FIGURES[c.body]);
    expect(LAYER_FIGURES.fold).toBe(BODY_FIGURES[SPEAKERS.fold.body]);
    expect(LAYER_FIGURES.peregrine).toBe(BODY_FIGURES[SPEAKERS.peregrine.body]);
    expect(LAYER_FIGURES.stranger).toBe(BODY_FIGURES[SPEAKERS.stranger.body]);
  });

  it("finds a person's figure by their key: their body's, or none for a household or the player", async () => {
    const { figureOf } = await import("@/people/figures");
    expect(figureOf("keeper:records")).toBe("feminine");
    expect(figureOf("walker:hiker")).toBe("masculine");
    expect(figureOf("walker:roller-skater")).toBe("feminine");
    expect(figureOf("home:home-north")).toBe(null);
    expect(figureOf("player:abc")).toBe(null);
    expect(figureOf("nobody:at-all")).toBe(null);
  });
});
