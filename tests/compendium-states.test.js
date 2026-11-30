import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { emptyLedger, recordFact } from "@/lib/ledger";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { personByKey } from "@/people/registry";
import { NEWS_WALKER, POST_KEEPER, arrivalNews, arrivalOffers } from "@/rpg/arrival-news";
import { nextPartOn, partArrivals, partsArrivedBetween, provinceArrived } from "@/rpg/compendium/arrivals";
import { whileOut } from "@/rpg/moments";
import { delegatesOn } from "@/rpg/ui/Flavour";
import { FOUNDING_PACKS } from "@/rpg/provinces/index";

// Milestone 7's sweep, the player's side (docs/design/m7-compendium.md 9.1, 9.3, 11): when parts arrive, While You
// Were Out's line for them, the empty pigeonhole's next date, the Legation's dealt delegates, and their words.

const en = TRANSLATIONS.en;
const packs = [{ province: "cinder-parish" }, { province: "x-kettle" }, { province: "x-moor" }];
const terrain = [
  { assetId: "moor", releases: "2027-02" },
  { assetId: "kettle", releases: "2026-12" },
  { assetId: "nopack", releases: "2027-03" },
];
const opts = { packs, terrain };

describe("when a dealt province's part arrives (4.9)", () => {
  it("is the 1st of its terrain's month, for packs with a terrain line, in arrival order", () => {
    expect(partArrivals(opts)).toEqual([
      { province: "x-kettle", on: "2026-12-01" },
      { province: "x-moor", on: "2027-02-01" },
    ]);
  });

  it("names the parts that came while the player was away, and the next one due", () => {
    expect(partsArrivedBetween("2026-11-20", "2026-12-03", opts)).toEqual(["x-kettle"]);
    expect(partsArrivedBetween("2026-12-01", "2026-12-03", opts)).toEqual([]);
    expect(partsArrivedBetween("2026-11-01", "2027-03-01", opts)).toEqual(["x-kettle", "x-moor"]);
    expect(partsArrivedBetween("2026-12-03", "2026-12-03", opts)).toEqual([]);
    expect(nextPartOn("2026-11-19", opts)).toBe("2026-12-01");
    expect(nextPartOn("2026-12-01", opts)).toBe("2027-02-01");
    expect(nextPartOn("2027-02-01", opts)).toBeNull();
  });

  it("counts a built-in frontier province as arrived always, and a terrain one from its day", () => {
    expect(provinceArrived("cinder-parish", "2026-01-01", opts)).toBe(true);
    expect(provinceArrived("x-kettle", "2026-11-30", opts)).toBe(false);
    expect(provinceArrived("x-kettle", "2026-12-01", opts)).toBe(true);
    expect(provinceArrived("x-nopack", "2027-06-01", opts)).toBe(false);
  });
});

describe("While You Were Out (11, back after weeks)", () => {
  const state = { optIn: "accepted", ledger: emptyLedger(), quests: {} };
  const part = (province) => ({ kind: "chapter", quest: { cast: { province } } });
  const keys = (out) => (out?.lines || []).map((l) => [l.key, l.args?.n]);

  it("says how many parts came from the frontier and wait in the pigeonholes", () => {
    const two = whileOut(state, { since: "2026-11-01", today: "2027-02-03", parts: { arrived: ["x-kettle", "x-moor"], waiting: [part("x-kettle"), part("x-moor")] } });
    expect(keys(two)).toContainEqual(["slipParts", 2]);
    const one = whileOut(state, { since: "2026-11-01", today: "2026-12-03", parts: { arrived: ["x-kettle"], waiting: [part("x-kettle"), part("cinder-parish")] } });
    expect(keys(one)).toContainEqual(["slipPart", 1]);
  });

  it("counts from the pigeonholes it is handed, as the slip's screen hands them", () => {
    // No parts arrived in the window: whatever is waiting, no line.
    expect(whileOut(state, { since: "2026-11-01", today: "2026-11-03", waiting: [part("x-kettle")] })).toBeNull();
  });

  it("says nothing of a part that is not in the pigeonholes, or that came before they left", () => {
    expect(whileOut(state, { since: "2026-11-01", today: "2026-12-03", parts: { arrived: ["x-kettle"], waiting: [] } })).toBeNull();
    expect(whileOut(state, { since: "2026-11-01", today: "2026-12-03", parts: { arrived: [], waiting: [part("x-kettle")] } })).toBeNull();
  });
});

