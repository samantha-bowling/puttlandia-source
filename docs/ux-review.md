# UX and auth review: findings and plan

Status: **decided 2026-11-09 (section 5), and being built on `ux-passes`.** Reviewed 2026-11-09 against `main` at `7feb8e4`, on the `design-audit` branch. No game code has changed. Mockups are in the "Puttlandia UX Mockups" canvas.

This is a review of how the game feels to use, outside the holes. `docs/design-system.md` covers the code-side audit.

## 1. How it was reviewed

The game was run in a real browser and every screen outside the holes was visited: the menu, Puttington and its eight businesses, the map and garage, a walkable district, settings, the passport, ways to play, the Post Office, built holes, today's board, the builder and every sign-in screen. Each was seen at 390x844, 320x568 and 1280x800, as a returning player and, for the menu and town, as a new guest. Screens were measured for overflow, clipped text, small tap targets and tiny type. The auth flows were read line by line.

**What this review could not see, so the owner checks these in the Base44 preview:**

| Limit | Effect |
| --- | --- |
| Polyfork's models could not load | Scenes show stand-ins, so how Puttington and the districts look with real models was not judged |
| Google Fonts could not load | Screenshots used a fallback font. DynaPuff is wider, so clipped text is, if anything, worse than measured |
| No Base44 sign-in here | Sign-in screens were seen and the code read, but no real account was signed in to |
| The merge has not landed | Figures are from `7feb8e4`. Re-check them after `shaped-dailies` and the test split land |

## 2. Findings, worst first

**Severity:** 1 can lose a player's progress or trust. 2 gets in a player's way. 3 is polish.

| # | Sev | Where | What happens | Evidence |
| --- | --- | --- | --- | --- |
| 1 | 1 | Guest signs in | Their progress disappears from the game. It is set aside on the device, and the only way back is a "Bring into account" card on the passport screen. Menu, map and streak all read as a new player. The prompts promise the opposite: "Sign in to keep it safe" | `connect` with `guestPolicy: "ask"` in `player-session.js`; `guestOffer` is read only by `Account.jsx`. It also happens when the account is brand new and there is nothing to choose between |
| 2 | 1 | Sign out while offline | Rounds not yet on the account are wiped from the device, with no warning | `signOut` ignores a failed save, then calls `forgetDevice` |
| 3 | 1 | "Delete my data" | Says it removes the passport "from this device and your account", which is true, but the sign-in itself (email and password) stays. A player has no way to close it | `deleteEverythingOf` deletes the profile rows only |
| 4 | 2 | Sign-in screens | No way back to the game. Sign-in is meant to be optional, but the screen has no back key or "keep playing" | `AuthLayout.jsx`, `LoginPage.jsx` |
| 5 | 2 | Sign-in screens | A first-time player who taps Sign in is greeted "Welcome back" and has to find "Create one" at the bottom | `LoginPage.jsx` |
| 6 | 2 | Sign-in screens | "Forgot password?", "Create one" and "Log in" are gold text on white, 1.6:1, and 16 to 17px tall | Measured. `text-primary` is the game's gold |
| 7 | 2 | Sign-in screens | They read as a generic web app: no DynaPuff, no game voice, "Log in" where the game says "Sign in". About 96 pieces of text are hard-coded rather than in `strings.js` | `src/components/auth/` |
| 8 | 2 | Sign-in screens | Server errors are shown to the player word for word, whatever they say | `setError(err.message \|\| ...)` throughout |
| 9 | 2 | Menu | Puttington's line is cut off: "Shops, post and you..." At 320 wide, "The Provinces" wraps and the two cards stop lining up | Owner's screenshot, measured |
| 10 | 2 | Puttington | Six signs and four bobbing arrows with close buttons cover most of the square on a phone. At 320 wide there is little square left. The owner has asked for the foreground to stay clear | `town-s`, `town-ret-p`; every business with something outstanding cues at once |
| 11 | 2 | Records Office | "Choose a passport photo, and sign in from the passport to keep your progress" has no way to do the second half from there. A large empty box for trophies sits above the list of what can be won | `RecordsOffice.jsx`, `biz-records-p` |
| 12 | 2 | Map | Controls are icons with no words: car, footprints, the "1/70" balls count, map, rotate. Touch has no tooltip, so footprints (walk into a district) is a guess | `world.jsx`, `world-p` |
| 13 | 2 | Passport | About 1,600 to 2,000px long. A large add-to-home-screen card sits above the sign-in line, and sign-out and delete are at the very bottom. At 320 wide the six stats wrap unevenly | `passport-p`, `passport-s` |
| 14 | 2 | Settings | Language is the browser's native dropdown and the one control under 44px (40px tall), with two choices. Vibration and one-tap putting sit under "Comfort". There is no sign-in or account line, where many players look first | `SettingsSheet.jsx`, measured |
| 15 | 3 | District | The name wraps over the top bar at 320 wide | `district-s` |
| 16 | 3 | Gazette | The gold key is "Today's ranks", above the newspaper. The paper is what the building is for | `biz-gazette-p` |
| 17 | 3 | Text size | 9 to 11px in 24 places, mostly trophies, stamps and the Gazette | `docs/design-system.md`, G |
| 18 | 3 | Puttington, desktop | The speech bubble can cover a sign. The golden-ball chip is 32px tall | `town-d`, measured |
| 19 | 3 | Keyboard | Three tap-anywhere layers on the hole hide the focus ring | `docs/design-system.md`, H |

