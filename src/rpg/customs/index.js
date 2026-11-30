// The founding customs (milestone 3, step 3.8; docs/design/m3b-customs.md): each founding province's custom as a little
// game. The registry: each one's province, story place, custodian, day claims and outcomes with which way they went.
// PURE data and readers. A custom's rules are its own file (judging.js, ...).
//
// Outcome ids are stored (the record's `seen`, the fact's `outcome`): append only.

export const WAYS = Object.freeze(["beautifully", "charmingly"]);

export const CUSTOMS = Object.freeze({
  "fondant-hills": Object.freeze({
    province: "fondant-hills",
    name: "judging",
    need: "v1-fondant-bake",
    spot: "bandstand",
    custodian: "head-judge",
    claims: Object.freeze({ base: "custom_fondant", fine: "custom_fondant_fine" }),
    // The Judging's seven (m3b 2.5), in the order they are checked.
    outcomes: Object.freeze({ shrug: "charmingly", upset: "charmingly", sentiment: "charmingly", bold: "charmingly", ages: "beautifully", steady: "beautifully", fair: "beautifully" }),
  }),
  "windmill-canton": Object.freeze({
    province: "windmill-canton",
    name: "turns",
    need: "v1-canton-windmills",
    spot: "landmark",
    custodian: "turn-counter",
    claims: Object.freeze({ base: "custom_canton", fine: "custom_canton_fine" }),
    // Counting the Turns' six (m3b 3.5), in the order they are checked.
    outcomes: Object.freeze({ pigeon: "charmingly", honest: "beautifully", toTheTurn: "beautifully", nearEnough: "beautifully", generous: "charmingly", leisurely: "charmingly" }),
  }),
  "lunar-dairy": Object.freeze({
    province: "lunar-dairy",
    name: "song",
    need: "v1-dairy-pasture",
    spot: "milking-green",
    custodian: "herd-singer",
    claims: Object.freeze({ base: "custom_dairy", fine: "custom_dairy_fine" }),
    // The Song for the Cows' seven (m3b 4.5), in the order they are checked.
    outcomes: Object.freeze({ wholeSong: "beautifully", encore: "beautifully", harmony: "beautifully", aria: "charmingly", bassline: "charmingly", interval: "charmingly", quiet: "charmingly" }),
  }),
});

export const customOf = (province) => (Object.hasOwn(CUSTOMS, String(province)) ? CUSTOMS[province] : null);
export const pastimeOf = (province) => `custom:${province}`;

// Which way an outcome went, or null for an outcome the custom does not have.
export function wayOf(province, outcome) {
  const custom = customOf(province);
  return custom && Object.hasOwn(custom.outcomes, String(outcome)) ? custom.outcomes[outcome] : null;
}

// The day claims a finish writes ([source, coins]): the base for any finish, the top-up as well for one that went
// beautifully. Each is written once a day (src/lib/save.js withDayClaim), so a better round later pays only the 20,
// and a second device's pays nothing.
export function customClaims(province, way, { base = 30, fine = 20 } = {}) {
  const custom = customOf(province);
  if (!custom || !WAYS.includes(way)) return [];
  return way === "beautifully" ? [[custom.claims.base, base], [custom.claims.fine, fine]] : [[custom.claims.base, base]];
}
