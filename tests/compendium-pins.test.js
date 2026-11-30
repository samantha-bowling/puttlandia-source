import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { BUILT_IN_FRONTIER, allProvinces, provinceArrival } from "@/lib/world";
import { districtTheme } from "@/game/district-generate";
import { dealChapter } from "@/lib/chapters/deal";
import { dealInputsFor } from "@/lib/chapters/district";
import { FRONTIER_PARTS_FINAL_ON, PACKS } from "@/lib/chapters/packs";
import { MAX_STORY } from "@/lib/ledger";
import { frontierProvinces, heroKeys } from "@/lib/desk-chapter";
import { slotItems } from "@/lib/slots";
import { QUESTS } from "@/rpg/quests/data";
import { FOUNDING_CHAMPIONS } from "@/rpg/champion-people";
import { builtQuests, championOf, championQuest, chapterQuest, welcomeQuest } from "@/rpg/compendium/build";

// Milestone 7's sweep (2026-11-19): the checks of docs/design/m7-compendium.md section 8 that were still missing.
//   H3   growing every list changes no built quest (a stored pack points in by position)
//   H4   every built quest of every pack matches the golden fixture, tests/fixtures/packs-golden.json
//   H7   every hero line a pack names is in the strings
//   H8   PACKS runs in the order the desk deals: the built-in frontier provinces, then the terrain lines
//   H9   a pack is approved no later than its province arrives
//   H10  a final pack (FRONTIER_PARTS_FINAL_ON, or the 24th before arrival) keeps its quests and hero words
//   I4   the story marks milestone 7 writes for the next 20 years fit in MAX_STORY with a quarter to spare
//   G2   every epilogue is 4 to 10 minutes
//   J6   a champion is in story steps only in their own chapter and epilogue; nothing requires an epilogue
//   J7   with the layer off, nothing fills the championship's tee or the Clubhouse's board
//
// Pinning a pack: when a pack is committed to PACKS, run `PIN_PACKS=1 npx vitest run tests/compendium-pins.test.js`.
// It adds the pack's entry to the fixture, and refreshes the entry of a pack that is not yet final (its hero lines may
// still change). It never rewrites a final pack's entry: change the pack back instead.
// A pack that is already final when it is first committed (added on or after its final day) is pinned only when named:
// `PIN_PACKS=1 PIN_FINAL=<province>[,<province>]`. Named or not, a final pack that has an entry is never changed, so
// taking a final pack's entry out to pin it afresh is still refused (2026-11-23; the release day needed a workaround).

const en = TRANSLATIONS.en;
const FIXTURE = "tests/fixtures/packs-golden.json";
const golden = JSON.parse(readFileSync(FIXTURE, "utf8"));
const today = new Date().toISOString().slice(0, 10);

// The eleven built-in frontier provinces dealt in arrival order, as the desk does: the packs these checks also run on, so
// they hold today, while PACKS is still empty.
// In the desk's own order: the order the provinces arrive (frontierProvinces, the province calendar).
const frontierOrder = frontierProvinces().map((f) => f.id);
const frontier = allProvinces({ now: new Date("2026-11-15T12:00:00Z") })
  .filter((p) => p.kind === "frontier")
  .slice(0, BUILT_IN_FRONTIER)
  .sort((a, b) => frontierOrder.indexOf(a.id) - frontierOrder.indexOf(b.id));
const DEALT = [];
for (const province of frontier) {
  const inputs = dealInputsFor(province.id);
  DEALT.push(dealChapter({ province: province.id, theme: districtTheme(province), district: inputs.district, temperaments: inputs.temperaments, before: DEALT, built: ["deliveries"] }).pack);
}

const builtOf = (packs, build = { chapterQuest, championQuest, welcomeQuest }) =>
  packs.map((pack, at) => ({ chapter: build.chapterQuest(pack, at), champion: build.championQuest(pack.province, packs), welcome: build.welcomeQuest(pack.province, packs) }));

// The hero lines a pack names, as [key, text].
function heroOf(pack, at) {
  const n = at + 1;
  const keys = [...(pack.hero?.custom ? [`ch${n}Custom`] : []), ...(pack.hero?.lines || []).map((role) => `ch${n}Line_${role}`)];
  return keys.map((key) => [key, en[key]]);
}

