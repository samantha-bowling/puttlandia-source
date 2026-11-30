// Puttington on a given day: one place to ask what the town is like, for the town screen, the Gazette and,
// later, Ministry Permits. PURE, and a facade: it stores nothing of its own. Everything here is gathered from
// the three sources that already describe the town, all worked out from the (UTC) day:
//   - the layout: where things stand (src/game/town-layout.js);
//   - the people registry: who is not the player (src/people/registry.js);
//   - the Chronicle: who lives where, and what happened (src/chronicle/).
// So the same day gives everyone the same town, and nothing can drift out of step.
import { TOWN, townBallSpot } from "@/game/town-layout";
import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex, dayKeyOf, eventsOn, gazetteOn, rememberedOn, residentKey, residentsOn } from "@/chronicle/chronicle";
import { linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { townResidents } from "@/people/registry";
import { webOf } from "@/people/web";
import { webNoticesOn } from "@/people/web-news";
import { contextOn } from "@/dialogue/context";
import { weatherReport } from "@/weather/words";
import { twistOf } from "@/weather/twists";

// Which village home a Chronicle place is in (TOWN.chronicleHomes), or null for the flats above the businesses.
export function homeOfPlace(place) {
  for (const [id, home] of Object.entries(TOWN.chronicleHomes)) if (home.places.includes(place)) return id;
  return null;
}

// What the Chronicle's homes say when tapped: one of the people living there, from indoors (their own lines,
// chosen by day), or the house itself when it stands empty. Entries like a household's: { key, kind, id,
// displayName, quips, topical, lines, register, clean, cheeky }.
function homeVoices(day, homes, town, remembered, weather) {
  return Object.entries(homes).map(([id, home]) => {
    const base = { key: `home:${id}`, kind: "chronicleHome", id, register: "townsfolk", clean: true, cheeky: null };
    if (!home.occupants.length) return { ...base, displayName: WORDS.HOMES[id].name, quips: ["empty"], topical: [], lines: { empty: WORDS.HOMES[id].empty } };
    const speaker = home.occupants[Math.floor(createSeededRng(`town-day|${id}|${day}`)() * home.occupants.length)];
    const { temperament } = contextOn(day, { person: residentKey(speaker.id) });
    const said = linesFor(speaker, { town, remembered, day, words: WORDS, hash: hashString, weather, web: webOf(speaker, day), temperament });
    return { ...base, displayName: speaker.name, quips: said.quips, topical: said.topical, lines: said.lines };
  });
}

function notices(day, homes, remembered) {
  const out = [];
  // Never where (owner, 2026-11-29): the ball is simply lost, for everyone; a finder's own copy says found.
  out.push({ kind: "lostBall", text: WORDS.NOTICES.lostBall });
  // A bench on the Green for everyone the paper said goodbye to, dedicated the day after.
  const yesterday = dayKeyOf(dayIndex(day) - 1);
  for (const person of remembered.filter((r) => r.died === yesterday)) out.push({ kind: "plaque", id: person.id, text: WORDS.fill(WORDS.NOTICES.plaque, { name: person.name }) });
  for (const [id, home] of Object.entries(homes)) {
    if (home.vacant && TOWN.chronicleHomes[id].sign) out.push({ kind: "vacant", id, text: WORDS.fill(WORDS.NOTICES.vacant, { place: WORDS.HOMES[id].name }) });
  }
  return out;
}

const cache = new Map();

// Everything about Puttington on a day ("YYYY-MM-DD"):
//   residents   everyone living in town (src/chronicle/chronicle.js residentsOn)
//   out         the residents out walking today, as the town engine takes them (registry townResidents)
//   remembered  people the town remembers (an obituary in the last month)
//   events      what happened (arrivals, departures, birthdays, news, obituaries)
//   paper       the Gazette's Town Pages (gazetteOn), plus `notices` and the `weather` box
//   weather     the day's weather (src/weather/weather.js weatherOn): one system for the whole nation
//   homes       { [village home id]: { occupants, vacant, movingIn } } for the Chronicle's homes
//   voices      what those homes say when tapped (entries like a household's)
//   chronicle   what stands outside them: { vans: [home ids], vacant: [home ids] } (the removal van, the sign)
//   ball        today's golden ball on the Big Loop (townBallSpot)
export function townDay(day) {
  if (cache.has(day)) return cache.get(day);
  const residents = residentsOn(day);
  const remembered = rememberedOn(day);
  const events = eventsOn(day);
  const homes = {};
  for (const id of Object.keys(TOWN.chronicleHomes)) homes[id] = { occupants: [], vacant: true, movingIn: [] };
  for (const resident of residents) {
    const id = homeOfPlace(resident.place);
    if (!id) continue;
    homes[id].occupants.push(resident);
    homes[id].vacant = false;
  }
  for (const event of events.filter((e) => e.kind === "arrival")) {
    const id = homeOfPlace(event.resident.place);
    if (id) homes[id].movingIn.push(event.resident);
  }
  const { weather } = contextOn(day);
  const printed = gazetteOn(day);
  const paper = { ...printed, around: [...printed.around, ...webNoticesOn(day)], notices: notices(day, homes, remembered), weather: { ...weatherReport(weather), twist: twistOf(weather.kind, weather.event) } };
  const value = {
    day,
    residents,
    out: townResidents(day),
    remembered,
    events,
    paper,
    homes,
    voices: homeVoices(day, homes, residents, remembered, weather),
    weather,
    chronicle: {
      vans: Object.keys(homes).filter((id) => homes[id].movingIn.length),
      vacant: Object.keys(homes).filter((id) => homes[id].vacant),
    },
    ball: townBallSpot(day),
  };
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  cache.set(day, value);
  return value;
}
