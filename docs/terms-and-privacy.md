# Terms of play and privacy: draft

Status: **agreed with the owner, 2026-11-09; pacing totals added at the owner's request, 2026-11-10.** Not legal advice; written from what the code actually does at `main`. Fill
the bracketed blanks, and have someone qualified read it if the game earns money or adds ads. Once settled, the words
move into `src/lib/strings.js` and two short screens open from Settings, under "Small print".

Settled with the owner, 2026-11-09: run by Samantha Bowling; contact hello@samantha-bowling.com; accounts from age 13; California law.

---

## Terms of play

**Puttlandia is a free mini golf game run by Samantha Bowling.** By playing, you agree to these terms.

1. **Play nicely.** Do not try to break, overload, or get around the game's protections, read other players'
   records, or use the game to harm anyone. Letters to the Ministry must not contain anything abusive, illegal, or
   anyone's personal details.
2. **Accounts are optional.** You can play as a guest. If you sign in, you must be at least 13, and you are
   responsible for keeping your sign-in safe. One account per person.
3. **Your progress is not property.** Coins, stamps, balls, cars and other things in the game have no money value and
   cannot be sold or exchanged. We may change, rebalance or reset parts of the game.
4. **The game can change or stop.** We may change features, take the game down for maintenance, or end it. We will try
   to give notice in the game.
5. **How often the game is updated.** We update Puttlandia about four times a year. The first update is planned for
   early 2027. Between updates we fix only problems that stop people playing. Dates can move; if they do, we will say
   so in the game. (Owner, 2026-11-16: quarterly updates, told at the Post Office, in the Gazette, here and in
   Settings; wording read through 2026-11-19.)
6. **No guarantees.** The game is provided as it is, without warranties. As far as the law allows, Samantha Bowling is not liable
   for lost progress or for anything arising from playing.
7. **Art and models.** Puttlandia's 3D models come from Polyfork and are used under its terms. The game's own words,
   designs and code belong to Samantha Bowling.
8. **Leaving.** You can delete your data or close your sign-in from your passport at any time. We may close accounts
   that break these terms.
9. **Changes to these terms.** If they change in a way that matters, we will say so in the game. Playing after that
   means you accept them.
10. **Law.** These terms are governed by the laws of the State of California.

Questions: write to the Ministry from the Post Office, or hello@samantha-bowling.com.

---

## Privacy

**Short version: Puttlandia keeps as little as it can.** There are no ads, Base44 counts visits (see
below), and no other player can see your records.

**If you play as a guest**, your passport (progress, name, stamps, settings) stays in your browser on this device.
Apart from the visit counts below, nothing about you is sent to us. Clearing your browser's data removes it.

The one exception is a letter to the Ministry. During the beta, until 30 November 2026, a guest can post one: it
carries what you write, its kind, for a bug the screen, game version, graphics setting and browser, and a random code
made in your browser so we count your letters as one person's. Nothing else: no name, no email, no progress. Only the
game's owner can read it. It is not tied to an account, so it cannot be withdrawn once posted. From 1 December 2026,
letters need a signed-in account. (Owner, 2026-11-16: guests may write during the beta; signed-in only from launch.
`src/lib/guest-letters.js`.)

**If you sign in**, with Google or with email and a password:

- Base44, the platform Puttlandia runs on, holds your email address and your sign-in. With Google, Google tells us your
  email address; we never see your Google password.
- A copy of your passport is kept with your account so it can follow you to other devices: your progress, chosen
  name and citizen, stamps, trophies, a small copy of the picture taken at your newest hole in one, and any letters
  you write to the Ministry. (The picture and the citizen were added on 20 November 2026, when both began to follow the
  passport between devices.)
- Only you, and the game's owner when looking after the game, can read it. No other player ever can.

**What we use it for:** to save your game, to tune how hard the holes are (how many strokes a hole takes, counted per
hole, never as a record of your rounds), to see how far players get and where they tend to stop, so the game can be
paced better (only as totals for groups of at least five signed-in players, never one person's record; a guest's
progress never leaves their device), and to read your letters to the Ministry. A bug letter carries the screen,
game version, graphics setting and browser, nothing personal.

**Visit counts:** Base44, which hosts Puttlandia, counts visits so we can see how the game is played: which screens are opened, how long a visit lasts, the page you arrived from, and, if you are signed in, which account. To tell one visit from another it keeps a random code in your browser's storage. We use these counts to understand how the game is played as a whole; they are not sold or used for ads. Base44's own privacy policy is at https://base44.com/privacy-policy. (Owner, 2026-12-01: keep Base44's analytics and visitor tracking on and say so here.)

**What we never do:** sell your data, show ads, use advertising trackers or tracking cookies, or share your data with anyone except
the services below.

**Services the game uses:**

- Base44, to host the game, hold accounts and count visits.
- Google, if you choose Google sign-in, and Google Fonts for the game's lettering.
- Polyfork, which delivers the 3D models, and unpkg, which delivers a few add-ons for the 3D engine.
- jsDelivr, which delivers the intro film.
- YouTube, only if you open the full tour from the handbook.

Like any website, these services receive your device's internet address when your browser fetches from them.

**Your choices:**

- **Delete my data** (the Account screen) removes your passport from this device and your account,
  and the visit code from this device.
- **Close my sign-in** (the Account screen) also asks the Ministry to remove your email and sign-in. This is done by hand
  and can take a few days.
- **Save a copy** gives you your passport as a file.

**Children:** Puttlandia is fine for all ages to play as a guest. Signing in is for players 13 and over. If you think
a younger child has signed in, write to hello@samantha-bowling.com and we will remove the account.

**Changes:** if this changes in a way that matters, we will say so in the game.

Last updated: 1 December 2026.

---

## Before switching on ads

Turning on Nitro ads (`VITE_ADS=nitro`) changes this policy: ads bring their own tracking and, in many places, a
consent banner. Update this page, and check consent rules, before that switch is flipped.
