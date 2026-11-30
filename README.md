# best-two-player-fighting-game-20261129-1200-v1

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kavivenn-blip/best-two-player-fighting-game-20261129-1200-v1/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kavivenn-blip/best-two-player-fighting-game-20261129-1200-v1/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Saltwind Spar** — a two-player fighting game at the blue-hour fish market. Mara (orange, quick) versus Jaka (teal, heavy) in a best-of-three rounds bout: two fighters on one screen, health bars, three moves with different ranges, and a round that ends with a winner. Every move shows its reach as a glowing **Range Arc** on the market floor, and the special meter is a real decision — spend it now, or hold it and let the other fighter sweat.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network, no dependencies — plain static files plus the vendored make.fun dossier library.

## How to play

- **2 players (local):** press ENTER on the title screen.
- **Solo vs CPU:** press 1 on the title screen.
- **Win:** first to 2 rounds. A round ends by knockout or when the 60-second timer runs out (healthier fighter takes it).
- **Meter:** landing hits and taking hits builds meter. A special costs 50. Blocking cuts damage to a quarter.

|  | P1 — Mara | P2 — Jaka |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab (fast, short) | F | , |
| Kick (medium) | G | . |
| Special (projectile, 50 meter) | H | / |

Press R after a match ends for a rematch.

## Screenshots

The four staged shots (`?shot=1..4&seed=1`) are the entry's screenshots: the cover (Mara's long kick, gold range arc), Jaka's special in flight, the decision scene (Mara at 12 HP, Jaka holding a full meter), and the K.O. screen.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
