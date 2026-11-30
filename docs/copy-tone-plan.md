# Copy and tone pass: findings and plan

Branch `copy-tone-pass`, cut from `main` at `996e414` on 2026-11-06. Nothing changed yet; this is the plan to agree before implementing.

Target voice: funny, silly, campy, ironic, wry, with golf double entendres where they fit, mostly from the townsfolk.

## 1. What was read

| Surface | Where | Size |
| --- | --- | --- |
| Interface words | `src/lib/strings.js` (`en`, `putt`, `es`) | ~560 English keys, ~80 Puttlandian, ~510 Spanish |
| Announcer, result lines, loading quips | `strings.js` | 14 announcer, 14 result, 6 loading |
| Townsfolk | `strings.js` keys, wired in `src/game/town-layout.js` | 8 keepers x 3 lines, 16 walkers x 1 line |
| Daily events, remixes, obstacles, cosmetics, stamps, Gazette headlines, weekly act titles | `src/lib/i18n.js` | 7 + 3 + 7 + 11 + 7 + 4 + 3 |
| Hole titles | `LAYOUT_NAMES` in `src/game/generator.js` | 11 layouts, 34 titles |
| Car names and notes | `strings.js`, `src/lib/garage.js` | 7 |
| Province names | `i18n.js`, `src/lib/world.js` | 4 founding, 4 fairs, 11 frontier |

## 2. Where the voice is today

The house voice is written down twice (`AGENTS.md` "Words", and the top of `strings.js`): **dry, deadpan, mock-official, short; one joke per line; never at the player's expense.** The game follows it well. The Ministry/Crown bureaucracy bit is consistent and genuinely funny ("Exactly as the Crown budgeted", "The pie is load-bearing", "a duck the size of a bungalow").

What it is not yet: campy or cheeky. It is a civil servant's joke, delivered with a straight face. There is almost no innuendo (the only ones are accidental: "The Back Entrance", "a tiny sphere into a slightly larger hole"). The new direction adds a second register on top, not a replacement: **the Ministry stays dry; the townsfolk get saucy.** That split is the main recommendation. A whole game in innuendo gets tiring fast; a straight-faced bureaucracy surrounded by citizens who cannot help themselves is the joke.

## 3. Accuracy problems found (fix regardless of tone)

`AGENTS.md` says never promise a rule the game does not implement. These do:

| Key or item | Says | Actually |
| --- | --- | --- |
| `modeCommunitySub` | "Play and rate what other citizens made." | Ratings were removed with private accounts |
| `communityRatings` | "{n} ratings" | Unused; ratings gone |
| Stamp "Unlicensed Civil Engineer" | "Built or rated a community course" | Only building and sharing counts |
| Stamp "Punctual Bureaucrat" | "24-hour rolling streak" | Streak counts UTC days |
| Cosmetic "Neon Flamingo Sphere" hint | "Reach a 2-day Streak or play 3 holes" | Milestone is 3 holes played only |
| Cosmetic "Parade Confetti Wake" hint | "Complete 2 holes under or at Par" | Milestone is 2 holes played |
| `menuSceneLabel` | "Today's hole, turning slowly" | The menu shows the key art now |
| Gazette "Lunar Dairy" subhead | "Bouncier bumpers ordered across all provinces" | No such effect |
| Gazette "Windmill Canton" headline | "spinning 14% more dramatically" | No such effect (fine as a joke, but reads as a rule; reword so it is plainly a rumour) |

Smaller consistency items: cosmetic hints in Title Case ("Score 1 Hole-in-One (Ace)") against sentence case everywhere else; "Royal Brass & Confetti" uses an ampersand; "Ball, trail and celebration" vs "Balls, trails and celebrations"; "Orb" appears in English cosmetic names though "orb" is Puttlandian Decree's word.

## 4. The tone guide (replaces the "Words" voice line)

**Two registers.**

- *The Ministry* (menus, results, announcer, Gazette, stamps, system text): dry, deadpan, mock-official. Campier than now, allowed to be silly. Innuendo rare, and only when the line is innocent on its face.
- *The townsfolk* (keepers, walkers, loading quips, hole titles): cheeky. This is where the double entendres live.

**The innuendo rule: seaside postcard, not stand-up set.**

