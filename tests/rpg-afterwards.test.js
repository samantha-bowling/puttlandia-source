import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { markStory } from "@/rpg/ledger";
import { APPOINTMENT_ID, HOME_LINES, PEREGRINE_LETTER, appointmentWaiting, finaleDay, gateViewOf, homeLine, isEnumerator, peregrineLetters, rocketPlaced } from "@/rpg/afterwards";
import { BORDER_DEFAULT, borderView, setBorderView } from "@/lib/border-view";
import { lettersFor, readLetter, setLetterSource } from "@/rpg/letters";
import { VOLUME_ONE } from "@/rpg/quests/data";
import { PUTTINGTON_SPOTS } from "@/lib/story-places";
import { TRANSLATIONS } from "@/lib/strings";

// After Volume One (docs/design/m4-volume-one.md 8; build step 9).

const { en } = TRANSLATIONS;
const AT = Date.parse("2026-11-10T12:00:00Z");
const done = (day) => ({ s: 99, step: "", n: 0, at: day, done: day, cast: {}, c: {}, thanked: false, aside: false });
function filed(day = "2026-11-10") {
  const state = accept(emptyState(), AT);
  return { ...state, ledger: markStory(state.ledger, VOLUME_ONE.filed), quests: { ...state.quests, finale: done(day) } };
}

describe("the Enumerator of the Realm", () => {
  it("is the player who filed the Census, and nobody else", () => {
    expect(isEnumerator(accept(emptyState(), AT))).toBe(false);
    expect(isEnumerator({ ...emptyState(), ledger: markStory(emptyState().ledger, VOLUME_ONE.filed) })).toBe(false);
    expect(isEnumerator(filed())).toBe(true);
    expect(finaleDay(filed("2026-11-12"))).toBe("2026-11-12");
  });
  it("gets the Letters of Appointment once, until filed", () => {
    expect(appointmentWaiting(accept(emptyState(), AT))).toBe(false);
    expect(appointmentWaiting(filed())).toBe(true);
    expect(appointmentWaiting(readLetter(filed(), APPOINTMENT_ID))).toBe(false);
  });
  it("has every word the appointment and the passport need", () => {
    for (const key of ["apptHeading", "apptTo", "apptBody", "apptDuties", "apptRule", "apptSlip", "apptFile", "apptTitle", "bookletAppointment", "apptSealVolume", "apptSealRealm", "pereRocketHead", "speakerPeregrine", "pereLetter"]) expect(en[key], key).toBeTruthy();
  });
});

describe("Peregrine's one letter", () => {
  it("comes seven days after the finale, and not before", () => {
    const state = filed("2026-11-10");
    expect(peregrineLetters(state, "2026-11-16")).toEqual([]);
    expect(peregrineLetters(state, "2026-11-17")).toEqual([{ id: PEREGRINE_LETTER, day: "2026-11-17", from: "peregrine", nameKey: "speakerPeregrine", key: "pereLetter" }]);
    expect(peregrineLetters(accept(emptyState(), AT), "2026-11-30")).toEqual([]);
  });
  it("is never a second letter, and leaves the pile a fortnight after it came once read", () => {
    const state = filed("2026-11-10");
    expect(peregrineLetters(state, "2027-03-01")).toHaveLength(1);
    const read = readLetter(state, PEREGRINE_LETTER);
    expect(peregrineLetters(read, "2026-12-01")).toHaveLength(1);
    expect(peregrineLetters(read, "2026-12-02")).toEqual([]);
  });
  it("is signed by him at the Post Office", () => {
    const off = setLetterSource("peregrine-test", peregrineLetters);
    const letters = lettersFor(filed("2026-11-10"), { today: "2026-11-18" });
    off();
    const his = letters.find((letter) => letter.id === PEREGRINE_LETTER);
    expect(his).toMatchObject({ name: "Peregrine Tally", day: "2026-11-17", read: false });
    expect(his.text).toMatch(/^Dear Enumerator/);
  });
});

describe("Peregrine at home", () => {
  it("has nothing at the rocket until the Census is filed", () => {
    expect(rocketPlaced(accept(emptyState(), AT))).toEqual([]);
    const things = rocketPlaced(filed());
    expect(things.map((thing) => thing.asset)).toEqual(["city-bicycle-5b67d1", "camping-lantern-21d14b", "mailbox-8e36e8"]);
    for (const thing of things) {
      expect(thing.place).toBe("puttington");
      expect(PUTTINGTON_SPOTS.some((spot) => spot.id === thing.spot)).toBe(true);
      expect(thing.tap).toBe(true);
    }
  });
  it("says one of his five lines, the same all day", () => {
    expect(HOME_LINES.every((key) => en[key])).toBe(true);
    expect(homeLine("2026-11-18")).toBe(homeLine("2026-11-18"));
    const days = new Set(Array.from({ length: 20 }, (_, i) => homeLine(`2026-12-${String(i + 1).padStart(2, "0")}`)));
    expect(days.size).toBeGreaterThan(2);
  });
});

describe("the Welcome Gate, as this player sees it", () => {
  const at = (step) => ({ ...accept(emptyState(), AT), quests: { finale: { s: 0, step, n: 0, at: "2026-11-10", cast: {}, c: {}, thanked: false, aside: false } } });
  it("is everyone's gate, spare bicycle and all, until the finale reaches it", () => {
    expect(gateViewOf(emptyState())).toEqual({});
    expect(gateViewOf(accept(emptyState(), AT))).toEqual({});
    expect(gateViewOf(at("leads"))).toEqual({});
  });
  it("has Peregrine and his mended bicycle there while the finale's gate and home are open", () => {
    expect(gateViewOf(at("gate"))).toEqual({ peregrine: true });
    expect(gateViewOf(at("home"))).toEqual({ peregrine: true });
    expect(gateViewOf(at("file"))).toEqual({});
  });
  it("is empty once the Census is filed: both bicycles have gone to the rocket", () => {
    expect(gateViewOf(filed())).toEqual({ spare: false, peregrine: false });
  });
  it("takes only what a layer may change, and nothing with no layer", () => {
    expect(borderView()).toEqual(BORDER_DEFAULT);
    const off = setBorderView("test", () => ({ spare: false, peregrine: true, extra: 1 }));
    expect(borderView()).toEqual({ spare: false, peregrine: true });
    off();
    const broken = setBorderView("broken", () => {
      throw new Error("no");
    });
    expect(borderView()).toEqual(BORDER_DEFAULT);
    broken();
    expect(en.legationSpareSign).toBe("Gone to count something. Back presently.");
  });
});
