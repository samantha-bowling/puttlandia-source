import { movesOf } from "@/rpg/moments";
import { mayBeRival } from "@/rpg/rivals";
import { personByKey } from "@/people/registry";
import { landing, parseChoice } from "@/dialogue/conversation";
import { temperamentOf } from "@/people/temperament";
import { dayKey } from "@/lib/clock";
import { onFact } from "@/lib/facts";
import { foldLedger, recordFact, remember } from "@/rpg/ledger";
import { endedQuestOf, sideQuestOf } from "@/rpg/side-marks";

// The layer's runtime (docs/rpg-milestones.md, milestone 2): what happens to each fact, and the player's opt-in.
// The rules are pure functions of a state (src/rpg/store.js); startRuntime wires them to the facts as they are
// reported.
//
// Nothing is counted before the player says yes: a player who declines, or never answers, has no Ledger at all.

// --- The opt-in ---

export function accept(state, now = Date.now()) {
  if (state.optIn === "accepted") return state;
  return { ...state, optIn: "accepted", optInAt: now };
}

export function decline(state, now = Date.now()) {
  if (state.optIn !== "unasked") return state;
  return { ...state, optIn: "declined", optInAt: now };
}

// Declining is never final (owner's decision, 2026-11-10): a player who said no can take it up at any time, from
// Settings, the clerk or the letter, and `accept` takes them in. Until then nothing is recorded.
//
// The Settings switch, for a player who has said yes: off keeps the Ledger (switching back on carries on where the
// player left off) and hides the layer; nothing is counted while it is off.
export function switchOff(state, now = Date.now()) {
  if (state.optIn !== "accepted") return state;
  return { ...state, optIn: "off", optInAt: now };
}

export function switchOn(state, now = Date.now()) {
  if (state.optIn !== "off") return state;
  return { ...state, optIn: "accepted", optInAt: now };
}

export const isPlaying = (state) => state?.optIn === "accepted";

// --- Facts ---

// A hole finished again on the same day (the round's `repeat`, decision 42 of docs/economy.md) is filed as a
// "Repeat" rather than by its result: it is still a round played that day (Bond's time along, the invitation's
// count, a quest that asks for a round), and Grade gives it no merit for its score or its ace (owner, 2026-11-11).
export function filedAs(fact) {
  if (fact?.kind !== "round.finished" || !fact.data?.repeat) return fact;
  return { ...fact, data: { ...fact.data, result: "Repeat" } };
}

// The rows one fact makes in the Ledger. Most make one. A companion's care makes up to three, so Bond can weigh how it
// was cared for (src/rpg/tracks.js): under the companion ("c1a2b3c4d", a day cared for), under the way ("…:feed", a
// day of that kind of care) and, when it was something it loves, under that too ("…:feed:loved").
export const CARE_WAY = /^(feed|brush|play)$/;
const COMPANION = /^c[0-9a-z]{8}$/;
export function rowsOf(fact) {
  const filed = filedAs(fact);
  if (filed?.kind === "town.sided") return sidedRows(filed);
  if (filed?.kind === "dialogue.chose") return choseRows(filed);
  if (filed?.kind === "rival.agreed" || filed?.kind === "rival.played" || filed?.kind === "rival.declined") return rivalRows(filed);
  if (filed?.kind === "item.given") return givenRows(filed);
  if (filed?.kind === "ride.given") return rideRows(filed);
  if (filed?.kind === "show.judged") return judgedRows(filed);
  if (filed?.kind !== "companion.cared") return [filed];
  const { companion, how, loved } = filed.data || {};
  // A subject with a colon would pass for one of these rows: it is not filed at all.
  if (typeof companion === "string" && companion.includes(":")) return [];
  if (typeof companion !== "string" || !COMPANION.test(companion) || !CARE_WAY.test(String(how))) return [filed];
  const at = (subject) => ({ ...filed, data: { ...filed.data, companion: subject } });
  // A gentle routine (milestone 6): one row per level of days in a row in its favourite time (src/rpg/companions/routine.js).
  const rhythm = Number.isInteger(filed.data.rhythm) ? Math.max(0, Math.min(4, filed.data.rhythm)) : 0;
  const rows = Array.from({ length: rhythm }, (_, i) => at(`${companion}:rhythm:${i + 1}`));
  return [filed, at(`${companion}:${how}`), ...(loved === true ? [at(`${companion}:${how}:loved`)] : []), ...rows];
}

// A gift (step 3.7): filed under the person it was given to, and a loved or puzzling one again as `<person>|loved` or
// `<person>|puzzled` (the Friendship track counts a loved gift three times; Regard cools a little at a puzzling one).
// A person key with a bar would pass for one of those rows: it is not filed at all.
function givenRows(fact) {
  const { to, verdict } = fact.data || {};
  if (typeof to !== "string" || to.includes("|")) return [];
  const row = (suffix) => ({ ...fact, data: { ...fact.data, to: `${to}|${suffix}` } });
  return [fact, ...(verdict === "loved" ? [row("loved")] : verdict === "puzzled" ? [row("puzzled")] : [])];
}

