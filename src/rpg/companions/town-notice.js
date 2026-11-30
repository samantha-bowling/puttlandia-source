// Townsfolk notice the companion (owner, 2026-11-30): with a companion coming along, now and then someone in town
// greets it by name in their first line of the day. PURE: worked out at the tap, never stored.
//
// Offers (src/dialogue/offers.js), marked `low`, so a quest's line, a custom's or a Commission's greeting is said
// first. Never by someone cool with the player (their curt line stands), never twice a day by one person (the
// talk files `town.talked`), and only by about one person in NOTICE_ONE_IN on a day, seeded by the day and the
// person, so it stays a nice surprise rather than a chorus. A kind that stays home never comes along, so is never
// noticed. Only people out on foot say it (Puttington's walkers and the Chronicle's residents out today), since they
// are the ones who can see it at the citizen's heels; keepers stay behind their counters and households behind their
// doors. The lines are kind-neutral (a crab, a stag and a dragonling all hear them) and never cheeky.
import { hashString } from "@/game/rng";
import { t, tf } from "@/lib/i18n";
import { townResidents, townWalkers } from "@/people/registry";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { alongCompanion } from "@/rpg/companions/care";
import { isPlaying } from "@/rpg/runtime";
import { isName } from "@/rpg/companions/pool";
import { coolOnes } from "@/rpg/regard";

export const NOTICE_LINES = 10;
export const NOTICE_ONE_IN = 3;

const capital = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text);

// A companion's name as the page prints it: its name on file, else its kind (Companion.jsx re-exports this).
export const nameOf = (companion, lang) => (isName(companion?.name) ? t(`compName_${companion.name}`, lang) : capital(t(`compKind_${companion?.kind}`, lang)));

function townsfolk(day) {
  let residents = [];
  try {
    residents = townResidents(day);
  } catch {
    residents = [];
  }
  return [...townWalkers(), ...residents].map((person) => person.key);
}

// Whether a person is one who notices on a day (seeded, the same for everyone).
export const notices = (person, day) => hashString(`comp-notice|${day}|${person}`) % NOTICE_ONE_IN === 0;
// Which line they say: the same for that person all day.
export const noticeLine = (person, day) => 1 + (hashString(`comp-notice-line|${day}|${person}`) % NOTICE_LINES);

export function companionOffers(state, day, lang = "en", folk = townsfolk) {
  // Only while the player has the layer on: a companion set along before it was switched off is not drawn, so nobody
  // greets it (review 2026-11-30, 1).
  if (!isPlaying(state)) return [];
  const along = alongCompanion(state);
  if (!along || !state?.ledger) return [];
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  const cool = new Set(coolOnes(state.ledger, { day }).map((entry) => entry.person));
  const name = nameOf(along, lang);
  const out = [];
  for (const person of folk(day)) {
    if (cool.has(person) || !notices(person, day)) continue;
    if (recentDays(state.ledger, "town.talked", person).some((entry) => entry.day === today && entry.count > 0)) continue;
    out.push({ id: `comp-notice:${along.id}:${person}:${day}`, to: person, low: true, text: tf(`compNotice${noticeLine(person, day)}`, lang, { name }) });
  }
  return out;
}
