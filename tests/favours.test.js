import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { districtFor } from "@/game/district-layout";
import { DAILY_SOURCES } from "@/economy/sources";
import { emptySave, mergeSaves, withDayClaims } from "@/lib/save";
import { FACT_KINDS } from "@/lib/facts";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { lineProblems } from "@/dialogue/voice";
import { personByKey } from "@/people/registry";
import { TEMPERAMENTS } from "@/people/temperament";
import { tiesOf } from "@/people/web";
import { ASKS, askCondition, askProblems } from "@/rpg/asks";
import { advance, startQuest } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { placeOf } from "@/rpg/census";
import { viewByKey } from "@/rpg/pastimes/views";
import {
  CHAIN_CLAIM,
  CLAIMS,
  MAX_PINNED,
  PAY,
  TEMPLATE_KINDS,
  TEMPLATE_WORDINGS,
  THINGS,
  PAYOFFS,
  WRITTEN,
  boardCount,
  canDo,
  chainFact,
  chainOf,
  chainOffers,
  chainTalk,
  currentChain,
  favourById,
  favourOf,
  favoursOn,
  giversOn,
  handOver,
  noteFact,
  offersFor,
  payOf,
  pin,
  pinChain,
  possible,
  stageOf,
  startLine,
  takeDown,
  talkLine,
  talkLinks,
  weekOf,
  mondayOf,
  writtenChains,
} from "@/rpg/pastimes/favours";

const EN = TRANSLATIONS.en;
const PROVINCES = ["pink-beak-atoll", "fondant-hills", "windmill-canton", "lunar-dairy"];
const FROM = [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }, ...PROVINCES.map((id) => ({ place: id, spots: spotsFor(districtFor(id)) }))];
const CAN = { from: FROM, views: true, garden: true, census: true, gnomesHere: [] };
const DAY = "2026-11-20";
const playing = (extra = {}) => ({ ...emptyMinistry(), optIn: "accepted", quests: { prologue: { s: 9, step: "", n: 0, at: "2026-11-01", done: "2026-11-02", cast: {}, c: {}, thanked: true, aside: false } }, ...extra });
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10));

describe("asks (C10)", () => {
  it("every ask names a fact the game has and checks its params", () => {
    for (const [kind, ask] of Object.entries(ASKS)) {
      expect(FACT_KINDS.some((f) => f.id === ask.fact)).toBe(true);
      const params = Object.fromEntries(ask.params.map((name) => [name, "x"]));
      expect(askCondition({ ask: kind, ...params }).fact).toBe(ask.fact);
      for (const name of ask.params) expect(askProblems({ ask: kind })).toContain(`asks for ${kind} without its ${name}`);
    }
    expect(askProblems({ ask: "juggle" })[0]).toMatch(/not an ask/);
  });

  it("a quest's goal step is done only by a matching fact after it opened", () => {
    const quest = { id: "goal-test", kind: "errand", title: "favBoardTitle", giver: "keeper:post", start: "given", steps: [{ id: "picture", goal: { ask: "view", view: "puttington:duck" }, docket: "favBoardTitle" }] };
    expect(validateQuest(quest)).toEqual([]);
    const defs = () => quest;
    const shot = { kind: "photo.taken", data: { subject: "puttington:duck" } };
    // Before it opened, nothing to advance.
    expect(advance({}, defs, shot, { day: DAY }).events).toEqual([]);
    let quests = startQuest({}, quest, DAY);
    expect(advance(quests, defs, { kind: "photo.taken", data: { subject: "puttington:square" } }, { day: DAY }).quests).toEqual(quests);
    quests = advance(quests, defs, shot, { day: DAY }).quests;
    expect(quests["goal-test"].done).toBe(DAY);
  });

  it("an unknown ask or a missing param fails validation", () => {
    const quest = (goal) => ({ id: "bad", kind: "errand", title: "favBoardTitle", giver: "keeper:post", start: "given", steps: [{ id: "a", goal, docket: "favBoardTitle" }] });
    expect(validateQuest(quest({ ask: "juggle" })).join(" ")).toMatch(/not an ask/);
    expect(validateQuest(quest({ ask: "view" })).join(" ")).toMatch(/without its view/);
  });
});

