// Squeezing a small piece of JSON into text that fits in a link, and back. Used for passports
// (src/lib/passport-file.js) and for holes citizens build (src/lib/holes.js). What comes back is untrusted:
// callers check it like anything else that arrives from outside.

const canSqueeze = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

function toBase64Url(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  const plain = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(plain.length);
  for (let i = 0; i < plain.length; i++) bytes[i] = plain.charCodeAt(i);
  return bytes;
}

// `value` as link-safe text, or null when it would be longer than `max` characters (or the browser cannot
// compress).
export async function toLinkCode(value, max) {
  if (!canSqueeze()) return null;
  const stream = new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const code = toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
  return code.length <= max ? code : null;
}

// The JSON a link code holds, or null for anything that is not one.
export async function fromLinkCode(code, max) {
  if (!canSqueeze() || typeof code !== "string" || !code || code.length > max || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const stream = new Blob([fromBase64Url(code)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    // Read a piece at a time and stop at the limit, so a code made to swell is never unpacked whole (review G6).
    const limit = max * 20;
    const reader = stream.getReader();
    const pieces = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        reader.cancel().catch(() => {});
        return null;
      }
      pieces.push(value);
    }
    const text = new TextDecoder().decode(await new Blob(pieces).arrayBuffer());
    if (text.length > limit) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}
