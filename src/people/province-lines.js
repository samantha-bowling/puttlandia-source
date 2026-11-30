// What a province's own locals say about their own province (owner, 2026-11-28; review
// claude/district-worth-review-2026-11-28): hand-written, by province and role, on top of the dealt template lines
// (src/people/local-lines.js), which any province's people could say. PURE DATA plus `provinceLinesOn`.
//
// Kept here, beside the template lines, rather than in src/lib/strings.js: they are a generated local's, English only,
// as the Chronicle's sayings are. Every line is held to the voice rules (src/dialogue/voice.js) by
// tests/province-lines.test.js. Each province may have ONE cheeky line (owner, 2026-11-28: "occasional cheeky"), given
// to one of its locals, seeded by the province, so no person has more than one; it must work as a clean golf joke.
//
// Given on the day (the registry's `onTheDay`, as the social web's lines are), never in a person's dealt lines, so the
// released casts and the dealt lines stay exactly as they were.
//   DATED AND APPEND-ONLY: a batch reaches a province's people from its `since` (UTC day). Add a batch at the end;
//   never edit or reorder one once its day has come.
// Keepers, greeters and custodians (one of each in a district) say all their role's lines; each local is dealt
// LOCAL_EACH of the locals' lines, from their own seed.
// Keys are "<role>-p<batch>-<n>", and the cheeky line "local-p<batch>-c".
import { createSeededRng } from "@/game/rng";
import { touchKey } from "@/lib/district-touches";

export const LOCAL_EACH = 2;

