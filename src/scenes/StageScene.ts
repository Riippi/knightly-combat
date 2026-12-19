import * as Phaser from 'phaser';
import { cueFor } from '../audio/cues';
import { Sfx } from '../audio/sfx';
import { FIGHTERS } from '../data/fighters';
import { MOVES } from '../data/moves';
import { STAGE } from '../data/stage';
import { WAVES } from '../data/waves';
import { ActionLatch } from '../input/actionLatch';
import { GamepadInput } from '../input/gamepad';
import { bindKeyboard } from '../input/keyboard';
import { type Gfx, GOLD, HALO, INK, INK_BLUE, RUBRIC, rect } from '../render/draw';
import { drawFighter, drawShadow, drawTrails } from '../render/figures';
import { haloText, text, textWidth } from '../render/pixelFont';
import { drawFar, drawFrame, drawSky, drawStreet, FAR_WIDTH } from '../render/stage';
import { SCREEN_H, SCREEN_W } from '../sim/constants';
import { FixedStep } from '../sim/fixedStep';
import { type Fighter, NO_ACTIONS, type SimEvent, type World } from '../sim/types';
import { startWaves } from '../sim/waves';
import { addFighter, createWorld, drainEvents, getFighter, getPlayer, step } from '../sim/world';

interface Popup {
  text: string;
  x: number;
  y: number;
  color: number;
  life: number;
  age: number;
}

type Mode = 'title' | 'play' | 'defeat' | 'victory';

/** Said over a felled peasant now and then. The satire is the nobles', at their own expense. */
const QUIPS = [
  'TAX COLLECTED',
  'CHIVALRY!',
  'NOBLESSE OBLIGE',
  'FEUDALISM WORKS',
  'THE MANOR THANKS YOU',
  'A GLORIOUS DEED, SAYS THE CHRONICLE',
  'HE HAD IT COMING. PROBABLY.',
  'FOR GOD AND RENT',
  'THE ART IS NOT FOR VILLANI',
];

const BANNER_TICKS = 180;
const WASH = 0xefe2bf;

/**
 * The village: the demo's game. A title, three chapters of peasants, then
 * Conte Gabella; deposed or crowned at the end. Simulation in src/sim,
 * drawing in src/render; this scene connects them and keeps the screens.
 */
export class StageScene extends Phaser.Scene {
  private world!: World;
  private readonly clock = new FixedStep();
  private readonly latch = new ActionLatch();
  private readonly pad = new GamepadInput();
  private readonly sfx = new Sfx();
  /** The fight, which shakes on heavy blows; the HUD and screens sit still on their own layer. */
  private gfx!: Gfx;
  private hud!: Gfx;
  private mode: Mode = 'title';
  /** Ticks since the game ended, so a held key does not skip the end screen. */
  private endTicks = 0;
  /** Ticks shown, for blinking text; runs on every screen. */
  private frames = 0;
  private paused = false;
  private shake = 0;
  private popups: Popup[] = [];
  private felled = 0;
  private bossId = -1;
  private banner = -1;
  private bannerTicks = 0;
  private crowned = false;

  constructor() {
    super('stage');
  }

  create(): void {
    this.world = this.newWorld();
    // the stage's layers are drawn once and baked into textures, so their pixels are not redrawn every frame
    this.layer('sky', SCREEN_W, drawSky).setScrollFactor(0);
    this.layer('far', FAR_WIDTH, drawFar).setScrollFactor(STAGE.farParallax);
    this.layer('street', STAGE.length, drawStreet);
    this.gfx = this.add.graphics();
    this.hud = this.add.graphics().setScrollFactor(0);
    bindKeyboard(this, this.latch, {
      onPause: () => this.togglePause(),
      onStart: () => this.tryBegin(),
      onMute: () => this.sfx.toggleMute(),
      onAnyKey: () => this.sfx.wake(),
    });
    this.input.on('pointerdown', () => this.sfx.wake());
  }

