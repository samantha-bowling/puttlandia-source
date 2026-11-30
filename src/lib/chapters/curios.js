// The curios that stand in the cabinet of curiosities (docs/design/m7-compendium.md B19; the canvas, row "Keepsakes from
// the compendium"): each almanac keepsake (ALMANAC[theme].keepsakes, by position) is shown as one of a few small
// objects, built by the owner's curio kit (docs/model-brief-cabinet-frame-curios.md) and stood in by primitives until
// it lands. Append only, like the almanac it follows: a keepsake added to a theme gets its curio here at the same
// position. PURE.

export const CURIO_KINDS = Object.freeze(["glove", "shell", "stone", "acorn", "jar", "card", "packet", "token", "ribbon", "stick", "spoon", "spool", "lantern", "cone"]);

export const CURIO_OF = Object.freeze({
  general: Object.freeze(["glove", "stick"]), // a spare glove; a pencil stub
  seaside: Object.freeze(["shell", "card"]), // a shell; a tide table
  woodland: Object.freeze(["stick", "acorn"]), // a toasting stick; an acorn
  sweets: Object.freeze(["jar", "token"]), // a flavour's name in a jar; a sprinkle
  farm: Object.freeze(["ribbon", "packet"]), // a rosette for second place; a seed packet
  frost: Object.freeze(["glove", "token"]), // an odd mitten; a snowman's button
  desert: Object.freeze(["card", "stone"]), // a farewell card; a pebble
  night: Object.freeze(["lantern", "card"]), // a small lantern; a chalked star's name
  city: Object.freeze(["card", "cone"]), // a clipped ticket; a small traffic cone
  sky: Object.freeze(["spool", "card"]), // kite string; a cloud's name
  sport: Object.freeze(["ribbon", "spoon"]), // a ribbon for taking part; a spoon from the egg race
  volcano: Object.freeze(["stone", "glove"]), // a warm stone; an oven glove
  garden: Object.freeze(["packet", "card"]), // a seed packet; a rose's name
  space: Object.freeze(["token", "stone"]), // a mission patch; a small rock
  castle: Object.freeze(["ribbon", "spool"]), // a flag's ribbon; a tapestry thread
});

// The curio for a theme's keepsake at `position`: a card when nothing is listed (never a gap on the shelf).
export function curioOf(theme, position) {
  return CURIO_OF[theme]?.[position] || "card";
}
