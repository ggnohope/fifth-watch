import { useState } from 'react';
import type { HouseId } from '../../shared/types';

/** Whom you take for which house: your own pencil marks, kept on this device until the round is over. */
export type Marks = Record<number, HouseId>;
interface Saved { room: string; round: number; marks: Marks }
const KEY = 'fw.marks';

function load(room: string, round: number): Marks {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    return s && s.room === room && s.round === round ? s.marks : {};
  } catch {
    return {};
  }
}

export function useMarks(room: string, round: number): [Marks, (seat: number, h: HouseId | null) => void] {
  const [state, setState] = useState<Saved>(() => ({ room, round, marks: load(room, round) }));
  // Scrolls are dealt anew every round, so old guesses mean nothing.
  const marks = state.round === round && state.room === room ? state.marks : {};
  const set = (seat: number, h: HouseId | null) => {
    const next = { ...marks };
    if (h) next[seat] = h;
    else delete next[seat];
    const saved = { room, round, marks: next };
    setState(saved);
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* private mode: lasts until the page closes */
    }
  };
  return [marks, set];
}
