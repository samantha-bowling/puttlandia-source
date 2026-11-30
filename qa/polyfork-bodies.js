// Surveying the knobs on the approved citizens' Polyfork bodies. A checking tool, not part of the game.
//
// The Chronicle's residents (docs/npc-engine.md) get their looks from these knobs, so before a body is used for
// a resident its schema is read here:
//   1. In a browser on https://polyfork.dev, paste `surveyBodies` in and run `await surveyBodies(ids)` with the
//      ids from CITIZEN_POOL (src/game/citizens.js).
//   2. It returns, per body, its non-colour knobs ([default, ...other options] for a choice, [default, min, max]
//      for a range) and its colour zones as "<material><default hex>": f fabric, l leather, m metal, r rubber,
//      s skin, h hair or fur, g glass.
//
// What the survey of 2026-11-06 found (all 51 bodies):
//   - No garment slots. A published body cannot swap clothes at runtime; variety comes from figure, age, build,
//     expression (on most), recolouring any zone, and per-body toggles and colourways (hat, gloves, satchel...).
//   - `age` offers kid and teen on most bodies. Residents are adults: the look deal only ever sets "adult" or
//     "old". Some bodies default to teen (porter, spectator) and the trainspotter offers only kid or teen.
//   - Skin, hair, brow, stubble and moustache are colour zones, not knobs: a skin tone is set on `skin` (and the
//     zones made of skin, such as `crease` and `mouth`, shaded to match); greying is set on the hair zones.
export async function surveyBodies(ids) {
  const kinds = { fabric: "f", leather: "l", metal: "m", rubber: "r", skin: "s", fur: "h", glass: "g" };
  const out = {};
  for (const id of ids) {
    const schema = await fetch(`/cdn/${id}-params.json`).then((r) => r.json());
    const knobs = {};
    const zones = {};
    for (const [name, knob] of Object.entries(schema.params || {})) {
      if (knob.type === "color") {
        const kind = schema.materials?.[name]?.kind;
        zones[name] = (kinds[kind] || (kind ? kind[0] : "?")) + knob.default.slice(1);
      } else if (knob.type === "choice") {
        knobs[name] = [knob.default, ...knob.options.filter((option) => option !== knob.default)];
      } else if (knob.type === "range" || knob.type === "number") {
        knobs[name] = [knob.default, knob.min, knob.max];
      } else {
        knobs[name] = [knob.default];
      }
    }
    out[id] = { knobs, zones };
  }
  return out;
}