describe("the day's favours", () => {
  it("are the same for everyone, three in town and one a Regular province", () => {
    const a = giversOn(DAY, { provinces: ["fondant-hills"] });
    expect(a).toEqual(giversOn(DAY, { provinces: ["fondant-hills"] }));
    expect(a.filter((g) => g.place === PUTTINGTON)).toHaveLength(3);
    expect(a.filter((g) => g.place === "fondant-hills")).toHaveLength(1);
    // A province's pick is its own: opening another changes nobody else's.
    const b = giversOn(DAY, { provinces: ["fondant-hills", "lunar-dairy"] });
    expect(b.filter((g) => g.place !== "lunar-dairy")).toEqual(a);
    expect(giversOn(DAY, { avoid: a.map((g) => g.person) }).some((g) => a.some((x) => x.person === g.person))).toBe(false);
  });

  it("each favour is worked out again from its id alone, and only asks for what can happen", () => {
    for (const day of days("2026-11-16", 21)) {
      for (const favour of favoursOn(day, { provinces: PROVINCES })) {
        expect(favourById(favour.id)).toEqual(favour);
        expect(askProblems(favour.ask)).toEqual([]);
        expect(possible(favour.ask, day)).toBe(true);
        expect(EN[favour.note]).toBeTruthy();
        expect(EN[favour.thanks]).toBeTruthy();
        expect([PAY.town, PAY.province, PAY.two]).toContain(favour.pay);
        if (favour.ask.ask === "hello") expect(tiesOf(favour.person, day).some((t) => t.a === favour.ask.person || t.b === favour.ask.person)).toBe(true);
      }
    }
  });

  it("pays by how far it sends you", () => {
    expect(payOf(PUTTINGTON, { ask: "carry" })).toBe(PAY.town);
    expect(payOf(PUTTINGTON, { ask: "view", view: "puttington:duck" })).toBe(PAY.town);
    expect(payOf("fondant-hills", { ask: "crop", plant: "corn" })).toBe(PAY.province);
    expect(payOf(PUTTINGTON, { ask: "view", view: "lunar-dairy:rocket" })).toBe(PAY.two);
  });

  it("a written favour's moment that cannot come round this week is not dealt", () => {
    // The stargazer's cows by moonlight need only the night, which always comes round.
    expect(possible({ ask: "view", view: "lunar-dairy:cows-moon" }, DAY)).toBe(true);
    expect(possible({ ask: "view", view: "nowhere:at-all" }, DAY)).toBe(false);
    expect(possible({ ask: "gnome", gnome: "nobody" }, DAY)).toBe(false);
  });

  it("are offered only to a player who can do them", () => {
    const favour = { place: PUTTINGTON, ask: { ask: "view", view: "lunar-dairy:rocket" } };
    expect(canDo(favour, CAN)).toBe(true);
    expect(canDo(favour, { ...CAN, views: false })).toBe(false);
    expect(canDo(favour, { ...CAN, from: FROM.slice(0, 1) })).toBe(false);
    expect(canDo({ place: PUTTINGTON, ask: { ask: "crop", plant: "corn" } }, { ...CAN, garden: false })).toBe(false);
    expect(canDo({ place: PUTTINGTON, ask: { ask: "gnome", gnome: "dot" } }, CAN)).toBe(false);
    expect(canDo({ place: PUTTINGTON, ask: { ask: "gnome", gnome: "dot" } }, { ...CAN, gnomesHere: ["dot"] })).toBe(true);
  });
});

