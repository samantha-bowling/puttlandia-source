import { t, tf } from "@/lib/i18n";

// A party's blocks in words, for the first-ace choice and the shop ("Stars and bubbles, twinkling, over a beam of
// light."). `party` is a piece's stored blocks ({ shapes, motion, extra }); null for anything else.
const SHAPE = { paper: "partyShapePaper", feather: "partyShapeFeather", ribbon: "partyShapeRibbon", star: "partyShapeStar", bubble: "partyShapeBubble" };
const MOTION = { pop: "partyMotionPop", drift: "partyMotionDrift", rise: "partyMotionRise", shoot: "partyMotionShoot", twinkle: "partyMotionTwinkle" };
const EXTRA = { beam: "partyExtraBeam", ring: "partyExtraRing", fountain: "partyExtraFountain" };

export function partyRecipe(party, lang) {
  if (!party || !Array.isArray(party.shapes) || !party.shapes.length || !MOTION[party.motion] || !party.shapes.every((shape) => SHAPE[shape])) return null;
  const words = party.shapes.map((shape) => t(SHAPE[shape], lang));
  const joined = words.length > 1 ? tf("partyAnd", lang, { a: words[0], b: words[1] }) : words[0];
  const shapes = joined.charAt(0).toUpperCase() + joined.slice(1);
  const motion = t(MOTION[party.motion], lang);
  return EXTRA[party.extra] ? tf("partyRecipeExtra", lang, { shapes, motion, extra: t(EXTRA[party.extra], lang) }) : tf("partyRecipe", lang, { shapes, motion });
}
