// cpu.js — Saltwind Spar: the solo-mode opponent.
// A small state machine fed by the game's seeded RNG (deterministic per seed):
// close the distance, strike when in range, block sometimes when the foe attacks,
// and spend a full meter on a special when the foe is hurt. It re-decides every
// 12 frames so it feels deliberate, not twitchy.
export function makeCpu() {
  return { intent: {}, decideIn: 0 };
}

export function cpuInput(cpu, me, foe, rng, frame) {
  if (frame % 12 === 0 || cpu.decideIn <= 0) {
    cpu.decideIn = 12;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    const intent = {};
    if (foe.state === 'attack' && rng() < 0.35) {
      intent.block = true; // hold a block against an incoming strike
    } else if (me.meter >= 50 && foe.hp < 40 && rng() < 0.6) {
      intent.special = true; // spend the meter on a hurt foe (non-greedy: waits for <40 HP)
    } else if (dist > 130) {
      intent[toward] = true; // close the distance
      if (rng() < 0.12) intent.jump = true;
    } else if (dist > 84) {
      intent[toward] = true;
      if (rng() < 0.3) intent.kick = true;
    } else {
      if (rng() < 0.55) intent.jab = true;
      else if (rng() < 0.4) intent.kick = true;
      else if (rng() < 0.15) intent[away] = true; // step out and reset
    }
    cpu.intent = intent;
  }
  cpu.decideIn--;
  return cpu.intent;
}
