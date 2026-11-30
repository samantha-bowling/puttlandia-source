// Whether the Gazette leads with the Pro Shop's opening: the first week from SHOP_OPENS (UTC). PURE.
import { SHOP_OPENS } from "@/economy/config";

const FRONT_PAGE_DAYS = 7;

export function shopNews(now = new Date(), opens = SHOP_OPENS) {
  if (typeof opens !== "string") return false;
  const from = Date.parse(`${opens}T00:00:00Z`);
  const t = now.getTime();
  return t >= from && t < from + FRONT_PAGE_DAYS * 86400000;
}
