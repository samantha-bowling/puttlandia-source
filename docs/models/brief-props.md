# Puttlandia Model Brief: Props and Pieces, Batch 1

## Batch overview

- **Batch name:** Props and Pieces, Batch 1 (everything that is not a course hazard)
- **Target game areas:**
  - the Garage and the cars on the world map
  - the player's cottage garden and its companion shelf
  - fishing
  - the car show and the vegetable show
  - the holes (the golf pin only)
  - the gnome census
  - the Ministry's desks
- **Files in this handoff:**
  - `model-brief.md`: this brief.
  - `house-style.png`: existing models from Puttlandia's library, plus the palette. Match this look.
  - `model-sketches.png`: optional this round; every size, hinge and anchor is given in numbers below.

The reference models are licensed to the game, so use them for style only. Build every model from scratch and do not copy reference geometry or code.

**Build order is priority order:**

1. **Must have:** models 1 to 4. Each one is either shown up close in a live part of the game, or has no model at all today.
2. **Should have:** models 5 to 9.
3. **Nice to have:** models 10 to 14.
4. **Optional:** batch C, the companions, last.

If time runs short, finish each tier before starting the next.

**Not in this batch:**

- The course hazards have their own brief (`model-brief-hazards.md`).
- The cabinet of curiosities, the framed card and the curio kit have theirs (`model-brief-cabinet-frame-curios.md`). Its small `jar` and `ribbon` curios are cabinet trinkets: different objects at a different size from the sweet jar and the show rosettes here.

---

## Scale: real-world metres, with one exception

Every model in this brief is built at **real-world size in metres**, like the rest of the library. The game places each one at its real size or fits it to a height it chooses.

The **one exception is the golf pin (model 6)**. It is built in the game's course units, where the ball is 0.56 across and the cup 1.16 across, because it stands in the hole itself. Its card says so again.

---

## House style (all models)

- **Look.** Low-poly, chunky and friendly: soft chamfered corners, slightly exaggerated proportions, big readable shapes and no fine noise. Every model must read cleanly at its target viewing size, down to about 200px tall on a phone for close-up props.
- **Craft hallmarks (Polyfork standard):**
  - **Contour-matched trim bands** (belts, rims, seams) that follow the body's chamfered footprint, with no boxy corner overhangs.
  - **Grounded bases and plinths**: a clean stepped plinth rim at y = 0 rather than tiny corner feet.
  - **Real 3D recessed bezels** around every named face.
  - **360-degree polish**: two-tone front and rear seams, plus a simple rear panel where a back shows.
  - **One or two tactile hardware accents**: knobs, rivets, bolts, axle pins.
- **Shading.** One flat colour per face, set as vertex colours. Use no textures, and **one shared material** for every mesh, named faces included:
  ```js
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 })
  ```
  - **The one exception is glass.** The sweet jar's panes, and nothing else, are meshes named `glass` with a second material:
    ```js
    new THREE.MeshStandardMaterial({ color: '#dfeef5', transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0 })
    ```
- **Origin.**
  - The lowest vertex sits exactly at y = 0, and the model is centred on x and z, unless a card says otherwise. The companion wear (model 9) is centred on the joint it is worn at.
  - The front faces +z. Seen from the front, +x is on the right and +y is up.
- **Palette.** Warm and muted. Use these colours, or ones very close to them:
  - Darks, never pure black: `#211f1d`, `#33312f`.
  - Creams: `#f9f5ec`, `#e8e4de`.
  - Brass: `#e1af0f`, with `#c9a24a` for trim.
  - Red: `#b63735`.
  - Cab yellow: `#e8a825`.
  - Navy: `#2a3f8f`.
  - Wood: `#574836`, `#7c6a4e`.
  - Accents for this batch:
    - Pond green: `#5f8a4a`, with `#3f6634` for its shade.
    - Candy pink: `#e98aa6`.
    - Seaside blue: `#7fb0cf`.
    - Lavender: `#9a8cc4`.
    - Chrome-grey: `#c9ced8`.
    - Rosette green: `#4f8f44`.
- **No text, numbers, logos, crowns or real-world branding.** The game draws runtime canvas textures onto named faces.

---

## Use-case tiers and triangle budgets

| Tier | Where it appears | Default triangle budget |
| --- | --- | --- |
| **Panel Hero** | Close-up on a UI stage, about 200 to 400px tall | under 900 |
| **Vehicle** (this batch only) | Driven on the world map, and shown in the Garage | under 1,500 |
| **Fairway Prop / Obstacle** | On the course, or in the garden at eye level | under 600 |
| **Background / Town Dressing** | At mid or far distance | under 400 |

---

## Technical contract (each `.mjs` file)

