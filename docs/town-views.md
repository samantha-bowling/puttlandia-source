# Puttington's views

Decided by the owner on 2026-11-23, from a look test and mockups (Design canvas "Puttington Street View").

## What there is

- **Three views**, the player's choice: **Overhead** (the three-quarter view, unchanged, the default), **Street**
  (over the citizen's shoulder) and **Eye level** (through the citizen's eyes). Upright stays the main design target;
  street level is at its best sideways too.
- **Zooming goes from one view to the next** (owner, 2026-11-23): pinch in (or scroll, or the + key) past the overhead
  view's closest and the camera glides down over the citizen's shoulder; past the shoulder view's closest, into their
  eyes; zoom out and it goes back up. One long pinch carries on through every view. A pinch must go a little past an
  end (`PUSH` in `src/game/town/camera.js`) before the view changes, so one that stops at an end does not flicker.
  Arriving over the shoulder or in the eyes, the camera goes straight behind the citizen, looking the way they face,
  at the usual distance (owner, 2026-11-23; `zoomTo`). Going back up to overhead it keeps looking the way it was and
  comes in at its closest; on the Big Loop the overhead view's base turn is set at once, so it does not swing round. A pause of a quarter of a second ends a pinch (`PINCH_GAP_MS`): how far it went past an
  end is forgotten, so a later small zoom does not tip the view over. The citizen's own figure goes only once the
  camera has reached their eyes (`EYE_REACHED` in `src/game/town.js`), and stays gone while the view is the eyes, even
  when a jog leaves the camera a step behind. Choosing a citizen and a layer's framing hold the view. The view reached is
  kept as the player's setting, and the first time a visit comes down to street level, a hint says "Drag to look
  round. Zoom out to go back up."
- **Where it is chosen**: zooming, as above; the view key under Settings (a bird, a person or an eye, for the view the player
  has; owner, 2026-11-29: the map is now the directory's, which sits under Back) opens a small chooser; the same choice is in Settings as "Puttington view". It is a setting (`townView` in
  `src/lib/settings.js`), kept on the device, not in the save, so it needs no new save format.
- **The camera** (`src/game/town/camera.js`, `streetGoal`): at street level it looks the way the citizen faces. A drag
  looks round, sideways and a little up and down (`LOOK`); the next walk looks ahead again (`lookAhead`). A pinch
  brings the shoulder view in or out a little (`STREET.zoomMin`, `zoomMax`); eye level has no zoom. The fog is as it
  is from close in. Eye level does not draw the citizen's own figure (a three.js layer the camera does not show) and
  does not draw anything closer than `EYE.near`, so a lamp post at their elbow does not fill the screen.
- **Unchanged in every view**: choosing a citizen, and a layer's framing (a conversation, a photo, a seat), which
  frame the citizen from outside, so at eye level their figure shows again then.
- **Signs**: at street level only the signs of places within 20 m and in view (`SIGN_NEAR` in `src/game/town.js`).
- **Keys** (`src/routes/town.jsx`): at street level the title is smaller and loses its tagline, and the bottom of the
  screen is one row, the Docket and a compact gold key ("Provinces" upright), with the hint above it until the first
  step. On a phone on its side (`flat:` in `tailwind.config.js`: landscape, at most 520 px high) the keys go to the
  corners in every view: the directory and the view key beside Settings, the Docket bottom left, the gold key bottom
  right.
- **Keyboard**: W, A, S and D step as the arrows do (`src/game/walk-input.js`); "up" is the way the camera looks
  when the key goes down, kept while it is held (at street level each step turns the citizen and the camera, so a held
  key would otherwise steer by its own last step). Ctrl, Cmd and Alt shortcuts are left to the browser.
- **Signs and keys**: the view key is kept clear of signs, as the directory is. The sign of the place being walked to
  stays up at street level however far, since the hint says to tap it.
- **Eye level and shadows**: the citizen's own figure is not drawn, but still casts its shadow.
- **Drag direction**: a drag right looks right and a drag down looks down, as in most games played on a phone. The
  overhead view's drag moves the square with the finger instead; if street level feels backwards in the phone pass,
  flip the signs in `streetGoal` (`yaw`, `tilt`).

## Not yet

- A real phone pass (frame rate with the longer view down the streets, and how the drag feels).
- The shoulder camera does not yet pull in when a wall is behind it; the town's layout keeps it on paths and paving,
  so it has not come up, but a new building close behind a path would need it.
