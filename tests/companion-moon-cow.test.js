import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { packOf } from "@/rpg/provinces";
import { pedigreeLetters } from "@/rpg/companions/pedigree";
import { lettersFor, setLetterSource } from "@/rpg/letters";
import { personName } from "@/rpg/quests/index";
import { progressOf } from "@/rpg/progress";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: Lunar Dairy's moon cow opens the Provincial tier, with its way in: the delegate's letter
// while its certificate waits, and the crate at the gate (drawn by the garden; src/game/home-companions.js).

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
// Star counts are as they were at 2 Standing points a star; a star is 1 since the six places (owner, 2026-11-23).
const dairy = (stars) => [{ id: "lunar-dairy", name: "Lunar Dairy", provinceStars: stars * 2 }];

describe("the moon cow", () => {
  it("is Lunar Dairy's Provincial kind, the one its pack names, in the pool and on the desk's list", () => {
    const cow = kindOf("moon-cow");
    expect(cow).toMatchObject({ tier: "provincial", province: "lunar-dairy", asset: "cow-base", class: "provincial" });
    expect(packOf("lunar-dairy").companion).toBe("moon-cow");
    expect(COMPANION_KINDS.find((k) => k.id === "moon-cow")).toMatchObject({ tier: "provincial", asset: "cow-base" });
    expect(cow.coats).toHaveLength(4);
    expect(COMPANION_POOL.some((k) => k.id === "moon-cow")).toBe(true);
  });

  it("opens at Freeholder of Lunar Dairy, and only there", () => {
    expect(openKinds(progressOf(playing(), { provinces: dairy(34) }), "provincial")).toEqual([]);
    expect(openKinds(progressOf(playing(), { provinces: dairy(35) }), "provincial").map((k) => k.id)).toEqual(["moon-cow"]);
  });

  it("keeps its certificate in the post from the delegate until it is collected, worked out and never stored", () => {
    expect(pedigreeLetters(playing(), DAY, dairy(20))).toEqual([]);
    const [letter] = pedigreeLetters(playing(), DAY, dairy(40));
    expect(letter).toMatchObject({ id: "pedigree|moon-cow", day: DAY, from: packOf("lunar-dairy").delegate, province: "Lunar Dairy" });
    expect(personName(letter.from)).toBeTruthy();
    // Collected: one per household, so the letter goes.
    const progress = progressOf(playing(), { provinces: dairy(40) });
    const offer = { kind: "moon-cow", coat: "midnight", line: kindOf("moon-cow").lines[0] };
    const after = adopt(playing(), { offer, name: dealNames("s", offer, [])[0], id: "c00000001", today: DAY, seed: "s", tier: "provincial", progress });
    expect(after.companions.list[0]).toMatchObject({ kind: "moon-cow", coat: "midnight" });
    expect(sanitizeMinistry(after).companions.list[0].kind).toBe("moon-cow");
    expect(pedigreeLetters(after, DAY, dairy(40))).toEqual([]);
    // In the post, through the letter source the mount registers.
    const stop = setLetterSource("pedigree", (state, today) => pedigreeLetters(state, today, dairy(40)));
    const post = lettersFor(playing(), { today: DAY });
    expect(post.find((l) => l.id === "pedigree|moon-cow")).toMatchObject({ from: packOf("lunar-dairy").delegate, read: false });
    expect(post.find((l) => l.id === "pedigree|moon-cow").text).toContain("Lunar Dairy");
    expect(lettersFor(after, { today: DAY }).some((l) => l.id === "pedigree|moon-cow")).toBe(false);
    stop();
    expect(adopt(after, { offer, name: dealNames("s", offer, [after.companions.list[0].name])[0], id: "c00000002", today: DAY, seed: "s", tier: "provincial", progress })).toBe(after);
  });

  it("speaks in the voice, with its pedigree and the letter's words", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("moon-cow") || ["compPedigreeLetter", "compCoat_moonSilver", "compCoat_crater", "compCoat_midnight", "compCoat_dairy"].includes(k));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
