// How a ball's skin is drawn onto its texture: the engine's ball (src/game/engine.js) and the shop's turning ball
// (src/components/game/LiveBall.jsx) draw it with this one function, so a ball looks the same everywhere.
import { TAU } from "./hole/util";

// The colours of a championship ball's band, round the ball: brushed silver, polished gold, and one that
// shifts colour as the ball rolls.
const FINISH_BANDS = {
  silver: ["#F1F3F6", "#A9B1BD", "#E3E7EC", "#A9B1BD", "#F1F3F6"],
  gold: ["#FFE9A8", "#FFC533", "#D99700", "#FFC533", "#FFE9A8"],
  holo: ["#F9A8D4", "#FDE68A", "#A7F3D0", "#93C5FD", "#C4B5FD", "#F9A8D4"],
};

// Draws the skin into a canvas 2D context w by h (the engine uses 256 by 128, wrapped round a sphere).
export function drawBallSkin(ctx, w, h, skin) {
  const primary = skin.color || "#ffffff";
  const secondary = skin.emissive || "#e2e8f0";
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = secondary;
  if (skin.pattern === "stripe") {
    for (let i = 0; i < 4; i++) ctx.fillRect(i * (w / 4), 0, w / 8, h);
  } else if (skin.pattern === "dots") {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        ctx.beginPath();
        ctx.arc((col + (row % 2) * 0.5 + 0.25) * (w / 6), (row + 0.5) * (h / 3), 11, 0, TAU);
        ctx.fill();
      }
    }
  } else if (skin.pattern === "checkered") {
    const cell = w / 8;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 8; col++) if ((row + col) % 2 === 0) ctx.fillRect(col * cell, row * cell, cell, cell);
    }
  } else if (skin.pattern === "swirl") {
    // Candy twists: diagonal bands right round the ball.
    ctx.save();
    ctx.beginPath();
    for (let i = -4; i < 12; i++) {
      const x = i * (w / 8);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w / 16, 0);
      ctx.lineTo(x + w / 16 + h, h);
      ctx.lineTo(x + h, h);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  } else if (skin.pattern === "sails") {
    // Four panels each way round, like sails (or a beach ball).
    for (let i = 0; i < 8; i += 2) ctx.fillRect(i * (w / 8), 0, w / 8, h);
  } else if (skin.pattern === "chevron") {
    ctx.lineWidth = h / 12;
    ctx.strokeStyle = secondary;
    for (let row = 0; row < 4; row++) {
      const y = (row + 0.5) * (h / 4);
      ctx.beginPath();
      for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, y + ((x / (w / 12)) % 2 === 0 ? -h / 16 : h / 16));
      ctx.stroke();
    }
  } else if (skin.pattern === "moon") {
    // Craters and cow spots: the same few, so the ball looks the same every time.
    const spots = [
      [0.12, 0.3, 14],
      [0.3, 0.7, 20],
      [0.52, 0.25, 11],
      [0.68, 0.62, 16],
      [0.86, 0.35, 12],
      [0.94, 0.8, 9],
    ];
    spots.forEach(([x, y, r], i) => {
      ctx.fillStyle = i % 2 === 0 ? secondary : "#B8B4CF";
      ctx.beginPath();
      ctx.arc(x * w, y * h, r, 0, TAU);
      ctx.fill();
    });
  } else if (skin.pattern === "metallic") {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.45, primary);
    grad.addColorStop(1, secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Dimples.
    ctx.globalAlpha = 0.55;
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 12; col++) {
        ctx.beginPath();
        ctx.arc((col + (row % 2) * 0.5 + 0.25) * (w / 12), (row + 0.5) * (h / 6), 4, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  // A championship ball wears its finish as a band round the middle: silver for par, gold for a birdie,
  // holographic for an eagle.
  if (skin.finish && FINISH_BANDS[skin.finish]) {
    const band = ctx.createLinearGradient(0, 0, w, 0);
    FINISH_BANDS[skin.finish].forEach((colour, i, all) => band.addColorStop(i / (all.length - 1), colour));
    ctx.fillStyle = band;
    ctx.fillRect(0, h * 0.42, w, h * 0.16);
  }
}
