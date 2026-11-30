# Volume One: The Census

Preproduction for Ministry Permits' first volume, following `docs/compendium.md` (section 4). Worked through with the owner one decision at a time. A draft; nothing is written into the game.

## 1. The pitch (in progress)

- **The question**: why was the Census Book never finished?
- **The answer** (owner, 2026-11-07): Puttlandia kept growing faster than one person could count. Every time the Original Enumerator finished a province, a new one appeared over the next hill, so he went on to count that one too. He never gave up and never got lost; he just never got back. True to the game, where provinces keep arriving.
- **The ending is a handover**: the job was always too big for one person. The old Census is filed as it stands, he comes home to Puttington to rest, and the job becomes the newcomer's to carry on. **His story ends here** (owner, 2026-11-07): he lives in the rocket and can be visited, but no thread is kept going after the volume.
- **The feeling**: warmth, and being trusted.
- **The spine**: a gentle mystery, with the bureaucrat for comic relief.
- **The span**: the prologue in Puttington and the four founding chapters (Fondant Hills, Windmill Canton, Pink Beak Atoll, Lunar Dairy), in any order.
- **It ends** when the newcomer finds the first enumerator. The old Census is filed, the newcomer is promoted, and the first enumerator comes home to Puttington.

## 2. The first enumerator (in progress)

- **Joyful and eccentric, and on the move** (owner, 2026-11-07). Appointed at the founding, they set off to count the provinces and never stopped. They are always one province ahead; every chapter turns up a trace of them, and the newcomer finally catches up with them somewhere unexpected.
- **Not hidden in Puttington**: the fixed cast's lines are not changed to keep a secret.
- **The legend and the man** (owner, 2026-11-07): known to the town and the Ministry as **the Original Enumerator** (it is an origin story: the first enumerator, and the newcomer is the next). His everyday name, **Peregrine Tally**, is a small reveal at the reunion, written on the first page of the old Census Book. He/him.
- **His manner**: counts everything aloud, happily ("Forty-one! A good hill."); writes in tallies and footnotes (his traces are margin notes, small drawings, tally marks scratched on benches); delighted by everything new, never tired, never sorry, always about to see over the next hill.
- **He travels by bicycle**, with an enormous satchel of ledgers: tyre tracks and a dropped pencil make good traces.
- **An adult** from the approved citizen pool (`src/game/citizens.js`), chosen at build time.

## 2a. The Clerk and Inspector Fold (owner, 2026-11-07)

- **The Clerk** is the Records Office keeper already in the game (`keeper:records`), unnamed. Dry, devoted to filing, quietly fond of the newcomer ("We file holes in one under 'miracles'. It is a very thin folder."). The prologue gives the Clerk new lines in that voice; the existing lines are untouched. Lapses into Puttlandian Decree when moved.
- **Inspector Fold**, of the Office of Tidiness, is the bureaucrat, **and the same person as the Inspector** who audits permits in daily play (`docs/rpg-design.md`, the officialdom section): one recurring Ministry nuisance, not two. Carries a label-maker and a stamp that says TIDIED; speaks in memos ("Further to my previous visit"), in fluent Decree; always a little early; never raises their voice; loves laminating; folds everything, including the town's patience. Disagreeable, never cruel, always undone by their own paperwork.

## 2b. The prologue (owner, 2026-11-07)

Seven short scenes in Puttington, about 30 to 40 minutes in all, over as many days as the player likes.

| # | Scene | What happens | It teaches |
| --- | --- | --- | --- |
| 1 | The invitation | Offered only once the papers are stamped: the cue on the Records Office (`setActivities("rpg", ...)`), or a letter at the Post Office. The Clerk: "There is a matter. It has been a matter for some time." | Opting in |
| 2 | The Census Book | The Clerk brings out a dusty ledger: nobody counted since the founding; the last entry decades old, tally marks, "Back presently. P." in the margin. "We have nowhere to file you." | The mystery |
| 3 | The appointment | Enumerator to the Crown: an empty satchel and a first permit. Inspector Fold arrives to archive the book as an unfinished matter; the Clerk shields it: "It is being finished. By this citizen." | The stakes, comically |
| 4 | A home | The Clerk finds the newcomer on the housing register: the cottage in the village and its garden | Home |
| 5 | A companion | Form C: Companionship. The Ministry issues one per household: choose a Common companion, or decline ("Most don't"); a companion can always stay home | Companions |
| 6 | First names | Count three people in Puttington: a keeper, a walker, a resident | The Docket, conversations |
| 7 | The first delivery | A parcel run from the Post Office whose route passes the Welcome Gate: a bicycle against the gatehouse, a sign, "Gone to count something. Back presently." | Pastimes, the car, and the finale planted |

