/** The players' figures: who wears what, where they stand and how they lie when they have fallen. */
import { Geo } from '../geo';
import { AT, BIG, SIDE, type Layout } from '../layout';
import { M, PI, rng, smooth, TAU, type Mat } from '../math';
import type { Renderer } from '../renderer';
import type { Mesh } from '../stage';
import { hatOnly, INK_LOOK, INK_SIZE, inkNinja } from './ninja';
import { DRY, heap, INK, RED, WET, windAt } from './tools';

/** By seat number, so that everybody at the table sees the same figure for a player. */
const HATS = ['hood', 'cone', 'topknot', 'horns', 'wide', 'tail', 'ribbon', 'basket', 'fox', 'crest', 'veil'];
const SASHES = ['#b9a7c9', '#a8894f', '#7d8f5a', '#6f86ad', '#c48a96', '#d9d2c2', '#8a6ea6', '#8f9aa8', '#b98f7a', '#6d8f8f', '#a58ab8'];
/** How high a standing figure reaches with its hat. */
const TOP: Record<string, number> = { cone: 1.98, horns: 1.86, tail: 1.45, ribbon: 1.4, basket: 1.85, crest: 1.95, veil: 1.8 };
/** Bare-headed ones have no stance of their own among the usual ones. */
const USUAL: Record<string, string> = { topknot: 'ready' };

/** Hair is not a hat: these heads have nothing to lose. */
const HAIR = ['topknot', 'tail', 'ribbon'];
/** How a hat comes to rest in the snow: height of its middle, tilt forward and to the side. */
const REST: Record<string, [number, number, number]> = { hood: [0.1, 1.2, 0.3], cone: [0.1, 0.5, 0.35], horns: [0.13, 0.9, 0.5], wide: [0.08, 0.35, 0.3], basket: [0.16, 1.45, 0.2], fox: [0.1, -1.2, 0.2], crest: [0.13, 0.8, -0.5], veil: [0.1, 0.45, 0.3] };

export const hatOf = (seat: number) => HATS[seat % HATS.length];
export const hasHat = (seat: number) => !HAIR.includes(hatOf(seat));
export const sashOf = (seat: number) => SASHES[seat % SASHES.length];
/** Where a name tag belongs above a seat. Yours is beside you: over your head it would cover the middle, where things are shown. */
export const tagAt = (L: Layout, place: number, seat: number, alive: boolean) =>
  !place ? L.seatP(0, 2.05, 0.3, 3.75) : alive ? L.seatP(place, 0, TOP[hatOf(seat)] ?? 1.72, AT.figure) : M.pt(lieM(L, place), [0, 0.5, 0]).slice(0, 3);

export const standM = (L: Layout, place: number): Mat => M.chain(L.seatM(place, place ? 0 : SIDE, 0, AT.figure), M.ry(PI), M.s(BIG));
/** Where a fallen one lies, in its place's space: forward, away from the table; you fall sideways, or your desk would hide you. */
const fall = (place: number): Mat => (place ? M.chain(M.t(0.05, 0.015, 4.2), M.ry(0.3)) : M.chain(M.t(0.42, 0.03, 3.5), M.ry(-PI / 2 + 0.06)));
export const lieM = (L: Layout, place: number): Mat => M.chain(L.seatM(place), fall(place), M.s(BIG));

/**
 * The things about the fallen are laid out in a place's space round a body that lies as at any place but yours: this moves
 * them to where the body really is. Yours lies across, so blade and sash need a turn of their own to stay in sight.
 */
