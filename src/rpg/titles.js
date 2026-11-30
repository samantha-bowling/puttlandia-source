// The Ministry's titles by grade (docs/rpg-design.md, Grade titles; Ministry voice, never cheeky). A grade between two
// titles keeps the lower one; past 30, every ten grades is another term as Minister of Putting.
export const GRADE_TITLES = Object.freeze([
  [1, "gradeTitle1"],
  [3, "gradeTitle3"],
  [5, "gradeTitle5"],
  [8, "gradeTitle8"],
  [10, "gradeTitle10"],
  [15, "gradeTitle15"],
  [20, "gradeTitle20"],
  [25, "gradeTitle25"],
  [30, "gradeTitle30"],
]);

// { key, term } for a grade: the title's words, and the term for a Minister (0 for none, 2 for "second term"...).
export function titleOf(grade) {
  const g = Math.max(1, Math.floor(Number(grade) || 1));
  let key = GRADE_TITLES[0][1];
  for (const [from, words] of GRADE_TITLES) if (g >= from) key = words;
  const term = g >= 40 ? 1 + Math.floor((g - 30) / 10) : 0;
  return { key, term };
}