- **Imports.** Only `three` and, if wanted, `three/addons/utils/BufferGeometryUtils.js`, as bare specifiers. The game resolves them to three.js 0.180.0 through an import map. Nothing else: no other libraries, no network requests, no textures.
- **Exports.**
  - `export function createAsset(opts = {})` and `export default createAsset;`. It is synchronous, and returns one `THREE.Group` at its stated scale, in its rest pose, with every moving part at 0.
  - `export const rig`: an object naming each moving part, or `{}` for a static model.
    - A hinge, in degrees: `{ axis, range: [rest, active] }`.
    - A slide, in metres: `{ axis, range: [rest, active], type: 'slide' }`.
    - A full spin, in degrees: `{ axis, range: [0, 360], type: 'spin' }`.
  - `export const params`:
    - `colorway: { type: 'choice', default, options }`.
    - Colour slots: `{ type: 'color', default }`. A colour passed as `opts.<slot>` always overrides the colorway.
    - Where a card asks for one, a kind or form: `{ type: 'choice', default, options }`.
    - Where a card asks for one, a size knob: `{ type: 'number', default, min, max }`.
- **One module, many kinds.** Where a card lists kinds, one module builds every kind from `opts.kind`.
  - `rig` and the named faces then describe the **union** of all kinds.
  - A kind leaves out the groups and faces it doesn't have.
- **Moving parts.**
  - Each moving part is a `THREE.Group` whose `name` matches its key in `rig`.
  - A hinge or spin group's origin sits exactly on its pivot. Positive angles follow three.js's right-hand rule.
  - A slide group's origin starts at (0, 0, 0), with its geometry at its rest position.
- **Meshes and named faces.**
  - Merge the static geometry inside each group into as few meshes as possible.
  - Each **named face** is its own flat quad of 2 triangles, with that exact `name`. Its UVs run from (0, 0) bottom-left to (1, 1) top-right, it faces +z unless noted, it has a plain cream or dark vertex colour, and it uses the shared material.
- **Anchors.** Empty `THREE.Object3D` children with exact names, carrying no geometry, placed where the game needs a point.

---

## Deliverables and preview

- **Modules.** One `<slug>.mjs` per card.
- **Hero renders.** One `<slug>.png` per card at 1024x1024, in the rest pose:
  - a three-quarter view from front-right and slightly above;
  - a background of `#EFECE6`, with a soft shadow on the ground;
  - lit like `house-style.png`.
  - For a card with kinds, one picture with every kind in a row.
- **Moving parts check.** Move every part through its full range and check that nothing passes through the body or the ground.
- **Preview page.** One shared `preview.html`, using three.js 0.180.0 through an import map, with:
  - a model switcher and a turntable toggle;
  - a `kind` dropdown;
  - rig sliders, colorway and colour controls, and size knobs;
  - live triangle counts.
- **Serving.** Serve the preview over a local HTTP server that maps `.mjs` to `application/javascript` (e.g. `npx --yes serve .`). Do not open it from `file://`.

---

## Must have

### 1. Bonnet Mascots

- **File name:** `bonnet-mascot.mjs`
- **Use-case tier:** Panel Hero, under 500 triangles per kind.
- **Camera and visibility:**
  - Close up on the Garage's turntable.
  - Small on the cars on the world map, seen from 45 degrees overhead.
  - Every side shows.
- **World context:**
  - A hood ornament the player buys at the Garage, standing at the front of the car's bonnet.
  - The shop opens on 23 November, so this is the most urgent card.
  - All seven kinds must look like **one set**: stylised, chunky ornaments on matching bases, not toys.
- **Size and budget:** Each is about 0.16 m tall overall, inside a 0.14 x 0.14 m footprint, including its base.
- **Shape and key features:**
  - **The base, shared by every kind:**
    - A low stepped round plinth, 0.06 across x 0.025 tall, in chrome-grey.
    - A bezelled collar on top.
    - A short stem the figure rises from.
    - Its underside is flat at y = 0, so it sits on a bonnet.
  - **The figure** stands on the base, facing +z, which is the car's direction of travel:
    - `duck`: a plump duck, chest forward.
    - `flamingo`: a flamingo on one leg, neck in an S.
    - `star`: a chunky five-point star, tilted slightly forward, with bevelled points.
    - `rocket`: a finned rocket pointing up and forward.
    - `windmill`: a little windmill tower whose sails face forward.
    - `cow`: a cow's head and shoulders, cheerful, with small horns.
    - `cupcake`: a cupcake with a swirl of frosting and a cherry.
  - Every figure is in **two colours**: `a` is the main one and `b` the accent (beak, legs, flame, sails, nose, frosting).