describe("pinning and handing over", () => {
  const dealt = favoursOn(DAY, { provinces: PROVINCES }).filter((f) => f.ask.ask !== "gnome");
  const [one, two, three, four] = dealt;

  it("opens on the third day after the prologue", () => {
    const state = playing();
    expect(offersFor(state, { today: "2026-11-04", dealt, can: CAN })).toEqual([]);
    expect(offersFor(state, { today: "2026-11-05", dealt, can: CAN }).length).toBeGreaterThan(0);
  });

  it("holds three at most; the fourth asks which comes down, and nothing is lost", () => {
    let state = playing();
    for (const [i, f] of [one, two, three].entries()) state = pin(state, f.id, 1000 + i).state;
    expect(boardCount(state)).toBe(MAX_PINNED);
    expect(pin(state, four.id, 2000).into).toBe("full");
    const swapped = pin(state, four.id, 2000, one.id);
    expect(swapped.into).toBe("pinned");
    expect(swapped.state.favours.pinned.map((p) => p.id)).toEqual([two.id, three.id, four.id]);
    // Taken down, it is offered again by its person.
    const offers = offersFor(swapped.state, { today: DAY, dealt, can: CAN });
    expect(offers.some((o) => o.id === `fav-offer|${one.id}`)).toBe(true);
    expect(takeDown(swapped.state, two.id).favours.pinned).toHaveLength(2);
  });

  it("counts only what happens after the note is pinned, then hands over once and pays", () => {
    const favour = { ...one };
    const fact = factFor(favour.ask);
    // Done before pinning: nothing is waiting for it.
    let state = playing();
    expect(noteFact(state, fact, DAY).met).toEqual([]);
    state = pin(state, favour.id, 1000).state;
    expect(handOver(state, favour.id, { today: DAY })).toBeNull();
    const after = noteFact(state, fact, DAY);
    expect(after.met).toEqual([favour.id]);
    state = after.state;
    expect(offersFor(state, { today: DAY, dealt, can: CAN })[0]).toMatchObject({ id: `fav-give|${favour.id}`, to: favour.person, key: favour.thanks });
    const out = handOver(state, favour.id, { today: DAY, claimed: (s) => s === "favour_a" });
    expect(out.claims).toEqual([["favour_b", DAY, favour.pay]]);
    expect(out.facts).toEqual([{ kind: "favour.done", data: { person: favour.person, favour: favour.id } }]);
    expect(out.state.favours.done[favour.id]).toBe(DAY);
    expect(handOver(out.state, favour.id, { today: DAY })).toBeNull();
    expect(offersFor(out.state, { today: DAY, dealt, can: CAN }).some((o) => o.favour.id === favour.id)).toBe(false);
    // Past three a day it still comes down, unpaid.
    expect(handOver(state, favour.id, { today: DAY, claimed: () => true }).claims).toEqual([]);
  });

  it("a note from someone who has gone comes down, pays and warms nobody", () => {
    let state = pin(playing(), one.id, 1000).state;
    const out = handOver(state, one.id, { today: DAY, gone: true });
    expect(out.claims).toHaveLength(1);
    expect(out.facts).toEqual([]);
  });

  it("keeps three across a join, the earliest pinned, with what was done on either", () => {
    const a = sanitizeMinistry({ ...playing(), favours: { pinned: [{ id: one.id, at: 1 }, { id: two.id, at: 3 }], done: {} } });
    const b = sanitizeMinistry({ ...playing(), favours: { pinned: [{ id: three.id, at: 2 }, { id: four.id, at: 4 }, { id: one.id, at: 5, met: DAY }], done: {} } });
    const joined = mergeMinistry(a, b).favours;
    expect(joined.pinned).toEqual([{ id: one.id, at: 1, met: DAY }, { id: three.id, at: 2 }, { id: two.id, at: 3 }]);
    expect(mergeMinistry(b, a).favours).toEqual(joined);
    // Done on one device: gone from the other's board.
    const c = sanitizeMinistry({ ...playing(), favours: { pinned: [], done: { [two.id]: DAY } } });
    expect(mergeMinistry(a, c).favours.pinned.map((p) => p.id)).toEqual([one.id]);
  });
});

