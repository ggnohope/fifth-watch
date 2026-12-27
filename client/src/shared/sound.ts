import { useSyncExternalStore } from 'react';

/**
 * Every sound of the game, made on the spot with WebAudio: no files to load. Browsers allow sound only
 * after the first tap or key, so the audio context is created then and calls before it do nothing.
 */
export type Sfx = 'clack' | 'brush' | 'bell' | 'drum' | 'pebble';
/** on: everything; sfx and wind: loudness from 0 to 1. */
interface SoundPrefs { on: boolean; sfx: number; wind: number }

const KEY = 'fw.sound';
const level = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);

let prefs: SoundPrefs = (() => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SoundPrefs>;
    return { on: p.on !== false, sfx: level(p.sfx, 0.7), wind: level(p.wind, 0.35) };
  } catch {
    return { on: true, sfx: 0.7, wind: 0.35 };
  }
})();
const listeners = new Set<() => void>();

export function setSound(patch: Partial<SoundPrefs>) {
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: lasts until the page closes */
  }
  loudness();
  listeners.forEach((f) => f());
}

export function useSound(): SoundPrefs {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => prefs);
}

// ---------------------------------------------------------------- the desk

interface Desk { ctx: AudioContext; sfx: GainNode; wind: GainNode; noise: AudioBuffer }
let desk: Desk | null = null;

function open() {
  if (desk || typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  const sfx = ctx.createGain(), wind = ctx.createGain();
  sfx.connect(out);
  wind.connect(out);
  desk = { ctx, sfx, wind, noise };
  blow(desk);
  loudness();
}

function loudness() {
  if (!desk) return;
  const now = desk.ctx.currentTime;
  desk.sfx.gain.setTargetAtTime(prefs.on ? prefs.sfx : 0, now, 0.03);
  desk.wind.gain.setTargetAtTime(prefs.on ? prefs.wind * 0.22 : 0, now, 0.5);
}

for (const gesture of ['pointerdown', 'keydown']) window.addEventListener(gesture, open, { once: true, capture: true });
document.addEventListener('visibilitychange', () => {
  if (!desk) return;
  void (document.visibilityState === 'hidden' ? desk.ctx.suspend() : desk.ctx.resume());
});

// ---------------------------------------------------------------- the instruments

/** A gain that jumps to `peak` and dies away in `length` seconds. */
function fade(d: Desk, at: number, peak: number, length: number, attack = 0.002): GainNode {
  const g = d.ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + length);
  g.connect(d.sfx);
  return g;
}

function tone(d: Desk, at: number, from: number, to: number, peak: number, length: number, type: OscillatorType = 'sine') {
  const o = d.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
  o.connect(fade(d, at, peak, length));
  o.start(at);
  o.stop(at + length + 0.1);
}

function hiss(d: Desk, at: number, kind: BiquadFilterType, from: number, to: number, q: number, peak: number, length: number, attack?: number) {
  const n = d.ctx.createBufferSource(), f = d.ctx.createBiquadFilter();
  n.buffer = d.noise;
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + length);
  n.connect(f).connect(fade(d, at, peak, length, attack));
  n.start(at, Math.random() * 2);
  n.stop(at + length + (attack ?? 0) + 0.1);
}

const PLAY: Record<Sfx, (d: Desk, at: number) => void> = {
  // two pieces of hard wood
  clack(d, at) {
    for (const [dt, v] of [[0, 1], [0.045, 0.45]]) {
      hiss(d, at + dt, 'bandpass', 1900, 1500, 6, 0.7 * v, 0.05);
      tone(d, at + dt, 940, 620, 0.32 * v, 0.07, 'triangle');
    }
  },
  brush(d, at) { hiss(d, at, 'bandpass', 900, 3600, 0.9, 0.16, 0.26, 0.09); },
  // a big temple bell: partials that are not in tune with each other, the low ones ringing longest
  bell(d, at) {
    for (const [ratio, v, s] of [[0.5, 0.16, 5], [1, 0.26, 4.2], [2.02, 0.12, 2.8], [2.74, 0.09, 2], [5.38, 0.04, 0.9]]) tone(d, at, 172 * ratio, 172 * ratio, v, s);
    hiss(d, at, 'lowpass', 700, 200, 0.7, 0.18, 0.09);
  },
  drum(d, at) {
    tone(d, at, 132, 44, 0.95, 0.75);
    hiss(d, at, 'lowpass', 900, 90, 0.8, 0.5, 0.16);
  },
  pebble(d, at) {
    for (const [dt, hz, v] of [[0, 2300, 0.16], [0.07, 2850, 0.1]]) {
      tone(d, at + dt, hz, hz * 0.94, v, 0.05);
      hiss(d, at + dt, 'highpass', 3000, 3000, 1, 0.09 * v * 6, 0.02);
    }
  },
};

/** Wind over the yard: noise behind a filter that wanders, never twice the same. */
function blow(d: Desk) {
  const n = d.ctx.createBufferSource(), f = d.ctx.createBiquadFilter(), g = d.ctx.createGain();
  n.buffer = d.noise;
  n.loop = true;
  f.type = 'bandpass';
  f.frequency.value = 320;
  f.Q.value = 0.8;
  g.gain.value = 0.5;
  n.connect(f).connect(g).connect(d.wind);
  n.start();
  const gust = () => {
    const now = d.ctx.currentTime, strength = Math.random();
    f.frequency.setTargetAtTime(220 + 420 * strength, now, 2.2);
    g.gain.setTargetAtTime(0.25 + 0.75 * strength, now, 1.8);
    setTimeout(gust, 3000 + Math.random() * 5000);
  };
  gust();
}

/** Plays a sound, perhaps a little later (seconds). */
export function sfx(id: Sfx, delay = 0) {
  if (!desk || !prefs.on || !prefs.sfx || desk.ctx.state !== 'running') return;
  PLAY[id](desk, desk.ctx.currentTime + 0.01 + delay);
}
