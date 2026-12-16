import * as Phaser from 'phaser';
import { MOVES } from '../data/moves';
import { ActionLatch } from '../input/actionLatch';
import { bindKeyboard } from '../input/keyboard';
import { type Gfx, INK, INK_BLUE, RUBRIC, rect } from '../render/draw';
import { drawFighter, drawShadow, drawTrails } from '../render/figures';
import { haloText, textWidth } from '../render/pixelFont';
import { drawStage } from '../render/stage';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from '../sim/constants';
import { FixedStep } from '../sim/fixedStep';
import { random } from '../sim/random';
import type { Fighter, SimEvent, World } from '../sim/types';
import { addFighter, createWorld, drainEvents, getFighter, getPlayer, step } from '../sim/world';

interface Popup {
  text: string;
  x: number;
  y: number;
  color: number;
  life: number;
  age: number;
}

/**
 * The training yard: the scholar, a pell to cut at, and three peasants. The
 * nearest two close in and swing their colpo di villano; the third waits his
 * turn. A felled peasant is carried off and another walks in from the edge.
 * Simulation in src/sim, drawing in src/render; this scene only connects them.
 */
export class StageScene extends Phaser.Scene {
  private world!: World;
  private readonly clock = new FixedStep();
  private readonly latch = new ActionLatch();
  private gfx!: Gfx;
  private paused = false;
  private shake = 0;
  private popups: Popup[] = [];
  private pellHits = 0;
  /** How long each felled peasant has been lying there, by fighter id. */
  private readonly downTicks = new Map<number, number>();
  private spawnLeft = true;

  constructor() {
    super('stage');
  }

  create(): void {
    this.world = createWorld();
    addFighter(this.world, 'scholar', 110, 140, 1);
    addFighter(this.world, 'pell', 220, 140, -1);
    addFighter(this.world, 'stick', -30, 158, 1);
    addFighter(this.world, 'stick', SCREEN_W + 30, 124, -1);
    addFighter(this.world, 'stick', -60, 136, 1);
    drawStage(this.add.graphics());
    this.gfx = this.add.graphics();
    bindKeyboard(this, this.latch, { onPause: () => (this.paused = !this.paused) });
  }

  override update(_time: number, delta: number): void {
    if (!this.paused) {
      const ticks = this.clock.advance(delta);
      for (let i = 0; i < ticks; i++) {
        step(this.world, this.latch.sample());
        this.afterTick();
      }
    }
    for (const e of drainEvents(this.world)) this.onEvent(e);
    this.draw();
  }

  /** Stage rules that are not combat: felled peasants are replaced from alternating edges. */
  private afterTick(): void {
    const w = this.world;
    for (const f of [...w.fighters]) {
      if (f.kind !== 'stick' || f.state !== 'down' || f.z > 0) continue;
      const t = (this.downTicks.get(f.id) ?? 0) + 1;
      this.downTicks.set(f.id, t);
      if (t <= 120) continue;
      w.fighters = w.fighters.filter((o) => o !== f);
      this.downTicks.delete(f.id);
      const left = this.spawnLeft;
      this.spawnLeft = !left;
      const y = GROUND_MIN_Y + 8 + random(w) * (GROUND_MAX_Y - GROUND_MIN_Y - 12);
      addFighter(w, 'stick', left ? -30 : SCREEN_W + 30, y, left ? 1 : -1);
    }
    for (const p of this.popups) {
      p.age++;
      p.y -= 0.3;
    }
    this.popups = this.popups.filter((p) => p.age < p.life);
    if (this.shake > 0) this.shake--;
  }

  private popup(text: string, f: Fighter | undefined, color: number, life = 45): void {
    if (f) this.popups.push({ text, x: f.x, y: f.y - 80, color, life, age: 0 });
  }