**Working well, so leave it alone:** the first-visit menu; every business met the same way; "Ways to play"; the sign-in safety underneath (return addresses are checked, password-reset answers do not reveal who has an account, reset tokens stay out of the way back, admin data is locked by its data rules and not only by hiding the screen); every icon button has a spoken name.

## 3. The plan

Each pass is its own commit or small set of commits, and can be dropped on its own. Nothing is built until the owner has approved that pass, and anything visual is mocked up first.

### After every pass

| Check | How |
| --- | --- |
| Tests, lint, build | `npm test` (about 35 minutes), `npm run lint`, `npm run build` |
| Holes untouched | `tests/golden-holes.test.js` passes unedited; nothing changed in `src/game/`, `src/game/hole-book/` or `src/lib/holes.js` |
| The screens | The changed screens at 390x844, 320x568 and 1280x800, with real fonts, as a returning player and a new guest |
| Comfort | High contrast, reduced motion, keyboard and a screen-reader name on anything new. Nothing to press under 44px |
| Words | In `src/lib/strings.js`, in the right voice. Never cheeky on sign-in, papers, delete, errors or settings |
| Guard | `tests/fixtures/design-exceptions.json` only goes down. No existing assertion changed without the owner's say-so |
| Security | Adversarial review. No admin check moved or weakened, no change to `base44/entities/`, no player reads another player's records |
| Owner's look | In the Base44 preview, with real models and fonts. The owner stays out of Base44 while code is changing and is told when |
| Report | What changed, before and after numbers, review findings, test results |

### Pass 1: nobody loses progress (findings 1, 2, 3)

**Do**
- When the account has no progress of its own, bring the guest's progress in automatically and say so.
- When both have progress, ask straight away on returning from sign-in, wherever the player is, rather than on the passport screen only. Keep the card as the fallback.
- If the account could not be reached at sign-out, warn before anything is wiped: stay signed in, or sign out anyway.
- Say plainly what "Delete my data" leaves behind, and how to close the sign-in.

**Check after**
- Guest with holes signs in to a new account: nothing disappears, and the account holds it once.
- Guest with holes signs in to an account with progress: asked at once; both answers behave; choosing "Keep separate" restores the guest on sign-out.
- Player A signs out and player B signs in on one device: B never sees A's progress, online or offline.
- Sign out with the network off: warned, and nothing lost if they stay.
- Signing in twice does not count anything twice.
- An account copy failing to save mid-way leaves the guest copy in place.

**Touches:** `player-session.js`, a small prompt, `strings.js`, `tests/account.test.js`, `docs/player-data.md`. One existing test (`tests/account.test.js`, "lets a player choose...") expects a guest signing in to an empty account to be asked first, so that assertion needs the owner's say-so.

### Pass 2: the landing menu (finding 9)

**Do**
- Make The Provinces and Puttington full-width rows stacked under Play: icon, name and full line, then stars or a count at the right. Reuse the `wide` layout the menu already has.
- Rows 60px tall, 52px on short screens, so two rows take about the height of today's cards (measured at 127px, 119px on short screens).
- Stack the first-visit locked cards the same way, so the two states match.

