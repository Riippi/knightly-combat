import type { MoveDef } from '../data/moves';
import { S } from '../sim/constants';
import type { Fighter } from '../sim/types';

export interface WeaponPose {
  /** Weapon angle in degrees: 0 points forward, negative is raised. */
  angle: number;
  /** How far the hands push forward, px (thrusts). */
  ext: number;
  /** Draw a swing trail this tick. */
  trail: boolean;
}

const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
const ease = (k: number) => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
const easeOut = (k: number) => 1 - (1 - clamp01(k)) ** 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function restAngle(f: Fighter, tick: number): number {
  if (f.kind === 'scholar') return -25 + Math.sin((tick + f.id * 17) / 22) * 2;
  return -55;
}

/** Weapon pose through a strike: raise in the wind-up, cut through the active ticks, recover. */
export function attackPose(m: MoveDef, t: number, rest: number): WeaponPose {
  const [from, to] = m.arc;
  if (t <= m.windup) {
    const k = ease(t / m.windup);
    return { angle: lerp(rest, from, k), ext: m.thrust ? -5 * S * k : 0, trail: false };
  }
  if (t <= m.windup + m.active) {
    const k = easeOut((t - m.windup) / m.active);
    return { angle: lerp(from, to, k), ext: m.thrust ? (-5 + 15 * k) * S : 0, trail: !m.thrust };
  }
  const k = ease((t - m.windup - m.active) / m.recovery);
  return { angle: lerp(to, rest, k), ext: m.thrust ? 10 * S * (1 - k) : 0, trail: false };
}

export function weaponPose(f: Fighter, tick: number, tOffset = 0): WeaponPose {
  const rest = restAngle(f, tick);
  const t = f.t - tOffset;
  if (f.state === 'attack' && f.attack) return attackPose(f.attack.move, t, rest);
  if (f.state === 'guard') return { angle: -82, ext: S, trail: false };
  if (f.state === 'hurt') return { angle: rest + 40, ext: -2 * S, trail: false };
  if (f.state === 'stun') return { angle: 70, ext: -2 * S, trail: false };
  if (f.state === 'down') return { angle: 80, ext: -2 * S, trail: false };
  return { angle: rest, ext: 0, trail: false };
}