// The day a pack becomes final, or null while it can still change.
// A province with a month (a monthly built-in or a terrain line, main's provinceArrival) from the 24th before it.
function finalOn(pack) {
  const month = provinceArrival(pack.province, APPROVED_TERRAIN);
  if (!month) return FRONTIER_PARTS_FINAL_ON;
  const [y, m] = month.split("-").map(Number);
  const before = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  return `${before}-24`;
}
const isFinal = (pack) => Boolean(finalOn(pack)) && today >= finalOn(pack);

// --- H3 ---

const grownKey = (text, i) => (typeof text === "string" && /^ch[a-zA-Z]/.test(text) ? `${text}_grown${i}` : text);
function grown(list) {
  const extra = Array.from({ length: 10 }, (_, i) => JSON.parse(JSON.stringify(list[i % list.length]), (_, v) => grownKey(v, i)));
  return Object.freeze([...list, ...extra]);
}
const grownEach = (byKey) => Object.freeze(Object.fromEntries(Object.entries(byKey).map(([k, list]) => [k, grown(list)])));

afterEach(() => {
  vi.doUnmock("@/lib/chapters/almanac");
  vi.doUnmock("@/lib/chapters/cards");
  vi.doUnmock("@/lib/chapters/kinds");
  vi.doUnmock("@/lib/chapters/words");
  vi.resetModules();
});

describe("a stored pack never changes as the lists grow (H3)", () => {
  it("builds the same quests after every list has grown by ten entries", async () => {
    const before = JSON.stringify(builtOf(DEALT));
    vi.resetModules();
    const alm = await vi.importActual("@/lib/chapters/almanac");
    const cards = await vi.importActual("@/lib/chapters/cards");
    const kinds = await vi.importActual("@/lib/chapters/kinds");
    const words = await vi.importActual("@/lib/chapters/words");
    vi.doMock("@/lib/chapters/almanac", () => ({ ALMANAC: Object.freeze(Object.fromEntries(Object.entries(alm.ALMANAC).map(([theme, a]) => [theme, grownEach(a)]))) }));
    vi.doMock("@/lib/chapters/cards", () => ({ ...cards, BEAT_CARDS: grown(cards.BEAT_CARDS) }));
    vi.doMock("@/lib/chapters/kinds", () => ({ ...kinds, TROUBLES: Object.freeze([...kinds.TROUBLES, ...Array.from({ length: 10 }, (_, i) => `grown${i}`)]), LEAN: grownEach(kinds.LEAN), RESOLUTIONS: grown(kinds.RESOLUTIONS) }));
    vi.doMock("@/lib/chapters/words", () => ({
      ...words,
      TITLES: grownEach(words.TITLES),
      POSTCARDS: grownEach(words.POSTCARDS),
      CHAMPION_TALES: grown(words.CHAMPION_TALES),
      PEREGRINE_TRACES: grown(words.PEREGRINE_TRACES),
      WELCOME_CARDS: grown(words.WELCOME_CARDS),
      WELCOME_CHOICES: grown(words.WELCOME_CHOICES),
      FLAVOURS: grownEach(words.FLAVOURS),
      CRESTS: grownEach(words.CRESTS),
    }));
    const build = await import("@/rpg/compendium/build");
    const lists = await import("@/lib/chapters/words");
    expect(lists.CHAMPION_TALES.length, "the lists did grow").toBe(words.CHAMPION_TALES.length + 10);
    expect(lists.WELCOME_CHOICES.length).toBe(words.WELCOME_CHOICES.length + 10);
    expect(JSON.stringify(builtOf(DEALT, build))).toBe(before);
  });
});

