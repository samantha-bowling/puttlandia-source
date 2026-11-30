import { describe, expect, it } from "vitest";
import { emptyLedger, recordFact } from "@/lib/ledger";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { teeCardOf } from "@/rpg/ui/ChampionTee";
import { BOSS_PAR } from "@/lib/world";
import { FOUNDING_CHAMPIONS } from "@/rpg/champion-people";
import { opensLine } from "@/rpg/ui/Register";

// Closing milestone 7: the champion's card on the championship's tee (6.4), and Royal's second way on the register (R7).

const boss = { world: { boss: true, provinceId: "fondant-hills" } };
const met = { optIn: "accepted", quests: { "champion-fondant-hills": { s: 3, step: "board", done: "2026-11-20" } }, ledger: emptyLedger() };

describe("the champion's card on the tee", () => {
  it("shows on their championship, before the first stroke, once the player has met them", () => {
    expect(teeCardOf(met, { hole: boss, mode: "world" })).toEqual({ name: "The Retired Auditor", since: 1983, matched: false });
    const en = TRANSLATIONS.en;
    expect(en.chdTeeCard.replace("{name}", "The Retired Auditor").replace("{card}", String(BOSS_PAR)).replace("{since}", "1983")).toBe("The Retired Auditor's card: 5. Since 1983.");
  });

  it("stays away everywhere else", () => {
    expect(teeCardOf({ ...met, quests: {} }, { hole: boss, mode: "world" })).toBeNull();
    expect(teeCardOf(met, { hole: { world: { boss: false, provinceId: "fondant-hills" } }, mode: "world" })).toBeNull();
    expect(teeCardOf(met, { hole: boss, mode: "world", strokes: 1 })).toBeNull();
    expect(teeCardOf(met, { hole: boss, mode: "world", practice: true })).toBeNull();
    expect(teeCardOf(met, { hole: boss, mode: "daily" })).toBeNull();
    expect(teeCardOf({ ...met, optIn: "declined" }, { hole: boss, mode: "world" })).toBeNull();
    expect(teeCardOf(met, { hole: boss, mode: "world", entering: true })).toBeNull();
    // A province with no champion, even with an epilogue somehow done for it.
    const nowhere = { ...met, quests: { ...met.quests, "champion-nowhere": { done: "2026-11-20" } } };
    expect(teeCardOf(nowhere, { hole: { world: { boss: true, provinceId: "nowhere" } }, mode: "world" })).toBeNull();
  });

  it("says matched once the champion is beaten", () => {
    const ledger = recordFact(emptyLedger(), { fact: { kind: "champion.beaten", data: { province: "fondant-hills" } }, device: "dev-a", day: "2026-11-21", at: 1 });
    expect(teeCardOf({ ...met, ledger }, { hole: boss, mode: "world" }).matched).toBe(true);
  });
});

describe("the card's number", () => {
  it("is the championship's par, so 'make par or better' and the card agree (the board's framed card reads it too)", () => {
    expect(BOSS_PAR).toBe(5);
    for (const champ of Object.values(FOUNDING_CHAMPIONS)) expect(champ.card, champ.key).toBe(BOSS_PAR);
  });
});

describe("the register's Royal slip", () => {
  it("names both ways in", () => {
    expect(opensLine("companions:royal", { lang: "en" })).toBe("Opens at Grade 15, or with a champion beaten");
    expect(opensLine("companions:eccentric", { lang: "en" })).toBe("Opens at Grade 5");
  });
});

describe("the closing lines", () => {
  it("are in the house voice", () => {
    for (const key of ["chdTeeCard", "chdTeeMatch", "chdTeeMatched", "chdOpensGradeOrChampion"]) expect(lineProblems(TRANSLATIONS.en[key]), key).toEqual([]);
  });
});
