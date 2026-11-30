// main.js — Saltwind Spar: bootstrap, fixed-timestep loop, combat engine, staging.
// Two fighters, three moves, best of three rounds, 60-second timer. Local 2-player
// (keyboard) or solo vs CPU. `?shot=1|2|3|4|menu&seed=N` stages one exact frame
// for screenshots: no loop, no randomness, no animation — the same URL always
// draws the same pixels.
import { FIGHTER_DEFS, moveOf } from './moves.js';
import { makeFighter, drawFighter, drawRangeArc, GROUND_Y } from './fighters.js';
import { drawStage, GOLD, CREAM } from './stage.js';
import { drawHUD, drawAnnouncement, drawMenu, drawMatchEnd } from './hud.js';
import { Sfx } from './audio.js';
import { makeCpu, cpuInput } from './cpu.js';

const W = 1280;
const H = 720;
const ROUND_FRAMES = 60 * 60;
const ARENA = { left: 90, right: 1190 };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const statusEl = document.getElementById('status');

/** mulberry32 — the only randomness in the game, seeded (default 1). */
function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');
const rng = rng32(seed);
const sfx = new Sfx();

const g = {
  fighters: [makeFighter(FIGHTER_DEFS.MARA, 480, 1), makeFighter(FIGHTER_DEFS.JAKA, 800, -1)],
  projectiles: [],
  particles: [],
  timer: ROUND_FRAMES,
  round: 1,
  phase: 'menu', // menu | intro | fight | roundEnd | matchEnd
  phaseT: 0,
  announce: null,
  hitstop: 0,
  shakeT: 0,
  frame: 0,
  mode: '2p',
  cpu: makeCpu(),
  shotMode: shot !== null,
};

// ---- input ---------------------------------------------------------------

const keys = new Set();
const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'Comma', kick: 'Period', special: 'Slash' };

function intentOf(map) {
  return {
    left: keys.has(map.left), right: keys.has(map.right),
    jump: keys.has(map.jump), block: keys.has(map.block),
    jab: keys.has(map.jab), kick: keys.has(map.kick), special: keys.has(map.special),
  };
}

function edgePressed(code) {
  // One-shot keys (attack / jump) fire on keydown, not while held.
  return pressedOnce.has(code);
}
const pressedOnce = new Set();

addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    pressedOnce.add(e.code);
    sfx.unlock();
    if (g.phase === 'menu' && (e.code === 'Enter' || e.code === 'NumpadEnter')) startMatch('2p');
    else if (g.phase === 'menu' && e.code === 'Digit1') startMatch('cpu');
    else if (g.phase === 'matchEnd' && e.code === 'KeyR') startMatch(g.mode);
  }
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('mousedown', () => {
  sfx.unlock();
  if (g.phase === 'menu') startMatch('2p');
});

// ---- match flow ----------------------------------------------------------

function startMatch(mode) {
  g.mode = mode;
  g.round = 1;
  for (const f of g.fighters) {
    f.roundsWon = 0;
    f.win = false;
    f.ko = false;
  }
  resetRound();
  g.phase = 'intro';
  g.phaseT = 0;
  setAnnounce(`ROUND ${g.round}`, null, false);
  setStatus(`Round ${g.round}. ${g.fighters[0].def.name} versus ${g.fighters[1].def.name}.`);
}

function resetRound() {
  const [p1, p2] = g.fighters;
  Object.assign(p1, makeFighter(FIGHTER_DEFS.MARA, 480, 1), { roundsWon: p1.roundsWon });
  Object.assign(p2, makeFighter(FIGHTER_DEFS.JAKA, 800, -1), { roundsWon: p2.roundsWon });
  g.projectiles = [];
  g.particles = [];
  g.timer = ROUND_FRAMES;
  g.hitstop = 0;
  g.shakeT = 0;
}

function setAnnounce(text, sub = null, big = false, color = GOLD) {
  g.announce = { text, sub, big, color, alpha: 1 };
}

function setStatus(s) {
  if (statusEl) statusEl.textContent = s;
}

function endRound(winner, how = 'ko') {
  const [p1, p2] = g.fighters;
  g.phase = 'roundEnd';
  g.phaseT = 0;
  g.projectiles = [];
  g.tie = winner == null;
  if (winner) {
    winner.roundsWon++;
    const loser = winner === p1 ? p2 : p1;
    if (how === 'ko') {
      // Knockout: the loser goes down with stars; a timeout win leaves the
      // loser standing (a timeout is not a knockout — label it honestly).
      loser.ko = true;
      loser.state = 'ko';
      setAnnounce('K.O.', `${winner.def.name} takes the round`, true);
      setStatus(`${winner.def.name} wins round ${g.round} by knockout.`);
      sfx.ko();
    } else {
      setAnnounce('TIME UP', `${winner.def.name} takes the round`, true);
      setStatus(`${winner.def.name} wins round ${g.round} on health.`);
    }
  } else {
    setAnnounce('TIME UP', 'No winner — the round is replayed', true);
    setStatus('Time up. The round is replayed.');
  }
}

