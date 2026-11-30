import { factKind } from "@/lib/facts";
import { askCondition, askProblems } from "@/rpg/asks";
import { BY_FORMS, FACT_FIELDS, PART_ID, QUEST_KINDS, STARTS, WORD_KEY, byForm, slotsIn } from "@/rpg/quests/engine";
import { SPEAKERS } from "@/rpg/quests/data";
import { WAYS, customOf } from "@/rpg/customs/index";
import { isLiveRule, isThereMark } from "@/rpg/compendium/live";
import { PLANTS } from "@/game/home-layout";
import { driveOf } from "@/rpg/pastimes/story-drives";

// Checks a quest or storylet is well made (docs/rpg-design.md 9.2): plain data, every word a string key that exists,
// every slot declared, every step reachable by a fact the game reports. Returns a list of problems, empty if none.
// tests/rpg-quests.test.js runs it over every quest the layer has, so a quest added by an agent is checked at once.
//
//   has(key)        whether a string key exists (TRANSLATIONS.en in src/lib/strings.js)
//   known(id)       whether a quest id exists (for `requires.done`); left out, not checked
//   isPerson(key)   whether a person key is in the registry (for a giver or `to` written out); left out, not checked
//   questOf(id)     a quest by id (for a line that reads a choice made in another quest, `by: { choice, quest }`);
//                   left out, only that the quest is `known`
//   driveKnown(id)  whether a story drive id is in the drives' registry (a drive step): `driveOf` in
//                   src/rpg/pastimes/story-drives.js by default (milestone 8, PR 5)
//   plantKnown(id)  whether a plant id is a garden plant (a `by: { grown }` line); PLANTS in src/game/home-layout.js
//
// Also held: ids in the shape the store keeps (a step, a choice or a slot id the store would drop is refused), choices
// that only lead forward (no loops), every step reachable, a choice's answer naming an earlier step and its own
// choices, and conditions naming only the fields their fact carries.
//
// The one design rule held here: **a step that asks for golf names a non-golf alternative** (a condition on
// round.finished is only ever one of an `any`, beside a condition on some other fact).

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// The checks for a scene line's `by`, one per form in BY_FORMS (src/rpg/quests/engine.js). Each is given the `by`, the
// quest's steps, the index of the step the line is in, whether the line comes after that step's own choice (its
// `after` lines, which may answer it), and `checkKey`; it returns problems as text. Milestone 7 adds `story`,
// milestone 8 `grown` and the choice form's `quest`.
// The fields each form may carry besides its own and `lines`.
const BY_EXTRA = Object.freeze({ choice: ["quest"] });
const BY_CHECKS = {
  choice(by, { steps, index, afterOwnChoice, checkKey, quest, known, questOf }) {
    const problems = [];
    // Milestone 8: a choice made in another quest (by: { choice, quest }). That quest's step must store a choice; its
    // order against this line's is the player's to keep (the chapters' own requires), not this check's.
    if (by.quest !== undefined) {
      if (typeof by.quest !== "string" || !ID.test(by.quest)) return [`chooses a line by a choice in "${by.quest}", which is not a quest id`];
      if (by.quest === quest.id) return [`chooses a line by a choice in its own quest: leave "quest" out`];
      const other = typeof questOf === "function" ? questOf(by.quest) : null;
      if (typeof questOf === "function" && !other) return [`chooses a line by a choice in "${by.quest}", which is no quest the layer has`];
      if (!other && known && !known(by.quest)) return [`chooses a line by a choice in "${by.quest}", which is no quest the layer has`];
      if (!other) return linesFor(by, null, checkKey);
      const step = (other.steps || []).find((s) => s.id === by.choice);
      if (!step) return [`chooses a line by "${by.choice}", which is not a step of "${by.quest}"`];
      return linesFor(by, storedBy(step), checkKey);
    }
    const asked = steps.findIndex((other) => other.id === by.choice);
    const earlier = asked >= 0 && (asked < index || (afterOwnChoice && asked === index));
    if (!earlier) return [`chooses a line by "${by.choice}", which is not an earlier step`];
    const step = steps[asked];
    return [...problems, ...linesFor(by, storedBy(step), checkKey)];
  },
  // Milestone 7 (m7 4.6, H14): by a story mark. A null line (left out) only on a line marked `optional`, so a
  // chapter's length changes by a line at most.
  story(by, { line, checkKey }) {
    const problems = [];
    if (typeof by.story !== "string" || !/^[a-z0-9][a-z0-9:-]{0,80}$/.test(by.story)) return [`chooses a line by a story mark that is not one`];
    const lines = by.lines && typeof by.lines === "object" && !Array.isArray(by.lines) ? by.lines : {};
    const extra = Object.keys(lines).filter((k) => k !== "has" && k !== "not");
    if (extra.length || !("has" in lines) || !("not" in lines)) problems.push(`chooses a line by "${by.story}" without exactly a "has" and a "not" line`);
    for (const side of ["has", "not"]) {
      if (lines[side] === null) {
        if (line?.optional !== true) problems.push(`leaves a line out by "${by.story}" on a line that is not optional`);
      } else checkKey(lines[side], `the "${side}" line for "${by.story}"`);
    }
    return problems;
  },
  // Milestone 8 (m8 10): by a plant the player has grown. Always on a line marked `optional`, since a player who has
  // grown nothing sees a scene a line shorter.
  grown(by, { line, checkKey, plantKnown }) {
    const problems = [];
    if (typeof by.grown !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(by.grown)) return [`chooses a line by a plant that is not one`];
    if (!plantKnown(by.grown)) problems.push(`chooses a line by "${by.grown}", which is no plant in the garden`);
    if (line?.optional !== true) problems.push(`chooses a line by a plant grown on a line that is not optional`);
    const lines = by.lines && typeof by.lines === "object" && !Array.isArray(by.lines) ? by.lines : {};
    const extra = Object.keys(lines).filter((k) => k !== "has" && k !== "not");
    if (extra.length || !("has" in lines) || !("not" in lines)) problems.push(`chooses a line by "${by.grown}" without exactly a "has" and a "not" line`);
    for (const side of ["has", "not"]) if (lines[side] !== null && side in lines) checkKey(lines[side], `the "${side}" line for "${by.grown}"`);
    return problems;
  },
};