## 3. The finale (owner, 2026-11-07)

- **Where**: the Welcome Gate, waiting at the gatehouse. After decades of counting, Peregrine reached the edge of the known map and came back through the Welcome Gate, but the Gate's arrivals register will not sign him back in: the **Office of Tidiness** keeps the Census on file as an "unfinished matter", so its enumerator's appointment is void and the register has nowhere to put him. He is camped by the gatehouse with his bicycle, happily counting every car that passes ("Two thousand and six! A blue one!"), entirely unbothered. (Renamed 2026-11-10, owner: the Welcome Gate is a welcome, never a checkpoint, so the trouble is a register's paperwork, not a border.)
- **The bureaucrat's scheme**: Inspector Fold and the Office of Tidiness has been trying to close the Census as an unfinished file and archive the book for good. No deadline (nothing is locked to a real-world day); they simply keep turning up to tidy it away.
- **A filing, not a fight**: the newcomer arrives with the Census gathered across the founding provinces. Filing it makes the matter finished, Peregrine's papers come good, and the Office of Tidiness is undone by its own paperwork: the Ministry beats the Ministry.
- **It fits the gates**: the first frontier gate opens with the prologue and a founding chapter (`docs/rpg-design.md`, section 11.3), and the finale happens at that same gate; the newcomer's papers and his are the same story.
- **The handover**: he could cross now, but he is tired and happy. He hands the newcomer his satchel: "You go. I'll keep count from home." He retires to Puttington.

## 4. The beat sheet (first pass, owner, 2026-11-07)

Each founding chapter keeps the chapter shape (arrive, meet, the local custom, a small trouble, be counted) and turns up one trace of Peregrine.

| Part | Local custom | Small trouble | Peregrine's trace |
| --- | --- | --- | --- |
| Prologue: Puttington | Being admitted, and what belonging means here | The Census Book is found gathering dust: its last entry decades old, "Back presently. P." in the margin. The Office of Tidiness arrives to archive it | The margin note, and tally marks down the page |
| Fondant Hills | The village bake, judged with great ceremony | A cake-judging feud | An old recipe card in his hand, footnotes counting every sprinkle |
| Windmill Canton | Telling the time by counting windmill turns | A windmill that will not turn, so nobody knows the time | Tally marks carved on a sail, years old, with a doodle of a bicycle |
| Pink Beak Atoll | Every flamingo is named and registered, with great formality, at the Flamingo Tribunal | A flamingo float has drifted off | A postcard he sent from the atoll, never delivered, found in the Post Office's sorting room |
| Lunar Dairy | Milking by moonlight; the cows come in only for a song | The cows will not come in | A photo of him on the moon pasture with his bicycle (nobody can explain how the bicycle got there) |
| Finale: the Welcome Gate | | The register that will not sign him in | Peregrine, counting cars |

**The clue map**: every trace points onward, "toward the edge of the map"; **any three of the four** send the newcomer to the Welcome Gate, so the chapters work in any order. Before then the Welcome Gate only hints: a bicycle against the gatehouse and a sign, "Gone to count something. Back presently." **The finale opens once all four provinces are counted**: filing the Census needs the whole of it.

**The bureaucrat's beats** (interludes): the Office of Tidiness arrives in the prologue to archive the book; between chapters it tries to tidy something in Puttington (renumbering the Big Loop's homes, alphabetising the flamingos, laminating the Gazette); each attempt fails gently and the town shrugs; the finale undoes the scheme.

