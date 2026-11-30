import { describe, expect, it } from "vitest";
import { adopt, dealNames, dealOffer, flourishOf, paradeCompanion, setTee, teeCompanion } from "@/rpg/companions/care";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { spectatorSpec } from "@/rpg/ui/HoleCompanion";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// By the tee, and in the ace parade (Ministry Permits milestone 6, step 6.17): the layer's side.

const DAY = "2026-11-11";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
function household() {
  const offer = dealOffer("device-a", 0)[0];
  let state = adopt(playing(), { offer, name: dealNames("device-a", offer)[0], id: "c00000001", today: DAY, seed: "device-a" });
  const second = dealOffer("device-a", 1)[0];
  state = { ...state, companions: { ...state.companions, list: [...state.companions.list, { id: "c00000002", kind: second.kind, coat: second.coat, name: dealNames("device-a", second)[0], since: "2026-11-12" }] } };
  return state;
}

describe("sits by the tee", () => {
  it("is off by default, one at a time, and the parade still has the first of the household", () => {
    let state = household();
    expect(teeCompanion(state)).toBe(null);
    expect(paradeCompanion(state).id).toBe("c00000001");
    expect(spectatorSpec(state)).toMatchObject({ atTee: false, pose: null });
    state = setTee(state, "c00000002", true, 10);
    expect(teeCompanion(state).id).toBe("c00000002");
    expect(paradeCompanion(state).id).toBe("c00000002");
    expect(spectatorSpec(state).atTee).toBe(true);
    state = setTee(state, "c00000001", true, 11);
    expect(teeCompanion(state).id).toBe("c00000001");
    state = setTee(state, "c00000001", false, 12);
    expect(teeCompanion(state)).toBe(null);
    expect(setTee(state, "c99999999", true, 13)).toBe(state);
  });

  it("asks for nothing without the Ministry or a companion", () => {
    expect(spectatorSpec(emptyMinistry())).toBe(null);
    expect(spectatorSpec(playing())).toBe(null);
  });

  it("keeps the later setting across devices, and only for one of the household", () => {
    const a = sanitizeMinistry(setTee(household(), "c00000001", true, 100));
    const b = sanitizeMinistry(setTee(household(), "c00000002", true, 200));
    expect(mergeMinistry(a, b).companions.tee).toEqual({ id: "c00000002", at: 200 });
    expect(mergeMinistry(b, a).companions.tee).toEqual({ id: "c00000002", at: 200 });
    const off = sanitizeMinistry(setTee(setTee(household(), "c00000001", true, 100), "c00000001", false, 300));
    expect(mergeMinistry(a, off).companions.tee).toEqual({ id: "", at: 300 });
    expect(sanitizeMinistry({ ...household(), companions: { ...household().companions, tee: { id: "c77777777", at: 5 } } }).companions.tee).toBeUndefined();
    expect(sanitizeMinistry({ ...household(), companions: { ...household().companions, tee: { id: "c00000001", at: -1 } } }).companions.tee).toBeUndefined();
    expect(sanitizeMinistry(household()).companions.tee).toBeUndefined();
  });

  it("gives each companion its own Bond 5 flourish, and its words pass the voice rules", () => {
    expect(["twirl", "bow"]).toContain(flourishOf("c00000001"));
    expect(flourishOf("c00000001")).toBe(flourishOf("c00000001"));
    for (const key of ["compTee", "compTeeNote"]) expect(lineProblems(TRANSLATIONS.en[key].replace("{name}", "Biscuit")), key).toEqual([]);
  });
});
