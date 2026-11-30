# The founding provinces' casts (a proposal)

Authored residents for Pink-Beak Atoll, Fondant Hills, Windmill Canton and Lunar Dairy, written 2026-11-08 by the
RPG side against `main` at `7437f08`, approved by the owner, and **built on `main` on 2026-11-08** (section 0).

Read against: the four district files (`src/game/districts/`), the story-places contract
(`src/lib/story-places.js`), the story-roles contract (`src/lib/story-roles.js`: one `role` per resident; the four
districts are on `PENDING_ANCHORS`), the cast (`src/people/cast.js`), the voice rules (`src/dialogue/voice.js`),
and the story (`docs/volumes/volume-one.md` and `volume-two.md` on the `rpg-design` branch: the customs,
troubles and traces each chapter needs).

## 0. As built (2026-11-08)

The province session built the casts on `main` from this doc: every resident, role and keeper link in the four
districts; their everyday and topical lines; each temperament stored as data in `CAST.locals` (nothing reads it
until the social web is built). The four "Hint (`story:volume-one`)" lines were left out, waiting for the RPG
layer. The four districts are off `PENDING_ANCHORS`, so the baseline and its tests apply to all of them. 55 test
files, 762 tests passing. Where the build differs from this doc:

- **Bodies**: pool bodies the map never draws (a district test forbids sharing a model with the map), such as
  the professor, the barista and the doorman, rather than the villager or farmer the titles suggest. Eleven bodies
  were added to the model catalogue with their real settings.
- **Positions**: everyone stands near their places; a few were moved by half a metre so no walking route between
  gates, doors and gathering places is blocked. The Herd Singer and the Moon Farmer stand outside the pasture
  fence.
- **Titles over speech bubbles**: each resident's bubble shows their title (otherwise the Clerk of the Tribunal
  would read "Professor", the body's name). The Swimmer and the Lifeguard still show their bodies' titles.
- **Not built yet**: the personal names revealed at Acquaintance (section 6).
- **Fixtures re-recorded on purpose**: each district's residents, the Atoll's released cast, and the engine
  snapshot (six more figures in the Atoll).

**Conventions used**

- **Names are titles**, like the Atoll's swimmer and lifeguard and Puttington's walkers ("the Astronaut"). Whether
  any should also have a personal name is an open question (section 6).
- **One role each.** The contract holds one `role` per resident, so no one is proposed in two roles.
- **Lines** are townsfolk lines: clean, wry, about themselves, their province and each other, never about the
  player, no player name, no alcohol, under 130 characters (checked with `src/dialogue/voice.js`'s blocklist
  and length). No cheeky lines are proposed; the owner may later mark one per person, as the voice rules allow.
  Topical tags are real `CHATTER_TAGS`.
- **Temperament** is suggested per person. The social web lets the fixed cast's temperaments be written by hand
  (`docs/social-web.md`, section 3.3), so these can be authored rather than dealt.
- **Lines marked (hint)** foreshadow Peregrine, the first enumerator (Volume One). **They are said only once
  Volume One is open** (owner, 2026-11-08): topical lines on a Ministry Permits tag (`story:volume-one`, added by
  the RPG layer through `contextOn`), so until the layer lands they are simply not in anyone's rotation. Each
  resident with a hint keeps three plain everyday lines.

## 1. Pink-Beak Atoll

**District facts used.** Businesses (buildings with a sign): `tribunal`, `arcade`, `kiosk`, `lookout`. Scenery
buildings: `hut-coral`, `hut-mint`, `hut-sky`, `hut-buttermilk`. Features: `lagoon`, `south-beach`. Landmark:
`landmark` (the flamingo pool float). Story places: `tribunal` (hall), `lagoon` (water), `south-beach`
(gathering), `arcade`, `kiosk`, `lookout` (shops and lookout), `landmark`. Current residents: `swimmer` (role
`local`), `lifeguard` (role `keeper`, building `lookout`), both kept exactly as they are.

**Role coverage**

