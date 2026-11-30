// Names: what a citizen is called on their passport. PURE DATA plus a seeded deal; nothing here touches the
// network or the screen.
//
// Nobody types a name. Every player is dealt an adjective and a noun ("Deputy Flamingo", "Soggy Niblick")
// and can ask for three more as often as they like. A name is stored as two numbers,
// the word's place in each list below, never as text: a save or a profile can then only ever spell a name
// this file can spell, whoever wrote it.
//
// THE LISTS ARE APPEND-ONLY. A word's place in its list is somebody's name. Add new words at the END.
// Never reorder, never delete, never insert in the middle: every player holding a later place would wake
// up as somebody else. A word that has to go is replaced where it stands. `npm test` checks the launch
// words are still where they were.
//
// Before a word joins a list it gets the same fit-and-tone check as a terrain or a citizen, and one more:
// it must read well beside EVERY word on the other list, because any pair can be dealt. That rules out
// more than it seems to. Not on these lists, on purpose: colours that are also said of people, anything
// about a body, an age, a faith, a country or a state of mind, food words that turn an animal into dinner,
// words spelled differently in British and American English, common first names, and a handful of
// innocent words that make an unwanted phrase with a word already here (tests/names.test.js keeps the list).
// Words are one word, letters only, ten letters at most, so the longest name is 21 characters.
import { createSeededRng } from "@/game/rng";

