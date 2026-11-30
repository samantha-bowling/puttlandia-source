// The fanfare worker: makes the hole's own music (src/lib/fanfare.js) on a background thread, so a ball rolling toward
// the cup never waits on it. Asked once per kind, it sends each back as it is made, handed over, not copied.
import { renderFanfare } from "@/lib/fanfare";

self.onmessage = (event) => {
  const rate = Number(event.data?.rate) || 44100;
  const kind = String(event.data?.kind || "");
  try {
    const samples = renderFanfare(kind, rate);
    self.postMessage({ rate, kind, samples }, [samples.buffer]);
  } catch (error) {
    self.postMessage({ rate, kind, error: String(error?.message || error) });
  }
};
