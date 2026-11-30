import { describe, expect, it } from "vitest";
import { TURN_GAP_MS, TURN_GATHER_MS, turnQueue } from "@/lib/voices";
import { nudgeVoice, voiceOf } from "@/lib/babble";
import { voiceParts, voiceWith } from "@/lib/voices";

// Taking turns (owner, 2026-11-19: "business before small talk"): lines that open together at one place take turns,
// what someone has for the player first, small talk only when nobody has any.

// A clock the test moves by hand.
function clock() {
  let now = 0;
  let timers = [];
  return {
    wait: (fn, ms) => {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return timer;
    },
    clear: (timer) => {
      timers = timers.filter((entry) => entry !== timer);
    },
    tick(ms) {
      now += ms;
      for (;;) {
        const due = timers.filter((timer) => timer.at <= now).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        timers = timers.filter((timer) => timer !== due);
        due.fn();
      }
    },
  };
}

function line(queue, log, name, priority = "business") {
  const done = queue.join({ priority, onTurn: () => log.push(`${name} speaks`), onSkip: () => log.push(`${name} gives way`) });
  return done;
}

describe("taking turns at a counter", () => {
  it("waits a moment for everyone arriving together, then gives business the first turn and drops the small talk", () => {
    const time = clock();
    const queue = turnQueue(time);
    const log = [];
    line(queue, log, "greeting", "smalltalk");
    const courier = line(queue, log, "courier");
    line(queue, log, "gill");
    time.tick(TURN_GATHER_MS - 1);
    expect(log).toEqual([]);
    time.tick(1);
    expect(log).toEqual(["greeting gives way", "courier speaks"]);
    // Nobody cuts in: Gill waits for the courier to finish, then a beat.
    courier();
    time.tick(TURN_GAP_MS - 1);
    expect(log).toEqual(["greeting gives way", "courier speaks"]);
    time.tick(1);
    expect(log).toEqual(["greeting gives way", "courier speaks", "gill speaks"]);
  });

  it("lets the greeting speak when nobody has business, and a later line waits for it rather than cutting it off", () => {
    const time = clock();
    const queue = turnQueue(time);
    const log = [];
    const greeting = line(queue, log, "greeting", "smalltalk");
    time.tick(TURN_GATHER_MS);
    expect(log).toEqual(["greeting speaks"]);
    line(queue, log, "reply");
    time.tick(1000);
    expect(log).toEqual(["greeting speaks"]);
    greeting();
    time.tick(TURN_GAP_MS);
    expect(log).toEqual(["greeting speaks", "reply speaks"]);
  });

  it("keeps small talk quiet for the rest of the visit once anyone has had business, however late it arrives", () => {
    const time = clock();
    const queue = turnQueue(time);
    const log = [];
    const business = line(queue, log, "invitation");
    time.tick(TURN_GATHER_MS);
    // A greeting arriving while business is being talked, or after it, gives way at once.
    line(queue, log, "greeting", "smalltalk");
    business();
    time.tick(TURN_GAP_MS);
    line(queue, log, "late greeting", "smalltalk");
    time.tick(TURN_GATHER_MS + TURN_GAP_MS);
    expect(log).toEqual(["invitation speaks", "greeting gives way", "late greeting gives way"]);
    // A new visit starts afresh.
    queue.close();
    line(queue, log, "tomorrow's greeting", "smalltalk");
    time.tick(TURN_GATHER_MS);
    expect(log.at(-1)).toBe("tomorrow's greeting speaks");
  });

  it("moves on when a line goes before its turn, or is hushed, and ends every turn when the place closes", () => {
    const time = clock();
    const queue = turnQueue(time);
    const log = [];
    const first = line(queue, log, "first");
    const second = line(queue, log, "second");
    line(queue, log, "third");
    time.tick(TURN_GATHER_MS);
    second(); // gone while waiting: never spoken
    first(); // hushed
    time.tick(TURN_GAP_MS);
    expect(log).toEqual(["first speaks", "third speaks"]);
    line(queue, log, "waiting");
    queue.close();
    time.tick(10000);
    expect(log).toEqual(["first speaks", "third speaks"]);
  });

  it("is safe to finish twice", () => {
    const time = clock();
    const queue = turnQueue(time);
    const log = [];
    const a = line(queue, log, "a");
    line(queue, log, "b");
    time.tick(TURN_GATHER_MS);
    a();
    a();
    time.tick(TURN_GAP_MS);
    expect(log).toEqual(["a speaks", "b speaks"]);
  });
});

describe("the owner's nudge", () => {
  it("moves a voice up or down the scale, never past its figure's range", () => {
    const parts = voiceParts("walker:hiker");
    const plain = voiceOf("walker:hiker", { temperament: parts.temperament, figure: parts.figure });
    for (const steps of [-2, -1, 1, 2]) {
      const moved = voiceWith("walker:hiker", parts, { nudge: steps });
      expect(Math.abs(moved.home - plain.home)).toBeLessThanOrEqual(Math.abs(steps));
    }
    // At the top of a range there is nowhere higher to go.
    let top = plain;
    for (let i = 0; i < 20; i++) top = nudgeVoice(top, 1, "masculine");
    expect(nudgeVoice(top, 2, "masculine")).toBe(top);
  });
});