**Afterwards** (owner, 2026-11-07):
- Peregrine moves into the toy rocket (section 3a) and sends letters.
- The newcomer is promoted to **Enumerator of the Realm** (it matches "the Realm of Puttlandia" in Decree); from then on the narrator uses the title, never "the newcomer".
- The Census Book gets its first page back, with his name.
- **The one who welcomes**: when a province arrives each month, the Enumerator meets its delegate at the Welcome Gate (a small welcome scene); when a Chronicle resident moves into Puttington, the Enumerator may welcome them (a short storylet that starts a friendship). Both optional, neither ever expires.

## 3a. Peregrine's home (owner, 2026-11-07)

- **He moves into the toy rocket on the Big Loop** (`rocket` in `TOWN.landmarks`, `src/game/town-layout.js`), not a bench and not a spare room: an eccentric home beside one of Puttington's oddities.
- **Why the rocket**: of everywhere he counted, the Lunar Dairy was his favourite. He had to leave it in the end, because the moon's dairy no longer agrees with him (he grew lactose intolerant, gently played for comedy, never for sympathy). The rocket reminds him of his favourite province. It also explains the photo of him and his bicycle on the moon pasture (his Lunar Dairy trace).
- **Only for players who finished Volume One**: the Big Loop is the same for everyone, so his door, his window light and his bicycle by the pedestal appear through the lens for players who have finished the volume. Everyone else sees the plain rocket.
- To check at build time: a door and a lit window as small additions drawn beside the Polyfork model (it is a model, not one of the town's own shapes), passing the footprint test.

## 4a. Where the province people are (2026-11-07)

**Province people live in walkable districts**, mini-towns like Puttington, being built on `main` (`docs/province-continuity.md`; Pink-Beak Atoll first, `src/game/districts/pink-beak-atoll.js`, then the other three founding provinces). Ownership, so nothing is built twice:

| Layer | Owns | Where |
| --- | --- | --- |
| The district | The place: buildings, gates, props, where each person stands | `src/game/districts/<province>.js` |
| The people registry | Who each person is: name, temperament, ties, voice and lines, through `speak()` | `src/people/`, keys `local:<province>:<id>` |
| Ministry Permits | What happens with them: the chapter, quests, friendship, Peregrine's trace | `src/rpg/`, the Volume One data |

**The places each chapter uses are a contract** (`docs/story-places.md`, `src/lib/story-places.js`, branch `story-places`): the story's needs (`STORY_NEEDS`) against each district's places, kept in step by `tests/story-places.test.js`. Volume One's needs: the bandstand in Fondant Hills, the windmills in Windmill Canton, the Tribunal on the Atoll, the pasture and the milking green in Lunar Dairy.

Every person in a district is a body from the approved citizen pool, built through `citizenParams` (AGENTS.md, Hub Town), so the age knob is always adult.

**The Atoll's chapter fits what is built**: its custom (every flamingo named and registered) is heard at the **Flamingo Tribunal**. Its cast comes from the district's keepers and residents once they have person keys. Volume One is written for all four founding provinces; its build waits for their districts.

## 4b. Rewards (owner, 2026-11-07)

Rows in the economy (`docs/economy.md`); merit as the grade table (100 a chapter, a promotion at the finale).

| When | Coins | Also |
| --- | --- | --- |
| The prologue | 300 | The first permit, the cottage, a companion if chosen, the APPOINTED stamp |
| Each founding chapter | 300 to 500 | The province's Census Book page and stamp; a garden keepsake (a sprinkle jar, a sail scrap, a flamingo registration certificate, a moon-milk bottle); travel papers |
| The finale | 500 | The CENSUS FILED stamp, Peregrine's pencil (a keepsake), the Census Book's first page, and **his satchel, worn by the player's citizen**: earned only, never sold, the handover made visible |

## 5. Still to settle

1. **The people of the founding provinces**: who the newcomer meets in each (where they stand is settled, section 4a), written as each district lands; the Atoll first.
2. ~~The Clerk, the bureaucrat, the prologue~~: settled (sections 2a, 2b). ~~Afterwards~~: settled (sections 3a, 4).
3. ~~Rewards~~: settled (section 4b).
4. **The writing**, then **the read-through**.