**Check after**
- No clipped text at 320 wide with DynaPuff loaded.
- Quick Play is still visible without scrolling at 390x844, and the sheet scrolls rather than clips at 320x568.
- The island is still framed correctly (`menuFrame` measures the sheet).
- The Puttington badge and the provinces' stars still show, and both rows still warm their screens.
- Check all three menu states: first visit, today's hole waiting, and done for today.

### Pass 3: the sign-in screens (findings 4 to 8, 20)

**Do**
- Dress them as the game's own, using the design system: DynaPuff title, the game's keys, Ministry voice.
- Add "Keep playing as a guest" on every screen.
- Lead with what sign-in is for, and offer both Sign in and Create an account up front. Use "Sign in" everywhere.
- Make links readable and at least 44px to press.
- Move the words to `strings.js`.
- Replace raw server errors with plain ones the Ministry would say. Keep the password-reset rule of never revealing who has an account.

**Keep:** every step, and the helpers that must not be edited (`AGENTS.md`). `returnTo` handling, the verify-code step, and the wrapper that keeps codes out of session recordings are not touched.

**Check after**
- Each path in the Base44 preview: new account with code, wrong code, resend, sign in, wrong password, forgot password, expired reset link, Google, sign out.
- Backing out returns to where the player was, progress intact.
- A hostile `returnTo` still goes home.
- Nothing asks for sign-in on load, and no game route needs it.

### Pass 4: Puttington (findings 10, 11, 16, 18)

**Do**
- Show one arrow at a time, for the most useful thing to do next, or only until the first visit to each place. Mock up both.
- Give the Records Office a working way to sign in, and collapse the trophy cabinet until there is something in it.
- Make reading the paper the Gazette's main action.

**Check after**
- The foreground stays clear at 320 wide.
- Every business still has its sign, and something waiting still says so.
- Signs and bubbles do not cover each other at any size.
- Every business is still met the same way.

### Pass 5: Provinces, map and districts (findings 12, 15)

**Do**
- Say what the map's controls are: a word on first sight, or a short tour. Label the footprints.
- Stop a long district name colliding with the top bar.
- Review the district's first impression once real models are in view.

**Check after**
- A new player can name what each control does.
- Pinch, twist and drag still work.
- No control is hidden on a short phone.

### Pass 6: settings and the passport (findings 13, 14)

**Do**
- Replace the language dropdown with the game's own two-way choice.
- Group settings by what players look for. Add an account line.
- Put sign-in near the top of the passport. Move the add-to-home-screen card below it, and tidy the stats at 320 wide.

**Check after**
- Every setting still does what it says, and is remembered.
- Calm camera's locked state still shows when the device asks.
- Sign-out and delete are findable and still behind their confirmations.

### Pass 7: reassess

After these land, and the merges with them, repeat this review on the real site with real models and fonts. Compare with this list and write what is left.

### Outside this plan

