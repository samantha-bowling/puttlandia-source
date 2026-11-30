# Design system: audit, plan and decisions

Status: **audit refreshed against `main` at `7feb8e4` on 2026-11-08. Phases 1 to 6 are built (section 3a, 2026-11-10); phase 7 is after launch.** The visual reference is the "Puttlandia Design System" artifact. Code lives in `src/design/`; start at its `README.md`.

## 1. The audit

All figures are measured from the code at `7feb8e4`, across `src/routes`, `src/components/game` and `src/design` (102 files, about 10,200 lines). `src/rpg` joined the guard on 2026-11-19 (section 3b).

The game has a working design system now. Its rules hold, and the screens added since (the Province Builder, the fly-over, looking round) came in on it. What is left is mostly repetition: values without their names, and larger patterns still written out by hand.

**Clean**

| Check | Result |
| --- | --- |
| Stock Tailwind colours on screens | 0 |
| Anything to press under 44px | 0 |
| White on pink | 0 |
| Buttons without a type, clickable non-buttons | 0 |
| Icon-only controls with no spoken name | 0 |
| Words typed into a screen instead of `strings.js` | 0 (only the developer readout on the map, `?perf=1`) |
| Images without alt text, `dangerouslySetInnerHTML` | 0 |
| Exceptions over the allowance | 0; every file is exactly at its limit |

**Where the exceptions stand**

| Rule | Allowed | Now | Lowest phases 2 to 4 can take it | What it takes |
| --- | --- | --- | --- | --- |
| `tokenHex` (a colour written out that has a token) | 50 | 50 | 0 | 14 in class names, 36 in inline styles and data |
| `layer` (a bare `z-` number) | 47 | 47 | 3 | All have a name except `z-[5]` (two uses and a comment that quotes it), which needs a decision on its layer |
| `fontSize` (off the scale) | 54 | 54 | 54 | Only phase 6 can lower it |
| `radius` (off the scale) | 38 | 38 | 38 | Only phase 6 can lower it |
| `popText` (`text-pop`) | 10 | 10 | 10 | Stamps and icons, where pink is allowed. Leave |

**Gaps**

| # | Finding | Evidence | Phase |
| --- | --- | --- | --- |
| 1 | Named sizes and corners are not used yet | No screen uses `text-note`, `rounded-card` or the like. 294 font sizes and 82 corners are written as `text-[13px]` and `rounded-[18px]` with a token of the same value. `z-hud` and `z-cover` have 3 uses in all | 4 |
| 2 | No scale snap | 27 distinct font sizes in 498 uses, 71% on the scale. 17 distinct radii | 6 |
| 3 | Top bar written out 4 times | `town`, `world`, `district`, `Hud`. Only the key column (48 or 52px) and vertical alignment differ. The menu's is a different shape and stays | 3 |
| 4 | Thumb dock written out 3 times | `town`, `district`, `Hud`. The hole's padding differs | 3 |
| 5 | Docked panel written out 2 times | `town`, `world`. The menu's card and `Sheet` are different things | 3 |
| 6 | Hint pills | 18 hand-written, 16 of them in two sizes | 3 |
| 7 | Readouts | 3: the hole's stroke counter and the map's stars and balls | 3 |
| 8 | Icon tiles | `Modal` draws one and 5 more are hand-written | 3 |
| 9 | 3D start-up | The same load, status, retry and dispose effect in 4 viewports. `TownViewport` and `DistrictViewport` share 105 of the district's 163 lines | 2 |
| 10 | Signs | Puttington and the districts each carry the sign's markup and its `placeLabels`. The map's are different and stay | 2 |
| 11 | Hook repetition | 19 hand-kept "newest value" refs; the same curtain veil lines in 4 screens | 2 |
| 12 | One error screen still by hand | `GameViewport.jsx`, now that `courses` has landed | 2 |
| 13 | Colours split between the UI and the 3D | Ink is `#1e1b4b` in the hole and Puttington, `#1F1B4D` elsewhere | 7 |

**Defects**

