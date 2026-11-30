import { beforeEach, describe, expect, it } from "vitest";
import { onFact, reportFact } from "@/lib/facts";
import { getSave, onSaveChange, replaceSave, resetSave, subscribeSave, updateSave } from "@/lib/player-store";
import { emptySave, mergeSaves, sanitizeSave } from "@/lib/save";
import { MINISTRY_KEY, emptyState, getState, sanitizeState, takeInDeviceStore, updateState } from "@/rpg/store";
import { accept, decline, handleFact, startRuntime, switchOff, switchOn } from "@/rpg/runtime";
import { totals } from "@/rpg/ledger";

// The layer's runtime and its record, kept in the player's save (src/rpg/runtime.js, src/rpg/store.js,
// src/lib/ministry-record.js).

beforeEach(() => {
  resetSave();
});

const talk = { kind: "town.talked", data: { person: "walker:angler" }, at: Date.parse("2026-11-10T12:00:00Z") };

describe("the opt-in", () => {
  it("moves only the ways the design allows", () => {
    const fresh = emptyState();
    expect(decline(fresh, 1).optIn).toBe("declined");
    expect(accept(decline(fresh, 1), 2).optIn).toBe("accepted");
    expect(decline(accept(fresh, 1), 2).optIn).toBe("accepted");
    expect(switchOff(accept(fresh, 1), 2).optIn).toBe("off");
    expect(switchOn(switchOff(accept(fresh, 1), 2), 3).optIn).toBe("accepted");
    expect(switchOn(decline(fresh, 1), 2).optIn).toBe("declined");
    expect(switchOff(fresh, 1)).toBe(fresh);
  });
});

describe("facts", () => {
  it("are counted only once the player has said yes", () => {
    const device = "device-a";
    expect(handleFact(emptyState(), talk, { device })).toEqual(emptyState());
    expect(handleFact(decline(emptyState(), 1), talk, { device }).ledger).toEqual(emptyState().ledger);
    const playing = handleFact(accept(emptyState(), 1), talk, { device });
    expect(totals(playing.ledger, "town.talked", "walker:angler").count).toBe(1);
    expect(playing.folded).toBe("2026-11-10");
    const off = handleFact(switchOff(playing, 2), talk, { device });
    expect(totals(off.ledger, "town.talked").count).toBe(1);
  });

  it("fold the Ledger when the day changes", () => {
    let state = accept(emptyState(), 1);
    for (let d = 0; d < 40; d++) state = handleFact(state, { ...talk, at: talk.at + d * 86400000 }, { device: "a" });
    expect(state.ledger.devices.a.recent.length).toBeLessThanOrEqual(30);
    expect(totals(state.ledger, "town.talked").count).toBe(40);
  });

  it("flow from reportFact into the store while the runtime runs", () => {
    updateState((state) => accept(state, 1));
    const stop = startRuntime({ device: () => "device-a", update: updateState });
    reportFact("town.talked", { person: "keeper:post" }, talk.at);
    stop();
    reportFact("town.talked", { person: "keeper:post" }, talk.at);
    expect(totals(getState().ledger, "town.talked", "keeper:post").count).toBe(1);
    expect(getSave().ministry.optIn).toBe("accepted");
  });

  it("count nothing without a device id", () => {
    updateState((state) => accept(state, 1));
    const stop = startRuntime({ device: () => undefined, update: updateState });
    reportFact("town.talked", { person: "keeper:post" }, talk.at);
    stop();
    expect(totals(getState().ledger, "town.talked").count).toBe(0);
    expect(onFact).toBeTypeOf("function");
  });
});

describe("the record in the save", () => {
  it("is absent until the layer first changes something, and cleaned when read", () => {
    expect(getSave().ministry).toBeUndefined();
    expect(getState()).toEqual(emptyState());
    replaceSave({ ...getSave(), ministry: { v: 1, optIn: "maybe", ledger: "x", folded: "yesterday" } });
    expect(getState()).toEqual(emptyState());
    updateState((state) => accept(state, 1));
    expect(getSave().ministry.optIn).toBe("accepted");
  });

  it("is never written over when it is from a newer copy of the game", () => {
    const newer = { v: 99, something: true };
    replaceSave({ ...getSave(), ministry: newer });
    updateState((state) => accept(state, 1));
    expect(getSave().ministry).toEqual(newer);
    expect(sanitizeState(newer).v).toBe(99);
  });

  it("is read as nothing to play when it is from a newer copy, so no reader meets a shape it does not know", () => {
    const newer = { v: 99, optIn: "accepted", companions: { list: { a: 1 } }, deliveries: { round: { stops: {} } } };
    replaceSave({ ...getSave(), ministry: newer });
    expect(getState().optIn).toBe("unasked");
    expect(getState().v).not.toBe(99);
    expect(getSave().ministry).toEqual(newer);
  });

  it("never lets a listener that throws stop golf's save or the account's sync (review, 2026-11-13)", () => {
    let synced = 0;
    const stopSync = onSaveChange(() => {
      synced += 1;
    });
    const stopBad = subscribeSave(() => {
      throw new Error("a layer reader threw");
    });
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(() => updateSave((save) => ({ ...save, best_streak: 3 }))).not.toThrow();
    } finally {
      console.warn = warn;
      stopBad();
      stopSync?.();
    }
    expect(getSave().best_streak).toBe(3);
    expect(synced).toBe(1);
  });

  it("goes with the save between devices: the later answer, both devices' facts, both quests", () => {
    const phone = { ...emptySave("phone"), ministry: handleFact(accept(emptyState(), 10), talk, { device: "phone" }) };
    phone.ministry = { ...phone.ministry, quests: { prologue: { s: 2, step: "homeAsk", n: 0, at: "2026-11-10", done: "", cast: {}, c: {}, thanked: false, aside: false } } };
    const laptop = { ...emptySave("laptop"), ministry: switchOff(handleFact(accept(emptyState(), 10), { ...talk, data: { person: "keeper:post" } }, { device: "laptop" }), 20) };
    laptop.ministry = { ...laptop.ministry, quests: { prologue: { s: 1, step: "appoint", n: 0, at: "2026-11-10", done: "", cast: {}, c: {}, thanked: false, aside: false } } };
    const joined = mergeSaves(phone, laptop);
    expect(joined.ministry.optIn).toBe("off");
    expect(totals(joined.ministry.ledger, "town.talked").count).toBe(2);
    expect(joined.ministry.quests.prologue.step).toBe("homeAsk");
    // The same whichever comes first, and joining a copy with itself changes nothing.
    expect(mergeSaves(laptop, phone).ministry).toEqual(joined.ministry);
    expect(mergeSaves(joined, joined).ministry).toEqual(joined.ministry);
    // A save without a record keeps the other's.
    expect(mergeSaves(emptySave("x"), phone).ministry).toEqual(sanitizeSave(phone).ministry);
    expect(mergeSaves(emptySave("x"), emptySave("y")).ministry).toBeUndefined();
  });

  it("takes in a tester's record from the device store it used to live in, once", () => {
    const stored = new Map([[MINISTRY_KEY, JSON.stringify(accept(emptyState(), 5))]]);
    const storage = { getItem: (k) => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => stored.set(k, v), removeItem: (k) => stored.delete(k) };
    expect(takeInDeviceStore(storage)).toBe(true);
    expect(getSave().ministry.optIn).toBe("accepted");
    expect(stored.has(MINISTRY_KEY)).toBe(false);
    expect(takeInDeviceStore(storage)).toBe(false);
  });
});