  /** Bakes one layer of the stage into a texture and places it. */
  private layer(key: string, width: number, draw: (g: Gfx) => void): Phaser.GameObjects.Image {
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      draw(g);
      g.generateTexture(key, width, SCREEN_H);
      g.destroy();
    }
    return this.add.image(0, 0, key).setOrigin(0, 0);
  }

  /** Enter, Space or Start: begin from the title, or play again once an end screen has settled. */
  private tryBegin(): boolean {
    const ended = this.mode === 'defeat' || this.mode === 'victory';
    if (this.mode !== 'title' && !(ended && this.endTicks > 40)) return false;
    this.begin();
    return true;
  }

  private togglePause(): void {
    if (this.mode === 'play') this.paused = !this.paused;
  }

  /** Start begins or pauses; A (cut) also begins from the menus, as in the demo. */
  private pollPad(): void {
    this.pad.poll(this.latch, {
      onStart: () => {
        this.sfx.wake();
        if (!this.tryBegin()) this.togglePause();
      },
      onMute: () => this.sfx.toggleMute(),
      onCut: () => {
        this.sfx.wake();
        // the A that begins the game is not also the first cut
        if (this.mode !== 'play' && this.tryBegin()) this.latch.sample();
      },
    });
  }

  /** A fresh village with only the scholar in it; the waves start when play begins. */
  private newWorld(): World {
    const world = createWorld((Math.random() * 2 ** 32) >>> 0);
    addFighter(world, 'scholar', 70, 142, 1);
    return world;
  }

  private begin(): void {
    this.world = this.newWorld();
    startWaves(this.world, firstWave());
    this.mode = 'play';
    this.paused = false;
    this.endTicks = 0;
    this.popups = [];
    this.felled = 0;
    this.bossId = -1;
    this.banner = -1;
    this.crowned = false;
    this.latch.releaseAll();
  }

  override update(_time: number, delta: number): void {
    this.pollPad();
    const ticks = this.clock.advance(delta);
    for (let i = 0; i < ticks; i++) {
      this.frames++;
      // presses on the title, the end screens and while paused are not carried into play
      const actions = this.latch.sample();
      if (this.mode === 'title' || this.paused) continue;
      step(this.world, this.mode === 'play' ? actions : NO_ACTIONS);
      for (const e of drainEvents(this.world)) this.onEvent(e);
      this.afterTick();
    }
    this.draw();
  }

  private afterTick(): void {
    if (this.mode === 'defeat' || this.mode === 'victory') this.endTicks++;
    const p = getPlayer(this.world);
    if (this.mode === 'play' && p.state === 'down' && p.t > 100) {
      this.mode = 'defeat';
      this.endTicks = 0;
    }
    if (this.bannerTicks > 0) this.bannerTicks--;
    for (const pop of this.popups) {
      pop.age++;
      pop.y -= 0.3;
    }
    this.popups = this.popups.filter((pop) => pop.age < pop.life);
    if (this.shake > 0) this.shake--;
  }

  private popup(text: string, f: Fighter | undefined, color: number, life = 45, rise = 80): void {
    if (f) this.popups.push({ text, x: f.x, y: f.y - rise, color, life, age: 0 });
  }

  private onEvent(e: SimEvent): void {
    const w = this.world;
    const cue = cueFor(e, w);
    if (cue) this.sfx.play(cue);
    switch (e.type) {
      case 'strike': {
        const f = getFighter(w, e.fighter);
        const label = MOVES[e.move].label;
        if (!f || !label) break;
        if (f.id === w.playerId)
          this.popup(label + (e.doubled ? ' X2' : ''), f, e.doubled ? RUBRIC : INK_BLUE);
        else if (FIGHTERS[f.kind].ai === 'master') this.popup(label, f, RUBRIC, 40, 84);
        break;
      }
      case 'remedy':
        this.popup(
          e.move === 'colpoDiVillano' ? 'COLPO DI VILLANO REMEDIED!' : 'REMEDIED!',
          getFighter(w, e.defender),
          INK_BLUE,
          70,
        );
        break;
      case 'beaten':
        this.popup('THE MASTER BEATS IT ASIDE!', getFighter(w, e.defender), RUBRIC, 60);
        break;
      case 'hit':
        this.shake = Math.max(this.shake, e.target === w.playerId ? 8 : e.heavy ? 6 : 3);
        break;
      case 'down': {
        const f = getFighter(w, e.fighter);
        if (!f || f.id === w.playerId) break;
        if (FIGHTERS[f.kind].ai === 'master') {
          this.shake = 12;
          this.popup('CONTE GABELLA YIELDS!', f, RUBRIC, 120, 84);
          break;
        }
        this.felled++;
        this.shake = Math.max(this.shake, 6);
        if (Math.random() < 0.45) {
          this.popup(QUIPS[Math.floor(Math.random() * QUIPS.length)] ?? 'TAX COLLECTED', f, INK, 70, 76);
        }
        break;
      }
      case 'spawn': {
        const f = getFighter(w, e.fighter);
        if (f && FIGHTERS[f.kind].ai === 'master') {
          this.bossId = f.id;
          const says = 'THIS VILLAGE PAYS ITS TAXES TO ME!';
          this.popups.push({
            text: says,
            x: w.viewX + SCREEN_W - 90,
            y: f.y - 88,
            color: RUBRIC,
            life: 140,
            age: 0,
          });
        }
        break;
      }
      case 'wave':
        this.banner = e.index;
        this.bannerTicks = BANNER_TICKS;
        break;
      case 'victory':
        this.mode = 'victory';
        this.endTicks = 0;
        this.crowned = true;
        break;
      default:
        break;
    }
  }

  private draw(): void {
    const g = this.gfx;
    const w = this.world;
    g.clear();
    this.hud.clear();
    this.cameras.main.scrollX = Math.round(w.viewX);
    if (this.mode === 'title') {
      this.drawTitle(this.hud);
      return;
    }
    const s = this.shake > 0 ? Math.min(3, this.shake / 2) : 0;
    g.setPosition(
      s ? Math.round((Math.random() * 2 - 1) * s) : 0,
      s ? Math.round((Math.random() * 2 - 1) * s) : 0,
    );

    for (const f of w.fighters) drawShadow(g, f);
    for (const r of w.projectiles) shadow(g, r.x, r.y, r.z, 8);
    const things: { y: number; draw: () => void }[] = [
      ...w.fighters.map((f) => ({ y: f.y, draw: () => this.drawOne(g, f) })),
      ...w.projectiles.map((r) => ({
        y: r.y,
        draw: () => {
          const x = Math.round(r.x);
          const y = Math.round(r.y - r.z);
          rect(g, x - 3, y - 3, 7, 7, INK);
          rect(g, x - 2, y - 2, 5, 5, 0x9a9690);
          rect(g, x - 2, y - 2, 2, 2, 0xd0ccc4);
        },
      })),
    ];
    for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
    for (const pop of this.popups) {
      const alpha = pop.age > pop.life - 12 ? (pop.life - pop.age) / 12 : 1;
      const half = textWidth(pop.text) / 2;
      const x = Math.min(w.viewX + SCREEN_W - half - 3, Math.max(w.viewX + half + 3, pop.x));
      haloText(g, pop.text, x, Math.round(pop.y), pop.color, 1, 'center', alpha);
    }

    this.drawHud(this.hud);
  }

  private drawOne(g: Gfx, f: Fighter): void {
    const tick = this.world.tick;
    drawFighter(g, f, tick);
    drawTrails(g, f, tick);
    const wild = f.kind === 'stick' && f.state === 'attack' && f.attack && f.t <= f.attack.move.windup;
    if (wild && (f.t >> 2) % 2 === 0) haloText(g, 'VILLANO!', f.x, f.y - f.z - 76, RUBRIC, 1, 'center');
  }

  private drawHud(g: Gfx): void {
    drawFrame(g);
    const p = getPlayer(this.world);
    haloText(g, this.crowned ? 'SER FIORELLO, MASTER' : 'SER FIORELLO, SCHOLAR', 5, 5, INK);
    for (let i = 0; i < p.maxHp; i++) {
      rect(g, 5 + i * 6, 12, 6, 5, INK);
      rect(g, 6 + i * 6, 13, 4, 3, 0xefe2c0);
      if (p.hp >= i + 1) rect(g, 6 + i * 6, 13, 4, 3, RUBRIC);
      else if (p.hp > i) rect(g, 6 + i * 6, 13, 2, 3, RUBRIC);
    }
    haloText(g, `STANCE: ${stanceName(p)}`, 5, 20, INK_BLUE);
    if (p.openingTicks > 0 && (this.frames >> 3) % 2) haloText(g, 'OPENING: NEXT STRIKE X2', 5, 27, RUBRIC);

    const run = this.world.waves;
    const wave = run ? WAVES[run.index] : undefined;
    const chapters = WAVES.filter((wv) => !wv.boss).length;
    const where = wave?.boss ? 'THE MASTER' : `CHAPTER ${(run?.index ?? 0) + 1}/${chapters}`;
    haloText(g, where, SCREEN_W - 5, 5, INK, 1, 'right');
    haloText(g, `PEASANTS FELLED: ${this.felled}`, SCREEN_W - 5, 12, INK, 1, 'right');
    if (this.sfx.muted) haloText(g, 'SOUND OFF (M)', SCREEN_W - 5, 172, 0x6a5434, 1, 'right');

    const boss = getFighter(this.world, this.bossId);
    if (boss && (boss.state !== 'down' || boss.t < 60)) {
      haloText(g, FIGHTERS.gabella.name, SCREEN_W / 2, 5, RUBRIC, 1, 'center');
      const x = SCREEN_W / 2 - 50;
      rect(g, x - 1, 12, 102, 6, INK);
      rect(g, x, 13, 100, 4, 0xefe2c0);
      rect(g, x, 13, Math.max(0, Math.round((100 * boss.hp) / boss.maxHp)), 4, RUBRIC);
    }

    if (run?.phase === 'onward' && !run.won && (this.frames >> 4) % 2) onward(g);
    this.drawBanner(g);
    if (this.paused) {
      band(g, 70, 34);
      text(g, 'PAUSED', SCREEN_W / 2, 77, RUBRIC, 2, 'center');
      text(g, 'P TO RESUME', SCREEN_W / 2, 92, INK, 1, 'center');
    }
    if (this.mode === 'defeat' && this.endTicks > 20) this.drawDefeat(g);
    if (this.mode === 'victory') this.drawVictory(g);
  }

  private drawBanner(g: Gfx): void {
    const wave = WAVES[this.banner];
    if (this.mode !== 'play' || this.bannerTicks <= 0 || !wave) return;
    const t = this.bannerTicks;
    const alpha = Math.min(1, t / 20, (BANNER_TICKS - t) / 12);
    band(g, 52, 38, alpha);
    text(g, wave.title, SCREEN_W / 2, 59, RUBRIC, 2, 'center', alpha);
    text(g, wave.sub, SCREEN_W / 2, 77, INK, 1, 'center', alpha);
  }

  private drawTitle(g: Gfx): void {
    drawFrame(g);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0xecdeba, 0.72);
    // an illuminated K for Knightly
    const rest = 'NIGHTLY CONDUCT';
    const total = 19 + 4 + textWidth(rest, 3);
    const x0 = Math.round(SCREEN_W / 2 - total / 2);
    rect(g, x0, 10, 19, 27, INK);
    rect(g, x0 + 1, 11, 17, 25, GOLD);
    rect(g, x0 + 2, 12, 15, 23, RUBRIC);
    text(g, 'K', x0 + 4, 14, GOLD, 4);
    haloText(g, rest, x0 + 23, 22, INK, 3);
    const mid = SCREEN_W / 2;
    haloText(g, 'FIOR DI BATTAGLIA EDITION', mid, 44, RUBRIC, 1, 'center');
    haloText(
      g,
      'YOU ARE A NOBLE SCHOLAR OF MASTER FIORE, WEARING HIS GOLDEN GARTER.',
      mid,
      58,
      INK,
      1,
      'center',
    );
    haloText(g, 'THEY ARE PEASANTS WITH STICKS. HISTORY CALLS THIS CHIVALRY.', mid, 66, INK, 1, 'center');
    const lines: [string, string][] = [
      ['ARROWS / WASD', 'MOVE'],
      ['J', 'CUT: FENDENTE, SOTTANO, MEZZANO'],
      ['K', 'PUNTA (THRUST). LONGEST REACH, ONE MAN'],
      ['L', 'HOLD POSTA DI FINESTRA TO BLOCK'],
      ['TAP L', 'AS A BLOW FALLS: REMEDY IT, NEXT STRIKE X2'],
      ['M', this.sfx.muted ? 'SOUND IS OFF. M TURNS IT ON' : 'SOUND ON OR OFF'],
    ];
    lines.forEach(([key, what], i) => {
      haloText(g, key, 92, 82 + i * 9, RUBRIC, 1, 'right');
      haloText(g, what, 100, 82 + i * 9, INK);
    });
    if ((this.frames >> 4) % 2) haloText(g, 'PRESS ENTER TO BEGIN', mid, 140, RUBRIC, 1, 'center');
    haloText(g, 'GAMEPAD: A CUT  X THRUST  B GUARD  START  BACK MUTES', mid, 160, 0x6a5434, 1, 'center');
  }

  private drawDefeat(g: Gfx): void {
    const mid = SCREEN_W / 2;
    band(g, 46, 84);
    text(g, 'YOU HAVE BEEN DEPOSED', mid, 54, RUBRIC, 2, 'center');
    text(g, 'THE PEASANTS NEVER READ THE FIOR DI BATTAGLIA.', mid, 74, INK, 1, 'center');
    text(g, 'IT TURNS OUT THEY DID NOT NEED TO.', mid, 82, INK, 1, 'center');
    text(g, `PEASANTS FELLED: ${this.felled}`, mid, 96, INK_BLUE, 1, 'center');
    if (this.endTicks > 40 && (this.frames >> 4) % 2)
      text(g, 'PRESS ENTER TO TRY AGAIN', mid, 114, RUBRIC, 1, 'center');
  }

  private drawVictory(g: Gfx): void {
    const mid = SCREEN_W / 2;
    band(g, 40, 92);
    text(g, 'YOU HAVE EARNED THE CROWN', mid, 48, RUBRIC, 2, 'center');
    text(g, 'CONTE GABELLA RETREATS TO HIS OTHER CASTLE.', mid, 68, INK, 1, 'center');
    text(g, `PEASANTS FELLED: ${this.felled}. NOBLES FELLED: 0.`, mid, 78, INK_BLUE, 1, 'center');
    text(g, 'THE CHRONICLERS CALL IT A GLORIOUS DAY.', mid, 88, INK, 1, 'center');
    text(g, 'THE CHRONICLERS ARE ON YOUR PAYROLL.', mid, 96, INK, 1, 'center');
    if (this.endTicks > 40 && (this.frames >> 4) % 2)
      text(g, 'PRESS ENTER TO PLAY AGAIN', mid, 116, RUBRIC, 1, 'center');
  }
}

