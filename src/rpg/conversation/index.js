// What the layer brings to a conversation (src/dialogue/topics.js): the topics it would like a person to raise, worked
// out from the layer's state when a conversation opens. PURE. The sheet that shows a conversation is step 6.3; until it
// is built nothing asks.
//
// So far: the Inspector's audit (inspector.js) and taking sides in a feud (feuds.js, step 6.7). Quests, regard, remembered choices and rivals join here in their steps.
import { isPlaying } from "@/rpg/runtime";
import { inspectorTopics } from "@/rpg/conversation/inspector";
import { feudTopics } from "@/rpg/conversation/feuds";
import { rivalTopics } from "@/rpg/ui/Rivals";
import { feudsOn } from "@/people/web";
import { FEUD_SUBJECTS } from "@/chronicle/words";
import { personByKey, townResidents } from "@/people/registry";
import { speakerName } from "@/dialogue/engine";
import { t } from "@/lib/i18n";
import { welcomeTopics } from "@/rpg/welcome-residents";

// The topics for `personKey` on `day`, from the layer's `state` (the record in the save).
export function conversationTopics(state, personKey, { day, lang = "en" } = {}) {
  if (!isPlaying(state) || !personKey || !day) return [];
  return [...welcomeTopics(state, personKey, { day }), ...inspectorTopics({ person: personKey, ledger: state.ledger, quests: state.quests, permits: state.permits, day }), ...feudTopicsFor(state, personKey, day, lang), ...rivalTopics(state, personKey, { day, lang })];
}

function feudTopicsFor(state, personKey, day, lang) {
  let feuds = [];
  try {
    feuds = feudsOn(day);
  } catch {
    return [];
  }
  const nameOf = (key) => {
    const person = personByKey(key) || (key.startsWith("resident:") ? residentOn(key, day) : null);
    return person ? speakerName(person, (k) => t(k, lang)) : "";
  };
  return feudTopics({ person: personKey, ledger: state.ledger, feuds, nameOf, subjectOf: (id) => FEUD_SUBJECTS[id] || "" });
}

// A Chronicle resident by key on a day (the town's residents, all of them).
function residentOn(key, day) {
  try {
    return townResidents(day, { max: 999 }).find((person) => person.key === key) || null;
  } catch {
    return null;
  }
}
