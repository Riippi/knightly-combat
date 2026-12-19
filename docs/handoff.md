# Knightly Conduct: project handoff

Dec 16, 2026 · @Mikko

## Summary

Knightly Conduct is a satirical, retro (16-bit style) side-scrolling beat 'em up for the browser, in which a noble scholar of the fencing master Fiore de'i Liberi fights mostly peasants, then rival nobles. Every technique, weapon, guard and character design comes from one source: Fiore's *Flower of Battle* (c. 1400–1409). The art takes its look from the manuscripts themselves: ink figures on parchment, gold crowns and garters, red rubrics.

The satire rests on a historical point. The men who owned swords and paid fencing masters were noblemen, and they often used them against people who had sticks. The game plays that straight in its mechanics and lets the text do the joking.

A playable proof of concept exists and proves the core loop, the manuscript art style and its readability. The next step is a proper project setup and the first real vertical slice.

## Current state

The proof of concept is one self-contained HTML file (about 44 KB), `demo/index.html` in this repository, with plain Canvas 2D and Web Audio, no engine and no build step. An earlier version with 26 px figures is published as the [Knightly Conduct demo](https://claude.ai/artifact/NENYTRKsWRjgD6VHYsEJ8W); version 1 (German terms, dusk palette) is in its version history. The repository copy is the current one.

**What works**

- 320×180 internal resolution, scaled by whole numbers with nearest-neighbour filtering
- Figures 64 px tall (68 px with a crown), with scenery redrawn to match: huts about half a figure's height, a hip-high fence, trees, a distant castle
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
- Balance is untested by humans; an automated bot reached wave 2–3 and beat the boss in isolation with the 26 px version, before the move to 64 px
- In the Phaser build, the playthrough bot wins the whole game (three chapters and Conte Gabella) on every seed in both of its playing styles. Cutting first, it loses only about half a health point a game; waiting for each blow to remedy it, about four. One fendente fells a stick peasant (3 damage against 3 health), as in the demo. For good play the game is easy: balance needs human playtests, and the bot shows a perfect-timing ceiling, not what a person will manage
- Not yet adjusted to 64 px figures: the walkable ground band (y 112–170) is shallower than one figure is tall; waves of 5–6 peasants crowd the 320 px screen and waiting peasants stand off-screen; walking is slower relative to body size

**Source files**

- `demo/index.html`. Treat it as a reference for feel and tuning numbers, not as a code base to extend: the real project should start clean (see Technical plan).

## Decisions made so far

| Area | Decision | Why |
| --- | --- | --- |
| Platform | Browser game for desktop, keyboard and gamepad | Easy to share; can be wrapped with Electron or Tauri later for Steam |
| Engine | Phaser 4 with TypeScript and Vite | Plain code that AI tools handle well; current Phaser version with a faster renderer |
| Genre | Side-scrolling beat 'em up on a depth plane | Fits crowds of peasants and sword reach |
| Source | Fiore de'i Liberi only; no German or later sources | Coherence; the treatise is complete enough for a whole game |
| Tone | Satire carried by text and situation, mechanics played straight | Nobles with swords against peasants with sticks is the historical joke |
| Era look | 16-bit scale, limited palette | Readable sprites, manageable art volume |
| Resolution | 320×180, scaled by whole numbers (×4 to 720p, ×6 to 1080p, ×12 to 4K) | Genesis width at 16:9; no blur or black bars on modern screens |
| Figure size | 64 px tall (about 36% of screen height) | Close to the classic beat 'em up share (He-Man: Dragon Pearl of Destruction measures about 90–95 px of 225, about 40%) at far less art per frame |
| Art production | AI-assisted: Nano Banana for character and pose drafts, an AI sprite-sheet tool for animation frames, then a cleanup script and hand touch-up in Aseprite | Workable for a solo, AI-built project; raw AI frames drift and are not true pixel art, so cleanup is required |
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
- Cuts sweep through everyone in reach; a thrust lands on the nearest foe only (`maxTargets` in `src/data/moves.ts`). If crowds prove too easy in playtests, limit the fendente and sottano to two first
- Defence: hold a guard to block, time it to apply the remedy; a remedy opens the attacker to a punishing strike
- In guard he is planted but can turn to cover his other side; a guard covers only the front. Slow steps in guard are a candidate for an animal upgrade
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

- 64 px tall from sole to top of the head, 68 px with a crown; the demo draws them at this size
- A sword is about 42 px long, a peasant's stick 32 px, a pitchfork 50 px
- Manuscript proportions: small head, long legs in hose, short fitted doublet with low belt, pointed shoes
- Dark 1 px outline on figures, lighter lines on scenery: this contrast is what keeps the style readable
- Gold crown and garter are the brightest pixels on screen and mark rank
- Noble steel is silver, peasant weapons plain wood (the Morgan convention)
- Peasants wear knee-length tunics, hoods, caps, straw hats
- The scholar, Ser Fiorello: long dark hair and beard, blue quilted jacket with a brown belt, red and slate hose, gold garter tied below the near knee, brown gauntlets and ankle boots, scabbard at the hip. From the owner's reference image
- The foes, in the same style: stick peasants in a felt cap, full beard, rolled sleeves and patched tunic; pitchfork men in a hood with shoulder cape and bound shins; young rock throwers under a wide straw hat with a bag of stones. Each type keeps its hat and weapon so it reads at a glance, while cloth and hair vary from man to man. Conte Gabella in crown, ermine collar, gold-sprigged crimson, odd hose and pointed shoes: the most expensive thing on screen
- All are drawn in code: `src/render/bodyPose.ts` poses a skeleton, `src/render/looks.ts` holds each outfit as data, `src/render/figures.ts` paints them. Use the same looks when generating sprites

**Stages**

- Parchment ground with hatching that thickens toward the viewer; hatched ground shadows under every figure
- Ink-line villages, castles, hills with pale colour washes; a red rule framing the screen
- Scenery near the figures is drawn to their scale: a hut wall is about half a figure's height, a door about chest height, a fence about hip height; only distant things (castle, hills) are small
- Banners and HUD as red rubric headings and ink text

**Animation pipeline**

1. Pick the plays for a move from the concordance (start, contact and end poses)
2. Generate the character and key poses with Nano Banana, giving it the manuscript play as a pose reference (Getty scans are free to use; check Morgan and BnF terms first) and a reference image of the character for consistency
3. Generate in-between frames with an AI sprite-sheet tool (spritesheets.ai or similar; check its features, price and terms of use)
4. Run every frame through a cleanup script in `tools/`: downscale with nearest-neighbour to 64 px, snap colours to the palette, redraw a clean 1 px ink outline, align the feet to one anchor point, pack the sheet with JSON frame data
5. Touch up by hand in Aseprite (or LibreSprite or Pixelorama), fix poses that drifted, and tag the active (hitbox) frames
6. Where poses look wrong to a fencer, film a HEMA practitioner doing the play and correct from the video

Budget about 50–80 frames per character per weapon. Draw weapons on a separate layer where possible so one body can carry several weapons.

Known weaknesses of AI frames: blurry "fake" pixel art at about 1024 px, drift between frames (sword length, limb length, foot position), anatomically or technically wrong fencing poses, and fixed frame counts that do not match the move data. Test the pipeline on one move (the scholar's idle and a fendente) before committing to it. Steam requires disclosure of AI-generated content, and itch.io has a tag for it.

**Audio**

- Sound effects generated with jsfxr (browser-based, closest to what the demo synthesises at run time), or recorded steel
- Music: chiptune with medieval modes and instruments, made in BeepBox to start; Furnace if a more authentic 16-bit chip sound is wanted; none in the demo yet
- Browsers block sound until a key press or click, so the title screen doubles as the audio unlock

## Technical plan

Start a clean TypeScript project on Phaser 4 with Vite; port the demo's design and tuning numbers, not its code.

**Stack**

| Part | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript | Familiar from day-to-day web work; types help with move data |
| Engine | Phaser 4 | Sprite animation, input, scenes, cameras, audio, pixel-art settings (`pixelArt`, `roundPixels`) built in; the current version (stable since April 2026) with a faster WebGL renderer |
| Build | Vite | Fast dev server, simple static build |
| Art | Nano Banana and an AI sprite-sheet tool for drafts; Aseprite (about $20, or free when built from source) for cleanup | Sprite sheets plus JSON frame tags that Phaser reads; see Animation pipeline |
| Levels | Plain JSON at first; Tiled only if stages get complex | A stage is mostly a background and spawn triggers, and AI tools edit JSON directly |
| Lint and format | Biome | One fast tool instead of ESLint plus Prettier |
| Tests | Vitest for combat logic and the headless playthrough bot; Playwright later for in-browser tests if needed | Catch regressions in frame data and AI |
| CI | GitHub Actions | The repository is on GitHub; free for public repositories |
| AI coding | Claude Code with a `CLAUDE.md` in the repository | Tells every AI session the architecture rules, the Phaser 4 caveat, the Fiore accuracy rule and how to run the tests |
| Audio | jsfxr for effects, BeepBox for music | Both free and browser-based |
| Hosting | itch.io for public builds; desktop wrapper later, Tauri preferred over Electron for its smaller builds | Easy sharing, Steam option open |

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

Distances below are for the demo's original 26 px figures. The demo now multiplies them by S = 2.5 for 64 px figures (written as `reach:30*S` in its tables), along with knockback, jump heights and the rock's arc. Walking speeds grew only about 1.5× (player 2 px per frame) so the 320 px screen does not fly past, and lane depths (up and down hit tolerance) are unchanged. Frame counts are independent of size.

- Player: 12 health; fendente 9 wind-up, 5 active, 13 recovery frames, reach 30 px (75 px at 64 px figures)
- Punta reach 41 px against the pitchfork's 38 and the stick's 21 (about 102, 95 and 52 px at 64 px figures)
- Remedy window 10 frames; double-damage window 100 frames after a remedy
- Hitstop 4 frames on light hits, 7 on heavy, 10 on a remedy

## Roadmap

The work runs in four phases, and the vertical slice is the milestone that decides whether the style and combat hold up.

| Phase | Contents | Gate to leave it |
| --- | --- | --- |
| 1. Foundation (next) | Phaser + Vite project, sim core in plain TS, move data format, port the demo loop, playthrough bot | Demo parity: same feel as the HTML demo |
| 2. Vertical slice | Chapter 1 on one scrolling stage, pixel-art scholar and three peasant types, first animal upgrades, master Conte Gabella | Slice playtest: style readable, remedy fun |
| 3. Production | Chapters 2 to 4 (close play, dagger, armour, poleaxe), a master per chapter, music and saves, full four-animal tree | Content complete: all chapters playable |
| 4. Release | Polish and balance, Fiore accuracy review, itch.io build, desktop wrapper, image rights cleared | Release |

No dates are set yet; each phase ends only when its gate is met.

**First steps (Foundation)**

- [x] Set up the project: TypeScript, Vite, Phaser 4, Vitest, Biome, and a `CLAUDE.md` with the architecture rules; GitHub Actions runs lint, type check, tests and build
- [x] Write the move data format and port the demo's four strikes, block and remedy into it (`src/data/moves.ts`)
- [x] Build the fixed-step combat simulation with no Phaser imports, plus unit tests (`src/sim/`, `tests/`)
- [x] Port the stick peasant's AI (approach, hold back, attack) and the crowd rule (`src/sim/ai.ts`); write the playthrough bot and run it in GitHub Actions (`tools/`, checked by `tests/playthrough.test.ts`)
- [x] Port the demo's waves with banners, the rock thrower, the pitchfork man and Conte Gabella, with the title and end screens; the bot plays through all waves (`src/data/waves.ts`, `src/sim/waves.ts`)
- [x] Port sound and mute, and gamepad input: the demo's synthesized sounds as data (`src/data/sounds.ts`), played on simulation events (`src/audio/`); mute is remembered between visits
- [x] Rebuild the parchment stage in Phaser (`src/render/stage.ts`): the demo's village, fence, trees, castle and sky, baked into one texture
- [x] Deepen the ground band and fix crowding for 64 px figures: the horizon moved up from 106 to 92 and feet walk on y 100–172 (72 px deep, was 58); a foe whose spot would fall past the screen edge takes the other side of the player, so the crowd stays in view; a peasant mid-swing keeps his place in the crowd rule
- [ ] Test the AI art pipeline on one move: the scholar's idle and a fendente, through the cleanup script, in the game
- [x] Settle the sprite size: 64 px, tested in the demo

**Vertical slice (started)**

- [x] Chapter 1 on one scrolling street (`src/data/stage.ts`, `src/sim/waves.ts`): five screens long, the view follows the scholar forward only, locks at each fight (`at` in `src/data/waves.ts`) and is freed once the wave is cleared, with ONWARD and a manicule to send him on; Conte Gabella waits at his manor gate at the end. Drawn in three layers: the sky fixed, the far hills and castle in parallax, the street
- [x] The scholar redrawn in code after the reference image, then the three peasant types and Conte Gabella in the same style
- [ ] Pixel-art sheets for the scholar and the three peasant types, from the art pipeline
- [ ] The first animal upgrades
- [ ] Slice playtest

## Open questions and risks

**Open questions**

- [ ] Tone of the satire: deadpan dark, comedic, or a reveal of why the peasants revolt?
- [x] Final sprite size: 64 px tall at 320×180
- [ ] Chapter order: start with the sword (clearest fantasy) or follow Fiore's book order (grappling first)?
- [ ] How literal should techniques be: exact plays from the book, or simplified moves named after them?
- [ ] Local two-player co-op: in scope, and does a second scholar fit the satire?
- [ ] Does the AI art pipeline hold up after the one-move test, or is a pixel artist needed? Is there a HEMA club to film reference with?
- [ ] Phaser 4 or Godot: confirm after a one-week spike
- [ ] Commercial release or free project? This decides how carefully image rights must be cleared

**Risks**

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Art volume | 50–80 frames per character per weapon; the main schedule risk | One weapon per chapter, layered weapons, vertical slice first, AI-assisted drafts with scripted cleanup |
| AI art quality | Frames drift, poses read as wrong to fencers, some players avoid AI art | Test on one move first; scripted cleanup and hand fixes; disclose AI use on Steam and itch.io |
| Readability of the manuscript style | Depth lanes and hits hard to read on flat parchment | Keep the demo's outline contrast, shadows and ground hatching; playtest |
| Historical accuracy | HEMA players notice wrong terms or plays | Check every term against the concordance; ask a Fiore instructor to review |
| Satire landing badly | Reads as cruelty rather than critique | Keep the joke on the nobles; test the text with outside readers |
| Scope creep from the treatise | The book holds far more than a game needs | Each chapter takes a handful of plays; the rest waits |
| Image rights | Holders' terms differ | Redraw rather than trace; check Morgan and BnF terms before any release |

## References

- [Fiore de'i Liberi on Wiktenauer](https://wiktenauer.com/wiki/Fiore_de%27i_Liberi): biography, the manuscript concordance with scans and translations
- [Knightly Conduct demo](https://claude.ai/artifact/NENYTRKsWRjgD6VHYsEJ8W): the playable proof of concept
- Genre references: Golden Axe, Knights of the Round and King of Dragons for sword brawler feel; [He-Man and the Masters of the Universe: Dragon Pearl of Destruction](https://store.steampowered.com/app/3749580/) (Bitmap Bureau, due February 2027) as a current retro brawler, about 400×225 with 90–95 px figures by measuring its Steam screenshots
- Tools: Phaser 4, Vite, Vitest, Biome, GitHub Actions, Claude Code, Nano Banana, an AI sprite-sheet tool, Aseprite, jsfxr, BeepBox
