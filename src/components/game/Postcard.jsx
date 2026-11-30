import { useEffect, useState } from "react";
import { Link as LinkIcon, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { Modal, Spinner } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { composePostcard, sendPostcard } from "@/lib/postcard";

// The ace postcard (src/lib/postcard.js): the picture of the parade, framed, sent with the hole's challenge
// link at one stroke. Opened from the result sheet after a hole in one. A hole that cannot travel in a link
// (a world hole, the entry hole) sends the game's own address and says nothing about a score to beat.
// `champion`: the finish a championship was won with; the card then boasts of that instead of an ace.
export default function Postcard({ open, onOpenChange, photo, hole, par, name, url, lang, champion = null }) {
  const link = url || (typeof window !== "undefined" ? window.location.origin : "");
  const messageKey = champion ? "postcardChampion" : url ? "postcardMessage" : "postcardMessagePlain";
  const [card, setCard] = useState(null);
  const [preview, setPreview] = useState(null);

  // A new picture (another ace, after "Play again") makes a new card.
  useEffect(() => {
    setCard(null);
    setPreview(null);
  }, [photo]);

  useEffect(() => {
    if (!open || card) return undefined;
    let active = true;
    composePostcard(photo, {
      greeting: t("postcardGreeting", lang),
      message: tf(messageKey, lang, { hole, par, finish: champion ? t(`worldFinish${champion === "holo" ? "Holo" : champion === "gold" ? "Gold" : "Silver"}`, lang).toLowerCase() : "" }),
      signature: name || "",
      stampWord: t(champion ? "championStampWord" : "aceStampWord", lang),
      stampLine: t("postcardStampLine", lang),
    })
      .then((blob) => {
        if (!active || !blob) return;
        setCard(blob);
        setPreview(URL.createObjectURL(blob));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, card, photo, hole, par, name, lang, messageKey, champion]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const share = async () => {
    const outcome = await sendPostcard(card, { title: t("postcardGreeting", lang), text: tf(messageKey, lang, { hole, par, finish: "" }), url: link });
    if (outcome === "saved") toast(t("postcardSaved", lang));
    else if (outcome === "failed") {
      navigator.clipboard?.writeText(link).catch(() => {});
      toast(t("postcardFailed", lang));
    }
  };

  const copy = () => {
    navigator.clipboard?.writeText(link).catch(() => {});
    toast(t("resultCopied", lang));
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} icon={Mail} tint="bg-tint-sky" eyebrow={t("postcardEyebrow", lang)} title={t("postcardTitle", lang)} subtitle={t("postcardSub", lang)} compact>
      <div className="flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-control bg-white shadow-lip">
        {preview ? (
          <img src={preview} alt={tf("postcardAlt", lang, { hole })} className="h-full w-full object-cover" />
        ) : (
          <Spinner label={t("postcardMaking", lang)} />
        )}
      </div>
      <button type="button" data-autofocus disabled={!card} onClick={share} className="btn btn-primary mb-1.5 gap-2.5">
        <Send aria-hidden="true" size={22} strokeWidth={2.6} />
        {t("postcardShare", lang)}
      </button>
      <button type="button" onClick={copy} className="btn btn-secondary mb-1 gap-2">
        <LinkIcon aria-hidden="true" size={20} strokeWidth={2.6} />
        {t("postcardCopy", lang)}
      </button>
      <button type="button" onClick={() => onOpenChange(false)} className="btn btn-quiet">
        {t("close", lang)}
      </button>
    </Modal>
  );
}