- **Moving parts (`rig`):** `sails`: a spin on axis z, range [0, 360], on the `windmill` kind only, with the pivot at the sail hub. The game turns it as the car drives.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `kind`: a choice of `duck` (default), `flamingo`, `star`, `rocket`, `windmill`, `cow` or `cupcake`.
  - `colorway`:
    - `classic` (default): the figure in brass (`a`) with a cream accent (`b`), on a chrome-grey base.
    - `chrome`: a chrome-grey figure with a dark accent.
    - `painted`: the kind's own colours. The duck is cab yellow with a red beak; the flamingo candy pink with dark legs; the star cab yellow and red; the rocket cream and red; the windmill cream and wood; the cow cream and dark; the cupcake candy pink and red.
  - Colours that can each be set: `a`, `b`, `base`. The game passes `a` and `b` from the shop item.

### 2. Sweet Jar

- **File name:** `sweet-jar.mjs`
- **Use-case tier:** Fairway Prop (garden piece), under 600 triangles.
- **Camera and visibility:** In the player's garden, at eye level and from about 45 degrees. Every side shows.
- **World context:** A Volume One keepsake: a big old-fashioned shop sweet jar full of sprinkles. The player places it in the garden. **It is the only keepsake with no model today.**
- **Size and budget:** About 0.20 m across x 0.32 m tall. The game fits it to 0.4 m.
- **Shape and key features:**
  - A round-shouldered glass jar with a wide neck and a chunky screw lid with a knurled band.
  - A blank paper label band round its middle.
  - Inside, a fill of sprinkles: a solid inner mass faceted in five or six bright colours, as faces rather than separate pieces, visible through the glass.
- **Glass.** The jar's panes are meshes named `glass`, using the glass material in the house style.
- **Moving parts (`rig`):** `lid`: a hinge on axis x, range [0, -110], with the pivot at the back edge of the neck. At -110 the lid flips open, backward.
- **Named faces:** `label-face`, the label band's front, about 0.12 wide x 0.06 tall, curved round the jar as a flat quad set just proud of the glass.
- **Anchors:** None.
- **Options (`params`):**
  - `fill`: a number, default 0.8, min 0.2, max 1.0. It is how full the jar is.
  - `colorway`:
    - `shop` (default): red lid, cream label, mixed bright sprinkles.
    - `mint`: pond-green lid, pastel sprinkles.
    - `party`: navy lid, cab-yellow and candy-pink sprinkles.
  - Colours that can each be set: `lid`, `label`.

### 3. Teacup and Saucer

- **File name:** `teacup.mjs`
- **Use-case tier:** Fairway Prop (garden piece), under 600 triangles.
- **Camera and visibility:** On a shelf by the cottage door, at about head height, seen from slightly below and in front.
- **World context:** A fantasy companion (a little dragon) is found asleep curled up in a teacup. It is deliberately oversized: a teacup for a tiny dragon.
- **Size and budget:** The saucer is about 0.34 m across. The cup is 0.24 m across its rim and 0.15 m tall.
- **Gameplay clearances:** The cup is **open and hollow**, with a flat inner floor about 0.16 m across at y = 0.04, so a curled creature fits inside.
- **Shape and key features:**
  - A classic china teacup: a flared bowl on a short foot, a gilt rim band, a coloured band below the rim, and a chunky loop handle on the +x side.
  - A matching saucer with a raised centre ring the cup sits in, and a gilt rim.
- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:** `seat`, at the centre of the cup's inner floor. The companion is placed there.
- **Options (`params`):**
  - `colorway`:
    - `lilac` (default): cream china, brass gilt, lavender band.
    - `rose`: cream china, brass gilt, candy-pink band.
    - `willow`: cream china, brass gilt, navy band.
  - Colours that can each be set: `china`, `gilt`, `band`.

### 4. Fishing Float

- **File name:** `fishing-float.mjs`
- **Use-case tier:** Background prop, under 200 triangles. It is still the focus of the fishing view.
- **Camera and visibility:**
  - Close up, from the bank, for the whole of fishing.
  - The game bobs it, dips it and pulls it under; it sits in the water.
- **World context:** A classic quill fishing float, exaggerated so it reads at distance.
- **Size and budget:** About 0.05 m across x 0.22 m tall.
- **Shape and key features:**
  - A slim quill body: a swollen cream middle tapering to a thin red top.
  - A thin dark band at the waterline.
  - A tiny eyelet ring at the bottom.
  - The faces must stay crisp; the shape is eight-sided round.
- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:** `waterline`, on the axis at the dark band, about 35% of the way up. The game sets the water level there.
- **Options (`params`):**
  - `colorway`:
    - `classic` (default): cream body, red tip, dark band.
    - `night`: cream body, cab-yellow tip.
    - `fancy`: navy body, red tip.
  - Colours that can each be set: `body`, `tip`, `band`.

