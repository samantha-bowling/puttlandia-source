import ModelPicture from "@/components/game/shop/ModelPicture";
import { SURPRISE_FACES } from "@/components/game/shop/HomeCounter";
import { grownPreview, homePreview, packetPreview } from "@/game/home-preview";
import { cn } from "@/lib/utils";

// A Home & Garden piece's picture on the desk (phase 4): the real model in the look it sells in, drawn by the counter's
// one shared renderer (ModelPicture), never a WebGL context per tile. A furnishing in its colourway or tint, a seed grown
// and ripe, an accessory as its wear model (its two colours until it arrives), the Ministry Surprise as its sealed packet. `plant` (with `colorway`) draws
// a plant on its own, for the rack, the Surprise's pool and the festival's Odd Seeds. Decorative: the caller names it.
export default function HomePicture({ piece = null, plant = null, colorway, className }) {
  const view = plant ? grownPreview(plant, colorway) : homePreview(piece);
  const tint = piece?.color || null;
  if (piece?.surprise) {
    const packet = { ...packetPreview({ kind: "seed", surprise: true }), faces: SURPRISE_FACES };
    const drawn = (
      <span className="absolute inset-[12%] flex -rotate-6 items-center justify-center rounded-xl bg-ink text-gold">
        <span className="font-display text-name font-bold leading-none">?</span>
      </span>
    );
    return <ModelPicture spec={packet} className={cn("relative", className)} fallback={drawn} />;
  }
  if (view?.kind === "accessory") {
    const swatch = (
      <span className="flex h-3/5 w-3/5 -rotate-6 overflow-hidden rounded-xl shadow-lip">
        {view.colors.map((colour, i) => (
          <span key={`${colour}-${i}`} className="h-full flex-1" style={{ background: colour }} />
        ))}
      </span>
    );
    if (!view.asset) return <span aria-hidden="true" className={cn("relative flex items-center justify-center", className)}>{swatch}</span>;
    return <ModelPicture spec={{ asset: view.asset, params: view.params }} className={cn("relative", className)} fallback={<span className="absolute inset-0 flex items-center justify-center">{swatch}</span>} />;
  }
  const standIn = <span className="absolute inset-[20%] rounded-[40%] bg-tint-mint" style={tint ? { background: tint } : undefined} />;
  if (view?.kind !== "model") return <span aria-hidden="true" className={cn("relative block", className)}>{standIn}</span>;
  return <ModelPicture spec={{ asset: view.asset, params: view.params, surface: view.surface }} className={cn("relative", className)} fallback={standIn} />;
}