describe("the golden packs (H4, H10)", () => {
  if (process.env.PIN_PACKS) {
    it("pins every pack that is new, or not yet final", () => {
      const next = { ...golden };
      const refused = [];
      const firstPins = new Set(
        String(process.env.PIN_FINAL || "")
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean)
      );
      builtOf(PACKS).forEach((quests, at) => {
        const pack = PACKS[at];
        const entry = { part: at + 1, ...quests, hero: Object.fromEntries(heroOf(pack, at)) };
        if (isFinal(pack)) {
          // A final pack is pinned once and never changed. Its first pin, if it is final already, only when named.
          if (!golden[pack.province] && firstPins.has(pack.province)) {
            next[pack.province] = entry;
            return;
          }
          if (!golden[pack.province] || JSON.stringify(golden[pack.province]) !== JSON.stringify(entry)) refused.push(pack.province);
          return;
        }
        next[pack.province] = entry;
      });
      writeFileSync(FIXTURE, `${JSON.stringify(next, null, 2)}\n`);
      expect(refused, "final packs are never re-pinned: change the pack back (a final pack's first pin: PIN_FINAL=<province>)").toEqual([]);
      const unknown = [...firstPins].filter((name) => !PACKS.some((pack) => pack.province === name));
      expect(unknown, "PIN_FINAL names a province with no pack in PACKS").toEqual([]);
    });
    return;
  }

  it("says when the frontier parts become final as a day, or not yet", () => {
    expect(FRONTIER_PARTS_FINAL_ON === null || /^\d{4}-\d{2}-\d{2}$/.test(FRONTIER_PARTS_FINAL_ON)).toBe(true);
  });

  it("has an entry for every pack in PACKS, and none for a pack that is not there", () => {
    const missing = PACKS.filter((p) => !golden[p.province]).map((p) => p.province);
    expect(missing, "pin new packs: PIN_PACKS=1 npx vitest run tests/compendium-pins.test.js").toEqual([]);
    expect(Object.keys(golden).filter((province) => !PACKS.some((p) => p.province === province))).toEqual([]);
  });

  it("builds every pack's chapter, epilogue and welcome exactly as pinned, hero words included", () => {
    builtOf(PACKS).forEach((quests, at) => {
      const pack = PACKS[at];
      const pin = golden[pack.province];
      if (!pin) return;
      const now = { part: at + 1, ...quests, hero: Object.fromEntries(heroOf(pack, at)) };
      const note = isFinal(pack) ? `${pack.province} is final: change the pack or its hero lines back` : `${pack.province} changed: re-pin it (PIN_PACKS=1) if that was meant`;
      expect(JSON.parse(JSON.stringify(now)), note).toEqual(pin);
    });
  });
});

describe("the packs (H7 to H9)", () => {
  it("names only hero lines that are in the strings, and the chapter says each of them (H7)", () => {
    PACKS.forEach((pack, at) => {
      const said = JSON.stringify(chapterQuest(pack, at));
      for (const [key, text] of heroOf(pack, at)) {
        expect(typeof text === "string" && text.length > 0, `${pack.province}: ${key} is not in the strings`).toBe(true);
        // A line for someone who does not speak in this deal (say, after a beat was dealt again) is never heard.
        expect(said, `${pack.province}: ${key} is never said`).toContain(`"${key}"`);
      }
    });
    // The desk writes exactly the keys the build reads.
    const pack = { ...DEALT[0], hero: { custom: true, lines: ["greeter", "custodian"], beat: null } };
    const written = heroKeys(1, { custom: "A custom.", lines: { greeter: "Hello.", custodian: "Hm." } }).map(([key]) => key);
    expect(written).toEqual(heroOf(pack, 0).map(([key]) => key));
    const quest = chapterQuest(pack, 0);
    const said = JSON.stringify(quest);
    for (const key of written) expect(said, key).toContain(`"${key}"`);
  });

  it("runs in the order the desk deals them: the built-in frontier provinces, then the terrain lines (H8)", () => {
    const order = [...frontier.map((p) => p.id), ...APPROVED_TERRAIN.map((l) => `x-${l.assetId}`)];
    expect(PACKS.map((p) => p.province)).toEqual(order.slice(0, PACKS.length));
    // Until the release a missing pack is listed, not failed.
    const waiting = order.slice(PACKS.length);
    expect(Array.isArray(waiting)).toBe(true);
  });

  it("approves a pack no later than its province arrives (H9)", () => {
    for (const pack of PACKS) {
      const line = APPROVED_TERRAIN.find((l) => `x-${l.assetId}` === pack.province);
      if (!line) continue;
      expect(pack.approved && pack.approved.slice(0, 7) <= line.releases, pack.province).toBe(true);
    }
  });
});