const about = (place: number): Mat => M.chain(fall(place), M.ry(-0.3), M.t(-0.05, -0.015, -4.2));
export const sashLiesM = (L: Layout, place: number): Mat => M.mul(L.seatM(place), place ? about(place) : M.t(-0.28, 0, -1.12));
/** A step from the fallen one, on the side of the table; yours lies beyond your head. */
export function hatLiesM(L: Layout, place: number, seat: number): Mat {
  const [y, x, z] = REST[hatOf(seat)] ?? [0.12, 0.6, 0.3];
  return M.chain(place ? L.seatM(place, 0.62, y, 3.86) : L.seatM(0, -1.62, y, 3.6), M.ry(seat * 1.3 + 0.6), M.rx(x), M.rz(z));
}
/** The hat alone, in world size. */
export function hatMesh(R: Renderer, seat: number): Mesh {
  const g = new Geo();
  g.at(M.s(INK_SIZE * BIG), () => hatOnly(g, hatOf(seat), '#a9b0bd', { ...INK_LOOK, snow: false, detail: 0.5 }));
  g.tex(null);
  return R.mesh(g);
}

/** A figure in its own space, feet on y = 0, facing +z. pose '': the usual one of its hat; bare: without the hat. */
export function figureMesh(R: Renderer, L: Layout, place: number, seat: number, pose: string, bare: boolean): Mesh {
  const g = new Geo(),
    hat = hatOf(seat);
  inkNinja(g, { hat, sash: sashOf(seat), dead: false }, seat * 3 + 1, windAt(L.angle(place) + PI), { pose: pose || USUAL[hat], bare, look: { detail: L.n > 7 ? 0.42 : 0.55 } });
  g.tex(null);
  return R.mesh(g);
}
/** Snow round the feet of a standing figure, in its place's space. */
export function footSnow(g: Geo, place: number) {
  const r = rng(place + 3);
  g.at(M.t(place ? 0 : SIDE, 0, AT.figure), () => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + r();
      heap(g, Math.sin(a) * 0.3, Math.cos(a) * 0.28, 0.3 + r() * 0.1, 0.26, 0.05, k + place * 7, -0.015);
    }
  });
}
/** What tells that somebody has fallen, in his place's space: snow that begins to cover him, his blade, and one red sash. */
export function shroud(g: Geo, place: number) {
  g.at(about(place), () => {
    for (const [x, z, a, b, h, s] of [[-0.06, 3.98, 0.34, 0.26, 0.29, 1], [0.2, 4.4, 0.2, 0.28, 0.25, 2], [-0.3, 3.72, 0.26, 0.3, 0.12, 3], [0.46, 3.95, 0.24, 0.34, 0.12, 4], [0.3, 4.66, 0.24, 0.16, 0.12, 5], [0, 4.45, 0.2, 0.26, 0.11, 6]]) heap(g, x, z, a, b, h, s);
  });
  g.tex(null).at(place ? about(place) : M.t(-0.2, 0, -0.62), () => {
    g.at([M.t(-0.62, -0.1, 4.0), M.rz(0.2), M.rx(-0.16)], () => {
      g.set('#d5d8dd', WET).box(0.045, 0.72, 0.016, 0.006);
      g.set(INK, WET).at(M.t(0, 0.72, 0), () => g.box(0.15, 0.035, 0.06, 0.012)).at(M.t(0, 0.75, 0), () => g.box(0.045, 0.28, 0.035, 0.012));
    });
  });
  g.at(place ? about(place) : M.t(-0.28, 0, -1.12), () => {
    g.set(RED, DRY).surf((u, v) => {
      const x = -0.02 - 1.0 * u + 0.1 * Math.sin(u * 5),
        z = 4.56 + 0.17 * Math.sin(u * 6.5 + 0.6) + 0.12 * u,
        w = 0.075 * (1 - 0.25 * u + 0.2 * Math.sin(u * 13));
      return [x, 0.022 + 0.05 * Math.max(0, Math.sin(u * 14)) * (1 - u * 0.4) + 0.12 * (1 - smooth(0, 0.12, u)), z + (v - 0.5) * 2 * w];
    }, 40, 4, { two: true });
  });
  for (const [x, z, a, b, s] of [[-1.0, 2.44, 0.2, 0.12, 7], [0.96, 3.06, 0.17, 0.2, 8], [-0.36, 3.16, 0.24, 0.1, 9], [0.36, 2.4, 0.15, 0.09, 10], [-1.02, 3.1, 0.16, 0.14, 11]]) heap(g, x, z, a, b, 0.045, s, 0.066);
}
