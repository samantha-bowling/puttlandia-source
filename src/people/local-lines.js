// What a generated district's locals say (src/game/district-cast.js). PURE DATA plus `localWords`.
//
// Kept here rather than in src/lib/strings.js, like the Chronicle's sayings: these lines are filled with names.
// English only for now, as the Chronicle's residents are. VOICE: townsfolk (AGENTS.md, Voice), about
// themselves, their province and each other, never about the player. All CLEAN: a template cannot be checked
// the way a single hand-written line can, so no generated local is ever cheeky. Every line is checked by
// src/dialogue/voice.js (tests/district-cast.test.js). A province's hero touch adds a hand-written line in
// src/people/cast.js instead.
//
// DATED AND APPEND-ONLY, by role: a person's lines are picked as of their cast date, so a line added later
// reaches only provinces cast after it. Slots: {first} the speaker's first name.
import { era, itemsOn } from "@/chronicle/content";
import { createSeededRng } from "@/game/rng";
import { dayKey } from "@/lib/save";

export const ROLE_LINES = {
  keeper: [
    era("2025-11-01", [
      "The kiosk opens when I arrive and shuts when I sit down. A very efficient system.",
      "I've sold three postcards today. Two of them to my mother.",
      "The hatch sticks in the rain. So do I, frankly.",
      "Best kiosk in the province. Also the only kiosk. I don't let it go to my head.",
    ]),
  ],
  greeter: [
    era("2025-11-01", [
      "Welcome! I'm {first}. I meet everyone who comes through the gate. I'm very good at it.",
      "Ask me anything. I'll know the answer, or I'll know someone who'll pretend to.",
      "The green is the middle of everything here. I measured it with my feet.",
      "I wave at every car on the road. Most wave back. One was a hedge.",
    ]),
  ],
  custodian: [
    era("2025-11-01", [
      "I polish the landmark every morning. It never thanks me, but it shines.",
      "We do things properly here. Nobody remembers why, which makes it more important.",
      "I keep the custom. Somebody has to, and I volunteered before anyone else woke up.",
      "Visitors photograph it from every side. I inspect it from every side.",
    ]),
  ],
  local: [
    era("2025-11-01", [
      "I came for one putt and stayed eleven years. The putt went fine.",
      "My neighbour says the landmark moved in the night. My neighbour says a lot.",
      "I sit on this bench at noon sharp. The bench expects me.",
      "Lovely weather for it. I've never found out what it is.",
      "I lost a ball here in the spring. I still check on it now and then.",
    ]),
  ],
};

// How many lines each local has in their rotation.
export const LINES_EACH = 3;

