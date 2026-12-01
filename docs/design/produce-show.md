# The Produce Show: vegetables that grow, treatments, the Almanac and the show

Status: **built (2026-11-25)**. All five phases are on main; each has an "as built" section below. Sections 1 to 8 are the original design, kept as written.

Mockups (made from models already in the game, no new models):
- `bed-crops-mock.png`: today's plant beside the ripe vegetables placed into it;
- `veg-growth-and-silly.png`: the zucchini and the chilli growing, plus the first silly round;
- `veg-treatments-2.png`: each vegetable's signature treatment, the finishes and the faces.

## Why

Five garden plants (carrot, broccoli, chilli, zucchini, eggplant) grow as one generic Polyfork plant, `bed-crop-plant`, told apart only by leaf colour. Its ripe stage adds a gold flower head and seed ears, so every one of them looks like the same flower.

The vegetable models already exist (`carrot-1f7e61`, `broccoli-69c8b6`, `chili-pepper-3d7469`, `zucchini-6b2fbf`, `eggplant-0a3892`). The game uses them only in the seed picker and on the gift plinth.

The fix grows into a feature:
- the vegetables appear on the plant and grow over time;
- the player can treat a plant to get silly variants;
- the Almanac collects every variant grown;
- the Produce Show, long planned (`docs/rpg-design.md` 12.3 and 19.6: "the zucchini show"), gives them somewhere to go.

## Owner's direction (2026-11-24)

1. Vegetables grow big over time, and the count can change. "We can get creative with it."
2. Treatments let the player change a vegetable into variants. "I want this to get silly — some veg get really big with crazy, nonsensical effects."
3. Faces are the favourite. Floating is fun. A faint-outline "invisible" vegetable is wanted. The straight Noodle Zucchini was not different enough; curled, it might be (now the Snailchini).
4. Colours and finishes go beyond the five sold: holo, sparkle and other kinds of finish.
5. It layers onto the Produce Show, which is not built.

## 1. The plant: the vegetables on it

- **The model.** Each plant keeps its leaves from `bed-crop-plant`. The vegetables are their own models, placed on it by a small dressing module, `src/game/crop-dress.js`, the same pattern as `car-finish.js`'s `dressCar`. The ripe stage uses the plant's **leafy** geometry, so the gold flower head goes.
- **The carrot drops the leaf plant entirely.** Three or four carrot models are sunk into the soil, so their orange shoulders and their own tops show (see `bed-crops-mock.png`).
- **Placement** is seeded by the spot and the day sown: a slight turn, which pod is reddest, which side a zucchini lies on. No two plants of a kind look the same, and every device draws them the same.
- **Later, optional:** proper per-plant models from planning doc model-brief-bed-crops, if one plant (the zucchini is likeliest) still reads poorly.

### Growth over time

A plant ripens on its `days` as now. After that it may stand as long as the player likes (a plant never wilts or dies).

**It keeps changing every day for 7 days, then stays as it is** (owner, 2026-11-24: a month was too long for a returning player to see progress). A player who comes back the next day always finds something new on a ripe plant.

| Plant | Growing (from leafy) | Ripe (day 0) | Day 2 | Day 4 | Day 7 (cap) |
| --- | --- | --- | --- | --- | --- |
| Zucchini | one, thumb-sized | 1 | 1, 1.5× | 1 at 2×, a second appears | a marrow at 2.5×, and the second |
| Chilli | 2 small green pods | 3 pods, 2 red | 4 pods, 3 red | 6 pods, 4 red | 7 pods, all red |
| Eggplant | a small green bud | 2 | 2, 1.15× | 3 | 3, 1.4× |
| Broccoli | a small green button | 1 head | 1.2× | 1.4× | 1.6× |
| Carrot | tops only | 3 shoulders | 3, fatter | 4 | 4, 1.3× |

Between those days the change is spread out: each day adds a little (one pod, one more red, a bit of size), so no day looks the same as the last.

