// The first look at a newly published Polyfork terrain: does it sound like it belongs in a fun, whimsical
// golf game? This is a filter of words, not a judge. It sorts new terrain for the person who decides (the
// surveyor's office, src/routes/surveyor.jsx) and says why; NOTHING joins the world on its say-so.
//
//   verdict   "likely_fit"      nothing in its name gives pause
//             "needs_a_look"    it borrows from a real culture, faith, place or occasion: fine or not depends
//                               on how it is done, which only a person looking at it can tell
//             "likely_misfit"   war, death, cruelty or vice: not what Puttlandia is for

const MISFIT = [
  [/\b(war|wwi+|ww[12]|world war|battle|battlefield|trench|bunker|military|army|soldier|infantry|artillery|bomb|blitz|invasion|siege|minefield|no man'?s land)\b/i, "war or the military"],
  [/\b(massacre|genocide|holocaust|slave|slavery|plantation|prison|gulag|execution|gallows|torture)\b/i, "real cruelty or atrocity"],
  [/\b(gore|blood|slaughter|corpse|morgue|crime scene|murder)\b/i, "gore or violent death"],
  [/\b(casino|gambling|brothel|strip club|drug|opium|meth)\b/i, "gambling, drugs or adult themes"],
  [/\b(disaster|wreckage|ruined city|nuclear|fallout|apocalypse|wasteland|plague|pandemic|refugee)\b/i, "disaster or human suffering"],
];

const LOOK = [
  [/\b(d[ií]a de (los )?muertos|day of the dead|ramadan|diwali|hanukkah|easter|christmas|passover|lunar new year|thanksgiving|halloween)\b/i, "a real holiday or observance"],
  [/\b(church|chapel|cathedral|temple|mosque|synagogue|shrine|monastery|pagoda|altar|sacred|holy|burial|cemetery|graveyard|tomb|crypt|mausoleum)\b/i, "a place of worship or burial"],
  [/\b(rapa nui|easter island|japan|japanese|china|chinese|india|indian|egypt|egyptian|maya|mayan|aztec|inca|viking|native|tribal|aboriginal|polynesia|hawai|chile|chilean|mexic|africa|arab|persia|tibet|korea|vietnam)\b/i, "a real culture or people"],
  [/\b(hospital|asylum|orphanage|school shooting|courtroom)\b/i, "a setting that may not read as playful"],
  [/\b(dungeon|haunted|horror|zombie|demon|hell|cult)\b/i, "horror, which is fine only when it is cartoon-spooky"],
];

export function screenTerrain({ id = "", title = "", kit = "", description = "" } = {}) {
  const text = [title, kit, description, String(id).replace(/-/g, " ")].join(" ");
  const misfit = MISFIT.filter(([pattern]) => pattern.test(text)).map(([, reason]) => reason);
  if (misfit.length) return { verdict: "likely_misfit", reasons: misfit };
  const look = LOOK.filter(([pattern]) => pattern.test(text)).map(([, reason]) => reason);
  if (look.length) return { verdict: "needs_a_look", reasons: look };
  return { verdict: "likely_fit", reasons: [] };
}

// Polyfork's catalogue answers in JSON; the exact wrapper has varied, so the list is looked for under the
// usual names. Returns [{ id, title, kit }] for anything that looks like a terrain.
export function terrainsFromCatalogue(payload) {
  const list = Array.isArray(payload) ? payload : payload?.assets || payload?.items || payload?.results || payload?.data || [];
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const entry of list) {
    const id = String(entry?.id || entry?.slug || "");
    if (!/^[a-z0-9-]{3,80}$/.test(id)) continue;
    const title = String(entry?.title || entry?.name || id).slice(0, 120);
    const kind = String(entry?.class || entry?.type || entry?.category || "").toLowerCase();
    if (kind ? kind !== "terrain" : !/terrain/i.test(title)) continue;
    const kit = typeof entry?.kit === "string" ? entry.kit : String(entry?.kit?.id || entry?.kit_id || "");
    out.push({ id, title, kit: kit.slice(0, 80) });
  }
  return out;
}
