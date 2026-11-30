// The chapter closes waiting to play (docs/cinema.md, moment 8; src/rpg/ui/ChapterClose.jsx), and which places have a
// host on screen to play them. PURE: plain arrays and maps, so the rules are checked without a browser.
//
// A close is { quest, place }. Several can wait (two chapters finishing together); each quest once, in the order they
// finished. A host plays only the closes for its own place; a close for anywhere else is not queued at all (announce
// opens its page straight away).

// Adds a close at the end, unless that chapter is already waiting.
export function enqueueClose(list, entry) {
  if (!entry || typeof entry.quest !== "string" || typeof entry.place !== "string") return list;
  if (list.some((e) => e.quest === entry.quest)) return list;
  return [...list, { quest: entry.quest, place: entry.place }];
}

// The first close for `place`, and the list without it: { entry, rest } (entry null when none waits there).
export function takeFor(list, place) {
  const i = list.findIndex((e) => e.place === place);
  if (i < 0) return { entry: null, rest: list };
  return { entry: list[i], rest: [...list.slice(0, i), ...list.slice(i + 1)] };
}

// Hosts on screen by place: a count each, since a screen may mount one briefly twice.
export function hostAdd(hosts, place) {
  const next = new Map(hosts);
  next.set(place, (next.get(place) || 0) + 1);
  return next;
}
export function hostRemove(hosts, place) {
  const next = new Map(hosts);
  const left = (next.get(place) || 0) - 1;
  if (left > 0) next.set(place, left);
  else next.delete(place);
  return next;
}
export const hostedAt = (hosts, place) => (hosts.get(place) || 0) > 0;
