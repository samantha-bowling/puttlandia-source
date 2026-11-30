import { useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/game/ui";
import LiveParty from "@/components/game/shop/LiveParty";
import { PartySwatch } from "@/components/game/shop/Swatch";
import { partyRecipe } from "@/components/game/shop/party-words";
import { FIRST_ACE_PARTIES } from "@/economy/collections";
import { cosmeticById } from "@/lib/cosmetics";
import { chooseFirstAce, markFirstAceOffered } from "@/lib/first-ace";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The first ace's choice (docs/economy.md, section 15.3; the mockup "First ace: choose an Ace Party"): one of the three
// Standard Issue Ace Parties, seen playing, then "This one" (it is the player's and on) or "Decide later, in the
// wardrobe" (the wardrobe's Ace parties tab keeps the choice waiting). Shown after the result of the first hole in one,
// the first time the wardrobe or the Pro Shop is opened after stage 2 opens with an ace already played, and from the
// wardrobe. Opening it at all marks it offered on this device, so it is never put in front of the player twice unasked.
// `owned`: the ids the player already holds (redeemed at the Pro Shop), which are not offered.
export default function FirstAcePick({ open, onClose, owned = [], lang }) {
  const options = FIRST_ACE_PARTIES.filter((id) => !owned.includes(id)).map((id) => cosmeticById(id)).filter(Boolean);
  const [picked, setPicked] = useState(options[0]?.id || null);
  const chosen = options.find((piece) => piece.id === picked) || options[0];
  if (!chosen) return null;

  const close = () => {
    markFirstAceOffered();
    onClose?.();
  };
  const take = () => {
    markFirstAceOffered();
    if (chooseFirstAce(chosen.id)) toast(tf("firstAceDone", lang, { name: chosen.name }));
    onClose?.(chosen.id);
  };

  return (
    <Modal open={open} onOpenChange={(next) => !next && close()} eyebrow={t("firstAceEyebrow", lang)} title={t("firstAceTitle", lang)} subtitle={t("firstAceBody", lang)}>
      <div className="flex justify-center">
        <LiveParty item={chosen} size={150} />
      </div>
      <div className="flex flex-col gap-2">
        {options.map((piece) => {
          const on = piece.id === chosen.id;
          const recipe = partyRecipe(piece.party, lang) || "";
          return (
            <button
              key={piece.id}
              type="button"
              aria-pressed={on}
              aria-label={tf("firstAceOption", lang, { name: piece.name, recipe })}
              onClick={() => setPicked(piece.id)}
              className={cn("flex min-h-[56px] items-center gap-3 rounded-tile border-[3px] bg-white px-3 py-2 text-left", on ? "border-ink" : "border-transparent shadow-lip")}
            >
              <PartySwatch item={piece} size={40} />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-read font-extrabold">{piece.name}</span>
                <span className="text-note font-bold text-dim">{recipe}</span>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-primary" onClick={take}>
        {t("firstAcePick", lang)}
      </button>
      <button type="button" className="btn btn-secondary" onClick={close}>
        {t("firstAceLater", lang)}
      </button>
    </Modal>
  );
}
