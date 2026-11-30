// Who is in the trailer, and what their device holds before a shot (owner, 2026-11-16: "choose an interesting
// character + name + companion"). One place, so every beat films the same citizen.
export const CAST = Object.freeze({
  // The Astronaut reads at any size and is already one of the key art's eccentrics.
  citizen: "astronaut-explorer-323482",
  // Names are two words from src/lib/names.js; the save keeps their places in the lists, found by word here.
  name: ["Deadpan", "Mulligan"],
  // The companion for the Ministry Permits beat: a duck, in a town with a giant rubber one.
  companion: { kind: "duck", coat: "white" },
});

// The fair day the golf beats are filmed on (scripts/trailer/find.js lists them): noon, Pink-Beak Atoll's week.
export const FILM_DAY = "2026-11-24T12:00:00.000Z";

// Writes the cast's device over whatever the page made for itself. Run on any page of the game, before the shot's
// own page is opened. Uses the game's own modules, so the save has the shape the game expects.
export async function seedDevice(page, { days = 6 } = {}) {
  return page.evaluate(
    async ({ cast, days }) => {
      const { emptySave } = await import("/src/lib/save.js");
      const { NAME_ADJECTIVES, NAME_NOUNS } = await import("/src/lib/names.js");
      const { dayKey } = await import("/src/lib/clock.js");
      const now = Date.now();
      const save = emptySave();
      save.name = [NAME_ADJECTIVES.indexOf(cast.name[0]), NAME_NOUNS.indexOf(cast.name[1])];
      if (save.name.includes(-1)) throw new Error("trailer cast: a name word is not in the lists");
      save.name_at = now;
      // The chosen citizen lives in the save since save format 8 and wins over the setting.
      save.citizen = cast.citizen;
      save.citizen_at = now;
      // A citizen who has been about for a few days, but not today: today's hole is still theirs to play.
      save.days = Array.from({ length: days }, (_, i) => dayKey(new Date(now - (days - i) * 86400000)));
      window.localStorage.setItem("puttlandia_save_v1", JSON.stringify(save));
      window.localStorage.setItem("puttlandia_settings_v1", JSON.stringify({ citizen: cast.citizen, graphics: "detailed" }));
      return { name: `${cast.name[0]} ${cast.name[1]}`, days: save.days };
    },
    { cast: CAST, days }
  );
}

// The Ministry layer taken up, for the Ministry Permits beat: the invitation accepted, the prologue done (so the
// cottage is theirs), and the cast's companion adopted, by the tee and coming along. Run on a page opened with
// `?ministry=preview`, after seedDevice. Uses the layer's own rules (src/rpg/), so nothing is in the record that the
// game could not have put there; returns what it did, and why not if a rule refused.
export async function seedMinistry(page) {
  return page.evaluate(
    async ({ cast }) => {
      const { updateState, getState } = await import("/src/rpg/store.js");
      const { accept } = await import("/src/rpg/runtime.js");
      const care = await import("/src/rpg/companions/care.js");
      const { getSave } = await import("/src/lib/player-store.js");
      const { dayKey } = await import("/src/lib/clock.js");
      const now = Date.now();
      const today = dayKey(new Date(now));
      const since = dayKey(new Date(now - 5 * 86400000));
      const seed = getSave().device;
      const offer = { kind: cast.companion.kind, coat: cast.companion.coat };
      const id = "cduck0001";
      const report = {};
      updateState((state) => {
        let next = accept(state, now - 5 * 86400000);
        next = { ...next, quests: { ...next.quests, prologue: { s: 99, step: "", n: 0, at: since, done: since, cast: {}, c: {}, thanked: true, aside: false } } };
        report.mayAdopt = care.mayAdopt(next);
        const names = care.dealNames(seed, offer, []);
        report.names = names;
        const adopted = care.adopt(next, { offer, name: names[0], id, today: since, seed });
        report.adopted = adopted !== next;
        next = care.setAlong(care.setTee(adopted, id, true, now), id, true, now);
        return next;
      });
      const state = getState();
      return { ...report, today, optIn: state.optIn, companions: state.companions?.list?.map((c) => `${c.name} the ${c.coat} ${c.kind}`), tee: state.companions?.tee?.id, along: state.companions?.along?.id };
    },
    { cast: CAST }
  );
}
