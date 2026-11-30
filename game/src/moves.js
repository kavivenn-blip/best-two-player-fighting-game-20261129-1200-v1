// moves.js — Saltwind Spar: the move table. Every move differs in range, damage and
// timing, so spacing is a real decision (K1/K2). Costs and gains are in meter points.
export const MOVES = {
  jab: {
    dmg: 6, range: 78, startup: 4, active: 3, recovery: 9,
    meterGain: 8, push: 6, arc: '#FFFFFF', label: 'Jab',
  },
  kick: {
    dmg: 10, range: 118, startup: 8, active: 4, recovery: 15,
    meterGain: 10, push: 12, arc: '#F5B942', label: 'Kick',
  },
  special: {
    dmg: 18, range: 420, startup: 12, active: 1, recovery: 22,
    meterCost: 50, meterGain: 0, push: 16, arc: null, projectile: true, speed: 11,
    label: 'Special',
  },
};

/** Per-fighter tuning: Mara is faster, Jaka hits harder (konsep.md §12). */
export const FIGHTER_DEFS = {
  MARA: {
    name: 'MARA', color: '#E4572E', dark: '#B23A1B', skin: '#F2E6C9',
    speed: 5.4, jump: -16.5,
    overrides: { jab: { startup: 3 }, kick: { dmg: 10 } },
    blurb: 'Fishmonger’s daughter — quick hands, quick feet.',
  },
  JAKA: {
    name: 'JAKA', color: '#14919B', dark: '#0C5B62', skin: '#F2E6C9',
    speed: 4.6, jump: -15.5,
    overrides: { jab: { dmg: 7 }, kick: { dmg: 12 } },
    blurb: 'Dockworker — slow to move, heavy to meet.',
  },
};

/** A fighter's resolved move (base table + its own overrides). */
export function moveOf(def, name) {
  return { ...MOVES[name], ...(def.overrides[name] ?? {}) };
}
