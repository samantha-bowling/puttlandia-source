// The town's word about a dealt province's arrival (docs/design/m7-compendium.md 10, B20): the Post Office's keeper
// says the postcard is in while it is in the post (from the 24th of the month before), and the part has come in, and a
// walker who has heard about the new province says so, the first week after it arrives. Lines offered once a day each
// (src/dialogue/offers.js), only for a player whose prologue is done, and never by someone cool with the player. Nothing
// while no dealt province is due: none of this is said before the first terrain is approved. PURE.

import { t } from "@/lib/i18n";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { coolOnes } from "@/rpg/regard";
import { partsArrivedBetween } from "@/rpg/compendium/arrivals";
import { postcardsOn } from "@/rpg/delegate-postcards";
import { isPlaying } from "@/rpg/runtime";

export const NEW_PART_DAYS = 7;
export const POST_KEEPER = "keeper:post";
export const NEWS_WALKER = "walker:backpacker";

// What is news today: { postcard, part } (booleans).
export function arrivalNews(state, day, opts) {
  // Only while the Ministry is taken up (a player who switched it off records no talk, so the line would repeat), and
  // after the prologue. The lines are about the arrival, which is everyone's, never about a part reaching this player.
  if (!isPlaying(state) || !state?.quests?.prologue?.done) return { postcard: false, part: false };
  const back = new Date(`${day}T12:00:00Z`);
  back.setUTCDate(back.getUTCDate() - NEW_PART_DAYS);
  return { postcard: postcardsOn(day, opts).length > 0, part: partsArrivedBetween(back.toISOString().slice(0, 10), day, opts).length > 0 };
}

export function arrivalOffers(state, day, lang = "en", opts) {
  const news = arrivalNews(state, day, opts);
  if (!news.postcard && !news.part) return [];
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  const cool = new Set(coolOnes(state.ledger, { day }).map((entry) => entry.person));
  const talkedToday = (person) => recentDays(state.ledger, "town.talked", person).some((entry) => entry.day === today && entry.count > 0);
  const out = [];
  const offer = (to, key) => {
    if (cool.has(to) || talkedToday(to)) return;
    out.push({ id: `arrival:${key}:${day}`, to, key, text: t(key, lang) });
  };
  if (news.part) offer(POST_KEEPER, "quipPostNewPart");
  else if (news.postcard) offer(POST_KEEPER, "quipPostPostcard");
  if (news.part) offer(NEWS_WALKER, "quipBackpackerNewPart");
  return out;
}
