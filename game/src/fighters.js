// fighters.js — Saltwind Spar: fighter state + flat-vector drawing.
// One fighter is ~290px tall on the 720px frame (~40%, konsep.md §6b). All drawing
// happens in local space, origin at the feet, facing +x; the caller flips with scale().
import { moveOf } from './moves.js';

export const GROUND_Y = 600;
export const FIGHTER_H = 290;

/** A live fighter. `def` is one of FIGHTER_DEFS; `x` is the feet position. */
export function makeFighter(def, x, facing) {
  return {
    def, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: 100, meter: 0, roundsWon: 0,
    state: 'idle', stateT: 0, attack: null, attackT: 0, hasHit: false,
    blocking: false, onGround: true, flash: 0, combo: 0, comboT: 0,
    walkPhase: 0, ko: false, win: false,
  };
}

function line(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function rrect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/**
 * Draw one fighter. `pose` is one of: idle, walk, jump, block, jab, kick, special,
 * hit, ko, win. `t` is the pose's frame counter (for idle bob / walk cycle).
 */
export function drawFighter(ctx, f) {
  const d = f.def;
  const pose = f.ko ? 'ko' : f.state === 'attack' ? f.attack : f.state;

  // Ground shadow, drawn at the floor (not at the fighter): when the fighter
  // jumps, the shadow stays on the ground and shrinks/fades with height.
  const height = Math.max(0, GROUND_Y - f.y);
  const shScale = Math.max(0.45, 1 - height / 450);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${(0.18 * shScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 2, 64 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  if (pose === 'ko') {
    drawKo(ctx, d);
    ctx.restore();
    return;
  }

  const bob = pose === 'idle' ? Math.sin(f.stateT * 0.08) * 3 : 0;
  const crouch = pose === 'block' ? 12 : 0;
  const lean = pose === 'hit' ? -0.16 : pose === 'kick' ? -0.08 : pose === 'win' ? 0.06 : 0;
  ctx.translate(0, crouch);
  ctx.rotate(lean);
  ctx.translate(0, bob);

  const P = d.dark; // pants
  const J = d.color; // jacket
  const S = d.skin; // skin
  const G = '#F5B942'; // gold trim + gloves

  // Legs (hip at 0,-150; feet at y 0) — thickened in L4 QC (hero area 3.5% -> >=4%).
  if (pose === 'jump') {
    line(ctx, 0, -150, -28, -70, 26, P);
    line(ctx, 0, -150, 34, -80, 26, P);
    line(ctx, -28, -70, -18, -38, 24, P);
    line(ctx, 34, -80, 44, -46, 24, P);
  } else if (pose === 'kick') {
    line(ctx, 0, -150, -24, 0, 26, P); // planted back leg
    line(ctx, 0, -150, 118, -196, 26, P); // extended front leg
    circle(ctx, 122, -198, 16, G); // kicking foot (gold shoe)
  } else {
    const step = pose === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    line(ctx, 0, -150, -26 + step * 0.4, 0, 26, P);
    line(ctx, 0, -150, 30 - step * 0.4, 0, 26, P);
  }

  // Torso: jacket + belt.
  rrect(ctx, -35, -252, 70, 104, 12, J);
  rrect(ctx, -35, -158, 70, 14, 4, G);
  // Jacket trim: a diagonal sash in gold.
  line(ctx, -33, -246, 31, -160, 6, G);

  // Head: skin circle + headband/scarf in fighter color.
  circle(ctx, 8, -286, 27, S);
  // Face: one dark eye + a determined brow.
  circle(ctx, 20, -290, 3.5, '#1B2A52');
  line(ctx, 14, -298, 26, -296, 3, '#1B2A52');
  // Headband with trailing ribbons (Jaka) / scarf (Mara): same device, fighter color.
  rrect(ctx, -20, -308, 56, 11, 5, d.color);
  const flutter = Math.sin(f.stateT * 0.12) * 6;
  line(ctx, -18, -301, -52, -292 + flutter, 7, d.color);
  line(ctx, -18, -298, -46, -282 + flutter, 5, d.color);

  // Arms by pose.
  if (pose === 'jab') {
    // Back arm guards; front arm extended.
    line(ctx, -6, -238, -30, -204, 20, J);
    circle(ctx, -32, -202, 14, G);
    line(ctx, 8, -238, 96, -232, 20, J);
    circle(ctx, 100, -232, 16, G);
  } else if (pose === 'special') {
    // Both arms forward, hands together; the bolt leaves from the hands.
    line(ctx, -6, -238, 40, -252, 20, J);
    line(ctx, 8, -238, 52, -224, 20, J);
    circle(ctx, 46, -250, 14, G);
    circle(ctx, 58, -222, 14, G);
    circle(ctx, 78, -236, 20, d.color);
    circle(ctx, 78, -236, 10, '#FFFFFF');
  } else if (pose === 'block') {
    // Both forearms vertical in front of the face.
    line(ctx, -6, -238, 34, -258, 20, J);
    line(ctx, 8, -238, 44, -226, 20, J);
    circle(ctx, 36, -262, 14, G);
    circle(ctx, 46, -222, 14, G);
  } else if (pose === 'hit') {
    line(ctx, -6, -238, -34, -262, 20, J);
    line(ctx, 8, -238, 30, -276, 20, J);
    circle(ctx, -38, -264, 14, G);
    circle(ctx, 32, -280, 14, G);
  } else if (pose === 'win') {
    line(ctx, -6, -238, -30, -204, 20, J);
    circle(ctx, -32, -202, 14, G);
    line(ctx, 8, -238, 34, -300, 20, J); // raised fist
    circle(ctx, 36, -306, 16, G);
  } else if (pose === 'jump') {
    line(ctx, -6, -238, -28, -268, 20, J);
    line(ctx, 8, -238, 30, -272, 20, J);
    circle(ctx, -30, -272, 14, G);
    circle(ctx, 32, -276, 14, G);
  } else {
    // idle / walk guard.
    const sway = pose === 'walk' ? Math.sin(f.walkPhase) * 5 : 0;
    line(ctx, -6, -238, -28, -206 + sway, 20, J);
    line(ctx, 8, -238, 32, -218 - sway, 20, J);
    circle(ctx, -30, -204 + sway, 14, G);
    circle(ctx, 34, -220 - sway, 14, G);
  }

  // Hit flash: a white veil over the body for a few frames.
  if (f.flash > 0) {
    ctx.globalAlpha = Math.min(0.55, f.flash * 0.12);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-40, -314, 78, 314, 14);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/** A knocked-out fighter, lying on the floor, with three fixed circling stars. */
function drawKo(ctx, d) {
  const P = d.dark;
  const J = d.color;
  const S = d.skin;
  // Legs stretched out, torso flat, head to the left.
  line(ctx, -40, -14, 90, -8, 26, P);
  line(ctx, -40, -14, 96, -22, 26, P);
  rrect(ctx, -150, -46, 120, 44, 12, J);
  rrect(ctx, -150, -46, 120, 12, 4, '#F5B942');
  circle(ctx, -168, -24, 26, S);
  rrect(ctx, -192, -44, 50, 10, 5, d.color);
  // Arms flopped.
  line(ctx, -120, -40, -84, -66, 20, J);
  line(ctx, -120, -8, -82, 6, 20, J);
  // Three stars, fixed (deterministic — no animation in shot mode).
  for (const [sx, sy] of [[-196, -72], [-160, -84], [-128, -70]]) {
    drawStar(ctx, sx, sy, 9, '#F5B942');
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** The range arc: the signature device. Drawn on the floor while a move is active.
 * `projX` is the x of this fighter's live projectile, or null. For a special the
 * arc shows during startup (full range) and while the bolt flies (owner -> bolt). */
export function drawRangeArc(ctx, f, projX = null) {
  if (f.state !== 'attack' || !f.attack) return;
  const mv = moveOf(f.def, f.attack);
  if (f.attack === 'special') {
    if (f.attackT < mv.startup) {
      drawBar(ctx, f, mv.range + 44, f.def.color);
    } else if (projX !== null) {
      const len = Math.min(mv.range + 44, Math.abs(projX - f.x));
      drawBar(ctx, f, len, f.def.color);
    }
    return;
  }
  if (!mv.arc) return; // no arc for other moves without one
  const activeStart = mv.startup;
  const activeEnd = mv.startup + mv.active;
  if (f.attackT < activeStart || f.attackT > activeEnd) return;
  drawBar(ctx, f, mv.range + 44, mv.arc);
}

/** One floor bar: glow pass (wide, faint) then core (narrow, bright). */
function drawBar(ctx, f, len, color) {
  const cy = GROUND_Y + 10;
  const dir = f.facing;
  const x0 = f.x + dir * 24;
  const x1 = f.x + dir * len;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Tick at the far end: the reach limit.
  circle(ctx, x1, cy, 6, color);
  ctx.restore();
}