function factFor(ask) {
  if (ask.ask === "view") return { kind: "photo.taken", data: { subject: ask.view } };
  if (ask.ask === "crop") return { kind: "item.used", data: { item: "bed", how: "pick", plant: ask.plant } };
  if (ask.ask === "gnome") return { kind: "item.found", data: { item: `gnome:${ask.gnome}` } };
  if (ask.ask === "carry") return { kind: "pastime.finished", data: { pastime: "deliveries-again", outcome: "level" } };
  return { kind: "town.talked", data: { person: ask.person } };
}

describe("chains", () => {
  it("names the ISO week", () => {
    expect(weekOf("2026-11-16")).toBe("2026-W47");
    expect(weekOf("2026-11-22")).toBe("2026-W47");
    expect(weekOf("2027-01-01")).toBe("2026-W53");
    expect(mondayOf("2026-W47")).toBe("2026-11-16");
  });

  it("walk real ties, three or four people, and only into open places", () => {
    for (let w = 40; w < 60; w++) {
      const week = weekOf(new Date(Date.UTC(2026, 0, 5 + (w - 2) * 7)).toISOString().slice(0, 10));
      const chain = chainOf(week, { from: FROM });
      expect(chain).toBeTruthy();
      expect(chain.people.length).toBeGreaterThanOrEqual(3);
      expect(chain.people.length).toBeLessThanOrEqual(4);
      expect(new Set(chain.people).size).toBe(chain.people.length);
      expect(chain.ask.ask).not.toBe("hello");
      for (const key of chain.people) expect(personByKey(key)).toBeTruthy();
      if (!chain.written) {
        chain.people.slice(1).forEach((key, i) => expect(tiesOf(chain.people[i], mondayOf(week)).some((t) => t.a === key || t.b === key)).toBe(true));
        for (const key of chain.people) expect(placeOf(key)).toBe(PUTTINGTON);
      }
      // With only Puttington open, never a written chain into the provinces.
      expect(chainOf(week, { from: FROM.slice(0, 1) }).written).toBe(false);
    }
  });

  it("a written chain is done once", () => {
    const weeks = Array.from({ length: 30 }, (_, i) => weekOf(new Date(Date.UTC(2026, 10, 16 + i * 7)).toISOString().slice(0, 10)));
    const hammer = weeks.find((w) => chainOf(w, { from: FROM }).id === "hammer");
    expect(hammer).toBeTruthy();
    expect(chainOf(hammer, { from: FROM, told: (mark) => mark === "keepsake:chain:hammer" }).id).not.toBe("hammer");
  });

  it("goes out along the string, waits on the ask, and comes back down to a payoff", () => {
    const week = weekOf(DAY);
    const chain = chainOf(week, { from: FROM });
    const k = chain.people.length;
    let state = playing();
    const start = chainOffers(state, { today: DAY, from: FROM });
    expect(start).toEqual([expect.objectContaining({ id: `fav-chain|${week}|start`, to: chain.people[0] })]);
    state = pinChain(state, week).state;
    expect(boardCount(state)).toBe(1);
    const talks = [];
    for (let guard = 0; guard < 20; guard++) {
      const at = stageOf(chain, state.favours.chain.link);
      if (at.stage === "done") break;
      if (at.stage === "ask") {
        // Talking to anyone while it waits on the ask moves nothing on.
        expect(chainTalk(state, currentChain(state, { from: FROM }), at.person, { today: DAY })).toBeNull();
        expect(chainFact(state, chain, { kind: "town.talked", data: { person: "walker:nobody" } }).met).toBe(false);
        state = chainFact(state, chain, factFor(chain.ask)).state;
        continue;
      }
      const offer = chainOffers(state, { today: DAY, from: FROM })[0];
      expect(offer.to).toBe(at.person);
      expect(chainTalk(state, chain, "walker:somebody-else", { today: DAY })).toBeNull();
      const out = chainTalk(state, chain, at.person, { today: DAY });
      talks.push(out);
      state = out.state;
    }
    expect(state.favours.chain.done).toBe(DAY);
    const warmed = talks.flatMap((t) => t.facts).filter((f) => f.kind === "favour.done").map((f) => f.data.person);
    expect(warmed).toEqual([...chain.people].reverse());
    const last = talks[talks.length - 1];
    expect(last.claims).toEqual([[CHAIN_CLAIM, mondayOf(weekOf(DAY)), PAY.chain]]);
    expect(last.facts).toContainEqual({ kind: "pastime.finished", data: { pastime: "favour" } });
    expect(talks).toHaveLength(2 * k - 1);
    // This week's is done: nobody offers another.
    expect(chainOffers(state, { today: DAY, from: FROM })).toEqual([]);
  });

  it("a chain counts as one of the three notes", () => {
    const dealt = favoursOn(DAY, { provinces: PROVINCES });
    let state = pinChain(playing(), weekOf(DAY)).state;
    state = pin(state, dealt[0].id, 1).state;
    state = pin(state, dealt[1].id, 2).state;
    expect(pin(state, dealt[2].id, 3).into).toBe("full");
    expect(pinChain(pin(playing(), dealt[0].id, 1).state, weekOf(DAY)).into).toBe("pinned");
  });

  it("joins: the later link of the same chain; a newer week only once the older is done", () => {
    const a = sanitizeMinistry({ ...playing(), favours: { pinned: [], done: {}, chain: { id: "2026-W47", link: 2, done: "" } } });
    const b = sanitizeMinistry({ ...playing(), favours: { pinned: [], done: {}, chain: { id: "2026-W47", link: 4, done: "" } } });
    expect(mergeMinistry(a, b).favours.chain.link).toBe(4);
    const c = sanitizeMinistry({ ...playing(), favours: { pinned: [], done: {}, chain: { id: "2026-W48", link: 0, done: "" } } });
    expect(mergeMinistry(a, c).favours.chain.id).toBe("2026-W47");
  });
});

