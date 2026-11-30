// "Things here" (milestone 5 final review, M5F-04 and B-01): a keyboard and screen-reader way to the things layers
// stand out in a scene (src/lib/placed.js), which are otherwise only tapped on the 3D picture. The list names each
// tappable thing in the place, nearest the citizen first, and choosing one does what a finger's tap does. PURE.

// Each source's things, in words: `name` and `act` are string keys, `args` the name's arguments. `false`: not listed,
// because another thing of the same source does the same when tapped (one row each). A thing whose words are not known
// here is listed as "something to look at" rather than left out, so a new layer is never unreachable.
// `of` turns a key into words for the arguments that are themselves names (a gnome's, a person's, a water's).
export function thingWords(entry, of) {
  const id = String(entry?.id || "");
  switch (entry?.source) {
    case "rpg-gnomes":
      return { name: "thingsGnome", args: { name: of.gnome(id) }, act: "thingsActCount" };
    case "rpg-fishing":
      return id.startsWith("board:") ? { name: "thingsFishBoard", args: { water: of.water(`${entry.place}:${id.slice(6)}`) }, act: "thingsActFish" } : null;
    case "ministry-rides":
      if (id === "sign") return { name: "thingsRank", act: "thingsActLook" };
      if (id === "plate") return { name: "thingsLogBook", act: "thingsActRead" };
      // The fare waiting by the sign opens the rank too: the sign alone is listed.
      if (id.startsWith("fare:")) return false;
      return null;
    case "ministry-show":
      // The table and each judge open the programme: the table alone is listed.
      if (id === "table") return { name: "thingsShowTable", act: "thingsActRead" };
      if (id.startsWith("judge:")) return false;
      if (id === "mine") return { name: "thingsShowMine", act: "thingsActLook" };
      if (id.startsWith("rival:")) return { name: "thingsShowRival", args: { name: of.person(id.slice(6)) }, act: "thingsActLook" };
      return null;
    case "ministry-champions":
      return { name: "thingsChampion", args: { name: of.champion(id.replace(/@loop$/, "")) }, act: "thingsActTalk" };
    case "rpg-peregrine":
      // The bicycle, the lantern and the letterbox all open his card: one row.
      return id === "pere-rocket" ? { name: "thingsPeregrine", act: "thingsActLook" } : false;
    case "ministry-spot-scenes":
    case "custom-signs-dairy":
    case "custom-signs-canton":
      return { name: "thingsSign", act: "thingsActRead" };
    default:
      return null;
  }
}
export const SOMETHING = Object.freeze({ name: "thingsSomething", act: "thingsActLook" });

// The tappable things in `place`, nearest `here` first (`at(entry)` gives { x, z } or null), each with its words.
export function thingsIn(list, place, { here = null, at = () => null, of }) {
  const distance = (entry) => {
    const point = here && at(entry);
    return point ? Math.hypot(point.x - here.x, point.z - here.z) : Infinity;
  };
  return (list || [])
    .filter((entry) => entry.tap && entry.place === place)
    .map((entry) => ({ entry, words: thingWords(entry, of) ?? SOMETHING, far: distance(entry) }))
    .filter(({ words }) => words)
    .sort((a, b) => a.far - b.far || (a.entry.source < b.entry.source ? -1 : a.entry.source > b.entry.source ? 1 : 0) || (a.entry.id < b.entry.id ? -1 : 1))
    .map(({ entry, words }) => ({ key: `${entry.source}:${entry.id}`, source: entry.source, id: entry.id, ...words }));
}
