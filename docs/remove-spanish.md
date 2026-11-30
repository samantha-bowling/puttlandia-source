# Removing the Spanish translation, then splitting the strings

First written 2026-11-07 on the `remove-spanish` branch, against `main` at `775e46d`, for the owner's approval.
Brought onto `main` and carried out on 2026-11-08, together with the plan for splitting `src/lib/strings.js`
that follows from it (section 7). The `remove-spanish` branch held only this document and can be deleted.

## 1. Why

The owner does not want translations that read inconsistently with the English. The Spanish was a literal
translation of a game whose voice is wordplay, deadpan and campy register. It could not carry that voice, and
nobody reviewed it line by line. One language done well is better than two done unevenly. (It came up after a
proposed character name turned out to read as a slur in an English–Spanish context: a sign that words were
being chosen faster than anyone could check them in two languages.)

## 2. What existed

| Thing | Where | Size |
| --- | --- | --- |
| English | `en` in `src/lib/strings.js` | Complete |
| Spanish | `es` in `src/lib/strings.js` | About 910 lines, nearly every key |
| Puttlandian Decree | `putt` in `src/lib/strings.js` | 77 keys: a playful Ministry-flavoured English, falling back to English |
| The language list | `LANGUAGES` in `src/lib/strings.js`, re-exported by `src/lib/i18n.js` | Three entries |
| The picker | "Language" in `src/components/game/SettingsSheet.jsx` | A select over `LANGUAGES` |
| The saved setting | `lang` in `src/lib/settings.js` (default `"en"`), plus the legacy key `puttlandia_lang_v1` read once | |
| The page's language | `document.documentElement.lang`, `es` or `en`, in `src/lib/settings.js` | |
| Spanish dates | `Intl.DateTimeFormat(lang === "es" ? "es" : "en-GB", ...)` in `world/parts.jsx`, `world/cards.jsx`, `HallOfAces.jsx`, `passport/Trophies.jsx`, `GazetteBorder.jsx`, `routes/surveyor.jsx` | Six places |
| Notes about Spanish | `src/chronicle/words.js`, `src/chronicle/sayings.js`, `src/weather/words.js`, `TownPages.jsx` | Comments |
| Tests that checked Spanish | `content`, `town`, `ace`, `auth`, `ads`, `chatter`, `loading`, `weather`, `district-people` | About 18 checks |
| Rules about Spanish | `AGENTS.md`, `docs/copy-tone-plan.md`, `docs/npc-engine.md`, `docs/weather.md`, `docs/world-map-mobile.md` | |
| Design docs that ask for Spanish | `rpg-design`, `economy`, `social-web` branches: "English and Spanish" in their writing rules | |

`t(key, lang)` already fell back to English for any key a language lacked, and about 67 files pass `lang` along.

## 3. The approach: remove the Spanish, keep the plumbing

- Delete the `es` table and its entry in `LANGUAGES`.
- Keep `t(key, lang)` and the `lang` setting. Taking `lang` out of 67 files would be a large refactor for no
  gain. If a language ever returns, it comes back properly (written or reviewed by a native speaker, in the
  house voice), as a table and nothing else.
- No migration (owner, 2026-11-07: the game is not live). Settings accept only a shipped language and
  otherwise use English, so a stray `"es"` on a test device reads as English.
- The page's language is always `en`.
- Dates are `en-GB` everywhere, through one helper in `src/lib/clock.js`.
- Puttlandian Decree stays and grows (section 6). The picker keeps two entries: English and Puttlandian Decree.
- Nothing else changes: no save field, no account data, no golf, no generator. Names are already indices into
  English word lists.

## 4. Steps, and what was done (2026-11-08)

1. **Settings** (done). `src/lib/settings.js` keeps a saved language only if it is in `LANGUAGES`, otherwise
   English; the page's language is always `en`.
2. **Dates** (done). One helper, `formatDate(date, options)` in `src/lib/clock.js` (British English, UTC),
   rather than the `formatDay`/`formatMonth` pair first proposed: the six places ask for five different shapes
   of date, so one function taking the shape is simpler than a function per shape. The six call sites use it
   and no longer take `lang`. `tests/clock.test.js` checks it writes the same dates as before.
3. **Strings** (done). `es` and its `LANGUAGES` entry are gone; the picker shows English and Puttlandian Decree.
   `src/lib/strings.js` went from about 1,950 lines to about 1,040.
4. **Tests** (done). The Spanish checks are gone. `tests/content.test.js` now checks that the game ships
   exactly English and Puttlandian Decree, that the settings list exactly those, that every Decree key exists
   in English, and that an unshipped language reads as English. The walker, home, ace, auth, weather and
   district checks keep their English checks. 47 files, 601 tests pass.
5. **Rules and docs** (done). `AGENTS.md`: rule 8 is "Words live in `src/lib/strings.js`, in English"; "Spanish
   gets no wordplay" became the Decree's own rules (section 6); the Chronicle's and the weather's "English first"
   notes are gone. The Spanish notes in `docs/copy-tone-plan.md`, `docs/npc-engine.md`, `docs/weather.md` and
   `docs/world-map-mobile.md` are marked as history, not rewritten. The four code comments are updated.