---

## Should have

### 5. Prize Rosette

- **File name:** `prize-rosette.mjs`
- **Use-case tier:** Fairway Prop, under 600 triangles for the board, and under 250 for one rosette.
- **Camera and visibility:**
  - Pinned on a car's windscreen or on a prize vegetable, seen from 45 degrees.
  - On a stake in the ground.
  - On the player's rosette board in the garden.
- **World context:** Show prizes from the car show and the vegetable show.
- **Size and budget:** One rosette is about 0.18 m across, with tails reaching 0.22 m below its centre.
- **Shape and key features:**
  - A pleated circular rosette in two rings, made as a ring of angled facets.
  - A round centre button, bezelled.
  - Two ribbon tails with notched ends.
  - Forms:
    - `stake`: the rosette at the top of a 0.6 m stake.
    - `pinned`: the rosette alone, standing upright with a flat back facing -z, for pinning to a surface. Its lowest point is at y = 0, and its centre is 0.22 above it.
    - `board`: a small wooden display board, 0.6 wide x 0.45 tall on two feet, holding up to five rosettes in a row.
- **Moving parts (`rig`):** None.
- **Named faces:** `centre-face`, the centre button, square, 0.07 x 0.07 m. On the board, `centre-face-0` to `centre-face-4`. The game writes the place on it.
- **Anchors:** On the board, `slot-0` to `slot-4`, which show which rosettes are present. The `count` knob below sets how many are built.
- **Options (`params`):**
  - `form`: a choice of `stake`, `pinned` (default) or `board`.
  - `count`: a number, default 3, min 1, max 5. Board only.
  - `colorway`:
    - `first` (default): navy.
    - `second`: red.
    - `third`: cab yellow.
    - `commended`: rosette green.
    - `best-in-show`: brass, with a cream outer ring.
  - Colours that can each be set: `ring`, `outer`, `button`, `tails`. On the board, each rosette takes the colorway the game asks for, as `opts.colors`: an array of up to five hex colours.

### 6. Golf Pin and Cup (course scale)

- **File name:** `golf-pin.mjs`
- **Use-case tier:** Fairway Prop, under 400 triangles.
- **Scale:** **Course units, not metres.** The ball is 0.56 across and the cup 1.16 across. The game places this model at exactly these sizes.
- **Camera and visibility:** Seen from 45 degrees overhead on every hole; it is the goal the player aims at.
- **World context:**
  - It replaces the recoloured soccer corner flag every hole uses today.
  - Polyfork has no golf models at all, so this is the game's own pin.
- **Size and budget:** The pole is 3.0 tall. The flag is 0.9 wide x 0.6 tall. The cup liner is 1.16 across.
- **Shape and key features:**
  - A slim pole, eight-sided, with a ball finial on top and a ferrule at its foot.
  - A rectangular flag on the pole's top, with a slight wave in two bent faces.
  - A cup liner: a flush ring at y = 0, with a dark inside that reads as a hole, and a cream rim band 0.06 wide.
  - The pole stands in the cup's centre.
- **Moving parts (`rig`):**
  - `pole`: a hinge on axis x, range [0, 12], with the pivot at the pole's foot (0, 0, 0). The pole and flag lean when a putt drops.
  - `flag`: a hinge on axis y, range [0, 360], with the pivot on the pole's axis, so the flag can turn to the wind.
- **Named faces:** `flag-face`, the flag's front, 0.85 x 0.55, set just proud of the cloth on both sides (two quads named `flag-face` and `flag-face-back`). The game draws the province's emblem on it.
- **Anchors:** `cup`, at (0, 0, 0).
- **Options (`params`):**
  - `colorway`:
    - `classic` (default): cream pole, red flag, dark cup, cream rim.
    - `royal`: brass pole, navy flag.
    - `candy`: cream pole, candy-pink flag.
  - Colours that can each be set: `pole`, `flag`, `rim`.

### 7. Golf Cart (an unlockable car)

- **File name:** `golf-cart.mjs`
- **Use-case tier:** Vehicle, under 1,500 triangles.
- **Camera and visibility:**
  - Driven on the world map, from 45 degrees overhead.
  - On the Garage's turntable, close up.
- **World context:**
  - A car the player earns, driven exactly like the other cars.
  - Its decals and trims are added by the game from its shape. **Keep the body's sides clean**: one smooth panel per side between the wheels.
- **Size and budget:** About 1.25 m wide x 1.80 m tall to the roof x 2.40 m long.
- **Gameplay clearances:**
  - **Long along z**, with its front at +z. The wheels' bottoms are at y = 0.
  - This is the motor pool's contract: every car is built this way.
