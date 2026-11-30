# Volume Two: every line, for the read-through

The writing for Ministry Permits' second volume, the Great Duck Race and the Long Table, from the preproduction in
`docs/volumes/volume-two.md` (sections 1 to 1d, settled 2026-11-07 and 2026-11-08). Written 2026-11-23 on
`volume-two-lines`, cut from `main` at `8b5bd80`. **Nothing here is code, and no string is in `src/lib/strings.js`
yet.** The keys are proposals; the design doc (`docs/design/m8-volume-two.md`, next) turns these into quest steps, and
the build adds the strings once the owner has read this through.

Written to the same rules as Volume One (`docs/design/m4-volume-one.md`, section 11), and checked the same way: every
line against `lineProblems` in `src/dialogue/voice.js` (130 characters at most, the blocklist), by
`scripts/check-volume-lines.mjs` on this branch. Section 10 is the read-through notes; section 11 the questions this
writing raised that only the owner can settle.

## Contents

1. The shape
2. The opening: In Which a File Is Found
3. Windmill Canton: In Which the Canton Won, Obviously
4. Pink-Beak Atoll: In Which the Appeal Is Heard
5. Fondant Hills: In Which There Is No Water, Only Syrup
6. Lunar Dairy: In Which the Cows Are Asked to Start Something
7. Building the course: In Which Everyone Digs
8. Race day: In Which the Ducks Are Released
9. The Long Table: In Which Everyone Brings Something
10. Afterwards
11. Read-through notes
12. For the owner: questions the writing raised

## 1. The shape

Volume One was a search that worked in any order. Volume Two builds toward an event, so it runs mostly in order: the
quarrel has to be heard before anyone builds anything. The only free choice of order is the two neutral provinces'
contributions, which come after the ruling and before the course.

| Part | Where | Starts | Requires | The car | About |
| --- | --- | --- | --- | --- | --- |
| The opening | Puttington: the Records Office, the duck pond | Given, when the volume opens | Volume One finished | | 15 minutes |
| Windmill Canton | The lock, the mills | Given | The opening | A passenger ride: the delegation to the Atoll | 20 to 25 minutes |
| Pink-Beak Atoll | The Flamingo Tribunal | Given | Windmill Canton | | 20 minutes |
| Fondant Hills | The bandstand, the Tea Room | Given | The Atoll | A delicate delivery: the trophy cake | 20 minutes |
| Lunar Dairy | The pasture | Given | The Atoll | A delivery: the cows' bell to the start | 20 minutes |
| Building the course | The lock, the lagoon, the Records Office | Given | Fondant Hills and Lunar Dairy | Deliveries of course parts | 25 minutes |
| Race day (the tentpole) | The whole course | Given | The course | The marshal's drive | 15 to 20 minutes |
| The Long Table (the finale) | Along the course's banks | Given | Race day | Pots of chili; guests to the table | 25 to 30 minutes |

Fondant Hills and Lunar Dairy open together after the ruling, so the Docket holds at most two Volume Two chapters at
once and has room for an errand. The narrator calls the player **the Enumerator** throughout (their title since
Volume One); nobody calls them by name or comments on them.

**Who is who.** People are named as their titles, as the founding casts are. `the Clerk` is the Records Office's
keeper (`keeper:records`); `the Clerk of the Tribunal` is the Atoll's (`local:pink-beak-atoll:tribunal-clerk`). Where
both are in one scene, the Atoll's is always "the Clerk of the Tribunal".

**Key prefixes.** `vo2O` the opening, `vo2W` the Canton, `vo2A` the Atoll, `vo2F` Fondant Hills, `vo2L` Lunar Dairy,
`vo2C` the course, `vo2R` race day, `vo2T` the Long Table, `vo2D` the Docket, `vo2Z` afterwards. Titles are
`vo2<Part>Title`.

## 2. The opening: In Which a File Is Found

**Beats.** The Clerk, tidying the archive for Volume One's bound copy, finds a file nobody has opened since 1990. The
Angler, at the duck pond, remembers race day. Inspector Fold arrives to say no race may be held while an appeal is
pending, which is the first anyone has heard of an appeal. The appeal sits at the Flamingo Tribunal; to hear it, both
sides must attend, and the Canton has never agreed to.

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2OpeningTitle` | (title) | A File Is Found |
| `vo2O1` | narrator | Volume Two. The Great Duck Race. |
| `vo2O2` | narrator | Chapter. In Which a File Is Found. |
| `vo2O3` | narrator | The Census was filed, and the Records Office had room in its cabinets for the first time in living memory. |
| `vo2O4` | narrator | Room, in the Clerk's experience, is where files go to be found. |

At the Records Office (`file`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2O5` | the Clerk | Enumerator. Do come in. I was making room behind the Census, and the room had something in it. |
| `vo2O6` | the Clerk | A file. Tied with pink ribbon on one side and navy ribbon on the other. The knots have not spoken in years. |
| `vo2O7` | the Clerk | “The Great Duck Race. Result: under appeal. Race: suspended, pending a ruling. 28 June 1990.” |
| `vo2O8` | the Clerk | Pending. Since 1990. I have known files to pend. I have never known one to pend with such commitment. |
| `vo2O9` | the Clerk | There is a photograph clipped inside, face down. I have not turned it over. It is not addressed to me. |
| `vo2O10` | the Clerk | Someone in town will remember the race. Someone always remembers. It is why we keep files: to check. |
| `vo2O11` | narrator | The file was thin, and very slightly damp, as if it had once been left out in the rain beside a pond. |

