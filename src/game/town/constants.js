// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
import { LINEUP_BAND, LINEUP_GAP } from "../lineup";

// Where the applicants line up while the player chooses a citizen, and how far apart (src/game/lineup.js).
export const APPLICANT_Z = 6.8;
export const APPLICANT_GAP = LINEUP_GAP;
// Metres from an applicant's feet to the top of the name tag over their head.
export const APPLICANT_BAND = LINEUP_BAND;
