# The town's paper

Approved by the owner on 2026-11-10 from the "Puttlandia UX Mockups" canvas (the row of Gazette, Post Office, Booth and
Clubhouse boards). Things in Puttington that are made of paper look like it: the Gazette is a newspaper, the Post Office
deals in envelopes, postcards and letterhead, the Starter's Booth hands out a ticket, and the Clubhouse keeps a scorecard.
Each business still opens with its counter header (`Business` in `src/components/game/town/parts.jsx`); the paper is what
sits under it.

## The parts

| What | Where |
| --- | --- |
| Corners and shadows: `rounded-paper` (4px), `shadow-paper`, `shadow-paper-lift`, `shadow-paper-low` | `src/design/tokens.js`, `tailwind.config.js` |
| Colours: newsprint (`news`), letter paper (`letter`), airmail blue, pen ink (`pen`), ruled lines | `src/design/tokens.js`; newsprint and letter are CSS variables, so high contrast turns them white |
| Faces: Newsreader (the Gazette), UnifrakturMaguntia (its masthead only), Caveat (handwriting) | `font-news`, `font-masthead`, `font-hand`; loaded with the others in `src/routes/__root.jsx`, and only fetched when a screen uses them |
| `.airmail`, `.ruled`, `.stamp`, `.drop-cap` | `src/index.css` |
| The newspaper: `Newspaper` (masthead, issue, date and the way to other editions), `SectionHead`, `FrontPage`, `SportBox` | `src/components/game/gazette/paper.jsx` |
| The Town Pages, set as the paper's body | `src/components/game/TownPages.jsx` |
| The post: `Envelope`, `Stamp`, `Postmark`, `EnvelopeStack`, `Postcard` | `src/components/game/post/paper.jsx` |
| The Visitor's Handbook: a booklet on newsprint, chapter rules in ink, plates in letter-paper frames with the Gazette's italic for captions (owner, 2026-11-16: "like old school game guides") | `src/components/game/handbook/Handbook.jsx` |

## Rules

- **An exception to the colour rule in AGENTS.md, approved by the owner on 2026-11-10.** Paper is drawn as paper: rules
  and borders in ink (a newspaper's column rules, a scorecard's grid, a letterhead's line), the airmail stripes and a
  ruled line (`.airmail`, `.ruled`), and a soft shadow instead of a lip (`shadow-paper`). Only inside the paper parts
  listed above; everything else keeps the rule.

- **Paper is for things that are paper.** A newspaper, a letter, a ticket, a scorecard. Buttons, settings and the HUD
  stay in the game's own look.
- **Handwriting is for what a person wrote**: a sender's name, a letter's body and signature, a score written in. Never
  for instructions or anything the player must read to act.
- **The masthead face is for the masthead only.**
- **Numbers**: the Gazette's issue counts editions from the Chronicle's first day (No. 1 on 1 November 2026), and a volume
  is a town year (`issueOn`, `townPages` in `src/chronicle/pages.js`). The Starter's Booth numbers its ticket the same way.
- **Front pages are today's news.** An Extra, a championship or the Border Crossing shows on today's edition only; turning
  back shows that day's Town Pages.
- **Words**: the masthead's lines are the Gazette's (`PAGE` in `src/chronicle/words.js`, English, the Ministry's voice);
  everything else is in `src/lib/strings.js`.
- The design guard applies as everywhere: sizes and corners from the scale, nothing new in
  `tests/fixtures/design-exceptions.json`.