// A passenger set down (milestone 5, step 6): filed under them, and again as `<person>|smooth` (smooth or scenic),
// `<person>|scenic` and `<person>|friendly` (the hatchback). A person key with a bar is not filed at all.
function rideRows(fact) {
  const { person, remark, friendly } = fact.data || {};
  if (typeof person !== "string" || !/^[a-z][a-zA-Z0-9-]{0,39}(:[a-zA-Z0-9-]{1,47})?$/.test(person)) return [];
  const row = (suffix) => ({ ...fact, data: { ...fact.data, person: `${person}|${suffix}` } });
  const rows = [fact];
  if (remark === "smooth" || remark === "scenic") rows.push(row("smooth"));
  if (remark === "scenic") rows.push(row("scenic"));
  if (friendly === true) rows.push(row("friendly"));
  return rows;
}

// A judge's mark at the car show: filed under the judge for a mark of 1 or 2, never for 0; a person key that is not a
// townsperson's is not filed at all.
const TOWNSPERSON = /^(keeper|walker):[a-zA-Z0-9-]{1,40}$/;
function judgedRows(fact) {
  const { person, mark } = fact.data || {};
  if (typeof person !== "string" || !TOWNSPERSON.test(person) || !(mark === 1 || mark === 2)) return [];
  return [fact];
}

// A side taken in a feud: filed under the person signed for, and the other side of that feud as `against|<person>` (the
// Regard reads both, src/rpg/regard.js). A side that is not one of the feud's two people is not filed at all.
const FEUD_ID = /^feud:([^|]+)\|([^|]+)\|(\d{4}-\d{2}-\d{2})$/;
function sidedRows(fact) {
  const { feud, person } = fact.data || {};
  const match = FEUD_ID.exec(String(feud || ""));
  if (!match || typeof person !== "string" || person.includes("|")) return [];
  const [, a, b] = match;
  if (person !== a && person !== b) return [];
  const other = person === a ? b : a;
  return [fact, { ...fact, data: { ...fact.data, person: `against|${other}` } }];
}

// One fact, counted for this device on the day it happened. The Ledger is folded first whenever the day has
// changed since it was last folded, so it never grows past a day's worth of unfolded rows.
export function handleFact(state, fact, { device, now = fact?.at ?? Date.now() } = {}) {
  if (!isPlaying(state) || !device) return state;
  const day = dayKey(now);
  const ledger = state.folded === day ? state.ledger : foldLedger(state.ledger, day);
  let next = ledger;
  for (const row of rowsOf(fact)) next = recordFact(next, { fact: row, device, day, at: now });
  next = rememberSides(next, fact, { day, at: now });
  return { ...state, ledger: next, folded: day };
}

// Start counting facts as they are reported. `device()` gives this device's id; `update(change)` applies a change
// to the stored state; `onMoves(moves, fact)`, if given, hears what a fact moved (a friendship's step, a knack's,
// src/rpg/moments.js movesOf), for the screens to show. Returns the function that stops it.
export function startRuntime({ device, update, onMoves = null }) {
  return onFact((fact) => {
    const id = device();
    if (!id) return;
    let moves = [];
    update((state) => {
      const next = handleFact(state, fact, { device: id, now: fact.at });
      if (onMoves) moves = movesOf(state, next);
      return next;
    });
    if (moves.length) onMoves(moves, fact);
  });
}

// Taking sides (step 3.7): a side signed is also remembered with the person, under the feud, so it outlasts the
// Ledger's recent days for as long as the quarrel runs (src/rpg/sides.js sideSigned); a feud's ending line, once said,
// is remembered so it is said once (endingOffers).
function rememberSides(ledger, fact, { day, at }) {
  const person = fact?.data?.person;
  if (typeof person !== "string" || !person || person.includes("|")) return ledger;
  if (fact.kind === "town.sided") {
    const quest = sideQuestOf(fact.data.feud);
    return quest ? remember(ledger, person, { day, quest, choice: "signed", at }) : ledger;
  }
  if (fact.kind === "town.talked") {
    const quest = endedQuestOf(fact.data.offer);
    return quest ? remember(ledger, person, { day, quest, choice: "said", at }) : ledger;
  }
  return ledger;
}

// A conversation's reply (milestone 6, step 6.7): filed as itself, and, when its manner is one the person likes, once
// more as `<person>:liked` for the Friendship track. A quest that would pass for one of those rows is not filed at all,
// nor one that would pass for a chapter's `<person>:spoke` (milestone 8), which only the quest runtime files.
function choseRows(fact) {
  const quest = String(fact.data?.quest || "");
  if (quest.endsWith(":liked") || quest.endsWith(":spoke")) return [];
  const parsed = parseChoice(quest);
  if (!parsed) return [fact];
  let temperament = "sunny";
  try {
    temperament = temperamentOf(parsed.person);
  } catch {
    return [fact];
  }
  if (landing(temperament, parsed.manner) !== "likes") return [fact];
  return [fact, { ...fact, data: { ...fact.data, quest: `${parsed.person}:liked` } }];
}

// A rival's fact (milestone 6, step 6.8): filed only for someone who may be a rival (prickly or mischief, never clean,
// with needles written), and a match only with the kind and result a match has.
// "show": a presentation at the car show on its weekend, that day's match (milestone 5, section 7.3); "produce": an
// entry at the Produce Show (docs/design/produce-show.md, phase 3).
const RIVAL_KIND = /^(duel|race|show|produce)$/;
const RIVAL_RESULT = /^(won|halved|lost)$/;
function rivalRows(fact) {
  const person = fact.data?.person;
  if (!mayBeRival(person, typeof person === "string" ? personByKey(person)?.needles : null)) return [];
  if (fact.kind === "rival.played" && !(RIVAL_KIND.test(String(fact.data.kind)) && RIVAL_RESULT.test(String(fact.data.result)))) return [];
  return [fact];
}