- **Shape and key features:**
  - A classic two-seat golf cart:
    - a fringed canopy roof on four slim posts;
    - a bench seat;
    - a short rounded bonnet with two round headlamps;
    - a rear bag rack holding a golf bag, the bag made as part of the cart.
  - Small fat tyres.
  - Chrome bumpers.
- **Moving parts (`rig`):**
  - `wheel-fl`, `wheel-fr`, `wheel-rl` and `wheel-rr`: each a spin on axis x, range [0, 360], with its pivot at its wheel's centre.
  - `steer-fl` and `steer-fr`: each a hinge on axis y, range [-30, 30], with its pivot at its front wheel's centre. Each front wheel's spin group sits inside its steer group.
  - **These exact names are required:** the game drives any car with `wheel-*` and `steer-*` parts.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `clubhouse` (default): cream body, pond-green canopy, wood seat.
    - `country-club`: navy body, cream canopy.
    - `sherbet`: candy-pink body, cream canopy with a red fringe.
  - Colours that can each be set: `body`, `canopy`, `seat`, `trim`.

### 8. Car Accessories

- **File name:** `car-accessories.mjs`
- **Use-case tier:** Background, under 300 triangles per kind.
- **Camera and visibility:** On cars in the Garage and on the map. The game places each one on a car from that car's measurements.
- **World context:** Trims a player can buy for their car. Whitewall tyres and the chrome strip stay as they are now, drawn by the game.
- **Size and budget:** Each kind is at real size, for a car about 4 m long.
- **Shape and key features:**
  - `roof-rack`: two crossbars with feet, and a rail frame. Its width is the `width` knob, and it is 1.1 m long front to back. Its feet sit at y = 0.
  - `spotlamp`: a round spotlamp on a short bracket, 0.16 m across, its lens bezelled and facing +z.
  - `mud-flap`: a rubber flap 0.28 wide x 0.32 tall, hanging from a top bracket. Its origin is at the bracket's centre, and the flap hangs down to y = -0.32 (an exception: it hangs from where it is fixed).
  - `bonnet-scoop`: an air scoop 0.5 wide x 0.12 tall x 0.6 long, with a dark mouth facing +z. Its underside is flat at y = 0.
- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `kind`: a choice of `roof-rack` (default), `spotlamp`, `mud-flap` or `bonnet-scoop`.
  - `width`: a number, default 1.2, min 0.9, max 1.6. Roof rack only.
  - `colorway`:
    - `chrome` (default): chrome-grey with dark details.
    - `black`: dark, with chrome-grey details.
    - `brass`: brass, with dark details.
  - Colours that can each be set: `main`, `detail`.

### 9. Companion Wear

- **File name:** `companion-wear.mjs`
- **Use-case tier:** Background, under 250 triangles per kind.
- **Camera and visibility:** Worn by companion animals in the garden and following the player, seen from 45 degrees and close up on the care card.
- **World context:**
  - Small things a companion can wear.
  - They are worn on the animal's neck or head joint, so **origins are at the joint, not at y = 0**.
- **Size and budget:** Neck pieces fit round a neck of radius `radius`.
- **Shape and key features:**
  - `bandana`: a folded triangle scarf tied round the neck. The point hangs down at +z, and a little knot sits at the back (-z).
  - `bow`: a chunky bow, 0.08 m across, sitting on top of the neck at the back of the head. Its origin is at the bow's centre.
  - `bell-collar`: a collar band with a round brass bell hanging at +z.
  - `little-hat`: a small round-crowned hat with a band, 0.08 m across the brim. Its origin is at the brim's centre, and it sits on top of the head.
- **Moving parts (`rig`):** `bell`: a hinge on axis x, range [-25, 25], on the bell collar, with the pivot where the bell hangs.
- **Named faces:** None.
- **Anchors:** None.
- **Origin:**
  - Neck pieces (`bandana`, `bell-collar`): the centre of the neck ring at (0, 0, 0). The ring lies in the x-z plane, tilted 15 degrees forward.
  - Head pieces (`bow`, `little-hat`): the piece's own base centre at (0, 0, 0).
- **Options (`params`):**
  - `kind`: a choice of `bandana` (default), `bow`, `bell-collar` or `little-hat`.
  - `radius`: a number, default 0.07, min 0.03, max 0.14. Neck pieces only.
  - `colorway`:
    - `red` (default): red with cream details.
    - `navy`: navy with cream.
    - `gingham`: cream and red faceted check, made with alternate face colours.
    - `pond`: pond green with cream.
  - Colours that can each be set: `main`, `detail`.

---

## Nice to have

### 10. Garden Gnome Cast

- **File name:** `gnome.mjs`
- **Use-case tier:** Fairway Prop, under 700 triangles per pose.
- **Camera and visibility:**
  - Hidden round the town for players to find, seen from eye level and 45 degrees.
  - Shown up close on the census card.
