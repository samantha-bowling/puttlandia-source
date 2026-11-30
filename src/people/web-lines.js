// What the social web gives a province person to say on a day (docs/social-web-2.md). PURE, and only from WEB_SINCE.
// A hand-written line keeps its key in src/lib/strings.js; these come with their words, through `lines`, and are said
// in the same rotation. The same rules as anyone's: src/dialogue/voice.js, tests/feud-scales.test.js.
import { WEB_SINCE, itemsOn } from "@/chronicle/content";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { GOLF_LOST, GOLF_WON, LOCAL_FEUD, RELATION_TALK, SPAT_LOCAL, TIE_NEWS } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { hashString } from "@/game/rng";
import { otherEnd, tiesOf } from "@/people/web";
import { recentChange } from "@/people/warmth";
import { districtFeudsOn, golfWeek, localName, provinceRivalriesOn, rosterOn, spatsOn } from "@/people/world-web";
import { capitalSentences } from "@/people/web-news";

const NEWS_DAYS = 14;

// A person's printable name on a day, or null (the fixed cast has none to print).
function nameOf(personKey, key, roster) {
  if (personKey.startsWith("local:")) return localName(personKey, roster);
  if (!personKey.startsWith("resident:")) return null;
  return residentsOn(key).find((resident) => residentKey(resident.id) === personKey)?.name || null;
}

// { quips, lines }: extra line keys and their words, to add to a local's own.
export function localLinesOn(personKey, key) {
  const said = { quips: [], lines: {} };
  if (key < WEB_SINCE) return said;
  const [, districtId] = personKey.split(":");
  const roster = rosterOn(key);
  const fill = WORDS.fill;
  const add = (name, list, vars, salt = name) => {
    const options = itemsOn(list, key);
    if (!options.length) return;
    said.quips.push(name);
    said.lines[name] = capitalSentences(fill(options[hashString(`${personKey}|${salt}`) % options.length], vars));
  };
  const rivalry = provinceRivalriesOn(key).find(({ relation }) => relation.a === districtId || relation.b === districtId);
  if (rivalry && WORDS.RELATION_SUBJECTS[rivalry.relation.subject]) {
    const other = rivalry.relation.a === districtId ? rivalry.b : rivalry.a;
    add("webRelation", RELATION_TALK, { province: other.short, subject: WORDS.RELATION_SUBJECTS[rivalry.relation.subject] });
  }
  const [spat] = spatsOn(key);
  if (spat?.b === districtId) add("webSpat", SPAT_LOCAL, { subject: WORDS.SPAT_SUBJECTS[spat.subject] });
  const [feud] = districtFeudsOn(districtId, key);
  if (feud && (feud.a === personKey || feud.b === personKey)) {
    const rival = localName(feud.a === personKey ? feud.b : feud.a, roster);
    if (rival) add("webFeud", LOCAL_FEUD, { rival, subject: WORDS.DISTRICT_FEUD_SUBJECTS[feud.subject] });
  }
  const ties = tiesOf(personKey, key);
  const golfTie = ties.find((tie) => tie.kind === "golf-rival" && tie.track === "rival");
  const golfOther = golfTie && nameOf(otherEnd(golfTie, personKey), key, roster);
  if (golfOther) {
    const week = golfWeek(golfTie, key, WORDS);
    const won = golfTie.a === personKey ? week.won : !week.won;
    add("webGolf", won ? GOLF_WON : GOLF_LOST, { other: golfOther, strokes: week.strokes, hole: week.hole });
  }
  for (const tie of ties) {
    const change = recentChange(tie, key, NEWS_DAYS);
    const other = change && nameOf(otherEnd(tie, personKey), key, roster);
    if (other) {
      add("webNews", TIE_NEWS[change.step], { other });
      break;
    }
  }
  return said;
}