| # | Defect | Status |
| --- | --- | --- |
| A to F | Device reduced motion, tap sizes, white on pink, small pink words, the scrim in high contrast, the off switch | Fixed, on `main` |
| G | Text at 9 to 11px in 24 places, mostly the trophies, passport and Gazette | Fixed 2026-11-09: raised to the 12px floor. Two left on purpose: the putt cancel ring under the thumb, and the developer's frame-rate readout |
| H | Three tap-anywhere layers on the hole hide the keyboard focus ring: `play.jsx`, `Entrance.jsx` and now `FlyOver.jsx` | Fixed 2026-11-09 (owner asked): the ring shows for keyboard players, drawn inside the screen edge |
| I | `npm run qa:engines` fails on `/town` at all three sizes: about 346 draw calls per frame against a recorded 145 at 390x844, on `main` too | Explained 2026-11-10, not a slowdown. A bisect puts the jump at `90c4cc4` (7 November), which stopped opening the citizen chooser by itself for a new player: the baseline was recorded in the chooser's close-up, with the signs down, and the check now sees the whole square. The whole square is about 266 calls a frame at 390x844 for new and returning players alike, but every model here is a stand-in (Polyfork cannot be reached from the check), and 96 of those calls are twelve box-figure stand-ins of 8 parts each. The real number is read on a phone: `/town?perf=1` shows frames, draw calls, triangles, merged props and how many real models arrived. Re-recording the town baseline in walking mode is for the owner to approve |

**Weak spots in the guard itself**

| # | Finding | Fix |
| --- | --- | --- |
| J | `DESIGN_RECORD=1` writes whatever it finds, so it can raise a number | Make it refuse to raise one (phase 2, first commit) |
| K | Nothing stops a new `text-[13px]` when `text-note` exists: the rule only counts off-scale values | Add a zero-allowance rule at the end of phase 4. It needs no fixture entries |
| L | `cn` knows `rounded-card` but not `rounded-t-sheet` | Add `rounded-t` and `rounded-b` to its groups before phase 4 uses them |

## 2. Where it lives

```
src/design/
  README.md        need -> use, written so any agent can navigate it
  tokens.js        every value; plain data, no imports
  primitives.jsx   CountBadge
  scene.jsx        SpeechBubble, EngineError
  hooks.js         useDeviceReducedMotion, useFadeOut
```

`tailwind.config.js` reads `tokens.js`. `src/components/game/ui.jsx` stays and keeps its exports, so open branches keep working.

Left alone on purpose: the shadcn kit in `src/components/ui/`, and the nine device stores (they share a shape, but they guard the save).

## 3. The fix plan

Proposed. Nothing here is built until the owner has seen it.

### The rules for all of it

- Branch `design-audit`, cut from `main` at `7feb8e4`. **Nothing merges without the owner's say-so, and nothing is pushed to `main`.**
- **Out of bounds:** `src/game/` (generator, composer, physics, caddie, engines), `src/game/hole-book/`, `src/lib/holes.js`, `tests/golden-holes.test.js`, and anything that changes hole output. Another session is working there.
- **`tests/fixtures/design-exceptions.json` may only go down.** New files start at zero, so a shared part must not carry an off-scale size or a bare number with it. An off-scale value stays at the call site, passed in through `className`, until phase 6.
- Phases 2 to 4 change nothing a player can see, hear or measure. If something cannot be kept the same, stop and ask.
- Each phase is its own commit or small set of commits, and takes an adversarial review and a full test, lint and build run.

### How "no visible change" is proved

The town's browser baseline is stale (defect I), so comparing with it says nothing. Instead:

1. Record `qa:engines` screenshots and draw calls from `7feb8e4` into a scratch folder, not committed.
2. Run the same screens after each phase and compare them with that recording.
3. For the HUD parts, compare the computed styles of each moved element at 390x844, 320x568 and 1280x800.
4. For phase 4, check that each replacement class generates the same declaration as the class it replaces.

### Phase 2: hooks and scene parts

| Step | Change | Files |
| --- | --- | --- |
| 2.1 | The guard cannot raise a number (J) | `tests/design-system.test.js` |
| 2.2 | `EngineError` on the hole. It sits at `z-10` there and `z-20` elsewhere, so the layer becomes a prop | `GameViewport.jsx`, `scene.jsx` |
| 2.3 | `useCurtainVeil` | 4 screens |
| 2.4 | `useLatest` for the 19 refs | Viewports, `LoadingCurtain`, `town`, `world` |
| 2.5 | `placeSigns`, pure and tested, out of the two `placeLabels` | `src/lib/sign-layout.js`, Town and District viewports |
| 2.6 | `SceneSign` for Puttington and the districts. The compact sign's `text-[14px]` stays with the caller | `scene.jsx`, Town and District viewports |
| 2.7 | `useEngineStart`: status, steps, assets, retry and dispose. Each viewport keeps its own engine set-up | 4 viewports, last and on its own |

Step 2.7 is the one piece with a real failure mode: a mistake is a blank 3D screen, and no unit test mounts a viewport. It gets its own commit and a browser test of the retry path, with the engine made to fail.

### Phase 3: HUD parts