function nextAfterRound() {
  const [p1, p2] = g.fighters;
  const champ = p1.roundsWon >= 2 ? p1 : p2.roundsWon >= 2 ? p2 : null;
  if (champ) {
    champ.win = true;
    g.fighters.find((f) => f !== champ).ko = true;
    g.phase = 'matchEnd';
    g.phaseT = 0;
    g.announce = null;
    setStatus(`${champ.def.name} wins the match ${champ.roundsWon} rounds to ${g.fighters.find((f) => f !== champ).roundsWon}. Press R for a rematch.`);
  } else {
    if (!g.tie) g.round++; // a won round advances the count; a tied round is replayed
    resetRound();
    g.phase = 'intro';
    g.phaseT = 0;
    setAnnounce(`ROUND ${g.round}`, null, false);
  }
}

// ---- combat --------------------------------------------------------------

function startAttack(f, name) {
  const mv = moveOf(f.def, name);
  if (name === 'special' && f.meter < (mv.meterCost ?? 0)) return; // not enough meter: nothing happens
  if (name === 'special') f.meter -= mv.meterCost;
  f.state = 'attack';
  f.attack = name;
  f.attackT = 0;
  f.hasHit = false;
  if (name !== 'special') sfx.swing();
}

function applyHit(att, def, mv, isProjectile, hitX, pushDir) {
  // A block only works when the defender faces the incoming strike: the strike
  // travels toward the defender from the side the defender faces.
  const isBlocked = def.blocking && def.state === 'block' && pushDir === -def.facing;
  const dmg = isBlocked ? Math.ceil(mv.dmg * 0.25) : mv.dmg;
  def.hp = Math.max(0, def.hp - dmg);
  def.flash = 6;
  def.vx = pushDir * (mv.push ?? 8) * (isBlocked ? 0.4 : 1);
  if (!isBlocked) {
    def.state = 'hit';
    def.stateT = 0;
    def.attack = null;
    sfx.hit();
  } else {
    sfx.block();
  }
  att.meter = Math.min(100, att.meter + (mv.meterGain ?? 0));
  def.meter = Math.min(100, def.meter + 4);
  att.combo = att.comboT > 0 ? att.combo + 1 : 1;
  att.comboT = 60;
  g.hitstop = def.hp <= 0 ? 20 : 5;
  g.shakeT = 6;
  spawnSparks(hitX, GROUND_Y - 220, isBlocked ? CREAM : GOLD, 8);
  if (def.hp <= 0) endRound(att);
}

function spawnSparks(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 2 + rng() * 5;
    g.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + Math.floor(rng() * 8), color });
  }
}

function spawnFixedSparks(x, y, color, n) {
  // Deterministic sparks for staged shots: fixed fan, no RNG.
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.35;
    g.particles.push({ x, y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 20, color });
  }
}

function updateFighter(f, foe, input) {
  if (f.ko) return; // a knocked-out fighter takes no input and does not move
  f.stateT++;
  if (f.flash > 0) f.flash--;
  if (f.comboT > 0) {
    f.comboT--;
    if (f.comboT === 0) f.combo = 0;
  }
  // Face the foe whenever free to act.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
  if (f.state === 'hit') {
    if (f.stateT > 14) f.state = 'idle';
    else return; // hitstun: no movement, no new attacks
  } else if (f.state === 'attack') {
    const mv = moveOf(f.def, f.attack);
    f.attackT++;
    if (f.attack === 'special' && f.attackT === mv.startup) {
      // The bolt leaves the hands.
      g.projectiles.push({
        x: f.x + f.facing * 80, y: GROUND_Y - 236,
        vx: f.facing * mv.speed, owner: f, dmg: mv.dmg, r: 16,
      });
      sfx.special();
    }
    if (!f.hasHit && f.attack !== 'special' && f.attackT >= mv.startup && f.attackT < mv.startup + mv.active) {
      const dist = (foe.x - f.x) * f.facing;
      if (dist > -10 && dist < mv.range + 42 && Math.abs(foe.y - f.y) < 130 && !foe.ko) {
        f.hasHit = true;
        applyHit(f, foe, mv, false, foe.x - foe.facing * 20, f.facing);
      }
    }
    if (f.attackT >= mv.startup + mv.active + mv.recovery) {
      f.state = 'idle';
      f.attack = null;
    }
    return; // no movement while attacking
  }

  // Movement + blocking (ground only; jump is its own short state via vy).
  const speed = f.def.speed;
  let move = 0;
  if (input.left) move -= 1;
  if (input.right) move += 1;
  f.blocking = !!input.block && f.onGround && f.state !== 'attack';
  if (f.blocking) {
    f.state = 'block';
    move = 0;
  } else if (move !== 0 && f.onGround) {
    f.state = 'walk';
    f.walkPhase += 0.25;
  } else if (f.onGround && f.state !== 'jump') {
    f.state = 'idle';
  }
  f.vx = move * speed;
  if (input.jump && f.onGround && f.state !== 'attack') {
    f.vy = f.def.jump;
    f.onGround = false;
    f.state = 'jump';
  }
  if (edgePressedFor(f, input, 'jab')) startAttack(f, 'jab');
  else if (edgePressedFor(f, input, 'kick')) startAttack(f, 'kick');
  else if (edgePressedFor(f, input, 'special')) startAttack(f, 'special');
}