// The choices a step stores: a custom's ways, a drive's outcomes (any short id: the drive's registry says which), or
// its own choices' ids. Null for a drive, whose outcomes are not this check's to know.
function storedBy(step) {
  if (step.custom) return new Set(WAYS);
  if (step.drive) return null;
  return new Set((step.choices || []).map((choice) => choice.id));
}

// The lines of a choice form, against what the step can store (`options`, or null for any short id).
function linesFor(by, options, checkKey) {
  const problems = [];
  if (options && !options.size) return [`chooses a line by "${by.choice}", which stores no choice`];
  const lines = by.lines && typeof by.lines === "object" && !Array.isArray(by.lines) ? Object.entries(by.lines) : [];
  if (!lines.length) problems.push(`chooses a line by "${by.choice}" with no lines to choose from`);
  for (const [choice, key] of lines) {
    if (options ? !options.has(choice) : !PART_ID.test(choice)) problems.push(`chooses a line for "${choice}", which "${by.choice}" cannot store`);
    checkKey(key, `the line for "${choice}"`);
  }
  return problems;
}
const STEP_ID = PART_ID;
const GOLF = "round.finished";

// Plain data: objects, arrays, strings, finite numbers, booleans and null, with no loops.
function plain(value, seen = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || seen.has(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return false;
  seen.add(value);
  const ok = Object.values(value).every((child) => plain(child, seen));
  seen.delete(value);
  return ok;
}

// A plant the owner's Home & Garden work adds (docs/volumes/volume-two-lines.md 12, question 2: the pink pineapple, on
// the Summer seed rack from 1 June 2027), named by Volume Two's optional cook-off line (`vo2T30`) before it is in
// PLANTS on main. Known here until it lands; until then nobody can have grown it, so the line is never shown. Remove
// an id once PLANTS has it.
export const PLANTS_ON_THE_WAY = Object.freeze(["pinkpineapple"]);
const knownPlant = (id) => Object.hasOwn(PLANTS, id) || PLANTS_ON_THE_WAY.includes(id);

export function validateQuest(quest, { has = () => true, known = null, isPerson = null, questOf = null, driveKnown = (id) => Boolean(driveOf(id)), plantKnown = knownPlant } = {}) {
  const problems = [];
  const where = quest?.id || "(no id)";
  const say = (text) => problems.push(`${where}: ${text}`);
  if (!quest || typeof quest !== "object") return ["a quest is an object"];
  if (!plain(quest)) say("is not plain data (a function, a date or a loop in it)");
  if (!ID.test(String(quest.id || ""))) say("needs an id of lower-case words joined by hyphens");
  if (!QUEST_KINDS.includes(quest.kind)) say(`has an unknown kind "${quest.kind}"`);
  if (!STARTS.includes(quest.start)) say(`has an unknown start "${quest.start}"`);

  const slots = new Set(Object.keys(quest.slots || {}));
  const checkSlots = (value, what) => {
    for (const name of slotsIn(value)) if (!slots.has(name)) say(`${what} names the slot {${name}}, which is not declared`);
  };
  const checkKey = (key, what) => {
    if (typeof key !== "string" || !WORD_KEY.test(key) || !has(key)) say(`${what} "${key}" is not in strings.js`);
  };
  // A person written out (not a slot) must be someone the registry knows.
  const checkPerson = (value, what) => {
    if (isPerson && typeof value === "string" && !value.includes("{") && !isPerson(value)) say(`${what} "${value}" is nobody in the registry`);
  };

  // A scene line's speaker: the narrator, a speaker of the Ministry's own, or a person in the registry. A line may
  // choose its words by something remembered (`by`), in a form the engine knows, held by that form's check.
  const checkLines = (lines, what, { index = -1, afterOwnChoice = false } = {}) => {
    if (!Array.isArray(lines) || !lines.length) return say(`${what} has no lines`);
    for (const line of lines) {
      checkKey(line?.key, `${what}'s line`);
      if (line?.by !== undefined) {
        const form = byForm(line.by);
        const extra = form ? Object.keys(line.by).filter((field) => field !== form && field !== "lines" && !(BY_EXTRA[form] || []).includes(field)) : [];
        if (!form || !BY_CHECKS[form] || !BY_FORMS[form] || extra.length) say(`${what} has a line chosen by something the engine does not know`);
        else for (const problem of BY_CHECKS[form](line.by, { steps, index, afterOwnChoice, checkKey, line, quest, known, questOf, plantKnown })) say(`${what} ${problem}`);
      }
      if (!SPEAKERS[line?.who]) {
        checkSlots(line?.who, what);
        if (isPerson) checkPerson(line?.who, what);
        else if (typeof line?.who !== "string" || !line.who) say(`${what} has a line with nobody saying it`);
      }
    }
  };
  // A page: narrator lines, each a key, or a key chosen by how many holes the player has played.
  const checkPage = (page, what) => {
    if (page === undefined) return;
    if (!Array.isArray(page) || !page.length) return say(`${what} is empty`);
    for (const line of page) {
      checkKey(line?.key, what);
      if (line?.atLeast) {
        if (!Number.isInteger(line.atLeast.holes) || line.atLeast.holes < 1) say(`${what} picks a line by holes without a number of holes`);
        checkKey(line.otherwise, `${what}'s other line`);
      }
    }
  };
  // The conditions a step waits for.
  const checkConds = (conds, at) => {
    for (const cond of conds) {
      if (!factKind(cond?.fact)) say(`${at} waits for "${cond?.fact}", which is not a fact (src/lib/facts.js)`);
      const fields = FACT_FIELDS[cond?.fact] || [];
      for (const [field, value] of Object.entries(cond || {})) {
        if (field === "fact") continue;
        const base = field.replace(/(AtMost|AtLeast)$/, "");
        if (!fields.includes(base)) say(`${at} looks at "${field}", which a ${cond.fact} fact does not carry`);
        checkSlots(value, at);
        if ((base === "person" || base === "to") && !String(value).endsWith(":*")) checkPerson(value, at);
      }
    }
  };

  checkKey(quest.title, "title");
  checkPage(quest.page, "the opening page");
  checkPage(quest.finish?.page, "the closing page");
  if (quest.giver !== undefined) {
    checkSlots(quest.giver, "the giver");
    checkPerson(quest.giver, "the giver");
  }
  if (quest.start === "talk") {
    if (!quest.giver) say("starts by talking, so needs a giver");
    checkKey(quest.offer, "the giver's offer");
    // The line said instead while the Docket is full (m8 14b), when the quest has one.
    if (quest.full !== undefined) checkKey(quest.full, "the giver's line for a full Docket");
  }
  for (const [name, need] of Object.entries(quest.slots || {})) {
    if (!PART_ID.test(name)) say(`slot {${name}} needs a short id`);
    if (!["people", "buildings", "things"].includes(need?.from)) say(`slot {${name}} has an unknown source "${need?.from}"`);
    for (const other of need?.not || []) if (!slots.has(other)) say(`slot {${name}} avoids {${other}}, which is not declared`);
  }

  const steps = Array.isArray(quest.steps) ? quest.steps : [];
  if (!steps.length) say("has no steps");
  const ids = new Set();
  for (const step of steps) {
    const at = `step "${step?.id}"`;
    if (!STEP_ID.test(String(step?.id || ""))) say(`${at} needs an id`);
    if (ids.has(step.id)) say(`${at} is there twice`);
    ids.add(step.id);
  }
  steps.forEach((step, index) => {
    const at = `step "${step.id}"`;
    // What a step waits for: a condition, several in any order, a scene (perhaps ending in choices), or choices.
    const waits = [step.when, step.goal, step.all, step.scene, step.custom, step.drive].filter(Boolean).length + (step.choices && !step.scene ? 1 : 0);
    if (waits !== 1) say(`${at} needs one of a condition, a goal, a list of conditions, a scene, choices, a custom or a drive`);
    // A drive step (milestone 8) names a story drive: its shape here, its place in the drives' registry by `driveKnown`.
    if (step.drive !== undefined) {
      if (typeof step.drive !== "string" || !ID.test(step.drive)) say(`${at} names a drive that is not a drive id`);
      else if (!driveKnown(step.drive)) say(`${at} names a drive that does not exist: ${step.drive}`);
    }
    // A custom step (milestone 3, step 3.8) names a founding province whose custom exists.
    if (step.custom && !customOf(step.custom)) say(`${at} names a custom that does not exist: ${step.custom}`);
    if (step.choices && step.when) say(`${at} needs either a condition or choices, not both`);
    if (step.scene) {
      checkLines(step.scene, at, { index });
      // A building (in town or a district), or a story place in a district (milestone 7: `{ district, spot }`).
      const spotted = step.at && typeof step.at.spot === "string" && step.at.spot;
      if (spotted) {
        if (typeof step.at.district !== "string" || !step.at.district) say(`${at} plays a scene at a spot with no district`);
        if (step.at.building !== undefined) say(`${at} plays a scene at both a spot and a building`);
      } else if (!step.at || typeof step.at.building !== "string" || !step.at.building) say(`${at} plays a scene with no place to play it`);
      else if (step.at.district !== undefined && typeof step.at.district !== "string") say(`${at} plays a scene in a district that is not named`);
    } else if (step.at) say(`${at} has a place but no scene`);
    if (step.after) {
      if (!step.choices) say(`${at} has lines after a reply but no choices`);
      checkLines(step.after, `${at}'s closing lines`, { index, afterOwnChoice: true });
    }
    // Who says a reply: a person in the registry, or a speaker of the Ministry's own (the finale's Peregrine).
    if (step.replyBy !== undefined && !SPEAKERS[step.replyBy]) checkPerson(step.replyBy, at);
    if (step.all) {
      if (!Array.isArray(step.all) || step.all.length < 2 || step.all.length > 8) say(`${at} lists ${step.all?.length} conditions, not two to eight`);
      else {
        checkConds(step.all, at);
        if (step.all.some((cond) => cond?.fact === GOLF)) say(`${at} asks for golf among things that must all be done`);
        if (!Array.isArray(step.dockets) || step.dockets.length !== step.all.length) say(`${at} needs a Docket line for each of its conditions`);
        else step.dockets.forEach((key) => checkKey(key, `${at}'s Docket line`));
        // Lines for its parts (milestone 8): one entry per condition (null for a part with none), each said by the
        // person that part's talk is to, a key or two to four said in turn.
        if (step.says !== undefined) {
          if (!Array.isArray(step.says) || step.says.length !== step.all.length) say(`${at} needs one entry in says for each of its conditions`);
          else
            step.says.forEach((part, i) => {
              if (part === null) return;
              const cond = step.all[i];
              if (cond?.fact !== "town.talked" || !part?.to || cond.person !== part.to) say(`${at}'s part ${i} has lines, so waits for a talk to the one who says them`);
              checkPerson(part?.to, `${at}'s part ${i}`);
              const lines = typeof part?.say === "string" ? [part.say] : Array.isArray(part?.say) ? part.say : [];
              if (!lines.length || lines.length > 4) say(`${at}'s part ${i} has no lines, or more than four`);
              lines.forEach((key) => checkKey(key, `${at}'s part ${i}'s line`));
            });
        }
      }
    }
    if (step.next !== undefined && step.next !== "done") {
      const to = steps.findIndex((other) => other.id === step.next);
      if (to < 0) say(`${at} is followed by "${step.next}", which is not a step`);
      else if (to <= index) say(`${at} is followed by "${step.next}": steps only lead forward`);
    }
    if (step.count !== undefined && !(Number.isInteger(step.count) && step.count >= 1)) say(`${at} has a count that is not a whole number from 1`);
    if (step.docket !== undefined) checkKey(step.docket, `${at}'s Docket line`);
    if (step.to !== undefined) {
      checkSlots(step.to, at);
      checkPerson(step.to, at);
    }
    if (typeof step.say === "string") checkKey(step.say, `${at}'s line`);
    // Lines said in turn (milestone 8): two to four keys, by someone talked to, never with a count of its own.
    else if (Array.isArray(step.say)) {
      if (step.say.length < 2 || step.say.length > 4) say(`${at} says ${step.say.length} lines in turn, not two to four`);
      step.say.forEach((key) => checkKey(key, `${at}'s line`));
      if (step.count !== undefined) say(`${at} says lines in turn and has a count: the lines are its count`);
      if (step.when?.fact !== "town.talked") say(`${at} says lines in turn, so waits for a talk`);
    } else if (step.say) {
      const asked = steps.findIndex((other) => other.id === step.say.choice);
      if (asked < 0 || asked >= index) say(`${at} answers a choice at "${step.say.choice}", which is not an earlier step`);
      else {
        const options = steps[asked].custom ? new Set(WAYS) : new Set((steps[asked].choices || []).map((choice) => choice.id));
        for (const [choice, key] of Object.entries(step.say.lines || {})) {
          if (!options.has(choice)) say(`${at} answers "${choice}", which is not a choice at "${step.say.choice}"`);
          checkKey(key, `${at}'s answer`);
        }
      }
    }
    if (step.say && !step.to) say(`${at} has a line but nobody to say it`);
    if (step.says !== undefined && !step.all) say(`${at} has lines for its parts but no parts`);
    if (step.when) {
      const conds = Array.isArray(step.when.any) ? step.when.any : [step.when];
      checkConds(conds, at);
      const golf = conds.some((cond) => cond?.fact === GOLF);
      if (golf && !conds.some((cond) => cond?.fact !== GOLF)) say(`${at} asks for golf with no other way to do it`);
    }
    if (step.goal) {
      const problems = askProblems(step.goal);
      for (const problem of problems) say(`${at} ${problem}`);
      if (!problems.length) checkConds([askCondition(step.goal)], at);
    }
    if (step.choices) {
      if (step.choices.length < 2 || step.choices.length > 3) say(`${at} offers ${step.choices.length} choices, not two or three`);
      const seen = new Set();
      for (const choice of step.choices) {
        if (!PART_ID.test(String(choice.id || ""))) say(`${at}'s choice "${choice.id}" needs a short id`);
        if (seen.has(choice.id)) say(`${at}'s choice "${choice.id}" is there twice`);
        seen.add(choice.id);
        checkKey(choice.key, `${at}'s choice "${choice.id}"`);
        if (choice.reply !== undefined) checkKey(choice.reply, `${at}'s reply to "${choice.id}"`);
        // Who answers this choice, when not the step's `replyBy`: a person, or a speaker of the Ministry's own.
        if (choice.by !== undefined) {
          if (choice.reply === undefined) say(`${at}'s choice "${choice.id}" names who answers but has no reply`);
          else if (typeof choice.by !== "string" || !choice.by) say(`${at}'s choice "${choice.id}" is answered by nobody`);
          else if (!SPEAKERS[choice.by]) checkPerson(choice.by, `${at}'s choice "${choice.id}" is answered by`);
        }
        // Milestone 8 (m8 8): a choice that warms someone, or gives them something. Both only ever warm.
        if (choice.warms !== undefined) {
          if (typeof choice.warms !== "string" || !choice.warms || /[|]|:(spoke|liked)$/.test(choice.warms)) say(`${at}'s choice "${choice.id}" warms someone who is not a person key`);
          else {
            checkSlots(choice.warms, `${at}'s choice "${choice.id}"`);
            checkPerson(choice.warms, `${at}'s choice "${choice.id}" warms`);
          }
        }
        if (choice.gives !== undefined) {
          const gives = choice.gives;
          const fields = gives && typeof gives === "object" && !Array.isArray(gives) ? Object.keys(gives).sort().join(",") : "";
          if (fields !== "item,to") say(`${at}'s choice "${choice.id}" gives something that is not exactly { to, item }`);
          else {
            if (typeof gives.item !== "string" || !/^[a-z][a-z0-9-]{0,31}(:[a-z0-9-]{1,31})?$/.test(gives.item)) say(`${at}'s choice "${choice.id}" gives an item that is not an item id`);
            if (typeof gives.to !== "string" || !gives.to || gives.to.includes("|")) say(`${at}'s choice "${choice.id}" gives to someone who is not a person key`);
            else {
              checkSlots(gives.to, `${at}'s choice "${choice.id}"`);
              checkPerson(gives.to, `${at}'s choice "${choice.id}" gives to`);
            }
          }
        }
        if (choice.next !== undefined && choice.next !== "done") {
          const to = steps.findIndex((s) => s.id === choice.next);
          if (to < 0) say(`${at}'s choice "${choice.id}" leads to "${choice.next}", which is not a step`);
          else if (to <= index) say(`${at}'s choice "${choice.id}" leads back to "${choice.next}": choices only lead forward`);
        }
      }
    }
  });

  // Every step can be reached: the first, one after a step that simply moves on, or one a choice leads to.
  steps.forEach((step, index) => {
    if (index === 0) return;
    const previous = steps[index - 1];
    const fallsThrough = previous.next === undefined && (!previous.choices || previous.choices.some((choice) => choice.next === undefined));
    const chosen = steps.some((other) => other.next === step.id || (other.choices || []).some((choice) => choice.next === step.id));
    if (!fallsThrough && !chosen) say(`step "${step.id}" can never be reached`);
  });

  const finish = quest.finish || {};
  if (finish.say) {
    checkKey(finish.say, "the last word");
    if (!finish.to) say("has a last word but nobody to say it");
    else checkSlots(finish.to, "the last word");
  }
  if (finish.letter) {
    checkKey(finish.letter.key, "the letter");
    checkSlots(finish.letter.from, "the letter's sender");
  }
  // Milestone 7: story marks and a province open.
  for (const mark of quest.requires?.story === undefined ? [] : [].concat(quest.requires.story)) {
    if (typeof mark !== "string" || !/^[a-z0-9][a-z0-9:-]{0,80}$/.test(mark)) say(`requires the story mark "${mark}", which is not one`);
  }
  if (quest.requires?.open !== undefined && (typeof quest.requires.open !== "string" || !ID.test(quest.requires.open))) say(`requires a province open that is not a province id`);
  // Milestone 8: a volume open, and a live day. Being there on a live day is never progress, so no quest waits for it.
  if (quest.requires?.volume !== undefined && (typeof quest.requires.volume !== "string" || !ID.test(quest.requires.volume))) say(`requires a volume open that is not a volume id`);
  if (quest.requires?.live !== undefined && !isLiveRule(quest.requires.live)) say(`requires the live day "${quest.requires.live}", which is not a live day the game knows`);
  for (const mark of quest.requires?.story === undefined ? [] : [].concat(quest.requires.story)) {
    if (isThereMark(mark)) say(`requires the mark "${mark}": being there on a live day is never progress`);
  }
  for (const id of quest.requires?.done || []) {
    if (!ID.test(String(id))) say(`requires "${id}", which is not a quest id`);
    else if (known && !known(id)) say(`requires "${id}", which is no quest the layer has`);
  }
  if (finish.letter) checkPerson(finish.letter.from, "the letter's sender");
  if (finish.coins !== undefined) say("names its coins itself: a quest's coins are QUEST_REWARDS in src/economy/sources.js");
  if (finish.to) checkPerson(finish.to, "the last word");
  return problems;
}