| Step | Change | Replaces |
| --- | --- | --- |
| 3.1 | `TopBar`, with key column and alignment as props | 4 |
| 3.2 | `ThumbDock`, with the hole's padding as a prop | 3 |
| 3.3 | `DockPanel` | 2 |
| 3.4 | `Pill`, two sizes and tones. World's two odd pills stay by hand | 16 |
| 3.5 | `Readout` | 3 |
| 3.6 | `IconTile` | 5 |

New file `src/design/hud.jsx`; `Pill`, `Readout` and `IconTile` go in `primitives.jsx`. `town.jsx`'s `headerRef` and the dock's `thumbRef` pass straight through, since the map and town measure them.

### 3a. Built (2026-11-10)

The owner chose to do the clean-up before go-live, while nobody is playing yet.

- **Phase 2, all of it.** The guard can no longer raise a number (`lowered` in `tests/design-system.test.js`). The hole's error
  screen is `EngineError` with `underHud`. `useCurtainVeil`, `useLatest` and `usePerfFlag` are in `src/design/hooks.js`. Sign
  placement is `placeSigns` and `placeBubble` in `src/lib/sign-layout.js`, with `measureLabels`, `applyLabels` and
  `SceneSign` in `src/design/scene.jsx`; only Puttington moves the speech bubble off the signs. The 3D start-up is
  `useEngineState` and `useEngineStart` in `src/design/engine-start.js`, each screen keeping its own `create`.
- **Phase 3, steps 3.1 to 3.4.** `TopBar`, `ThumbDock` and `DockPanel` in `src/design/hud.jsx`; `Pill` in
  `src/design/primitives.jsx`.
- **The layer classes are written out in `src/index.css`** with the sizes and corners, held to the tokens by the same test.
- **How it was proved unchanged**: computed styles of every bar, dock and pill on the four 3D screens at 390, 320 and 1280
  wide, before and after (only the fade-in's timing differed); the retry path on all four screens with WebGL made to fail
  once, the same before and after; an adversarial review; and the full suite.

- **Phase 3, steps 3.5 and 3.6.** `Readout` (the hole's stroke counter, the map's stars and balls) and `IconTile` (a dialog's
  header, the ways to play, the built holes) in `src/design/primitives.jsx`.
- **Phase 4, by script.** 229 font sizes, 67 corners and 28 layers written as values now use their names (`text-note`,
  `rounded-control`, `z-hud`), variants and modifiers carried over. Colours: 8 in class names became Tailwind colours
  (`bg-sky`, `border-dash`, `theme(colors.gold.lip)` inside arbitrary shadows) and 32 in styles and data read `COLOR`.
  `cn` knows top and bottom corners (L). A new token, `LAYER.bubble` (11), names the speech bubble's layer.
  **Left as they were, on purpose**: the colours that are ink, paper, dim or lip written out by hand (`bg-[#1F1B4D]` and the
  like). Their classes follow high contrast through CSS variables, so the swap would change high contrast mode; that is a
  visible change, for the owner to decide. `z-[5]` (three uses) has no layer.
- **Proved unchanged**: every old class and its replacement compiled with the repo's Tailwind and compared declaration by
  declaration (39 pairs, all the same; the check was shown to catch a difference). That check caught one real mistake on
  the way: `theme(colors.pop)` names a colour group, so Tailwind silently dropped the class; it is `theme(colors.pop.DEFAULT)`.
- **4.8**: a new guard rule, `named`, allows no value written out where a name exists, anywhere (K). The exceptions file
  went down: `tokenHex` 9 (from 49), `layer` 3 (from 31).
- **After the review**: the written-out classes in `src/index.css` are wrapped in `:where()`, so they carry no weight and
  Tailwind's own classes keep their order in every clash; `cn` knows every corner group through tailwind-merge's theme.

- **High contrast for the last hand-typed ink, paper and lip** (owner, 2026-11-10). They now read the variables high contrast
  swaps: classes such as `text-ink` and `rgb(var(--pl-ink))` in arbitrary values, and `VAR` from `src/design/tokens.js` in
  inline styles and SVG (a hex from `COLOR` would not follow the setting). The browser's `theme-color` keeps a fixed hex,
  and so do two fills drawn in lip (the locked crown pennant, a crown not yet won): high contrast turns lip black, which
  would make them read as earned. `tokenHex` is down to 2 (a gold metal gradient).
- **Phase 6, the snap** (owner, 2026-11-10, from before and after screenshots on the mockups canvas). Text up to 32px snaps
  to the nearest size on the scale, never below 12px (14 to 15, 18 and 20 to 19, 21 to 22, 26 to 24, 27 to 28, 32 to 30,
  11 to 12); every corner in the game's own code snaps to the nearest token (the shadcn kit in `src/components/ui/` keeps its own) (10 and 12 to 14, 16 to 18, 24 and 26 to 22, 999 to `rounded-t-full`).
  Left off the scale on purpose: display sizes of 34px and up (the wordmark, stamps, big numbers) and the putt cancel ring's
  10px under the thumb. `radius` exceptions are 0; `fontSize` 9. The rating buttons under a hole (`HowHard`) may wrap to two lines
  below 380px wide: "About right" did not fit on one line at 320px, even before the snap.

### 3b. The guard reaches Ministry Permits (2026-11-19)

The mobile sweep's review (new finding 7) found that `tests/design-system.test.js` did not scan `src/rpg`, so the
Ministry's screens had no 12px floor, no 44px target and no token check. Branch `design-guard-rpg`:

- **`SCREENS` now includes `src/rpg`** (67 screens, about 22,000 lines).
- **The guard reads sizes with a decimal or in rem** (`text-[10.5px]`, `text-[1.6rem]`); before, they slipped past it.
- **Words under the 12px floor are their own rule, `belowFloor`**, split out of `fontSize`, so a file cannot trade a
  display size for words too small to read and stay within its allowance. The putt cancel ring's 10px moved across, so
  outside `src/rpg` it is now `fontSize` 8 and `belowFloor` 1 (the 9 of section 3a).
- **Press targets under 44px are counted per file (`tap`)**, so a known one can be listed; every file not listed still
  has to have none, as before. `min-h-0` only lifts flex's minimum and is not counted (a full-screen backdrop); `h-0` still is.
- **Every exception has a reason** in `tests/fixtures/design-exception-reasons.json` (rule, then file). The test fails on
  an exception with no reason and on a reason whose exception has gone; `DESIGN_RECORD=1` drops reasons with the numbers.
  Reasons name what is there (sizes, colours, the branch), not counts. The list may only shrink.
- **Swapped, with no visible change** (47 of the 61 Ministry screens no open branch was changing; the other 14 had
  nothing to swap): 284 sizes, corners and layers written out where a token has the same value (`text-[13px]` to
  `text-note`), and 212 colours that are fixed tokens (gold, gold lip, turf, turf dark, pop, pop deep, pen, the tints,
  crate lip): Tailwind colours in class names, `theme(colors...)` inside arbitrary values, `COLOR` in styles, SVG and
  data. Proved: every old and new class compiled with the repo's Tailwind and compared declaration by declaration (all
  the same; the check was shown to catch a difference), no class string with two classes of one group, no colour
  swapped where it is compared or used as a key, and an independent review that mapped every swap back to its raw value
  and found all changed files identical to `main`.