/** Edge-triggered attacks: read the keydown set, then clear it for this fighter. */
function edgePressedFor(f, input, name) {
  const code = f === g.fighters[0] ? P1_KEYS[name] : P2_KEYS[name];
  if (pressedOnce.has(code) && f.onGround && f.state !== 'attack' && f.state !== 'hit') {
    pressedOnce.delete(code);
    return true;
  }
  return false;
}

function updateProjectiles() {
  for (const p of g.projectiles) {
    p.x += p.vx;
    const foe = g.fighters.find((f) => f !== p.owner);
    if (!foe.ko && Math.abs(p.x - foe.x) < 42 && Math.abs(p.y - (foe.y - 180)) < 190) {
      applyHit(p.owner, foe, { dmg: p.dmg, push: 16, meterGain: 0 }, true, p.x, Math.sign(foe.x - p.owner.x) || 1);
      p.dead = true;
    }
    if (p.x < -40 || p.x > W + 40) p.dead = true;
  }
  g.projectiles = g.projectiles.filter((p) => !p.dead);
}

function updateParticles() {
  for (const p of g.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
    p.life--;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
}

function update() {
  g.frame++;
  if (g.phase === 'intro') {
    g.phaseT++;
    if (g.phaseT === 60) setAnnounce('FIGHT!', null, true);
    if (g.phaseT >= 95) {
      g.phase = 'fight';
      g.announce = null;
      sfx.round();
    }
    return;
  }
  if (g.phase === 'roundEnd') {
    g.phaseT++;
    updateParticles();
    if (g.phaseT >= 150) nextAfterRound();
    return;
  }
  if (g.phase !== 'fight') return;

  if (g.hitstop > 0) {
    g.hitstop--;
    return;
  }
  if (g.shakeT > 0) g.shakeT--;

  const [p1, p2] = g.fighters;
  const in1 = intentOf(P1_KEYS);
  const in2 = g.mode === 'cpu' ? cpuInput(g.cpu, p2, p1, rng, g.frame) : intentOf(P2_KEYS);
  updateFighter(p1, p2, in1);
  updateFighter(p2, p1, in2);

  // Physics: integrate, gravity, floor, arena bounds, separation.
  for (const f of g.fighters) {
    f.x += f.vx;
    f.y += f.vy;
    if (!f.onGround) {
      f.vy += 0.8;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') f.state = 'idle';
      }
    }
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
    f.vx *= 0.6; // friction / pushback decay
  }
  if (Math.abs(p1.x - p2.x) < 84 && !p1.ko && !p2.ko) {
    const mid = (p1.x + p2.x) / 2;
    const dir = p1.x < p2.x ? -1 : 1;
    p1.x = mid + dir * 42;
    p2.x = mid - dir * 42;
  }

  updateProjectiles();
  updateParticles();

  g.timer--;
  if (g.timer <= 0) {
    // Timeout: the healthier fighter takes the round; a tie replays it.
    const [a, b] = g.fighters;
    if (a.hp === b.hp) endRound(null, 'time');
    else endRound(a.hp > b.hp ? a : b, 'time');
  }
}

// ---- render ----------------------------------------------------------------