export const NAME_ADJECTIVES = [
  // The civil service
  "Acting", "Deputy", "Interim", "Senior", "Honorary", "Certified", "Licensed", "Official", "Unofficial", "Registered",
  "Chartered", "Accredited", "Tenured", "Presiding", "Reigning", "Retired", "Temporary", "Permanent", "Assistant", "Associate",
  "Emeritus", "Apprentice", "Veteran", "Rookie", "Novice", "Amateur", "Seasoned", "Resident", "Visiting", "Touring",
  "Roving", "Wandering", "Municipal", "Provincial", "Regional", "Diplomatic", "Sovereign", "Esteemed", "Eminent", "Notable",
  "Reputable", "Venerable", "Celebrated", "Renowned", "Acclaimed", "Appointed", "Elected", "Knighted", "Crowned", "Decorated",
  "Stately", "Dignified", "Formal", "Proper", "Upstanding", "Punctual", "Dutiful", "Diligent", "Prudent", "Thrifty",
  "Frugal", "Solemn", "Earnest", "Sincere", "Humble", "Modest", "Gallant", "Valiant", "Noble", "Regal",
  "Royal", "Majestic", "Premier", "Principal",
  // The field guide
  "Local", "Rural", "Coastal", "Alpine", "Lowland", "Highland", "Northern", "Southern", "Eastern", "Western",
  "Central", "Outer", "Inner", "Upper", "Lower", "Lesser", "Greater", "Major", "Common", "Uncommon",
  "Rare", "Wild", "Tame",
  // Manner
  "Dapper", "Jaunty", "Jolly", "Merry", "Chipper", "Cheerful", "Sunny", "Breezy", "Brisk", "Spry",
  "Nimble", "Plucky", "Peppy", "Zippy", "Zesty", "Snappy", "Spiffy", "Swanky", "Fancy", "Posh",
  "Natty", "Snazzy", "Dashing", "Debonair", "Suave", "Genteel", "Polite", "Courteous", "Civil", "Cordial",
  "Gracious", "Affable", "Amiable", "Genial", "Jovial", "Gleeful", "Giddy", "Bubbly", "Sprightly", "Lively",
  "Bouncy", "Springy", "Wobbly", "Wonky", "Bumbling", "Bashful", "Sheepish", "Timid", "Meek", "Mild",
  "Gentle", "Kindly", "Snug", "Toasty", "Balmy", "Mellow", "Placid", "Serene", "Tranquil", "Calm",
  "Quiet", "Hushed", "Sleepy", "Drowsy", "Dozy", "Snoozy", "Dreamy", "Wistful", "Pensive", "Thoughtful",
  // Wits
  "Curious", "Clever", "Crafty", "Cunning", "Shrewd", "Canny", "Wily", "Savvy", "Astute", "Wise",
  "Learned", "Bookish", "Scholarly", "Studious", "Erudite", "Quizzical", "Puzzled", "Baffled", "Bemused", "Befuddled",
  "Perplexed", "Bewildered", "Flustered", "Frazzled", "Witty", "Whimsical", "Quirky", "Wry", "Deadpan", "Droll",
  "Peculiar", "Odd", "Unusual", "Singular", "Eccentric", "Kooky", "Zany", "Wacky", "Goofy", "Silly",
  "Absurd", "Improbable", "Unlikely", "Dubious", "Doubtful", "Suspicious", "Shifty", "Furtive", "Sneaky", "Stealthy",
  "Secretive", "Mysterious", "Cryptic", "Enigmatic", "Elusive", "Evasive",
  // Mood, mostly audible
  "Humming", "Whistling", "Chirpy", "Chatty", "Giggly", "Chuckling", "Mumbling", "Muttering", "Grumbling", "Grumpy",
  "Grouchy", "Cranky", "Sulky", "Mopey", "Gloomy", "Glum", "Stoic", "Stern", "Gruff", "Terse",
  // Getting about
  "Swift", "Speedy", "Hasty", "Leisurely", "Dawdling", "Ambling", "Strolling", "Sauntering", "Roaming", "Rambling",
  "Meandering", "Drifting", "Floating", "Gliding", "Soaring", "Hovering", "Tumbling", "Teetering", "Wiggly", "Squiggly",
  "Zigzag", "Swirly", "Twirly", "Whirling", "Spinning", "Dizzy", "Rolling", "Sloping", "Winding", "Uphill",
  "Downhill", "Sideways",
  // On the course
  "Lucky", "Unlucky", "Hopeful", "Steady", "Unsteady", "Wayward", "Errant", "Stray", "Lofted", "Dimpled",
  // Timekeeping and whereabouts
  "Overdue", "Belated", "Tardy", "Early", "Prompt", "Sudden", "Abrupt", "Gradual", "Eventual", "Occasional",
  "Frequent", "Constant", "Perpetual", "Eternal", "Timeless", "Ancient", "Antique", "Vintage", "Classic", "Retro",
  "Modern", "Invisible", "Vanishing", "Lost", "Misplaced", "Forgotten", "Overlooked", "Unnoticed",
  // Weather and ground
  "Windy", "Gusty", "Blustery", "Misty", "Foggy", "Drizzly", "Rainy", "Soggy", "Damp", "Dewy",
  "Frosty", "Snowy", "Icy", "Chilly", "Crisp", "Stormy", "Cloudy", "Starry", "Moonlit", "Sunlit",
  "Autumnal", "Vernal", "Wintry", "Summery", "Tidal", "Salty", "Sandy", "Pebbly", "Rocky", "Craggy",
  "Marshy", "Boggy", "Muddy", "Mossy", "Leafy", "Grassy", "Dusty", "Rusty",
  // Cloth, shape and size
  "Fuzzy", "Fluffy", "Feathery", "Downy", "Velvet", "Silken", "Tweed", "Tartan", "Plaid", "Paisley",
  "Gingham", "Striped", "Spotted", "Speckled", "Dappled", "Ruffled", "Rumpled", "Crumpled", "Scruffy", "Tattered",
  "Tiny", "Teeny", "Compact", "Miniature", "Giant", "Jumbo", "Colossal", "Enormous", "Immense", "Mighty",
  "Sturdy", "Robust", "Hollow", "Lofty", "Towering", "Round", "Square", "Oblong", "Lopsided", "Tilted",
  "Askew", "Uneven", "Bumpy", "Lumpy",
  // Shine, stuff and the heavens
  "Polished", "Shiny", "Gleaming", "Glossy", "Sparkly", "Glittery", "Twinkly", "Dazzling", "Radiant", "Glowing",
  "Luminous", "Brilliant", "Vivid", "Pastel", "Faded", "Golden", "Silver", "Copper", "Bronze", "Brass",
  "Pewter", "Marble", "Granite", "Wooden", "Wicker", "Porcelain", "Ceramic", "Crystal", "Paper", "Cardboard",
  "Clockwork", "Mechanical", "Electric", "Magnetic", "Cosmic", "Lunar", "Solar", "Stellar", "Orbital", "Galactic",
  "Fizzy", "Jammy", "Minty", "Teal", "Mauve", "Indigo", "Crimson", "Scarlet", "Amber", "Cobalt",
];

