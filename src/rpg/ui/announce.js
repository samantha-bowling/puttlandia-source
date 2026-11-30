import { toast } from "sonner";
import { dayKey } from "@/lib/clock";
import { tf } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { defsFor, questLine } from "@/rpg/quests/index";
import { getState } from "@/rpg/store";
import { openPage } from "@/rpg/ui/Docket";
import { payFor } from "@/rpg/rewards";
import { COUNTED_BY_MARK } from "@/rpg/census";
import { chapterCloseHosted, queueChapterClose } from "@/rpg/ui/ChapterClose";

// What the player is told when quests move on: a finished quest says so quietly; a chapter's closing page opens.
export function announce(events, lang = getSettings().lang) {
  const paid = payFor(events);
  if (paid) toast(tf("questPaid", lang, { coins: paid.toLocaleString("en-GB") }));
  for (const event of events || []) {
    if (event.type !== "done") continue;
    const state = getState();
    const quest = defsFor(state.quests, dayKey())(event.quest);
    if (!quest) continue;
    // A chapter that counts the player in a place closes with its moment while they are walking in town or a district
    // (ChapterClose, docs/cinema.md moment 8), which then opens the closing page; anywhere else, the page opens now.
    const counted = quest.finish?.mark ? COUNTED_BY_MARK[quest.finish.mark] : null;
    // Only where that place's own screen is up: a chapter counted elsewhere opens its page now.
    if (quest.finish?.page && counted && chapterCloseHosted(counted)) queueChapterClose({ quest: quest.id, place: counted });
    else if (quest.finish?.page) openPage(quest.id);
    else toast(tf("docketDone", lang, { title: questLine(quest, quest.title, state.quests[event.quest]?.cast, lang) }));
  }
}
