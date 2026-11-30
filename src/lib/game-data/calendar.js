// The calendar: which day, week, province theme, daily event and remix it is (all UTC), and the data each
// is picked from.
// No emoji in this file. Anything that needs a picture names an icon (see src/components/game/icons.jsx).

import { dayKey } from "@/lib/clock";

const DAY_MS = 86400000;

// Whole days since 1970-01-01 (a Thursday) for a moment, in UTC.
const dayNumberOf = (dateObj) => Math.floor(Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate()) / DAY_MS);

// The week a day is in, as the world counts weeks (ISO 8601): Monday to Sunday, every week seven days, and a week
// belongs to the year its Thursday falls in, so the days round New Year are part of a whole week like any others.
//   year, week   the week's own year and its number in it, 1 to 52 or 53 ("2026" and 53 for 1 January 2027)
//   index        weeks counted without a break since the Monday before 1970 began: what anything that takes turns
//                by the week counts by, so the turn never skips or repeats at New Year
//   monday       the day number (days since 1970-01-01) of the week's Monday
// Until 2026-11-10 a week was "seven days counted from 1 January": it began on whatever day the year did (Thursdays
// in 2026), and each year ended on a week one or two days long (planning doc engines-adversarial-review, A1).
export function weekOf(dateObj = new Date()) {
  const day = dayNumberOf(dateObj);
  const weekday = (((day + 3) % 7) + 7) % 7; // 0 Monday .. 6 Sunday
  const monday = day - weekday;
  const thursday = monday + 3;
  const year = new Date(thursday * DAY_MS).getUTCFullYear();
  const week = Math.floor((thursday - Math.floor(Date.UTC(year, 0, 1) / DAY_MS)) / 7) + 1;
  return { year, week, index: Math.floor((day + 3) / 7), monday };
}

// The Monday (a Date, 00:00 UTC) of week `week` of `year`, by the same count: 4 January is always in week 1.
export function mondayOfWeek(year, week) {
  const jan4 = Math.floor(Date.UTC(year, 0, 4) / DAY_MS);
  const monday = jan4 - ((((jan4 + 3) % 7) + 7) % 7);
  return new Date((monday + (week - 1) * 7) * DAY_MS);
}

// The day, the week, the week's province theme, the day's event and the day's remix (all UTC).
export function getDeterministicCalendar(dateObj = new Date()) {
  const dateKey = dayKey(dateObj);
  const dayOfWeek = dateObj.getUTCDay(); // 0 Sun .. 5 Fri .. 6 Sat
  const dailySeed = `DAILY-${dateKey}`;

  const { year, week: weekNumber, index: weekIndex } = weekOf(dateObj);
  const weeklySeed = `WEEKLY-${year}-W${String(weekNumber).padStart(2, "0")}`;

  // The provinces take the week in turn, and the remixes the day, counted without a break: a count that started
  // again each January gave the same province two weeks running, or the same remix two days running, at New Year.
  // (`turn` keeps the count inside the list for days before 1970 too, where a plain remainder is negative.)
  const turn = (count, list) => list[((count % list.length) + list.length) % list.length];
  const activeTheme = turn(weekIndex, SEASONAL_THEMES);
  const activeRemix = turn(dayNumberOf(dateObj), REMIX_MODES);

  const specialEvent = DETERMINISTIC_EVENTS[dayOfWeek] || DETERMINISTIC_EVENTS[5];

  return {
    dateKey,
    weekKey: `${year}-W${String(weekNumber).padStart(2, "0")}`,
    dailySeed,
    weeklySeed,
    weekNumber,
    dayOfWeek,
    activeTheme,
    activeRemix,
    specialEvent,
  };
}

