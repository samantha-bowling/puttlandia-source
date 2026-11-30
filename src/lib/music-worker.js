// The music worker: makes the music loop (src/lib/music.js) on a background thread, so turning the music on never
// stops the screen. It is asked once per sample rate and sends the samples back, handed over, not copied.
import { renderLoop } from "@/lib/music";

self.onmessage = (event) => {
  const rate = Number(event.data?.rate) || 44100;
  try {
    const samples = renderLoop(rate);
    self.postMessage({ rate, samples }, [samples.buffer]);
  } catch (error) {
    self.postMessage({ rate, error: String(error?.message || error) });
  }
};
