# Knightly Conduct

A satirical retro beat 'em up for the browser. You play a noble scholar of the 14th-century fencing master Fiore de'i Liberi, fighting peasants with sticks and, eventually, rival nobles. Every strike, guard and character comes from Fiore's *Flower of Battle*, and the art imitates the manuscripts: ink figures on parchment, gold crowns and garters, red rubrics.

## What's here

| Path | What it is |
| --- | --- |
| `demo/index.html` | The playable proof of concept. One self-contained file, plain Canvas 2D and Web Audio, no build step. Open it in a browser. |
| `docs/handoff.md` | Project handoff: current state, decisions, source material, game design, art direction, technical plan, roadmap, open questions. |

## Playing the demo

Open `demo/index.html` in a desktop browser and press Enter.

- Move: arrow keys or WASD
- Cut: J (press again to chain fendente, sottano, mezzano)
- Thrust (punta): K
- Block (posta di finestra): hold L; tap L as a blow lands to beat it aside and earn a double-damage strike
- Pause: P, mute: M. A gamepad works too.

## Status

The demo is a reference for feel and tuning numbers, not the code base to extend. The real project starts clean in TypeScript with Phaser 4 and Vite; see the Technical plan and Roadmap in `docs/handoff.md`.

## Source

Fiore de'i Liberi, *Fior di Battaglia* / *Flos Duellatorum* (c. 1400–1409), via the [Wiktenauer concordance](https://wiktenauer.com/wiki/Fiore_de%27i_Liberi).