export const PROVINCE_LINE_BATCHES = [
  {
    // Approved by the owner, 2026-11-28 (the copy sheet).
    since: "2026-11-28",
    provinces: {
    "cinder-parish": {
      keeper: [
        "Hot cocoa or hot cocoa. People like to feel they've chosen.",
        "I keep a marshmallow on a stick behind the counter, for emergencies. There have been several.",
      ],
      greeter: [
        "Welcome to Cinder County. Mind the ground, it's warm. That isn't a figure of speech.",
        "If you smell smoke, that's normal. If you smell toast, that's the kiosk.",
      ],
      custodian: [
        "The oak is older than the volcano's temper. I check on both daily.",
        "Every year someone tries to toast a marshmallow on the oak. Every year I get there first.",
      ],
      local: [
        "I came for the baths and stayed for the baths.",
        "My barbecue lights itself. The neighbours have stopped asking how.",
        "I play the third hole in oven gloves. The ball comes out warm. So do I.",
      ],
      cheeky: "Lovely steam in the bathhouse. Bring a towel. You'll lose your grip otherwise.",
    },
    "tumbleweed-territory": {
      keeper: [
        "We've got one table by the window. Every table's by the window.",
        "A tumbleweed came in this morning, sat at the counter and left without paying.",
      ],
      greeter: [
        "Howdy. That's the only cowboy word I know, so I lean on it.",
        "Tumbleweeds have right of way here. They don't stop, so it's simpler.",
      ],
      custodian: [
        "I dust the cactus every week. Carefully. Very carefully.",
        "The cactus grows an inch a decade. I've got it on a chart.",
      ],
      local: [
        "I rock on that porch chair till noon, then I rock the other way.",
        "The post office sent my letter in 1994. I'm still waiting for the reply. I'm an optimist.",
        "Out here you learn to read the wind. It mostly says 'sand'.",
      ],
      cheeky: "A good putt out here is like a cold drink. You never get enough, and you're sweating by the end.",
    },
    "upper-air": {
      keeper: [
        "Everything here is light. The scones, the prices, the chairs in a breeze.",
        "I weigh the napkins down with other napkins.",
      ],
      greeter: [
        "Welcome to the Upper Air. Mind your step, mind your hat, mind the gap between clouds.",
        "Up here we don't say goodbye. We say 'tie that down'.",
      ],
      custodian: [
        "I check the balloon's ropes every morning. They're fine. I'm the nervous one.",
        "A dandelion seed landed on the balloon once. We had a meeting about it.",
      ],
      local: [
        "I moved up here for the air. There's loads of it.",
        "My hat's been gone three weeks. It writes.",
        "I've never seen the ground from here. I'm told it's very nice.",
      ],
      cheeky: "Up here a long drive is a very long drive. We lose the ball. Sometimes the golfer.",
    },
    "tall-timbers": {
      keeper: [
        "Souvenirs: a pine cone, a bigger pine cone, a pine cone in a hat.",
        "Everything on the stall is wood. Except me. I've been checked.",
      ],
      greeter: [
        "Welcome to the Timbers. Follow the path, not the squirrels. The squirrels have agendas.",
        "Don't mind the bees. They're on a schedule and you aren't on it.",
      ],
      custodian: [
        "The woodpile is judged in the autumn. I start stacking in the spring. It's a lifestyle.",
        "Nobody sits on the mushrooms. They aren't furniture. They're neighbours.",
      ],
      local: [
        "I talk to the trees. The tall one is a terrible listener.",
        "The birdhouse has a waiting list. I'm on it.",
        "I lost a ball in the hollow log. Something in there kept it.",
      ],
      cheeky: "Finest wood in the province, this. Nobody's ever complained about the size of it.",
    },
    "harvest-fair": {
      keeper: [
        "Toffee apples: one stick, one apple, one appointment with the dentist.",
        "I've been stirring this toffee since the leaves turned. It's my best work.",
      ],
      greeter: [
        "Welcome to the Festival! Pumpkins on the left, pie on the right, leaves everywhere else.",
        "Mind the acorn. Not that one. The big one.",
      ],
      custodian: [
        "The scarecrow gets a new hat every autumn. He prefers the old one.",
        "I count the pumpkins every morning. There's always one extra. Nobody owns up.",
      ],
      local: [
        "I came for one slice of pie. It's day four.",
        "I lost a ball in the leaf pile. I'm not going back in. Something rustled.",
        "I bobbed for apples in 1979. I'm still finding them.",
      ],
      cheeky: "Judging the pumpkins is serious business. Size counts. So does how well they roll on a green.",
    },
    "frost-fair": {
      keeper: [
        "The cocoa's hot. I'm not responsible for anything else.",
        "I count the marshmallows. Someone else counts them again. We never agree.",
      ],
      greeter: [
        "Welcome to the Revels! Stalls this way, warmth that way, snowman wherever he's got to.",
        "Mittens on, everyone. That's the only rule of the Revels.",
      ],
      custodian: [
        "The snowman has stood here every winter. Same one. We don't ask how.",
        "Someone nibbles the gingerbread house every night. The tooth marks are very small.",
      ],
      local: [
        "I've bought one mitten every year for eleven years. I'm nearly done.",
        "The pretzel stall and the chestnut stall don't speak. Rival smells.",
        "I skated once. The ice and I agreed not to do it again.",
      ],
      cheeky: "Cold balls, warm hands. That's winter golf, isn't it.",
    },
    "blossom-fair": {
      keeper: [
        "Every seed packet comes with advice. The advice is free. The seeds aren't.",
        "I sell cake with the seeds. Gardening is hungry work. Watching gardening, more so.",
      ],
      greeter: [
        "Welcome to the Faire! Kites up, bunting up, spirits up.",
        "Mind the seedlings. They're new. They're nervous.",
      ],
      custodian: [
        "I talk to the sunflower every morning. It turns to face me. It's polite.",
        "The kites tangle in the sunflower every year. I untangle them. It's a calling.",
      ],
      local: [
        "My tomatoes came second. First went to a zucchini that was clearly cheating.",
        "I flew a kite here once. It's still up. I visit.",
        "The band plays one song. It plays it beautifully, and often.",
      ],
      cheeky: "Spring's for planting. I've been sinking putts in the flower beds all morning.",
    },
    "summer-fair": {
      keeper: [
        "I've sold forty cones today and dropped one. Mine.",
        "Sprinkles go on top. People ask for underneath. I don't judge. I do sigh.",
      ],
      greeter: [
        "Welcome to the Fete! The lemonade's cold, the beach ball's loose. Watch your head.",
        "Sunscreen's free at the gate. Use it. I've seen what happens.",
      ],
      custodian: [
        "Somebody has to keep the sandcastle upright. I've got a bucket and a temper.",
        "The beach ball has been loose since June. It's a free spirit. I respect that.",
      ],
      local: [
        "I'm here for the watermelon. The fete just happens round it.",
        "I won the egg-and-spoon race in 1988. I still carry the spoon.",
        "The tug of war has gone on since lunch. Nobody remembers which side they're on.",
      ],
      cheeky: "In this heat my strokes get longer and my patience gets shorter.",
    },
    "chrome-commons": {
      keeper: [
        "I know everyone's order. Nobody knows mine. That's the job.",
        "I've drawn a leaf on four thousand coffees. Two looked like leaves.",
      ],
      greeter: [
        "Welcome to Chrome Commons. Walk on the left, scoot on the right, stop for nobody.",
        "That traffic cone's been there since the roadworks. The roadworks finished in 2003.",
      ],
      custodian: [
        "I change the bulb in the sign every spring. It's never gone out. I'm cautious.",
        "The parking meter takes coins of the realm. It doesn't give them back. It's a meter of principle.",
      ],
      local: [
        "I grew up on floor six of the vertical farm. Very leafy childhood.",
        "My scooter has been parked by that clock for nine years. I'm in no rush.",
        "Everyone here's in a hurry. I hurry too, so I don't stand out.",
      ],
      cheeky: "City golf is all about the short game. Nobody here has room for a long one.",
    },
    "grand-bleachers": {
      keeper: [
        "I've sold a hot dog to every fan in the stands. There are nine fans. Very manageable.",
        "Mustard's free. Ketchup's free. My opinion on the offside rule is also free.",
      ],
      greeter: [
        "Welcome to the Bleachers! Find a seat, any seat. They're all available. They always are.",
        "Nobody knows what the sport is. We cheer anyway. It's good for you.",
      ],
      custodian: [
        "I mow the pitch in stripes. Then the other way. Then I stand back and get emotional.",
        "The ball's been up on its stand since 1996. I give it a quarter turn every Sunday.",
      ],
      local: [
        "I've had a season ticket for thirty years. Still waiting for the season.",
        "I do the wave on my own. It takes a while to get round.",
        "I brought a flask, a flag and a foam hand. I'm ready for anything except a match.",
      ],
      cheeky: "Nobody here knows the rules, but everybody knows a good ball when they see one.",
    },
    "far-shore": {
      keeper: [
        "I write the tides on the board every morning. The sea ignores them.",
        "Crab sandwiches. The crabs are fine. They were consulted.",
      ],
      greeter: [
        "Welcome to the Far Shore. Nothing past here but sea, and opinions about the sea.",
        "Kites fly well here. So do sandwiches. Hold on to both.",
      ],
      custodian: [
        "I climb the lighthouse every night to switch it on. There's a switch at the bottom. I like the climb.",
        "The anchor's been here longer than the town. We built the town round it, to be polite.",
      ],
      local: [
        "I came to see the edge of the world. It's just more sea, but it's very nice sea.",
        "My kite has been tied to the anchor since spring. It's happier than I am.",
        "I walk the beach every morning looking for golf balls. I find shells. I've made my peace.",
      ],
      cheeky: "Out here a hole in one is like a mermaid. Everyone's heard of one, nobody's had one.",
    },
    "blossom-prefecture": {
      keeper: [
        "Every cup comes with a petal. Some days the petal comes with a cup.",
        "I sweep the petals off the counter every hour. They come back. I admire that.",
      ],
      greeter: [
        "Welcome to Blossom! Sneeze if you like. Everybody does.",
        "Mind the daisies. They're big, they're proud, they're in the way.",
      ],
      custodian: [
        "I count the blossoms every spring. I lose count every spring. It's a lovely morning.",
        "The tree drops a petal on whoever I'm talking to. It's a sign. Of what, I couldn't say.",
      ],
      local: [
        "My begonias came third at the show. I've asked for a recount.",
        "I've watered that daisy every day for six years. It's bigger than my house now.",
        "The wheelbarrow has been full of soil since the founding. Nobody wants to be the one.",
      ],
      cheeky: "The flower show's cut-throat. Last year someone's prize bush turned up in the rough on hole four.",
    },
    "x-airport-terrain-0871f3": {
      keeper: [
        "The coffee is the only thing here that leaves on time. And it leaves in a cup.",
        "I've served the same pilot every morning for nine years. He still hasn't flown. Lovely man.",
      ],
      greeter: [
        "Arrivals this way. Departures also this way. Nobody has departed, so it's roomy.",
        "Keep your boarding pass handy. You won't need it, but it's nice to hold.",
      ],
      custodian: [
        "Every bag comes round the carousel eventually. Some take a few years. I wait with them.",
        "I give every suitcase on the carousel a little pat. Morale is very important.",
      ],
      local: [
        "I've been on a layover since 1983. Best holiday I've ever had.",
        "The hotel's fully booked. Everyone in it is waiting for the same flight. We've formed a choir.",
        "The windsock says there's a breeze. The board says there's a delay. I believe the windsock.",
      ],
      cheeky: "The pilot practises putting down the aisle. Nine years grounded. Hasn't missed a putt.",
    },
    "marshmallow-lakes": {
      keeper: [
        "Golden brown is the goal. Most people go straight to on fire.",
        "I sell sticks. People bring their own sticks. We get along anyway.",
      ],
      greeter: [
        "Welcome to the Lakes. The fire's that way. The water is every other way.",
        "Mind the glowing mushrooms. They aren't dangerous, just showing off.",
      ],
      custodian: [
        "Forty years I've kept this fire, and never once let it go out. I've let it get small.",
        "Somebody always drops a marshmallow in the fire. I say a few words.",
      ],
      local: [
        "I paddle out to the middle of the lake every morning and paddle back. That's the hobby.",
        "A pine cone fell on me in 1998. We've been close ever since.",
        "The lake is so still you can see the clouds in it. I've counted them. Eleven.",
      ],
      cheeky: "I like my marshmallows like my golf. Soft in the middle, a bit rough round the edges.",
    },
    "soggy-bottom": {
      keeper: [
        "We sell umbrellas and fish. One of them is always selling.",
        "The shack floods on Tuesdays. I've moved the till up a shelf.",
      ],
      greeter: [
        "Welcome to Soggy Bottom! Boots optional. Dry socks a fantasy.",
        "The frog's friendly. He just looks like that.",
      ],
      custodian: [
        "I tap the clam every morning. Politely. It never answers.",
        "The rubber duck turned up in a flood in 1970 and refused to leave. We made it official.",
      ],
      local: [
        "Forty years I've lived here, and never once had dry feet.",
        "The frog and I have an understanding. He gets the lily pad, I get the bench.",
        "Lovely spot for a picnic, if you like your sandwiches damp.",
      ],
      cheeky: "Every ball that lands in Soggy Bottom comes back a bit damp. So do the golfers.",
    },
    "x-chronos-hearth-terrain-764465": {
      keeper: [
        "I post the same postcard every morning. It arrives last Tuesday.",
        "Today's paper is yesterday's paper. Same as tomorrow's. Saves on ink.",
      ],
      greeter: [
        "Welcome to Last Tuesday. You've been before. You just don't remember. Nobody does.",
        "Don't say the T-word. Tomorrow. Oh no. I said it.",
      ],
      custodian: [
        "I check the core every morning. Still broken. Still Tuesday. Still lovely.",
        "The hourglass ran out in 1990. I turned it over. It ran out again in 1990.",
      ],
      local: [
        "My birthday falls on a Wednesday this year. I'm not holding my breath.",
        "I've had the same lunch every day for thirty years. It's always a surprise.",
        "I started a jigsaw on Tuesday. I'll finish it on Tuesday. I'm in no hurry.",
      ],
      cheeky: "Same day, every day. Same putt, too. I've very nearly got it.",
    },
    "x-countryside-railway-terrain-421c5b": {
      keeper: [
        "A ticket to anywhere? We do one destination. It's here.",
        "Somebody left a ball here in 1984. It's still in the bin. Still waiting.",
      ],
      greeter: [
        "Welcome! Whatever you've lost, it's probably here. Have a look round.",
        "Mind the trunks. They aren't abandoned. They're resting.",
      ],
      custodian: [
        "Every umbrella gets a tag and a name. That one's Gerald.",
        "We never throw anything away. I keep meaning to, and then it looks at me.",
      ],
      local: [
        "I came looking for my hat. Found it. Stayed for the hats.",
        "There's a glove on that post that's been waving at me for years. I wave back.",
        "I lost my train of thought here once. They gave it a desk.",
      ],
      cheeky: "Lost my balls on the third hole. They're in the bin by the office. Labelled.",
    },
    "midnight-shire": {
      keeper: [
        "Everything on the stand is pumpkin. I've stopped asking why. So should you.",
        "I keep the stand open until the last lantern goes out. They never go out.",
      ],
      greeter: [
        "Welcome to the Midnight Shire. Yes, it's always this dark. We like it.",
        "If something says boo, say it back. It's only manners.",
      ],
      custodian: [
        "I relight the big lantern every evening. It's never gone out. I like to be sure.",
        "The scarecrow and the lantern don't get along. I keep them apart.",
      ],
      local: [
        "I sleep all day. Night is when the shire is at its best. And the soup.",
        "An owl lives on my roof. Pays no rent, gives excellent advice.",
        "Every putt here feels like it's being watched. It is. By the pumpkin.",
      ],
      cheeky: "Night golf's lovely. You can't see where your balls go, but you can hear them.",
    },
    "x-medieval-village-terrain-60051b": {
      keeper: [
        "Every ball of wool has a name. That one's Doris. She's moving fast.",
        "I sell wool and tea. Nobody leaves with just one.",
      ],
      greeter: [
        "Welcome! Nobody leaves here cold. There's a waiting list for scarves.",
        "Mind the yarn. Trip on it and you'll be wrapped by noon.",
      ],
      custodian: [
        "The Cosy gets a new row every morning. I've never missed a day. I've missed a stitch.",
        "Somebody asked what's under the Cosy. We don't talk about what's under the Cosy.",
      ],
      local: [
        "I've knitted a sweater for my dog, my car and my kettle. The kettle's happiest.",
        "That rocking chair's mine. It rocks slower when I'm not in it. It misses me.",
        "My scarf is nine metres long. I started it for a giraffe. Long story.",
      ],
      cheeky: "Everybody here's got a lovely pair of mittens. Keeps the grip firm.",
    },
    "x-christmas-village-terrain-662c58": {
      keeper: [
        "The cocoa's on. It's always on. I'm not sure there's an off.",
        "I know everyone's marshmallow count. It's a gift and a burden.",
      ],
      greeter: [
        "Welcome to the Flats! Lights that way, rink that way, cocoa every way.",
        "Mind the ice. And the snowballs. Mostly the snowballs.",
      ],
      custodian: [
        "The porch lights are judged from the far bank. I've got a very good chair over there.",
        "Skate clockwise on my rink. Some people skate the other way. We've discussed it.",
      ],
      local: [
        "I skate every morning. Mostly upright.",
        "I've had lights on my porch since October. The neighbours have started wearing sunglasses.",
        "I build a snowman every year. He gets taller and I get shorter. It's a partnership.",
      ],
      cheeky: "Lovely reindeer. Never stand behind one at the tee.",
    },
    },
  },
];

