/**
 * Figures in motion. An animation tells for every moment which pose somebody holds and where he stands; here the change
 * from one pose to the next becomes a movement, and small steps in place or turn between them are smoothed out.
 */
import { BIG } from '../layout';
import { M } from '../math';
import type { Mat, Mesh, Solid, Stage, Vec } from '../stage';
import { spotOf, wrap } from './ground';
import { ease, lerp } from './motion';

/** One moment of somebody: his pose, where he stands (p, h: heading), how far he leans and how he is stretched or squashed. */
export interface Act { seat: number; pose: string; bare?: boolean; p: Vec; h: number; lean?: number; sq?: number }
export type Role = (s: number) => Act | null;

/** Seconds it takes to get into a pose, if there is time; heavy bodies go slowly, blades fast. */
const INTO: Record<string, number> = { '': 0.2, ready: 0.18, run: 0.11, run2: 0.11, leap: 0.16, strike: 0.16, slash: 0.07, sheathe: 0.22, startled: 0.11, walk: 0.3, walk2: 0.3, raised: 0.42, chop: 0.08, struck: 0.09, knees: 0.17, slump: 0.24, rise: 0.22, bow: 0.24, kneel: 0.24 };
/** Further apart than this two moments are two pictures, not one movement. */
const LEAP = 0.75;
const STEP = 0.01;

const same = (a: Act | null, b: Act | null) => a === b || (!!a && !!b && a.pose === b.pose && !!a.bare === !!b.bare && a.seat === b.seat);
export const modelOf = ({ p, h, lean = 0, sq = 1 }: Act): Mat => {
  const w = BIG / Math.sqrt(sq);
  return M.chain(M.t(p[0], p[1], p[2]), M.ry(h), M.rx(lean), M.s(w, BIG * sq, w));
};
const meshOf = (st: Stage, a: Act): Mesh => st.figure(a.seat, a.pose, a.bare);

/** A change of pose: when, out of which moment, how long it takes, and what is left of the step in place, turn, lean and height. */
interface Change { /** The last moment of the old pose. */ at: number; from: Act; takes: number; p: Vec; h: number; lean: number; sq: number }

/** Somebody as he is drawn from second to second. len: how long the animation is. */
export function actor(st: Stage, role: Role, len: number): (s: number) => Solid | null {
  // Where poses change, to within a fraction of a millisecond.
  const cuts: [number, number][] = [];
  let last = role(0);
  for (let s = STEP; s < len + STEP; s += STEP) {
    const now = role(s);
    if (!same(last, now)) {
      let lo = s - STEP,
        hi = s;
      for (let k = 0; k < 8; k++) {
        const m = (lo + hi) / 2;
        if (same(role(m), last)) lo = m;
        else hi = m;
      }
      cuts.push([lo, hi]);
    }
    last = now;
  }
  const changes = cuts.flatMap(([at, after], k): Change[] => {
    const from = role(at),
      to = role(after);
    if (!from || !to || Math.hypot(from.p[0] - to.p[0], from.p[1] - to.p[1], from.p[2] - to.p[2]) > LEAP) return [];
    const takes = Math.min(INTO[to.pose] ?? 0.15, (cuts[k + 1]?.[0] ?? len) - at);
    return [{ at, from, takes, p: from.p.map((v, i) => v - to.p[i]), h: wrap(from.h - to.h), lean: (from.lean ?? 0) - (to.lean ?? 0), sq: (from.sq ?? 1) - (to.sq ?? 1) }];
  });
  return (s) => {
    const now = role(s);
    if (!now) return null;
    const c = changes.find((x) => s >= x.at && s < x.at + x.takes);
    if (!c) return { mesh: meshOf(st, now), model: modelOf(now) };
    const u = ease((s - c.at) / c.takes),
      left = 1 - u,
      act: Act = { ...now, p: now.p.map((v, i) => v + c.p[i] * left), h: now.h + c.h * left, lean: (now.lean ?? 0) + c.lean * left, sq: (now.sq ?? 1) + c.sq * left };
    return { mesh: st.R.pair(meshOf(st, c.from), meshOf(st, now)), model: modelOf(act), mix: u };
  };
}

/** From one moment into a mesh of the table's own (somebody who falls and then lies as the table draws him): u 0..1. */
export const into = (st: Stage, from: Act, mesh: Mesh, model: Mat, u: number): Solid =>
  u >= 1 ? { mesh, model } : { mesh: st.R.pair(meshOf(st, from), mesh), model: modelOf(from), model2: model, mix: Math.max(1e-3, u) };

/** Somebody at his own place at the table. */
export function atHome(st: Stage, seat: number, pose: string, { by = 0, sq = 1, lean = 0 } = {}): Act {
  const { p, h } = spotOf(st.stand(seat));
  return { seat, pose, p, h: h + by, sq, lean };
}
/** Between two numbers, softly: a turn towards somebody and back. */
export const softly = (s: number, t0: number, takes: number, a: number, b: number) => lerp(a, b, ease((s - t0) / takes));
