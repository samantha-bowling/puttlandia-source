// The hole card (docs/cinema.md, moment 10): the small line over a hole's name as it opens, by mode. A TV-style
// lower-third on a hole without a fly-over; on a shaped hole the same line sits in the fly-over's own card (owner,
// 2026-11-27: never a second card). Returns the line, or null for a hole that has no card (the entry hole, which
// teaches; a championship, whose entrance is its card).
import { formatDate } from "@/lib/clock";
import { ACT_NUMERALS } from "@/lib/first-round";
import { t, tf } from "@/lib/i18n";

// `roundAct` is 2 or 3 when the hole is played as an act of a newcomer's first round (src/lib/first-round.js): the
// card then names the act, as the drive card before it did, rather than the hole's place in its province (sweep of
// 2026-11-29: "Hole 3" straight after "Act II" read as a mistake).
export function holeCardEyebrow({ mode, hole, weeklyAct = 1, dateKey = null, roundAct = null, lang }) {
  if (!hole || mode === "entry" || hole.world?.boss) return null;
  if (mode === "world" && ACT_NUMERALS[roundAct]) return tf("firstRoundEyebrow", lang, { act: ACT_NUMERALS[roundAct] });
  if (mode === "world" && hole.world) {
    return hole.world.number > 0 ? tf("holeCardWorld", lang, { province: hole.world.provinceName, n: hole.world.number }) : hole.world.provinceName || null;
  }
  if (mode === "daily") {
    const date = dateKey ? new Date(`${dateKey}T00:00:00Z`) : null;
    const day = date && !Number.isNaN(date.getTime()) ? formatDate(date, { weekday: "long" }) : "";
    return day ? tf("holeCardDaily", lang, { day }) : t("modeDaily", lang);
  }
  if (mode === "weekly") return tf("holeCardWeekly", lang, { n: weeklyAct });
  const plain = { remix: "holeCardRemix", quick: "holeCardQuick", duel: "holeCardDuel", custom: "holeCardCustom", draft: "holeCardCustom", testpack: "holeCardTestpack" }[mode];
  return plain ? t(plain, lang) : null;
}

// Whether the opening card is the lower-third: a hole with no fly-over (not shaped) and with an eyebrow.
export function showsLowerThird({ mode, hole, shaped, eyebrow }) {
  return Boolean(eyebrow) && !shaped && mode !== "entry" && !hole?.world?.boss;
}