- **World context:**
  - Ceramic garden gnome **statues**, not living characters. They are kind and a little cheeky, never creepy.
  - There is one shared body style, and each named gnome has its own pose and prop.
  - **If time is short, build the first 12.**
- **Size and budget:** About 0.42 m tall, with a round base 0.2 across.
- **Shape and key features:**
  - A chunky gnome on a low round plinth: a tall pointed hat (its tip can droop), a big beard, a round nose, a belted coat and boots.
  - A glazed look, made with slightly brighter faces on the tops.
  - Each pose below is a fixed pose with its prop. The props need no text.

  | `pose` | Pose and prop |
  | --- | --- |
  | `humphrey` | Reading a blank newspaper |
  | `dimity` | Crouched under an oversized spotted mushroom cap |
  | `old-tuppence` | Fishing with a little rod |
  | `barrow` | Pushing an empty wheelbarrow |
  | `ottoline` | Looking through binoculars |
  | `fennimore` | Sitting on a tiny suitcase |
  | `mabel` | Holding a watering can, mid-pour |
  | `cuthbert` | Asleep, in a nightcap, leaning on a tiny pillow |
  | `agnes` | Holding a teacup and saucer |
  | `percival` | Saluting smartly |
  | `bramble` | Walking a snail on a lead (the snail included) |
  | `dot` | Pointing at nothing in particular |
  | `ignatius` | Reading a blank map, upside down |
  | `winifred` | Holding up a lantern |
  | `gussie` | A golf club over the shoulder |
  | `pip` | Holding the hand of a smaller gnome |
  | `wendell` | Standing on a tiny ladder |
  | `thistle` | A little bird sitting on her hat |
  | `morris` | Playing an accordion |
  | `nell` | Sunbathing, leaning back, in sunglasses |
  | `lumpkin` | Holding a blank scorecard and a pencil |
  | `barnacle` | Sitting in a tiny rowboat, on the grass |
  | `clod` | Digging with a spade |
  | `marigold` | Under an open umbrella |

- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `pose`: a choice of the ids above, default `humphrey`.
  - `colorway`:
    - `classic` (default): red hat, navy coat, wood trousers, cream beard.
    - `meadow`: pond-green hat, cab-yellow coat.
    - `berry`: candy-pink hat, lavender coat.
    - `autumn`: cab-yellow hat, red coat.
  - Colours that can each be set: `hat`, `coat`, `trousers`, `beard`, `prop`.

### 11. Fête Kit

- **File name:** `fete-kit.mjs`
- **Use-case tier:** varies by kind; see below.
- **Camera and visibility:** At the car show, the vegetable show and the cook-off, in town and the provinces, seen from 45 degrees.
- **World context:** Village show-day pieces Polyfork doesn't have. Its bunting, string lights, trestle tables, cake stands and hay bales are already in use.
- **Shape and key features:**
  - `marquee`: Fairway, under 600 triangles. A white show marquee, about 4 x 4 m and 3.2 m to its peak. Open sides, a scalloped valance, a centre pole and four corner poles, guy ropes to pegs.
  - `judging-table`: Fairway, under 600 triangles. A table 2.0 m long with a skirted tablecloth to the ground, and a small card holder at the front. Its top surface is at 0.75 m.
  - `chili-pot`: Fairway, under 600 triangles. A big stew pot, 0.45 m across, on a two-burner camp stove, with a ladle.
  - `entry-card`: Background, under 100 triangles. A folded show card, 0.12 wide x 0.08 tall, on a tiny stand.
  - `trophy-cup`: Panel Hero, under 600 triangles. A two-handled cup, 0.35 m tall, on a stepped plinth, with a ribbon tied on one handle.
- **Moving parts (`rig`):** `lid`, on the chili pot: a slide on axis y, range [0, 0.12]. The lid lifts and steam comes out (the game draws the steam).
- **Named faces:**
  - `card-face`, on the entry card: 0.11 x 0.07.
  - `holder-face`, on the judging table's card holder: 0.2 x 0.1.
  - `plate-face`, the trophy's plinth plate: 0.12 x 0.04.
- **Anchors:** On the judging table, `entry-0` to `entry-2`: three evenly spaced spots on its top, for the judged entries.
- **Options (`params`):**
  - `kind`: a choice of `marquee` (default), `judging-table`, `chili-pot`, `entry-card` or `trophy-cup`.
  - `colorway`:
    - `village` (default): cream canvas and cloth, red trim, a brass cup.
    - `gingham`: red and cream check on the cloth and valance, made with alternate face colours.
    - `royal`: navy trim, a brass cup.
  - Colours that can each be set: `canvas`, `trim`, `metal`.

### 12. Bakes

