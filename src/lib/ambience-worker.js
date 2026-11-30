// The nature sounds' worker: makes a loop of src/lib/ambience.js on a background thread, so switching them on, or
// arriving somewhere new, never stops the screen. It sends the samples back, handed over, not copied.
import { renderAmbience } from "@/lib/ambience";

self.onmessage = (event) => {
  const rate = Number(event.data?.rate) || 44100;
  const kind = String(event.data?.kind || "");
  try {
    const samples = renderAmbience(kind, rate);
    self.postMessage({ rate, kind, samples }, [samples.buffer]);
  } catch (error) {
    self.postMessage({ rate, kind, error: String(error?.message || error) });
  }
};
