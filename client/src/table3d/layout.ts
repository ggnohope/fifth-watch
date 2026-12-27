import { M, PI, TAU, type Mat, type Vec } from './math';

/**
 * The ring of seats. Places are counted from you: 0 is the near side (+z), then round the table to your right. In a
 * place's own space +z points outward, away from the middle, and x runs along the board.
 */
export interface Layout {
  n: number;
  /** Half the angle a board covers. */
  half: number;
  /** How far the ring has grown outward: 0 up to seven players. */
  o: number;
  angle(place: number): number;
  /** Matrix of a point in a place's space. z is counted as if there were seven players: the growth is added. */
  seatM(place: number, x?: number, y?: number, z?: number): Mat;
  /** The same point in the world. */
  seatP(place: number, x: number, y: number, z: number): Vec;
  /** Turn that makes a card on the far side read from your chair. */
  flip(place: number): number;
}

/** Up to seven the ring keeps its size; with more it grows, so that every board keeps its width. */
export function layout(n: number): Layout {
  const half = n <= 7 ? (24.3 * PI) / 180 : (PI / n) * 0.945,
    o = n <= 7 ? 0 : 1.012 / Math.tan(half) - 2.24;
  const angle = (i: number) => (i / n) * TAU,
    seatM = (i: number, x = 0, y = 0, z = 0) => M.chain(M.ry(angle(i)), M.t(x, y, z + o));
  return { n, half, o, angle, seatM, seatP: (i, x, y, z) => M.pt(seatM(i), [x, y, z]).slice(0, 3), flip: (i) => (Math.cos(angle(i)) < -0.01 ? PI : 0) };
}

/** Distances in a place's space. */
export const AT = {
  figure: 3.75, // how far out a figure stands
  row: 2.75, // the row of cards in front of it
  scroll: -0.74, // x of the house scroll in that row
  cards: [0.04, 0.66], // x of the two ninja cards
  board: 0.07, // height of the board's top
};
export const CARD = { w: 0.58, h: 0.82, t: 0.035 };
export const SCROLL = { w: 0.56, h: 0.82, t: 0.055 };
/** foot: a dark foot so high on the side of the value, so that a dark line parts two that lie on each other. */
export const PEBBLE = { r: 0.17, t: 0.12, foot: 0.034 };
/** The Honor of the others lies in stacks of so many, a little bigger than yours: everybody counts it from his chair. */
export const STACK = { high: 5, big: 1.25 };
/** Your own figure steps aside, so that it does not stand in front of your cards. */
export const SIDE = 1;
/** Size of a figure on the table. */
export const BIG = 1.14;
/** The side of a figure that is nearer to you: his Honor lies there, where he does not stand before it. */
const near = (L: Layout, place: number) => (Math.sin(L.angle(place)) > 0.01 ? -1 : 1);
/** Where the dish with a place's Honor pebbles stands (x, z), and on the other side its paper lamp; yours is beside your desk. */
export const DISH = (L: Layout, place: number): [number, number] => [0.96 * near(L, place), 3.58];
export const LAMP = (L: Layout, place: number): [number, number] => (place ? [-0.97 * near(L, place), 3.56] : [-2.62, 4.62]);
/** Things in the middle grow with the ring, so that it is never empty. */
export const tall = (L: Layout) => 1 + L.o * 0.42;

/** Your writing desk: where its slope starts, how far it leans back, its size. x along it, y up the slope, z out of it. */
export const DESK = { y: 0.07, tilt: 1.24, z: 5.42, k: 1.16, x0: -1.98, x1: 1.98 };
export const deskM = (L: Layout) => M.chain(L.seatM(0, 0, DESK.y, DESK.z), M.rx(-DESK.tilt), M.s(DESK.k));
