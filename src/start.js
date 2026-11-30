import { createStart } from "@tanstack/react-start";
import { authMiddleware, base44RequestMiddleware } from "@/lib/auth-middleware";
import { errorCaptureFunctionMiddleware, errorCaptureRequestMiddleware } from "@/lib/error-capture";
import { importMapMiddleware } from "@/lib/import-map-middleware";

// Every server function and server route gets `context.getBase44()`, acting as the visitor.
// Error capture goes first, so it sees what the other middlewares and the handlers throw.
export const startInstance = createStart(() => ({
  // importMapMiddleware writes the three.js import map at the top of <head> for the game engine (src/game).
  requestMiddleware: [errorCaptureRequestMiddleware, base44RequestMiddleware, importMapMiddleware],
  functionMiddleware: [errorCaptureFunctionMiddleware, authMiddleware],
}));
