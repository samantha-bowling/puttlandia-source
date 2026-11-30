// When something opens: a car, a stamp, a frontier province, a championship. Pure: no storage, no React.
//
// A rule is data, and ruleStatus answers every rule the same way, against the numbers in playerStats
// (src/lib/player-stats.js). Rules today:
//   null                              open to everyone
//   { stars: 60 }                     a number from playerStats reaches 60 (any of its numbers)
//   { finished: "lunar-dairy" }       every hole in that province played out
//   { finished: ["<id>", "<id>"] }    every hole in each of those provinces played out (counted together)
//   { parred: ["<id>", "<id>"] }      every hole in each of those provinces made at par or better (any tier)
//   { provinceStars: ["<id>", 18] }   that province's own holes hold 36 stars
//   { welcomed: "<id>" }              the province was welcomed in its first month, at the Border Crossing
// More kinds of rule (another key that opens the same thing, papers, grades) are added here, not where the
// rule is read.

// `holesPerProvince` is how many holes a `finished` rule needs (src/lib/world.js POIS_PER_PROVINCE).
// The kind of a rule, for the words that go with its numbers: "finished", "parred", "provinceStars", "welcomed", or
// the playerStats number it counts ("stars", "plays", "balls"...). null for a rule open to everyone.
export function ruleKind(rule) {
  if (!rule) return null;
  for (const kind of ["finished", "parred", "provinceStars", "welcomed"]) if (kind in rule) return kind;
  return Object.keys(rule)[0] || null;
}

// Returns { open, have, need }: `have` never goes past `need`.
export function ruleStatus(rule, stats, { holesPerProvince = 3 } = {}) {
  if (!rule) return { open: true, have: 0, need: 0 };
  let have;
  let need;
  if ("finished" in rule || "parred" in rule) {
    const kind = "finished" in rule ? "finished" : "parred";
    const ids = Array.isArray(rule[kind]) ? rule[kind] : [rule[kind]];
    need = holesPerProvince * ids.length;
    have = ids.reduce((sum, id) => sum + Math.min(holesPerProvince, stats[kind]?.[id] || 0), 0);
  } else if ("provinceStars" in rule) {
    const [id, n] = rule.provinceStars;
    need = n;
    have = stats.provinceStars?.[id] || 0;
  } else if ("welcomed" in rule) {
    need = 1;
    have = (stats.welcomed || []).includes(rule.welcomed) ? 1 : 0;
  } else {
    const [key, n] = Object.entries(rule)[0];
    need = n;
    have = Number(stats[key]) || 0;
  }
  have = Math.min(need, have);
  return { open: have >= need, have, need };
}