1. Every line has a clean literal reading that a ten-year-old would accept as a golf joke. The second reading is for the adults. If a line only works dirty, it goes.
2. Use golf's own vocabulary and nothing else: ball, stroke, hole, shaft, wood, grip, tee, putt, sink, lay up, drive, rough, handicap, back nine, stiff, follow-through, length, lie. No anatomy, no sex words, no "that's what she said".
3. Never about the player, their body or their name. The townsfolk tease themselves, the ball, the course, each other.
4. Never from a citizen who could read as a child. Today that is the student with the backpack; they stay clean.
5. Never on functional screens: sign-in, papers, delete, errors, settings, aria and canvas labels. Clarity first there.
6. No alcohol jokes (scenery rules already ban bar furniture). The Clubhouse is coffee and pie.
7. Density: about one line in four in a townsperson's set is cheeky; the rest are plain silly. Innuendo works because it surprises.
8. One joke per line, still. Short, still.

## 5. Sample rewrites (to judge the dial before the full pass)

Townsfolk:

| Who | Today | Proposed |
| --- | --- | --- |
| Pro Shop keeper | Nothing here is for sale. Everything here is for showing off. | I handle a lot of balls in this job. I keep every one of them spotless. |
| Records clerk | Every putt you have ever taken is in a drawer here. Some drawers are heavier than others. | Every stroke you have ever taken is filed here. The Crown does not judge. The Crown counts. |
| Workshop keeper | Bring me a hole idea. Bring me two and I will build the second one properly. | Any hole you like, any size. Size is a matter of taste. The windmill disagrees. |
| Mechanic | (new) | Tight little hatchback. Handles like a dream, parks like a grudge. |
| Clubhouse | (new) | Come for the coffee, stay for the hole. We only have the one. It is very popular. |
| Post Office | Three challenges in the sack, and one is addressed to 'whoever beat me'. | Your challenge is in the sack. Everything is in the sack. It is a large sack. |
| Holidaymaker | I came for one round. That was in the spring. | I came for a quick round. That was in the spring. Nothing about it was quick. |
| Angler | Forty years at this pond. Caught a golf ball once. Threw it back. | Forty years at this pond and the biggest thing I have pulled out is somebody's ball. |
| Pirate | Seven seas, and not one of them had a windmill this rude. | Seven seas, and I have never seen a hole like this one. Nobody has. Look at it. |
| Ranger | Please do not feed the giant gnome. He is on a diet of compliments. | Do not feed the giant gnome. Do not touch the giant gnome. Do not ask about the hat. |

Ministry:

| Key | Today | Proposed |
| --- | --- | --- |
| `resultSubBogey` | One over. It happens to the best of us, and also to you. | One over. It is not the size of the score that counts. It is, actually. That is golf. |
| `resultSubScenic` | You have now seen all of it. | Nobody has ever needed that many strokes. The Ministry is choosing to believe you. |
| `quipOverPar` | In the cup. The scenic route builds character. | In, eventually. Stamina is its own reward. |
| `quipBoost` | The ball has been caffeinated. | The ball has been caffeinated. It will not be sleeping tonight. |
| `quipWater` | Splash. One penalty stroke. The ducks are judging. | Splash. One penalty stroke. The ducks have seen worse. Not much worse. |

New loading quips: "Every hole has been inspected personally. By the Minister.", "The balls are being counted. Again.", "Holes are being dug to regulation depth.", "The flagstick is standing to attention."

Hole titles to add (with generator version 3, see section 7): The Tight Squeeze, Hole in the Wall, Hard Left, The Long Way In, Lay Up and Pray.

## 6. Plan

| Phase | Work | Files | Size |
| --- | --- | --- | --- |
| 1. Accuracy | Fix every row of section 3; remove `communityRatings` | `strings.js`, `i18n.js` | Small. Safe to merge on its own |
| 2. Voice guide | Rewrite the "Words" rule in `AGENTS.md` and the header of `strings.js` to section 4, so the Base44 agent keeps the voice after the downgrade | `AGENTS.md`, `strings.js` | Small |
| 3. Townsfolk | Rewrite the 24 keeper lines; give every walker 3 lines instead of 1 (today each says the same thing on every tap); add the mechanic and Clubhouse lines | `strings.js`, `town-layout.js` | Largest: about 70 lines |
| 4. Ministry | Announcer, result lines, loading quips (6 to 10), duel results, pause, passport and Post Office one-liners | `strings.js`, `tests/loading.test.js` (`QUIP_COUNT`) | About 50 lines |
| 5. Game data | Stamps (titles and subtitles), cosmetic names and hints, Gazette headlines, remix taglines, obstacle descriptions, weekly act titles, car notes | `i18n.js`, `strings.js` | About 45 items |
| 6. Hole titles | 3 to 5 titles per layout, campier, a few cheeky | `generator.js` `LAYOUT_NAMES` | Ships with version 3 only |
| 7. Check | Read every changed line on a phone; buttons never wrap (town buttons 2 to 3 words), event perks under 40 characters; `npm test` and `npm run lint` | | |

