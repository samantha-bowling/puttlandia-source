// Figures, for voices (owner, 2026-11-18: a person's figure sets the range their voice's note is dealt from; their
// key picks within it; src/lib/babble.js PITCH_RANGES). Data only, plus the lookup.
//
// A figure is "masculine" or "feminine": the body a person is built with. Where a person has their own (a Chronicle
// resident, a generated province local: dealt with their first name, src/chronicle/content.js FIRST_NAMES), theirs is
// used; otherwise their Polyfork body's own default figure (BODY_FIGURES, read from each body's params schema on
// polyfork.dev, 2026-11-18). A home's household, the player and anyone without a body have none, and keep the whole
// range. APPEND ONLY: a body added to the game is added here, or carries its figure in its CITIZEN_POOL entry
// (tests/babble.test.js checks every body has one).
import { dayKey } from "@/lib/clock";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { citizenById } from "@/game/citizens";
import { personByKey } from "@/people/registry";

export const BODY_FIGURES = Object.freeze({
  "astronaut-explorer-323482": "masculine",
  "backpacker-f56207": "masculine",
  "barista-505240": "feminine",
  "bellhop-053c4d": "masculine",
  "cafe-customer-ca7e8e": "feminine",
  "cove-trader-0f94a6": "masculine",
  "delivery-courier-327e30": "masculine",
  "diner-waitress-60f6a1": "feminine",
  "doorman-3f2e09": "masculine",
  "engine-driver-1ba1e2": "masculine",
  "farmer-304a43": "masculine",
  "fisherman-in-waders-6dc25e": "masculine",
  "forest-ranger-6906b0": "masculine",
  "graduate-in-gown-c72050": "feminine",
  "groundskeeper-3e5578": "masculine",
  "hiker-3d1a41": "masculine",
  "holidaymaker-in-a-sun-2ba5e5": "feminine",
  "lake-angler-1c4740": "masculine",
  "lifeguard-321302": "masculine",
  "longboarder-0ea806": "masculine",
  "merchant-6f606b": "masculine",
  "mountaineer-13df29": "masculine",
  "park-ranger-c1697e": "feminine",
  "passenger-ac425a": "feminine",
  "pirate-captain-91f545": "masculine",
  "pirate-deckhand-98a6e7": "masculine",
  "porter-e4e566": "masculine",
  "professor-14dc4d": "feminine",
  "prospector-69a481": "masculine",
  "referee-9e9e73": "masculine",
  "roller-skater-841ec1": "feminine",
  "scuba-diver-bdd1c8": "masculine",
  "signalman-c561d7": "masculine",
  "skier-e7ad44": "feminine",
  "spectator-d086fe": "masculine",
  "stage-magician-2ecd48": "masculine",
  "station-master-1d6a0a": "feminine",
  "street-vendor-139de3": "masculine",
  "student-in-a-hoodie-7c8223": "feminine",
  "student-with-backpack-65d2b4": "masculine",
  "suburban-resident-a9db9c": "masculine",
  "swimmer-in-a-wetsuit-9fca8f": "feminine",
  "team-mascot-abf426": "masculine",
  "tour-guide-1b0428": "masculine",
  "townswoman-5aa87f": "feminine",
  "tradesman-1707b9": "masculine",
  "trucker-9266a8": "masculine",
  "village-gardener-9f7af6": "masculine",
  "village-mechanic-508a0a": "masculine",
  "villager-40255c": "masculine",
  "waiter-73dab1": "masculine",
});

// The Ministry Permits layer's own speakers and champions, by the body each wears (src/rpg/quests/data.js SPEAKERS,
// src/rpg/champion-people.js). Data only: nothing here imports the layer; a test holds these to its bodies.
export const LAYER_FIGURES = Object.freeze({
  fold: "masculine",
  peregrine: "masculine",
  stranger: "masculine",
  "champion:pink-beak-atoll": "feminine",
  "champion:fondant-hills": "feminine",
  "champion:windmill-canton": "masculine",
  "champion:lunar-dairy": "masculine",
});

const FIGURES = new Set(["masculine", "feminine"]);
const known = (figure) => (FIGURES.has(figure) ? figure : null);

// A body's figure: a citizen's own entry first (the owner chose it on the desk when approving them, and may set it again
// for a body already in the pool), then the list above. Null when neither has one.
export function bodyFigure(body) {
  return known(citizenById(body)?.figure) || known(BODY_FIGURES[body]);
}

// A person's figure by their key, or null (the whole range).
export function figureOf(personKey, { day = dayKey() } = {}) {
  const key = String(personKey || "");
  if (!key || key.startsWith("player:") || key.startsWith("home:") || key.startsWith("plot:")) return null;
  if (LAYER_FIGURES[key]) return LAYER_FIGURES[key];
  try {
    if (key.startsWith("resident:")) {
      const resident = residentsOn(day).find((r) => residentKey(r.id) === key);
      return known(resident?.figure) || bodyFigure(resident?.body);
    }
    const person = personByKey(key);
    if (!person) return null;
    return known(person.params?.figure) || bodyFigure(person.id);
  } catch {
    return null;
  }
}
