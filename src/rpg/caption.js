import { hashString } from "@/game/rng";

// What a garden postcard says (docs/home.md 4.3): dealt, like the Gazette's lines, from the garden at the moment the
// picture is taken, never typed. The one thing most worth saying wins: a visitor in the picture, then something grown
// enormous, then the weather, then the hour. Which of a few lines is picked from the moment, so two pictures taken a
// minute apart can read differently but the same picture always reads the same.
//
// moment = { phase: "dawn" | "day" | "golden" | "dusk" | "night", weather: a weather kind, visitor: a name or null,
//            enormous: a plant id or null, seed: anything unique to the picture (its time) }
// Returns { title, caption, short, vars }: string keys (src/lib/strings.js) and what fills them.

const LINES = 3;
const WEATHERS = { showers: "rain", downpour: "rain", fog: "fog", snow: "snow" };
const PHASES = ["dawn", "day", "golden", "dusk", "night"];

export function captionFor({ phase = "day", weather = "fair", visitor = null, enormous = null, seed = "" } = {}) {
  const at = PHASES.includes(phase) ? phase : "day";
  const sky = WEATHERS[weather] || null;
  const subject = visitor ? "visitor" : enormous ? "enormous" : sky || at;
  const n = 1 + (hashString(`${seed}|${subject}`) % LINES);
  return {
    title: `photoTitle_${at}`,
    caption: `photoCaption_${subject}_${n}`,
    // The postcard's name in the passport: the hour, or the weather when it is something.
    short: `photoShort_${sky || at}`,
    vars: { name: visitor || "", plant: enormous || "" },
  };
}
