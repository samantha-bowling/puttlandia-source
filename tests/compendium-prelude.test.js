import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// A latecomer's prelude at the Legation (docs/design/m7-compendium.md B23): a monthly province's delegate has a word
// with a player whose province is not open yet, and asks one favour in Puttington, done for love. The packs are the
// desk's own deal of the eleven built-ins (as they would be pressed), mocked in as PACKS.

let mod;
let fav;
let ui;
let dealt;
beforeAll(async () => {
  const { frontierChapters } = await import("@/lib/desk-chapter");
  dealt = frontierChapters([], { packs: [] }).map((c) => c.pack);
  vi.resetModules();
  vi.doMock("@/lib/chapters/packs", async (orig) => ({ ...(await orig()), PACKS: dealt }));
  mod = await import("@/rpg/compendium/prelude");
  fav = await import("@/rpg/pastimes/favours");
  ui = await import("@/rpg/ui/Prelude");
});
afterAll(() => {
  vi.doUnmock("@/lib/chapters/packs");
  vi.resetModules();
});

const playing = (extra = {}) => ({ optIn: "accepted", quests: { prologue: { done: "2026-10-01" } }, favours: { pinned: [], done: {} }, ...extra });

describe("the prelude's favour", () => {
  it("is the delegate's, dated the day their province arrived, a hello to a Puttington keeper, done for love", () => {
    const f = mod.preludeFavour("tall-timbers");
    expect(f.person).toBe(mod.delegateOf("tall-timbers"));
    expect(f.person).toMatch(/^local:tall-timbers:/);
    expect(f.day).toBe("2026-12-01");
    expect(f.id).toBe(`2026-12-01.${f.person}`);
    expect(f.ask).toEqual({ ask: "hello", person: mod.preludeFriend("tall-timbers") });
    expect(f.ask.person).toMatch(/^keeper:/);
    expect(f).toMatchObject({ place: "puttington", pay: 0, love: true, prelude: "tall-timbers" });
    expect(mod.preludeFavour("midnight-shire").day).toBe("2027-10-01");
  });

  it("is none for a province open at launch, a founding one, or one without a pack", () => {
    expect(mod.preludeFavour("cinder-parish")).toBeNull();
    expect(mod.preludeFavour("fondant-hills")).toBeNull();
    expect(mod.preludeFavour("x-nowhere")).toBeNull();
  });

  it("is what favours.js finds under its id, and only there", () => {
    const f = mod.preludeFavour("chrome-commons");
    expect(fav.favourById(f.id)).toEqual(f);
    expect(fav.favourOf("2027-01-02", f.person)?.prelude).toBeUndefined();
  });

  it("pays nothing and takes none of the day's three slots when handed back, and still warms the delegate", () => {
    const f = mod.preludeFavour("tall-timbers");
    const state = playing({ favours: { pinned: [{ id: f.id, at: 1, met: "2026-12-05" }], done: {} } });
    const out = fav.handOver(state, f.id, { today: "2026-12-05", claimed: () => false });
    expect(out.claims).toEqual([]);
    expect(out.facts).toEqual([{ kind: "favour.done", data: { person: f.person, favour: f.id } }]);
    expect(out.state.favours.done[f.id]).toBe("2026-12-05");
  });
});

describe("who the prelude's favour sends word to, and who gives ordinary favours that day", () => {
  it("is always a keeper on the written list, and the list's keepers are all in town today", async () => {
    const { townKeepers } = await import("@/people/registry");
    const here = townKeepers().map((k) => k.key);
    for (const k of mod.PRELUDE_KEEPERS) expect(here, k).toContain(k);
    for (const p of ["tall-timbers", "chrome-commons", "midnight-shire"]) expect(mod.PRELUDE_KEEPERS).toContain(mod.preludeFriend(p));
  });
  it("never deals the delegate as an ordinary giver on their province's arrival day", () => {
    const delegate = mod.delegateOf("tall-timbers");
    for (const day of ["2026-12-01"]) {
      const givers = fav.giversOn(day, { provinces: ["tall-timbers"] });
      expect(givers.map((g) => g.person), day).not.toContain(delegate);
    }
  });
});