Not touched: player name lists (any pair can be dealt, so no innuendo there, and they are append-only), province names (stars are filed under ids, names could change, but they read well already), accessibility and canvas labels, sign-in and data screens beyond the accuracy fixes.

## 7. Constraints

- **Hole titles change holes' names.** A title is picked by `hashString(seed) % names.length`, so adding titles to a layout renames most past holes of that layout. It does not change their shape or par, but yesterday's daily reopened by link would carry a new name. Do it as part of the version 3 bump the generator review already plans (it also asks for more titles per layout), not before.
- **Spanish** (history: Spanish was removed on 2026-11-08, `docs/remove-spanish.md`). Wordplay does not survive translation, and Spanish lines were written by machine. Recommended: Spanish keeps a plain translation of each line's meaning (no attempt at the double meaning); lines whose meaning changes get a straight Spanish rendering or stay English-only like the loading quips until a native speaker reviews them. The walker test (`tests/town.test.js`) requires Spanish for every walker line, so new walker lines need at least a plain Spanish line or the test gets the same English-only rule.
- **Puttlandian Decree** is its own joke (pompous synonyms: "orb", "Whack {n}"). Recommended: give it a few campier entries, but no innuendo; it is the Crown talking.
- **Contest judges.** The saucy register should read as charm, not edge. The section 4 rules are written for that.

## 8. Decided 2026-11-06, and what was done

1. The dial in section 5 is about right.
2. Every townsperson is occasionally cheeky (at most one line in their set); nobody is "the cheeky one". The Ministry is never cheeky, and neither is the student. The skater and longboarder were also kept clean, since either could read as young. The Ministry samples in section 5 that leaned on double meanings ("size of the score", "stamina") were dropped.
3. Spanish gets no wordplay: each line is translated by its literal meaning. (Superseded 2026-11-08: Spanish was removed.)
4. Accuracy fixes are their own commit; nothing merges to `main` until the whole pass is done.

Done on the branch: accuracy fixes (phase 1), the voice guide in `AGENTS.md` (phase 2), the townsfolk (phase 3: three or four lines for every keeper and walker), and the Ministry and game data (phases 4 and 5). Still to do: hole titles (phase 6), held for the generator version 3 bump.
## 9. Pre-submission copy pass (owner, 2026-11-18)

From the copy pass of 2026-11-18 (planning doc copy-pass-2026-11-18), the items worth fixing before the contest submission:

1. **Border-control and Parliament hole titles are shown under new names**, without touching the generator or the book (rule 4): `RETITLED` in `src/lib/hole-titles.js` maps Passport Control to The Ticket Booth, Customs and Excise to Lost Property, Checkpoint Fairway to The Cloakroom, Papers Ready, Please to Queue Here, Please, and Gnome Parliament Courtyard to The Gnome Committee Rooms. `useHoleJob` hands out retitled holes, and saved aces are retitled as they are drawn. When the generator's lists are next opened (version 3), replace these titles there and empty the map.
2. The calendar's short name for the Atoll is "Pink-Beak Atoll", as everywhere else (it shows on the main menu's daily row). The Chronicle's place word (`chronicle/words.js`, "Pink Beak Atoll") is left as it is: the Chronicle's content is append-only and its golden fixture holds that spelling, so changing it is the owner's call.
3. Grand Bleachers' signature section is "The Stadium Wave" (was "The Mexican Wave"); the beat's id `mexican-wave` is unchanged.
4. The main menu's daily row no longer says "A new one every day" (the dropped tagline): "{province}. Same hole for the whole nation today." The handbook's line follows.

## 10. Gaps from the copy pass (owner, 2026-11-18)

1. Copy no longer promises a counter that isn't built: the garden's "no seeds" line and the companion wardrobe's empty line say what is true today. (The garden no longer runs out: saved seeds and the monthly seed round, `docs/home.md` 7.1.)
2. Delegate postcards: every theme has its own greeting and "Home is…" lines, and every theme but general has its own second card, where 11 themes had shared one generic set.
3. The champion's card reads "a round of exactly par" (the rule is par or better), not a fixed 5.
4. The calendar's unused Gazette headline says MINISTRY, not PARLIAMENT.
5. The Passport seal's GRADE, the stamp's PUTTLANDIA and the Post Office machine's sign moved into strings.js.
6. House style: "apologise", "soufflé". (The prize marrow became the prize zucchini again in section 12.)
7. Privacy: unpkg delivers a few add-ons for the 3D engine; the engine itself is served from the game's own site. Legal date 18 November 2026.