- **Left, each with its reason** (what is in `src/rpg` now): `tokenHex` 224 (ink, paper, lip, newsprint, letter, manila
  ink: their tokens follow high contrast, so the swap would change high contrast mode, as the golf screens did on
  2026-11-10; plus the files below), `fontSize` 142 (display sizes, and sizes between steps that need a phase 6 snap),
  `belowFloor` 69 (words at 8 to 11.5px), `radius` 82, `tap` 7 (30 to 36px keys), `popText` 7 (two places with pink
  words on paper that should be `pop-deep`), `layer` 4, `named` 65.
- **Files an open branch was changing were not touched** (2026-11-19): Show, Keepsakes, Rivals, Deliveries, Passport and
  Views. Their swaps (the 65 `named` and the fixed colours among their `tokenHex`) are for after those branches land. A
  branch that lands first and adds a size or colour to a Ministry screen now fails this test, and should use a token.
- **Not a rule, on purpose:** colours that are not tokens at all (about 720 in `src/rpg`, 116 elsewhere), and font sizes
  set in inline styles from numbers. The guard has never counted either. Also not read yet: sizes in em, pt or vw, and
  single-corner radii such as `rounded-tl-[3px]` (none of the first exist today; one of the second, in the passport).

### 3c. High contrast reaches Ministry Permits (owner, 2026-11-20)

Decision 1 of the mobile review's close-out (planning doc mobile-review-closeout-2026-11-20): the 10 November decision
covers `src/rpg` too. Branch `ministry-paperwork-closeout`, by script as golf's was:

