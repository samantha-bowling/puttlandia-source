# Voices

Everyone who talks to the player hums the line as it appears (owner, 2026-11-18: "everyone has a voice where it makes
sense"). The decisions are in planning doc copy-pass-2026-11-18.md, section E; this is how it is built.

## The sound: the Puttlandia hum

Owner, 2026-11-18: syllable hum, but a sound of the game's own, not a copy of what other games have done. Two parts
make it: the schedule says what is sung (`src/lib/babble.js`), and the instrument sings it (`src/lib/voice-synth.js`).

### The schedule: what is sung

- **One note per syllable,** in the town's key: every note is on the C major pentatonic, the key of the background
  music (Fmaj7, Em7, Dm7, Cmaj7 in `src/lib/music.js`), so people sing along with the town.
- **A tune of one's own.** Each person has a four-step motif that their lines walk, so people are known by their tune
  as much as by their pitch.
- **Timing like speech:**
  - **Phrases have a shape:** they start unhurried, run on through the middle and draw out their last two
    syllables.
  - **Little words** ("the", "of", "a") are quick and light.
  - **Syllables differ:** a word's last syllable is drawn out, and length and loudness vary a little.
- **Slides:** whenever the note changes, the voice slides on from the note before; on the same note it slides in
  from a little below or above.
- **By ear (owner, 2026-11-18).** No syllable is stressed above the rest, and slides carry across word boundaries.
  A review found that the code meant to stress each word's first syllable had never run. The owner heard it working
  and kept the version she had approved; the scheduler does exactly what that version did, checked line for line
  against all the game's strings. Place acoustics (an echo on the moon, fog muffling, a quieter night, a counter's
  room) were built, heard and taken out too.
- **Tonal, never phonetic.** No letter has a sound. A syllable's vowel colour is dealt from a hash of the syllable
  and the person, not read from the spelling, so a voice never imitates a real language or accent (the cultural-fit
  rule).

### The instrument: "warm, more human"

Chosen by ear on the listening page (owner, 2026-11-18). The first instrument (a sawtooth through narrow vowel filters,
each syllable its own note) sounded tinny, robotic and like a walkie-talkie cutting in and out. A clarity pass made it
brighter, which made that worse. The owner compared a soft hum, voiced vowels, a warm in-between and versions of it,
and chose "warm, more human" (`WARM`, `buildVoice`):

- **A voice-like source.** Its harmonics fall faster than a sawtooth's, so the top is soft rather than buzzy.
- **One continuous voice a phrase.** It glides from syllable to syllable and dips between them, never switching off.
  The first voice was silent for about 60% of every line, between syllables.
- **A warm hum under vowel bands** of natural width that glide with the voice.
- **Imperfections, never twice the same:**
  - pitch that wanders, flutters and overshoots a new note before settling
  - syllables a few milliseconds early or late (in the sound only, never the words)
  - loudness that flickers
  - breath through the vowels, more as a phrase runs out, and a phrase end that sags a touch
  - louder syllables brighter
  - vowels a little off, leaning into the next
  - now and then a soft consonant edge
