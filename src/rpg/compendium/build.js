// From a stored pack to a quest (docs/design/m7-compendium.md 4.6, 6.3, 4.11; milestone 7 step 7): a dealt chapter,
// a champion's epilogue and the welcome of a delegate, built in the engine's shape every time they are needed, never
// stored. A pack holds positions; the words are the lists' (src/lib/chapters/) and the owner's hero lines. PURE.
//
//   chapter-<province>    the dealt chapter: begun by opening its monthly part at the Post Office (start "letter")
//   champion-<province>   the champion's epilogue: a letter after the chapter, a scene with the card, the honours board
//   welcome-<province>    the Enumerator welcomes the province's delegate at the Legation, once Volume One is filed

import { ALMANAC } from "@/lib/chapters/almanac";
import { BEAT_CARDS, BEATS } from "@/lib/chapters/cards";
import { cleanPack } from "@/lib/chapters/deal";
import { RESOLUTIONS, TROUBLES } from "@/lib/chapters/kinds";
import { chapterMarkOf } from "@/lib/chapters/marks";
import { PACKS } from "@/lib/chapters/packs";
import { CHAMPION_TALES, PEREGRINE_TRACES, TITLES, WELCOME_CARDS, WELCOME_CHOICES } from "@/lib/chapters/words";
import { temperamentOf } from "@/people/temperament";
import { FOUNDING_CHAMPIONS } from "@/rpg/champion-people";

export const VOLUME_ONE_FILED = "volume-one:filed";
const FOUNDING_CHAPTER = Object.freeze({ "pink-beak-atoll": "atoll", "fondant-hills": "fondant", "windmill-canton": "canton", "lunar-dairy": "dairy" });
// The Legation's scene slot (milestone 4's contract): the welcome plays there.
export const LEGATION = Object.freeze({ building: "legation", district: "world" });

const ROLES = ["greeter", "custodian", "troubled", "other"];
const isRoleSlot = (v) => typeof v === "string" && /^\{(greeter|custodian|troubled|other)\}$/.test(v);
const roleOf = (v) => v.slice(1, -1);

// Fill a card's step with the chapter's people and places. `people`: role -> person key; `spots`: slot -> spot id.
function fillStep(step, { province, people, spots, hero, heroUsed }) {
  const who = (v) => (isRoleSlot(v) ? people[roleOf(v)] : v === "{province}" ? province : v);
  const fillWhen = (cond) => {
    if (!cond || typeof cond !== "object") return cond;
    const out = {};
    for (const [k, v] of Object.entries(cond)) out[k] = Array.isArray(v) ? v.map(who) : who(v);
    return out;
  };
  // The owner's line for a person replaces their first line in the chapter (hero.lines: role -> key).
  const keyFor = (role, key) => {
    if (role && hero[role] && !heroUsed.has(role)) {
      heroUsed.add(role);
      return hero[role];
    }
    return key;
  };
  const out = { id: step.id };
  if (step.when) out.when = fillWhen(step.when);
  if (step.all) {
    out.all = step.all.map(fillWhen);
    out.dockets = [...step.dockets];
  }
  if (step.at) out.at = { district: province, spot: spots[step.at.slice(1, -1)] };
  if (step.scene) out.scene = step.scene.map((line) => ({ who: who(line.who), key: keyFor(isRoleSlot(line.who) ? roleOf(line.who) : null, line.key) }));
  if (step.choices) out.choices = step.choices.map((c) => ({ id: c.id, key: c.key, reply: c.reply }));
  if (step.to) {
    out.to = who(step.to);
    out.say = keyFor(isRoleSlot(step.to) ? roleOf(step.to) : null, step.say);
  }
  out.docket = step.docket;
  return out;
}

// The dealt chapter for the pack at `at` in `packs` (its part number is at + 1). Null for a pack that does not read.
export function chapterQuest(raw, at) {
  const pack = cleanPack(raw);
  if (!pack || pack.chapter.trouble === null || pack.chapter.resolution === null || BEATS.some((b) => pack.chapter.cards[b] === null)) return null;
  const n = at + 1;
  const province = pack.province;
  const alm = ALMANAC[pack.theme];
  const people = Object.fromEntries(ROLES.map((role) => [role, `local:${province}:${pack.chapter.cast[role]}`]));
  const spots = { customSpot: pack.chapter.places.custom, troubleSpot: pack.chapter.places.trouble };
  const hero = Object.fromEntries(pack.hero.lines.filter((r) => ROLES.includes(r)).map((role) => [role, `ch${n}Line_${role}`]));
  const ctx = { province, people, spots, hero, heroUsed: new Set() };
  const card = (beat) => BEAT_CARDS[pack.chapter.cards[beat]];
  const steps = [];
  for (const beat of BEATS) {
    steps.push(...card(beat).steps.map((step) => fillStep(step, ctx)));
    if (beat === "trouble") steps.push(...RESOLUTIONS[pack.chapter.resolution].steps.map((step) => fillStep(step, ctx)));
  }
  // Peregrine's trace (owner, 2026-11-14): one optional line in the Counted scene, only before Volume One is filed.
  const counted = steps[steps.length - 1];
  if (counted.scene && pack.chapter.peregrine !== null) {
    const trace = PEREGRINE_TRACES[pack.chapter.peregrine];
    counted.scene = [...counted.scene, { who: "narrator", key: trace, optional: true, by: { story: VOLUME_ONE_FILED, lines: { has: null, not: trace } } }];
  }
  const trouble = TROUBLES[pack.chapter.trouble];
  return {
    id: `chapter-${province}`,
    kind: "chapter",
    title: TITLES[trouble][pack.chapter.title],
    start: "letter",
    giver: people.greeter,
    requires: { done: ["prologue"], open: province },
    cast: {
      ...people,
      province,
      custom: pack.hero.custom ? `ch${n}Custom` : alm.customs[pack.almanac[0]].key,
      oddity: alm.oddities[pack.almanac[1]].key,
      pride: alm.prides[pack.almanac[2]].key,
      saying: alm.sayings[pack.almanac[3]].key,
    },
    lower: ["oddity", "pride"],
    places: ["province"],
    part: n,
    page: card("arrive").page ? [{ key: card("arrive").page }] : [],
    steps,
    finish: { mark: chapterMarkOf(province), page: card("counted").closing ? [{ key: card("counted").closing }] : [] },
  };
}

