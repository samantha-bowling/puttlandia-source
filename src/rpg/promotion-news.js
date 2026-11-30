// The town's side of a Commission (the owner's promotion fanfare, 2026-11-17; docs/design/m4-volume-one.md 9): the
// Gazette's Court Circular in the player's own copy, and townsfolk greeting the new title in their first line of the
// day, the day after it is filed and the day after that (NEWS_DAYS). Worked out, never stored.
import { hashString } from "@/game/rng";
import { t, tf } from "@/lib/i18n";
import { townHouseholds, townPeople, townResidents } from "@/people/registry";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { hasHome } from "@/rpg/home";
import { GREETINGS, circularKey, commissionNews, shortKey } from "@/rpg/promotion";
import { coolOnes } from "@/rpg/regard";
import { titleOf } from "@/rpg/titles";

// The title's full words, as the passport prints them.
export function titleWords(grade, lang) {
  const title = titleOf(grade);
  return title.term ? tf("gradeTerm", lang, { title: t(title.key, lang), n: title.term }) : t(title.key, lang);
}

// The Court Circular for today's paper, as a Gazette notice (src/lib/gazette-notices.js, kind "circular"), or none.
// `name`: the player's name as the paper prints it; with none, no notice (the Circular names whom it appoints).
export function circularNotices(state, { day, name, lang = "en" }) {
  const news = commissionNews(state, day, dayNumber);
  if (!news || !name) return [];
  return [
    {
      id: `circular:${news.grade}`,
      kind: "circular",
      head: t("promoCircularHead", lang),
      office: t("promoOffice", lang),
      text: tf("promoCircularBody", lang, { name, of: t(hasHome(state) ? "promoCircularOfHome" : "promoCircularOfTown", lang), title: titleWords(news.grade, lang) }),
      aside: t(circularKey(news.grade), lang),
    },
  ];
}

// Everyone in Puttington who may greet the player today.
function townsfolk(day) {
  let residents = [];
  try {
    residents = townResidents(day);
  } catch {
    residents = [];
  }
  return [...townPeople(), ...townHouseholds(), ...residents].map((person) => person.key);
}

// The greetings as offers (src/dialogue/offers.js): one for each townsperson not yet talked to today, never by someone
// cool with the player (their curt line stands). Each person greets the same way both days. Marked `low`, so a quest's
// line or a custom's waiting for that person is said first and the greeting after (milestone 4's review, M4-06: said
// first, it took the talk a quest step was waiting for).
export function greetingOffers(state, day, lang = "en") {
  const news = commissionNews(state, day, dayNumber);
  if (!news || !state?.ledger) return [];
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  const cool = new Set(coolOnes(state.ledger, { day }).map((entry) => entry.person));
  const short = t(shortKey(news.grade), lang);
  const out = [];
  for (const person of townsfolk(day)) {
    if (cool.has(person)) continue;
    const talked = recentDays(state.ledger, "town.talked", person).some((entry) => entry.day === today && entry.count > 0);
    if (talked) continue;
    const n = 1 + (hashString(`promo|greet|${news.grade}|${person}`) % GREETINGS);
    out.push({ id: `promo-greet:${news.grade}:${person}:${day}`, to: person, low: true, text: tf(`promoGreet${n}`, lang, { title: short }) });
  }
  return out;
}