function render() {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (g.shakeT > 0) {
    const s = g.shakeT * 0.5;
    ctx.translate((rng() - 0.5) * s * 2, (rng() - 0.5) * s * 2);
  }
  const t = g.shotMode ? 0 : g.frame;
  drawStage(ctx, t);
  if (g.phase !== 'menu') {
    for (const f of g.fighters) {
      const proj = g.projectiles.find((p) => p.owner === f);
      drawRangeArc(ctx, f, proj ? proj.x : null);
    }
  }
  // In the menu the fighters stay off-screen: the title text must never sit
  // on a fighter's head (P2-2). The arena (lanterns, kiosks, crowd) stays.
  if (g.phase !== 'menu') {
    for (const p of g.projectiles) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = p.owner.def.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const f of g.fighters) drawFighter(ctx, f);
    for (const p of g.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / 20);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (g.phase !== 'menu') {
    drawHUD(ctx, g);
    drawAnnouncement(ctx, g);
  }
  if (g.phase === 'menu') drawMenu(ctx);
  if (g.phase === 'matchEnd') drawMatchEnd(ctx, g);
  ctx.restore();
}

// ---- staging (?shot=) ------------------------------------------------------

function stageShot(n) {
  const [p1, p2] = g.fighters;
  g.phase = 'fight';
  g.announce = null;
  p1.x = 520; p1.facing = 1;
  p2.x = 760; p2.facing = -1;
  p1.y = p2.y = GROUND_Y;
  p1.onGround = p2.onGround = true;
  if (n === 1) {
    // Cover: Mara mid-kick (gold arc), Jaka blocking; full health, round 1.
    p1.hp = 100; p2.hp = 100;
    p1.meter = 35; p2.meter = 20;
    g.timer = ROUND_FRAMES; g.round = 1;
    p1.roundsWon = 0; p2.roundsWon = 0;
    p1.state = 'attack'; p1.attack = 'kick'; p1.attackT = 9; p1.stateT = 9;
    p2.state = 'block'; p2.blocking = true; p2.stateT = 20;
    p1.combo = 2; p1.comboT = 60;
    spawnFixedSparks(700, GROUND_Y - 220, GOLD, 5);
  } else if (n === 2) {
    // Special: Jaka's bolt in flight, Mara jumping clear; Jaka spent a full meter.
    p1.hp = 92; p2.hp = 88;
    p1.meter = 40; p2.meter = 50;
    g.timer = 47 * 60; g.round = 1;
    p1.roundsWon = 0; p2.roundsWon = 0;
    p2.state = 'attack'; p2.attack = 'special'; p2.attackT = 14; p2.stateT = 14;
    p1.state = 'jump'; p1.y = GROUND_Y - 130; p1.vy = -6; p1.onGround = false; p1.stateT = 12;
    g.projectiles = [{ x: 600, y: GROUND_Y - 236, vx: -11, owner: p2, dmg: 18, r: 16 }];
  } else if (n === 3) {
    // Decision: Mara at 12 HP jabbing; Jaka at 80 HP, meter FULL, holding a block.
    p1.hp = 12; p2.hp = 80;
    p1.meter = 20; p2.meter = 100;
    g.timer = 18 * 60; g.round = 2;
    p1.roundsWon = 1; p2.roundsWon = 0;
    p1.state = 'attack'; p1.attack = 'jab'; p1.attackT = 4; p1.stateT = 4;
    p2.state = 'block'; p2.blocking = true; p2.stateT = 40;
  } else if (n === 4) {
    // K.O.: Jaka down, Mara wins 2-0, gold K.O. banner + rematch line.
    p1.hp = 34; p2.hp = 0;
    p1.meter = 60; p2.meter = 100;
    g.timer = 23 * 60; g.round = 3;
    p1.roundsWon = 2; p2.roundsWon = 0;
    p1.state = 'win'; p1.stateT = 30;
    p2.ko = true; p2.state = 'ko';
    setAnnounce('K.O.', 'MARA WINS — press R for a rematch', true);
  }
  render();
}

// ---- boot ------------------------------------------------------------------

// Debug hook for automated playtesting (read-only state handle; no effect on
// gameplay, rendering or determinism): window.__saltwind = the game object.
window.__saltwind = g;

if (shot === 'menu') {
  g.phase = 'menu';
  render();
} else if (shot !== null) {
  const n = Number(shot);
  if (n >= 1 && n <= 4) stageShot(n);
  else {
    g.phase = 'menu';
    render();
  }
} else {
  // Live play: fixed timestep, 60 steps a second.
  let last = performance.now();
  let acc = 0;
  const STEP = 1000 / 60;
  function frame(now) {
    acc += Math.min(100, now - last);
    last = now;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update();
      acc -= STEP;
      steps++;
    }
    render();
    pressedOnce.clear();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