export const NAME_NOUNS = [
  // The game
  "Niblick", "Mashie", "Divot", "Mulligan", "Caddie", "Birdie", "Bogey", "Eagle", "Albatross", "Condor",
  "Fairway", "Bunker", "Dogleg", "Flagstick", "Scorecard", "Pencil", "Clubhouse", "Backswing", "Windmill", "Trophy",
  "Pennant", "Rosette", "Medal", "Ribbon", "Plaque", "Wedge", "Stymie", "Hazard", "Sandtrap", "Fescue",
  // Birds
  "Flamingo", "Puffin", "Penguin", "Pelican", "Heron", "Egret", "Stork", "Crane", "Swan", "Goose",
  "Gander", "Duck", "Mallard", "Duckling", "Gosling", "Cygnet", "Finch", "Sparrow", "Starling", "Lark",
  "Magpie", "Jackdaw", "Rook", "Dove", "Pigeon", "Partridge", "Pheasant", "Quail", "Grouse", "Ptarmigan",
  "Peahen", "Ostrich", "Emu", "Kiwi", "Dodo", "Toucan", "Parrot", "Macaw", "Parakeet", "Canary",
  "Owl", "Owlet", "Kestrel", "Falcon", "Osprey", "Hawk", "Buzzard", "Gull", "Tern", "Gannet",
  "Cormorant", "Kingfisher", "Lapwing", "Curlew", "Plover", "Sandpiper", "Dunlin", "Snipe", "Bittern", "Moorhen",
  "Coot", "Grebe",
  // Beasts
  "Badger", "Otter", "Walrus", "Hedgehog", "Mole", "Vole", "Dormouse", "Mouse", "Hamster", "Gerbil",
  "Squirrel", "Chipmunk", "Marmot", "Stoat", "Ferret", "Polecat", "Mink", "Marten", "Fox", "Hare",
  "Rabbit", "Leveret", "Deer", "Stag", "Doe", "Fawn", "Moose", "Elk", "Reindeer", "Caribou",
  "Bison", "Yak", "Llama", "Alpaca", "Camel", "Pony", "Zebra", "Giraffe", "Hippo", "Rhino",
  "Tapir", "Okapi", "Sloth", "Koala", "Wombat", "Wallaby", "Kangaroo", "Quokka", "Platypus", "Echidna",
  "Numbat", "Bilby", "Possum", "Armadillo", "Anteater", "Aardvark", "Pangolin", "Meerkat", "Mongoose", "Lemur",
  "Panda", "Bear", "Lynx", "Bobcat", "Ocelot", "Puma", "Jaguar", "Leopard", "Cheetah", "Tiger",
  "Lion", "Wolf", "Coyote", "Jackal", "Dingo", "Goat", "Sheep", "Lamb", "Seal", "Manatee",
  "Dugong", "Dolphin", "Porpoise", "Narwhal", "Beluga", "Orca", "Cat", "Kitten", "Tabby", "Puppy",
  "Hound", "Corgi", "Poodle", "Beagle", "Terrier", "Spaniel", "Whippet", "Pug", "Dachshund",
  // Things in ponds, seas and long grass
  "Shark", "Minnow", "Guppy", "Goldfish", "Koi", "Carp", "Trout", "Salmon", "Herring", "Sardine",
  "Anchovy", "Mackerel", "Haddock", "Halibut", "Flounder", "Turbot", "Pike", "Perch", "Catfish", "Sturgeon",
  "Eel", "Stingray", "Seahorse", "Starfish", "Jellyfish", "Octopus", "Squid", "Nautilus", "Lobster", "Crab",
  "Prawn", "Crayfish", "Barnacle", "Limpet", "Mussel", "Scallop", "Whelk", "Snail", "Newt", "Frog",
  "Toad", "Tadpole", "Salamander", "Gecko", "Lizard", "Iguana", "Chameleon", "Tortoise", "Turtle", "Terrapin",
  "Cricket", "Beetle", "Firefly", "Glowworm", "Dragonfly", "Damselfly", "Mayfly", "Butterfly", "Moth", "Bumblebee",
  "Honeybee", "Hornet", "Weevil", "Earwig", "Centipede",
  // Residents of doubtful existence
  "Gnome", "Gremlin", "Pixie", "Sprite", "Yeti", "Dragon", "Unicorn", "Kraken", "Wyvern", "Ghost",
  "Phantom", "Robot",
  // The tea table and the kitchen garden
  "Teapot", "Teacup", "Kettle", "Scone", "Waffle", "Pancake", "Pretzel", "Brioche", "Crouton", "Dumpling",
  "Noodle", "Pickle", "Turnip", "Parsnip", "Radish", "Rhubarb", "Pumpkin", "Gherkin", "Cabbage", "Sprout",
  "Leek", "Onion", "Shallot", "Carrot", "Potato", "Spud", "Artichoke", "Celery", "Walnut", "Chestnut",
  "Acorn", "Hazelnut", "Peanut", "Almond", "Pecan", "Pistachio", "Pear", "Plum", "Quince", "Damson",
  "Apricot", "Fig", "Lemon", "Lime",
  // The borders
  "Bramble", "Nettle", "Thistle", "Clover", "Dandelion", "Tulip", "Daffodil", "Crocus", "Bluebell", "Foxglove",
  "Snowdrop", "Begonia", "Peony", "Lupin", "Bracken", "Lichen", "Hedgerow", "Topiary", "Shrub", "Thicket",
  "Sapling", "Birch", "Maple", "Alder", "Cedar", "Spruce", "Conifer",
  // Town furniture and lost property
  "Lantern", "Lamppost", "Signpost", "Milestone", "Sundial", "Birdbath", "Fountain", "Gazebo", "Pergola", "Trellis",
  "Gatepost", "Turnstile", "Footbridge", "Bandstand", "Pavilion", "Marquee", "Bunting", "Parasol", "Umbrella", "Slipper",
  "Mitten", "Scarf", "Bowtie", "Cravat", "Monocle", "Bowler", "Boater", "Bonnet", "Beret", "Cardigan",
  "Waistcoat", "Button", "Thimble", "Bobbin", "Teaspoon", "Ladle", "Whisk", "Spatula", "Colander", "Doily",
  "Napkin", "Hamper", "Picnic", "Satchel", "Suitcase", "Parcel", "Postcard", "Envelope", "Telegram", "Ledger",
  "Almanac", "Atlas", "Compass", "Telescope", "Spyglass", "Barometer", "Metronome", "Pendulum", "Hourglass", "Abacus",
  // The band, the toy box and the shed
  "Kazoo", "Banjo", "Ukulele", "Accordion", "Tuba", "Bassoon", "Oboe", "Piccolo", "Xylophone", "Tambourine",
  "Triangle", "Bugle", "Cornet", "Fiddle", "Harmonica", "Whistle", "Doorbell", "Kite", "Balloon", "Pebble",
  "Yoyo", "Skittle", "Domino", "Jigsaw", "Croquet", "Wicket", "Scooter", "Tricycle", "Unicycle", "Tandem",
  "Trowel", "Rake", "Scarecrow", "Haystack", "Windsock",
  // Further afield
  "Chimney", "Gargoyle", "Turret", "Drawbridge", "Moat", "Portcullis", "Lighthouse", "Buoy", "Anchor", "Rowboat",
  "Dinghy", "Gondola", "Raft", "Paddle", "Tugboat", "Barge", "Zeppelin", "Biplane", "Glider", "Rocket",
  "Comet", "Meteor", "Nebula", "Satellite", "Moonbeam", "Sunbeam", "Rainbow", "Raindrop", "Icicle", "Snowman",
  "Puddle", "Boulder", "Geode", "Fossil", "Nugget", "Trinket", "Bauble", "Doodad", "Gizmo", "Gadget",
  "Widget", "Sprocket", "Cog", "Dynamo", "Beacon", "Buzzer",
];

