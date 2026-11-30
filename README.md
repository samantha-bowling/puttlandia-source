# Puttlandia

**A tiny, eccentric nation of 3D mini golf, with a storybook RPG layered in. Free in the browser.**

[Play Puttlandia](https://puttlandia.base44.app) · [Watch the trailer](https://youtu.be/6bhaomyQqHE) · [Watch the full gameplay trailer](https://youtu.be/xWGI8MSpNsU)

![Puttlandia](public/og-image.png)

> **Source snapshot.** This is the source code of Puttlandia as of 30 November 2026, published for the Base44 x Nitro Web Game Contest. Development happens in a private repository; this snapshot leaves out commit history and internal planning documents. Comments that mention a "planning doc" refer to those.

Made by [Samantha Bowling](https://samantha-bowling.com).

## Watch

| | |
| --- | --- |
| **Trailer** | [YouTube](https://youtu.be/6bhaomyQqHE) |
| **Full gameplay trailer** (a walk through everything in the game) | [YouTube](https://youtu.be/xWGI8MSpNsU) |

## In pictures

| | | |
| --- | --- | --- |
| ![Putting](public/handbook/02-putting.webp) | ![A hole in one](public/handbook/04-ace.webp) | ![The world map](public/handbook/07-world-map.webp) |
| A hole | A hole in one | The world map |
| ![Puttington](public/handbook/12-puttington.webp) | ![The Workshop](public/handbook/06-workshop.webp) | ![The Pro Shop](public/handbook/13-pro-shop.webp) |
| Puttington, the capital | The Workshop hole builder | The Pro Shop |
| ![Fondant Hills](public/handbook/08-fondant-hills.webp) | ![Ministry Permits](public/handbook/21-ministry-prologue.webp) | ![The garden](public/handbook/19-ministry-garden.webp) |
| A province: Fondant Hills | Ministry Permits, the RPG | A home and garden |

## What is in the game

- **Holes that never run out.** A procedural generator builds every hole from a seed, a robot caddie plays it and sets its par, and the result is frozen: the same hole for everyone, forever. Eighteen holes per province plus a boss hole, with unlimited replay tiers, all to mini golf's classic hazards: windmills, loops, turntables, molasses, gnomes, flamingos and more.
- **A world you drive.** A white hatchback, an overworld of themed provinces blending into one another along country roads, rivers and canals to row, and a frontier where one new province arrives every month.
- **A town that lives.** Puttington's residents live a town year per real month: arrivals, departures, news and obituaries in the Gazette, and a social web of friendships and feuds. Everyone has their own voice, synthesised in code.
- **Ministry Permits, the optional RPG.** A storybook layer of errands, conversations with real consequences, companions, a home and garden, fishing, a car show, a produce show, and volumes of story that open by date.
- **The rest.** Weather for the whole nation, a prize-counter economy, a Workshop for building and sharing holes, a hole-in-one parade that ends with a gold statue of the player, and a desktop and phone layout for every screen.

## Under the hood

| Measure | Count |
| --- | --- |
| Game source (`src/`, JavaScript and JSX) | about 181,000 lines |
| Tests | 369 test files |
| Design and engineering docs (`docs/`) | 73 files, about 23,600 lines |
| Hand-made 3D models (`models/`) | 123 files |
| Hand-built province districts | 24 |

**Stack.** TanStack Start (React 19) on [Base44](https://base44.com), three.js for everything in 3D, and models from the Polyfork catalogue, linked from its CDN rather than copied in. JavaScript only.

**Built for the free tier.** Every player feature runs in the browser against Base44's entity rules: no server functions, no workflows and no AI calls in the game. Holes are generated and play-tested on the player's own device. Admin data is locked by role in the entity rules, not just hidden in the interface (`base44/entities/`).

**Ads, built in and switched off.** Puttlandia is designed to earn its keep without feeling like it has ads in it. The scaffolding is already in the game behind a flag (`VITE_ADS`, off by default): ads sit on things the world already has, roadside signs on the world map and the Gazette's classifieds; only at idle moments, never mid-putt; always labelled; one at a time; and nothing is ever gated behind one. Providers sit behind an adapter, with a Nitro adapter and house art as the fallback so a sign is never blank. Design: `docs/ads.md`. Code: `src/lib/ads/`, `src/game/overworld-ads.js`.

**Where to look:**

| Part | Code | Design |
| --- | --- | --- |
| The hole generator, physics and caddie | `src/game/generator.js`, `src/game/caddie.js`, `src/game/hazards.js` | `docs/generator-v4.md`, `docs/generator-review.md` |
| The world map and provinces | `src/game/overworld/`, `src/game/districts/` | `docs/map-next.md`, `docs/monthly-provinces.md` |
| The Chronicle (the town's life) | `src/chronicle/`, `src/people/` | `docs/npc-engine.md`, `docs/social-web-2.md` |
| Dialogue and voices | `src/dialogue/` | `docs/voices.md`, `docs/dialogue-expansion.md` |
| Ministry Permits | `src/rpg/` | `docs/rpg-design.md`, `docs/design/`, `docs/volumes/` |
| The economy | `src/economy/`, `src/lib/prize-counter.js` | `docs/economy.md` |
| Ads (off by default) | `src/lib/ads/`, `src/game/overworld-ads.js`, `src/components/game/AdFrame.jsx` | `docs/ads.md` |
| Player data and sign-in | `src/lib/save.js`, `src/lib/player-session.js` | `docs/player-data.md` |

**How the work is kept in line.** `AGENTS.md` is the working contract for every contributor and coding agent: the rules that hold for every change (frozen holes, append-only ids, registered device keys, no emoji, words in one file) and the one place to find each shared system. The golden-hole tests hold every released hole steady across changes.

## Running it locally

```sh
npm ci
npm run test:fast    # the fast test suite
npm test             # everything, including the long hole-making tests
```

Running the game itself needs a Base44 app to link to (`base44 login`, `base44 link`, then `base44 dev`).

## Rights

Copyright 2026 Samantha Bowling. All rights reserved. This source is published to be read and evaluated, not reused: no licence is granted to copy, modify or distribute the code, art or models. Polyfork models remain their creator's and are loaded from the Polyfork CDN under its terms.
