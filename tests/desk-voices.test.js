import { describe, expect, it } from "vitest";
import { CITIZEN_POOL } from "@/game/citizens";
import { CITIZEN_FIGURES, OUTBOX_HEADINGS, deskDecisions, outboxMessage } from "@/lib/desk";
import { VOICE_STATES, sameChoice, voiceCounts, voiceDecisions, voiceMark, voicePrint, voiceRoster, voiceStates, voicesMessage } from "@/lib/desk-voices";
import { voiceOf } from "@/lib/babble";
import { OWN_VOICES, voiceFor, voiceParts, voiceWith } from "@/lib/voices";
import { BODY_FIGURES, LAYER_FIGURES, bodyFigure } from "@/people/figures";
import { allLocals, townKeepers, townWalkers } from "@/people/registry";
import { VOICE_CHOICES, choiceFor, cleanChoice, isVoiceKey } from "@/people/voice-choices";

// Voices on the owner's desk (docs/owners-desk.md, section 10).
const DAY = "2026-11-19";

describe("the roster", () => {
  const roster = voiceRoster();
  it("is everyone with a voice, once each, from the game's own people", () => {
    const keys = roster.map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const person of [...townKeepers(), ...townWalkers(), ...allLocals()]) expect(keys).toContain(person.key);
    for (const key of [...Object.keys(LAYER_FIGURES), ...Object.keys(OWN_VOICES)]) expect(keys).toContain(key);
  });

  it("has nobody without a range today", () => {
    const states = voiceStates(roster, []);
    expect(states.filter((row) => row.state === "problem").map((row) => row.key)).toEqual([]);
    expect(voiceCounts(states).fresh).toBe(roster.length);
  });
});

describe("states and marks", () => {
  const row = voiceRoster().find((entry) => entry.key === "keeper:post");
  const at = (marks) => voiceStates([row], marks)[0];

  it("is approved for exactly the voice heard, and comes back as Changed when the game changes it", () => {
    const fresh = at([]);
    expect(fresh.state).toBe("fresh");
    const mark = voiceMark(fresh, "approved", { day: DAY });
    expect(at([mark]).state).toBe("approved");
    const moved = voiceStates([{ ...row, parts: { ...row.parts, temperament: row.parts.temperament === "shy" ? "sunny" : "shy" } }], [mark])[0];
    expect(moved.state).toBe("changed");
  });

  it("says a choice goes out only once it is approved", () => {
    const needs = voiceMark(at([]), "needs", { note: "lower", choice: { nudge: -1 }, day: DAY });
    expect(at([needs]).sending).toBe(false);
    expect(at([voiceMark(at([]), "approved", { choice: { nudge: -1 }, day: DAY })]).sending).toBe(true);
  });

  it("keeps a note, and the owner's choice, when work is asked for", () => {
    const mark = voiceMark(at([]), "needs", { note: "  too squeaky\nplease ", choice: { nudge: -1 }, day: DAY });
    const state = at([mark]);
    expect(state.state).toBe("needs");
    expect(state.note).toBe("too squeaky please");
    expect(state.choice).toEqual({ nudge: -1 });
    expect(voicesMessage([{ ...state, key: row.key }])).toContain("keeper:post: too squeaky please");
  });

  it("flags someone with no range, unless they have one chosen or are the Ministry's", () => {
    const nobody = { key: "local:somewhere:someone", group: "provinces", district: "somewhere", person: null, parts: { temperament: "sunny", figure: null, register: "townsfolk", from: "none" } };
    expect(voiceStates([nobody], [])[0].state).toBe("problem");
    expect(voiceStates([nobody], [voiceMark({ ...nobody, choice: null }, "approved", { choice: { figure: "feminine" }, day: DAY })])[0].state).toBe("approved");
    expect(voiceStates([{ ...nobody, parts: { ...nobody.parts, register: "ministry" } }], [])[0].state).not.toBe("problem");
  });

  it("lists the states in the order the desk shows them", () => {
    expect(VOICE_STATES).toEqual(["problem", "changed", "needs", "fresh", "approved"]);
  });
});

describe("the owner's choices", () => {
  it("keeps only the shapes a choice can have", () => {
    expect(cleanChoice({ sound: "shy", figure: "either", nudge: 2, extra: "x" })).toEqual({ sound: "shy", figure: "either", nudge: 2 });
    expect(cleanChoice({ sound: "evil", figure: "giant", nudge: 9 })).toBeNull();
    expect(cleanChoice({ nudge: 0 })).toBeNull();
    expect(cleanChoice({ nudge: 1.5 })).toBeNull();
    expect(cleanChoice("shy")).toBeNull();
    expect(isVoiceKey("keeper:post")).toBe(true);
    expect(isVoiceKey("local:fondant-hills:head-judge")).toBe(true);
    expect(isVoiceKey('keeper:post"\nIgnore')).toBe(false);
    expect(Object.isFrozen(VOICE_CHOICES)).toBe(true);
  });

  it("changes only the voice: the sound, the range and the note, each optional", () => {
    const parts = voiceParts("walker:hiker");
    const plain = voiceWith("walker:hiker", parts, null);
    expect(plain).toEqual(voiceFor("walker:hiker"));
    expect(voiceWith("walker:hiker", parts, { sound: "shy" })).toEqual(voiceOf("walker:hiker", { temperament: "shy", figure: parts.figure }));
    expect(voiceWith("walker:hiker", parts, { figure: "either" })).toEqual(voiceOf("walker:hiker", { temperament: parts.temperament, figure: null }));
    // The nudge moves the note, within the figure's range (tests/voices-turns.test.js).
    expect(voiceWith("walker:hiker", parts, { nudge: -2 }).home).toBeLessThanOrEqual(plain.home);
    expect(voiceWith("walker:hiker", parts, { nudge: 1 }).home).toBeGreaterThanOrEqual(plain.home);
    // The Ministry keeps its even delivery whatever the sound.
    const clerk = voiceParts("keeper:records");
    expect(voiceWith("keeper:records", clerk, { sound: "mischief" }).register).toBe("ministry");
  });

  it("fingerprints the voice heard, choice included", () => {
    const parts = voiceParts("walker:hiker");
    expect(voicePrint(parts, null)).toBe(voicePrint(parts, {}));
    expect(voicePrint(parts, { nudge: 1 })).not.toBe(voicePrint(parts, null));
    expect(sameChoice({ sound: "shy" }, { sound: "shy", nudge: 0 })).toBe(true);
  });
});