// LATER LINES, for every generated local, old provinces and new (owner, 2026-11-23). A batch is dealt after a
// person's first three, and after any earlier batch, from its own seed: a batch added later never moves a line
// already dealt, so a released cast keeps what it says and only gains. APPEND-ONLY: add a batch at the end with a
// later `since`; never edit or reorder one. Each batch reaches everyone once its `since` day has come.
//   lines    by role: everyday lines, `each` of them dealt to each person.
//   topical  by role: [tag, words] pairs, `topicalEach` of them dealt to each person, never two with the same tag.
//            Tags are the engine's (src/dialogue/engine.js); a line must stay true whenever its tag holds.
// Same rules as the first lines: clean, about themselves and their province, never about the player.
export const LINE_BATCHES = [
  {
    since: "2026-11-23",
    each: 3,
    topicalEach: 2,
    lines: {
      keeper: [
        "I count the postcards every morning. Then I count them again, in case they've been breeding.",
        "The kiosk has one window and one opinion. The opinion is mine.",
        "The cash box balances to the penny. I check it twice so it knows I'm watching.",
        "I put the best postcards at the back. People like to feel clever finding them.",
        "I keep a pencil behind each ear. One for sums, one for emergencies.",
        "The awning flaps when it's windy. I tell people it's applause.",
        "We had a rush once. Three people. I still talk about it.",
        "I've given directions forty times this year. Some of them were right.",
        "I restocked the mints. Nobody buys the mints. I like knowing they're there.",
        "The kiosk is small, but I've arranged it to feel even smaller. Cosy, they call it.",
        "I eat lunch at the counter. The counter has started expecting crumbs.",
        "Somebody left an umbrella here in March. I've grown very fond of it.",
      ],
      greeter: [
        "I'm {first}. I've welcomed everyone in the province, and two of the gateposts.",
        "I practise my wave in the mornings. It's very good now. It has a follow-through.",
        "I keep a list of everyone I've welcomed. It's mostly the same six people.",
        "People ask if I get tired of saying hello. I say hello, and the question goes away.",
        "I've worn a path across the green. The grass has made its peace with it.",
        "On quiet days I welcome the pigeons. They're very polite about it.",
        "I've been the greeter for nine years. Nobody asked me to. Nobody's asked me to stop.",
        "The trick is to look pleased before anyone arrives. Then you're ready.",
        "I learned everyone's name. Then two of them changed theirs, which felt personal.",
        "If you're lost, I'm the one to ask. If I'm lost, ask the kiosk.",
        "Somebody once arrived without me noticing. I think about it on Tuesdays.",
        "I'm {first}. Officially I welcome visitors. Unofficially I welcome everyone, and a duck.",
      ],
      custodian: [
        "I dust the landmark with a soft brush. It doesn't care for the hard one.",
        "I tip my hat to the landmark every time I pass. Mine has lost its shape.",
        "There's a logbook for the landmark. I write in it daily. Mostly 'still there'.",
        "Someone tried to lean on the landmark last week. I cleared my throat until they stopped.",
        "I measure the landmark every spring. It hasn't grown. I keep hoping.",
        "We rope it off on special days. The rope is older than me and better behaved.",
        "I've seen the landmark at every hour of the day. Four in the morning is its best side.",
        "Visitors ask what it means. I tell them it means we look after things.",
        "I keep the custom exactly as it was handed to me. In a folder. Slightly damp.",
        "My predecessor polished it clockwise. I polish it the other way, to even things out.",
        "Once a year we give the landmark a new coat of wax and a very short speech.",
        "Nobody touches the landmark but me, and I wear gloves, so technically nobody.",
      ],
      local: [
        "I've sat on this bench so long it has my shape. I've had offers for it.",
        "My hobby is knowing what everyone had for breakfast. I'm usually right.",
        "I walk around the green twice a day. Once for the exercise, once to see who's watching.",
        "I've lived here so long my shadow knows its own way home.",
        "We have a saying here: it'll be fine. We say it about everything. It usually is.",
        "I write letters to the paper about the hedges. They never print them. The hedges know.",
        "I keep a tidy garden and an untidy shed. It balances out.",
        "My cousin lives in the next province. We wave at each other on clear days. Badly.",
        "My knees can tell when it'll rain. My hat can tell when it'll blow off.",
        "I keep a notebook of interesting clouds. Most are just clouds. I write them down anyway.",
        "I'm on the committee for the committee. We meet on Mondays to decide when to meet.",
        "I've practised the trombone for thirty years. The neighbours have practised patience.",
        "Every year I enter the pumpkin contest. Every year the pumpkin and I come second together.",
        "I like a quiet life. Then I tell everyone about it, loudly.",
        "Somebody left a note on my bench that said 'nice bench'. I've been delighted ever since.",
      ],
    },
    topical: {
      // Weather and the whimsical days only: they change from day to day, so a line said first on a matching day is
      // not said every day for a season. Every district draws the day's weather, its rainbow, bubbles and leaves; only
      // the Lost Windmill is Puttington's, so that one is news from town.
      keeper: [
        ["weather:showers", "Showers today. The postcards are under cover. I'm under a smaller cover."],
        ["weather:downpour", "In rain like this I sell one thing: shelter. It's free, which is bad for business."],
        ["weather:snow", "Snow on the awning. I've decided it's a display."],
        ["weather:heat", "Too hot for anything. The postcards are curling and so am I."],
        ["weather:fog", "Fog's in. People find the kiosk by the sound of me humming."],
        ["weather:breezy", "Windy today. I've weighed the postcards down with a stapler and hope."],
        ["weather:overcast", "Grey day. Good for postcards. People want to send a bit of colour somewhere."],
        ["whimsy:rainbow", "A rainbow today! I've put it in the window. Well, near the window."],
        ["whimsy:bubbleBreeze", "A bubble got into the kiosk this morning. I've been too polite to ask it to leave."],
        ["whimsy:leafParade", "Leaves everywhere today. I've swept the counter four times. They've swept it back."],
      ],
      greeter: [
        ["weather:showers", "A bit of rain never stopped a welcome. It did stop my hat once."],
        ["weather:downpour", "In rain like this I welcome people from under the awning. Same warmth, drier."],
        ["weather:breezy", "Windy today. My wave keeps getting carried off down the road."],
        ["weather:fog", "I can't see the gate in this fog, so I'm welcoming everybody, just to be safe."],
        ["weather:snow", "Snow! I've been welcoming the flakes as they come in. Very orderly."],
        ["weather:heat", "Hot one today. I've switched to a slower wave to save energy."],
        ["whimsy:rainbow", "A rainbow over the green! I'd welcome it, but it's already made itself at home."],
        ["whimsy:leafParade", "The leaves are on parade today. I've been waving them through one by one."],
        ["whimsy:bubbleBreeze", "Bubbles on the breeze! I've been practising a gentler hello so I don't pop anyone."],
        ["whimsy:lostWindmill", "I hear Puttington's windmill has wandered off in the fog. If it comes through the gate, I'll welcome it."],
      ],
      custodian: [
        ["weather:showers", "Rain's good for the landmark. Saves me a wash. I still do the wash."],
        ["weather:downpour", "I stand by the landmark in rain like this. Somebody should, and it can't hold an umbrella."],
        ["weather:snow", "Snow on the landmark. I'm leaving it. Some days a thing should just look nice."],
        ["weather:heat", "Too hot to polish. I'm keeping the landmark company in the shade instead."],
        ["weather:fog", "Fog's in. I can't see the landmark, so I'm standing next to it to be sure."],
        ["weather:breezy", "Windy. I've tied my hat on. The landmark doesn't need to. It's very settled."],
        ["whimsy:rainbow", "A rainbow today. Lovely, but only temporary. The landmark is permanent. I'm just saying."],
        ["whimsy:leafParade", "Leaves all over the landmark. I take them off one at a time, with tongs. It's tradition. Mine."],
        ["whimsy:bubbleBreeze", "Bubbles today. I've asked them to keep a respectful distance from the landmark. Most have."],
        ["whimsy:lostWindmill", "I hear Puttington's windmill has gone missing in the fog. I've checked our landmark twice."],
      ],
      local: [
        ["weather:showers", "Showers again. I've brought my good umbrella. My other umbrella is sulking."],
        ["weather:downpour", "In rain like this the whole province listens to it. Best show of the week."],
        ["weather:fog", "Can't see a thing in this fog. I've just said good morning to a lamppost."],
        ["weather:breezy", "Windy day. I've lost my hat twice and found someone else's once. Fair trade."],
        ["weather:snow", "Snow! I've built a very small snowman. He's shy. He'll warm up."],
        ["weather:heat", "Too hot to gossip. I'm only telling the short ones today."],
        ["weather:overcast", "Grey day. I like a grey day. Nothing to live up to."],
        ["whimsy:rainbow", "A rainbow! I've told three people already. Two of them could see it."],
        ["whimsy:bubbleBreeze", "Bubbles on the breeze today. I've been standing downwind, just in case."],
        ["whimsy:leafParade", "Leaves on parade today. Mine are just falling about informally."],
        ["whimsy:lostWindmill", "Word is Puttington's windmill has gone missing in the fog. Everyone here is being very calm about it."],
      ],
    },
  },
];