Left as they are: the Chronicle's "Pink Beak Atoll" (append-only and golden, the owner's call); the auth template's not-registered and MFA screens (only reached if the app requires invitations or MFA, which it doesn't); straight versus curly quotes and "..." versus "…" (cosmetic, many lines).

## 11. The re-sweep (owner, 2026-11-19)

1. "Held up by the Royal Molasses" (was "Detained"); a show judge's "Who raised you?" (was "Who hurt you?", a trauma meme); a neighbour's "Spoilsport" (was "Coward", the only name-calling of the player).
2. The cab rank's rate takes `RIDE_PAY` as `{rate}`, so the copy follows the pay; `tests/rides.test.js` keeps a number out of it.
3. The Chronicle's newcomers come from "Pink-Beak Atoll", hyphenated like everywhere else: fixed in place in `chronicle/words.js` by the owner's say-so, and `tests/fixtures/chronicle-golden.json` changes with it (past Gazettes reprint the hyphen).
4. Left as they are, by the owner's call: dealt names that pair a size word with a pickle, gherkin or eel. The game is a little cheeky, and a name is the player's to keep or redeal.

## 12. British spelling, American words (owner, 2026-11-20)

The sweep is planning doc british-words-sweep-2026-11-20 in the project. The rule is in AGENTS.md (Game UI, Voice): British spelling stays, and the words are the ones an American reader uses.

1. **Swapped.**
   - Cars: hood, trunk, tire, windshield, car (was motorcar), taxi stand, cab log book.
   - Food: cookie, fries, corn and an ear of corn, juice (the xolo's squash), cotton-candy pink, caramel apple, dessert, "the fancy sort".
   - Around town: mail (was post), mail carrier, mailbox, sidewalk, apartment (the Chronicle's flats), line (was queue), vacation, flashlight, grandma, tent (was marquee), a tie and zero to zero, "Feel like…?", "Watch your step", "Take care, now", learned, dreamed, victory lap, a pail and shovel, a lounge chair, sunscreen, the sled race, the Clubhouse's Schedule, the Tourist (the Holidaymaker's cab name and citizen title), fire-engine red (was postbox red), the penguin's shirtfront (was waistcoat).
2. **The show gives ribbons.** Every "rosette" the player reads is a ribbon, and the board is the Ribbon Board. Code ids (`rosette`, `rosetteboard`, `/rosettes/` pictures) are unchanged. "Highly Commended" is "Honourable Mention" (owner, 2026-11-20; British spelling, by the house rule).
3. **Zucchini and the pumpkin show.** The Marrow seed is the Zucchini (id `marrow` kept), and so are the gift and the delivery. The village's show is the pumpkin show (Chronicle, the web's feuds, the side petitions, the almanac). The seasonal championship is shown as The Prize Pumpkin Judging through `RETITLED`; `world.js` keeps "The Prize Marrow Judging" as `bookName`, the name its holes in the book were made with. The ball is The Prize Pumpkin.
4. **Cinder County.** The province is Cinder County (id `cinder-parish` kept). The parish board is the town board, and parish records and notices are the town's.
5. **The Pro Shop's words, before the shop opens.** `src/economy/words.js` is append-only once the shop opens on 23 November, so its British words were changed in place now, with `tests/fixtures/shop-lists.json` changing with them by the owner's say-so:
   - Vacation, Sea Glass, Ice Pop, Pail and Shovel, Wading, Chestnut, Cotton Candy, Jawbreaker, Rubber Boot, Sled, Pom-Pom Hat, Ice Carnival
   - Corner Store, Home Stretch, Gym Bag, Ladybug, Powdered Sugar, Cinder Block, Lounge Chair, Wool Sweater, Caramel Apple, Sunscreen, Kiddie Pool, Mailbox, Block Party, Bash

   The collections and finishes that use them follow: Hood Duck, Checkers, Spotlights. The province kit's Rock Pool and Prize Marrow are Tide Pool and Blue Ribbon.
6. **Hole titles, by the same alias.** The Line, The Long Line and The Traffic Circle (were The Queue, The Long Queue and The Roundabout). Three of section 9's own renames were British too, and are now Lost and Found, The Coat Check and Wait Here, Please.
7. **Golden fixtures changed with the words, by the owner's say-so:** `chronicle-golden.json` (the flats, the marrow show) and `web-golden.json` (the feuds over the show).
8. **Left as they are, by the owner's call:** the bakery, and the voice words. The Summer Fete stays (owner, 2026-11-20).

