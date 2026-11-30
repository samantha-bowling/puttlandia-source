# The design system

Start here for anything drawn over or beside a 3D scene. The picture of it is the "Puttlandia Design System" reference; the plan and the audit are `docs/design-system.md`.

## Need this? Use this.

| Need | Use |
| --- | --- |
| A colour, a font size, a corner, a layer | A token from `tokens.js`, through its Tailwind class |
| A colour in the 3D that is also a token | `COLOR` from `tokens.js` |
| A count on pink, or progress on mint | `CountBadge` in `primitives.jsx` |
| What a townsperson says | `SpeechBubble` in `scene.jsx`, with `useFadeOut` |
| Someone speaking at a counter (a scene's speaker, a keeper) | `CounterSlip` in `scene.jsx`: the caller says the words and hands over `shown`; `SpeakerPortrait` is the speaker large beside a scene's panel on a computer |
| A row of choices, one Tab stop, moved with the arrow keys | `radioKeys` and `radioTab` in `radio.js` (the papers; Settings' two groups still tab through every option) |
| The 3D could not start | `EngineError` in `scene.jsx` |
| Does the device ask for less motion | `accessibility.reducedMotion` from `usePuttlandiaSession`; `useDeviceReducedMotion` in `hooks.js` only where there is no session |
| A key, a card, a field | `.btn-*`, `.surface`, `.field` in `src/index.css` |
| A list screen, sheet, dialog, switch, stamp, number | `src/components/game/ui.jsx` |
| A business in Puttington | `Business` and `Standing` in `src/components/game/town/parts.jsx` |
| A Ministry screen on a computer (desktop first, reconciliation C17) | `useWideScreen`; `DeskCard` for one thing up close (the thing left, who, what and the choice right), `DeskBoard` with `DeskTab` for a collection, in `desk.jsx`; for milestone 2's screens and later, `DeskStage` (one object centred, its keys underneath) and `DeskPanel` (the object left, a paper panel of who, what and the keys right, with `DeskPanelHead`), spaced 16 / 24 / 56 with keys that follow their content (owner, 2026-11-16). A phone keeps its sheet |
| A golf page on a computer, or a key that says what it does | `DeskScreen` (a page's 1120 column) and `ExplainedKey` (a tooltip on hover and Tab on a computer, a line under the label on a phone) in `desk.jsx`; a town place passes `object` to `Business` |

## Tokens as classes

| Kind | Classes |
| --- | --- |
| Type (size only) | `text-fine` 12, `text-note` 13, `text-read` 15, `text-speech` 16 in the read face; `text-label` 17, `text-name` 19, `text-head` 22, `text-key` 24, `text-title` 28, `text-page` 30 in the display face |
| Corners | `rounded-tile` 14, `rounded-control` 18, `rounded-card` 20, `rounded-key` 22, `rounded-sheet` 32, `rounded-full` |
| Layers | `z-pin`, `z-sign`, `z-hud`, `z-tap`, `z-cover`, `z-scrim`, `z-dialog` |
| Colours | `ink`, `paper`, `dim`, `lip`, `gold`, `turf`, `pop`, `pop-deep`, `tint-*`, `sky`, `photo-top` and `photo-bottom` (a passport photo's backdrop, `bg-gradient-to-b from-photo-top to-photo-bottom`), `scrim`, `ink-deep`, `ink-soft`, `dash`, `switch-off`, `manila`, `manila-ink`, `baize`, `baize-on` (the Docket's desk and the letters' baize: variables, so high contrast reaches them) |
| Lips | `shadow-lip`, `shadow-lip-gold`, `shadow-lip-gold-sm`, `shadow-lip-mint`, `shadow-lip-ink`, `shadow-lip-ink-sm`, `shadow-sheet` |

## Rules

- Words on `pop` are `ink`. White on it does not pass.
- Pink words on paper are `pop-deep`. `pop` is for fills, dots and icons.
- Nothing to press is under 44px.
- No words under 12px (`text-fine`).
- Use `text-ink`, `bg-paper` and so on rather than their hex, so high contrast reaches them.
- A new font size or corner needs a reason. The wordmark and hero numbers have one.

`tests/design-system.test.js` checks all this. It scans `src/routes`, `src/components/game`, `src/design` and `src/rpg`. What was already off the scale when the test arrived is listed in `tests/fixtures/design-exceptions.json`, each with its reason in `tests/fixtures/design-exception-reasons.json`, and a file may only ever have fewer.

## The town's paper

Newsprint, letters, envelopes, tickets and scorecards have their own colours, faces and parts: see `docs/paper-look.md`.

