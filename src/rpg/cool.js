import { t } from "@/lib/i18n";
import { recentDays, dayNumber } from "@/rpg/ledger";
import { coolLineKey, coolOnes } from "@/rpg/regard";
import { isPlaying } from "@/rpg/runtime";

// A cool person's bubble (docs/design/m3a-ground.md 5.1, milestone 3 step 3.7): the curt line they say instead of
// their usual one, offered at the lowest priority (src/dialogue/offers.js `low`), so a quest's or a favour's line from
// them always comes first. A second tap the same day gets the next line. Nothing for a player not in the layer.
export function coolOffers(state, day, lang = "en") {
  if (!isPlaying(state) || !state?.ledger) return [];
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  return coolOnes(state.ledger, { day }).map(({ person, regard }) => {
    const n = recentDays(state.ledger, "town.talked", person).find((d) => d.day === today)?.count || 0;
    return { id: `regard-cool:${person}:${n}`, to: person, text: t(coolLineKey(person, regard, { day, n }), lang), low: true };
  });
}