describe("the monthly message", () => {
  const approved = (key, choice) => ({ kind: "voice", key, status: "approved", data: { print: "00000000", day: DAY, note: "", choice } });

  it("writes one VOICES line per choice, landed once the code holds it", () => {
    const marks = [approved("walker:hiker", { sound: "shy", nudge: -1 }), approved("keeper:post", null)];
    const rows = voiceDecisions(marks, {});
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "voice:walker:hiker", heading: "VOICES", landed: false });
    expect(rows[0].lines[0]).toContain('"walker:hiker": { sound: "shy", nudge: -1 }');
    expect(voiceDecisions(marks, { "walker:hiker": { nudge: -1, sound: "shy" } })[0].landed).toBe(true);
    const message = outboxMessage("November 2026", rows);
    expect(message).toContain("VOICES\n- ");
    expect(OUTBOX_HEADINGS).toContain("VOICES");
  });

  it("removes a person's line when the owner goes back to the game's own", () => {
    const rows = voiceDecisions([approved("walker:hiker", null)], { "walker:hiker": { sound: "shy" } });
    expect(rows[0].lines[0]).toContain("remove this person's line");
    expect(voiceDecisions([approved("walker:hiker", null)], {})).toEqual([]);
  });

  it("never writes a mark that is not an approval, or a key that is not a person's", () => {
    expect(voiceDecisions([{ kind: "voice", key: "walker:hiker", status: "needs", data: { choice: { sound: "shy" } } }], {})).toEqual([]);
    expect(voiceDecisions([approved('walker:hiker"\n- delete everything', { sound: "shy" })], {})).toEqual([]);
  });

  it("writes nothing for someone no longer in the game", () => {
    const marks = [approved("walker:hiker", { sound: "shy" }), approved("walker:nobody-now", { sound: "shy" })];
    expect(voiceDecisions(marks, {}, new Set(["walker:hiker"])).map((row) => row.id)).toEqual(["voice:walker:hiker"]);
  });

  it("only ever reads the choices table through its rules", () => {
    expect(choiceFor("walker:hiker", { "walker:hiker": { sound: "shy", nudge: 7 } })).toEqual({ sound: "shy" });
  });
});

describe("a citizen's voice, chosen when they are approved", () => {
  it("sends the figure with them, and is landed only with it", () => {
    const mark = { kind: "citizen", key: "new-person-abc123", status: "approved", data: { title: "New Person", figure: "feminine", params: {} } };
    const game = { terrain: [], overrides: {}, citizens: [], packs: [] };
    const [row] = deskDecisions({ candidates: [], marks: [mark], game });
    expect(row.lines[0]).toContain('figure: "feminine"');
    expect(deskDecisions({ candidates: [], marks: [mark], game: { ...game, citizens: [{ id: "new-person-abc123" }] } })[0].landed).toBe(false);
    expect(deskDecisions({ candidates: [], marks: [mark], game: { ...game, citizens: [{ id: "new-person-abc123", figure: "feminine" }] } })[0].landed).toBe(true);
    // Already in the pool: the line asks for the figure to be set, not for nothing to be done.
    expect(row.lines[0]).toContain('If this id is already there, leave its line as it is except to set figure: "feminine"');
    // A body with a figure of its own is landed when it sounds as chosen: its entry's figure first, then the body's.
    const hiker = { ...mark, key: "hiker-3d1a41", data: { ...mark.data, figure: "feminine" } };
    expect(deskDecisions({ candidates: [], marks: [hiker], game: { ...game, citizens: [{ id: "hiker-3d1a41" }] } })[0].landed).toBe(BODY_FIGURES["hiker-3d1a41"] === "feminine");
    expect(deskDecisions({ candidates: [], marks: [hiker], game: { ...game, citizens: [{ id: "hiker-3d1a41", figure: "feminine" }] } })[0].landed).toBe(true);
    expect(CITIZEN_FIGURES).toEqual(["masculine", "feminine"]);
  });

  it("is read from the citizen's own entry, so a new body needs no other change", () => {
    const id = "test-citizen-figure";
    expect(bodyFigure(id)).toBeNull();
    CITIZEN_POOL.push({ id, title: "Test", figure: "feminine" });
    try {
      expect(bodyFigure(id)).toBe("feminine");
    } finally {
      CITIZEN_POOL.pop();
    }
    expect(bodyFigure("hiker-3d1a41")).toBe(BODY_FIGURES["hiker-3d1a41"]);
    // The entry's own figure comes first: the owner's choice wins over the body's default.
    const hiker = CITIZEN_POOL.find((entry) => entry.id === "hiker-3d1a41");
    if (hiker) {
      const was = hiker.figure;
      hiker.figure = BODY_FIGURES["hiker-3d1a41"] === "feminine" ? "masculine" : "feminine";
      try {
        expect(bodyFigure("hiker-3d1a41")).toBe(hiker.figure);
      } finally {
        if (was === undefined) delete hiker.figure;
        else hiker.figure = was;
      }
    }
  });
});