- **Heard and not chosen:** a soft hum, voiced vowels, a casual breathier version (slower, vowel bands in one chain),
  two clearer versions, and "settled endings" (a statement's last syllable never rising before it falls). The owner
  kept coming back to this one.
- **One loudness:** every rendered line is brought to the same peak (`levelled`), so all voices sit together under
  the Voices slider.

## Who sounds how

- `voiceOf(personKey, { temperament, register })` in `src/lib/babble.js` is pure and is seeded from the key with
  `createSeededRng`/`hashString`.
  - **Same voice for everyone, forever:** the same person sounds the same to every player for life.
  - **Pitch: the figure sets the range, the key picks within it** (owner, 2026-11-18, changing the first rule
    of the key alone). A masculine figure's note is dealt from C3 to C4, a feminine one's from G3 to G4
    (`PITCH_RANGES`). The two share G3 to C4, so there are deep-voiced women and light-voiced men, and nobody is
    pushed to an extreme. Anyone without a figure (a home's household, a speaker without a body) keeps the whole
    range, D3 to G4. The figure moves only the note: the rest of the voice is the key's.
  - **Where the figure comes from** (`figureOf` in `src/people/figures.js`):
    - a Chronicle resident's or a generated local's own figure, dealt with their first name
    - otherwise their Polyfork body's default figure (`BODY_FIGURES`, read from each body's schema on polyfork.dev;
      a test checks every body the game uses has one)
    - the layer's speakers and champions (`LAYER_FIGURES`, held to their bodies by a test)

    The Clerk's body (the professor) is feminine, so the Clerk speaks from the feminine range, on her even note.
- Temperament (`TEMPERAMENT_VOICES`) shapes range, rate, wave, wobble and softness:

  | Temperament | How they speak |
  | --- | --- |
  | sunny | bounces, warm |
  | shy | soft, slower and breathy |
  | prickly | clipped and the brightest |
  | mischief | swoops into notes from either side, with a little vibrato |
  | proper | measured, neat |

- **The Ministry register (`MINISTRY_VOICE`) is even in pitch.** It is one note with no wobble, and a question gets
  only a small lift. Its personality is in its timing, the steadiest of all voices:
  - precise
  - little words clipped
  - each note set down from just above, like a stamp

  The owner found the first, fully even timing the most robotic. The Records Office keeper is the Clerk, one person with one voice, so they speak
  in this register in town too (`MINISTRY_VOICES` in `src/lib/voices.js`). Inspector Fold gets it from `Scene.jsx`.
- `voiceFor(personKey)` in `src/lib/voices.js` adds `temperamentOf`, the register and `figureOf`, and caches the
  result.

## How a line is said: feeling and regard

Owner, 2026-11-18: natural inflection for how a character feels, and a tone that reflects how they get on with the
player. `scheduleLine(text, voice, { feeling, regard })` applies a delivery (`deliveryOf`) on top of the voice. It nudges
the voice and never makes it a different person.

- **Feelings (`FEELINGS`).** `feelingOf(text, kind)` reads them from the kind of line, then from its words:

  | Feeling | When | How it sounds |
  | --- | --- | --- |
  | cheeky | a townsperson's cheeky line | swoopier, ends on a wink (the last syllable bends up) |
  | teasing | a needle | clipped and bright, a smaller wink |
  | tender | sorry, sadly, goodbye, passed away... | a step lower, narrow, slower, softer, breathier, longer rests |
  | unsure | "...", perhaps, maybe, I think... | a hesitant first word and a moment after it, slower slides |
  | glad | "!", lovely, wonderful, thanks... | a step higher, a wider tune, quicker, brighter |

  - **Word lists:** golf's own words ("miss", "lost", "rest", "passed", "poor") are kept out of them. A tender word
    in a glad line doesn't make the line sad.
  - **Coverage:** checked against the game's 876 spoken lines. Most are plain, about one in ten is glad, and a
    handful are unsure or tender.
- **Questions.** A yes-or-no question rises fully. One asking what, where, who, why or how lifts on its first word
  and rises only a little.
- **Regard (`REGARDS`).** How they get on with the player, from Ministry Permits' regard:
  - **Warm (a friend):** rounder and unhurried, smiling into notes from below, with more breath.
  - **Cool:** a step lower, flatter, clipped and quicker, with little air. Polite, not rude.
  - **Neutral:** sounds exactly as always.
- **How regard reaches the voice.** Only the layer knows regard, so it hands a reader to `setVoiceRegard` while it
  runs (`src/rpg/mount.js`, only for a player who took up the Ministry). Without it everyone is neutral, and the game
  never imports the layer.
- **How a line's kind reaches the voice.** The town and district routes pass the line's kind (`lineKindOf`, from the
  registry's `cheeky` and `needles`) on the bubble.
- **The Ministry** takes only the timing and air of a delivery, never the pitch: it stays on one note.

## A line

`scheduleLine(text, voice)` returns timed syllables, each with the span of text it reveals:

- **Questions** rise.
- **Exclamations** lift the whole sentence a step and land up.
- **Full stops** settle.
- **"..." and "…"** sink and rest longer.
- **Commas** pause.

**About two seconds of sound at most (`LINE_CAP`).** A longer line keeps its beginning and its last
`ENDING_SYLLABLES` (where a question rises or a sentence settles). The voice skips the middle, and the middle's words
type quickly in a short gap (`SKIP_GAP`). So the voice always finishes with the words: the owner found voices that
stopped before the text read as a bug (2026-11-18). Even the longest line a bubble allows (`MAX_LINE_LENGTH`) is whole with
more than two seconds of the bubble's 4.7 left (`tests/babble.test.js`).

## Playing it

`soundFX.playVoice(schedule, voice, { delay, onStart })` returns a token, and `stopVoice(token)` stops that
line. `soundFX.playVoices(entries)` renders several entries as one (a conversation's answer goes through it).

- **Rendered once, then kept.** The audio graph (`src/lib/voice-synth.js`, `buildVoice`) is rendered on an
  `OfflineAudioContext` at the live context's own rate into a buffer. The 16 most recently said lines are kept, about
  400 KB each at 48 kHz. (A first build rendered at 24 kHz, which the owner heard as muffled and staticky: the top was
  cut and the browser's resampling added grain.)
  - **Why:** replaying a buffer is one audio node, where singing a line live is hundreds, all at the moment a bubble
    appears over a 3D town on a phone.
  - **Cost:** a render takes about 25 ms on a computer.
  - **Fallback:** a browser that can't render offline sings live.
  - **Typing stays in step:** `onStart` says when the sound actually starts, and the words start typing then. If the
    render takes longer than 0.3 seconds, the words start anyway.
- **The music steps aside.** The background music and the nature sounds sink to half (`VOICE_DUCK`) while someone
  talks, and come back after. Under the hole's own music they are already lower and stay there.
- **A new line stops the last one.**
- **It is silent when:**
  - effects are off, or their slider is at 0
  - the Voices switch is off, or its slider is at 0
  - the tab is hidden (going to the background stops the line)
- **iOS:** sound needs a tap first. Tapping a person is that tap. A line asked for before any tap is skipped rather
  than queued (it would play later, maybe on another screen).

## The player has no voice

Owner, 2026-11-18. In a conversation the player's chosen reply is read, not hummed; only the person answering speaks
(`sayAnswer`, `src/rpg/ui/Chat.jsx`). An earlier build hummed the player's reply in a voice of their own; it was taken
out.

## What the owner can see

Nothing yet. Facts (`src/lib/facts.js`) reach only the RPG layer, never the owner's desk. A bug letter is the one thing
that does reach it, but adding the voices level to a letter's context is a new save field: a `SAVE_FORMAT` bump
(tests/save.test.js) plus privacy wording. Measuring how many players turn voices off would need a field in the account
copy and the same. Both are the owner's call; neither is built.

## Words in step

`useSpokenLine(text, personKey, { reveal, active, say, register })` plays the line and returns how much of it shows.

- **`SpokenText`** (`src/design/scene.jsx`) keeps the words not yet said in place but invisible, so a bubble the engine
  places every frame never changes size.
- **Reduced motion:** with the device's setting or the Calm camera switch, the whole line shows at once (the voice
  still plays).
- **Tapping (owner, 2026-11-18):** the first tap on someone always lets them talk all the way through, and a tap
  anywhere else never cuts them off. A second tap on someone still talking hushes the voice and the words go on
  (`hushIfTalking`, called from the town and district routes before a new line is asked for; `hush` on a scene line).
  Once they have finished, a tap gets a new line. An earlier build said only the start of a line from the third tap
  in a minute; the owner preferred this. The ace crowd's cheer was taken out too, so nothing clashes with the ace's
  own celebration and music.
- **Screen readers:** the town and district bubbles are `aria-hidden`, and the viewports' live regions read the whole
  line. Scene lines carry the whole line in an `sr-only` span.

## Where people speak

| Place | How |
| --- | --- |
| Puttington and district speech bubbles (`TownViewport`, `DistrictViewport`) | voice and typing, `voice=` on `SpeechBubble` |
| The Pro Shop and Garage counters (`Keeper`, `src/components/game/shop/parts.jsx`), so also the Stock Room, the Garage finish and the Bench | voice only |
| The Post Office keeper's reply to a letter (`MinistryLetter.jsx`) | voice only |
| Ministry Permits: scene lines (`Scene.jsx`) | voice and typing |
| Ministry Permits: conversation notebook (`Chat.jsx`), the Clerk's invitation, the courier at the Post Office counter, visitors at home | voice; typing only for the home bubble |
| The Clerk's offer on the entry hole (`EntryCoach.jsx`, the Clerk is `keeper:records`) | voice and typing |
| A keeper's greeting as their business opens (`Business` in `src/components/game/town/parts.jsx`; lines in `KEEPER_GREETINGS`, `src/components/game/town-places.js`) | voice only, on the counter's `Keeper` slip |
| A gnome the ball strikes on a hole (`grumble`, `src/lib/voices.js`, from `obstacleHit` in `src/routes/play.jsx`) | voice only, no words |
| Ministry Permits: ride passengers on the way (`Rides.jsx`) | voice and typing |
| Ministry Permits: a car show judge's ask on the walk-round, and the prizes called from the bandstand (`Show.jsx`, `show:bandstand`) | voice and typing; the bandstand voice only |
| Ministry Permits: the Head Judge at the Judging (`customs/Judging.jsx`) | voice and typing |

**The sweep (owner, 2026-11-18).** After voices shipped, every screen where someone's words appear was checked:

- **Keeper greetings.** One line a day per business, the first time it opens on that visit. They are kept in memory
  only, so a reload greets again and nothing new is stored on the device. The day picks the line (`greetingOn`), and
  the greeting counts as said once the business closes. Not on the Gazette's computer board.
- **The gnome's grumble.** Once a round (a restart or a new hole gives it back), about half a second of a low,
  prickly, cool voice. The caption under the hole stays the narrator's ("The gnome would like a word."), so the
  grumble has no words of its own. It listens to the engine's existing `obstacleHit` event: the engine, physics and
  holes are untouched.
- **Left silent:** the ride log book's remarks and the show's score sheets (written in their hand), favour notes and
  petitions (written), fishing and the pull-over moment (narration), the Turn Counter's lines (they change every
  second or two and would trample the timing), the Herd Singer's custom (your hum is the sound), the championship
  entrance (it would compete with the fly-over and the bunting), and the result sheet.

The layer imports `src/lib/voices.js`, never the other way round (`tests/rpg-boundary.test.js`).

**Silent:**
- the narrator
- the Gazette and anything printed
- business subtitles (the place's own line, not a person's)
- signs (the "To let" bubble has no person)

Companions keep `playCompanion`.

## Settings

- `voices` (on) and `voicesLevel` (0.6, "gentle") are in `src/lib/settings.js`, on the device only (the existing
  `puttlandia_settings_v1` key, so no new key).
- `sanitizeVoices` is the rule 6 sanitize. Saved settings merge over the defaults, so a device from before voices gets
  them. The tests are in `tests/music-setting.test.js`.
- In Settings, the Voices switch and its slider show under Sound effects while effects are on.

## Changing a voice

Changing `babble.js` changes how everyone in the nation sounds. Ask the owner first.

## Run from the owner's desk (owner, 2026-11-19)

Everyone with a voice is listed, heard and approved on the desk (People, Voices; `docs/owners-desk.md`, section 10).
The owner can change a person's delivery, range and note there; the choices land in `src/people/voice-choices.js`
through the monthly message and `voiceFor` applies them (`voiceWith`). A new citizen's range is chosen when they are
approved and travels in their `CITIZEN_POOL` entry (`bodyFigure` in `src/people/figures.js`).

## Taking turns: business before small talk (owner, 2026-11-19)

A business's counter is wrapped in `SpeakingTurns` (`src/lib/voices.js`), so lines that open together take turns
instead of cutting each other off (the voice engine plays one voice at a time):

- **One voice at a time, never cut off.** Every line at the counter joins a short queue. The engine waits
  `TURN_GATHER_MS` for everyone arriving together, then gives one line its turn; the next follows `TURN_GAP_MS` after
  it finishes. A line's words are held back until its turn (three dots where they will be) when they type; a line shown
  whole stays whole and waits only for its sound.
- **Business before small talk.** What a keeper has for the player (an invitation, a delivery offer, Gill's request)
  opens the visit. A keeper's greeting is small talk (`smalltalk` on `useSpokenLine`, on `Keeper`): it speaks only when
  nobody at the counter has business, and otherwise gives way without being shown or used up, so it is still on offer
  the next time that business opens that day. Once anyone has had business, small talk stays quiet for the rest of the
  visit, however late it arrives. It counts as said only once it has taken its turn.
- **The greeting takes no room until its turn**, then opens as the keeper starts talking (`animate-speak-up`; at once
  with reduced motion), so nothing at the counter moves when there is business.
- **A turn lasts until the words are out and the sound is over**, timed from when the sound really starts (a line still
  rendering on a slow phone starts late, and the next must not clip it).
- **Tapping** a line that is talking (a `<Said>`, a keeper's slip, a scene's line, or the speaker in the town) hushes
  it, and the next one starts. **Leaving** the business ends every turn.
- **One queue per visit** (`useTurns`): a computer's two panels share it, so the Records Office shelf's Clerk waits her
  turn like everyone else. A greeting already said is shown, not said again, if the panel is redrawn mid-visit; and a
  line is never said again because a setting (reduced motion, the Calm camera) changed.
- Outside `SpeakingTurns` nothing changes: a new line still takes over from the last, as in the town's bubbles.

The Clerk's entry-hole offer is said once, when it first appears; the card comes back after every putt, quietly. A ride
passenger's line is said once, the first time a card shows it on screen; a card that comes back later (on a phone,
after driving or the map) shows it quietly.

## Adding a speaker (owner, 2026-11-19)

1. **Their key.** A registry person (keeper, walker, local) has one already. Anyone else goes in `OWN_VOICES` in
   `src/lib/voices.js` with a temperament and a figure (null for the whole range, on purpose), or in `LAYER_FIGURES`
   for the Ministry Permits layer's speakers. They then appear on the owner's desk by themselves.
2. **Their range.** A new body is added to `BODY_FIGURES`, or carries `figure` in its `CITIZEN_POOL` entry (the desk
   sets it when a citizen is approved).
3. **Their words on screen.** Over a scene, `voice=` on `SpeechBubble`. On a card or sheet, `<Said who={key}
   text={line}>` (`src/design/scene.jsx`): it types the words in step, says them, and gives screen readers the whole
   line once. Anything else, `useSpokenLine`, with a comment (`// voice: ...` or `{/* voice: ... */}`) on the bubble
   or in the three lines above, saying where it is said.
4. **Or silent, on purpose.** The same comment saying why ("voice: silent, written in their hand").

**The guard** (`tests/voices-guard.test.js`) fails on a speech bubble (the tail corner on any corner: three equal
rounded corners and a small one, or a `rounded-bl-*` / `rounded-br-*` tail), a speaker's line (their bold name with a colon, inside the bold or just after it) or a `SpeechBubble`
without `voice=` that is neither a `<Said>` (the element itself, or the one it sits in) nor commented as above; on a line
the dialogue engine picks (`speak`) that never reaches a voice; and on a speaker named in the code whom the game cannot
voice. Its own tests hold it to that: an unrelated `<Said>` nearby, or prose that happens to say "voice:", exempts
nothing, and neither does "voice: TODO". When it was first run it found five screens the sweep had missed, all now voiced: the Clerk at the Records
Office shelf, Postmaster Gill at the franking counter and on the post's first card, the Ranger's gnome hint, and a
delivery's recipient at the door (each recipient a voice of their own, held to the round's list by a test). An
adversarial review then found Peregrine at home, now voiced too.
