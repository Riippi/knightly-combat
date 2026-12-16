# Knightly Conduct

A satirical retro beat 'em up for the browser. You play a noble scholar of the 14th-century fencing master Fiore de'i Liberi, fighting peasants with sticks and, eventually, rival nobles. Every strike, guard and character comes from Fiore's *Flower of Battle*, and the art imitates the manuscripts: ink figures on parchment, gold crowns and garters, red rubrics.

## What's here

| Path | What it is |
| --- | --- |
| `src/` | The game: Phaser 4, TypeScript, Vite. `sim/` is the combat simulation (no Phaser), `data/` the moves and tuning, `render/` and `scenes/` the drawing, `input/` keyboard to actions. |
| `tests/` | Vitest tests that drive the simulation tick by tick. |
| `tools/` | The playthrough bot: plays whole fights headless and checks the simulation's rules on every tick. |
| `demo/index.html` | The playable proof of concept. One self-contained file, plain Canvas 2D and Web Audio, no build step. Open it in a browser. |
| `docs/handoff.md` | Project handoff: current state, decisions, source material, game design, art direction, technical plan, roadmap, open questions. |
| `CLAUDE.md` | Rules for AI coding sessions: architecture, Phaser 4 caveats, content rules. |

## Running the game

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address Vite prints and press Enter. The build plays the demo's game along one scrolling village street: three fights with peasants (sticks, rock throwers, pitchforks), walking on between them, and Conte Gabella, the crowned master, at his manor gate at the end. Same keys as the demo: arrows or WASD, J cut, K thrust, L guard (tap it as the blow falls to remedy it), P pause, M sound on or off. A gamepad works too: A cut, X thrust, B or a bumper guard, Start to begin and pause, Back to mute. While developing, `?wave=4` in the address starts at that wave.

`npm run verify` runs lint, type check, tests and a production build; CI runs the same on every push. `npm run bot` prints the playthrough bot's report: it plays the whole game over 25 seeds in each of three styles (cutting everything down, Fiore's remedy-then-strike, and standing still, which must lose).

## Playing the demo

Open `demo/index.html` in a desktop browser and press Enter.

- Move: arrow keys or WASD
- Cut: J (press again to chain fendente, sottano, mezzano)
- Thrust (punta): K
- Block (posta di finestra): hold L; tap L as a blow lands to beat it aside and earn a double-damage strike
- Pause: P, mute: M. A gamepad works too.

## Status

Phase 1 (Foundation) is under way: the project setup, the combat core with the scholar's strikes, guard and remedy, the peasant AI with the crowd rule, the playthrough bot, and the demo's waves, enemies and master, its sound and gamepad, the manuscript stage and a deeper ground are done; testing the AI art pipeline is the last open step. The vertical slice has begun with the scrolling street. The demo is a reference for feel and tuning numbers, not the code base to extend. See the Roadmap in `docs/handoff.md`.

## Source

Fiore de'i Liberi, *Fior di Battaglia* / *Flos Duellatorum* (c. 1400–1409), via the [Wiktenauer concordance](https://wiktenauer.com/wiki/Fiore_de%27i_Liberi).