export const NAMES_PER_ROUND = 3;

// A third number may follow the two words one day ("Deputy Flamingo 12"), if the nation ever outgrows its
// dictionary. Nothing deals one today; a name that carries one is read and shown correctly all the same.
const MAX_NAME_NUMBER = 9999;

const isPlace = (value, list) => Number.isInteger(value) && value >= 0 && value < list.length;

// Whether a value is a name this file can spell: [adjective, noun] or [adjective, noun, number].
export function isNameParts(parts) {
  if (!Array.isArray(parts) || parts.length < 2 || parts.length > 3) return false;
  if (!isPlace(parts[0], NAME_ADJECTIVES) || !isPlace(parts[1], NAME_NOUNS)) return false;
  return parts.length === 2 || (Number.isInteger(parts[2]) && parts[2] >= 1 && parts[2] <= MAX_NAME_NUMBER);
}

// The name as text, or null for anything that is not a name. Callers show their own stand-in for null
// (the passport says "Citizen Putter"). Names are proper names: they read the same in every language, so
// two friends who play in different languages are still talking about the same Flamingo.
export function renderName(parts) {
  if (!isNameParts(parts)) return null;
  const name = `${NAME_ADJECTIVES[parts[0]]} ${NAME_NOUNS[parts[1]]}`;
  return parts.length === 3 ? `${name} ${parts[2]}` : name;
}

