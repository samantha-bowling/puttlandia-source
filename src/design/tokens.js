// Every value the game's look is made of: plain data with no imports, so Tailwind (tailwind.config.js), the screens
// and the 3D engines can all read the same numbers, and a test in Node can check them (tests/design-system.test.js).
// Start at src/design/README.md.
//
// Ink, paper, dim and lip are also CSS variables in src/index.css, so that high contrast can swap them. A test keeps
// the two in step. Use them from Tailwind (`text-ink`, `bg-paper`) on a screen, so high contrast reaches them.

export const COLOR = {
  ink: "#1F1B4D",
  paper: "#FFF8E7",
  dim: "#5A5680",
  lip: "#E4DCC6",
  gold: "#FFC533",
  goldLip: "#D99700",
  turf: "#12B886",
  turfDark: "#087A56",
  // Something is waiting: a badge, a dot. Put ink on it (4.7:1); white on it does not pass (3.4:1).
  pop: "#F0527A",
  // Pink words on paper (4.9:1), such as a speaker's name. `pop` as text on paper does not pass (3.2:1).
  popDeep: "#CC2A5C",
  tint: {
    mint: "#BDF0DC",
    blush: "#FFD0DB",
    sky: "#CFE6FF",
    lilac: "#E5DCFF",
    butter: "#FFE9A8",
    sand: "#F3EDDC",
    dune: "#F0E8D2",
  },
  lipMint: "#8AD9BB",
  // Behind a 3D canvas while it loads, the same colour as that scene's own sky.
  sky: "#BAE6FD",
  // The pale blue backdrop of a passport photo, top to bottom (the passport, the menu's photo, the drive card).
  photo: { top: "#DCE9F7", bottom: "#C3D8EE" },
  // The lip under an ink key, and second lines on an ink card.
  inkDeep: "#0F0C2E",
  inkSoft: "#DCD6F5",
  // The dashed ring round something not yet earned.
  dash: "#CFC6AE",
  // A switch that is off: a soft ink, 3.47:1 on white, past the 3:1 a control needs. Not the olive it was, which read
  // as disabled (mobile sweep polish; option A, owner 2026-11-19).
  switchOff: "#8A86A8",
  // The lips under the prize counter's shelves and the Stock Room's boxes (src/routes/shop.jsx).
  lipLilac: "#B9ACEC",
  lipSky: "#4C7FD1",
  crate: "#C9A06A",
  lipCrate: "#8A6A3F",
  // Things made of paper in the town (docs/paper-look.md): the Gazette's newsprint, a letter or card, the blue of
  // airmail stripes and stamps, a pen's ink for handwriting, and the faint ruled lines of writing paper. Newsprint
  // and letter are also CSS variables, so high contrast can make them white.
  news: "#F5EEDB",
  letter: "#FFFDF6",
  airmail: "#7CC4F0",
  pen: "#2A3F8F",
  ruled: "#D6E3EE",
  // The Docket's desk (manila) with its ink, and the letters' baize. CSS variables too (src/index.css), so high contrast
  // can turn the desks white and their words black (the words on the baize, white, are --pl-on-baize).
  manila: "#E6CF9C",
  manilaInk: "#4A3712",
  baize: "#2E6B5A",
  // The taxi log book's red cloth cover, its spine and lip, and the gilt of its nameplate (round 6, the cab rank).
  bookCloth: "#7A2430",
  bookClothDeep: "#5C1822",
  bookClothLip: "#4A121B",
  gilt: "#F2D785",
  giltRule: "#C9A24A",
};

// Ink, paper, dim, lip and the papers (newsprint, letter, manila, baize) as the CSS variables high contrast swaps, for inline styles and SVG drawn by the screens
// (`style={{ background: VAR.ink }}`). A plain hex from COLOR would stay put in high contrast.
export const VAR = {
  ink: "rgb(var(--pl-ink))",
  paper: "rgb(var(--pl-paper))",
  dim: "rgb(var(--pl-dim))",
  lip: "rgb(var(--pl-lip))",
  news: "rgb(var(--pl-news))",
  letter: "rgb(var(--pl-letter))",
  manila: "rgb(var(--pl-manila))",
  manilaInk: "rgb(var(--pl-manila-ink))",
  baize: "rgb(var(--pl-baize))",
  onBaize: "rgb(var(--pl-on-baize))",
};

// Font sizes, by what the words are doing. Size only: a class such as `text-note` sets no line height, so it can
// stand in for `text-[13px]` and change nothing. Read face (font-body) up to `speech`, display face (font-display) after.
export const FONT_SIZE = {
  fine: "12px",
  note: "13px",
  read: "15px",
  speech: "16px",
  label: "17px",
  name: "19px",
  head: "22px",
  key: "24px",
  title: "28px",
  page: "30px",
};

export const RADIUS = {
  tile: "14px",
  control: "18px",
  card: "20px",
  key: "22px",
  sheet: "32px",
  // Paper (docs/paper-look.md): a newspaper, envelope, letter or ticket has barely rounded corners.
  paper: "4px",
};

// Which layer of a screen something is on.
export const LAYER = {
  pin: "9",
  sign: "10",
  // A townsperson's speech bubble: over the signs, under the HUD.
  bubble: "11",
  hud: "20",
  tap: "25",
  cover: "30",
  scrim: "40",
  dialog: "50",
  // A dialog opened from inside another, which must land on top of it: a story drive's start slip, opened by the
  // scene a business is showing (the Volume Two read-through, 2026-11-24: on a computer the chili's slip opened under
  // the Records Office's desk, its Set off covered).
  stack: "55",
  // Above every dialog: only the reload notice (a newer build's save, or a page another tab has left behind), which
  // nothing may cover (src/components/game/NewerSaveNotice.jsx).
  alert: "60",
};

// The smallest thing a thumb may be asked to press, in pixels.
export const TAP_MIN = 44;
