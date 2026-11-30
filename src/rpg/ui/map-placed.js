// The layer's things on the map's waters (the map's `errands.place`, src/routes/world.jsx), from more than one source:
// the map takes one list, so each source's list is kept here and the map is handed them all together (fishing's boards
// and rods, milestone 8's course on the Duckway). PURE apart from calling `errands.place`.

const bySource = new WeakMap(); // errands -> Map(source -> list)

export function placeOnMap(errands, source, list) {
  if (!errands?.place || !source) return;
  let lists = bySource.get(errands);
  if (!lists) {
    lists = new Map();
    bySource.set(errands, lists);
  }
  if (list?.length) lists.set(source, list.map((entry) => ({ ...entry, source: entry.source || source })));
  else lists.delete(source);
  errands.place([...lists.values()].flat());
}
