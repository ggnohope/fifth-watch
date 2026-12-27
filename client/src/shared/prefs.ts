import { useSyncExternalStore } from 'react';

/** Choices of this player on this device: how fast the table moves and how much it may draw. */
export type Speed = 'normal' | 'fast' | 'off';
export type Tier = 'auto' | 'high' | 'mid' | 'low';
interface Prefs { speed: Speed; tier: Tier }

const KEY = 'fw.prefs';
const SPEEDS: Speed[] = ['normal', 'fast', 'off'];
export const TIERS: Tier[] = ['auto', 'high', 'mid', 'low'];

let prefs: Prefs = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const d: Prefs = { speed: still ? 'off' : 'normal', tier: 'auto' };
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return { speed: SPEEDS.includes(p.speed!) ? p.speed! : d.speed, tier: TIERS.includes(p.tier!) ? p.tier! : d.tier };
  } catch {
    return d;
  }
})();
const listeners = new Set<() => void>();

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: lasts until the page closes */
  }
  listeners.forEach((f) => f());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => prefs);
}

/** The table's speed number: 0 shows every change at once. */
export const speedOf = (s: Speed) => ({ normal: 1, fast: 2, off: 0 })[s];