- **What changed.** Hand-typed ink, paper, dim, lip, newsprint, letter and manila ink now read the variables high
  contrast swaps: Tailwind names in class names (`bg-[#FFF8E7]` to `bg-paper`, `shadow-[0_4px_0_#E4DCC6]` to
  `shadow-lip`), `rgb(var(--pl-...))` inside arbitrary values and longer style strings, and `VAR` in inline styles. SVG
  `fill` and `stroke` in one of these colours moved into the element's `style` (as golf's SVG does), since a variable in a
  presentation attribute is not something every browser reads. `VAR` gained `news` and `letter`. Fixed tokens among them
  (gold, gold lip, pen, turf dark, pop deep, the tints, dash, switch off) became their names too, with no visible change.
- **Not changed, by design.** A Polyfork model's `params` read `COLOR` (a 3D material cannot read a CSS variable).
- **The carve-outs**, as golf's (the colours whose meaning would flip): lip that means not yet earned (a gauge's notches
  not reached, a meter's empty part) or sits under words (high contrast's lip is black); metal gradients (the judges'
  plaque, the boss finishes); and stamp art (rosettes, the pendant seal's cord, a province's crest). A gift's own colour
  stays too. Each is listed with its reason in `tests/fixtures/design-exception-reasons.json`.
- **Waiting:** `src/rpg/ui/Gnomes.jsx`, which open branch `m5-gnome-card-focus` (#251) is changing; its swap follows
  once that lands.
- **The guard:** `tokenHex` went from 227 to 47, every one of them a carve-out or Gnomes.

### Phase 4: names for the values

Done by a script, so that it can be re-run on whatever `main` is by then. It has to carry variants and modifiers across unchanged (`short:text-[13px]`, `data-[pin=true]:z-[9]`, `!z-[5]`).

| Step | Change | Count |
| --- | --- | --- |
| 4.1 | `cn` learns the top and bottom corners (L) | |
| 4.2 | `text-[13px]` and friends become `text-note` and friends, where the value is on the scale | 294 |
| 4.3 | `rounded-[18px]` and friends become `rounded-control` and friends | 82 |
| 4.4 | Bare `z-` numbers become layer names | 44 of 47 |
| 4.5 | Colours in class names become Tailwind colours | 14 |
| 4.6 | Colours in inline styles and data read `COLOR` from `tokens.js` | 36 |
| 4.7 | The same in `src/index.css`'s rules, where on the scale | |
| 4.8 | Zero-allowance rule for on-scale arbitrary values (K), and lower the fixture | `tokenHex` to 0, `layer` to 3 |

Checked already: no element carries two arbitrary font sizes or two bare `z-` values in one class string, so changing the order Tailwind emits them in cannot change a result.

### Phase 5: what is left

Defect H only, once phases 2 to 4 are in, if the owner wants it before launch.

### Phase 6: the snap, after the owner's review

Built 2026-11-10 after the owner saw before and after screenshots (section 3a).

### Phase 7: after launch

The engines read the palette from `tokens.js`, including the ink difference.

### Other branches

| Branch | Overlap with this plan |
| --- | --- |
| `shaped-dailies` | None. It touches `src/game/` and `src/lib/holes.js` only |
| `courses`, `launch-stack`, `atoll-continuity-note` | Already in `main` |
| `rpg-design`, `economy`, `technical-design` | No screens touched |
| `owners-desk` | Unmerged commits touch `desk/*`, `town.jsx`, `play.jsx`, `surveyor.jsx`, `strings.js` |
| `social-web-2` | Unmerged commits touch `district.$districtId.jsx`, `strings.js` |

## 4. Decisions

**Owner's decisions (2026-11-08)**

- **Timing:** as soon as possible.
- **Device reduced motion in the 3D:** yes. The engines follow Calm camera or the device's setting.
- **Speaker's name:** a deeper pink, `pop-deep` (`#CC2A5C`, 4.9:1 on paper).
- **Pink count badge:** stays pink with an ink number (4.7:1).
- **Calm camera when the device already asks for it:** shown on and locked, with a line saying the device asked.
- **Off switch:** a soft ink (`#8A86A8`; was the olive `#8F8970`, which read as disabled, changed in the mobile sweep, owner 2026-11-19).
- **The map's sky:** matches the other scenes (`#BAE6FD`).
- **Type sizes:** move onto the scale later, after mockups and the owner's review. Named now, not snapped.
- **Order:** phases 2 to 6 were built before launch, at the owner's choice. Phase 7 after launch.

**Still open**

1. **Unused packages:** 17 in `package.json` were imported nowhere when last checked, including Stripe, `framer-motion`, `lodash`, `moment`, `react-leaflet` and `jspdf`. They slow development and are not in what players download. Some may be Base44 template expectations: check before removing.
2. **`z-[5]`:** the map's names under its signs, and one layer on the hole. Add a layer for it, or fold it into `z-sign`'s neighbour.
