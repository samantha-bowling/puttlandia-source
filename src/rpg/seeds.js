import { SEED_GIFT } from "@/game/home-layout";
import { createSeededRng } from "@/game/rng";
import { STANDING_STEPS } from "@/rpg/standing";

// Where seeds come from (owner, 2026-11-18; docs/home.md 5 and 7). PURE.
//
// The garden is a catalogue that grows the way the rest of the game does, without a new store:
//   - the Ministry's gift with the key (SEED_GIFT, src/game/home-layout.js);
//   - every plant picked gives its seed back (seedsLeft there), so a bed can always be planted again;
//   - the seed round: on the first of every month, two seeds of one plant from the season's pool, the same for
//     everyone, never the same plant twice in a season. Every round since the first is held, so a newcomer finds
//     the past rounds waiting;
//   - a founding province's oddity, three seeds, once the player is at Freedom there.
// Everything here is worked out from the date and the player's standing; nothing is stored.
//
// APPEND ONLY. The pools are eras, like the Chronicle's lists (src/chronicle/content.js): a season draws only from the
// entries whose era had begun by its first day, so past rounds never change. Add plants as a new era dated the first
// day of a season (1 March, 1 June, 1 September, 1 December); never edit an era that has begun, or every player's
// past rounds (and the seeds they hold) move. A test keeps the rounds dealt so far.

export const ROUNDS_FROM = "2026-12";
export const ROUND_SEEDS = 2;
export const ODDITY_SEEDS = 3;

const era = (since, items) => ({ since, items });

export const ROUND_POOLS = Object.freeze({
  winter: [era("2026-12-01", ["broccoli", "carrot", "turnip"])],
  spring: [era("2026-12-01", ["daisy", "dandelion", "clover"])],
  summer: [era("2026-12-01", ["chilli", "sunflower", "tomato", "strawberry"])],
  autumn: [era("2026-12-01", ["marrow", "pumpkin", "corn"])],
});

// A founding province's oddity, by province id. A monthly province's oddity comes with its pack, once packs carry one.
export const ODDITIES = Object.freeze({
  "pink-beak-atoll": "pinkcoral",
  "fondant-hills": "sugarcurrant",
  "windmill-canton": "millwheat",
  "lunar-dairy": "moonbonnet",
});

const MONTH = /^\d{4}-\d{2}$/;
const FREEDOM = STANDING_STEPS.indexOf("freedom");

export function seasonOf(month) {
  const m = Number(month.slice(5, 7));
  return m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
}

// A month's season, the month its season starts ("YYYY-MM") and how far into it the month is (0 to 2).
function seasonStart(month) {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const first = m === 12 ? 12 : m <= 2 ? 12 : m <= 5 ? 3 : m <= 8 ? 6 : 9;
  const year = m <= 2 ? y - 1 : y;
  return { start: `${year}-${String(first).padStart(2, "0")}`, at: (m - first + 12) % 12 };
}

// The plant a month's round brings, or null before the first round. Each season's pool is shuffled once (seeded by
// the season), and its months take the plants in turn.
export function roundOf(month) {
  if (!MONTH.test(month) || month < ROUNDS_FROM) return null;
  const { start, at } = seasonStart(month);
  const pool = [];
  for (const entry of ROUND_POOLS[seasonOf(month)]) if (entry.since <= `${start}-01`) pool.push(...entry.items);
  if (!pool.length) return null;
  const rng = createSeededRng(`seed-round|${start}`);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool[at % pool.length];
}

// Every month from the first round to `month`, in order.
export function roundMonths(month) {
  const out = [];
  if (!MONTH.test(month) || month < ROUNDS_FROM) return out;
  let [y, m] = ROUNDS_FROM.split("-").map(Number);
  for (let guard = 0; guard < 1200; guard++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > month) break;
    out.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

// The seeds a player holds before any are sown or saved: { plant: n }. `today` "YYYY-MM-DD"; `standing` the
// player's step index by province id (progressOf's `standing`).
export function seedsHeld({ today, standing = {} } = {}) {
  const out = { ...SEED_GIFT };
  const month = typeof today === "string" ? today.slice(0, 7) : "";
  for (const key of roundMonths(month)) {
    const plant = roundOf(key);
    if (plant) out[plant] = (out[plant] || 0) + ROUND_SEEDS;
  }
  for (const [province, plant] of Object.entries(ODDITIES)) if ((standing[province] ?? -1) >= FREEDOM) out[plant] = (out[plant] || 0) + ODDITY_SEEDS;
  return out;
}
