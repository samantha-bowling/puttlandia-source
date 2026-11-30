// Facts: one vocabulary for what happened, for the whole game (docs/rpg-design.md 9.1). A shared service: golf,
// the town and the economy report facts whether or not any layer listens, and shared code never imports src/rpg/.
// A layer that wants facts subscribes with onFact. With nobody listening, reporting does nothing at all.
//
// FACT_KINDS is APPEND ONLY. A kind's position is its code in the Ledger (src/rpg/ledger.js), so a kind is never
// removed, renamed or moved; one no longer reported stays where it is. `subject` names the field of the fact's data
// that the Ledger counts it by (null: counted on its own).

export const FACT_KINDS = Object.freeze([
  { id: "round.finished", subject: "result", from: "settleRound in src/lib/round.js" },
  { id: "obstacle.hit", subject: "type", from: "the hole engine" },
  { id: "ball.returned", subject: "province", from: "the map" },
  { id: "car.arrived", subject: "place", from: "the map" },
  { id: "car.drove", subject: null, from: "the map" },
  { id: "town.visited", subject: "building", from: "the town" },
  { id: "town.talked", subject: "person", from: "the town" },
  { id: "town.reached", subject: "landmark", from: "the town" },
  { id: "dialogue.chose", subject: "quest", from: "the dialogue sheet" },
  { id: "item.found", subject: "item", from: "quests and pastimes" },
  { id: "item.given", subject: "to", from: "quests and pastimes" },
  { id: "photo.taken", subject: "subject", from: "the postcard camera" },
  { id: "companion.cared", subject: "companion", from: "the garden" },
  { id: "companion.along", subject: "companion", from: "anywhere a companion comes along" },
  { id: "pastime.finished", subject: "pastime", from: "the pastime modules" },
  { id: "day.started", subject: null, from: "src/lib/clock.js" },
  // Ministry Permits' garden (docs/home.md 6): a piece used, `how` what was done ("plant", "pick", "sit", "look", ...).
  { id: "item.used", subject: "item", from: "the garden" },
  // Ministry Permits' quests (milestone 3, step 3.1): one when a quest is finished, by its kind ("errand",
  // "chapter", ...), filed by the device it was finished on, so Grade's merit for quests never goes down when old
  // errands are let go from the record. Recorded by the quest engine itself, never reported by a screen.
  { id: "quest.finished", subject: "kind", from: "src/rpg/quests/runtime.js" },
  // Ministry Permits' feuds (milestone 3, step 3.7; docs/design/m3a-ground.md 5.3): the player signed one side's
  // petition. Data `{ feud, person }`: the feud's id (`feud:<a>|<b>|<since>`, src/people/web.js) and the person whose
  // side was taken. Filed under that person; the Ledger also files the other side as `against|<person>`.
  { id: "town.sided", subject: "person", from: "the feud notice board" },
  // Ministry Permits' rivals (milestone 6, step 6.8; docs/design/m6-companions-conversations-desk.md 3.8): "You're on",
  // and a match played (one a day per rival, a day in the Ledger, so two devices count it once). Data `{ person }` and
  // `{ person, kind: "duel" | "race" | "show" | "produce", result: "won" | "halved" | "lost" }` ("show": a presentation at the car show; "produce": an entry at the Produce Show). Filed under the person.
  { id: "rival.agreed", subject: "person", from: "a rival's challenge (src/rpg/ui/Rivals.jsx)" },
  { id: "rival.played", subject: "person", from: "a rival's match (src/rpg/ui/Rivals.jsx)" },
  // Ministry Permits' favours (milestone 5, step 5; docs/design/m5-pastimes.md 1.7 and 5): a favour, or a link of a
  // chain, handed over to the person who asked. Data `{ person, favour }`: who, and the favour's id (a chain's link:
  // "<week>#<link>"). Feeds Friendship (4 a favour) and Charm, and warms Regard.
  { id: "favour.done", subject: "person", from: "src/rpg/pastimes/favours.js" },
  // Ministry Permits' champions (milestone 7; docs/design/m7-compendium.md 6.4): a province's champion beaten, once
  // both its epilogue is done and its championship has been made at par or better, in either order. Data
  // `{ province }`. Counted by province, never by how often (src/rpg/champions.js), so two devices count it once.
  { id: "champion.beaten", subject: "province", from: "src/rpg/champions.js" },
  // Ministry Permits' passenger rides (milestone 5, step 6; docs/design/m5-pastimes.md 6.3): a passenger set down.
  // Data `{ person, remark, friendly? }`: who, what they wrote ("arrived", "smooth", "scenic") and whether it was the
  // friendly car (the hatchback). Filed under the person, and again as `<person>|smooth`, `<person>|scenic` and
  // `<person>|friendly` as it went, so Friendship warms 2, 3 or 4, and one more in the hatchback.
  { id: "ride.given", subject: "person", from: "src/rpg/pastimes/rides.js" },
  // Ministry Permits' car show (milestone 5, section 7.9): a judge's mark at a presentation. Data `{ person, mark }`
  // (0 Commended, 1 Very Good, 2 Excellent). Filed under the judge only for a mark of 1 or more (a judge who was not
  // taken with the car is curt but fair, and does not warm), once a day by the Friendship track.
  { id: "show.judged", subject: "person", from: "src/rpg/pastimes/show.js" },
  // Ministry Permits' rivals (milestone 6): "Not today" to a challenge. Data `{ person }`. Filed as a fact, which the
  // Ledger keeps within its row ceilings, rather than as a story mark: a story mark a day per person would in time fill
  // the story list, and a full list takes no more chapters (2026-11-19, the M7 sweep's finding).
  { id: "rival.declined", subject: "person", from: "a rival's challenge (src/rpg/ui/Rivals.jsx)" },
]);

