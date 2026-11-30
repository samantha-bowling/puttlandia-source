import { createMiddleware } from "@tanstack/react-start";
import * as startServer from "@tanstack/react-start/server";
import { IMPORT_MAP } from "@/game/cdn";
import { VISITOR_SCRIPT } from "@/lib/visitor";

// Puts the three.js import map at the very top of <head> on every HTML page.
//
// Why here and not in __root.jsx: an import map only applies to modules requested AFTER it. React hoists
// <link rel="modulepreload"> (and stylesheets, meta, title) above anything else a route renders in <head>,
// so an import map rendered as JSX always lands below the app's own module preloads. Browsers that do not
// support late import maps (Safari before 18.4, Chrome before 133) then ignore it, and Polyfork's CDN
// modules, which import "three" by bare specifier, fail to resolve. Writing it into the HTML stream right
// after <head> guarantees the order in every browser.
const IMPORT_MAP_TAG = `<script type="importmap">${JSON.stringify(IMPORT_MAP)}</script>`;
// Then the new-or-returning mark (src/lib/visitor.js), which has to run before the menu is drawn.
const HEAD_TAGS = IMPORT_MAP_TAG + VISITOR_SCRIPT;
const HEAD_OPEN = /<head[^>]*>/i;
// React writes <!DOCTYPE html><html …><head> in the first chunk; stop looking well before a page could have
// streamed anything else.
const SEARCH_LIMIT = 4096;

function injectIntoHead(body) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffered = "";
  let done = false;
  return body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        if (done) {
          controller.enqueue(chunk);
          return;
        }
        buffered += decoder.decode(chunk, { stream: true });
        const match = HEAD_OPEN.exec(buffered);
        if (match) {
          const at = match.index + match[0].length;
          controller.enqueue(encoder.encode(buffered.slice(0, at) + HEAD_TAGS + buffered.slice(at)));
          buffered = "";
          done = true;
        } else if (buffered.length > SEARCH_LIMIT) {
          controller.enqueue(encoder.encode(buffered));
          buffered = "";
          done = true;
        }
      },
      flush(controller) {
        const rest = buffered + decoder.decode();
        if (rest) controller.enqueue(encoder.encode(rest));
      },
    }),
  );
}

export const importMapMiddleware = createMiddleware({ type: "request" }).server(async ({ next }) => {
  const result = await next();
  const response = result?.response;
  const contentType = response?.headers?.get("content-type") || "";
  if (!response?.body || !contentType.includes("text/html")) return result;

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  const rewritten = new Response(injectIntoHead(response.body), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  // TanStack Start ties the SSR stream's lifetime to the Response it created, and aborts that stream when a
  // middleware swaps in an unrelated body. This tells it the new body is the same stream, passed through.
  // (Start versions without this helper do not track body ownership, and need nothing.)
  const transfer = startServer.transferResponseBodyOwnership;
  return { ...result, response: transfer ? transfer(response, rewritten) : rewritten };
});
