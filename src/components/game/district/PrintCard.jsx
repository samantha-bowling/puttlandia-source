import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// A district's print (docs/district-touches.md, item 3; the owner approved the mockups 2026-11-28): the sign on a door
// with no business behind it, painted on wood, or the landmark's plaque, brass on red cloth. Read, never said: no voice,
// no dialog. It sits over the scene above the thumb keys until the citizen walks on or it is tapped.
// `kind` "sign" or "plaque"; `text` the line, whose first sentence is its heading when it is written in capitals
// ("THE BARN. Cows inside..."); `onClose` puts it away. A live region, so a screen reader reads it as it appears; the
// button's own name is the words themselves.
export default function PrintCard({ kind, text, onClose, lang }) {
  const [heading, body] = splitHeading(text);
  const plaque = kind === "plaque";
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[132px] z-hud flex justify-center px-6 roomy:bottom-[120px]">
      <button
        type="button"
        onClick={onClose}
        data-testid={`district-${kind}`}
        className={cn("pointer-events-auto w-full max-w-[460px] animate-fade-in text-center", plaque ? "rounded-card bg-cloth p-2.5 shadow-[0_6px_0] shadow-cloth-lip" : "flex flex-col items-center")}
      >
        {plaque ? (
          <span className="relative block rounded-tile border-[3px] border-gilt-rule bg-gilt px-5 pb-4 pt-3.5 font-news text-manila-ink">
            <Rivets className="bg-gilt-rule" corners={4} />
            {heading && <span className="block text-head font-extrabold tracking-[0.08em]">{heading}</span>}
            {heading && <span aria-hidden="true" className="mx-auto my-2 block h-0.5 w-16 bg-gilt-rule" />}
            <span className="block text-label font-bold leading-snug">{body}</span>
          </span>
        ) : (
          <>
            <span aria-hidden="true" className="flex h-6 gap-[150px]">
              <span className="h-full w-[3px] bg-crate-lip" />
              <span className="h-full w-[3px] bg-crate-lip" />
            </span>
            <span className="relative block w-full rounded-tile bg-crate px-5 pb-4 pt-3 shadow-board-crate">
              <Rivets className="bg-crate-lip" corners={2} />
              <span className="block text-fine font-extrabold uppercase tracking-[0.16em] text-manila-ink">{t("printOnDoor", lang)}</span>
              {heading && <span className="mt-1 block font-display text-title font-bold leading-[1.05] text-paper [text-shadow:0_2px_0_theme(colors.crate.lip)]">{heading}</span>}
              <span className="mt-1.5 block text-read font-extrabold leading-snug text-manila-ink">{body}</span>
            </span>
          </>
        )}
        {/* Read out with the words (the region above announces them as they appear), then what a press does. */}
        <span className="sr-only">{t("printClose", lang)}</span>
      </button>
    </div>
  );
}

function Rivets({ className, corners }) {
  const at = corners === 4 ? ["left-2 top-2", "right-2 top-2", "bottom-2 left-2", "bottom-2 right-2"] : ["left-2.5 top-2.5", "right-2.5 top-2.5"];
  return at.map((spot) => <span key={spot} aria-hidden="true" className={cn("absolute h-2 w-2 rounded-full", spot, className)} />);
}

// "THE BARN. Cows inside." -> ["THE BARN", "Cows inside."]; a line with no capital heading -> [null, line]. PURE.
export function splitHeading(text) {
  const line = String(text || "");
  const stop = line.indexOf(". ");
  if (stop > 0) {
    const head = line.slice(0, stop);
    if (/[A-Z]/.test(head) && head === head.toUpperCase()) return [head, line.slice(stop + 2)];
  }
  return [null, line];
}