const BY_ID = new Map(FACT_KINDS.map((kind, code) => [kind.id, { ...kind, code }]));

// The kind's entry, with its code, or null for a kind the vocabulary does not have.
export function factKind(id) {
  return BY_ID.get(id) || null;
}

// The kind for a Ledger code.
export function factKindOf(code) {
  return Number.isInteger(code) && code >= 0 && code < FACT_KINDS.length ? FACT_KINDS[code] : null;
}

// What a fact is counted by: the value of its kind's subject field, as a short string, or "" for a kind counted on
// its own or a fact missing the field.
export function factSubject(fact) {
  const kind = factKind(fact?.kind);
  if (!kind || !kind.subject) return "";
  const value = fact.data?.[kind.subject];
  return value === undefined || value === null ? "" : String(value);
}

const listeners = new Set();

// Listen to every fact reported from now on. Returns the function that stops listening.
export function onFact(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Whether a mistake should stop everything (tests and development) or be logged and skipped (a player's game).
const STRICT = (() => {
  try {
    return Boolean(import.meta.env?.DEV) || import.meta.env?.MODE === "test";
  } catch {
    return false;
  }
})();

// Report what happened. An unknown kind is a mistake in the code that reports it: in tests and development it throws,
// so it is found at once; in a player's game it is logged and skipped, so it can never stop a round's result from
// showing. A listener that throws never stops the others, or the game.
export function reportFact(kind, data = {}, now = Date.now()) {
  if (!BY_ID.has(kind)) {
    const message = `Unknown fact "${kind}": add it to FACT_KINDS in src/lib/facts.js`;
    if (STRICT) throw new Error(message);
    if (typeof console !== "undefined") console.error(message);
    return;
  }
  if (listeners.size === 0) return;
  const fact = Object.freeze({ kind, data: Object.freeze({ ...data }), at: now });
  for (const listener of [...listeners]) {
    try {
      listener(fact);
    } catch (error) {
      if (typeof console !== "undefined") console.error("A fact listener failed", error);
    }
  }
}

// Report several, in order: what settleRound hands back as `facts`.
export function reportFacts(facts = [], now = Date.now()) {
  for (const fact of facts) reportFact(fact.kind, fact.data, now);
}
