import { Link } from "@tanstack/react-router";
import { SHOP_OPENS, shopIsOpen } from "@/economy/config";
import { dayKey, formatDate } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { Business } from "./parts";
import { useWideScreen } from "@/design/desk";

// The Pro Shop: the ball the player is wearing (`wearing`, a cosmetic), and the way in to the prize counter (src/routes/
// shop.jsx) once the shop is open. Until then, a note that coins earned meanwhile will count, and the wardrobe.
export default function ProShop({ open, onClose, wearing, lang }) {
  const trading = shopIsOpen(dayKey());
  const wide = useWideScreen();
  // On a computer the ball the player is wearing, large, with its name.
  const object =
    wide && wearing ? (
      <div className="flex flex-col items-center gap-3">
        <span
          aria-hidden="true"
          className="h-44 w-44 rounded-full"
          style={{ background: wearing.color, boxShadow: `inset -14px -18px 0 ${wearing.emissive}, 0 18px 40px rgb(15 12 46 / 0.35)` }}
        />
        <span aria-hidden="true" className="-mt-1 h-5 w-36 rounded-[50%] bg-ink/40" />
        <span className="mt-2 text-fine font-extrabold uppercase tracking-[0.1em] text-white/80">{t("townProShopNow", lang)}</span>
        <span className="font-display text-page font-bold text-white">{wearing.name}</span>
      </div>
    ) : null;
  return (
    <Business
      id="proshop"
      open={open}
      onClose={onClose}
      lang={lang}
      sub={trading ? "townProShopOpen" : undefined}
      // Before it opens, the day it opens (mobile sweep polish).
      subText={trading ? null : tf("townProShopSubOn", lang, { date: formatDate(new Date(`${SHOP_OPENS}T12:00:00Z`), { day: "numeric", month: "long" }) })}
      object={object}
    >
      {wearing && !wide && (
        <div className="surface flex items-center gap-3 px-4 py-3">
          <span
            aria-hidden="true"
            className="h-9 w-9 shrink-0 rounded-full"
            style={{ background: wearing.color, boxShadow: `inset -3px -4px 0 ${wearing.emissive}, 0 0 0 1px rgb(var(--pl-ink) / 0.12)` }}
          />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("townProShopNow", lang)}</span>
            <span className="text-read font-extrabold">{wearing.name}</span>
          </span>
        </div>
      )}
      {trading ? (
        <Link to="/shop" data-autofocus className="btn btn-primary mb-1.5">
          {t("townProShopCounter", lang)}
        </Link>
      ) : (
        <>
          {/* Until the shop opens (docs/economy.md, decision 14): the coins counted so far will count then. */}
          <p className="rounded-card bg-tint-sand px-4 py-3 text-note font-bold leading-snug text-dim">{t("townProShopCoins", lang)}</p>
          <Link to="/passport" data-autofocus className="btn btn-primary mb-1.5">
            {t("townProShopGo", lang)}
          </Link>
        </>
      )}
    </Business>
  );
}
