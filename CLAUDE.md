# Knightly Conduct

A satirical retro beat 'em up for the browser, built on Fiore de'i Liberi's *Flower of Battle* (c. 1400). The full plan, decisions and roadmap are in `docs/handoff.md`; read it before design work.

## Commands

- `npm run dev`: dev server with hot reload
- `npm test`: Vitest, combat logic and data checks (`tests/`)
- `npm run typecheck`: `tsc --noEmit`
- `npm run check` / `npm run fix`: Biome lint and format
- `npm run bot`: the playthrough bot's game-by-game report (`tools/`); its checks also run in `npm test`
- In development, `?wave=N` in the address starts the game at wave N
- `npm run verify`: all of the above plus a production build; run it before saying work is done

## Architecture rules

- `src/sim/` is the combat simulation in plain TypeScript. It must never import Phaser or touch the DOM, so it runs headless in tests and in the playthrough bot.
- The simulation advances in fixed 60 Hz ticks (`step(world, actions)`); `FixedStep` turns frame time into ticks. Never use frame delta inside `src/sim/`.
- Chance in the simulation comes only from `random(world)` (`src/sim/random.ts`, seeded), never `Math.random`, so a seed and inputs always replay the same fight.
- Moves, fighters and tuning live as data in `src/data/`. Add or change a move by editing data, not by adding code paths for it.
- Positions are along the street, not the screen: `world.viewX` is the view's left edge, kept by the simulation. Screen-edge rules (spawns, who may swing, where foes stand) are relative to the view.
- Times in data are ticks at 60 Hz. Distances are px for 64 px tall figures at 320×180. Values ported from `demo/index.html` are written as the demo's number times `S` (`reach: 30 * S`) so they stay comparable with the handoff.
- The simulation reports what happened as `SimEvent`s; rendering, popups, shake and audio react to events and never change simulation state. Sounds are data in `src/data/sounds.ts`; `src/audio/cues.ts` picks which one an event makes.
- Input goes keyboard/gamepad → `ActionLatch` → `Actions` per tick. Presses are latched until a tick reads them.
- `src/render/` draws on whole pixels only (`rect`, `thick`), no smoothing, using the palette in `src/render/draw.ts`.
- `demo/index.html` is a reference for feel and tuning numbers, not code to copy or extend.

## Phaser 4

This project uses Phaser 4, not Phaser 3. Most of the API used here (scenes, Graphics, input, scale, cameras) is the same, but advanced rendering changed: pipelines were replaced, masks and effects are now filters. Import with `import * as Phaser from 'phaser'` (there is no default export). Check effects, masks and shaders against the Phaser 4 docs rather than Phaser 3 examples.

## Content rules

- Every in-game term (strikes, guards, plays) must come from Fiore's text; check it against the Wiktenauer concordance before it ships. Mark anything unchecked in the data with a comment.
- In-game text is written fresh, never copied from translations.
- The satire is aimed at the nobles, never at the peasants.

## Tests

Combat changes come with tests in `tests/` that drive the simulation tick by tick (`tests/helpers.ts`: `run`, `tick`, `ofType`). Test frame windows at their exact edges (first and last active tick, remedy window open and closed).

The playthrough bot (`tools/bot.ts`, `tools/playthrough.ts`) plays whole fights headless in three styles and checks the simulation's invariants every tick: `striker` and `fiore` must always win, `idle` must always lose. When a change makes it fail, fix the game or, if the change is meant to shift balance, the bot; never loosen the invariants to pass.
