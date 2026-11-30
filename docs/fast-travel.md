# Fast travel

Approved by the owner on 2026-11-10 from the mockups canvas (the "Fast travel" row). The map's Look key used to step
from hole to hole; with sixty and more holes that was a long way round. It now steps from stop to stop and takes the
player there.

## How it works

- **The stops**: Puttington first, then every province on the map in order, open or locked (`stops` in
  `src/routes/world.jsx`). Fast travel opens on the province the car is in, or the next one to play, or Puttington.
  Tapping a province's sign or one of its holes while fast travelling turns to that province.
- **Drive me there** sends the car by road (or the delegation's coach, where a province has no road yet) to the
  province's first hole, or to Puttington's gate.
- **Teleport** is free: the car is set down there at once (the coach's set-down, `coachTo`). A province whose district can
  be walked (`canVisit`, `src/lib/district-visits.js`) is gone straight into, with the car left by its first hole.
- **Arriving by car** at a walkable district's first hole shows **You have arrived**: Enter, or Drive to its holes.
- **A district not walkable yet** (until it has had the Atoll's treatment, `VISIT_FROM_MAP`): fast travel still goes
  there and arrives by its first hole, and the card says the district is still being built. That is the fallback the
  owner chose; it goes away by itself as provinces join the list.
- **Leaving a district** (its back key) returns to the map with `?from=<province>`: the car is where it was left, just
  outside, and the card is **Just outside**: the province's holes and championship as tiles (stars on each; locked ones
  greyed), a tap driving the car there, and Back in. Driving anywhere ends it.
- **A locked province** is shown with what opens it and nothing to press.

## Where

`FastTravelCard`, `ArrivedCard` and `OutsideCard` in `src/components/game/world/cards.jsx`; the stops, `fastDrive`,
`fastTeleport`, `arrival` and `outside` in `src/routes/world.jsx`; the district's back key in
`src/routes/district.$districtId.jsx`. Words in `src/lib/strings.js` (`worldFastTravel` and on).

## Not done

- The car pulls up by a province's first hole, not at a gate of the district of its own: the map's roads run to holes,
  and a stop at each district's edge would be new work in the map's ground (`src/game/overworld-ground.js`).
