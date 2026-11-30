// Asks (docs/design/reconciliation.md C10; m5 1.10; m7 0a R9): the kinds of thing someone in the world can ask the
// player to do through a pastime, each as one condition on a fact the game already reports. PURE.
//
// Shared by milestone 5's favours and chains (src/rpg/pastimes/favours.js), the quest engine's goal step
// (`{ goal: { ask: "<kind>", ...params } }`, src/rpg/quests/engine.js), and later milestone 7's dealt chapters and
// errands. One list, so a favour, a chapter and an errand asking for the same thing check it the same way.
//
// A kind: { params: [names it needs], fact, when(params) -> a condition (as a quest step's `when`) }. A param may
// be a "{slot}" in a quest; the engine fills it from the cast when it matches, as it does a `when`'s.
//
// Kinds are added at the end, never renamed: a pinned favour and a begun quest name them.

export const ASKS = Object.freeze({
  // A view photographed (the postcard camera; `view` is "<place>:<view id>", src/rpg/pastimes/views.js).
  view: Object.freeze({ params: ["view"], fact: "photo.taken", when: ({ view }) => ({ fact: "photo.taken", subject: view }) }),
  // A vegetable picked from the cottage's garden (`plant`: a PLANTS kind, src/game/home-layout.js).
  crop: Object.freeze({ params: ["plant"], fact: "item.used", when: ({ plant }) => ({ fact: "item.used", item: "bed", how: "pick", plant }) }),
  // A named gnome counted (the census).
  gnome: Object.freeze({ params: ["gnome"], fact: "item.found", when: ({ gnome }) => ({ fact: "item.found", item: `gnome:${gnome}` }) }),
  // A delivery round with its fragile thing carried level all the way (the first round of the day or any after it).
  carry: Object.freeze({ params: [], fact: "pastime.finished", when: () => ({ fact: "pastime.finished", pastime: ["deliveries", "deliveries-again"], outcome: "level" }) }),
  // A word with someone (`person`: their key): "say hello to my friend for me".
  hello: Object.freeze({ params: ["person"], fact: "town.talked", when: ({ person }) => ({ fact: "town.talked", person }) }),
  // A named fish caught (and let go): every catch reports `item.found` with "fish:<id>", paid or not
  // (src/rpg/pastimes/fishing.js), as a gnome counted and junk on the line do.
  fish: Object.freeze({ params: ["fish"], fact: "item.found", when: ({ fish }) => ({ fact: "item.found", item: `fish:${fish}` }) }),
  // Something fetched from a Puttington business (`building`: its id, src/game/town-layout.js): milestone 7's dealt
  // chapters ("fetch the right tool from the Workshop").
  fetch: Object.freeze({ params: ["building"], fact: "town.visited", when: ({ building }) => ({ fact: "town.visited", building }) }),
  // A small choice (m5 5.3): a side signed in a feud (`feud`: its id, feudIdOf) at milestone 3's parish notice board,
  // or in a conversation. Keeping out of it is no fact (it is remembered, src/rpg/sides.js): a favour asking this
  // also counts the board closing, read from the Ledger (src/rpg/pastimes/favours.js, sideSettled).
  side: Object.freeze({ params: ["feud"], fact: "town.sided", when: ({ feud }) => ({ fact: "town.sided", feud }) }),
});

export const askKinds = () => Object.keys(ASKS);

// What is wrong with an ask ([] when nothing): its kind is known and every param it needs is given as a string.
export function askProblems(ask) {
  const kind = ASKS[ask?.ask];
  if (!kind) return [`asks for "${ask?.ask}", which is not an ask (src/rpg/asks.js)`];
  return kind.params.filter((name) => typeof ask[name] !== "string" || !ask[name]).map((name) => `asks for ${ask.ask} without its ${name}`);
}

// The condition an ask waits for, or null for an ask with problems.
export function askCondition(ask) {
  return askProblems(ask).length ? null : ASKS[ask.ask].when(ask);
}