describe("the Legation (4.10, 9.1)", () => {
  it("lists the founding four's delegates, then each built-in frontier one whose pack reads", () => {
    const founding = Object.keys(FOUNDING_PACKS);
    const read = (id) => (id === "cinder-parish" ? { delegate: "local:cinder-parish:greeter" } : null);
    expect(delegatesOn("2026-11-19", { ...opts, read })).toEqual([...founding, "cinder-parish"]);
    expect(delegatesOn("2026-11-19", { packs: [{ province: "cinder-parish" }, { province: "soggy-bottom" }], terrain, read })).toEqual([...founding, "cinder-parish"]);
    expect(delegatesOn("2026-11-19", { packs: [] })).toEqual(founding);
  });

  it("leaves a monthly arrival to main's own list, so it is never listed twice", () => {
    const read = () => ({ delegate: "local:x:greeter" });
    expect(delegatesOn("2027-02-01", { ...opts, read }).filter((id) => id.startsWith("x-"))).toEqual([]);
  });
});

describe("the words", () => {
  it("are in English and pass the voice rules", () => {
    for (const key of ["slipPart", "slipParts", "chdNextPart", "chdLegationFar", "chdFolioChampion"]) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Kettle Lakes")), key).toEqual([]);
    }
  });
});

describe("the town talks about arrivals (B20)", () => {
  const prologue = { prologue: { done: "2026-11-01" } };
  const deal = { packs: [{ province: "x-kettle", theme: "woodland", almanac: [0, 0, 0, 0, 0], postcard: 0, chapter: { cast: { greeter: "greeter" } } }], terrain: [{ assetId: "kettle", releases: "2026-12" }] };
  const playing = { ...accept(emptyState(), Date.parse("2026-11-01T12:00:00Z")), quests: prologue };
  const said = (day, state = playing, opts = deal) => arrivalOffers(state, day, "en", opts).map((o) => [o.to, o.key]);

  it("has the Post Office say the postcard is in the week before, and the part has come the week after", () => {
    expect(said("2026-11-23")).toEqual([]);
    expect(said("2026-11-24")).toEqual([[POST_KEEPER, "quipPostPostcard"]]);
    expect(said("2026-12-01")).toEqual([[POST_KEEPER, "quipPostNewPart"], [NEWS_WALKER, "quipBackpackerNewPart"]]);
    expect(said("2026-12-07").length).toBe(2);
    expect(said("2026-12-08")).toEqual([]);
  });

  it("says nothing before the prologue, or while no dealt province is due", () => {
    expect(said("2026-12-01", { ...playing, quests: {} })).toEqual([]);
    expect(arrivalOffers(playing, "2026-12-01", "en", { packs: [], terrain: [] })).toEqual([]);
    expect(arrivalNews(playing, "2026-12-01", deal)).toEqual({ postcard: false, part: true });
    // Switched off: nothing (no talk is recorded then, so it would repeat on every tap).
    expect(said("2026-12-01", { ...playing, optIn: "off" })).toEqual([]);
  });

  it("is said once a day: not by someone already talked to today", () => {
    const talked = recordFact(emptyLedger(), { fact: { kind: "town.talked", data: { person: POST_KEEPER } }, device: "a", day: "2026-12-01", at: 1 });
    expect(said("2026-12-01", { ...playing, ledger: talked })).toEqual([[NEWS_WALKER, "quipBackpackerNewPart"]]);
  });

  it("is in English and the house voice, from people who are in town", () => {
    for (const key of ["quipPostPostcard", "quipPostNewPart", "quipBackpackerNewPart"]) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key]), key).toEqual([]);
    }
    expect(personByKey(POST_KEEPER)).toBeTruthy();
    expect(personByKey(NEWS_WALKER)).toBeTruthy();
  });
});
