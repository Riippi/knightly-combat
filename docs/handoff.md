# Knightly Conduct: project handoff

Dec 16, 2026 · @Mikko

## Summary

Knightly Conduct is a satirical, retro (16-bit style) side-scrolling beat 'em up for the browser, in which a noble scholar of the fencing master Fiore de'i Liberi fights mostly peasants, then rival nobles. Every technique, weapon, guard and character design comes from one source: Fiore's *Flower of Battle* (c. 1400–1409). The art takes its look from the manuscripts themselves: ink figures on parchment, gold crowns and garters, red rubrics.

The satire rests on a historical point. The men who owned swords and paid fencing masters were noblemen, and they often used them against people who had sticks. The game plays that straight in its mechanics and lets the text do the joking.

A playable proof of concept exists and proves the core loop, the manuscript art style and its readability. The next step is a proper project setup and the first real vertical slice.

## Current state

The proof of concept is one self-contained HTML file (about 35 KB) with plain Canvas 2D and Web Audio, no engine and no build step. It is published as the [Knightly Conduct demo](https://claude.ai/artifact/NENYTRKsWRjgD6VHYsEJ8W); version 1 (German terms, dusk palette) is in its version history.

**What works**

- 320×180 internal resolution, scaled by whole numbers with nearest-neighbour filtering
- Fixed 60 Hz logic tick, separate from rendering
- Movement on a depth plane (x plus a ground lane), with hit checks limited to nearby lanes
- Player moves: a three-cut chain (fendente, sottano, mezzano), a thrust (punta), a held block (posta di finestra) and a timed parry that stuns and gives a double-damage strike
- Three peasant types: stick (telegraphed colpo di villano), rock thrower, pitchfork (outreaches cuts)
- A crowd rule: only the two nearest melee peasants attack at once
- Boss: Conte Gabella, a crowned master with the same strikes, who blocks and punishes careless attacks
- Game feel: hitstop, screen shake, hit flash, ink swing trails, knockback, launches, generated sound effects
- Keyboard and gamepad input, pause, mute, title, game over and victory screens
- Manuscript art style: parchment stage, brown-ink scenery, ink-outlined figures, red rubric text, gold crown and garter

**What is placeholder**

- All sprites are drawn in code from rectangles and lines, not pixel art; poses are not Fiore's actual plays
- A single screen, no scrolling stage
- No four-animal progression, no saves, no music
- Balance is untested by humans; an automated bot reaches wave 2–3 and beats the boss in isolation

**Source files**

- `knightly-conduct.html`, attached in the chat this document came from. Treat it as a reference for feel and tuning numbers, not as a code base to extend: the real project should start clean (see Technical plan).

## Decisions made so far

| Area | Decision | Why |
| --- | --- | --- |
| Platform | Browser game for desktop, keyboard and gamepad | Easy to share; can be wrapped with Electron or Tauri later for Steam |
| Engine | Phaser 4 with TypeScript and Vite | Plain code that AI tools handle well; current Phaser version with a faster renderer |
| Genre | Side-scrolling beat 'em up on a depth plane | Fits crowds of peasants and sword reach |
| Source | Fiore de'i Liberi only; no German or later sources | Coherence; the treatise is complete enough for a whole game |
| Tone | Satire carried by text and situation, mechanics played straight | Nobles with swords against peasants with sticks is the historical joke |
| Era look | 16-bit scale, limited palette | Readable sprites, manageable art volume |
| Art style | Manuscript look: parchment, ink lines, washes, gold, red rubrics | Distinctive; tested in the demo and readable |
| Ranks | Crown = master, garter = scholar, both = counter-master | Taken directly from Fiore's own convention |
| Progression | Four animals of Fiore's segno: lynx, tiger, lion, elephant | Fiore's four virtues of a fighter map cleanly to stats |
| Structure | Chapters follow Fiore's weapon sections | Limits the art needed per chapter |
| First milestone | Proof of concept before full development | Done; this handoff starts the next phase |

## Source material

All content comes from Fiore's *Flower of Battle*, studied through Wiktenauer's concordance of the surviving copies. Four 15th-century manuscripts survive, each with a different order of plays:

| Copy | Name used | Date | Notes |
| --- | --- | --- | --- |
| MS Ludwig XV 13 | Getty | 1400s | Long version, dedicated to Niccolò III d'Este |
| MS M.383 | Morgan | 1400s | Colours the master's or scholar's steel silver, the opponent's plain |
| Pisani Dossi MS | Novati | 1409 | Short version; known from a 1902 facsimile |
| MS Latin 11269 | Paris | 1410s? | Latin text |

**Treatise sections, which become game chapters:** grappling (abrazare), baton (bastoncello), dagger, dagger against sword, sword in one hand, sword in two hands (wide and close play: zogho largo, zogho stretto), sword against spear, sword in armour, poleaxe in armour (azza), spear, spear against other weapons, mounted combat.

**The book's teaching structure, which becomes encounter design:** each section opens with crowned masters standing in guards. A master of the remedy (rimedio) shows a defence, his scholars (garters) show its variations, and a counter-master (contrario, crown and garter) shows how to beat the remedy. Rarely a counter-counter master follows.

**Vocabulary already in use:**

- Strikes: fendente (descending), sottano (rising), mezzano (horizontal), punta (thrust)
- Guards: posta longa, posta di finestra; more to add from the list (posta di donna, breve, dente di zenghiaro, tutta and mezza porta di ferro, frontale and others), checked against the text for each weapon
- Colpo di villano: Fiore's play against the peasant's wild blow, the first lesson of the game
- The segno's four animals: lynx (prudence, foresight), tiger (speed), lion (boldness), elephant (strength)

**Accuracy rule:** every in-game term must be checked against the concordance before it ships. The demo's "rebattere" parry label and the "opening" double-damage window are simplifications and need a source check.

**Rights:** the drawings are about 600 years old, but the scans belong to their holders. Getty images are generally free under its open content programme; Morgan and BnF (Paris) terms need checking; the Pisani Dossi images come from a 1902 facsimile. Wiktenauer's translations carry their own licences, so in-game text should be written fresh, not copied. Sprites are redrawn as pixel art anyway, using the plays as pose reference rather than tracing.

## Game design plan

The game teaches Fiore's art by making each enemy a lesson and each master a test of it.

**Combat core**

- Four attack inputs map to Fiore's four strike families; guards are stances the player switches between, each opening different follow-ups
- Wide play (zogho largo) at sword distance, close play (zogho stretto) in the clinch: disarms, throws, pommel strikes
- Defence: hold a guard to block, time it to apply the remedy; a remedy opens the attacker to a punishing strike
- Every technique is defined as data (frames, reach, lanes, damage, what it counters), so the move list can grow from the treatise without new code

**Enemies by chapter**

| Chapter | Fiore's section | Peasant and militia enemies | Master (boss) |
| --- | --- | --- | --- |
| 1 | Sword in two hands, wide play | Stick (colpo di villano), rock thrower, pitchfork | A master of one guard |
| 2 | Sword in two hands, close play | Grabbers, club men, flails | Master of the remedy |
| 3 | Dagger and grappling | Knife fighters in crowds, wrestlers | Counter-master |
| 4 | Sword in armour, poleaxe | Militia with spears and shields | Armoured rival knight |
| 5 | Spear, mounted (stretch) | Crossbows, pikes, a mounted charge | Counter-counter master |

This order is a draft. Fiore's book starts with grappling and dagger; the game starts with the sword because it is the clearest fantasy and the demo proves it.

**Bosses as rimedio and contrario**

Each boss is a crowned master who fights from one guard and uses one remedy. Beating him means applying the contrario the book gives against it. A late boss uses the counter to your counter. Ranks show on the sprite: you start with a garter and earn the crown.

**Four-animal progression**

| Animal | Fiore's virtue | Effect in game |
| --- | --- | --- |
| Lynx (compasses) | Prudence, foresight | Longer remedy windows, earlier telegraphs, reveals a master's next guard |
| Tiger (arrow) | Speed | Faster strikes and recovery, quicker footwork, longer chains |
| Lion (heart) | Boldness | More damage, unlocks close play, peasants may flee |
| Elephant (tower) | Strength | More health, stagger resistance, heavy weapons and armour |

Points come at the end of each stage. Techniques unlock by animal rather than by level. Neglecting one animal leaves a weakness some masters exploit, which reflects Fiore's point that a fighter needs all four.

**Satire**

- Wave titles, quips on defeating peasants, chroniclers on the payroll, a tally of peasants felled against nobles felled (zero)
- Masters are named for taxes and privileges (Conte Gabella is the first)
- Possible late reveal of why the peasants revolt; tone decision still open

## Art and audio direction

The screen should look like a page of the Flower of Battle come to life, without losing beat 'em up readability.

**Palette (from the demo)**

| Role | Hex |
| --- | --- |
| Parchment | #ead9b0 |
| Ink, figure outlines | #2a1c10 |
| Scenery lines (lighter ink) | #7a6040 |
| Rubric red | #a8281e |
| Ink blue (technique names) | #2a4a8a |
| Gold (crowns, garters) | #c8961e |

**Figures**

- About 26 px tall in the demo; target 48–64 px for final sprites
- Manuscript proportions: small head, long legs in hose, short fitted doublet with low belt, pointed shoes
- Dark 1 px outline on figures, lighter lines on scenery: this contrast is what keeps the style readable
- Gold crown and garter are the brightest pixels on screen and mark rank
- Noble steel is silver, peasant weapons plain wood (the Morgan convention)
- Peasants wear knee-length tunics, hoods, caps, straw hats

**Stages**

- Parchment ground with hatching that thickens toward the viewer; hatched ground shadows under every figure
- Ink-line villages, castles, hills with pale colour washes; a red rule framing the screen
- Banners and HUD as red rubric headings and ink text

**Animation pipeline**

1. Pick the plays for a move from the concordance (start, contact and end poses)
2. Record a HEMA practitioner doing the play on video
3. Draw key frames in Aseprite from the manuscript pose, in-betweens from the video
4. Export a sprite sheet with JSON frame data; tag active (hitbox) frames in Aseprite

Budget about 50–80 frames per character per weapon. Draw weapons on a separate layer where possible so one body can carry several weapons.

**Audio**

- Sound effects generated (jsfxr or Bfxr) or recorded steel; the demo synthesises them at run time
- Music: chiptune with medieval modes and instruments (BeepBox or Furnace); none in the demo yet
- Browsers block sound until a key press or click, so the title screen doubles as the audio unlock

## Technical plan

Start a clean TypeScript project on Phaser 4 with Vite; port the demo's design and tuning numbers, not its code.

**Stack**

| Part | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript | Familiar from day-to-day web work; types help with move data |
| Engine | Phaser 4 | Sprite animation, input, scenes, cameras, audio, pixel-art settings (`pixelArt`, `roundPixels`) built in; the current version (stable since April 2026) with a faster WebGL renderer |
| Build | Vite | Fast dev server, simple static build |
| Art | Aseprite | Sprite sheets plus JSON frame tags that Phaser reads |
| Levels | Tiled, or a simple JSON format | Stage layout and spawn triggers |
| Tests | Vitest for combat logic; headless playthrough bot as in the demo | Catch regressions in frame data and AI |
| Hosting | itch.io for public builds; desktop wrapper (Tauri or Electron) later | Easy sharing, Steam option open |

**Why Phaser 4 rather than Phaser 3:** Phaser 4 is the current, maintained version, and the parts this game needs (scenes, sprites, animation, input, cameras, tweens) keep the Phaser 3 API, so most Phaser 3 tutorials still apply. What changed is mostly advanced rendering: custom pipelines were replaced, and masks and effects became filters. The project is built mostly with AI help, and AI models have seen far more Phaser 3 code, so expect them to write Phaser 3 habits now and then; check effects, masks and shaders against the Phaser 4 docs.

Godot with web export stays a fallback if a visual editor becomes more important than staying in the web stack.

**Architecture rules**

- Fixed 60 Hz simulation separate from rendering, as in the demo, so combo windows are identical on any monitor
- Combat simulation in plain TypeScript with no Phaser imports, so it can be unit-tested and run headless
- Moves, guards, enemies and masters defined as data files: frame counts, active frames, reach, lane depth, damage, knockback, which remedy beats which strike
- Hitboxes per animation frame, taken from Aseprite tags rather than hard-coded
- An entity with a state machine per fighter (idle, walk, guard, attack, remedy, hurt, stun, down)
- An input layer mapping keyboard and gamepad to actions, with an input buffer (the demo uses 10 frames)
- Saves in localStorage at first (settings, progress, animal points)

**Proposed layout**

- `src/sim/` combat, entities, AI, collision (no Phaser)
- `src/data/` moves, guards, enemies, masters, chapters, text
- `src/scenes/` title, stage, upgrade screen, results
- `src/render/` sprites, effects, HUD, rubric text
- `src/input/` keyboard, gamepad, buffer
- `assets/` Aseprite sources and exported sheets
- `tools/` playthrough bot, frame-data checker

**Demo values worth keeping as starting tuning**

- Player: 12 health; fendente 9 wind-up, 5 active, 13 recovery frames, reach 30 px
- Punta reach 41 px against the pitchfork's 38 and the stick's 21
- Remedy window 10 frames; double-damage window 100 frames after a remedy
- Hitstop 4 frames on light hits, 7 on heavy, 10 on a remedy

## Roadmap

The work runs in four phases, and the vertical slice is the milestone that decides whether the style and combat hold up.

| Phase | Contents | Gate to leave it |
| --- | --- | --- |
| 1. Foundation | Phaser + Vite project, sim core in plain TS, move data format, port the demo loop, playthrough bot | Demo parity: same feel as the HTML demo |
| 2. Vertical slice (next) | Chapter 1 on one scrolling stage, pixel-art scholar and three peasant types, first animal upgrades, master Conte Gabella | Slice playtest: style readable, remedy fun |
| 3. Production | Chapters 2 to 4 (close play, dagger, armour, poleaxe), a master per chapter, music and saves, full four-animal tree | Content complete: all chapters playable |
| 4. Release | Polish and balance, Fiore accuracy review, itch.io build, desktop wrapper, image rights cleared | Release |

No dates are set yet; each phase ends only when its gate is met.

**First steps (Foundation)**

- [ ] Create the repository: TypeScript, Vite, Phaser 4, Vitest, lint and format
- [ ] Write the move data format and port the demo's four strikes, block and remedy into it
- [ ] Build the fixed-step combat simulation with no Phaser imports, plus unit tests
- [ ] Port the stick peasant and the crowd rule; run the playthrough bot in CI
- [ ] Rebuild the parchment stage and ink outlines in Phaser to reach demo parity
- [ ] Draw one test sprite at 48 px and 64 px to settle the sprite size

## Open questions and risks

**Open questions**

- [ ] Tone of the satire: deadpan dark, comedic, or a reveal of why the peasants revolt?
- [ ] Final sprite size: 48 px or 64 px tall?
- [ ] Chapter order: start with the sword (clearest fantasy) or follow Fiore's book order (grappling first)?
- [ ] How literal should techniques be: exact plays from the book, or simplified moves named after them?
- [ ] Local two-player co-op: in scope, and does a second scholar fit the satire?
- [ ] Who draws the pixel art, and is there a HEMA club to film reference with?
- [ ] Phaser 4 or Godot: confirm after a one-week spike
- [ ] Commercial release or free project? This decides how carefully image rights must be cleared

**Risks**

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Art volume | 50–80 frames per character per weapon; the main schedule risk | One weapon per chapter, layered weapons, vertical slice first |
| Readability of the manuscript style | Depth lanes and hits hard to read on flat parchment | Keep the demo's outline contrast, shadows and ground hatching; playtest |
| Historical accuracy | HEMA players notice wrong terms or plays | Check every term against the concordance; ask a Fiore instructor to review |
| Satire landing badly | Reads as cruelty rather than critique | Keep the joke on the nobles; test the text with outside readers |
| Scope creep from the treatise | The book holds far more than a game needs | Each chapter takes a handful of plays; the rest waits |
| Image rights | Holders' terms differ | Redraw rather than trace; check Morgan and BnF terms before any release |

## References

- [Fiore de'i Liberi on Wiktenauer](https://wiktenauer.com/wiki/Fiore_de%27i_Liberi): biography, the manuscript concordance with scans and translations
- [Knightly Conduct demo](https://claude.ai/artifact/NENYTRKsWRjgD6VHYsEJ8W): the playable proof of concept
- Genre references: Golden Axe, Knights of the Round and King of Dragons for sword brawler feel
- Tools: Phaser 4, Vite, Aseprite, Tiled, jsfxr or Bfxr, BeepBox or Furnace
