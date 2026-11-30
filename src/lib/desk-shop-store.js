// The owner's shop deals waiting on the desk, kept on the owner's device (docs/economy.md, section 11.7): one desk-only
// key, registered in src/lib/device-stores.js. Nothing here is a player's, nothing goes to the database, and nothing read
// back is trusted: the Outbox checks every piece again (src/economy/desk-shop.js, entryProblems).
//
//   { [month]: { month, theme, round, again: { [slot]: n }, items: [...], short: [slot], status } }
//   status: "waiting" (dealt and shown), "approved" (in the Outbox until the code holds it) or "held"

export const DESK_SHOP_KEY = "puttlandia_desk_shop_v1";
const STATUSES = ["waiting", "approved", "held"];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// Only the shape; what each piece holds is checked where it is used.
function clean(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [month, entry] of Object.entries(raw)) {
    if (!MONTH.test(month) || !entry || typeof entry !== "object" || entry.month !== month || !Array.isArray(entry.items)) continue;
    out[month] = {
      month,
      theme: String(entry.theme || ""),
      round: Math.max(0, Math.floor(Number(entry.round)) || 0),
      again: entry.again && typeof entry.again === "object" && !Array.isArray(entry.again) ? entry.again : {},
      // Only pieces with an id and a return the panel can read; everything else about them is checked where used.
      items: entry.items.filter((p) => p && typeof p === "object" && typeof p.id === "string" && Array.isArray(p.returns) && typeof p.returns[0] === "string").slice(0, 16),
      short: Array.isArray(entry.short) ? entry.short.filter(Number.isInteger) : [],
      status: STATUSES.includes(entry.status) ? entry.status : "waiting",
    };
  }
  return out;
}

export function readDeskShop() {
  try {
    const text = window.localStorage.getItem(DESK_SHOP_KEY);
    return clean(text ? JSON.parse(text) : {});
  } catch {
    return {};
  }
}

export function writeDeskShop(store) {
  const next = clean(store);
  try {
    window.localStorage.setItem(DESK_SHOP_KEY, JSON.stringify(next));
  } catch {
    // Storage turned off: the deals last until the page closes.
  }
  return next;
}