function dealFrom(pool, count, rng, { distinctTag = false } = {}) {
  const left = [...pool];
  const out = [];
  while (out.length < count && left.length) {
    const [item] = left.splice(Math.floor(rng() * left.length), 1);
    if (distinctTag && out.some(([tag]) => tag === item[0])) continue;
    out.push(item);
  }
  return out;
}

// What the later batches give one local, as of `day` (today when not given): { quips, topical, lines }, keys `<role>-b<batch>-<n>` and `<role>-b<batch>-t<n>`.
export function laterWords(districtId, resident, { day = null, batches = LINE_BATCHES } = {}) {
  const asOf = day || dayKey();
  const said = { quips: [], topical: [], lines: {} };
  const role = resident.role || "local";
  batches.forEach((batch, b) => {
    if (asOf < batch.since) return;
    const vars = { first: resident.first };
    const rng = createSeededRng(`locals|later|${b + 1}|${batch.since}|${districtId}|${resident.id}`);
    dealFrom(batch.lines?.[role] || batch.lines?.local || [], batch.each || 0, rng).forEach((text, n) => {
      const key = `${role}-b${b + 1}-${n + 1}`;
      said.lines[key] = fill(text, vars);
      said.quips.push(key);
    });
    // Never a tag the person already has a line for, from an earlier batch: one line per tag a day is what the
    // engine says, so a second would never be heard.
    const pool = (batch.topical?.[role] || batch.topical?.local || []).filter(([tag]) => !said.topical.some(([had]) => had === tag));
    dealFrom(pool, batch.topicalEach || 0, rng, { distinctTag: true }).forEach(([tag, text], n) => {
      const key = `${role}-b${b + 1}-t${n + 1}`;
      said.lines[key] = fill(text, vars);
      said.topical.push([tag, key]);
    });
  });
  return said;
}

function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (whole, key) => (vars[key] === undefined ? whole : String(vars[key])));
}

// A generated local's words, in the shape the dialogue engine takes: { register, clean, quips, topical,
// cheeky, lines, displayName }, `lines` mapping each line key to its words: their first three, dealt as of their cast
// date, then what the later batches give them (`options.day`: as of that day, today when not given).
export function localWords(districtId, resident, options = {}) {
  const rng = createSeededRng(`locals|lines|${districtId}|${resident.id}`);
  const pool = [...itemsOn(ROLE_LINES[resident.role] || ROLE_LINES.local, resident.castOn)];
  const quips = [];
  const lines = {};
  for (let n = 1; n <= LINES_EACH && pool.length; n++) {
    const [text] = pool.splice(Math.floor(rng() * pool.length), 1);
    const key = `${resident.role}-${n}`;
    lines[key] = fill(text, { first: resident.first });
    quips.push(key);
  }
  const later = laterWords(districtId, resident, options);
  return { register: "townsfolk", clean: true, quips: [...quips, ...later.quips], topical: later.topical, cheeky: null, lines: { ...lines, ...later.lines }, displayName: `${resident.first} ${resident.last}` };
}