// --- Champions' epilogues (6.3) ---

// Who a province's champion is: a founding champion (the layer's own people), or a dealt pack's resident.
export function championOf(province, packs = PACKS) {
  const founding = FOUNDING_CHAMPIONS[province];
  if (founding) return { key: founding.key, since: founding.since, tale: null, founding, spot: founding.spot };
  const pack = cleanPack(packs.find((p) => p.province === province));
  if (!pack?.champion.resident || pack.champion.tale === null) return null;
  return { key: `local:${province}:${pack.champion.resident}`, since: pack.champion.since, tale: pack.champion.tale, founding: null, spot: pack.chapter.places.custom };
}

// The epilogue for a province: begun by a letter once its chapter is done; the card at the champion's spot, a choice,
// and the card going up on the Clubhouse's honours board. No story mark (champions are counted from the Ledger's
// `champion.beaten`, src/rpg/champions.js).
export function championQuest(province, packs = PACKS) {
  const champ = championOf(province, packs);
  if (!champ) return null;
  const chapter = FOUNDING_CHAPTER[province] || `chapter-${province}`;
  // A dealt champion's tale is the narrator's (how they won, what they kept); a founding champion's own words are theirs.
  const tale = champ.tale === null ? null : CHAMPION_TALES[champ.tale].keys;
  const own = champ.founding ? champ.founding.quips[0] : "chdEpiSay";
  return {
    id: `champion-${province}`,
    kind: "champion",
    title: "chdEpiTitle",
    start: "letter",
    giver: champ.key,
    requires: { done: [chapter] },
    cast: { champion: champ.key, since: String(champ.since), province },
    places: ["province"],
    letter: "chdEpiLetter",
    steps: [
      {
        id: "card",
        at: { district: province, spot: champ.spot },
        scene: [
          { who: "narrator", key: "chdEpiCard1" },
          ...(tale ? [{ who: "narrator", key: tale[0] }, { who: "narrator", key: tale[1] }] : []),
          { who: champ.key, key: own },
          { who: "narrator", key: "chdEpiCard2" },
        ],
        choices: [
          { id: "play", key: "chdEpiChoosePlay", reply: "chdEpiReplyPlay" },
          { id: "story", key: "chdEpiChooseStory", reply: "chdEpiReplyStory" },
        ],
        docket: "chdEpiDocketCard",
      },
      { id: "board", at: { building: "clubhouse" }, scene: [{ who: "narrator", key: "chdEpiBoard" }], docket: "chdEpiDocketBoard" },
    ],
    finish: { page: [{ key: "chdEpiClose" }] },
  };
}

// --- Welcoming a delegate (4.11) ---

export function welcomeQuest(province, packs = PACKS) {
  const at = packs.findIndex((p) => p.province === province);
  const pack = at >= 0 ? cleanPack(packs[at]) : null;
  if (!pack || pack.welcome === null || !pack.chapter.cast.greeter) return null;
  const card = WELCOME_CARDS[pack.welcome];
  const delegate = `local:${province}:${pack.chapter.cast.greeter}`;
  const reply = card.replies[temperamentOf(delegate)] || card.replies.sunny;
  return {
    id: `welcome-${province}`,
    kind: "interlude",
    title: "chdWelcomeTitle",
    start: "given",
    giver: delegate,
    requires: { story: VOLUME_ONE_FILED, open: province },
    cast: { delegate, province },
    places: ["province"],
    steps: [
      {
        id: "welcome",
        at: LEGATION,
        scene: [{ who: delegate, key: card.key }],
        // The three welcomes as first written; the list may grow, but a stored welcome keeps its three.
        choices: WELCOME_CHOICES.slice(0, 3).map((key, i) => ({ id: ["welcome", "post", "form"][i], key })),
        after: [{ who: delegate, key: reply }],
        docket: "chdWelcomeDocket",
      },
    ],
  };
}

// --- Lookup, for questById (src/rpg/quests/index.js) ---

const built = new Map();
export function builtQuest(id, packs = PACKS) {
  const key = String(id || "");
  if (packs === PACKS && built.has(key)) return built.get(key);
  let quest = null;
  const m = /^(chapter|champion|welcome)-([a-z0-9][a-z0-9-]*)$/.exec(key);
  if (m) {
    const [, kind, province] = m;
    if (kind === "chapter") {
      const at = packs.findIndex((p) => p.province === province);
      quest = at >= 0 ? chapterQuest(packs[at], at) : null;
    } else if (kind === "champion") quest = championQuest(province, packs);
    else quest = welcomeQuest(province, packs);
  }
  if (packs === PACKS) built.set(key, quest);
  return quest;
}

// Every quest this milestone builds, for the checks and the Post Office: dealt chapters, every epilogue, welcomes.
export function builtQuests(packs = PACKS) {
  const out = [];
  for (const p of packs) {
    for (const q of [builtQuest(`chapter-${p.province}`, packs), championQuest(p.province, packs), welcomeQuest(p.province, packs)]) if (q) out.push(q);
  }
  for (const province of Object.keys(FOUNDING_CHAMPIONS)) out.push(championQuest(province, packs));
  return out;
}
