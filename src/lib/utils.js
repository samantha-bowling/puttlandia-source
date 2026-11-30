import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { FONT_SIZE, LAYER, RADIUS } from "@/design/tokens";

// Without this, `cn` cannot tell that `text-note` is a size and would drop it (or a colour beside it).
const twMerge = extendTailwindMerge({
  extend: {
    // The token names belong to the same groups as Tailwind's own: every corner (rounded, rounded-t, rounded-tl...) and
    // every font size.
    theme: { radius: Object.keys(RADIUS), text: Object.keys(FONT_SIZE) },
    classGroups: {
      "font-size": [{ text: Object.keys(FONT_SIZE) }],
      z: [{ z: Object.keys(LAYER) }],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
