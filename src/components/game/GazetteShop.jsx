import { FrontPage } from "@/components/game/gazette/paper";
import { t } from "@/lib/i18n";

// The Gazette's front page for the Pro Shop's first week (src/lib/shop-news.js). The Ministry's voice: the joke is
// the missing hammer.
export default function GazetteShop({ lang }) {
  return (
    <FrontPage testId="gazette-shop" banner={t("gazetteShopBanner", lang)} tone="ink" headline={t("gazetteShopHead", lang)}>
      {t("gazetteShopSub", lang)}
    </FrontPage>
  );
}