- **File name:** `bakes.mjs`
- **Use-case tier:** Fairway Prop, under 500 triangles per kind.
- **Camera and visibility:** Fondant Hills' bake-off judging, on a cake stand, close up.
- **World context:** Two bakes the judging needs that today borrow the layer cake and the cupcake.
- **Size and budget:**
  - The sponge is about 0.24 m across x 0.12 m tall.
  - The meringue tower is about 0.18 m across x 0.30 m tall.
- **Shape and key features:**
  - `sponge`: a two-layer round sponge with a jam-and-cream middle showing at the side, dusted on top (a paler top face).
  - `meringue`: a tall, slightly wonky stacked meringue tower of three or four swirled tiers, with a cherry on top.
  - It is meant to look precarious: the game tips it in the "lean" moment.
- **Moving parts (`rig`):** `tower`, on the meringue: a hinge on axis z, range [0, 12], with the pivot at its base. It leans.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `kind`: a choice of `sponge` (default) or `meringue`.
  - `colorway`:
    - `classic` (default): golden sponge with red jam, cream meringue.
    - `strawberry`: candy-pink cream.
    - `lemon`: cab-yellow filling.
  - Colours that can each be set: `bake`, `filling`, `topping`.

### 13. Ministry and Post Props

- **File name:** `ministry-props.mjs`
- **Use-case tier:** Panel Hero for `rubber-stamp`, `envelope` and `postcard` (shown on desk panels, up close). Background for the others.
- **Camera and visibility:** On the Ministry's desks, the Post Office counter and in the garden as keepsakes.
- **World context:** The paperwork props the game's jokes run on.
- **Shape and key features:**
  - `rubber-stamp`: under 400 triangles.
    - A wooden-handled office stamp with a round knob, standing on a hinged tin ink pad.
    - The stamp is 0.11 m tall; the pad is 0.12 x 0.08 m.
  - `envelope`: under 100 triangles. A sealed envelope, 0.16 x 0.11 m, lying flat, with its flap visible and a round wax seal (a plain disc, no emblem).
  - `postcard`: under 60 triangles. A card, 0.15 x 0.10 m, with slightly rounded corners and a tiny curl at one corner.
  - `sash`: under 300 triangles. A ceremonial sash hanging over a short wooden stand, 0.5 m tall, with a fringe at its ends.
  - `plaque-post`: under 300 triangles. A bronze plaque, 0.4 x 0.3 m, on a sloped top over a short wooden post, 1.0 m tall, with four rivets.
  - `old-boot`: under 300 triangles. A waterlogged old boot for fishing junk: a squashed toe, a drooping tongue, a lace trailing. Funny, not grim.
- **Moving parts (`rig`):**
  - `stamp`: a slide on axis y, range [0, -0.03], on the rubber stamp only. The stamp presses down onto the pad.
  - `pad-lid`: a hinge on axis x, range [0, -100], with the pivot at the back of the ink pad. The lid opens.
- **Named faces:**
  - `seal-face`, on the envelope's seal: 0.03 square.
  - `front-face` and `back-face`, on the postcard: the full card. `back-face` faces -z.
  - `plaque-face`, on the plaque: 0.36 x 0.26.
  - `sash-face`, on the sash's front panel: 0.08 x 0.25.
- **Anchors:** None.
- **Options (`params`):**
  - `kind`: a choice of `rubber-stamp` (default), `envelope`, `postcard`, `sash`, `plaque-post` or `old-boot`.
  - `colorway`:
    - `ministry` (default): wood, brass, red ink, cream paper, a red seal, a navy sash with brass fringe.
    - `post`: navy and cream.
    - `plain`: wood and cream.
  - Colours that can each be set: `main`, `trim`, `paper`.

### 14. Garden Oddities

- **File name:** `garden-oddities.mjs`
- **Use-case tier:** Fairway Prop (garden piece), under 500 triangles per kind and stage.
- **Camera and visibility:** In the player's garden and vegetable beds, at eye level and from 45 degrees.
- **World context:** Plants and features the garden's design names that Polyfork doesn't have.
- **Shape and key features:**
  - `tulip`:
    - A tulip with a cup-shaped flower head on a stem with two broad leaves, 0.35 m tall when ripe.
    - **The flower head is its own group**, so it turns to follow the wind: it is Windmill Canton's oddity seed.
  - `tee-tree`:
    - A whimsical little shrub whose blossoms are golf tees in bright colours, sprouting along its branches.
    - About 0.9 m tall when ripe.
    - Clearly a plant, clearly made of tees, charming rather than spiky.
  - `radish`: a radish crop: a leafy rosette with a round red radish top peeking out of the soil, 0.2 m tall.
  - `sundial`: a stone pedestal sundial, 0.9 m tall, with a brass dial and gnomon.
  - `topiary`: a clipped shrub in a square planter, 1.0 m tall, shaped by `shape`.
