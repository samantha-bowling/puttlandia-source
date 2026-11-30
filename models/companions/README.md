# Provincial companions, batch 1

The owner's own models (made from the project's planning doc model-brief-provincial-companions, 2026-11-23), for the
dealt provinces Polyfork had no companion for. They are **not Polyfork's**, so keeping them in this repo is fine.

- `<slug>.mjs`: one ES module per companion, exporting `createAsset(opts)` (also the default export), `rig` and
  `params`; importing only `three` and `three/addons/utils/BufferGeometryUtils.js`.
- `<slug>.png`: a hero render.
- `preview.html`: every model on a turntable, with its bones, poses and colourways. Run `node serve.mjs` in this folder.

Each is one `SkinnedMesh` on a skeleton whose bones carry no rotation at rest and use the game's names (Polyfork's
four-legged convention), so `src/game/companion-rig.js` walks and poses them as it does Polyfork's animals.

| Slug | Province | Colourways |
| --- | --- | --- |
| `red-panda` | Blossom Prefecture | russet, blossom, snow, ember |
| `hedgehog` | Midnight Shire | bramble, moonlit, snowdrop, cinnamon |
| `bulldog` | Grand Bleachers | fawn, brindle, red, pied |
| `tortoise` | Gate Seven (the Airport) | meadow, sunny, slate, jetset |