describe("the words", () => {
  const every = [];
  for (const kind of TEMPLATE_KINDS) for (const temperament of TEMPERAMENTS) {
    for (let n = 1; n <= TEMPLATE_WORDINGS; n++) every.push(`favAsk_${kind}_${temperament}_${n}`);
    every.push(`favThanks_${kind}_${temperament}`);
  }
  for (const list of Object.values(WRITTEN)) for (const entry of list) every.push(entry.note, entry.thanks);
  for (const chain of writtenChains()) {
    every.push(`favC_${chain.id}_start`);
    for (const link of talkLinks(chain.people.length)) every.push(`favC_${chain.id}_${link}`);
  }
  for (const thing of THINGS) every.push(`favThing_${thing}`);
  for (let n = 1; n <= PAYOFFS; n++) every.push(`favChainPayoff_${n}`);
  every.push("favChainStart", "favChainMiddle", "favChainLast", "favChainHanded", "favChainBack");

  it("every line is written, and keeps to the voice", () => {
    for (const key of every) {
      expect(EN[key], key).toBeTruthy();
      expect(lineProblems(EN[key]), key).toEqual([]);
    }
    for (const [key, text] of Object.entries(EN)) if (key.startsWith("fav")) expect(lineProblems(text), key).toEqual([]);
  });

  it("every written favour's person and view exist, and every chain's lines are its talks", () => {
    for (const [person, list] of Object.entries(WRITTEN)) {
      expect(personByKey(person), person).toBeTruthy();
      for (const entry of list) {
        expect(askProblems(entry.ask)).toEqual([]);
        if (entry.ask.ask === "view") expect(viewByKey(entry.ask.view), entry.ask.view).toBeTruthy();
      }
    }
    for (const chain of writtenChains()) if (chain.ask.ask === "view") expect(viewByKey(chain.ask.view)).toBeTruthy();
    const chain = chainOf(weekOf(DAY), { from: FROM });
    expect(startLine(chain).key).toBeTruthy();
    for (const link of talkLinks(chain.people.length)) expect(EN[talkLine(chain, link).key]).toBeTruthy();
  });

  it("the favour claims are daily sources", () => {
    for (const source of [...CLAIMS, CHAIN_CLAIM]) expect(DAILY_SOURCES[source]).toBeTruthy();
    expect(DAILY_SOURCES.chain.most).toBe(PAY.chain);
  });

  it("a favour's template note is in its person's temperament", () => {
    for (const day of days(DAY, 7)) {
      for (const favour of favoursOn(day, { provinces: PROVINCES })) if (!favour.written) expect(favour.note).toContain(`_${favour.temperament}_`);
    }
    expect(favourOf(DAY, "home:anything")).toBeNull();
  });
});