// Which of a province's locals has its cheeky line: one of local-1, local-2, local-3, by the province.
export function cheekyHolder(districtId, batch = 0) {
  const rng = createSeededRng(`province-lines|cheeky|${batch + 1}|${touchKey(districtId)}`);
  return `local-${1 + Math.floor(rng() * 3)}`;
}

// What the province's own lines give one of its people on `day`: { quips, lines, cheeky }, `cheeky` the key of their
// cheeky line or null. Nothing before a batch's day, nothing for a province with none.
export function provinceLinesOn(districtId, resident, day, { batches = PROVINCE_LINE_BATCHES } = {}) {
  const said = { quips: [], lines: {}, cheeky: null };
  if (!resident || !day) return said;
  const role = resident.role || "local";
  batches.forEach((batch, b) => {
    if (day < batch.since) return;
    const mine = batch.provinces?.[touchKey(districtId)];
    if (!mine) return;
    const pool = mine[role] || [];
    const picks = role === "local" ? deal(pool, LOCAL_EACH, createSeededRng(`province-lines|${b + 1}|${touchKey(districtId)}|${resident.id}`)) : pool;
    picks.forEach((text, n) => {
      const key = `${role}-p${b + 1}-${n + 1}`;
      said.lines[key] = text;
      said.quips.push(key);
    });
    if (role === "local" && mine.cheeky && !said.cheeky && cheekyHolder(districtId, b) === resident.id) {
      const key = `local-p${b + 1}-c`;
      said.lines[key] = mine.cheeky;
      said.quips.push(key);
      said.cheeky = key;
    }
  });
  return said;
}

function deal(pool, count, rng) {
  const left = [...pool];
  const out = [];
  while (out.length < count && left.length) out.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
  return out;
}
