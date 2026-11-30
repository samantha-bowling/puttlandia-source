import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { usePad } from "@/lib/use-pad";
import { useSettings } from "@/lib/settings";

// Button prompts for a controller (owner, 2026-11-24), shown only while one is what the player is using (usePad):
// an ink chip on paper, the same for every kind of controller, reading as the button in hand. Buttons are named by
// where they sit on the standard layout (src/game/gamepad.js BUTTON): "a" is the bottom face button, which is A on
// an Xbox controller, a cross on a PlayStation one and B on a Switch one.
const FACES = {
  xbox: { a: "A", b: "B", x: "X", y: "Y", view: "View", start: "Menu", lb: "LB", rb: "RB", lt: "LT", rt: "RT", ls: "LS", rs: "RS" },
  playstation: { a: "cross", b: "circle", x: "square", y: "triangle", view: "Create", start: "Options", lb: "L1", rb: "R1", lt: "L2", rt: "R2", ls: "L", rs: "R" },
  switch: { a: "B", b: "A", x: "Y", y: "X", view: "−", start: "+", lb: "L", rb: "R", lt: "ZL", rt: "ZR", ls: "LS", rs: "RS" },
};
// Spoken names, for the chips' labels (a screen reader says "cross", not nothing).
const SHAPES = {
  cross: <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  circle: <circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  square: <rect x="2.4" y="2.4" width="7.2" height="7.2" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  triangle: <path d="M6 2.2L10 9.3H2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />,
};
// The round chips are the face buttons; sticks, shoulders and the small buttons are rounded squares.
const ROUND = new Set(["a", "b", "x", "y"]);

export function padFace(button, family = "xbox") {
  return (FACES[family] || FACES.xbox)[button] || button.toUpperCase();
}

export function PadGlyph({ button, family = "xbox", className }) {
  const face = padFace(button, family);
  const shape = SHAPES[face];
  return (
    <span
      role="img"
      aria-label={face}
      className={cn(
        "inline-flex h-[22px] min-w-[22px] shrink-0 items-center justify-center bg-ink px-1.5 align-middle font-display text-fine font-bold leading-none text-paper",
        ROUND.has(button) ? "rounded-full" : "rounded-md",
        className
      )}
    >
      {shape ? (
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
          {shape}
        </svg>
      ) : (
        face
      )}
    </span>
  );
}

// A line of prompts: [[button, string key], ...], each a chip and its word, in the player's language.
export function PadPrompts({ items, lang, family, className }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1", className)}>
      {items.map(([button, key]) => (
        <span key={button + key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <PadGlyph button={button} family={family} />
          {t(key, lang)}
        </span>
      ))}
    </span>
  );
}

// The foot of a dialog while a controller is in use: "A Select · B Back", as console menus have it. Nothing otherwise.
// `tone` "paper": light words, for a legend under a dialog's own surface, on the dimmed scene.
export function PadLegend({ lang: given, tone = "dim", className }) {
  const pad = usePad();
  const { lang: chosen } = useSettings();
  const lang = given || chosen || "en";
  if (!pad.active) return null;
  return (
    <p aria-hidden="true" className={cn("flex justify-center text-note font-bold", tone === "paper" ? "text-paper" : "text-dim", className)}>
      <PadPrompts
        items={[
          ["a", "padSelect"],
          ["b", "back"],
        ]}
        lang={lang}
        family={pad.family}
      />
    </p>
  );
}
