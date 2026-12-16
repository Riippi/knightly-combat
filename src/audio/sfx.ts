import { type Note, SOUNDS, type SoundId } from '../data/sounds';

const MUTE_KEY = 'knightly-conduct.muted';

/**
 * Plays the synthesized sounds in src/data/sounds.ts through Web Audio.
 * Browsers only allow sound after the player has pressed something, so the
 * audio context starts on the first key, click or tap (`wake`). Mute is
 * remembered between visits.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  muted: boolean;

  constructor() {
    this.muted = readMuted();
  }

  /** Starts or resumes audio; call from a user gesture. */
  wake(): void {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        const n = Math.floor(this.ctx.sampleRate * 0.5);
        this.noiseBuffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null; // no audio in this browser; the game plays on silently
    }
  }

  toggleMute(): void {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // storage may be blocked; mute still works for this visit
    }
  }

  play(id: SoundId): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    for (const note of SOUNDS[id]) this.note(ctx, note);
  }

  private note(ctx: AudioContext, n: Note): void {
    const t = ctx.currentTime + (n.at ?? 0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(n.vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
    gain.connect(ctx.destination);
    if (n.kind === 'tone') {
      const osc = ctx.createOscillator();
      osc.type = n.wave;
      osc.frequency.setValueAtTime(n.freq, t);
      if (n.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, n.freq * n.slide), t + n.dur);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + n.dur);
    } else if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = n.freq;
      src.connect(filter);
      filter.connect(gain);
      src.start(t);
      src.stop(t + n.dur);
    }
  }
}

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