Puttington's draw calls (`docs/design-system.md`, I) were the one launch risk the audit found. Checked 2026-11-10: the jump is the check's own baseline (recorded in the citizen chooser's close-up), not a slowdown. The real figure is read on a phone with `/town?perf=1`.

## 4. Timing

Go-live is 16 November, social web starts on the 13th, and the agreed cutoff for this work is the end of 11 November.

| Pass | Recommendation |
| --- | --- |
| 1, nobody loses progress | Before launch. Worth an exception to the cutoff |
| 2, landing menu | Before launch |
| 3, sign-in screens | Before launch: back key, readable links and words at least. The full dressing if time allows |
| 4, 5, 6 | Mockups now. Build what the owner picks if it fits by the 11th, otherwise after launch |
| 7, reassess | After the merges, before go-live |

## 5. Decisions for the owner

Answered by the owner, 2026-11-09:

1. Guest progress comes in automatically when the account is empty. Built.
2. As many visible changes as possible go in before launch, to test and gather feedback.
3. Town arrows show one at a time, and the glow on the names and arrow goes. Built. The signs are too much on screen, so they get a refinement pass (mockups A, B, C). The original idea, the building itself lit with an arrow pointing down at it, gets a review: today's glow and arrow are drawn on the name sign, not the building, so doing it properly needs `src/game/town.js`.
4. Two-factor authentication: dropped (owner, 2026-11-09). Base44 only offers it as all-or-nothing, and turning it on needs the Builder plan. Email and password plus Google is enough. Base44's own sign-in code still handles the case internally, because the login call runs through it, and nothing links to it.
5. A player can ask to remove their sign-in, and the request lands on the owner's desk rather than by email. Built (`docs/owners-desk.md`, section 6).

Decided 2026-11-09: a device still signed in when its account record is removed (Delete my data elsewhere, or Done on the desk) clears its copy and signs out, rather than writing it back.

Added by the owner: a pass on the owner's desk, organized by work type so it works as a dashboard. Mocked up.

Found while building Pass 1: an outage while asking who is signed in counted as being signed out, which wiped the device of a signed-in player who opened the game offline. Fixed.

## 6. Built (2026-11-09)

On main at the end of the day: passes 1 to 3; Puttington's icons, directory and 3D arrow; the owner's desk as a dashboard; deleted passports stay deleted; the Gazette leading with the paper; the 12px text floor; the hole screen's focus ring; Terms of play and Privacy; and the five screens the owner approved (Records Office papers and crown row, labelled map controls, district name, Settings and passport status banner). The rounded corners and text sizes are also written out in `src/index.css`, after the Base44 preview drew the new menu rows square.

Still open: the desktop speech bubble over a sign (item 5), pass 7 on the real site, Puttington's draw calls, and the two hole tests that run out of time on slower machines.

2026-11-10: the speech bubble now keeps off the signs (it moves to the clearest spot near the speaker, and stays there while the camera turns). Puttington's draw calls are explained (`docs/design-system.md`, I), and `/town?perf=1` reads them on a real phone. The two hole tests are with another session.


## 7. Pass 7: the owner's checklist on the real site

Done by the owner on the live site (or the Base44 preview after a publish), on a phone and on a computer, because the
review's own machine cannot reach Polyfork's models or the live sign-in. Each line: what to do, then what should happen.
Anything that does not happen is noted with the device, the screen and a screenshot, and becomes the list of what is left.

**A. The look (phone, then computer)**

1. Open the menu. The Provinces and Puttington rows have round corners, and Puttington's line is not cut off.
2. Open Settings. The status banner reads "Current status: Guest visa" with a Sign In key (signed out), or "Citizen"
   (signed in). Small print opens Terms of play and Privacy.
3. Open the passport. The same banner sits at the top, and the six stats are an even three by two.
4. In Puttington, open the Records Office as a player with no citizen. "Your papers are not finished!", a passport
   photo that changes with the shuffle key, Choose citizen in gold, Sign in in white.
5. Open the map at phone width. Each control has its word under it, and the balls read "1/60" (narrow) or "1 of 60".
6. Walk into a district. The name sits under a small "District" label and does not wrap over the keys.

**B. Puttington**

7. Only one gold arrow shows at a time, over the next place to visit. Other signs are icons until hovered or tapped.
   The info key opens the directory.
8. On a computer, tap several townspeople, including the keepers standing at their doors. No bubble covers a sign or
   the arrow's close key.
9. Open `/town?perf=1` on the phone and wait until "models" stops counting. Note the fps and calls. Below 30 fps on a
   recent phone is worth a look; below 20 is a launch risk. `?perf=0` turns it off.

**C. Signing in (one throwaway email, plus a Google account)**

10. Sign in with a wrong password. The message is plain and in the game's words, with no server text.
11. Create an account with the email code. A guest with no progress yet arrives signed in, nothing asked.
12. Play a hole as a guest, then sign in to a brand-new account. The progress comes in by itself, with a note.
13. Play a hole as a guest, then sign in to an account that already has progress. You are asked which to keep, with
    the warnings.
14. Forgot password: the email arrives, the link resets it, and the game opens signed in.
15. Sign in with Google, then sign out. The sign-out warning appears only if something is not yet saved.
16. On the throwaway account, Close my sign-in. You are signed out and told why. On the owner's desk, the request is
    listed; remove the user in Base44's dashboard (check the ID), then press Done. Signing in again is refused.

**D. Before go-live**

17. As an ordinary (non-admin) account, open `/surveyor`. It refuses, and shows nothing of the desk.
