// hud.js — Saltwind Spar: the fighting HUD (D3: 10 systems, floor 8/10 on the cover).
// Health bars + numbers, round timer, round-win pips P1/P2, special meters P1/P2,
// fighter names, block/combo indicator, round announcement.
import { GOLD, CREAM } from './stage.js';

const BAR_Y = 26;
const BAR_H = 26;

function bar(ctx, x, y, w, h, frac, fill, bg = '#10182E') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (frac > 0) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4, 4);
    ctx.fill();
  }
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = '#10182E';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function drawHUD(ctx, g) {
  const [p1, p2] = g.fighters;
  // Names.
  text(ctx, p1.def.name, 44, 14, 22, CREAM);
  text(ctx, p2.def.name, 1236, 14, 22, CREAM, 'right');
  // Health bars (P1 drains right-to-left visually by anchoring left; P2 mirrors).
  bar(ctx, 40, BAR_Y, 520, BAR_H, p1.hp / 100, p1.def.color);
  bar(ctx, 720, BAR_Y, 520, BAR_H, p2.hp / 100, p2.def.color);
  // Health numbers, INSIDE the bars at the inner end (never over the timer box).
  text(ctx, String(Math.max(0, Math.ceil(p1.hp))), 552, BAR_Y + BAR_H / 2, 24, '#FFFFFF', 'right');
  text(ctx, String(Math.max(0, Math.ceil(p2.hp))), 728, BAR_Y + BAR_H / 2, 24, '#FFFFFF');
  // Round timer, gold box in the middle.
  ctx.fillStyle = '#10182E';
  ctx.beginPath();
  ctx.roundRect(596, 18, 88, 44, 8);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, String(Math.max(0, Math.ceil(g.timer / 60))), 640, 41, 30, GOLD, 'center');
  // Round-win pips under each health bar.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? GOLD : '#10182E';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(56 + i * 26, 70, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = i < p2.roundsWon ? GOLD : '#10182E';
    ctx.beginPath();
    ctx.arc(1224 - i * 26, 70, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Special meters under the health bars.
  bar(ctx, 40, 88, 520, 10, p1.meter / 100, GOLD);
  bar(ctx, 720, 88, 520, 10, p2.meter / 100, GOLD);
  text(ctx, 'METER', 44, 112, 13, CREAM);
  text(ctx, 'METER', 1236, 112, 13, CREAM, 'right');
  // "MAX" tag when a meter is full.
  if (p1.meter >= 100) text(ctx, 'MAX!', 566, 112, 15, GOLD);
  if (p2.meter >= 100) text(ctx, 'MAX!', 714, 112, 15, GOLD, 'right');
  // Combo indicator (block/combo system): shown while a combo is live.
  for (const f of g.fighters) {
    if (f.combo >= 2 && f.comboT > 0) {
      const left = f === p1;
      text(ctx, `${f.combo} HITS!`, left ? 120 : 1160, 160, 26, GOLD, left ? 'left' : 'right');
    }
    if (f.blocking && f.state === 'block') {
      const left = f === p1;
      text(ctx, 'BLOCK', left ? 120 : 1160, 190, 16, CREAM, left ? 'left' : 'right');
    }
  }
}

/** Center announcement: ROUND 1 / FIGHT! / K.O. / TIME UP / winner line. */
export function drawAnnouncement(ctx, g) {
  if (!g.announce) return;
  const a = g.announce;
  ctx.save();
  ctx.globalAlpha = a.alpha ?? 1;
  const size = a.big ? 92 : 64;
  const y = a.big ? 200 : 300; // big banners sit above the fighters' heads, never over them
  text(ctx, a.text, 640, y, size, a.color ?? GOLD, 'center', 900);
  if (a.sub) text(ctx, a.sub, 640, y + 62, 26, CREAM, 'center');
  ctx.restore();
}

/** Full-screen menu: title, mode choice, controls. */
export function drawMenu(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,24,46,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'SALTWIND SPAR', 640, 190, 84, GOLD, 'center', 900);
  text(ctx, 'Two fighters. Three moves. Best of three rounds.', 640, 260, 26, CREAM, 'center');
  text(ctx, 'MARA  vs  JAKA', 640, 320, 34, '#FFFFFF', 'center');
  text(ctx, 'ENTER — 2 players      1 — vs CPU', 640, 400, 26, GOLD, 'center');
  text(ctx, 'P1: A/D move · W jump · S block · F jab · G kick · H special', 640, 470, 20, CREAM, 'center');
  text(ctx, 'P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', 640, 505, 20, CREAM, 'center');
  text(ctx, 'R — rematch after a match ends', 640, 550, 20, CREAM, 'center');
  ctx.restore();
}

/** Winner screen: the victor's name big, loser down, rematch hint. */
export function drawMatchEnd(ctx, g) {
  const w = g.fighters.find((f) => f.win);
  ctx.save();
  ctx.fillStyle = 'rgba(16,24,46,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  // Text block sits above the fighters' heads (heads start ~y=285) so the
  // winner is never covered by her own victory line (L4 QC).
  text(ctx, `${w.def.name} WINS`, 640, 150, 84, GOLD, 'center', 900);
  text(ctx, `Rounds ${Math.max(w.roundsWon, 1)} – ${g.fighters.find((f) => !f.win).roundsWon}`, 640, 215, 28, CREAM, 'center');
  text(ctx, 'Press R for a rematch', 640, 260, 24, '#FFFFFF', 'center');
  ctx.restore();
}
