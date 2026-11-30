import { describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { t } from "@/lib/i18n";
import { layerOffers, setOfferSource } from "@/dialogue/offers";
import { handleFact } from "@/rpg/runtime";
import { COOL_LINES, coolLineKey, coolOnes, regardOf } from "@/rpg/regard";
import { coolOffers } from "@/rpg/cool";

// Milestone 3 step 3.7 (docs/design/m3a-ground.md 5.1): a cool person's bubble.

const A = "local:fondant-hills:sponge-champion";
const B = "local:fondant-hills:gingerbread-builder";
const FRIEND = "local:fondant-hills:tearoom-proprietor";
const FEUD = `feud:${A}|${B}|2026-12-01`;
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
const at = (day) => ({ device: "a", now: Date.parse(`${day}T10:00:00Z`) });
const DAY = "2026-12-01";

describe("cool lines", () => {
  it("has every line written, curt and short", () => {
    for (const [set, n] of Object.entries(COOL_LINES)) {
      for (let i = 1; i <= n; i++) {
        const words = t(`regardCool_${set}_${i}`, "en");
        expect(words, `${set} ${i}`).not.toBe(`regardCool_${set}_${i}`);
        expect(words.length).toBeLessThan(40);
      }
    }
  });

  it("finds only the people who are cool, and offers their line at the lowest priority", () => {
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: FEUD, person: A } }, at(DAY));
    // B, and B's kindred friend at the tearoom, who leans B's way (half the weight); never A, whose side was signed.
    expect(coolOnes(state.ledger, { day: DAY }).map((c) => c.person)).toEqual([B, FRIEND]);
    const offers = coolOffers(state, DAY);
    expect(offers).toHaveLength(2);
    expect(offers[0]).toMatchObject({ to: B, low: true });
    expect(offers[0].text).not.toMatch(/^regardCool/);
    // Ten days on, the coolness has faded: nothing.
    expect(coolOffers(state, "2026-12-12")).toEqual([]);
    expect(coolOffers({ ...state, optIn: "declined" }, DAY)).toEqual([]);
  });

  it("leans a friend half as far, and only one step out on the web", () => {
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: FEUD, person: A } }, at(DAY));
    const direct = regardOf(state.ledger, B, { day: DAY });
    const friend = regardOf(state.ledger, FRIEND, { day: DAY });
    expect(friend.band).toBe("cool");
    expect(friend.step).toBeLessThanOrEqual(direct.step);
    // A, whose own side was signed, is not cooled by B's friends' leaning.
    expect(regardOf(state.ledger, A, { day: DAY }).band).not.toBe("cool");
  });

  it("still leans a friend after an old feud of their own", () => {
    // FRIEND was once in a quarrel of their own (an old side, days before); B's side today still moves them.
    let state = handleFact(playing(), { kind: "town.sided", data: { feud: "feud:x|y|2026-11-20", person: FRIEND } }, at("2026-11-21"));
    const before = regardOf(state.ledger, FRIEND, { day: DAY });
    state = handleFact(state, { kind: "town.sided", data: { feud: FEUD, person: A } }, at(DAY));
    const after = regardOf(state.ledger, FRIEND, { day: DAY });
    expect(after.cool).toBeGreaterThan(before.cool);
  });

  it("moves to the next line on a second tap the same day, and a strained friend has their own", () => {
    const regard = { band: "cool", step: 0 };
    expect(coolLineKey(B, regard, { day: DAY, n: 0 })).not.toBe(coolLineKey(B, regard, { day: DAY, n: 1 }));
    expect(coolLineKey(B, { band: "cool", step: 3 }, { day: DAY })).toMatch(/^regardCool_strained_/);
  });

  it("never stands in for another layer's line for the same person", () => {
    const stopA = setOfferSource("test-low", () => [{ id: "cool", to: B, text: "Hm.", low: true }]);
    const stopB = setOfferSource("test-quest", () => [{ id: "quest", to: B, text: "Have you seen my whisk?" }]);
    expect(layerOffers().filter((o) => o.to === B).map((o) => o.id)).toEqual(["quest", "cool"]);
    stopA();
    stopB();
  });
});

describe("regard and a cool bubble agree", () => {
  it("a cool person is cool by regardOf", () => {
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: FEUD, person: A } }, at(DAY));
    expect(regardOf(state.ledger, B, { day: DAY }).band).toBe("cool");
  });
});
