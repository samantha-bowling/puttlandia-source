# Ads in Puttlandia

Status: scaffolding only. Everything here is off by default behind a flag. No provider account exists yet.

## Goal

Bring in modest revenue over time without making the game feel like it has ads in it. Ads sit on things that already belong in the world (roadside signs on the world map, the Gazette's classifieds) and appear only at idle moments.

## Principles

- Diegetic first. An ad lives on a sign or a page the world already has.
- Idle moments only. Never while the player is putting, mid-drive-input or in a dialog.
- Always labelled "Advertisement".
- One live ad at a time, with a rest between. No sound, no video, no pop-ups.
- Nobody is punished for ignoring an ad, and nothing is gated behind one.
- There is always house art to fall back on, so a failed or empty provider never leaves a blank sign.
- The provider sits behind an adapter. Nothing outside `src/lib/ads/adapters` knows which one is in use.

## Decision: scaled pin (Mode A)

A real DOM ad is scaled and translated over the projected face of a 3D sign, contain-fit so it is never distorted, and shown only when the sign roughly faces the camera, is in view, and the resulting scale is readable. This reuses the engine's existing pattern for DOM signs (engine reports projections, React positions elements).

Tradeoffs against the alternative (an ad texture painted onto the mesh, as Anzu-style intrinsic ads do):

- Works with any DOM-ad provider, including Nitro, which only renders into the page.
- The ad is sharp and clickable, and the provider's own report-ad control keeps working.
- It can look "stuck on" at steep angles, which is why it hides below a facing threshold and falls back to the plain board.
- Not occlusion-aware yet (see open items).

## Flag

`src/lib/ads/flag.js`. Default: off.

| Setting | Effect |
| --- | --- |
| unset or `VITE_ADS=off` | No sign meshes, no Gazette panel, no provider script. |
| `?ads=house` in the URL | Preview house art in any build. Never enables a real provider. |
| `VITE_ADS=house` | House art for everyone (useful for staging). |
| `VITE_ADS=nitro` + `VITE_NITRO_SITE_ID` | Nitro loads. Without a site id it falls back to house. |

## Architecture

```mermaid
flowchart LR
  F[flag.js] --> W[WorldViewport]
  W -->|ads: true| E[overworld.js]
  E --> B[overworld-ads.js: boards + face projection]
  B -->|report each frame| W
  W --> P[pin.js: show or hide, scale, position]
  W --> G[governor.js: one live ad]
  P --> A[AdFrame]
  G --> A
  A --> X[adapter: house or nitro]
```

| Piece | File |
| --- | --- |
| Slot catalogue and creative sizes | `src/lib/ads/slots.js` |
| Where signs stand (deterministic from the road network) | `src/lib/ads/placement.js` |
| Pin decision and math | `src/lib/ads/pin.js` |
| One-live-ad rule | `src/lib/ads/governor.js` |
| Providers | `src/lib/ads/adapters/{house,nitro}.js` |
| 3D boards and face projection | `src/game/overworld-ads.js` |
| Pinned or inline frame | `src/components/game/AdFrame.jsx` |
| Gazette classifieds | `src/routes/town.jsx` (behind the flag) |

Slots: `road-sign-1` (970x250 desktop, 320x100 phone), `road-sign-2` (300x250), `gazette-classifieds` (300x250).

## Base44 Free-plan constraints

Ads are browser-only. No ad data goes into entities, no server functions are used, and nothing is stored per play. This matches `player-data-and-sign-in.md`.

## Nitro facts and unknowns

Known from the public docs (https://nitropay.com/docs): DOM-ad script (`window.nitroAds.createAd`) that must load from Nitro's own host (no bundling, self-hosting or proxying); SPA supported; IAB sizes; bundled consent management for EU; an approval review; exclusivity against other programmatic scripts; 12-month auto-renewing contract with 90-day written exit notice.

Unverified, check before relying on them:

- The script URL shape and the `removeAd` call used in `adapters/nitro.js`.
- Whether Nitro permits ad containers that are CSS-scaled or transformed. Ask Nitro before launch; if not, the fallback is Mode B (house art on the mesh, live ads only in flat panels).
- Whether `ads.txt` can be served from a `base44.app` address (Nitro expects a redirect on the publisher's own domain).
- Whether Free/Starter Base44 allows the head and script access needed.
- Child-directed content rules and consent (COPPA). The audience age is undecided.

## Rollout

1. This branch: scaffolding, flag off. Merge safely with no visible change.
2. Preview with `?ads=house`; tune sign sizes, placement and the facing, scale and distance limits in `pin.js`.
3. Resolve the unknowns above and apply to Nitro with a real domain.
4. Turn on `VITE_ADS=nitro` for a small share first, watch for layout or performance complaints.

## Open items

- Occlusion: a hill or tree between camera and sign does not hide the pin.
- Idle detection: the governor accepts an `idle` flag, but the viewport currently always passes true. Wire it to driving and dialog state.
- Sign art: boards are plain with no house art on the mesh itself when no live ad is shown.
- Policy review (consent banner, child-directed rules) before any real provider is enabled.
- Provider alternatives if Nitro does not fit: Anzu via the Playgama Bridge SDK (billboard textures).
