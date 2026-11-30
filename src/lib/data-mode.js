// Where a player's data lives. One switch, read by src/lib/player-session.js and the screens.
//
//   "account"      Normal. Progress is on the device and, for a signed-in player, mirrored to their
//                  Base44 account, which brings it to their other devices. The account is private: no
//                  player reads another's records. Challenges and built holes travel in links.
//   "winding-down" On the way to "device". Nothing new is written to the account, but a signed-in player's
//                  account is still read once and merged into the device, so nobody whose browser was
//                  cleared loses their passport. Leave it on for a few weeks, and say so in the game.
//   "device"       No accounts and no database. Every player's data stays in their own browser; the
//                  passport file and transfer link are how it moves. Sign-in is hidden. The rest of the
//                  game, including challenges and built holes by link, is unchanged.
//
// See docs/player-data.md, "Fallback: everything on the device", before changing it. Plans for friends,
// a hole gallery and boards are in planning doc future-auth-plans.
export const DATA_MODE = "account";

export const readsAccount = () => DATA_MODE !== "device";
export const writesAccount = () => DATA_MODE === "account";
