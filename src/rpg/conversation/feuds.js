// Taking sides in a feud from a conversation (docs/design/m6-companions-conversations-desk.md 2.5 "The web", step 6.7;
// docs/design/m3a-ground.md 5.3). PURE.
//
// A person in one of the web's live feuds (`feudsOn`, src/people/web.js) may bring it up: "You'll have heard." Three
// replies, as the notice board's three choices: their side (warm), the other's, said to their face (curious), or
// keeping out of it (wry), which always costs nothing. A side is the same fact the notice board reports,
// `town.sided { feud, person }`, so Regard reads it the one way (src/rpg/regard.js): the side signed warms, the
// other cools and fades. Raised once a feud: not again after a side is taken (here or on the board), nor after the
// player kept out of it in a conversation with this person.
import { dayNumber, memoriesOf, recentDays } from "@/lib/ledger";
import { feudMark } from "@/rpg/side-marks";

export const FEUD_KIND = "feud";

// A feud's id, as the notice board files it: "feud:<a>|<b>|<since>", the two keys in order.
export function feudIdOf(feud) {
  const [a, b] = [String(feud.a), String(feud.b)].sort();
  return `feud:${a}|${b}|${feud.since}`;
}

// Whether the player has taken a side in this feud since it began: either person signed for (a side is filed under
// the person signed for, src/rpg/runtime.js).
export function sidedIn(ledger, feud) {
  let since;
  try {
    since = dayNumber(feud.since);
  } catch {
    return true;
  }
  return [feud.a, feud.b].some((person) => recentDays(ledger, "town.sided", person).some(({ day }) => day >= since));
}

// The feud topic for `person`, or []. `feuds`: feudsOn(day). `nameOf(key)`: a name to say. `subjectOf(id)`: what the
// feud is about, as words ("the marrow show").
export function feudTopics({ person, ledger, feuds = [], nameOf, subjectOf }) {
  if (!person || typeof nameOf !== "function") return [];
  const feud = feuds.find((f) => f && (f.a === person || f.b === person) && typeof f.since === "string");
  if (!feud) return [];
  const id = feudIdOf(feud);
  if (sidedIn(ledger, feud)) return [];
  // Remembered by the feud's short mark (src/rpg/side-marks.js), so two feuds of one pair are never one memory.
  const mark = feudMark(id);
  if (memoriesOf(ledger, person).some((m) => m.quest === `conv:${mark}`)) return [];
  const otherKey = feud.a === person ? feud.b : feud.a;
  const other = nameOf(otherKey);
  if (!other) return [];
  const vars = { other, subject: (typeof subjectOf === "function" && subjectOf(feud.subject)) || "" };
  const reply = (manner, side) => ({ id: manner, manner, line: { key: `convFeud_${manner}`, vars }, then: [{ key: `convFeudThen_${manner}`, vars }], ...(side ? { side: { feud: id, person: side } } : {}) });
  return [
    {
      id: mark,
      kind: FEUD_KIND,
      ask: { key: "convAskFeud", vars },
      lines: [{ key: vars.subject ? "convFeudTopic" : "convFeudTopicPlain", vars }, { key: "convFeudWhose" }],
      replies: [reply("warm", person), reply("curious", otherKey), reply("wry", null)],
    },
  ];
}