The Angler, at the duck pond (`angler`, a `say`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2O12` | the Angler | The duck race? I was there. Every province floated a duck, from the Canton's mills right down to the Atoll's lagoon. |
| `vo2O13` | the Angler | Two ducks came in together, the Canton's and the Atoll's. Both sides cheered. Then both sides stopped cheering. |
| `vo2O14` | the Angler | Nobody's raced since. I've sat by this pond forty years waiting to hear who won. The ducks here don't know either. |

Inspector Fold, at the Records Office (`fold`, a scene ending in choices):

| Key | Who | Line |
| --- | --- | --- |
| `vo2O15` | narrator | The Inspector was already waiting at the counter, which is the Inspector's preferred way of arriving. |
| `vo2O16` | Inspector Fold | Inspector Fold. I understand a file has been opened. Further to the file, no race may be held while an appeal is pending. |
| `vo2O17` | Inspector Fold | I have the appeal paperwork. I have always had it. Nobody has asked. It is filed at the Flamingo Tribunal, under P. |
| `vo2O18` | Inspector Fold | An appeal is heard when both sides attend. The Atoll attends every year. The Canton has declined since 1990. |
| `vo2O19` | (choice) | Then the Canton must be asked |
| `vo2O20` | (choice) | Under P? |
| `vo2O21` | (choice) | Has anyone asked the ducks? |
| `vo2O22` | Inspector Fold (reply) | Asked. Yes. Nobody has tried asking. The Office of Tidiness generally waits to be asked itself. |
| `vo2O23` | Inspector Fold (reply) | For pending. Everything at the Tribunal is filed under P. It is a very tidy tribunal. |
| `vo2O24` | Inspector Fold (reply) | The ducks are rubber, and have no standing. I checked in 1991. It was a short meeting. |
| `vo2O25` | Inspector Fold (after) | If the Canton attends, I shall bring the paperwork. Laminated. It has been waiting thirty-odd years. Good day. |
| `vo2O26` | the Clerk (after) | He has left a copy of the appeal form behind. Under the Canton's name it says “Will not attend.” In the Canton's hand. |

The closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2O27` | narrator (closing) | The case file went into the Enumerator's satchel. It weighed almost nothing, and had been holding up a race for decades. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D1` | Go to the Records Office. |
| `vo2D2` | Ask the Angler about the race, by the duck pond. |
| `vo2D3` | Go back to the Records Office. |

## 3. Windmill Canton: In Which the Canton Won, Obviously

**Beats.** The Lock Keeper shows the old start line, silted up under the lock. The West Miller is sure the Canton won
and sees no reason to go and hear it. The East Miller, quietly, would like to know. The Enumerator persuades the West
Miller to attend (the choice). The Lock Keeper comes too, to see the water at the other end. A passenger ride takes
the Canton's delegation to the Atoll: the first time the Canton has gone to the Tribunal since 1990.

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2CantonTitle` | (title) | Windmill Canton |
| `vo2W1` | narrator | Chapter. In Which the Canton Won, Obviously. |
| `vo2W2` | narrator | The Canton tells the time by its windmills, and its opinions by its millers. Both turn slowly and never stop. |

The Lock Keeper, at the lock (`lock`, a scene at the millstream):

| Key | Who | Line |
| --- | --- | --- |
| `vo2W3` | Lock Keeper | Welcome back. You've the look of someone carrying a file. Everyone who's carried a file here was asking about the race. |
| `vo2W4` | Lock Keeper | This was the start line. Just there, under the lock. Every duck in the country went through my lock that day. |
| `vo2W5` | Lock Keeper | It's silted up now. I open the lock every morning anyway. One day somebody might need it. |
| `vo2W6` | Lock Keeper | If you want the Canton at the Tribunal, you want the West Miller. Where the West Miller goes, the Canton follows, grumbling. |

The two millers (`west`, `east`, `town.talked`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2W7` | West Miller | The race? We won, obviously. Our duck crossed first. The Atoll's crossed second, very close behind, out of envy. |
| `vo2W8` | West Miller | Go to the Tribunal? To be told what we already know? The flamingos have had since 1990. I shan't hurry them. |
| `vo2W9` | East Miller | The West Miller says we won. I think we did too. But I would quite like to hear somebody else say so. |
| `vo2W10` | East Miller | I have never been to the Atoll. They say the lagoon is pink at sunset. And that they grow a pink pineapple. |

The persuasion (`persuade`, a scene at the west mill ending in choices; `replyBy` the West Miller):

| Key | Who | Line |
| --- | --- | --- |
| `vo2W11` | West Miller | You again. With the file. You want me to go to the Atoll and sit in front of a lot of birds. |
| `vo2W12` | (choice) | Then they'll have to say you won |
| `vo2W13` | (choice) | Bring your flour. The Atoll's never tried it |
| `vo2W14` | (choice) | The East Miller would like to hear it |
| `vo2W15` | West Miller (reply) | Said aloud, in a court, in front of the Atoll. Minuted. Hm. Fetch my good cap. |
| `vo2W16` | West Miller (reply) | They've never tried it? Thirty-odd years of feuding and never tried our flour? That is the real scandal. A sack, then. |
| `vo2W17` | West Miller (reply) | Did they. They never said. They never say anything, the east mill. Very well. For the east mill. |
| `vo2W18` | West Miller (after) | The Lock Keeper had better come too. Somebody neutral. Somebody who knows where the start line was. |

The ride (`ride`, the passenger ride: the West Miller and the Lock Keeper to the Atoll's gate). Their lines on the
way, said in the car as a ride's passengers speak:

| Key | Who | Line |
| --- | --- | --- |
| `vo2W19` | West Miller (setting off) | Drive steadily. The Canton has not been to the Tribunal in decades. It would like to arrive looking composed. |
| `vo2W20` | Lock Keeper (on the way) | Look, the Duckway. That's our water, all the way down. I've never followed it to the end. |
| `vo2W21` | West Miller (on the way) | Salt water. You can smell it from here. Real ducks race on a proper millrace. I'm only saying. |
| `vo2W22` | Lock Keeper (arriving) | The lagoon really is pink. Don't tell the West Miller I said it was lovely. It's lovely. |

The closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2W23` | narrator (closing) | The Canton arrived at the Atoll with a sack of flour, a file and a Lock Keeper, looking very nearly composed. |
| `vo2W24` | narrator (closing) | The Lock Keeper gave the Enumerator a spare key to the lock, “in case somebody needs it, someday soon.” |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D4` | Find the Lock Keeper on the millstream. |
| `vo2D5` | Hear the West Miller's side. |
| `vo2D6` | Hear the East Miller's side. |
| `vo2D7` | Ask the West Miller to come to the Tribunal. |
| `vo2D8` | Drive the Canton's delegation to the Atoll. |

## 4. Pink-Beak Atoll: In Which the Appeal Is Heard

**Beats.** The Sandcastle Architect meets the delegation with the Atoll's side. The Tribunal sits, both sides present
for the first time since 1990; Inspector Fold brings the paperwork. The photograph is turned over. Neither duck won: a
real mallard paddled over the line first. Nobody speaks; then the Lock Keeper laughs, then everybody does. The rivals
agree to build a new course together, and ask the Enumerator, who belongs to neither, to name it (the choice). The
East Miller and the Kiosk Keeper meet over a pink pineapple.

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2AtollTitle` | (title) | Pink-Beak Atoll |
| `vo2A1` | narrator | Chapter. In Which the Appeal Is Heard. |
| `vo2A2` | narrator | The Flamingo Tribunal sits every day, hears every case and rules on all of them, eventually. One case had been waiting longer than the rest. |

The Atoll's side (`architect`, `town.talked`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2A3` | Sandcastle Architect | The Canton came. In person. With flour. Real ducks race on salt water, and I hope they brought a towel. |
| `vo2A4` | Sandcastle Architect | Our duck crossed first. I was there. I was building the finish. The tide took the finish, but not the memory. |

The hearing (`hearing`, a scene at the Tribunal):

| Key | Who | Line |
| --- | --- | --- |
| `vo2A5` | Clerk of the Tribunal | Order. The Tribunal is in session. The flamingos have taken their places, and one leg each. |
| `vo2A6` | Clerk of the Tribunal | The matter of the Great Duck Race, 28 June 1990. Both sides present. I shall write that down. It is a first. |
| `vo2A7` | Inspector Fold | Inspector Fold, for the Office of Tidiness. The paperwork, laminated. The photograph, enclosed. I have not looked. |
| `vo2A8` | Clerk of the Tribunal | The flamingos will examine the evidence. The flamingos have examined the evidence. The flamingos have stood on two legs. |
| `vo2A9` | Clerk of the Tribunal | Two legs means they would like the room to see it. Enumerator, you are neutral. Kindly hold it up. |
| `vo2A10` | narrator | The Enumerator turned the photograph over. It showed the finish line in 1990: two rubber ducks, bill to bill, and in front of them both, by a clear length, a mallard. |
| `vo2A11` | narrator | A real one. Brown, unbothered, and paddling over the line on its way somewhere else. |
| `vo2A12` | Clerk of the Tribunal | The Tribunal rules. The race of 1990 was won by a duck. Neither duck. A third duck. Not entered. |
| `vo2A13` | narrator | For a moment nobody said anything. Then the Lock Keeper laughed, and could not stop, and then nobody could. |
| `vo2A14` | West Miller | Thirty-odd years. Thirty-odd years, over a bird who was only passing. |
| `vo2A15` | Sandcastle Architect | It's not even looking at the camera. It didn't know it had won. It's the most Atoll thing I've ever seen. |
| `vo2A16` | Clerk of the Tribunal | The appeal is closed. The suspension is lifted. The race may be held, and the flamingos would like to watch. |

The new course (`course`, a scene at the Tribunal ending in choices; `replyBy` the Clerk of the Tribunal):

| Key | Who | Line |
| --- | --- | --- |
| `vo2A17` | West Miller | The old course is gone. Diverted, dammed, built over. We'd need a new one. From our mills to your lagoon. |
| `vo2A18` | Sandcastle Architect | Both waters in it. Fresh at the top, salt at the bottom. I'll build the finish. The tide will respect it, for once. |
| `vo2A19` | Clerk of the Tribunal | A new course must be registered with a name. Neither side can name it, or we will be here until 2057. Enumerator? |
| `vo2A20` | (choice) | The Long Paddle |
| `vo2A21` | (choice) | The Mallard Mile |
| `vo2A22` | (choice) | Course Number One |
| `vo2A23` | Clerk of the Tribunal (reply) | The Long Paddle. Registered. It is very long, and there will be a great deal of paddling. Accurate. |
| `vo2A24` | Clerk of the Tribunal (reply) | The Mallard Mile. Registered, in honour of the winner. It is several miles. The flamingos will allow it. |
| `vo2A25` | Clerk of the Tribunal (reply) | Course Number One. Registered. The flamingos are delighted. The flamingos approve of numbers. |
| `vo2A26` | Inspector Fold (after) | A new course will need inspecting. Every sluice. Every buoy. I shall bring a ruler. Good day. |

The pineapple (`pineapple`, `town.talked` to the Kiosk Keeper, who has the East Miller with her):

| Key | Who | Line |
| --- | --- | --- |
| `vo2A27` | Kiosk Keeper | The East Miller came straight to the kiosk after the hearing and asked about the pink pineapple. Nobody asks. I'm thrilled. |
| `vo2A28` | East Miller | They're pink all the way through. I have never seen anything like it. I have an idea. I am not telling anyone yet. |

At the Records Office (`read`), and the closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2A29` | the Clerk | The photograph, for the file? A mallard. In the finish. Of course it was. It is always the one nobody entered. |
| `vo2A30` | the Clerk | The Clerk of the Tribunal has signed it on behalf of the flamingos. In pink. I shall frame it. You keep it. |
| `vo2A31` | narrator (closing) | That evening the Atoll and the Canton sat on the south beach together, arguing about where the new course should bend. It was the friendliest argument in years. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D9` | Hear the Sandcastle Architect's side. |
| `vo2D10` | Attend the hearing at the Flamingo Tribunal. |
| `vo2D11` | Stay for what comes after, at the Tribunal. |
| `vo2D12` | See what the East Miller is up to, at the kiosk. |
| `vo2D13` | Take the photograph to the Records Office. |

## 5. Fondant Hills: In Which There Is No Water, Only Syrup

**Beats.** The Village Crier announces the race, and that the Hills have no water to give it. The Head Judge offers
what the Hills do have: the prizes. The Tea Room Proprietor has made the bunting. The Enumerator chooses its colours
(the choice), and then carries the trophy cake across the hills to the Atoll without spilling a crumb (a delicate
delivery).

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2FondantTitle` | (title) | Fondant Hills |
| `vo2F1` | narrator | Chapter. In Which There Is No Water, Only Syrup. |
| `vo2F2` | narrator | Every province was to give the course a stretch of water. The Hills looked at their streams and were honest about them. |

The Crier (the chapter's first step, `town.talked` to the Village Crier):

| Key | Who | Line |
| --- | --- | --- |
| `vo2F3` | Village Crier | Hear ye! The duck race is back! Hear ye: the Hills have no water for it! Hear ye: it would be syrup! |

At the bandstand (`judge`, a scene):

| Key | Who | Line |
| --- | --- | --- |
| `vo2F4` | Head Judge | Our streams run thick and slow, and a duck would stick in them like a spoon in honey. It would not be fair on the duck. |
| `vo2F5` | Head Judge | But a race needs prizes, and the Hills have never once failed to provide a prize. Ribbons. A cup. A trophy cake. |
| `vo2F6` | Bandmaster | And a waltz for the winner. We have been rehearsing it since 1990. It is very well rehearsed. |
| `vo2F7` | Head Judge | The Tea Room has made the bunting. Go and see it. Then the cake must go to the finish, and it must arrive level. |

At the Tea Room (`bunting`, a scene ending in choices; `replyBy` the Tea Room Proprietor):

| Key | Who | Line |
| --- | --- | --- |
| `vo2F8` | Tea Room Proprietor | Bunting! Miles of it. Every flag a different cake. I need someone neutral to choose the colours before anyone else does. |
| `vo2F9` | (choice) | The Canton's navy and the Atoll's pink |
| `vo2F10` | (choice) | Every province's colours |
| `vo2F11` | (choice) | Icing white, all the way |
| `vo2F12` | Tea Room Proprietor (reply) | Navy and pink, turn and turn about. Neither of them can say they were put second. Very diplomatic. |
| `vo2F13` | Tea Room Proprietor (reply) | Every province! Even the ones that haven't arrived yet. I shall leave gaps. Hopeful gaps. |
| `vo2F14` | Tea Room Proprietor (reply) | White. Nobody can quarrel with white. Somebody will try. It will look lovely against the water. |

The delivery (`cake`, a delicate delivery from the bandstand to the Atoll's lagoon; then a `say` at the finish):

| Key | Who | Line |
| --- | --- | --- |
| `vo2F15` | Head Judge | The trophy cake. Four tiers. Do not brake suddenly, do not take a corner with feeling, and do not look at it. It can tell. |
| `vo2F16` | Sandcastle Architect (it arrived level) | A trophy made of cake. On the Atoll. Level. The tide will want it. The tide cannot have it. |
| `vo2F17` | Sandcastle Architect (it arrived tilted) | It's leaning a little. So is everything on the Atoll. It'll fit right in. |

The closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2F18` | narrator (closing) | The Hills had given the course no water at all, and everything else. The Head Judge sent a string of the bunting home with the Enumerator, for the garden fence. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D14` | Hear the news from the Village Crier. |
| `vo2D15` | Go to the bandstand. |
| `vo2D16` | Choose the bunting at the Tea Room. |
| `vo2D17` | Carry the trophy cake to the Atoll's lagoon. Level. |

## 6. Lunar Dairy: In Which the Cows Are Asked to Start Something

**Beats.** The Moonwalk Guide has heard about the race and wants the Dairy in it. A starting pistol is out of the
question; the Herd Singer suggests the cows' moo, timed to the second. Which cow starts it is the choice. The Moon
Farmer gives the herd's official bell, which goes to the start at the Canton's lock (a delivery).

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2DairyTitle` | (title) | Lunar Dairy |
| `vo2L1` | narrator | Chapter. In Which the Cows Are Asked to Start Something. |
| `vo2L2` | narrator | The Lunar Dairy has very little water and no ducks. It has, however, the most punctual cows in the Realm. |

The Guide (the chapter's first step, `town.talked` to the Moonwalk Guide):

| Key | Who | Line |
| --- | --- | --- |
| `vo2L3` | Moonwalk Guide | A duck race! The Dairy wants in. We can't float anything here, it floats off. Go and see the Herd Singer. |

At the pasture (`signal`, a scene ending in choices; `replyBy` the Herd Singer):

| Key | Who | Line |
| --- | --- | --- |
| `vo2L4` | Herd Singer | A race needs a start. Somebody suggested a starting pistol. The cows were very upset. So was I. |
| `vo2L5` | Herd Singer | The cows moo at milking, to the second. Every night. You could set a race by it. You could set anything by it. |
| `vo2L6` | Herd Singer | Only one of them should do it. Three moos would be a false start. You choose. They will take it well. Mostly. |
| `vo2L7` | (choice) | Buttercup, for the high note |
| `vo2L8` | (choice) | Clover, for the low one |
| `vo2L9` | (choice) | Primrose, who likes it when everyone stops |
| `vo2L10` | Herd Singer (reply) | Buttercup. She'll be heard in the Canton. She'll probably be heard in the Atoll. She is already practising. |
| `vo2L11` | Herd Singer (reply) | Clover. A low moo carries along water. The ducks will feel it before they hear it. Very professional. |
| `vo2L12` | Herd Singer (reply) | Primrose. She has never started anything in her life. She looks thrilled. That is her thrilled face. |

The bell (`bell`, `town.talked` to the Moon Farmer; then a delivery to the Canton's lock, ending in a `say`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2L13` | Moon Farmer | The herd's official bell. It rings when the moo goes. Take it to the start. Hold it tight. Things float off here. |
| `vo2L14` | Lock Keeper (the bell arrives) | A bell from the moon. For my lock. I've waited years for somebody to need the lock, and now it has a bell. |

The closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2L15` | narrator (closing) | The Dairy had given the race its start: one cow, one moo, one bell. The Moon Farmer pressed a small copy of the bell on the Enumerator, “for the shelf, before it floats off.” |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D18` | Talk to the Moonwalk Guide. |
| `vo2D19` | See the Herd Singer at the pasture. |
| `vo2D20` | Ask the Moon Farmer for the bell. |
| `vo2D21` | Take the bell to the Lock Keeper. |

## 7. Building the course: In Which Everyone Digs

**Beats.** With the prizes and the start in hand, the course is built, stretch by stretch: the Lock Keeper clears the
old start line, the Sandcastle Architect builds the finish in the lagoon, and the Enumerator runs the parts between
(deliveries: a sluice gate to the Canton, buoys to the Atoll). Inspector Fold inspects. The East Miller is seen
trading flour for pineapples. The course is finished, and the Clerk registers it.

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2CourseTitle` | (title) | The Course |
| `vo2C1` | narrator | Chapter. In Which Everyone Digs. |
| `vo2C2` | narrator | A course from the Canton's mills to the Atoll's lagoon, following the Duckway, with every province lending a hand and some lending opinions. |

At the Records Office (`plans`, a scene):

| Key | Who | Line |
| --- | --- | --- |
| `vo2C3` | the Clerk | The plans have arrived. Two sets. The Canton's are drawn in pencil, the Atoll's in sand. The sand did not travel well. |
| `vo2C4` | the Clerk | They agree on everything but the bend at the halfway mark. I have marked it “to be agreed on the day.” |
| `vo2C5` | the Clerk | Parts go out from the Post Office. A sluice gate for the lock, buoys for the lagoon. Do drive carefully. They are new. |

The deliveries (`parts`, two deliveries, in either order; each ends in a `say`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2C6` | Lock Keeper (the sluice gate arrives) | The new sluice gate! The old start line's clear again. Look: the water remembers where it goes. |
| `vo2C7` | Sandcastle Architect (the buoys arrive) | Buoys! For the finish. I've built it out of sand, stone and stubbornness. The tide came in this morning and went round. |

The inspection (`inspect`, a scene at the lock ending in choices; `replyBy` Inspector Fold):

| Key | Who | Line |
| --- | --- | --- |
| `vo2C8` | Inspector Fold | Inspector Fold. I have inspected the course. Every sluice. Every buoy. My findings, in brief: the river is not straight. |
| `vo2C9` | Inspector Fold | A straight river would be tidier. I have drawn one. It goes through the Fondant Hills' tea room. I am open to comment. |
| `vo2C10` | (choice) | Rivers bend, Inspector |
| `vo2C11` | (choice) | Would you like to name a buoy? |
| `vo2C12` | (choice) | Inspect it from the water |
| `vo2C13` | Inspector Fold (reply) | Bend. Yes. I am told they do. I had hoped it was a phase. I shall note it as a feature. Good day. |
| `vo2C14` | Inspector Fold (reply) | Name a. I. Buoy Number Fourteen shall be called Regulation. I shall visit it. Good day. |
| `vo2C15` | Inspector Fold (reply) | From the water? I do not go in water. I would have to fold my socks. I shall withdraw the drawing. Good day. |

The pineapples (`trade`, `town.talked` to the East Miller):

| Key | Who | Line |
| --- | --- | --- |
| `vo2C16` | East Miller | The Kiosk Keeper sends me pineapples. I send her flour. We meet halfway, at the bend nobody agrees on. |
| `vo2C17` | East Miller | The West Miller thinks I am being friendly. I am. I am also being something else. You will see. |

The course registered (`register`, a scene at the Records Office):

| Key | Who | Line |
| --- | --- | --- |
| `vo2C18` | the Clerk | It is finished. The course is registered, the sluice is shut, and the buoys are where the Atoll put them. |
| `vo2C19` | the Clerk | The bend at the halfway mark is now a very gentle bend. Both sides call it a compromise. Both sides call it theirs. |
| `vo2C20` | the Clerk | The race is set for the second Saturday of summer. Every year, from now on. The ducks have been informed. |
| `vo2C21` | narrator (closing) | The Atoll gave the Enumerator a spare buoy, slightly sandy, for the garden pond. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D22` | See the plans at the Records Office. |
| `vo2D23` | Deliver the sluice gate and the buoys. |
| `vo2D24` | Meet the Inspector at the lock. |
| `vo2D25` | Call on the East Miller. |
| `vo2D26` | Register the course at the Records Office. |

## 8. Race day: In Which the Ducks Are Released

**The tentpole.** Played any time as a chapter; on the live day (the second Saturday of summer) the town turns out
for everyone, and a player who visits that day is there (`there:volume-two:<year>`, the "I was there" stamp). No line
below says what day it is, so the chapter reads the same in March or in June.

**Beats.** The start at the lock: the moo, the bell, the ducks away. The Enumerator, as marshal, drives the course
alongside them (the marshal's drive, where the country rally pastime first appears), past townsfolk at the roadside.
At the finish, the mallard's descendant, guest of honour, paddles out to meet
them and crosses the line first. The flamingos rule it traditional. Nobody minds; it is the best result anyone could
have hoped for.

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2RaceTitle` | (title) | Race Day |
| `vo2R1` | narrator | Chapter. In Which the Ducks Are Released. |
| `vo2R2` | narrator | On race day the whole Realm came out to the Duckway's banks. Even the Office of Tidiness came, wearing a slightly less formal tie. |

At the start (`start`, a scene at the lock):

| Key | Who | Line |
| --- | --- | --- |
| `vo2R3` | Inspector Fold | A marshal must be identifiable. Regulation sash. I have laminated it. Please do not fold it. Nobody can. |
| `vo2R4` | Lock Keeper | Every duck in the country, through my lock. I said it'd happen. I said it to nobody, but I said it. |
| `vo2R5` | Lock Keeper | (by the cow chosen: Buttercup) Listen. Here comes the start. All the way from the moon, on the high note. |
| `vo2R6` | Lock Keeper | (by the cow chosen: Clover) Feel that? That's Clover. Low and steady, right through the water. Here they go. |
| `vo2R7` | Lock Keeper | (by the cow chosen: Primrose) There. Primrose has stopped chewing. That means go. That's the start! |
| `vo2R8` | narrator | The bell rang, the lock opened, and the ducks went through it in one cheerful yellow crowd. |

The plain line under `vo2R5` to `vo2R7` (shown when no cow was stored, which never happens in play):

| Key | Who | Line |
| --- | --- | --- |
| `vo2R9` | Lock Keeper | Listen. Here comes the start. All the way from the moon. |

The marshal's drive (`marshal`, the drive along the course: the roadside lines, one at each stretch, said by whoever
stands there):

| Key | Who | Line |
| --- | --- | --- |
| `vo2R10` | East Miller (the mills) | Go on, marshal! Keep them honest! They're rubber, they can't be anything else, but keep them honest! |
| `vo2R11` | Village Crier (the bend) | Hear ye! The ducks are at the bend! Hear ye: both sides agree it's their bend! Hear ye: this is progress! |
| `vo2R13` | Herd Singer (the bridge) | Did you hear her? I cried a little. The cows pretended not to notice. |
| `vo2R14` | Kiosk Keeper (the lagoon) | Ices for the marshal! No, eyes on the ducks. I'll keep one for you. It'll be a puddle. A pink one. |
| `vo2R28` | Kiosk Keeper (the marshal's arrival card, added 2026-11-28) | You brought them all home! I kept your ice cream. It's a puddle now, like I promised. A pink one. |

At the finish (`finish`, a scene at the lagoon):

| Key | Who | Line |
| --- | --- | --- |
| `vo2R15` | narrator | At the finish, out of the reeds, came a mallard. She was the granddaughter of the 1990 winner, and the guest of honour, and she had not been told the rules. |
| `vo2R16` | narrator | She paddled out to meet the ducks, turned round, and crossed the line a clear length ahead of all of them. |
| `vo2R17` | Clerk of the Tribunal | The flamingos have conferred. The race is won by a mallard. Again. The flamingos rule it traditional. |
| `vo2R18` | West Miller | A mallard. Again! Well. At least this time we know who to congratulate. |
| `vo2R19` | Sandcastle Architect | My finish stood. The whole race. The tide came in and looked at it and went home. Best day of my life. |
| `vo2R20` | Bandmaster | The waltz! Thirty-odd years we've rehearsed it. Everybody, the waltz! The duck may lead. |
| `vo2R21` | narrator (closing) | The Enumerator kept the sash. It would not fold, and nobody tried. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D27` | Go to the start, at the Canton's lock. |
| `vo2D28` | Marshal the race along the course. |
| `vo2D29` | Be at the finish, on the Atoll's lagoon. |

## 9. The Long Table: In Which Everyone Brings Something

**Beats.** At the close of the Summer Fete, the two provinces end the season with a feast: one table, the length of
the course, along its banks. The Enumerator is asked what they will bring (the choice), carries pots of chili across
the hills without spilling (a delicate delivery) and brings the Angler to the table (a passenger ride). Inspector Fold
stamps every casserole. The chili cook-off, chaired by the Head Judge: the West Miller and the Sandcastle Architect
enter, and the East Miller wins outright, with the Atoll's pink pineapple. The Atoll is first on its feet. As the
lanterns go up, the mallard's egg hatches by the lagoon, and the duckling, the winner's newest descendant, comes to
the Enumerator. They name her (the second choice).

The opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo2TableTitle` | (title) | The Long Table |
| `vo2T1` | narrator | Finale. In Which Everyone Brings Something. |
| `vo2T2` | narrator | At the close of the Summer Fete the Canton and the Atoll laid one table along the whole of the course, from the mills to the lagoon, and invited everyone. |
| `vo2T3` | narrator | It was, the Clerk measured afterwards, the longest table in the history of the Realm. The Clerk measured it twice. |

At the Records Office (`invite`, a scene ending in choices; `replyBy` the Clerk):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T4` | the Clerk | The invitation. “Bring a dish in your province's spirit.” The Hills are bringing desserts. Naturally. |
| `vo2T5` | the Clerk | The Canton, bread from the mills. The Dairy, cheese. The Clubhouse, coffee and pie. You live in Puttington. What will you bring? |
| `vo2T6` | (choice) | Something from my garden |
| `vo2T7` | (choice) | A Clubhouse pie, carried with care |
| `vo2T8` | (choice) | A chair. Somebody always needs a chair |
| `vo2T9` | the Clerk (reply) | From your own garden. The table will be very glad of it. I shall write “home grown” on the label. |
| `vo2T10` | the Clerk (reply) | A pie. There will be other pies. Yours will be the one that arrived whole. That is a kind of distinction. |
| `vo2T11` | the Clerk (reply) | A chair. That is the most useful thing anyone has said all week. I shall put you down for two. |

The chili (`chili`, a delicate delivery of the cook-off's pots from the Canton across the hills to the table; then a
`say` from the West Miller):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T12` | West Miller | The chili. Two pots. Mine, and the East Miller's, which is a secret, apparently. Don't spill either. Especially mine. |
| `vo2T13` | West Miller (it arrived level) | Not a drop spilled. You'd make a miller. A slow one. Millers are slow. It's a compliment. |
| `vo2T14` | West Miller (it arrived sloshed) | A little on the lid. The lid can have it. The rest goes to the judge. |

The Angler's ride (`guest`, a passenger ride from Puttington's duck pond to the table):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T15` | the Angler (setting off) | A table the length of the race. I watched the old one from the bank. I'd like to sit down for this one. |
| `vo2T16` | the Angler (arriving) | Look at it. All the way along the water. I'll take the seat by the finish. I want to see who wins, this time. |

The certificates (`fold`, a scene at the table):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T17` | Inspector Fold | Inspector Fold. Every dish requires a certificate of hygiene. I have brought four hundred. And the stamp. |
| `vo2T18` | narrator | He spent the evening walking the length of the table, stamping casseroles. Nobody stopped him. He looked very happy. |
| `vo2T19` | Inspector Fold | This cheese is from the moon. I have no form for the moon. I shall stamp it twice, to be safe. |
| `vo2T20` | Peregrine | No cheese for me, thank you. The Dairy and I are on very good terms, from a distance. Is that bread? Splendid. |

The cook-off (`cookoff`, a scene at the table):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T21` | Head Judge | The chili cook-off. Three entries, three forks. One to taste, one to think, and one the West Miller has asked to borrow. |
| `vo2T22` | Sandcastle Architect | The Atoll's chili. Moulded as a sandcastle. Please eat the east wing first. It is load-bearing. |
| `vo2T23` | West Miller | The west mill's chili. Thick enough to stand a spoon in. We tested. The spoon is still standing. |
| `vo2T24` | East Miller | Mine has pineapple in it. The pink one. From the Atoll. I had the idea at the Tribunal. I have been trading all summer. |
| `vo2T25` | narrator | The Head Judge tasted, thought, and then put down all three forks, which nobody in the Hills had ever seen. |
| `vo2T26` | Head Judge | The cook-off goes to the East Miller, outright. Not a tie. A chili that could only exist because of the other side. |
| `vo2T27` | Sandcastle Architect | The Atoll would like it noted that the pineapple did most of the work. And that we are very proud of it. |
| `vo2T28` | West Miller | The east mill. The quiet one. All summer, under my nose. Well. It is the Canton's best chili. I'll say it. I have said it. |
| `vo2T29` | narrator | The Atoll was first on its feet. The Canton was second, very close behind, out of pride. |

A player who has grown the pink pineapple in the garden (an extra line after `vo2T24`; section 12, question 2):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T30` | East Miller (the player has grown the pink pineapple) | You've grown the Atoll's pink pineapple yourself. Then you know why it works: it's sweet, and it doesn't hurry. |

The lanterns, and the duckling (`hatch`, a scene at the lagoon's end of the table, ending in choices; `replyBy` the
Clerk of the Tribunal):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T31` | narrator | As the lanterns went up along the course, someone at the far end called for quiet. By the lagoon, under the reeds, an egg was hatching. |
| `vo2T32` | narrator | The mallard who had won the race stood over it, unbothered. The duckling came out, looked at the table, and walked straight to the Enumerator. |
| `vo2T33` | Clerk of the Tribunal | The flamingos have conferred. She has chosen. A descendant of the 1990 winner must be registered with a name. |
| `vo2T34` | (choice) | Photo Finish |
| `vo2T35` | (choice) | Pending |
| `vo2T36` | (choice) | Number Two Hundred and Fourteen |
| `vo2T37` | Clerk of the Tribunal (reply) | Photo Finish. Registered. A fine name for a duck who will never once look at the camera. |
| `vo2T38` | Clerk of the Tribunal (reply) | Pending. Registered. It is the first thing in thirty-odd years that the Atoll and the Canton have found funny together. |
| `vo2T39` | Clerk of the Tribunal (reply) | Two hundred and fourteen. Registered. The flamingos are delighted. Number two hundred and thirteen was the last duck. |
| `vo2T40` | the Clerk (after) | The race is resumed and the file is closed. I have stamped it. Here. The stamp is yours too. |

The closing pages:

| Key | Who | Line |
| --- | --- | --- |
| `vo2T41` | narrator (closing) | The summer ended at a very long table, with everyone seated at it, and the two loudest provinces in the Realm quietly passing each other the bread. |
| `vo2T42` | narrator (closing) | The Enumerator went home to Puttington with a sash that would not fold, a recipe for pineapple chili, and a duckling who would not be left behind. |
| `vo2T43` | narrator (closing) | On the Big Loop the next morning, someone had pinned a winner's ribbon on the giant rubber duck. Nobody owned up. Nobody needed to. |

The East Miller's recipe (the keepsake's card, read on the shelf):

| Key | Who | Line |
| --- | --- | --- |
| `vo2T44` | East Miller (the recipe card) | Pineapple chili, the east mill's way. Beans, tomatoes, Canton flour to thicken, and one pink pineapple, traded for fairly. Cook slowly. Share. |

The Docket:

| Key | Line |
| --- | --- |
| `vo2D30` | Answer the invitation at the Records Office. |
| `vo2D31` | Carry the chili across the hills to the table. Level. |
| `vo2D32` | Bring the Angler to the table. |
| `vo2D33` | Find the Inspector at the table. |
| `vo2D34` | Sit in on the cook-off. |
| `vo2D35` | Go to the lagoon's end of the table. |

## 10. Afterwards

Lines for after the finale, in the player's own copy only (the lens). None keeps a story going: the rivals stay
twinned, the race comes back each year, and nobody's thread continues.

| Key | Who | Line |
| --- | --- | --- |
| `vo2Z1` | the Angler (by the duck pond, once the volume is done) | That mallard nesting by the big duck. Came the week after the Long Table. Wouldn't surprise me who she's related to. |
| `vo2Z2` | the Angler (race day, each year) | Race day. I've my seat at the finish. Same seat every year now. I'd like to see a rubber duck win, once. Just to see it. |
| `vo2Z3` | West Miller (Canton, once the volume is done) | The Atoll? Fine people. Wrong about water. We have them up for bread on Sundays. |
| `vo2Z4` | Sandcastle Architect (Atoll, once the volume is done) | The Canton? Fine people. Wrong about water. They bring bread on Sundays. I build them a castle. It lasts until Monday. |
| `vo2Z5` | Gazette (on this day, 28 June) | On this day in 1990, the Atoll and the Canton began a quarrel about a duck race. Both now say the other started it. |
| `vo2Z6` | Gazette (race day, each year) | The Great Duck Race is today, from the Canton's lock to the Atoll's lagoon. The mallards are expected to win. |
| `vo2Z7` | Gazette (the day after race day) | The Great Duck Race was won yesterday by a mallard. A spokesduck declined to comment. |
| `vo2Z8` | Peregrine (at the rocket in Puttington, on the live race day, once Volume Two is open) | Race day! I can hear the cows from here. Two hundred and twelve ducks, the Gazette says. I'd count them myself. I'm retired. |
| `vo2Z9` | Inspector Fold (the next race day, if he named a buoy) | Inspector Fold. I have visited Buoy Number Fourteen. Regulation is in excellent order. Thank you for asking it. Good day. |

The companion: the duckling is named as the player chose (`vo2T34` to `vo2T36`) and is a home animal under the
Companion Contract. Her own companion lines (hello, glad, polite, and three everyday) are written with her pool entry
in the design doc, in the companions' own voice rules (`docs/companions.md`).

## 11. Read-through notes

Checked against `docs/compendium.md` 2.3 and 2.4, rpg-design 10.5, and Volume One's notes, line by line.

1. **The narrator is never cheeky.** Kept: the narrator's jokes are deadpan ("the Inspector's preferred way of
   arriving", "The Clerk measured it twice").
2. **Townsfolk may be cheeky once in their set.** No chapter line is cheeky; the volume's humour is the joke on
   everybody (the mallard), which the feeling asks for. Candidates if the owner wants one or two, clean golf jokes in
   character: the West Miller, "Our duck had the better line. Just not the better stroke." (prickly); the Kiosk Keeper,
   "Ices are the only thing on the Atoll that go in the hole faster than a putt." (sunny). Neither is in the tables.
3. **The Ministry, the Clerk and Fold are never cheeky, and Fold never wins and is never humiliated.** He gets the
   course's straightness, the sash and the certificates; each scene ends with him leaving on a formula ("Good day")
   or doing a job he loves, and the town shrugs. "I would have to fold my socks" is his habit of folding things.
4. **Never about the player.** No line comments on the player, their body or their name. The West Miller's "You'd
   make a miller. A slow one." is about the driving (the delivery, a play word), and he says it is a compliment.
5. **Nothing that feels like immigration enforcement.** The Canton "attends" a hearing; nobody is let in or kept out.
   The Welcome Gate is not in this volume.
6. **No romance.** The East Miller and the Kiosk Keeper are friends and trading partners, written as friendship
   only ("I am being friendly. I am also being something else" is the chili, and the next chapter says so).
7. **No alcohol.** Ices, tea, coffee, pie, bread, cheese, desserts, chili. Nothing toasts.
8. **No animal on the Atoll becomes dinner.** The chilis are beans and tomatoes (the recipe card says so); no fish,
   no flamingo, no duck on any plate. The Dairy brings cheese, which is the Dairy's own.
9. **Creatures never speak.** The flamingos confer and rule through the Clerk of the Tribunal; the cows moo (described
   by the Herd Singer and the narrator); the mallards are told about. The Gazette's "spokesduck declined to comment"
   is the joke that she did not speak.
10. **No weapons.** The starting pistol is mentioned once, as the thing the cows were upset by and nobody uses.
11. **Nothing locked to a real-world day.** The race-day chapter's lines never say which day it is; only the Clerk's
    "set for the second Saturday of summer" names the live day, as the yearly date. The Long Table's "at the
    summer's end" is the story's time, not a check on the calendar.
12. **Never promise a rule the game does not implement.** "The race is set for the second Saturday of summer. Every
    year, from now on." is true once the yearly race is built (preproduction 1b); "for the garden pond", "for the
    garden fence" and "for the shelf" name places the keepsakes go, which the design doc must give them.
13. **Every chapter works for a player who never putts.** No step waits for a round. The car's parts are rides and
    deliveries, which a player who never putts already does.
14. **Years.** The quarrel began on 28 June 1990 (`since` on the rivalry, `src/lib/relations.js`), so it is 36 years
    old in 2026 and 37 when the volume opens. Preproduction says "forty years"; the lines say "since 1990",
    "decades" or "thirty-odd years" instead, which stays true until 2030. The Angler's "forty years at this pond" is
    his own everyday line (`quipAngler`), about the pond, not the race.
15. **Words.** American words, British spelling (owner, 2026-11-20): "desserts" not "puddings", "ribbon" not
    "rosette", "ices" (the Kiosk Keeper's own word, built). "Chili" is the dish, "chillies" the plant
    (`plant_chilli`, as built).
16. **Cast.** Everyone is from preproduction 1c or the founding casts; nobody new. The Moon Farmer, the Moonwalk
    Guide, the Tea Room Proprietor, the Bandmaster and the Village Crier have small parts in their own provinces;
    Peregrine has two cameo lines, a line and never a step, as the compendium's afterwards rule asks: one from his rocket in Puttington on the live race day (`vo2Z8`), one at the Long Table (`vo2T20`).
17. **Line lengths.** Every bubble line (offers, `say`, roadside lines, ride lines) is 130 characters or fewer, and
    every line passes the blocklist: `node scripts/check-volume-lines.mjs docs/volumes/volume-two-lines.md`. Several
    narrator lines on scene cards run longer than 130 (they are not bubbles, as in Volume One); the script lists them.
18. **The budget.** About 3,900 words in all: the opening about 400, the Canton about 500, the Atoll about 700, Fondant
    about 400, the Dairy about 380, the course about 500, race day about 450, the Long Table about 950. With the
    drives, every chapter sits inside the compendium's 20 to 40 minutes.

## 12. For the owner: questions the writing raised

Each has the answer the lines are written to now. Nothing here is built until it is settled.

1. ~~Who wins race day?~~ **Settled** (owner, 2026-11-23): a real duck wins, so no province does. As written in
   section 8: the 1990 winner's granddaughter crosses first and the flamingos rule it traditional.
2. ~~The pink pineapple~~ **Settled** (2026-11-23): the Home & Garden work added it: plant `pinkpineapple`
   (Polyfork's `pineapple-bb287a` in its `cotton-candy` colourway), sold on the Home & Garden counter's Summer seed
   rack every summer from 1 June 2027, no story step needed. `vo2T30` is rewritten for it and the chilli line is gone.
   A player who reaches the Long Table before they have grown one simply does not hear the line (it is optional).
3. ~~Peregrine on race day~~ **Settled** (owner, 2026-11-23): his line comes from his rocket in Puttington that day,
   for players in town (`vo2Z8`); he is not on the course.
4. ~~The mallards~~ **Settled** (owner, 2026-11-23): two mallards, both essentially residents of Puttington afterwards.
   The guest of honour (the 1990 winner's granddaughter) wins race day and then nests by the Big Loop's duck as
   scenery; her duckling, hatched at the Long Table, is the companion.
5. ~~The summer festival's name~~ **Settled** (owner, 2026-11-23): the Summer Fete, as the game has it. The Long
   Table's opening page now names it (`vo2T2`).
6. ~~What choices change~~ **Settled** (owner, 2026-11-23): choices warm and never cool, since the volume is about
   making something together (the opposite of Fondant's verdict). Two warm someone: the persuasion warms whoever the
   Enumerator spoke up for (`vo2W12` and `vo2W13` the West Miller, `vo2W14` the East Miller), and bringing "something
   from my garden" to the Long Table (`vo2T6`) counts as a gift to the East Miller, taking nothing from the basket.
   The other five stay flavour, each shown later in a line, on the course, or as the duckling's name. Naming a buoy
   (`vo2C11`) is remembered once, by the Inspector on the next race day (`vo2Z9`), since he is not a person with
   Regard.
7. ~~The course's name on the map~~ **Settled** (owner, 2026-11-23): the name the player gives the course is theirs
   only; the river stays the Duckway for everyone.

## 13. Lines the design added (owner, 2026-11-23: approved where they align with the story)

From `docs/design/m8-volume-two.md` (sections 1, 5.2, 7 and 11), checked the same way.

The volume's own lines (the compendium's form):

| Key | Who | Line |
| --- | --- | --- |
| `cmpV2Title` | (title) | The Great Duck Race |
| `cmpV2Question` | (the volume's question) | Who won the Great Duck Race of 1990? |
| `cmpV2Answer` | (the volume's answer) | A mallard. Not entered. |
| `cmpV2Feeling` | (the volume's feeling) | Laughing at ourselves, together. |
| `cmpV2Scheme` | (Inspector Fold's scheme) | No race may be held while an appeal is pending. |
| `cmpV2Fails` | (how it fails) | The appeal was heard. Both sides attended. |

The yearly race (from 2028):

| Key | Who | Line |
| --- | --- | --- |
| `vo2Y1` | Lock Keeper (the offer, on race day) | Race day! The lock's open and the ducks are waiting. Marshal? |
| `vo2Y2` | West Miller (the yearly finish) | A mallard again. I've stopped arguing. I've started bringing bread for her. |
| `vo2Y3` | Lock Keeper (race day, the Docket full) | Race day! The ducks are waiting, but your docket's full. Set something aside and come back, marshal. |

The duckling (a companion's lines, in the companions' voice rules):

| Key | Who | Line |
| --- | --- | --- |
| `compSay_mallard_hello` | the duckling | A small, decided quack. |
| `compSay_mallard_glad` | the duckling | She paddles a victory lap of the pond. |
| `compSay_mallard_polite` | the duckling | She looks at you, then at the water, then at you. |
| `compLine_mallard_1` | the duckling | She has never once looked at a camera. |
| `compLine_mallard_2` | the duckling | She lines her peas up before eating them. All of them. |
| `compLine_mallard_3` | the duckling | She waits by the gate on Saturdays. Nobody told her why. |

The drives' words (slips, the drive card, the counters):

| Key | Who | Line |
| --- | --- | --- |
| `drvSetOff` | (key) | Set off |
| `drvSetDown` | (key, cargo) | Set it down for now |
| `drvDropBack` | (key, passengers) | Drop them back at the mills |
| `drvLevelNote` | (the slip, cargo carried level) | Nothing is lost if it tilts. It just arrives a little Atoll. |
| `drvMarshal` | (the marshal's badge) | Keep them company |
| `drvLockKeeperNote` | (the delegation card) | Neutral, mostly |
| `drvWestMillerNote` | (the delegation card) | With a sack of flour |
| `drvCarFull` | (the Post Office counter and the taxi stand, while a drive is aboard) | Your car is full: you are carrying something for the story. |


## 14. Closeout additions (owner, 2026-11-24: approved where they align with the story and tone)

Drafted after the read-through shoot (planning doc volume-two-additions-draft in the Project). Every choice only warms;
the Ministry stays straight-faced. Volume Two goes from 35 steps to 39 and from 24 choices to 27.

The waltz at the finish (race day, `finish`, ending in a choice; the person chosen answers, `by`):

| Key | Who | Line |
| --- | --- | --- |
| `vo2R22` | (choice) | Waltz with the West Miller |
| `vo2R23` | (choice) | Waltz with the Sandcastle Architect |
| `vo2R24` | (choice) | Waltz with Inspector Fold |
| `vo2R25` | West Miller (reply) | One waltz. For the Canton. The Atoll is watching. Fine. For both of us. Mind my feet, they're floury. |
| `vo2R26` | Sandcastle Architect (reply) | Mind the finish line, I built it. You may step on the moat. Everyone steps on the moat. |
| `vo2R27` | Inspector Fold (reply) | There is no regulation against it. I have checked. Twice. You may lead. I have not been taught. |

Lunar Dairy's rehearsal (`rehearse`, at the milk bar, before the bell; the Herd Singer's line by the cow chosen):

| Key | Who | Line |
| --- | --- | --- |
| `vo2L16` | Milk Bar keeper | They rehearsed last night. Every lamp on the moon went out to listen. |
| `vo2L17` | Herd Singer (no cow kept) | She held it nine seconds. Nobody breathed. The Moon Farmer timed it on an egg timer. |
| `vo2L20` | Herd Singer (Buttercup) | Buttercup held the high note nine seconds. Nobody breathed. The Moon Farmer timed it on an egg timer. |
| `vo2L21` | Herd Singer (Clover) | Clover held it low and steady for nine seconds. Nobody breathed. The Moon Farmer timed it on an egg timer. |
| `vo2L22` | Herd Singer (Primrose) | Primrose stopped chewing for nine whole seconds. Nobody breathed. The Moon Farmer timed it on an egg timer. |
| `vo2L18` | Moonwalk Guide | We measured it. A moo travels further than a duck. That's science. Mostly. |
| `vo2L19` | narrator | It was agreed the moo would be heard in the Canton. Nobody had asked the Canton. |
| `vo2D36` | (Docket) | See the rehearsal at the milk bar. |

The interludes (one at a time on the Docket: after the Atoll, after Fondant Hills, after the course):

| Key | Who | Line |
| --- | --- | --- |
| `vo2FoldTitle` | (title) | Inspector Fold, measuring |
| `vo2AnglerTitle` | (title) | The Angler, practising |
| `vo2I1` | Inspector Fold | Inspector Fold. The Great Duck Race: its greatness has not been measured. I propose “The Duck Race of Adequate Size”. |
| `vo2I2` | Gazette editor | It's going on the front page as Great, Inspector. It's a headline. It has to be great. |
| `vo2I3` | Inspector Fold | Then I require a measurement. Of the greatness. In writing. |
| `vo2I4` | Gazette editor | Two hundred and twelve ducks. One lock. One cow. That's the measurement. |
| `vo2I5` | Inspector Fold | Noted. It is adequate. It may be called great. Good day. |
| `vo2D37` | (Docket) | Look in at the Gazette. |
| `vo2I6` | the Angler | Been practising. For the finish. Hooray. |
| `vo2I7` | the Angler | Too much? I don't get out. Forty years by a pond. I'll do it quieter on the day. |
| `vo2D38` | (Docket) | Find the Angler by the duck pond. |
| `vo2I8` | Inspector Fold | Inspector Fold. Bread for the ducks is to be issued in crumbs of regulation size. I have brought a ruler. |
| `vo2I9` | Clubhouse keeper | Ducks shouldn't really have bread, Inspector. Peas. I've a bag of peas. |
| `vo2I10` | Inspector Fold | Peas. Are they of equal size? |
| `vo2I11` | Clubhouse keeper | They're peas, Inspector. They're born equal. |
| `vo2I12` | Inspector Fold | I shall accept that. Good day. |
| `vo2D39` | (Docket) | Look in at the Clubhouse. |

The yearly race's finish, a line for each year in turn from 2028 (`vo2Y2` first, then these):

| Key | Who | Line |
| --- | --- | --- |
| `vo2Y4` | Sandcastle Architect | Another mallard. I built her a little throne at the finish. Sand. She sat on it. Best review I've ever had. |
| `vo2Y5` | Lock Keeper | Through my lock again, every one. I count them. I lose count. I start again. Best day of my year. |
| `vo2Y6` | Village Crier | Hear ye! A mallard wins! Hear ye: nobody is surprised! Hear ye: we are thrilled anyway! |
| `vo2Y7` | Herd Singer | The cow started it again. She knows the day now. She starts practising in May. |
| `vo2Y8` | Kiosk Keeper | Ice cream for the marshal. I kept you one. It's a puddle. It's tradition now. |
