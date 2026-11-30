// The story-roles contract: the people the story needs in each province, and the people each district has, in
// one shared vocabulary, beside the story-places contract (src/lib/story-places.js, docs/province-residents.md).
// PURE DATA plus small readers. No three.js, no React.
//
// Places and people have different owners: the district says who lives there and what role each fills
// (`role`, and `building` for a keeper, on each of its `residents`), the people registry resolves who they are,
// and this file says what every district must offer and what the story asks for.
//   ROLE_KINDS       the kinds of role, defined once
//   ROLE_TEMPERAMENTS  how each role leans when its temperament is dealt
//   BASELINE_ROLES   what every district has: a keeper per business, plus these counts
//   PENDING_ANCHORS  districts whose people are still to be written, exempt from the baseline until they are.
//                    TEMPORARY: the list only shrinks (tests/story-roles.test.js)
//   STORY_CASTING    what the story needs, by province: a role, or a named anchor by id. APPEND ONLY.

export const ROLE_KINDS = {
  keeper: "Keeps a business, at its door",
  greeter: "Meets newcomers at the gathering place: a chapter's Arrive beat",
  custodian: "Keeps the province's custom, by its landmark or where its custom happens: a chapter's Custom beat",
  local: "Anyone else; the Trouble beat casts from these",
  delegate: "The province's voice at the Legation. Never in the district: supplied with the province's pack",
};

// Temperament (docs/social-web.md, 3.3): the five kinds, and the odds anyone is dealt each, out of 100. Never
// shown as a label; src/people/web.js deals them.
export const TEMPERAMENT_WEIGHTS = { sunny: 30, proper: 20, shy: 20, prickly: 15, mischief: 15 };

// How a generated local's role leans (docs/social-web.md, 3.3a). FROZEN, with the weights above, once anyone has been
// dealt: a temperament is for life, and tests/fixtures/web-golden.json holds everyone to theirs.
export const ROLE_TEMPERAMENTS = {
  greeter: { sunny: 50, proper: 0, shy: 10, prickly: 10, mischief: 30 },
  custodian: { sunny: 10, proper: 50, shy: 30, prickly: 5, mischief: 5 },
  keeper: { sunny: 45, proper: 35, shy: 10, prickly: 5, mischief: 5 },
  local: TEMPERAMENT_WEIGHTS,
};

// The roles a district's residents may fill (the delegate lives at the Legation).
export const DISTRICT_ROLES = ["keeper", "greeter", "custodian", "local"];

// Beyond one keeper per business: how many of each every district has, at least.
export const BASELINE_ROLES = { greeter: 1, custodian: 1, local: 2 };

// Districts whose people are still to be written. Until then they are checked only for what they have (every
// role valid, every keeper linked), not for the baseline. Empty: the founding four's anchors are written
// (docs/founding-casts.md).
export const PENDING_ANCHORS = {};

// What the story needs. APPEND ONLY: { id, province, role } or { id, province, anchor } (a resident id), plus
// `for` (the story that asked). Empty until a volume names its people.
export const STORY_CASTING = [];

// A district's businesses: its buildings with a sign.
export function businessesOf(district) {
  return district.buildings.filter((building) => building.label);
}

// Who fills which role: [{ id, role, building, story }], in the district's `residents` order.
export function rolesFor(district) {
  if (!district) return [];
  return district.residents.map((resident) => ({ id: resident.id, role: resident.role || null, building: resident.building || null, story: [...(resident.story || [])] }));
}

// The residents who meet a need: the named anchor, or everyone in the role.
export function castFor(district, need) {
  const roles = rolesFor(district);
  if (need.anchor) return roles.filter((entry) => entry.id === need.anchor);
  return roles.filter((entry) => entry.role === need.role && (!need.building || entry.building === need.building));
}

// Every way a district's people break the contract's rules on what they have: [] when fine.
export function roleProblems(district) {
  const problems = [];
  const residents = new Set(district.residents.map((r) => r.id));
  const businesses = new Map(businessesOf(district).map((b) => [b.id, b]));
  for (const entry of rolesFor(district)) {
    if (!DISTRICT_ROLES.includes(entry.role)) problems.push(`${district.id}: ${entry.id} has no district role (${entry.role})`);
    if (entry.role === "keeper" && !businesses.has(entry.building)) problems.push(`${district.id}: keeper ${entry.id} keeps no business (${entry.building})`);
    if (entry.role !== "keeper" && entry.building) problems.push(`${district.id}: ${entry.id} is not a keeper but has a building`);
  }
  for (const building of businesses.values()) {
    const keepers = castFor(district, { role: "keeper", building: building.id });
    if (keepers.length > 1) problems.push(`${district.id}: ${building.id} has ${keepers.length} keepers`);
    if (building.keeper && !residents.has(building.keeper)) problems.push(`${district.id}: ${building.id}'s keeper ${building.keeper} is not a resident`);
    if (building.keeper && keepers[0]?.id !== building.keeper) problems.push(`${district.id}: ${building.id}'s keeper ${building.keeper} does not keep it`);
  }
  return problems;
}

// Every way a district falls short of the baseline: [] when it meets it.
export function baselineProblems(district) {
  const problems = roleProblems(district);
  for (const building of businessesOf(district)) {
    if (!castFor(district, { role: "keeper", building: building.id }).length) problems.push(`${district.id}: ${building.id} has no keeper`);
  }
  for (const [role, least] of Object.entries(BASELINE_ROLES)) {
    const count = castFor(district, { role }).length;
    if (count < least) problems.push(`${district.id}: ${count} ${role} (needs ${least})`);
  }
  return problems;
}