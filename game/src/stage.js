// stage.js — Saltwind Spar: the blue-hour fish market.
// Three depth layers: sky + moon + lanterns / kiosk roofs + crowd / sand floor.
// Palette is the locked 5 from brief.md; the sky gradient is a tint of the night blue
// (#1B2A52 -> #2A4066, lightened toward cream) — a tint, not a new hue.
import { GROUND_Y } from './fighters.js';

export const SKY_TOP = '#1B2A52';
export const SKY_HORIZON = '#2A4066';
export const GOLD = '#F5B942';
export const CREAM = '#F2E6C9';

const LANTERNS = [
  { x: 150, y: 96, r: 16 },
  { x: 330, y: 70, r: 20 },
  { x: 560, y: 104, r: 15 },
  { x: 780, y: 76, r: 19 },
  { x: 1010, y: 100, r: 16 },
];

/** The whole stage, drawn back to front. `t` is a frame counter (lantern sway). */
export function drawStage(ctx, t) {
  // Layer 1 — sky gradient + moon.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_HORIZON);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, GROUND_Y);
  // Moon, right side, clear of the HUD and of the BLOCK/combo labels
  // (below y 240), cream with a soft glow.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(1150, 290, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(1150, 290, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A few fixed stars.
  ctx.fillStyle = CREAM;
  for (const [sx, sy, sr] of [[90, 60, 2], [420, 44, 2.5], [700, 52, 2], [980, 46, 2.5], [1220, 150, 2]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Seagulls in the upper sky (L4 repair P2-2: the top third was empty).
  // Fixed positions, clear of the HUD (ends y 125) and of the combo/BLOCK
  // labels (x 140-235 and x 1060-1135, y 150-210).
  ctx.strokeStyle = 'rgba(10,18,40,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [bx, by, bs] of [[300, 175, 1], [950, 150, 0.8], [700, 215, 0.7]]) {
    ctx.beginPath();
    ctx.moveTo(bx - 14 * bs, by);
    ctx.quadraticCurveTo(bx - 5 * bs, by - 8 * bs, bx, by);
    ctx.quadraticCurveTo(bx + 5 * bs, by - 8 * bs, bx + 14 * bs, by);
    ctx.stroke();
  }

  // Lanterns: gold orbs on strings, swaying gently.
  for (const L of LANTERNS) {
    const sway = Math.sin(t * 0.02 + L.x) * 4;
    ctx.strokeStyle = '#0E1830';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L.x, 0);
    ctx.lineTo(L.x + sway, L.y - L.r);
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(L.x + sway, L.y, L.r + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(L.x + sway, L.y, L.r, 0, Math.PI * 2);
    ctx.fill();
    // Thin night-blue rim + a short tassel below, so the orb reads as a lantern.
    ctx.strokeStyle = '#1B2A52';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(L.x + sway, L.y + L.r);
    ctx.lineTo(L.x + sway, L.y + L.r + 10);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(L.x + sway, L.y + L.r + 13, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Layer 2 — kiosks left and right (dark stalls, gold outline, striped awnings).
  drawKiosk(ctx, 0, 430, 210);
  drawKiosk(ctx, 1070, 430, 210);

  // Crowd: three small spectator silhouettes between the kiosks and the fight.
  drawSpectator(ctx, 250, GROUND_Y, '#10182E', 0.62);
  drawSpectator(ctx, 1020, GROUND_Y, '#10182E', 0.58);
  drawSpectator(ctx, 1085, GROUND_Y, '#10182E', 0.66);

  // Layer 3 — sand floor.
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, GROUND_Y, 1280, 120);
  // Plank seams, faint navy.
  ctx.strokeStyle = 'rgba(27,42,82,0.14)';
  ctx.lineWidth = 2;
  for (const y of [630, 662, 694]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }
  // A low rope barrier at the back of the floor, marking the ring.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(60, GROUND_Y - 2);
  ctx.lineTo(1220, GROUND_Y - 2);
  ctx.stroke();
}

function drawKiosk(ctx, x, y, w) {
  // Stall body: night-blue with a gold outline so it reads against the sky.
  ctx.fillStyle = '#16223F';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, GROUND_Y - y, 8);
  ctx.fill();
  ctx.stroke();
  // Striped awning: alternating gold and cream.
  const stripes = 7;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? GOLD : CREAM;
    ctx.fillRect(x + i * sw, y - 34, sw, 34);
  }
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y - 34, w, 34);
  // Goods on the counter: little fish crates (cream boxes + gold dots).
  for (let i = 0; i < 3; i++) {
    const gx = x + 24 + i * 62;
    ctx.fillStyle = CREAM;
    ctx.fillRect(gx, y + 26, 44, 22);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(gx + 22, y + 37, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpectator(ctx, x, y, color, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  // Head, torso, legs — a small dark silhouette watching the fight.
  ctx.beginPath();
  ctx.arc(0, -118, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-20, -102, 40, 62, 10);
  ctx.fill();
  ctx.fillRect(-18, -42, 14, 42);
  ctx.fillRect(4, -42, 14, 42);
  ctx.restore();
}