describe("where the prelude stands", () => {
  const p = "tall-timbers";
  it("offers a word once the province has arrived, to a player it is not open to", () => {
    expect(ui.preludeStage(playing(), p, { today: "2026-11-30", open: false })).toBe("none");
    expect(ui.preludeStage(playing(), p, { today: "2026-12-01", open: false })).toBe("offer");
    expect(ui.preludeStage(playing(), p, { today: "2026-12-01", open: true })).toBe("none");
    // Favours not open yet (the prologue three days ago), and the layer off.
    expect(ui.preludeStage(playing({ quests: { prologue: { done: "2026-11-30" } } }), p, { today: "2026-12-01", open: false })).toBe("none");
    expect(ui.preludeStage({ optIn: "no" }, p, { today: "2026-12-01", open: false })).toBe("none");
  });

  it("follows the note: pinned, met, done; and the day the province opens, until its chapter begins", () => {
    const f = mod.preludeFavour(p);
    const with_ = (favours, quests = {}) => playing({ favours, quests: { prologue: { done: "2026-10-01" }, ...quests } });
    expect(ui.preludeStage(with_({ pinned: [{ id: f.id, at: 1 }], done: {} }), p, { today: "2026-12-02", open: false })).toBe("pinned");
    expect(ui.preludeStage(with_({ pinned: [{ id: f.id, at: 1, met: "2026-12-02" }], done: {} }), p, { today: "2026-12-02", open: false })).toBe("met");
    const done = with_({ pinned: [], done: { [f.id]: "2026-12-03" } });
    expect(ui.preludeStage(done, p, { today: "2026-12-03", open: false })).toBe("done");
    expect(ui.preludeStage(done, p, { today: "2027-02-01", open: true })).toBe("open");
    expect(ui.preludeStage(with_({ pinned: [], done: { [f.id]: "2026-12-03" } }, { [`chapter-${p}`]: { s: 0 } }), p, { today: "2027-02-01", open: true })).toBe("none");
    // A player who never needed the prelude (open all along) sees no "open" card.
    expect(ui.preludeStage(playing(), p, { today: "2027-02-01", open: true })).toBe("none");
  });
});

describe("the layer's own list at the Legation", () => {
  it("lists the launch three's delegates from their dealt packs (their greeters)", async () => {
    const { delegatesOn } = await import("@/rpg/ui/Flavour");
    const listed = delegatesOn("2026-11-22", { packs: dealt, terrain: [] });
    for (const id of ["cinder-parish", "tumbleweed-territory", "upper-air"]) expect(listed, id).toContain(id);
    expect(listed).not.toContain("tall-timbers");
  });
});

describe("the words", () => {
  const en = TRANSLATIONS.en;
  const keys = Object.keys(en).filter((k) => /^(prl|favPrelude|favLove)/.test(k));
  it("are all there, in the house voice", () => {
    for (let n = 0; n < mod.PRELUDE_WORDINGS; n += 1) {
      for (const k of [`prlHello_${n}`, `prlFar_${n}`, `prlNarrator_${n}`, `favPrelude_${n}`, `favPreludeThanks_${n}`]) expect(en[k], k).toBeTruthy();
    }
    for (const k of keys) {
      const text = en[k].replace(/\{friend\}/g, "the Postmistress").replace(/\{province\}/g, "Tall Timbers").replace(/\{name\}/g, "Bryn");
      expect(lineProblems(text), k).toEqual([]);
    }
  });
  it("say what the lines say about home from the pack", () => {
    const lines = mod.preludeLines("tall-timbers");
    expect(en[lines.home], lines.home).toBeTruthy();
    expect(lines.home).toMatch(/^chdPost_/);
  });
});

describe("what the player sees", () => {
  it("the delegate inside the row, with Have a word for a latecomer, and the word itself", async () => {
    vi.resetModules();
    vi.doMock("@/lib/chapters/packs", async (orig) => ({ ...(await orig()), PACKS: dealt }));
    vi.doMock("@tanstack/react-router", () => ({ useNavigate: () => () => {} }));
    vi.doMock("@/rpg/quests/runtime", async (orig) => ({ ...(await orig()), isProvinceOpen: () => false }));
    vi.doMock("@/rpg/ui/Almanac", async (orig) => ({ ...(await orig()), useProvince: () => ({ name: "Tall Timbers", crest: null, standing: { step: 0 } }) }));
    vi.doMock("@/lib/clock", async (orig) => ({ ...(await orig()), dayKey: () => "2026-12-02" }));
    const state = playing();
    vi.doMock("@/rpg/store", async (orig) => ({ ...(await orig()), useMinistryState: () => state }));
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const P = await import("@/rpg/ui/Prelude");
    const row = renderToStaticMarkup(createElement(P.LegationRowDelegate, { province: "tall-timbers", lang: "en" }));
    expect(row).toContain("Delegate of Tall Timbers");
    expect(row).toContain("a little far for you yet");
    expect(row).toContain('data-testid="prelude-word"');
    expect(row).toContain("Almanack");
    P.haveAWord("tall-timbers");
    const scene = renderToStaticMarkup(createElement(P.PreludeScene, { lang: "en", onClose: () => {} }));
    // One line at a time: the hello first, then "Go on"; the favour comes after the last line.
    expect(scene).toContain('data-testid="prelude"');
    expect(scene).toContain(TRANSLATIONS.en.sceneGoOn);
    expect(scene).not.toContain('data-testid="prelude-ask"');
    P.stopTalking();
    expect(renderToStaticMarkup(createElement(P.PreludeScene, { lang: "en" }))).toBe("");
    for (const m of ["@tanstack/react-router", "@/rpg/quests/runtime", "@/rpg/ui/Almanac", "@/lib/clock", "@/rpg/store"]) vi.doUnmock(m);
  });
});