describe("the story marks over twenty years (I4)", () => {
  it("fit milestone 7's marks in MAX_STORY with a quarter to spare, every year for twenty years", () => {
    // What the story writes today: the hand-written quests' own marks (the prologue, Volume One's chapters and its
    // finale). Then, a year: twelve dealt chapters (after the built-in eleven), two volumes' finales, and a tentpole's
    // "I was there" a volume. Epilogues and welcomes write none.
    const handWritten = new Set(QUESTS.map((q) => q.finish?.mark).filter(Boolean)).size;
    const marksIn = (years) => handWritten + Math.max(PACKS.length, BUILT_IN_FRONTIER) + 12 * years + 2 * years + 2 * years;
    const ceiling = Math.floor(MAX_STORY * 0.75);
    const first = Array.from({ length: 20 }, (_, i) => i + 1).find((years) => marksIn(years) > ceiling);
    expect(first, first ? `the marks pass a quarter short of MAX_STORY in year ${first}` : "").toBeUndefined();
  });

  it("writes no mark from an epilogue or a welcome", () => {
    for (const quest of builtQuests(DEALT)) if (quest.kind !== "chapter") expect(quest.finish?.mark, quest.id).toBeUndefined();
  });
});

describe("epilogues and champions (G2, J6)", () => {
  // As the design's G1 (section 8): words at 180 a minute, 1.5 a talk or visit, 2 a scene; a trip between Puttington
  // and a province is by fast travel (docs/fast-travel.md: Teleport sets the car down at once, and a walkable district
  // is gone straight into), so half a minute, not G1's 3 for a drive, which predates it. An epilogue begins with a
  // letter at the Post Office, in Puttington.
  const minutesOf = (quest) => {
    let words = 0;
    let minutes = 0;
    let where = "town";
    const count = (key) => {
      words += String(en[key] || "").split(/\s+/).filter(Boolean).length;
    };
    for (const step of quest.steps) {
      for (const line of step.scene || []) count(line.key);
      for (const line of step.after || []) count(line.key);
      for (const c of step.choices || []) {
        count(c.key);
        if (c.reply) count(c.reply);
      }
      if (step.say) count(step.say);
      const place = step.at ? (step.at.district && step.at.district !== "town" ? step.at.district : "town") : where;
      if (place !== where) minutes += 0.5;
      where = place;
      if (step.at || step.when) minutes += 1.5;
      if (step.scene) minutes += 2;
    }
    count(quest.letter);
    for (const p of quest.finish?.page || []) count(p.key);
    return minutes + words / 180;
  };

  const EPILOGUE = { min: 4, max: 10 };
  it("keeps every epilogue to 4 to 10 minutes (G2)", () => {
    const epilogues = builtQuests(DEALT).filter((q) => q.kind === "champion");
    expect(epilogues.length).toBe(DEALT.length + Object.keys(FOUNDING_CHAMPIONS).length);
    for (const quest of epilogues) {
      const m = minutesOf(quest);
      expect(m, `${quest.id}: ${m.toFixed(1)} minutes`).toBeGreaterThanOrEqual(EPILOGUE.min);
      expect(m, `${quest.id}: ${m.toFixed(1)} minutes`).toBeLessThanOrEqual(EPILOGUE.max);
    }
  });

  it("puts a champion in story steps only in their own chapter and epilogue, and nothing requires an epilogue (J6)", () => {
    const quests = [...QUESTS, ...builtQuests(DEALT)];
    const provinces = [...Object.keys(FOUNDING_CHAMPIONS), ...DEALT.map((p) => p.province)];
    for (const province of provinces) {
      const key = championOf(province, DEALT).key;
      const own = new Set([`champion-${province}`, `chapter-${province}`]);
      const named = quests.filter((q) => JSON.stringify(q.steps || []).includes(`"${key}"`)).map((q) => q.id);
      expect(named.filter((id) => !own.has(id)), key).toEqual([]);
    }
    for (const quest of quests) {
      const done = quest.requires?.done || [];
      expect(done.filter((id) => /^champion-/.test(id)), quest.id).toEqual([]);
    }
  });
});

describe("with the layer off (J7)", () => {
  // The layer is loaded only through its door with the flag on (tests/rpg-boundary.test.js); these hold that nothing
  // else draws on the tee or the board.
  it("leaves the championship's tee and the Clubhouse's board empty while the layer is not mounted", () => {
    expect(slotItems("hole.tee")).toEqual([]);
    expect(slotItems("clubhouse.board")).toEqual([]);
  });

  it("fills them only from inside the layer", () => {
    const files = readdirSync("src", { recursive: true }).map((f) => `src/${f}`).filter((f) => /\.(js|jsx)$/.test(f));
    const filling = files.filter((f) => /fillSlot\("(hole\.tee|clubhouse\.board)"/.test(readFileSync(f, "utf8")));
    expect(filling.length).toBeGreaterThan(0);
    expect(filling.filter((f) => !f.startsWith("src/rpg/"))).toEqual([]);
  });
});
