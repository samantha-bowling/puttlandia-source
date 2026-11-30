// "Put it out" on a keepsake's hand-over (m5 5.11): the garden opens straight into Arrange when it next loads, if that
// is within a minute (a player who went elsewhere instead is not surprised by Arrange later). In memory only.
const WITHIN_MS = 60000;
let askedAt = 0;
export const askArrange = (now = Date.now()) => {
  askedAt = now;
};
export const takeArrange = (now = Date.now()) => {
  const fresh = askedAt > 0 && now - askedAt <= WITHIN_MS;
  askedAt = 0;
  return fresh;
};