| Role | Resident |
| --- | --- |
| keeper: `tribunal` | `tribunal-clerk` (new) |
| keeper: `arcade` | `arcade-attendant` (new) |
| keeper: `kiosk` | `kiosk-keeper` (new) |
| keeper: `lookout` | `lifeguard` (existing) |
| greeter | `beach-warden` (new) |
| custodian | `flamingo-registrar` (new) |
| local | `swimmer` (existing), `sandcastle-architect` (new) |

No multi-role assignments. Eight people in all: see section 6 on the phone budget.

**`tribunal-clerk`: the Clerk of the Tribunal**
- Keeper of `tribunal`. Places: `tribunal`. Temperament: proper.
- The only person who can interpret the flamingos' verdicts. The flamingos preside in silence (creatures never
  speak); the Clerk announces what they have decided. Wants every case closed properly, and has kept one appeal
  "pending" for forty years (Volume Two's photo finish).
- Relationships: the Registrar's colleague, slightly senior and never lets it be forgotten; Inspector Fold's
  favourite correspondent.
- Dialogue: court procedure, flamingo body language, paperwork, the weather over the shelter. Formal but warm.
  Never speaks *as* a flamingo, never reveals Volume Two's verdict before its chapter.
- Everyday: "Flamingos are the loudest birds on the Atoll. Except in court. In court they say nothing at all." /
  "The flamingos have reached a verdict. They reached it some years ago. I am still writing it up." /
  "A flamingo on one leg is listening. A flamingo on two legs means you have lost your appeal." / "Every case is
  heard in the shelter. The flamingos insist. They do not like wet paperwork."
- Topical: `weather:showers` "Court is in session. It is raining everywhere except on the shelter. Nobody thinks
  that is a coincidence." / `season:summer` "Summer is our busy season. Everyone wants to appeal the sunshine."

**`arcade-attendant`: the Arcade Attendant**
- Keeper of `arcade`. Places: `arcade`. Temperament: mischief.
- Runs the Penny Arcade, where every machine is a putting game by order of the Tribunal. Wants someone, one day,
  to beat the high score on the windmill machine.
- Relationships: cheerfully at odds with the Clerk, who once ruled pinball too frivolous.
- Dialogue: high scores, the machines, the Tribunal's rulings on fun. Breezy and teasing about the machines,
  never about the player.
- Everyday: "Every machine in here is a putting game. The Tribunal ruled pinball too frivolous." / "The claw
  machine only picks up golf balls. It is very good at it. It is not very good at anything else." / "Every
  machine pays out in tickets. The tickets are worth nothing. Everyone keeps them anyway."
- Hint (`story:volume-one`): "The high score on the windmill machine has stood for years. Nobody knows who P.T.
  is."
- Topical: `event:carnival_bumpers` "Carnival bumpers on the course today. In here we call that Tuesday." /
  `time:evening` "The lights come on in the evening. The flamingos line up outside to watch the high scores."

**`kiosk-keeper`: the Kiosk Keeper**
- Keeper of `kiosk`. Places: `kiosk`, `lagoon`. Temperament: sunny.
- Sells tea, ices and the Atoll's official position on sand. Wants everyone to sit down, have an ice and look at
  the lagoon for a minute.
- Relationships: friends with the Beach Warden; supplies the Sandcastle Architect with buckets.
- Dialogue: ices, tea, the view, sand. Unhurried and kind. Nothing that makes an animal into food.
- Everyday: "Our official position on sand is that there is plenty. Please take some home on your shoes." /
  "Ices come in pink, pinker and the Tribunal's own shade. Nobody has asked what flavour that is." / "The tea
  comes with a view of the lagoon. The view is the better half."
- Topical: `weather:heat` "Heatwave. The ices are selling faster than they melt. Only just." / `season:frost`
  "Frost on the Atoll. I am selling hot tea and calling the ices sculptures."

**`beach-warden`: the Beach Warden (greeter)**
- Greeter. Places: `south-beach`. Temperament: sunny.
- Meets everyone who comes in by the gates and shows them the beach. Wants every visitor to leave with a
  flamingo they say hello to.
- Relationships: the Lifeguard's opposite number on dry land; they share a whistle rota.
- Dialogue: welcomes, beach rules, which flamingo to befriend. Chirpy, a little rule-bound.
- Everyday: "Welcome to the Atoll. Loungers are first come, first served, and the gulls came first." / "Please
  keep to the pink paths. The sand is for standing on and having opinions about." / "Everyone here has a
  flamingo they say hello to. Pick one. It will pretend not to notice."
- Topical: `newcomer` "New to the Atoll? Walk slowly. The flamingos judge pace." / `weather:breezy` "Breezy
  today. Hold on to your hat. The last hat that blew away was registered as a flamingo."

**`flamingo-registrar`: the Registrar of Flamingos (custodian)**
- Custodian. Places: `landmark` (the float), `tribunal`. Temperament: proper.
- Keeps the Atoll's custom: every flamingo is named and registered, with great formality (Volume One's custom).
  The float is flamingo number one, so when it drifts off (Volume One's trouble), the register is incomplete,
  which is unbearable.
- Relationships: works with the Clerk, who stamps what the Registrar writes.
- Dialogue: names, numbers, forms, the float. Earnest, precise, quietly funny.
- Everyday: "Every flamingo on the Atoll has a name and a number. Some have two names. Those are the important
  ones." / "Registration is simple. You name the flamingo. The flamingo ignores you. I stamp it." / "The big
  float is registered too. Flamingo number one. It has never once stood on one leg."
- Topical: `season:blossom` "Spring is naming season. I have four hundred forms and one very tired pen." /
  `weather:fog` "Fog on the lagoon. I am counting flamingos by their honks. I have counted a great many."

**`sandcastle-architect`: the Sandcastle Architect**
- Local. Places: `south-beach`, `lagoon`. Temperament: prickly.
- Builds ambitious sandcastles every morning, which the lagoon removes every evening. Wants one castle the tide
  respects. A natural for a chapter's dispute.
- Relationships: buys buckets from the Kiosk Keeper; has views on the Swimmer's splashing.
- Dialogue: architecture, the tide, planning permission. Grand and a bit put-upon.
- Everyday: "This one is a scale model of the Records Office. The tide has already filed the east wing." /
  "Planning permission for sandcastles takes three weeks. The tide takes three minutes." / "I build every
  morning. The lagoon removes every evening. We have an understanding."
- Topical: `weather:downpour` "Downpour. Today I am an architect of puddles." / `season:summer` "Summer is my
  season. Big buckets, long days, very short-lived masterpieces."

**`swimmer` and `lifeguard`** keep their roles, positions and lines as they are (`quipSwimmer...`,
`quipLifeguard...`). The Lifeguard's line "No arguing with the flamingos. They are the Tribunal." stays true: the
flamingos preside, the Clerk speaks for them.

## 2. Fondant Hills

**District facts used.** Businesses: `bandstand` (its sign: "Where the village bake is judged"), `tearoom`.
Features: `green`. Landmark: `landmark` (the layer cake). Props include a gingerbread house (scenery, no id).
Story places: `bandstand` (hall, `judging`), `tearoom` (shop), `green` (gathering), `landmark`. Current
residents: none.

**Role coverage**

| Role | Resident |
| --- | --- |
| keeper: `bandstand` | `bandmaster` |
| keeper: `tearoom` | `tearoom-proprietor` |
| greeter | `village-crier` |
| custodian | `head-judge` |
| local | `sponge-champion`, `gingerbread-builder` |

No multi-role assignments.

**`bandmaster`: the Bandmaster**
- Keeper of `bandstand`. Places: `bandstand`, `green`. Temperament: proper.
- The bandstand is for the band, says the Bandmaster; it is where the bake is judged, says everyone else. Wants
  one Sunday concert without forks.
- Relationships: a long, polite standoff with the Head Judge over who the bandstand is for.
- Dialogue: concerts, tubas, cake in the instruments. Dignified, put-upon.
- Everyday: "The band plays every Sunday. The judges eat through every number. We have learned to play louder." /
  "This is a bandstand. It says so on the sign. The sign is mostly icing now." / "We once played the whole
  judging in waltz time. The sponges came out lighter."
- Topical: `season:summer` "Summer concerts on the green. Bring a blanket and leave your fork at home. We have had
  incidents." / `time:evening` "Evening practice. The tubas sound better once the cakes have gone home."

**`tearoom-proprietor`: the Tea Room Proprietor**
- Keeper of `tearoom`. Places: `tearoom`. Temperament: sunny.
- Runs the Tea Room, where every cake has been entered for something. Wants everyone to have a slice and an
  opinion.
- Relationships: buys from both the Sponge Champion and the Gingerbread Builder, and keeps the peace by
  displaying them at opposite ends of the counter.
- Dialogue: cakes, ribbons, tea, gossip about the bake. Warm, chatty. No alcohol.
- Everyday: "Every cake on that counter has won a ribbon. The scones are still appealing." / "Tea in the Hills is
  a great deal of sugar and a splash of something hot." / "We do not serve slices here. We serve portions of
  distinction."
- Topical: `weather:showers` "Rain on the green, so everyone is in here. Twelve people, one teapot, no
  complaints." / `event:extra_molasses` "Extra molasses on the course today. In here we call that a good start."

**`village-crier`: the Village Crier (greeter)**
- Greeter. Places: `green`. Temperament: mischief.
- Announces everything, including things nobody asked about. Wants a piece of real news.
- Relationships: announces the bake's results; has been told off by the Head Judge for announcing them early.
- Dialogue: proclamations, the day's non-news, welcomes. Loud, cheerful, "Hear ye".
- Everyday: "Hear ye! The green is open, the cake is tall and the bandstand is mostly band." / "Welcome to
  Fondant Hills, where everything is sweet and some of it is load-bearing." / "Hear ye! No news today. I just
  like saying hear ye."
- Topical: `newcomer` "Hear ye! A visitor! Mind the gingerbread house. It is older than it looks, and it looks
  delicious." / `season:harvest` "Hear ye! Harvest season. The pumpkins have entered the bake. Nobody had the
  heart to say no."

**`head-judge`: the Head Judge of the Bake (custodian)**
- Custodian. Places: `landmark` (the layer cake), `bandstand`. Temperament: proper.
- Keeps the custom: the village bake, judged with great ceremony (Volume One). Has kept, for decades, a recipe
  card with footnotes counting every sprinkle, in a hand nobody recognises (Volume One's trace).
- Relationships: must judge between the Sponge Champion and the Gingerbread Builder (Volume One's cake-judging
  feud); the Bandmaster's polite adversary.
- Dialogue: judging, standards, forks, the great cake. Grave and fond.
- Everyday: "A sponge must spring back when pressed. So must a judge. I have been pressed many times." / "The
  great cake was the first winner. It has never been cut, out of respect, and because it is mostly plaster." /
  "I judge with three forks. One to taste, one to think, one for emergencies."
- Topical: `season:blossom` "Spring bake soon. The entries are proving. So am I." / `weather:heat` "Heatwave. The
  meringues are nervous. Judging has moved to the shade."

**`sponge-champion`: the Sponge Champion**
- Local. Places: `green`, `tearoom`. Temperament: prickly.
- Undefeated in sponges for forty years and suspicious of everyone. Wants to stay undefeated. One side of the
  feud.
- Relationships: rival of the Gingerbread Builder; respects the Head Judge, fears the Tea Room's other end of the
  counter.
- Dialogue: sponges, eggs, being watched. Sharp but never cruel.
- Everyday: "Forty years undefeated in sponges. My secret is no secret. It is simply better eggs." / "Someone
  moved my cake stand an inch to the left. I have notified the Head Judge." / "I do not bake for ribbons. I bake
  so others may see what a ribbon looks like."
- Topical: `season:summer` "Summer is bad for sponges. Too much hope in the air." / `event:forgiving_par`
  "Forgiving par on the course today. There is no forgiving par in baking."

**`gingerbread-builder`: the Gingerbread Builder**
- Local. Places: `green`. Temperament: mischief.
- Built the gingerbread house by the green, and once entered a sponge that the Sponge Champion has never
  forgiven. Wants gingerbread recognised as architecture. The other side of the feud.
- Relationships: rival of the Sponge Champion; the Village Crier's favourite source of news.
- Dialogue: gingerbread, building, the sponge incident. Playful.
- Everyday: "The gingerbread house by the green is mine. I built it to scale. Nobody agrees which scale." / "I
  entered a sponge once. The Sponge Champion has not forgiven me. It was a very good sponge." / "Gingerbread is
  the finest building material. It smells lovely and the roof is a snack."
- Topical: `weather:showers` "Rain is the enemy of gingerbread. I have built an umbrella out of more gingerbread."
  / `season:frost` "Frost season. Everyone wants a gingerbread house. I am booked until the thaw."

## 3. Windmill Canton

**District facts used.** Business: `stall` (the Mill Kiosk). Scenery buildings (no sign): `windmill-west`,
`windmill-east`. Features: `millstream`, `mill-green`. Landmark: `landmark` (the great windmill). Story places:
`stall` (shop), `millstream` (water), `mill-green` (gathering), `windmill-west`, `windmill-east`, `landmark`
(landmarks, `windmills`). Current residents: none.

**Role coverage**

| Role | Resident |
| --- | --- |
| keeper: `stall` | `stallholder` |
| greeter | `lock-keeper` |
| custodian | `turn-counter` |
| local | `west-miller`, `east-miller` |

No multi-role assignments.

**`stallholder`: the Stallholder**
- Keeper of `stall`. Places: `stall`. Temperament: sunny.
- Sells tea, flour and postcards of windmills, beside the windmills. Wants to sell one postcard of something
  else, just once.
- Relationships: buys flour from both millers and refuses to say whose is better.
- Dialogue: postcards, flour, telling the time the Canton way. Cheerful.
- Everyday: "Postcards of windmills, sold beside windmills. People still buy them. People are wonderful." /
  "Flour is ground fresh every morning. So is the tea, once, by mistake." / "Ask me the time and I will look at
  the windmills. That is the Canton way. It takes a while."
- Topical: `weather:breezy` "Breezy! The mills are flying. The whole Canton is running eleven minutes fast." /
  `event:windmill_friday` "Windmill Friday on the course. Here it is simply Friday."

**`lock-keeper`: the Lock Keeper (greeter)**
- Greeter. Places: `mill-green`, `millstream`. Temperament: sunny.
- Tends the little lock on the millstream, which lets one boat through a day, though nobody has a boat. Wants
  someone, someday, to need the lock. (Volume Two: the old start line is on this water.)
- Relationships: neutral between the millers, on purpose.
- Dialogue: welcomes, the stream, the wind, the millers. Gentle, a little wistful.
- Everyday: "Welcome to the Canton. The water goes that way, the wind goes this way, and we go wherever is
  warmest." / "The lock lets one boat through a day. Nobody has a boat. I open it anyway. It is good for morale." /
  "If you hear creaking, that is the windmills. If you hear grumbling, that is the millers."
- Topical: `newcomer` "First time in the Canton? Count three turns of the great mill and you will know the time.
  Roughly." / `weather:fog` "Fog. Nobody can see the sails, so nobody knows the time. We are all guessing
  politely."

**`turn-counter`: the Turn Counter (custodian)**
- Custodian. Places: `landmark` (the great windmill). Temperament: proper.
- Keeps the custom: telling the time by counting the windmills' turns (Volume One). When a windmill will not turn
  (Volume One's trouble), nobody in the Canton knows what time it is, and the Turn Counter takes it personally.
- Relationships: consulted by everyone, trusted by both millers.
- Dialogue: turns, time, wind. Patient, exact, dryly funny.
- Everyday: "One turn of the great sail is one minute. Unless it is windy. Then it is a minute and some
  excitement." / "I have counted every turn of that windmill since I was young. We are at four million and
  twelve." / "Clocks are very accurate. Windmills are very honest. I prefer honest."
- Topical: `weather:breezy` "Breezy. The sails are fast, so the day is fast. Lunch was at ten." / `time:night`
  "Night. The sails are still turning and I am still counting. One of us will stop first."

**`west-miller`: the Miller of the West Mill**
- Local. Places: `windmill-west`, `millstream`. Temperament: prickly.
- Proud of the west mill's flour and of the Canton's side of the old duck-race quarrel ("We won, obviously").
  Wants the west mill recognised as the Canton's finest. A natural spokesperson in Volume Two.
- Relationships: friendly rival of the East Miller.
- Dialogue: flour, the red cap, the millrace, the old race. Brisk, sure of himself, never cruel.
- Everyday: "The west mill grinds the best flour in the Canton. The east mill disagrees. The east mill is wrong."
  / "Real ducks race on a proper millrace. I will not be taking questions." / "My mill has a red cap. It is not
  for fashion. It is so the wind knows which one is mine."
- Topical: `weather:showers` "Rain on the sails. The flour comes out a little damp. We call it bread in advance."
  / `season:harvest` "Harvest! Every sack in the Canton is full. So is every miller. Pie is involved."

**`east-miller`: the Miller of the East Mill**
- Local. Places: `windmill-east`. Temperament: shy.
- Quieter than the west mill and fond of it anyway. The east mill's sails carry old tally marks with a doodle of a
  bicycle (Volume One's trace), which the East Miller has never painted over.
- Relationships: friendly rival of the West Miller.
- Dialogue: the mill, mornings, small kindnesses. Soft-spoken.
- Everyday: "The east mill is quieter than the west mill. So am I. We get along." / "The West Miller says my
  flour is coarse. I say it has character. The bread agrees with me." / "I talk to the sails when nobody is
  about. They creak back. It is a good arrangement."
- Hint (`story:volume-one`): "Someone carved tally marks on my sails, long ago. I have never painted over them.
  They seem important."
- Topical: `weather:snow` "Snow on the sails. The mill turns slower, and so does everyone." / `time:morning`
  "Mornings are best. The sails wake up before I do, and they are very polite about it."

## 4. Lunar Dairy

**District facts used.** Business: `milkbar` (the Moon Milk Bar). Features: `pasture` (solid, fenced),
`milking-green`. Landmark: `landmark` (the toy rocket). Creatures: `cow-buttercup`, `cow-clover`, `cow-primrose`
(scenery, never companions, never speak). Story places: `milkbar` (shop), `pasture` (pasture, `cows`),
`milking-green` (gathering, `moonlight`), `landmark`. Current residents: none.

**Role coverage**

| Role | Resident |
| --- | --- |
| keeper: `milkbar` | `milkbar-keeper` |
| greeter | `moonwalk-guide` |
| custodian | `herd-singer` |
| local | `moon-farmer`, `stargazer` |

No multi-role assignments.

**`milkbar-keeper`: the Milk Bar Keeper**
- Keeper of `milkbar`. Places: `milkbar`, `milking-green`. Temperament: sunny.
- Pours milk by moonlight, by the Ministry's own measure. Wants everyone to have something warm before bed.
- Relationships: serves the Herd Singer a warm milk after every milking.
- Dialogue: milk, mugs, the night shift. Cosy.
- Everyday: "Milk by moonlight, poured by the Ministry's own measure. The Ministry's measure is a large mug." /
  "We have whole milk, half milk and moon milk. Moon milk is whole milk with confidence." / "Everything on the
  menu is dairy except the napkins. We are working on the napkins."
- Hint (`story:volume-one`): "We had a regular once who could not drink any of it. He came for the view."
- Topical: `time:night` "The night shift is our busiest. Everyone wants a warm milk and a long look at the
  stars." / `season:frost` "Frost season. Hot milk with a cinnamon stick. The cows are very proud of us."

**`moonwalk-guide`: the Moonwalk Guide (greeter)**
- Greeter. Places: `milking-green`, `landmark`. Temperament: sunny.
- Welcomes visitors to the moon and teaches them to walk in low gravity. Wants nobody to bounce into the pasture.
- Relationships: keeps a respectful distance from the Moon Farmer's fences.
- Dialogue: welcomes, gravity, the rocket, the view of Earth. Bright and practical.
- Everyday: "Welcome to the Lunar Dairy. Walk slowly, wave often, and never challenge a cow to a jump." / "The
  gravity here is gentle. Drop a golf ball and you have time to think about it." / "That rocket on the plinth is
  the Dairy's pride. It has never been anywhere. It is still very proud."
- Topical: `newcomer` "First time on the moon? Mind the dust. It gets into everything, including the cheese." /
  `time:night` "Night on the Dairy. The Earth comes up over the pasture. The cows always stop to watch."

**`herd-singer`: the Herd Singer (custodian)**
- Custodian. Places: `pasture`, `milking-green`. Temperament: shy.
- Keeps the custom: milking by moonlight, and the cows come in only for a song (Volume One). When the cows will
  not come in (Volume One's trouble), the song must be found again. Note the place: the custom lives at the
  pasture, not by the rocket (section 6).
- Relationships: the cows' favourite person; the Milk Bar Keeper's best customer.
- Dialogue: the song, the cows by name, the moon at night. Gentle, shy with people, confident with cows. Mentions
  the cows, never speaks for them.
- Everyday: "The cows come in for one song only. It has eleven verses. They like to be asked properly." / "I have
  sung to this herd every night for thirty years. They have asked for an encore twice." / "Buttercup likes the
  high notes. Clover likes the low ones. Primrose likes it when I stop."
- Topical: `time:evening` "Nearly milking time. I am warming up. The cows can tell when I have not warmed up." /
  `weather:fog` "Moon fog tonight. I will sing louder. The cows will pretend they could not hear."

**`moon-farmer`: the Moon Farmer**
- Local. Places: `pasture`. Temperament: prickly.
- Keeps the pasture and its fences, which keep floating off. Wants three content cows and one fence that stays
  put. A natural for a chapter's trouble.
- Relationships: depends on the Herd Singer; grumbles at the Stargazer for distracting the cows.
- Dialogue: fences, grass, the cows' complaints. Gruff and fond.
- Everyday: "Mending fences on the moon is easy. The hard part is the fence posts floating off." / "Three cows,
  one pasture, no complaints. Well. Primrose has complaints. She files them nightly." / "People ask why we farm on
  the moon. The grass is very quiet here. The cows appreciate quiet."
- Topical: `season:blossom` "Spring on the moon. The grass comes up silver. The cows do not trust it at first." /
  `weather:showers` "Rain on the moon? Nobody here can explain it either. The cows are delighted."

**`stargazer`: the Stargazer**
- Local. Places: `milking-green`. Temperament: shy.
- Watches the stars and the Earth from the milking green. Wants the Ministry to accept one star name.
- Relationships: distracts the cows, says the Moon Farmer.
- Dialogue: stars, Earth, small strange sightings. Dreamy.
- Everyday: "From here you can see Puttington. It is the small green dot looking very pleased with itself." / "I
  have named every star I can see. The Ministry has rejected all the names. I keep them anyway." / "Earthrise is every
  night here. I have never once got used to it."
- Hint (`story:volume-one`): "Once I saw someone cycling across the far pasture. On the moon. I wrote it down."
- Topical: `time:night` "Clear night. Every star is out. I am counting them slowly, so I do not run out." /
  `weather:overcast` "Overcast, even here. The stars are behind a cloud. I am waiting politely."

## 5. Cross-province consistency check

| Check | Atoll | Fondant Hills | Windmill Canton | Lunar Dairy |
| --- | --- | --- | --- | --- |
| Resident ids unique in the province | Yes (8) | Yes (6) | Yes (5) | Yes (5) |
| Every business has one keeper | `tribunal`, `arcade`, `kiosk`, `lookout` | `bandstand`, `tearoom` | `stall` | `milkbar` |
| A greeter | `beach-warden` | `village-crier` | `lock-keeper` | `moonwalk-guide` |
| A custodian | `flamingo-registrar` | `head-judge` | `turn-counter` | `herd-singer` |
| At least two locals | `swimmer`, `sandcastle-architect` | `sponge-champion`, `gingerbread-builder` | `west-miller`, `east-miller` | `moon-farmer`, `stargazer` |
| Place references | All existing ids | All existing ids | All existing ids | All existing ids |
| Multi-role residents | None | None | None | None |
| Existing residents kept | `swimmer`, `lifeguard` unchanged | | | |

Exceptions: none to the contract. The open questions below need the owner before anything is written in.

## 6. Settled (owner, 2026-11-08)

- **The Tribunal's flamingos preside in silence.** It is the joke: the loudest birds on the Atoll say nothing in
  court, and the Clerk speaks for them. Canon.
- **Custodians stand by the landmark or where the custom happens**: `ROLE_KINDS.custodian` in
  `src/lib/story-roles.js` is reworded so (this branch).
- **Hint lines appear only once Volume One is open** (section intro), each resident keeping three plain lines.
- **Names** (owner, 2026-11-08): everyone is known by their title. Each anchor also has a **personal name, dealt,
  not written**: seeded from the Chronicle's dated name lists (`FIRST_NAMES`, `SURNAMES` in
  `src/chronicle/content.js`) as of the province's cast date, frozen once released, and overridable by the owner
  one at a time. **The name is revealed at Acquaintance** ("Call me Marigold"), and from then on the person is
  named in their bubble for that player. Puttington's townsfolk and the provinces' people share one naming style.
- **The phone budget is fine**: Puttington draws its 8 keepers, 16 walkers and a few residents on a phone, about
  25 people; the Atoll's eight is about a third. A soft rule for the province side: no district draws more people
  than Puttington does.

## 7. Open questions and continuity risks

1. ~~Titles or names?~~ Settled: titles, plus a dealt name revealed at Acquaintance (section 6).
2. ~~The Tribunal's flamingos~~ (settled). The Lifeguard's line "They are the Tribunal" and the rule that creatures never
   speak are reconciled here by the Clerk speaking for silent flamingos. Confirm that is the canon.
3. ~~Where a custodian stands~~ (settled). `ROLE_KINDS.custodian` says "by its landmark". Two customs live elsewhere: Fondant
   Hills' at the bandstand, Lunar Dairy's at the pasture. The smallest change is wording only: "by its landmark,
   or where its custom happens". Not assumed.
4. ~~The phone budget~~ (settled). The Atoll would have eight people, the most of any district; check it with the district's
   draw counts on a phone. Two Atoll keepers could stand inside their buildings' doorways if needed.
5. ~~The hints~~ (settled: gated on Volume One). Four lines foreshadow Peregrine (the arcade's "P.T.", the east mill's tally marks, the milk bar's
   regular, the Stargazer's cyclist). They hint, never answer, but they are heard before Volume One's chapters.
   Keep, cut, or make them topical so they appear only once the volume is open?
6. ~~Temperaments are authored here~~ (settled, owner, 2026-11-08): store each one now as data, `temperament` on the
   resident's entry in `CAST.locals` (`src/people/cast.js`); nothing reads it until the social web is built, and
   then it is kept rather than dealt. Generated locals are dealt by role, with a district mix rule
   (`docs/social-web.md`, section 3.3a, on the `social-web` branch).
7. **No cheeky lines** are proposed. Each person may have one, chosen by the owner, under the voice rules.
8. **Delegates** are not in the districts (they live at the Legation) and are not proposed here.
9. **Bodies** are not proposed: each resident's body comes from `CITIZEN_POOL`, built adult through
   `residentParams`, chosen by the province session to suit the title.
