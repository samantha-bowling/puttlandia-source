import { standInLook } from "@/game/citizens";
import { cn } from "@/lib/utils";

// A citizen's passport photo: the same little figure the town draws until the Polyfork model arrives
// (`standInLook` in src/game/citizens.js), flattened into a portrait. Used where a citizen is shown outside
// the 3D scene: the papers after the entry hole, and the passport chip on the main menu. Decorative: the
// caller says who it is in words.
const HEADWEAR = {
  cap: { top: "6%", height: "16%", width: "46%", radius: "999px 999px 4px 4px" },
  beanie: { top: "4%", height: "20%", width: "44%", radius: "999px 999px 6px 6px" },
  brim: { top: "10%", height: "8%", width: "64%", radius: "999px" },
  bob: { top: "6%", height: "30%", width: "50%", radius: "999px 999px 10px 10px" },
};

export default function CitizenPortrait({ id, className, backdrop = "bg-tint-blush" }) {
  const look = standInLook(id || "citizen");
  const hat = HEADWEAR[look.headwear];
  return (
    <span aria-hidden="true" className={cn("relative block overflow-hidden", backdrop, className)}>
      {hat && look.headwear === "bob" && (
        <span className="absolute left-1/2 -translate-x-1/2" style={{ top: hat.top, height: hat.height, width: hat.width, borderRadius: hat.radius, background: look.hat }} />
      )}
      <span className="absolute left-1/2 top-[14%] h-[30%] w-[34%] -translate-x-1/2 rounded-full" style={{ background: look.skin }} />
      {hat && look.headwear !== "bob" && (
        <span className="absolute left-1/2 -translate-x-1/2" style={{ top: hat.top, height: hat.height, width: hat.width, borderRadius: hat.radius, background: look.hat }} />
      )}
      <span className="absolute bottom-0 left-1/2 h-[42%] w-[64%] -translate-x-1/2 rounded-t-full" style={{ background: look.shirt }} />
    </span>
  );
}