- **Giant** (Grandma's Secret Feed) is the one long game. It keeps growing past day 7, to its 4× size at **day 14**, for the show's Heaviest class.
- **The pumpkin** today grows for a month (`grows`, by its `scale` knob). It should move to the same 7 days, with Giant's 14 for a giant pumpkin, so the garden runs on one clock.
- The rest of the garden's plants keep their own models and rules. The table is the pattern to extend to others later (the turnip, the tomato).

## 2. Treatments

A treatment is a garden consumable: a tonic, a feed, a powder. The player uses one on a plant while it is growing, and it decides what the vegetables become when they ripen.

- **When.** One treatment at **young** and one at **leafy**: at most two per plant. Nothing can be done to a ripe plant; it has made up its mind.
- **How.** Tap a growing plant, choose "Tend", and pick from the treatments held. The plant gives a small reaction straight away (a shiver, a puff, a hiccup), so the player knows it took.
- **Never a loss.** No treatment harms a plant or makes it worse. The worst outcome is "Highly Commended" at the show.

The mockups name each effect, but the names are placeholders for the owner's pass.

### 2.1 Signature treatments, one per vegetable

Each vegetable has one effect that only it can do. That is the reason to grow all five.

| Vegetable | Variant | Treatment | What happens |
| --- | --- | --- | --- |
| Zucchini | **Snailchini** | Curl Cream | It winds into a flat spiral on the soil, like a garden hose; at its 7-day cap, it is a coil the width of the bed. |
| Eggplant | **Actual Egg** | Hen's Blessing | The eggplants come up white and egg-shaped (the first eggplants were). Now and then one wobbles. |
| Broccoli | **Cloud Broccoli** | Fair Weather Feed | The head comes up white and fluffy and floats above the stalk like a small cloud. |
| Carrot | **Upside-Down Carrot** | Topsy Tonic | The carrots grow up out of the soil, root first, the leaves underground. |
| Chilli | **Ember Chilli** | Dragon's Breath | Orange-hot pods that glow, with sparks drifting up. |

### 2.2 Presence: how it sits in the world (any vegetable)

| Effect | Treatment | What happens |
| --- | --- | --- |
| **Floating** | Moon Water | The vegetables come loose and drift above the bed, bobbing slowly. |
| **Ghost** | Vanishing Cream | Only a faint outline, see-through. Clear on a sunny day, gone at night except for a shimmer. |
| **Wobbly** | Jelly Feed | Every vegetable jiggles like a jelly when the player walks past. |
| **Spinning** | Weathervane Feed | The vegetables turn slowly, all the same way, like a weathervane. |
| **Shy** | Hush Powder | They duck behind the leaves when the player comes near and peek out when they leave. |
| **Hopping** | Spring Feed | A little hop every few seconds, out of time with each other. |
| **Musical** | Brass Band Feed | They bob in time to a tune only they can hear, with tiny notes floating up. |

### 2.3 Shape

| Effect | Treatment | What happens |
| --- | --- | --- |
| **Giant** | Grandma's Secret Feed | Keeps growing past the 7-day cap, to 4× the vegetable at day 14, spilling over the bed's edge. The show's Heaviest class. |
| **Tiny** | Thimble Feed | Twice as many, a quarter of the size: a bed of miniatures. |
| **Twins** | Double Dose | Each vegetable grows as a joined pair. |
| **Squashed** | Flatiron Powder | Short and round: a ball-shaped zucchini, a pancake carrot. |
| **Stretched** | Stretch Juice | Long and thin. On the zucchini, curled with Curl Cream, it becomes a long coil. |

### 2.4 Colour and finish

- **Colours:** Paintbox Powder (every vegetable a different colour), Midnight (near-black), Bleached (white), Inside Out (the colours swapped: a green carrot with orange leaves), Stripes (two-tone bands).
- **Finishes:** the five the counter already sells as treatments: Glitter (sparkle), Glazed, Velvet, Frosted (Frost only) and Glow. New finishes for vegetables:
  - **Prism**: an oily rainbow sheen;
  - **Polka**: spots;
  - **Marble**: veined, like a statue;
  - **Chocolate**: brown and glossy, a fondant-shop joke;
  - **Pearl**: soft white shine.
- **The bands question.** Silver, gold and holographic are the championship bands today: won, never sold (decision 20 of `home-garden-counter.md`). A holo broccoli and a gold zucchini are mocked up in `veg-treatments-2.png`. See "For the owner" (2).

### 2.5 Faces and dressing (the owner's favourite)

| Effect | Treatment | What happens |
| --- | --- | --- |
| **Face** | Tickle Tonic | Googly eyes on every vegetable. They follow the player around the garden, blink now and then, and look at each other when nobody is near. |
| **Moustache** | Moustache Wax | A moustache (handlebar, walrus or pencil, seeded). Goes with a face. |
| **Sleepy** | Lullaby Feed | Eyes closed, a slow breathing bob. |
| **Singing** | Choir Feed | Open mouths, a hum when the player is close (the voices system's soft chime, not words). |
| **Dressed** | any companion accessory | A held accessory (a party hat, a bow tie, a little hat) can be put on the biggest vegetable. It costs nothing and uses up nothing: the accessory is lent. |

With a face on, each vegetable reacts. Chillies blush redder when stared at. A Ghost with a face is only two eyes floating in the bed.

### 2.6 Hybrids: two treatments make a named variant

Every pair of treatments makes something. Most pairs simply add up (Glitter plus Floating is a floating glittery vegetable). Some pairs are **named hybrids** with a twist of their own, and the Almanac lists them as hidden entries until found.

| Pair | Hybrid | The twist |
| --- | --- | --- |
| Floating + Face | **The Daydreamer** | Drifts with its eyes half closed, sometimes bumping into the others |
| Ghost + Face | **The Haunt** | Only the eyes and the moustache show |
| Giant + Face | **The Big Cheese** | One huge vegetable with a face; the others gather round it |
| Curl Cream + Stretch Juice | **The Garden Hose** | A coil so long it loops round the bed |
| Dragon's Breath + Glow | **The Bonfire** | The sparks become small flames; the garden lights up at night |
| Hen's Blessing + Twins | **Double Yolk** | Joined white eggs |
| Fair Weather Feed + Ghost | **Fog** | A faint cloud that drifts across the garden and back |
| Topsy Tonic + Hopping | **The Escapee** | Upside-down carrots that hop a little further from the bed each day, to the edge of the spot |
| Musical + Twins | **The Duet** | Pairs that bob out of time and then in time |
| Paintbox + Glitter | **The Disco** | Each vegetable a colour, sparkling, and Brass Band's notes if a third is ever allowed |

The full table (every pair, about 300 for 25 treatments) is worked out in code: each effect is a layer (shape, presence, colour, finish, face), and two layers stack. Only the named hybrids are written by hand, about 20 to start.

## 3. The Gardener's Almanac

- A book in the garden shed (or the Compendium's shelf, `src/rpg/compendium/shelf.js`).
- It has one page per vegetable, with the plain plant, each treatment's variant and the named hybrids. Hybrids show as silhouettes with a riddle hint until grown.
- Its entries are filled by **ripening**, not by picking, so a player never has to pick something they love to log it.
- Milestones of entries earn keepsakes and Ministry marks (to be set with the rest of the rewards), and finishing a vegetable's page earns its seed packet in gold.
- On a computer the book shows one spread at a time: two rows of four cards, turned with the arrows under a dashed rule ("Page 1 of 4", a paper flick as it turns). Changing the vegetable or the tab goes back to the first spread. Owner's decision (2026-11-30): all of a page's 32 tonic cards at once ran the book to about 1,700px beside a 200px panel, which pushed the panel and its Close key below the screen; paging won over a book that scrolls inside its frame. A phone keeps its sheet, two across.

## 4. The Produce Show

The car show already has the machinery: three townsfolk judge by temperament, rosettes run from Highly Commended to Best in Show, an agreed rival enters beside you, and pay goes by day claims (`src/rpg/pastimes/show.js`). The Produce Show is its twin.

- **When and where.** The **middle weekend** of each month (the car show has the last), at Puttington's schoolhouse: trestle tables in the school hall and the playing field outside (owner, 2026-11-24).
- **Entering.** Pick a ripe plant still standing in the garden. **Entering does not pick it**: the plant goes to the show and comes home. A player who has picked everything can still enter from the basket, with the plain vegetable only.
- **Classes,** one vegetable a class, each judged on its own, all on one show day:
  - **Heaviest:** size and age; Giant wins it. Plain scoring, the one class not judged by taste.
  - **Most Peculiar:** the judges' taste, below.
  - **Best Dressed:** faces, moustaches and lent accessories.
  - **Best in Show:** across the classes.
- **Judges by temperament,** on the car show's pattern (`markOf`):

  | Temperament | Likes |
  | --- | --- |
  | sunny | faces, bright colours, anything dressed |
  | proper | plain and big; one finish at most, Glazed or Pearl for preference |
  | shy | quiet effects: Ghost, Frosted, Velvet, Sleepy, Shy |
  | prickly | one treatment only, done well, and nothing that moves |
  | mischief | the strangest thing on the table: hybrids, Upside-Down, Floating, Escapee |

- **Rivals.** A vegetable challenge joins the rival kinds (`src/rpg/rivals.js`). The rival's entry is seeded from the day and the person, as the car show's is.
- **Rosettes** use the existing tiers and British colours (`src/lib/rosette.js`). A rosette hangs on the garden spot's tag ("First Prize, Most Peculiar, March").
- **Pay** uses claims under the show's Saturday, on `SHOW_PAY`'s pattern, upgrades paying only the difference.

## 5. Where treatments come from

There are three ways (a decision for the owner, see "For the owner" (1)):

- **The counter:** a new "Garden tonics" group on the Seeds shelf of Home & Garden, with 2 or 3 new each month, dealt like the seeds and in season (Frosted in Frost).
- **Earned:**
  - show rosettes pay a treatment;
  - a rival at Grudging Respect gives their own secret feed;
  - festival champions get the seasonal one;
  - Hollis Marrow gives one when the player first grows each vegetable.
- **Gifts:** neighbours who garden give one now and then (the gifts system).

## 6. Picking

Settled (owner, 2026-11-24): the middle option.
- picking gives one vegetable to the basket, as now;
- a plant left standing to its cap (7 days) gives two;
- a Giant at 14 days gives three.

Treatments never change what a picked vegetable is worth as a gift or a dish. It is a carrot either way (a Carrot With a Face is "a carrot, looking at you").

## 7. How it is built

- **`src/game/crop-dress.js` (pure, three.js passed in):** places the vegetable models on a plant from the plant, its age and its treatments. It works as `dressCar` does: one function, a group named `crop` added to the plant, and `undress` to take it off.
- **Effects as layers:**
  - shape: scale, a vertex bend for the coil, twins as a mirrored copy;
  - colour: vertex-colour swaps;
  - finish: the existing surface code (`applySurface`), with new surfaces added for Prism, Polka, Marble, Chocolate and Pearl;
  - presence: a per-frame transform in the garden scene's tick (float, wobble, hop, spin, shy);
  - Ghost: a transparent material with an edge outline;
  - faces: primitives (eyes, moustache, mouth) placed on the vegetable's surface, facing out, turned toward the player in the tick.
- **Save:** a garden spot gains `treat: [id, id]`, at most two; the spot keeps `{ plant, day, picked? }` as now. The Almanac is worked out from the Ledger (a `garden.ripened` fact with the plant and its treatments), so it needs no store of its own. Save format 13 (main is at 12).
- **Performance:** the produce models are 220 to 500 triangles each. At most 7 vegetables on a plant and 9 plants in the garden is under 30,000 triangles. Faces are 4 to 8 small spheres each. On phones the per-frame effects run only for plants in view.
- **Layers:**
  - `src/game/crop-dress.js` and the effects stay outside `src/rpg`;
  - the treatments, the Almanac and the show live in `src/rpg`;
  - the shop's tonic pieces are a new home kind, `tonic`, in `src/economy/home-garden.js`, following the existing kinds' rules (APPEND-ONLY bases, a price, a season).

## 8. Phases

1. **Vegetables on the plant.** `crop-dress`, growth by age for the five, and the carrot as carrots. No treatments yet. This fixes today's look on its own.
2. **Treatments and the Almanac.** The signature five, Floating, Ghost, Giant, Face and Moustache, the finishes already sold, the Tend action, the save field, and the Almanac pages.
3. **The Produce Show:** classes, judges, rosettes, the rival kind and pay.
4. **More:** the rest of the presence, shape and colour treatments, the new finishes, the named hybrids, and tonics on the counter.

## Phase 1, as built (2026-11-24)

- **`src/game/crop-dress.js`** (pure but for `dressCrop`, three.js passed in):
  - `cropOf(spot, day, where)` gives what a spot's vegetables need: the plant, its growth, the whole days since ripe (to `CROP_DAYS`, 7) and a seed from the spot and the day sown;
  - `cropParts` lays the vegetables out by the growth table in section 1;
  - `dressCrop` puts them on a freshly spawned plant model, turning an unripe one green;
  - `cropAssets` and `cropKey` give the models to fetch and a key that changes only when the look does.
- **The five plants in `PLANTS`** (`carrot`, `broccoli`, `chilli`, `marrow`, `eggplant`) carry `crop: true`.
  - `plantParams` keeps their leafy geometry once ripe, so the generic plant's gold head never shows.
  - Their plants are lower (`tallness: 0.8`, the eggplant's left tall) and unchewed (`wear: "kept"`).
  - The carrot's young leaves are the grain species. From its leafy stage the plant's own parts are taken off for its carrots.
  - The ripe chilli shows two red pods of three, not one: from the garden's camera one red pod hid under the leaves.
- **The garden (`src/game/home.js`):** a plant's entry carries `crop` (`src/rpg/ui/Home.jsx`), the vegetables' models are fetched before the plant is placed, and the plant is dressed before it is fitted. `fit-model.js` gains `sunk`, so the carrots stay in the soil and the plant is not lifted onto their tips.
- **The shop and the desk:** `grownPreview` carries the ripe-day `crop`, and `ModelPicture` and `ModelStage` dress it. The seed rack, the Surprise's pool and the desk all show the vegetables.
- **The pumpkin grows for a week** (`GROW_DAYS`, 7), not a month.
- **No save change.** Everything is worked out from the spot and the day.
- **Tests:** `tests/crop-dress.test.js`.

## Phase 2, as built (2026-11-24)

The owner approved the phone and desktop mockups (2026-11-24: the bed sheet with Tend open, and the Almanac as a book page).

- **Where tonics come from in phase 2** (owner, 2026-11-24), in `src/rpg/tonics.js`. Nothing is stored; it is worked out from the date, as the seed rounds are.
  - Hollis Marrow's starter tin (`TONIC_GIFT`): one of each vegetable's own tonic, two Tickle Tonics, a Moustache Wax and a Moon Water.
  - One tonic on the first of every month, in a fixed turn from December 2026 (`TONIC_ROUND`, append-only).
  - Giant and Ghost are earned only (the show, phase 3). The counter sells tonics from phase 4.
- **The tonics** (`src/game/tonic-list.js`, append-only ids):
  - the five signatures: Curl Cream, Hen's Blessing, Fair Weather Feed, Topsy Tonic, Dragon's Breath;
  - Moon Water, Vanishing Cream, Grandma's Secret Feed, Tickle Tonic, Moustache Wax;
  - the five finishes: Glitter, Glaze, Velvet Dust, Frost Powder (Frost only) and Glow Feed.
- **Tending** (`src/game/tonics.js`):
  - one tonic while the plant is young, a second once it is leafy, never the same one twice, none on a sprout or a ripe plant;
  - a tonic used is gone, counted as the larger of the garden's count and the spots tended with it, so two devices count once;
  - the bed sheet and the desk show the plant's tonics as chips, and Tend opens the tonics that suit it, each pictured on that plant.
- **What they do** (`src/game/crop-dress.js`), shown once the plant is ripe:
  - the five signatures;
  - Floating and Fair Weather Feed bob, and Dragon's Breath sends up sparks (the plant's `userData.tick`; the garden now stops a dropped plant's ticker);
  - Vanishing Cream fades the vegetables to a faint see-through shape;
  - Grandma's Secret Feed grows on to 2.5x a plain week's size by day 14;
  - Tickle Tonic adds googly eyes and Moustache Wax a moustache, both sized to each vegetable;
  - the finishes are drawn on the vegetables only.
- **The Gardener's Almanac** (`src/rpg/ui/Tonics.jsx`), opened from the bed:
  - a vegetable is logged as it ripens: when the garden is looked at, or when it is picked;
  - each page is plain, the vegetable's signature, then every single tonic, with a silhouette and a hint for any not grown yet;
  - hybrids (two tonics) appear once grown, and a "secret hybrids" line stands in until then.
- **Save format 13:** a spot's `treat` (at most two, kept by shape) and `logged`; the garden's `treated` and `almanac`.
  - A tended copy of a sowing wins over an untended one when two devices join.
  - Almanac entries keep the earlier first day and the larger count.
- **Tests:** `tests/produce-tonics.test.js`. The round golden fixture was regenerated for the format number only.

## Phase 3, as built (2026-11-24)

- **When:** `produceWeekend(month)` in `src/lib/clock.js`, the Saturday from the 11th to the 17th and its Sunday. It never meets the car show's weekend. The Gazette names the judges from the Monday before, then says the show is on over the weekend.
- **Where:** the schoolhouse yard in Puttington. Two trestle tables stand side by side with the month's three judges behind them; tapping any of them opens the programme.
  - The left table holds your entries on their show plates, with each class's rosette. They appear once you have entered that month.
  - The right table holds the first rival's entries, or the town's own.
  - The placed scene dresses a plant's vegetables (`crop`) and takes a fixed scale (`params.fixedScale`).
- **The rules** are in `src/rpg/pastimes/produce.js`, and they are pure:
  - `vegOf` reads a garden vegetable as the judges see it. Its weight in kilos comes from its size, cubed, against a ripe one. It also has flags for strange, quiet, loud, moves, a face, a moustache and its own trick.
  - Each judge fills two lines a class, by temperament. Heaviest is weighed by every judge, plus one line of taste; this differs from section 4's "plain scoring".
  - A class's marks are summed. 0 to 1 is Highly Commended, 2 to 3 Second Prize, 4 to 6 First Prize.
  - Three Excellents in one class is Best in Show. The plant's band goes by the month's First Prizes.
- **The sheet** is in `src/rpg/ui/Produce.jsx`. Its steps:
  - **Programme:** classes, Best in Show, the judges' tastes, the prize tonics, and any rivals.
  - **Book in:** an entry card, then one ripe vegetable a class. It is first picked by fit; Change cycles through the free ones and "not entered".
  - **Tidy up:** rub the plates clean.
  - **The judges' round:** the car show's walk-round, one judge for each class. That judge stands at the class's table and fills in its sheet line by line. There is one ask of the exhibitor: "Onto the scales with it, please" when Heaviest is entered, or "Turn it round" when it is not. It can be skipped, and with reduced motion it goes straight to the sheets.
  - **Judging:** a sheet a class from that class's lead judge, with the other two marks under it. Phones get one class at a time; computers get all of them side by side. Then the tip for the weakest mark.
  - **The judges confer** for a moment.
  - **From the stage:** the best class read out.
  - **Prize-giving:** the pay, any tonic won, the band, and each class's rosette.
- **Show plate:** `crop.plate` in `src/game/crop-dress.js` takes the vegetables off the plant and lays them round a white dish with a blue rim. `platePicture` builds the spec.
- **Pay:** day claims `produce_<class>_<0-2>`, each the step up `PRODUCE_PAY` (40, 70, 100), and `produce_best` (100). They are only for the show's Saturday, so a better rosette pays the difference.
- **Prizes:** a class's First Prize adds its tonic once a month. `tonicsHeld(today, produce)` counts them.
- **Band:** the garden paints a Best in Show plant in its band for that sowing (`produceBand`).
- **Rivals:** up to two agreed rivals, not judging that month, enter three seeded vegetables each. They can be seen from the programme. A show day is that day's match: rosettes added up, plus one for Best in Show. It uses `rival.played` with kind `"produce"`.
- **Judges' warmth:** each judge's best mark of the day files `show.judged`, as at the car show.
- **Save format 14:** the Ministry record's `produce`: `{ "<month>": { heaviest, peculiar, dressed: { best, at }, best?: { spot, sown, band, at } } }`. It keeps the better rosette a class and the better band. Sixty months are kept.
- **Not in this phase:**
  - Entering from the basket.
  - The rosette on the garden tag.
- **Tests:** `tests/produce-show.test.js`. The save test pins moved to format 14, and the round golden was regenerated for the format number.

## Phase 4a, as built (2026-11-24)

The owner reviewed a look sheet rendered from the code (2026-11-24). Twins was cut, and Bleached gave way to Sunset Syrup. Stripes are bolder, and Shy reacts to the player.

- **The tonics** (`src/game/tonic-list.js`, appended):
  - **Shape:** Thimble Feed (tiny), Flatiron Powder (squashed), Stretch Juice (stretched).
  - **Movement:** Jelly Feed (wobbly), Weathervane Feed (spinning), Hush Powder (shy), Spring Feed (hopping), Brass Band Feed (musical).
  - **Colour:** Paintbox Powder, Midnight Ink, Sunset Syrup, Turncoat Tonic (inside out), Humbug Drops (stripes).
  - **Finish:** Prism Polish, Polka Powder, Marble Dust, Fondant Dip (chocolate), Pearl Wash.
  - **Faces:** Lullaby Feed (sleepy) and Choir Feed (singing).
  - The names are approved (owner, 2026-11-25).
- **How they are drawn** (`src/game/crop-dress.js`):
  - **Tiny:** each vegetable becomes two at half the length.
  - **Squashed and Stretched:** scaled along each vegetable's own longest axis. A carrot sinks by its new length.
  - **Colours:** a zucchini and a broccoli take the colour all over; the others keep their green stalks.
    - Stripes are six bands in the vegetable's opposite colour.
    - Sunset fades from the stalk through pink to gold at the tip.
  - **Finishes:** new looks in `src/game/surface.js` (`VEG_SURFACES`), drawn on the vegetables only, never sold as a piece's surface.
  - **Faces:** each face is now fastened to its vegetable, so it hops, spins and wobbles with it.
    - Sleepy closes the eyes and breathes.
    - Singing opens a mouth that moves.
- **Movement:**
  - The plant's tick drives wobble, spin, hop, the musical bob with its rising notes, and the sleeper's breathing.
  - Shy reads the player's position: `setCropWatcher`, set each frame by the garden and the town.
    - Its vegetables duck within 1.6 m and peek back now and then.
    - They come back up once the player has gone.
    - With no one about (a picture), they duck on a loop.
- **Where they come from:** the counter, phase 4c. They are not in the starter tin or the monthly round.
- **Not in this phase:**
  - Twins (cut).
  - Lending a companion's accessory to a vegetable (moved to 4b).

## Phase 4c, as built (2026-11-24)

- **The shelf** (`src/economy/home-tonics.js`, pure): Seeds, Tonics, at the Home & Garden counter.
  - Three tonics a month stand on it, in a fixed turn (`TONIC_SHELF`, append-only, from November 2026), the same for everyone.
  - In Frost, Frost Powder stands with them.
  - Grandma's Secret Feed and Vanishing Cream are never sold.
- **Buying:** a tonic is a copy at 75 coins, bought any number of times (the save's `bought`, piece id `shop-tonic-<id>`).
  - The shelf shows each tonic on a vegetable it suits, a week on.
  - The piece page shows the Almanac's line and which vegetables it suits.
- **Held:** `tonicsHeld(today, produce, copies)` adds the copies bought to the starter tin, the monthly round and the show's prizes.
- **Undo:** the counter's Undo never takes back a tonic that may be on a plant. Every use of that tonic counts against it.

## Phase 4b, as built (2026-11-25)

The owner approved the look sheet (2026-11-25). Saving the dressing (format 15), counting it at the show, and the Almanac's riddles were also agreed.

- **The named hybrids** (`HYBRIDS` in `src/game/tonic-list.js`, append-only). Each is two tonics making something with a twist, drawn by `src/game/crop-dress.js`:
  - **The Daydreamer** (Moon Water and Tickle Tonic): half-shut eyes, drifting.
  - **The Haunt** (Vanishing Cream and Tickle Tonic): only the eyes show.
  - **The Big Cheese** (Grandma's Secret Feed and Tickle Tonic): one bigger still, the others gathered round facing it.
  - **The Garden Hose** (Curl Cream and Stretch Juice): twice the turns, looping round the bed.
  - **The Bonfire** (Dragon's Breath and Glow Feed): flickering flames.
  - **Fog** (Fair Weather Feed and Vanishing Cream): drifts across the garden and back.
  - **The Escapee** (Topsy Tonic and Spring Feed): further from the bed each day past ripe.
  - **The Disco** (Paintbox Powder and Glitter): each vegetable flashes through the colours.
  - **Quail's Eggs** (Hen's Blessing and Thimble Feed): speckled.
  - **The Choir** (Brass Band Feed and Choir Feed): mouths open in turn, more notes.
  - **The Waltz** (Weathervane Feed and Brass Band Feed): round the plant.
  - Quail's Eggs and The Choir replace Double Yolk and The Duet, which needed Twins (cut).
- **The Almanac:** each page's "Named hybrids" lists those its vegetable can grow. Until one is grown it shows as a silhouette with a riddle; once grown, with its name, picture and line. They count in the tally. Any other pair grown is listed after them.
- **Lending an accessory:**
  - From the bed: "Lend an accessory" lists the hats, the bow and the bow tie held (`src/rpg/dress.js`), each pictured on that plant.
  - The biggest vegetable wears it. Lending uses nothing up, and taking it off gives nothing back.
  - It is drawn from what is held now, so one no longer held is not drawn. This covers the garden, the show's plates and the town's tables.
- **At the show:** a lent accessory counts as dressed in Best Dressed. The judge's sheet names it.
- **Save format 15:** a garden spot's `dress: { id, at }` (an empty id once taken off). When the same sowing is on two devices, the later change wins.

## Phase 5, as built (2026-11-25)

The owner approved the screens (2026-11-25).

- **Entering from the basket:** a player who has picked everything can still enter.
  - `basketEntrants` offers one of each vegetable kept in the basket, plain and as it was on the day it ripened.
  - Book in marks it "from the basket".
  - A basket entry has no plant, so it keeps no spot. A Best in Show from the basket still pays, but has no plant to paint.
- **Rosettes on the garden tags:** each class rosette on the record keeps the garden spot and sowing it was won with (`spot`, `sown`; save format 16).
  - `rosettesOf` finds a sowing's rosettes, best first.
  - The plant's best one shows on its tag. The phone's bed sheet reads "First Prize, Most Peculiar, January"; the computer's tag sticks carry a small rosette.
- **The Snailchini:** its own smooth, tapered coil (`snailCoil` in `src/game/crop-dress.js`), no longer the zucchini model bent.
  - It is striped and speckled, standing up like a snail's shell with its stalk end out in front.
  - The Garden Hose lies flat in a wide spiral.
  - It uses vertex colours, so the colour tonics, the finishes and the fading work on it.
- **Tests:** `tests/produce-phase5.test.js`. The save pins and the round golden were updated for format 16.

## For the owner

Settled (2026-11-24):
- **Treatments are both bought and earned:** everyday ones at the counter, the strange ones (Giant, Ghost, the hybrids' ingredients) earned.
- **Holo, gold and silver stay won-only,** for vegetables too. A Best in Show at the Produce Show paints that plant's vegetables in a band. No vegetable finish is sold in holo, gold or silver; Prism and the others are the sold ones.
- **The treatments as listed are approved.** Their names were settled in the owner's passes (2026-11-24 below, and phase 4a's on 2026-11-25).
- **Growth is a week, not a month:** a ripe plant changes every day for 7 days. Giant runs to 14.
- **Picking, the middle option:** one when ripe, two at the 7-day cap, three for a Giant at 14 days.
- **The show is on the middle weekend of each month,** two weeks from the car show.

- **Names (owner's pass, 2026-11-24):** all kept as written, with three changes: the curled zucchini is the **Snailchini**, the treatment that curls it is **Curl Cream**, and the chilli's glowing treatment is **Dragon's Breath**.

Phase 3, settled with the mockups (owner, 2026-11-24):
- **One vegetable a class:** Heaviest, Most Peculiar and Best Dressed, each judged on its own. Best in Show goes to the best of the three.
- **A Tidy up step,** the car show's Polish for vegetables: brush the soil off.
- **At Puttington's schoolhouse** and its playing field, with trestle tables in the school hall. The car show keeps the Green and the bandstand.
- **Judges** drawn from the townsfolk by temperament each month, as at the car show.
- **Each entry on a show plate,** not on soil.
- **The bands, by the month's First Prizes:** Best in Show alone paints the plant silver; Best in Show and a second First, gold; First in all three classes, holo.
- **Prizes, one tonic a class,** once a class a month: Heaviest wins Grandma's Secret Feed, Most Peculiar a Vanishing Cream, Best Dressed a Tickle Tonic.
- **Rivals enter in phase 3,** as at the car show: an agreed rival's entry beside yours, and a show day is that day's match.