6. **Still to do:** a check on a phone of Settings, a month on the map, the Hall of Aces, the Gazette and the
   surveyor's office. And, on their own branches, the `rpg-design`, `economy` and `social-web` design docs drop
   "and Spanish" from their writing rules.

## 5. Settled (owner, 2026-11-07)

1. Puttlandian Decree is kept, and expanded (section 6).
2. No migration and no notice: the game is not live, so the removal is done in one go.

## 6. Puttlandian Decree, expanded (rules settled, owner, 2026-11-07; refreshed 2026-11-08)

Done 2026-11-08: the owner agreed the wording below and asked for it Decree-wide. Every Decree line now speaks
for the Crown and the Ministry; the engine-error lines left Decree for plain English, as the rules require;
a few map and result buttons were added. `tests/district-entry.test.js` checks the old names never return.
The screen-by-screen expansion still waits for the strings split (section 7).

Today 77 keys of the interface in the Ministry's most official voice ("Expedited Recreation", "Petition
again", "The orb has been taxed by the pond. One stroke."), falling back to English for everything else.
The rules for growing it:

- **It is canon**: Puttlandian Decree is how the Ministry writes when it writes formally, so its nouns agree
  with the canon (`docs/compendium.md`, on the `rpg-design` branch): Puttlandia is governed by **the Crown**
  and run by **the Ministry**. "Royal" and "the Crown" are right; offices of the Ministry may be invented
  freely (the Ministry of Graphics, the Royal Groundskeepers), as they already are.
- **The interface only**: menus, buttons, the HUD, results, settings, the passport, shops, system lines. The
  townsfolk, the Gazette, the Chronicle and the story keep their own voices in every mode (the canon: people
  keep their own voices); they fall back to English.
- **Clarity first**: sign-in, delete my data, privacy, errors that ask the player to act, and every screen
  reader and canvas label stay plain English in Decree.
- **The same limits**: never cheeky; a gold button still fits on one line; a test checks every Decree key
  exists in English and fits its English key's length budget where one is set.
- **In the story**: the bureaucrat speaks fluent Decree, and the Clerk lapses into it when moved.

**Brought into line with the canon** (written before the canon existed; proposed, not yet changed):

| Key | Today | Becomes (proposed) |
| --- | --- | --- |
| `tagline` | By order of the Supreme Flamingo | By order of the Crown |
| `quipAce` | Royal ace. The Supreme Flamingo nods. | Royal ace. The Crown nods. |
| `quipPar` | Par achieved. Parliament will hear of this. | Par achieved. The Ministry will hear of this. |
| `passportNation` | Grand Duchy of Puttlandia | The Realm of Puttlandia (English says "Nation of Puttlandia") |
| `resultNewStamp`, `passportTitle`, `friendsTitle`, `papersTitle` | Imperial stamp, Imperial Papers, Imperial Post, Imperial Paperwork | Royal stamp, Royal Papers, Royal Post, Royal Paperwork |

No Supreme Flamingo, Grand Duchy, empire or Parliament anywhere. The flamingos keep their Tribunal on the
Atoll, which is canon.

**Then the expansion**: Decree written for the rest of the interface, screen by screen, after the strings are
split (section 7), so each screen's Decree sits next to its English.

## 7. Next: split `src/lib/strings.js` (proposed 2026-11-08; not started)

With Spanish gone the file is about 1,040 lines: English about 945, Decree about 80. Still too big to edit
safely, and it grows with every province.

- **A folder, `src/lib/strings/`**, with one file per area of the game, each a plain object of English keys.
  Its `index.js` joins them into the same `en` table and exports `LANGUAGES` and `TRANSLATIONS` exactly as
  today, so `@/lib/strings` keeps working and no screen or test import changes. Every key stays as it is.

  | File | Holds |
  | --- | --- |
  | `core.js` | App name, shared counts ("1 stroke"), errors, settings, add to home screen |
  | `menu.js` | Main menu, first visit and papers, ways to play, today's board |
  | `play.js` | Playing a hole, the announcer, pause, the result, "how hard was it" |
  | `ace.js` | Hole in one, the postcard, the Gazette's Extra, the Hall of Aces |
  | `passport.js` | Passport, stamps, wardrobe, papers and account, sign-in help |
  | `post-and-builder.js` | Post Office challenges, the builder, citizen-built holes |
  | `town.js` | Puttington's buildings, homes, golden ball, weather names |
  | `townsfolk.js` | Every townsperson's line, the topical ones included |
  | `world.js` | The map, cars, the Legation and arrivals, championships |
  | `surveyor.js` | The Surveyor's Office and its report |
  | `districts/pink-beak-atoll.js` | The Atoll's signs; each new walkable province gets its own file here |
  | `putt.js` | Puttlandian Decree, one small file of overrides over English |

- **Checks.** A one-off check that the joined table is identical, key for key and word for word, to today's
  `en` before the split counts as done. A lasting test that no key is defined in two files, so a later edit
  cannot quietly overwrite a word. The "never define a key English lacks" test stays.
- **The rule, in `AGENTS.md`:** new words go in their area's file; a new walkable province gets its own file;
  no file grows past about 400 lines without being split.
- Golden fixtures and `tests/golden-holes.test.js` are not touched.