function distinctPlaces(rng, size, count) {
  const places = [];
  while (places.length < count) {
    const place = Math.floor(rng() * size);
    if (!places.includes(place)) places.push(place);
  }
  return places;
}

// Three names for this player and this round of the shuffle, with no word used twice among them. The same
// player sees the same three for the same round, so going back and forth is not a slot machine. `seed` is
// whatever identifies the player on this device (the save's device id). A deal is never stored, only the
// name picked from it, so adding words later changes future deals and nobody's name.
export function dealNames(seed, round = 0) {
  const rng = createSeededRng(`${seed || "citizen"}|names|${Math.floor(Number(round)) || 0}`);
  const adjectives = distinctPlaces(rng, NAME_ADJECTIVES.length, NAMES_PER_ROUND);
  const nouns = distinctPlaces(rng, NAME_NOUNS.length, NAMES_PER_ROUND);
  return adjectives.map((adjective, i) => [adjective, nouns[i]]);
}

// The name a new citizen arrives with, before they have asked for any others.
export function startingName(seed) {
  const rng = createSeededRng(`${seed || "citizen"}|names|arrival`);
  return [Math.floor(rng() * NAME_ADJECTIVES.length), Math.floor(rng() * NAME_NOUNS.length)];
}

// A name in a link (a challenge, an invite): "12-340". (Not "12.340": the router would read that as a
// number.) Reading one back checks it like any other name, so a link can only ever introduce somebody this
// file can spell.
export function nameToParam(parts) {
  return isNameParts(parts) ? parts.join("-") : "";
}

export function nameFromParam(text) {
  if (typeof text !== "string" || !/^\d{1,4}(-\d{1,4}){1,2}$/.test(text)) return null;
  const parts = text.split("-").map(Number);
  return isNameParts(parts) ? parts : null;
}
