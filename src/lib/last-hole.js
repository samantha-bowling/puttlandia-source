// The hole this visit last played: what a letter to the Ministry about "that hole" is about. Kept in memory only,
// never on the device: a letter written after a reload simply carries no layout.
let last = null;

export function rememberLastHole(hole) {
  last = hole;
}

export function lastHole() {
  return last;
}

// "Chrome 131 on Android": what kind of browser, and nothing that tells one person from another.
export function browserName(agent = "") {
  const text = String(agent);
  const found = /(Edg|OPR|SamsungBrowser|Firefox|CriOS|Chrome)\/(\d+)/.exec(text) || /Version\/(\d+).*(Safari)/.exec(text);
  const NAMES = { Edg: "Edge", OPR: "Opera", SamsungBrowser: "Samsung", CriOS: "Chrome" };
  const [name, version] = !found ? ["Unknown", ""] : found[2] === "Safari" ? ["Safari", found[1]] : [NAMES[found[1]] || found[1], found[2]];
  const os = /Android/.test(text) ? "Android" : /iPhone|iPad|iPod/.test(text) ? "iOS" : /Windows/.test(text) ? "Windows" : /Mac OS X/.test(text) ? "Mac" : /Linux/.test(text) ? "Linux" : "";
  return `${name}${version ? ` ${version}` : ""}${os ? ` on ${os}` : ""}`;
}
