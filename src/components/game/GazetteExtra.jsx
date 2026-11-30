import { useEffect, useState } from "react";
import { shownTitle } from "@/lib/hole-titles";
import { aceHeadline } from "@/lib/ace";
import { acePhoto, onAcePhoto } from "@/lib/ace-photo";
import { writesAccount } from "@/lib/data-mode";
import { useAccount } from "@/lib/player-session";
import { FrontPage } from "@/components/game/gazette/paper";
import { t, tf } from "@/lib/i18n";

// The Gazette's front page after a hole in one (inside the newspaper, under its masthead): an Extra, a headline naming the player and the
// hole, the picture taken at the height of the parade, and a subhead. The Ministry's voice: dry, never cheeky.
// The picture is kept on the device where the ace happened (src/lib/ace-photo.js), and a signed-in player's other
// devices fetch a small copy from the account; until one arrives (or for a guest elsewhere) the Ministry's stamp stands
// in for it, with a line to say so. A copy arriving while the page is open replaces the stamp.
export default function GazetteExtra({ ace, name, lang }) {
  const [photo, setPhoto] = useState(null);
  const account = useAccount();
  const [looked, setLooked] = useState(false);

  useEffect(() => {
    let active = true;
    let url = null;
    const look = () =>
      acePhoto(ace.key).then((blob) => {
        if (!active) return;
        if (blob) {
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          setPhoto(url);
        }
        setLooked(true);
      });
    look();
    const stop = onAcePhoto((key) => {
      if (key === String(ace.key)) look();
    });
    return () => {
      active = false;
      stop();
      if (url) URL.revokeObjectURL(url);
    };
  }, [ace.key]);

  const hole = shownTitle(ace.title) || t("hallUntitled", lang);
  const words = aceHeadline(ace.key);

  return (
    <FrontPage
      testId="gazette-extra"
      banner={t("gazetteExtra", lang)}
      headline={tf(words.head, lang, { name: name || t("gazetteAnonymous", lang), hole })}
      figure={
        photo ? (
          <img src={photo} alt={tf("postcardAlt", lang, { hole })} className="aspect-[16/9] w-full bg-tint-sky object-cover sepia-[.15]" />
        ) : (
          <div aria-hidden="true" className="flex aspect-[16/9] w-full items-center justify-center bg-tint-sky">
            {looked && (
              <span className="flex h-[92px] w-[92px] -rotate-[11deg] items-center justify-center rounded-full border-[4px] border-pop bg-paper font-display text-page font-bold text-pop">
                {t("aceStampWord", lang)}
              </span>
            )}
          </div>
        )
      }
      caption={t(photo ? "gazettePhotoCaption" : noPhotoLine(account), lang)}
    >
      {t(words.sub, lang)}
    </FrontPage>
  );
}

// Why there is no picture, said truthfully for where the player stands: pictures only travel with an account, and only
// while the game is keeping accounts (src/lib/data-mode.js).
function noPhotoLine(account) {
  if (!writesAccount()) return "gazetteNoPhoto";
  return account?.userId ? "gazetteNoPhotoAccount" : "gazetteNoPhotoGuest";
}
