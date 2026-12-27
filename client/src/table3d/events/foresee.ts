/** What the next minutes may need, made while the table rests, so that no scene has to wait for its actors in the middle. */
import type { Stage, TableState } from '../stage';
import { glow, paints, sashes } from './props';

const LETHAL = /^(sleeper|shade)|^masker6$/;
/** The poses of a killer, by the kind of his card. */
export const KILLER = (card: string) => (card.startsWith('shade') ? ['ready', 'run', 'run2', 'leap', 'strike', 'slash', 'sheathe'] : card.startsWith('sleeper') ? ['walk', 'walk2', 'strike', 'slash', 'sheathe'] : ['bow', 'walk', 'walk2', 'rise', 'raised', 'chop', 'sheathe']);
/** Those of whoever is struck: the first with his hat, the others without. */
export const STRUCK: [string, boolean][] = [['startled', false], ['struck', true], ['knees', true], ['slump', true], ['fallen', true]];

/** One small piece of work each; done again they cost nothing. */
export function foresee(st: Stage, s: TableState): (() => void)[] {
  if (s.watch < 1 || s.watch > 4) return [];
  const jobs = [() => void paints(st), () => void sashes(st), () => void glow(st, '255,236,205', 0.12)];
  if (s.watch < 2) return jobs;
  const alive = s.seats.filter((x) => x.alive);
  for (const x of alive) for (const c of x.played) if (!c.acted && LETHAL.test(c.card)) jobs.push(...KILLER(c.card).map((pose) => () => void st.figure(x.seat, pose)));
  // whom a Judge picks goes down on his knees with his hat still on
  if (alive.some((x) => x.played.some((c) => c.card === 'masker6' && !c.acted))) jobs.push(...alive.map((x) => () => void st.figure(x.seat, 'knees')));
  for (const x of alive) {
    jobs.push(...STRUCK.map(([pose, bare]) => () => void st.figure(x.seat, pose, bare)), () => void st.shroud(x.seat), () => void st.lamp(x.seat, false));
    if (st.hasHat(x.seat)) jobs.push(() => void st.hat(x.seat));
  }
  return jobs;
}