describe("fish favours (the `fish` ask)", async () => {
  const { FISH_ASKS_FROM, fishPossible } = await import("@/rpg/pastimes/favours");
  const { FOUNDING_FISH, landCatch } = await import("@/rpg/pastimes/fishing");
  const { dayIndex: di, dayKeyOf: dk } = await import("@/lib/clock");
  const days = (from, n) => Array.from({ length: n }, (_, i) => dk(di(from) + i));
  const everyone = [...new Set(FROM.flatMap(({ place }) => (place === PUTTINGTON ? giversOn(DAY).map((g) => g.person) : [])))];

  it("waits on the fact every catch reports", () => {
    const ask = { ask: "fish", fish: "bandstand-bream" };
    expect(askProblems(ask)).toEqual([]);
    const caught = landCatch(playing({ fishing: { log: {}, junk: {}, pity: { day: "" } } }), { fish: FOUNDING_FISH.find((f) => f.id === "bandstand-bream"), water: "puttington:duck-pond", mm: 300, day: DAY, claimed: () => true });
    expect(caught.facts.some((fact) => matchesAsk(ask, fact))).toBe(true);
    expect(caught.facts.some((fact) => matchesAsk({ ask: "fish", fish: "pondmaster" }, fact))).toBe(false);
  });

  it("is never dealt before its day, so a note dealt before it keeps its words", () => {
    const before = days(dk(di(FISH_ASKS_FROM) - 30), 30);
    for (const day of before) for (const { person } of giversOn(day, { provinces: PROVINCES })) expect(favourOf(day, person)?.ask.ask, `${day} ${person}`).not.toBe("fish");
    expect(favourOf(dk(di(FISH_ASKS_FROM) - 1), "walker:angler")?.written).not.toBe("perch");
  });

  it("is dealt from its day, for an everyday fish of the asker's own waters that can bite within the week", () => {
    const seen = [];
    for (const day of days(FISH_ASKS_FROM, 40)) {
      for (const { person } of giversOn(day, { provinces: PROVINCES })) {
        const favour = favourOf(day, person);
        if (favour?.ask.ask !== "fish") continue;
        seen.push(favour);
        const fish = FOUNDING_FISH.find((f) => f.id === favour.ask.fish);
        expect(fish.legendary).toBeFalsy();
        expect(fishPossible(fish.id, day)).toBe(true);
        if (!favour.written) {
          expect(fish.rare).toBeFalsy();
          expect(fish.water.startsWith(`${favour.place}:`)).toBe(true);
        }
        expect(EN[favour.note]).toBeTruthy();
      }
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(everyone.length).toBeGreaterThan(0);
  });

  it("is offered only once fishing is met and the fish's water is open", () => {
    const favour = { place: PUTTINGTON, ask: { ask: "fish", fish: "bandstand-bream" } };
    expect(canDo(favour, { ...CAN, fishing: false })).toBe(false);
    expect(canDo(favour, { ...CAN, fishing: true })).toBe(true);
    const far = { place: PUTTINGTON, ask: { ask: "fish", fish: "millers-thumb" } };
    expect(canDo(far, { ...CAN, from: FROM.filter((p) => p.place !== "windmill-canton"), fishing: true })).toBe(false);
    expect(payOf(PUTTINGTON, far.ask)).toBe(PAY.two);
    expect(possible({ ask: "fish", fish: "coelacanth" }, DAY)).toBe(false);
  });

  it("a pinned fish favour is met by the catch", () => {
    let day = FISH_ASKS_FROM;
    let favour = null;
    for (const d of days(FISH_ASKS_FROM, 60)) {
      favour = giversOn(d, { provinces: PROVINCES }).map(({ person }) => favourOf(d, person)).find((f) => f?.ask.ask === "fish");
      if (favour) {
        day = d;
        break;
      }
    }
    expect(favour).toBeTruthy();
    const pinned = pin(playing(), favour.id, 1).state;
    const fact = { kind: "item.found", data: { item: `fish:${favour.ask.fish}` } };
    const out = noteFact(pinned, fact, day);
    expect(out.met).toEqual([favour.id]);
  });
});

function matchesAsk(ask, fact) {
  const when = askCondition(ask);
  return when.fact === fact.kind && Object.entries(when).every(([k, v]) => k === "fact" || fact.data[k] === v);
}

describe("a fish's line says when it bites", async () => {
  const { FOUNDING_FISH } = await import("@/rpg/pastimes/fishing");
  it("every condition a fish can have has its words", () => {
    const tags = new Set(FOUNDING_FISH.flatMap((f) => f.when.flatMap((c) => (Array.isArray(c) ? c : [c]))));
    for (const tag of tags) {
      const key = `favWhen_${tag.replace(":", "_")}`;
      expect(EN[key], key).toBeTruthy();
      expect(lineProblems(EN[key])).toEqual([]);
    }
    expect(lineProblems(EN.favDo_fish_when)).toEqual([]);
  });
});

describe("review fixes (M5-02, M5-06)", () => {
  it("a new chain is only offered when its last ask is one the player can do", () => {
    const week = weekOf(DAY);
    const chain = chainOf(week, { from: FROM });
    const last = chain.people[chain.people.length - 1];
    const able = canDo({ place: placeOf(last), ask: chain.ask }, CAN);
    expect(chainOffers(playing(), { today: DAY, from: FROM, can: CAN })).toHaveLength(able ? 1 : 0);
    const none = { from: FROM, views: false, garden: false, census: false, gnomesHere: [], fishing: false };
    const doable = chain.ask.ask === "carry";
    expect(chainOffers(playing(), { today: DAY, from: FROM, can: none })).toHaveLength(doable ? 1 : 0);
  });

  it("an open chain takes a board place through cleaning: the last pinned note goes back", () => {
    const week = weekOf(DAY);
    const raw = playing({ favours: { pinned: [{ id: "2026-11-18.keeper:post", at: 1 }, { id: "2026-11-19.keeper:garage", at: 2 }, { id: "2026-11-20.walker:hiker", at: 3 }], done: {}, chain: { id: week, link: 0, done: "" } } });
    const kept = sanitizeMinistry(raw).favours;
    expect(kept.chain).toEqual({ id: week, link: 0, done: "" });
    expect(kept.pinned.map((p) => p.id)).toEqual(["2026-11-18.keeper:post", "2026-11-19.keeper:garage"]);
    expect(boardCount({ ...raw, favours: kept })).toBe(MAX_PINNED);
    const finished = sanitizeMinistry({ ...raw, favours: { ...raw.favours, chain: { id: week, link: 5, done: DAY } } }).favours;
    expect(finished.pinned).toHaveLength(MAX_PINNED);
  });
});

describe("review fixes (M5-10, M5-11)", () => {
  it("never offers a week whose chain was finished on another device", () => {
    const week = weekOf(DAY);
    const older = "2026-W40";
    const a = sanitizeMinistry(playing({ favours: { pinned: [], done: {}, chain: { id: older, link: 1, done: "" } } }));
    const b = sanitizeMinistry(playing({ favours: { pinned: [], done: {}, chain: { id: week, link: 9, done: DAY } } }));
    const joined = mergeMinistry(a, b);
    expect(joined.favours.chain.id).toBe(older);
    expect(joined.favours.weeks).toContain(week);
    // The older chain finished: this week's is not offered again.
    const finished = { ...joined, favours: { ...joined.favours, chain: { id: older, link: 9, done: DAY } } };
    expect(chainOffers(finished, { today: DAY, from: FROM, can: CAN })).toEqual([]);
    expect(pinChain(finished, week).into).toBe("already");
    expect(sanitizeMinistry(finished).favours.weeks).toEqual([week, older]);
  });

  it("a made-up giver's note comes down unpaid", () => {
    const id = `${DAY}.keeper:nobody`;
    const state = playing({ favours: { pinned: [{ id, at: 1 }], done: {} } });
    const out = handOver(state, id, { today: DAY, gone: true });
    expect(out.claims).toEqual([]);
    expect(out.state.favours.pinned).toEqual([]);
  });
});

describe("view names in a favour's ask (M5-12's follow-up)", () => {
  const en = TRANSLATIONS.en;
  it("have a mid-sentence form for every founding view named with \"The\", and for the generated kinds", () => {
    for (const [key, text] of Object.entries(en)) {
      if (!/^view_/.test(key) || !text.startsWith("The ")) continue;
      const mid = key.replace(/^view_/, "viewMid_");
      expect(en[mid], mid).toBe(`the ${text.slice(4)}`);
    }
    for (const kind of ["Landmark", "High", "Keeper"]) expect(en[`viewGenMid${kind}`]).toBe(`the ${en[`viewGen${kind}`].slice(4)}`);
  });

  it("no longer drop \"The\" in code", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/rpg/ui/Favours.jsx", "utf8")).not.toMatch(/replace\(\/\^The/);
  });
});