- **Growth stages.** `tulip`, `tee-tree` and `radish` are crops. They take `stage`:
  - `sprout`: two leaves, about 15% of full height.
  - `young`: about 45%, leaves only.
  - `leafy`: about 75%, with a bud.
  - `ripe`: in full flower or fruit.

  These are the same stage names the garden's beds already use.
- **Moving parts (`rig`):** `head`, on the tulip only:
  - a hinge on axis y, range [0, 360], with the pivot at the top of the stem;
  - the head sits inside it with a small fixed forward tilt.
- **Named faces:** `dial-face`, on the sundial's dial: 0.3 square, facing +y.
- **Anchors:** None.
- **Options (`params`):**
  - `kind`: a choice of `tulip` (default), `tee-tree`, `radish`, `sundial` or `topiary`.
  - `stage`: a choice of `sprout`, `young`, `leafy` or `ripe` (default).
  - `shape`: a choice of `ball` (default), `cone`, `duck` or `golf-ball` (a dimpled sphere on a tee). Topiary only.
  - `colorway`:
    - `classic` (default): red tulip, mixed bright tees, stone sundial.
    - `pastel`: candy-pink tulip, pastel tees.
    - `canton`: two-tone striped tulip petals in red and cream, all-white tees.
  - Colours that can each be set: `flower`, `leaf`, `stone`.

---

## Optional: Batch C, Companions

These only if everything above is done. Every companion tier already has animals, so these widen the catalogue rather than fill a gap. Each one needs **named joint groups** so the game can pose it: idle, walk, sit, sleep and a happy hop are all posed from these joints.

- **Use-case tier:** Fairway Prop, under 1,500 triangles each.
- **Size:** Real size, about 0.3 to 0.9 m long; the game resizes each to companion size.
- **Joints:** Each joint is a hinge group named in `rig`, with its pivot exactly at the joint and its axis given. Forelegs and hind legs swing on axis x.
  - **Four-legged animals:**
    - `Neck`, `Head`, `Tail`, `TailTip`, `LeftEar` and `RightEar`;
    - `LeftFrontUpLeg` and `LeftFrontLeg`, with the right-hand matches;
    - `LeftHindUpLeg`, `LeftHindLeg` and `LeftHindHock`, with the right-hand matches.
  - **Birds:**
    - `Neck`, `Head` and `Tail`;
    - `LeftUpLeg` and `LeftLeg`, with the right-hand matches;
    - `LeftWing` and `LeftWingTip`, with the right-hand matches.
  - A left joint's range is the mirror of its right twin's.
- **Animals, in order:**
  1. `tortoise` (four-legged, plus `Shell` as a static group, with the head tucking in on `Neck`).
  2. `hedgehog` (four-legged).
  3. `alpaca` (four-legged).
  4. `guinea-pig` (four-legged, with no tail).
  5. `flamingo` (a bird, standing on one leg as its rest pose).
- **Options:**
  - Coat colorways: two or three per animal.
  - Colours that can each be set: `coat`, `markings`, `eyes`.
- **Other rules:** The animals look friendly, with big gentle eyes. Nothing scary.

---

## Acceptance checks (run on every model before handoff)

- [ ] `import { createAsset, rig, params } from './<slug>.mjs'` works in `preview.html` with three.js 0.180.0 from an import map, and so does the default export.
- [ ] `createAsset()` returns one `THREE.Group` at its stated scale: real metres, or course units for the golf pin. Its lowest vertex is at y = 0, except the companion wear and the mud flap, which are at their stated origins.
- [ ] Every kind, form, pose and stage builds, and each is under its budget.
- [ ] Every mesh uses the one shared material, except the sweet jar's `glass`.
- [ ] Every key in `rig` matches a `THREE.Group` of that name, moves in the direction described across its whole range, and never passes through the body or the ground.
- [ ] The golf cart has `wheel-fl`, `wheel-fr`, `wheel-rl`, `wheel-rr`, `steer-fl` and `steer-fr`, each turning correctly, with the front spins inside the steers.
- [ ] Every named face is its own flat quad of 2 triangles, with UVs from 0 to 1, at the requested size. Every anchor is an empty `Object3D` with the exact name.
- [ ] Every `colorway` changes the colours, the defaults match the brief, and colours passed one by one override the colorway.
- [ ] There is no text, numbers, textures or branding on any model.
- [ ] Each `<slug>.png` placed beside `house-style.png` looks like part of the same set and reads clearly at about 200px tall.

**What to hand back:** for each card, `<slug>.mjs` and `<slug>.png`, plus one shared `preview.html`.
