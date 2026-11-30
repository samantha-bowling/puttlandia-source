// The ace postcard: the picture taken at the height of the parade, framed as a postcard, sent by the phone's
// own share sheet with the hole's challenge link (one stroke to beat). Browser only. Nothing here touches the
// network: the picture never leaves the device unless the player shares it themselves.

const W = 1080;
const H = 1350;
const PAD = 44;
export const POSTCARD_PICTURE = (1080 - 44 * 2) / 800;
const INK = "#1F1B4D";
const DIM = "#5A5680";
const POP = "#F0527A";
const GOLD = "#FFC533";
const GOLD_LIP = "#D99700";
const BUTTER = "#FFE9A8";
const PAPER = "#FFF8E7";

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    image.src = url;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Lines of `text` no wider than `width`, at the context's current font.
function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts?.load("700 64px DynaPuff"),
      document.fonts?.load("800 30px 'Atkinson Hyperlegible Next'"),
      document.fonts?.load("500 36px 'Atkinson Hyperlegible Next'"),
    ]);
  } catch {
    // The card is still drawn, in whatever face the browser has.
  }
}

// words = { greeting, message, signature, stampWord, stampLine, postage? }: postage "house" puts a cottage on the
// stamp (the garden's postcards) instead of the crown.
// The picture's frame is POSTCARD_PICTURE wide over high: a picture taken for a postcard is best cropped to it.
export async function composePostcard(photo, words) {
  await fontsReady();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // The picture, cropped to fill its frame.
  const frame = { x: PAD, y: PAD, w: W - PAD * 2, h: 800 };
  ctx.save();
  roundRect(ctx, frame.x, frame.y, frame.w, frame.h, 18);
  ctx.clip();
  ctx.fillStyle = "#CFE6FF";
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
  if (photo) {
    try {
      const image = await loadImage(photo);
      const scale = Math.max(frame.w / image.width, frame.h / image.height);
      const dw = image.width * scale;
      const dh = image.height * scale;
      ctx.drawImage(image, frame.x + (frame.w - dw) / 2, frame.y + (frame.h - dh) / 2, dw, dh);
    } catch {
      // No picture: the frame stays sky blue.
    }
  }
  ctx.restore();

  // The Ministry's stamp on the corner of the picture.
  const cx = frame.x + frame.w - 130;
  const cy = frame.y + 130;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-11 * Math.PI) / 180);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = POP;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = POP;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // A long word (CHAMPION) is set smaller, to sit inside the ring.
  let size = 72;
  ctx.font = `700 ${size}px DynaPuff, system-ui, sans-serif`;
  while (size > 24 && ctx.measureText(words.stampWord).width > 150) {
    size -= 4;
    ctx.font = `700 ${size}px DynaPuff, system-ui, sans-serif`;
  }
  ctx.fillText(words.stampWord, 0, 6);
  ctx.restore();

  // The writing side.
  const top = frame.y + frame.h + 54;
  const postage = { w: 168, h: 200, x: W - PAD - 168, y: top - 8 };
  const textWidth = postage.x - PAD - 32;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  ctx.font = "700 64px DynaPuff, system-ui, sans-serif";
  let y = top + 52;
  for (const line of wrap(ctx, words.greeting, textWidth).slice(0, 2)) {
    ctx.fillText(line, PAD, y);
    y += 70;
  }
  ctx.fillStyle = DIM;
  ctx.font = "500 36px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
  y += 4;
  for (const line of wrap(ctx, words.message, textWidth).slice(0, 4)) {
    ctx.fillText(line, PAD, y);
    y += 48;
  }
  if (words.signature) {
    ctx.fillStyle = INK;
    ctx.font = "800 30px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
    ctx.fillText(String(words.signature).toUpperCase(), PAD, Math.min(H - PAD, y + 26));
  }

  // The postage stamp: a crown, and the score to beat.
  ctx.fillStyle = BUTTER;
  ctx.fillRect(postage.x, postage.y, postage.w, postage.h);
  ctx.setLineDash([12, 9]);
  ctx.strokeStyle = POP;
  ctx.lineWidth = 4;
  ctx.strokeRect(postage.x + 2, postage.y + 2, postage.w - 4, postage.h - 4);
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(postage.x + postage.w / 2 - 50, postage.y + 40);
  ctx.beginPath();
  if (words.postage === "house") {
    // A cottage, for the garden's postcards: a roof, walls, a door.
    ctx.moveTo(4, 44);
    ctx.lineTo(50, 4);
    ctx.lineTo(96, 44);
    ctx.lineTo(86, 44);
    ctx.lineTo(86, 84);
    ctx.lineTo(14, 84);
    ctx.lineTo(14, 44);
  } else {
    ctx.moveTo(4, 70);
    ctx.lineTo(4, 22);
    ctx.lineTo(28, 46);
    ctx.lineTo(50, 6);
    ctx.lineTo(72, 46);
    ctx.lineTo(96, 22);
    ctx.lineTo(96, 70);
  }
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = GOLD_LIP;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.stroke();
  if (words.postage === "house") {
    ctx.fillStyle = INK;
    ctx.fillRect(40, 56, 20, 28);
  }
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  // A long line (PUTTINGTON) is set smaller, to stay inside the stamp.
  const stampLine = String(words.stampLine).toUpperCase();
  let lineSize = 26;
  ctx.font = `800 ${lineSize}px 'Atkinson Hyperlegible Next', system-ui, sans-serif`;
  while (lineSize > 14 && ctx.measureText(stampLine).width > postage.w - 24) {
    lineSize -= 2;
    ctx.font = `800 ${lineSize}px 'Atkinson Hyperlegible Next', system-ui, sans-serif`;
  }
  ctx.fillText(stampLine, postage.x + postage.w / 2, postage.y + postage.h - 30);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9));
}

// Send the postcard. Returns "shared", "cancelled", "saved" (no share sheet for pictures here: the picture
// was downloaded and the link copied) or "failed".
export async function sendPostcard(card, { title, text, url, filename = "puttlandia-ace.jpg" }) {
  const file = card ? new File([card], filename, { type: "image/jpeg" }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text: `${text} ${url}` });
      return "shared";
    }
  } catch (err) {
    return err?.name === "AbortError" ? "cancelled" : "failed";
  }
  try {
    if (card) {
      const href = URL.createObjectURL(card);
      const link = document.createElement("a");
      link.href = href;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 4000);
    }
    await navigator.clipboard?.writeText(url);
    return "saved";
  } catch {
    return "failed";
  }
}
