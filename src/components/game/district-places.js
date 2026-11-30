import { Cake, Coffee, Gavel, Gift, Joystick, LifeBuoy, Milk, Music } from "lucide-react";

// The businesses of the walkable districts, as their signs and dialogs show them: an icon and its tint, by
// district, then building id (`buildings` in src/game/districts/<district>.js). Their names and lines are the
// building's `label` and `<label>Sub` in src/lib/strings.js.
export const DISTRICT_PLACES = {
  "pink-beak-atoll": {
    tribunal: { icon: Gavel, tint: "bg-tint-blush" },
    arcade: { icon: Joystick, tint: "bg-tint-lilac" },
    kiosk: { icon: Coffee, tint: "bg-tint-butter" },
    lookout: { icon: LifeBuoy, tint: "bg-tint-sky" },
  },
  "fondant-hills": {
    bandstand: { icon: Music, tint: "bg-tint-blush" },
    tearoom: { icon: Cake, tint: "bg-tint-butter" },
  },
  "windmill-canton": {
    stall: { icon: Gift, tint: "bg-tint-mint" },
  },
  "lunar-dairy": {
    milkbar: { icon: Milk, tint: "bg-tint-lilac" },
  },
};

// A generated district's business (src/game/district-generate.js).
const GENERATED_PLACES = { kiosk: { icon: Coffee, tint: "bg-tint-butter" } };

// A district made by hand after the founding four keeps the generated plan's kiosk (its id and its coffee cup), so it
// takes the generated plan's icon unless it has its own.
export function districtPlace(district, buildingId) {
  if (district.generated) return GENERATED_PLACES[buildingId] || null;
  return DISTRICT_PLACES[district.id]?.[buildingId] || GENERATED_PLACES[buildingId] || null;
}