  private onEvent(e: SimEvent): void {
    const w = this.world;
    switch (e.type) {
      case 'strike': {
        const label = MOVES[e.move].label + (e.doubled ? ' X2' : '');
        this.popup(
          label,
          getFighter(w, e.fighter),
          e.doubled ? RUBRIC : e.fighter === w.playerId ? INK_BLUE : RUBRIC,
        );
        break;
      }
      case 'remedy': {
        const villano = e.move === 'colpoDiVillano';
        this.popup(
          villano ? 'COLPO DI VILLANO REMEDIED!' : 'REMEDIED!',
          getFighter(w, e.defender),
          INK_BLUE,
          70,
        );
        break;
      }
      case 'hit': {
        const target = getFighter(w, e.target);
        if (target?.kind === 'pell') this.pellHits++;
        this.shake = Math.max(this.shake, e.heavy ? 6 : 3);
        break;
      }
      case 'down':
        this.shake = 8;
        this.popup('TAX COLLECTED', getFighter(w, e.fighter), INK, 70);
        break;
      default:
        break;
    }
  }

  private draw(): void {
    const g = this.gfx;
    const w = this.world;
    g.clear();
    const s = this.shake > 0 ? Math.min(3, this.shake / 2) : 0;
    g.setPosition(
      s ? Math.round((Math.random() * 2 - 1) * s) : 0,
      s ? Math.round((Math.random() * 2 - 1) * s) : 0,
    );

    for (const f of w.fighters) drawShadow(g, f);
    const byDepth = [...w.fighters].sort((a, b) => a.y - b.y);
    for (const f of byDepth) {
      drawFighter(g, f, w.tick);
      drawTrails(g, f, w.tick);
      if (
        f.kind === 'stick' &&
        f.state === 'attack' &&
        f.attack &&
        f.t <= f.attack.move.windup &&
        (f.t >> 2) % 2 === 0
      ) {
        haloText(g, 'VILLANO!', f.x, f.y - f.z - 76, RUBRIC, 1, 'center');
      }
    }
    for (const p of this.popups) {
      const alpha = p.age > p.life - 12 ? (p.life - p.age) / 12 : 1;
      const half = textWidth(p.text) / 2;
      const x = Math.min(SCREEN_W - half - 3, Math.max(half + 3, p.x));
      haloText(g, p.text, x, Math.round(p.y), p.color, 1, 'center', alpha);
    }
    this.drawHud(g);
  }

  private drawHud(g: Gfx): void {
    const p = getPlayer(this.world);
    haloText(g, 'SER FIORELLO, SCHOLAR', 5, 5, INK);
    for (let i = 0; i < p.maxHp; i++) {
      rect(g, 5 + i * 6, 12, 6, 5, INK);
      rect(g, 6 + i * 6, 13, 4, 3, 0xefe2c0);
      if (p.hp >= i + 1) rect(g, 6 + i * 6, 13, 4, 3, RUBRIC);
      else if (p.hp > i) rect(g, 6 + i * 6, 13, 2, 3, RUBRIC);
    }
    haloText(g, `STANCE: ${stanceName(p)}`, 5, 20, INK_BLUE);
    if (p.openingTicks > 0 && (this.world.tick >> 3) % 2)
      haloText(g, 'OPENING: NEXT STRIKE X2', 5, 27, RUBRIC);
    haloText(g, 'THE TRAINING YARD', SCREEN_W - 5, 5, INK, 1, 'right');
    haloText(g, `BLOWS ON THE PELL: ${this.pellHits}`, SCREEN_W - 5, 12, INK, 1, 'right');
    haloText(g, 'J CUT  K THRUST  L GUARD  P PAUSE', SCREEN_W / 2, 172, 0x6a5434, 1, 'center');
    if (this.paused) {
      g.fillStyle(0xefe2bf, 0.94);
      g.fillRect(0, 70, SCREEN_W, 30);
      rect(g, 0, 70, SCREEN_W, 1, INK);
      rect(g, 0, 99, SCREEN_W, 1, INK);
      haloText(g, 'PAUSED', SCREEN_W / 2, 78, RUBRIC, 2, 'center');
    }
  }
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
