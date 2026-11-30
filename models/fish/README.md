# Fish

The owner's own fish kit (made in Antigravity from planning doc model-brief-freshwater-fish, 2026-11-24, with the
pattern pass from planning doc model-brief-freshwater-fish-patterns). Not Polyfork's, so it lives in this repo.

- `freshwater-fish.mjs`: one module, six bodies by `kind` (`perch`, `trout`, `carp`, `catfish`, `minnow`, `eel`),
  one unit long along z with the nose at +z. Options: `body`, `belly`, `fin`, `patternColor`, `pattern` (`plain`,
  `bars`, `spots`, `stripe`, `scales`), `size` (0 to 1, fatter), `seed` (where the pattern falls; the same seed is
  the same fish) and `patternStrength` (0 to 1, default 0.85). Rig: `tail` (y, flick); a static `jaw` group.
  Claude's tweak of 2026-11-24 (approved): fewer, bigger spots; a stripe and scales read per quad so the band runs
  clean; a mark's middle reaches the full pattern colour at strength 1.
- `freshwater-fish.png`: a hero render of the six.

Which fish wears which body: `src/rpg/pastimes/fish-looks.js`.