// Final review M5F-02: a favour or the week's chain handed over on two devices on different days paid twice, because
// each filed its pay under the day it was handed over. Pay is filed under the favour's own day and the chain's week.
describe("paid once across two devices (M5F-02)", () => {
  const dealt = favoursOn(DAY, { provinces: PROVINCES }).filter((f) => f.ask.ask !== "gnome");
  const favour = dealt[0];
  const met = () => {
    const state = pin(playing(), favour.id, 1000).state;
    return noteFact(state, factFor(favour.ask), DAY).state;
  };
  const coins = (save) => Object.values(save.claim_days).flat().reduce((a, b) => a + b, 0);
  const handed = (today) => {
    const out = handOver(met(), favour.id, { today, claimed: () => false });
    return withDayClaims(emptySave(), out.claims, [CLAIMS]).save;
  };

  it("files a favour's pay under the day it was dealt", () => {
    expect(handOver(met(), favour.id, { today: "2026-11-23" }).claims).toEqual([["favour_a", DAY, favour.pay]]);
  });

  it("the same favour handed over on two days pays once after the join", () => {
    const joined = mergeSaves(handed(DAY), handed("2026-11-24"));
    expect(coins(joined)).toBe(favour.pay);
  });

  it("a note dealt after today comes down unpaid", () => {
    const later = favoursOn("2026-12-20", { provinces: PROVINCES })[0];
    const state = playing({ favours: { pinned: [{ id: later.id, at: 1, met: DAY }], done: {} } });
    expect(handOver(state, later.id, { today: DAY }).claims).toEqual([]);
  });

  it("files the chain's pay under its week's Monday", () => {
    expect(mondayOf(weekOf("2026-11-20"))).toBe("2026-11-16");
    expect(mondayOf(weekOf("2026-11-22"))).toBe("2026-11-16");
  });
});