export const SEASONAL_THEMES = [
  {
    id: "candyland-duchy",
    name: "Province of Fondant Hills",
    shortName: "Fondant Hills",
    icon: "candy",
    gazetteHeadline: "NATIONAL EMERGENCY: Minister of Agriculture Replaces All Sand Traps With Sprinkles!",
    gazetteSubhead: "Citizens advised not to lick the 4th green; Gnome Union declares sticky strike.",
    turfColor: "#10b981",
    wallColor: "#f43f5e",
    floorColor: "#fef3c7",
    accentColor: "#f59e0b",
  },
  {
    id: "flamingo-lagoon",
    name: "Autonomous Atoll of Pink Beaks",
    shortName: "Pink-Beak Atoll",
    icon: "bird",
    gazetteHeadline: "MINISTRY PASSES LAW REQUIRING AT LEAST TWO PLASTIC FLAMINGOS PER LAWN!",
    gazetteSubhead: "Ornithologists baffled as plastic birds begin affecting golf ball trajectories.",
    turfColor: "#14b8a6",
    wallColor: "#ec4899",
    floorColor: "#e0f2fe",
    accentColor: "#fb7185",
  },
  {
    id: "clockwork-windmills",
    name: "Canton of Perpetual Windmills",
    shortName: "Windmill Canton",
    icon: "cog",
    gazetteHeadline: "LOCAL PUTTER INSISTS WINDMILL SPED UP ON PURPOSE; MINISTRY OF BREEZES DECLINES TO COMMENT",
    gazetteSubhead: "The windmill turns at the speed it has always turned. The putter remains unconvinced.",
    turfColor: "#22c55e",
    wallColor: "#7c3aed",
    floorColor: "#fef9c3",
    accentColor: "#a855f7",
  },
  {
    id: "moon-cheese-links",
    name: "Lunar Dairy Protectorate",
    shortName: "Lunar Dairy",
    icon: "moon",
    gazetteHeadline: "ASTROLOGERS CONFIRM THE GOLF COURSE IS ACTUALLY 40% AGED GOUDA!",
    gazetteSubhead: "National Curd Day declared. Nobody has been told what that involves.",
    turfColor: "#84cc16",
    wallColor: "#d97706",
    floorColor: "#fef08a",
    accentColor: "#facc15",
    // Royal gold would vanish against all this cheese, so the pin flies rose instead.
    flagColor: "#f43f5e",
  },
];

// One event per weekday (UTC). Each does exactly what it says: `modifier` changes how the day's hole is
// generated (see MODIFIER_EXTRA_OBSTACLE and generateHoleFromSeed) and `coinMultiplier` scales the reward.
// `perk` is the short line shown on the main menu and at the Starter's Booth, so keep it true and under about 50
// characters (two lines of the menu's chip at a phone's width). "Once per hole": a hole pays in full, and so with the
// day's multiplier, the first time it is finished that day; finished again it pays a token (docs/economy.md,
// decision 42).
// (The modifiers themselves are applied in src/game/generator.js.)
export const DETERMINISTIC_EVENTS = {
  0: {
    id: "sunday-silly-par",
    title: "Generous Monarch Sunday",
    short: "Generous Sunday",
    perk: "par +1, coins +50% once per hole",
    modifier: "forgiving_par",
    coinMultiplier: 1.5,
    icon: "crown",
  },
  1: {
    id: "monday-gnome-mutiny",
    title: "Grumpy Gnome Monday",
    short: "Gnome Monday",
    perk: "extra gnomes, coins +25% once per hole",
    modifier: "extra_gnomes",
    coinMultiplier: 1.25,
    icon: "triangle",
  },
  2: {
    id: "tuesday-turbo-turf",
    title: "Turbo Turf Tuesday",
    short: "Turbo Tuesday",
    perk: "extra boost pads, coins +25% once per hole",
    modifier: "turbo_pads",
    coinMultiplier: 1.25,
    icon: "zap",
  },
  3: {
    id: "wednesday-flamingo-festival",
    title: "Wobbly Flamingo Wednesday",
    short: "Flamingo Wednesday",
    perk: "extra flamingos, coins +30% once per hole",
    modifier: "bouncy_flamingos",
    coinMultiplier: 1.3,
    icon: "bird",
  },
  4: {
    id: "thursday-molasses-decree",
    title: "Royal Molasses Thursday",
    short: "Molasses Thursday",
    perk: "extra molasses, coins +40% once per hole",
    modifier: "extra_molasses",
    coinMultiplier: 1.4,
    icon: "droplet",
  },
  5: {
    id: "windmill-friday",
    title: "Windmill Friday",
    short: "Windmill Friday",
    perk: "a windmill, double coins once per hole",
    modifier: "windmill_friday",
    coinMultiplier: 2.0,
    icon: "fan",
  },
  6: {
    id: "saturday-carnival",
    title: "Grand Carnival Saturday",
    short: "Carnival Saturday",
    perk: "extra sliding bumpers, coins +50% once per hole",
    modifier: "carnival_bumpers",
    coinMultiplier: 1.5,
    icon: "tent",
  },
};

// Remixes of the day's hole. Every one changes the hole in the way its tagline says: `options` is passed
// straight to generateHoleFromSeed. (A timed blitz mode was planned but is not built, so it is not listed.)
export const REMIX_MODES = [
  {
    id: "gnome-gauntlet",
    name: "The Gnome Gauntlet",
    tagline: "A straight lane, crowded with extra obstacles.",
    icon: "layers",
    options: { dense: true },
  },
  {
    id: "pinball-chaos",
    name: "Flamingo Pinball",
    tagline: "Bouncier walls and obstacles. Bank shots are practically mandatory.",
    icon: "circle-dot",
    options: { bounce: 1.12 },
  },
  {
    id: "looking-glass",
    name: "Through the Looking Glass",
    tagline: "Today's hole, mirrored. Your muscle memory is now a liability.",
    icon: "flip",
    options: { mirror: true },
  },
];