/** The wave to start from: the first, or in development `?wave=N` (counted from 1) to try a later one. */
function firstWave(): number {
  if (!import.meta.env.DEV) return 0;
  const n = Number(new URLSearchParams(window.location.search).get('wave'));
  return Number.isInteger(n) && n > 0 ? n - 1 : 0;
}

/**
 * ONWARD with a manicule, the pointing hand scribes drew in margins: the view
 * is free and the street goes on to the right.
 */
function onward(g: Gfx): void {
  const x = SCREEN_W - 48;
  const y = 64;
  haloText(g, 'ONWARD', x - 4, y - 1, RUBRIC, 1, 'right');
  // cuff, hand and the pointing finger, inked
  rect(g, x, y - 4, 4, 9, INK);
  rect(g, x + 1, y - 3, 2, 7, GOLD);
  rect(g, x + 4, y - 3, 9, 8, INK);
  rect(g, x + 5, y - 2, 7, 6, HALO);
  rect(g, x + 6, y, 5, 1, INK);
  rect(g, x + 6, y + 2, 5, 1, INK);
  rect(g, x + 13, y - 3, 14, 3, INK);
  rect(g, x + 13, y - 2, 13, 1, HALO);
}

/** A parchment band ruled in ink and red, for banners and end screens. */
function band(g: Gfx, y: number, h: number, alpha = 1): void {
  rect(g, 0, y, SCREEN_W, h, WASH, 0.94 * alpha);
  rect(g, 0, y, SCREEN_W, 1, INK, alpha);
  rect(g, 0, y + 2, SCREEN_W, 1, RUBRIC, alpha);
  rect(g, 0, y + h - 1, SCREEN_W, 1, INK, alpha);
  rect(g, 0, y + h - 3, SCREEN_W, 1, RUBRIC, alpha);
}

/** A dotted shadow on the ground under something in the air. */
function shadow(g: Gfx, x: number, y: number, z: number, w: number): void {
  const ww = Math.max(4, Math.round(w * Math.max(0.4, 1 - z / 100)));
  const x0 = Math.round(x - ww / 2);
  g.fillStyle(INK, 0.55);
  for (let i = 0; i < ww; i += 2) g.fillRect(x0 + i, Math.round(y) - 1, 1, 1);
}

function stanceName(p: Fighter): string {
  switch (p.state) {
    case 'guard':
      return 'POSTA DI FINESTRA';
    case 'attack':
      return 'STRIKING';
    case 'stun':
      return 'DISHONOURED';
    case 'hurt':
      return 'OUCH';
    case 'down':
      return 'DEPOSED';
    default:
      return 'POSTA LONGA';
  }
}
