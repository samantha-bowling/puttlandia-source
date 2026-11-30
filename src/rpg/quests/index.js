import { dayKey } from "@/lib/clock";
import { speakerName } from "@/dialogue/engine";
import { TOWN } from "@/game/town-layout";
import { t, tf } from "@/lib/i18n";
import { personByKey, townPeople } from "@/people/registry";
import { QUESTS, STORYLETS, THINGS } from "@/rpg/quests/data";
import { baseOf, castStorylet, errandsOn } from "@/rpg/quests/storylets";
import { championByKey } from "@/rpg/champion-people";
import { provinceShortName } from "@/lib/world";
import { builtQuest } from "@/rpg/compendium/build";
import { standingById, standingFor } from "@/rpg/quests/volume-two";

// The quest engine joined to the game's world: which quests exist, today's errands, and their words.

// The world storylets are cast from: Puttington's keepers and walkers, its buildings, and the things in data.js.
// Built once: the town's people and buildings are fixed lists that only grow at the end.
let world = null;
export function townWorld() {
  if (!world) {
    world = {
      people: townPeople().map((person) => ({ key: person.key, kind: person.kind })),
      buildings: TOWN.buildings.map((building) => building.id),
      things: [...THINGS],
    };
  }
  return world;
}

const HAND_WRITTEN = new Map(QUESTS.map((quest) => [quest.id, quest]));
// Standing quests (milestone 8, m8 2.8): played once a year, each year under its own id (`v2-yearly:2028`). The data's
// own id is never begun or offered; a year's copy is (standingFor).
const STANDING = QUESTS.filter((quest) => quest.kind === "standing" && Number.isInteger(quest.from));
const STORYLET = new Map(STORYLETS.map((storylet) => [storylet.id, storylet]));

// A quest by id, given the progress that names it. A storylet's quest takes its cast from the progress (where it was
// begun), so a quest begun on another day keeps its people however the world has grown since.
export function questById(id, quests) {
  if (HAND_WRITTEN.has(id)) return HAND_WRITTEN.get(id);
  const standing = standingById(id, STANDING);
  if (standing) return standing;
  const storylet = STORYLET.get(baseOf(id));
  // Milestone 7: a quest built from a dealt pack or a founding champion (chapter-*, champion-*, welcome-*).
  if (!storylet) return builtQuest(id);
  const cast = quests?.[id]?.cast;
  if (cast) return { ...storylet, id, base: storylet.id, cast };
  const seed = String(id).slice(storylet.id.length + 1);
  return seed ? castStorylet(storylet, townWorld(), seed) : null;
}

// What may be offered today: today's errands, then any hand-written quest that starts by talking (a standing quest
// as this year's copy, from its first year; none before).
export function offeredOn(day = dayKey()) {
  const year = Number(String(day).slice(0, 4));
  const talk = QUESTS.filter((quest) => quest.start === "talk" && !quest.retired).map((quest) => (quest.kind === "standing" && Number.isInteger(quest.from) ? standingFor(quest, year) : quest)).filter(Boolean);
  return [...errandsOn(day, STORYLETS.filter((storylet) => !storylet.retired), townWorld()), ...talk];
}

// The engine's `defs`: a quest by id, for the progress it is part of. Today's errands are known before they begin.
export function defsFor(quests, day = dayKey()) {
  const today = new Map(offeredOn(day).map((quest) => [quest.id, quest]));
  return (id) => today.get(id) || questById(id, quests);
}

// --- Words ---

// People by key, looked up once each: the registry's own lookup reads every district.
const people = new Map();
export function personOf(key) {
  return person(key);
}
function person(key) {
  if (!people.has(key)) people.set(key, personByKey(key));
  return people.get(key);
}

// A slot's value in words: a person's title ("the Courier" reads as "Courier" here; lines carry their own "the"), a
// building's name, a thing's word.
function slotWords(quest, cast, lang) {
  // The narrator's word for the player (milestone 7, m7 4.6): "the Newcomer" until Volume One is filed, then "the
  // Enumerator". Capitalised as in a title: chapter titles are its only use (tests/docket-one-line.test.js holds that);
  // a cast never sets it.
  const out = { you: t(volumeOneFiled ? "chdYouEnumerator" : "chdYouNewcomer", lang) };
  for (const [name, value] of Object.entries(cast || {})) {
    const from = quest?.slots?.[name]?.from;
    const champ = championByKey(value);
    // A province named by its id (a built quest's cast keeps the id: a saved cast keeps only plain values, and a
    // province's name has spaces), shown by its short name.
    if (quest?.places?.includes(name)) out[name] = provinceShortName(value) || String(value);
    else if (champ) out[name] = t(champ.name, lang);
    else if (from === "people" || /^(keeper|walker|home|resident|local):/.test(String(value))) {
      const who = person(value);
      // A name that carries its own article ("The Clerk", Decision 6, 2026-11-20) drops it here, so a line reads
      // "Tell the Clerk", never "Tell the The Clerk".
      out[name] = who ? speakerName(who, (key) => t(key, lang)).replace(/^the\s+/i, "") : String(value);
    } else if (from === "buildings") {
      const building = TOWN.buildings.find((entry) => entry.id === value);
      out[name] = building ? t(building.label, lang) : String(value);
    } else out[name] = t(value, lang);
    // A word set mid-sentence (a dealt chapter's oddity and pride): its first letter lower-cased.
    if (quest?.lower?.includes(name) && out[name]) out[name] = out[name][0].toLowerCase() + out[name].slice(1);
  }
  return out;
}

// Whether this player has filed Volume One, for {you}: set by the layer when its state changes (src/rpg/mount.js).
let volumeOneFiled = false;
export function setVolumeOneFiled(filed) {
  volumeOneFiled = Boolean(filed);
}

// One of a quest's lines, in words.
export function questLine(quest, key, cast, lang = "en") {
  if (!key) return "";
  return tf(key, lang, slotWords(quest, cast || quest?.cast, lang));
}

// A person's name, for a key.
export function personName(key, lang = "en") {
  const champ = championByKey(key);
  if (champ) return t(champ.name, lang);
  const who = person(key);
  return who ? speakerName(who, (word) => t(word, lang)) : "";
}
