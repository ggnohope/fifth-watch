// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Your writing desk at the near edge: a place for your house scroll, three secret cards and your Honor. */
import { AT, DESK } from '../layout';
import { M, mixc, PI, rng, vnoise } from '../math';
import { canvas, FONT } from './brush';
import { beam, DRY, heap, mt, RED, ROPE, SNOW, WET } from './tools';

/** Words brushed on the wood, for the places where things belong. */
export const word = (R, text, tone = '214,219,228') => R.decal(canvas(512, 96, (c) => { c.font = `400 62px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `rgba(${tone},.85)`; c.fillText(text, 256, 50); c.globalCompositeOperation = 'destination-out'; const r = rng(text.length); for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(0,0,0,${0.7 * r()})`; c.fillRect(r() * 512, r() * 96, 30 + 60 * r(), 1.5); } }), 0.64, 0.12);
/** The outline of a slot: a thin worn inlay with a gap in every side, as a picture of w x h. */
export const inlay = (R, w, h) => R.decal(canvas(Math.round(w * 420), Math.round(h * 420), (c, x, y) => {
  c.strokeStyle = 'rgba(196,202,214,.85)'; c.lineWidth = 5; c.beginPath(); c.roundRect(7, 7, x - 14, y - 14, 20); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.roundRect(17, 17, x - 34, y - 34, 13); c.stroke();
  c.globalCompositeOperation = 'destination-out'; const r = rng(Math.round(w * 50)); for (let k = 0; k < 70; k++) { c.fillStyle = `rgba(0,0,0,${0.8 * r()})`; c.beginPath(); c.arc(r() * x, r() * y, 3 + 14 * r() ** 2, 0, 7); c.fill(); }
}), w, h);
/** x of the things on the desk, in its own space. The hand has three places and stands in the middle of them. */
export const PLACE = { house: -1.51, hand: -0.153, step: 0.64, stone: 1.16, honor: [0.88, 1.92] };
/** base: its place, y up the slope, z out of it (deskM). */
export function desk(g, L, base) {
  const { x0, x1, k: K, z: Z } = DESK, mid = (x0 + x1) / 2, wide = x1 - x0, r = PLACE.stone - 0.66, wood = [0.6, 0, 0, 0.15], cloth = 2 * PLACE.step + 0.7, dish = PLACE.honor[1] - PLACE.honor[0], dishX = (PLACE.honor[0] + PLACE.honor[1]) / 2;
  g.at(base, () => {
    for (let k = 0; k < 7; k++) mt(g, mixc('#17181d', '#2b2e36', vnoise(k * 2.3, 4)), 'wood', 0.7, 1.15, wood).at(M.t(mid, -0.06 + k * 0.17, -0.075), () => g.box(wide, 0.167, 0.05, 0.008));
    // cloth under the cards, its woven edge turned over the front
    mt(g, '#3b3f49', 'cloth', 0.28, 1.2).at(M.t(PLACE.hand, -0.03, -0.031), () => g.box(cloth, 0.92, 0.012, 0.005, 1));
    mt(g, '#8d929c', 'cloth', 0.12); for (const y of [-0.028, 0.872]) g.at(M.t(PLACE.hand, y, -0.025), () => g.box(cloth + 0.002, 0.022, 0.012, 0.004, 1));
    // frame, rounded lip, metal corners and pins
    mt(g, '#2f323b', 'wood', 0.4, 1, wood);
    for (const x of [x0, x1]) g.at(M.t(x, -0.085, -0.055), () => g.box(0.06, 1.22, 0.09, 0.014, 2)); beam(g, mid, -0.06, -0.025, wide + 0.12, 0.08, 0.15); beam(g, mid, 1.13, -0.045, wide + 0.12, 0.06, 0.1);
    for (const x of [x0, x1]) for (const y of [1.13, -0.06]) {
      const e = x < mid ? 1 : -1, f = y > 0.5 ? -1 : 1;
      mt(g, '#c3c8d1', 'metal', 0.2, 1, WET); g.at(M.t(x + e * 0.055, y - 0.04, 0.008), () => g.box(0.19, 0.08, 0.05, 0.008, 1)); g.at(M.t(x, y + f * 0.075 - 0.06, 0.0), () => g.box(0.074, 0.15, 0.045, 0.008, 1));
      mt(g, '#17181c', null); for (const d of [0.01, 0.075, 0.13]) g.at(M.t(x + e * d, y, 0.034), () => g.ball(0.011, 0.011, 0.006, 6));
    }
    // ink stone: carved cloud lip, a pool of wet ink
    mt(g, '#5d626c', 'stone', 0.3, 1.2).at(M.t(0.66 + r, 0.47, -0.025), () => g.box(0.29, 0.4, 0.05, 0.03, 3)); mt(g, '#747a86', 'stone', 0.2).at([M.t(0.66 + r, 0.69, 0.026), M.rx(PI / 2)], () => g.lathe([[0.1, 0], [0.105, 0.012], [0.12, 0.014], [0.128, 0]], 26));
    mt(g, '#07080a', null).at([M.t(0.66 + r, 0.69, 0.024), M.rx(PI / 2)], () => g.cyl(0.103, 0.008, 24, 0.002)); mt(g, '#23252b', 'stone', 0.1).at(M.t(0.66 + r, 0.5, 0.022), () => g.box(0.2, 0.06, 0.006, 0.003, 1));
    mt(g, '#eef0f4', null); g.at([M.t(0.625 + r, 0.735, 0.033), M.rz(0.6)], () => g.ball(0.034, 0.007, 0.002, 8)); g.at(M.t(0.66 + r, 0.757, 0.033), () => g.ball(0.008, 0.005, 0.002, 6));
    mt(g, '#141519', 'brush', 0.1).at([M.t(0.745 + r, 0.5, 0.045), M.rz(-0.5)], () => g.box(0.042, 0.15, 0.034, 0.006, 1)); // the ink stick
    // brush on its rest, a second one beside it
    mt(g, '#c9ccd2', 'stone', 0.3); for (const y of [0.53, 0.8]) { g.at(M.t(1.03 + r, y, -0.025), () => g.box(0.2, 0.035, 0.05, 0.012, 1)); for (const d of [-0.05, 0.05]) g.at(M.t(1.03 + r + d * 1.7, y, 0.02), () => g.box(0.022, 0.035, 0.03, 0.008, 1)); }
    for (const [x, a, l] of [[1.0 + r, 0.05, 0.4], [1.07 + r, -0.03, 0.34]]) {
      const at = (y, f) => g.at([M.t(x, 0.44, 0.045), M.rz(a), M.t(0, y, 0)], f);
      mt(g, '#9ba0a9', 'bamboo', 0.3); at(0, () => g.cyl(0.017, l, 9)); mt(g, '#26282e', null); at(l - 0.03, () => g.cyl(0.02, 0.035, 10)); at(0.0, () => g.cyl(0.0185, 0.02, 9));
      mt(g, '#e6e7e8', 'brush', 0.1); at(l, () => g.lathe([[0.018, 0], [0.026, 0.03], [0.017, 0.08], [0.001, 0.125]], 10)); mt(g, '#101114', null); at(l + 0.055, () => g.lathe([[0.0225, 0], [0.013, 0.035], [0.001, 0.072]], 9));
    }
    // water dropper, seal and its red mark on a slip of paper
    mt(g, '#aab0bb', 'stone', 0.2).at([M.t(1.235 + r, 0.84, -0.025), M.rx(PI / 2)], () => g.lathe([[0.04, 0], [0.062, 0.02], [0.058, 0.05], [0.02, 0.066], [0.022, 0.078], [0, 0.078]], 18));
    mt(g, '#a7acb6', 'stone', 0.15); g.at(M.t(1.24 + r, 0.68, -0.025), () => g.box(0.072, 0.072, 0.1, 0.01)); g.at(M.t(1.24 + r, 0.715, 0.085), () => g.ball(0.026, 0.026, 0.024, 10));
    mt(g, '#f3f2ec', 'paper', 0.3).at([M.t(1.235 + r, 0.49, -0.024), M.rz(-0.06)], () => g.box(0.13, 0.155, 0.004, 0.001, 1)); mt(g, RED, null).at([M.t(1.235 + r, 0.535, -0.019), M.rz(-0.06)], () => g.box(0.058, 0.058, 0.003, 0.001, 1));
    // a dish for the pebbles
    mt(g, '#101115', null, 1, 0, WET).at(M.t(dishX, -0.015, -0.032), () => g.box(dish, 0.375, 0.008, 0.004, 1)); mt(g, '#565b66', 'wood', 0.2, 1, wood); for (const y of [-0.018, 0.355]) beam(g, dishX, y, -0.022, dish + 0.02, 0.014, 0.02);
    // a cord with a carved bead hangs over the front
    mt(g, ROPE, 'rope', 0.06).tube([[x0 + 0.32, -0.06, 0.05], [x0 + 0.33, -0.13, 0.055], [x0 + 0.31, -0.21, 0.02], [x0 + 0.35, -0.27, -0.01]], 0.011, 6); mt(g, '#dcdfe5', 'stone', 0.15).at(M.t(x0 + 0.35, -0.29, -0.005), () => g.ball(0.036, 0.036, 0.036, 12));
    // snow has found the corners
    for (const [x, y, a, b, s] of [[x0 + 0.02, 1.15, 0.2, 0.05, 1], [x1 - 0.3, 1.15, 0.34, 0.045, 2], [x1 + 0.01, 0.62, 0.045, 0.2, 3]]) mt(g, SNOW, 'snow', 0.4, 0.7).at([M.t(x, y, 0.012), M.s(a, b, 0.045)], () => g.blob(1, 0.24, s + 3, { det: 2 }));
  });
  // carved legs, and snow along the front
  mt(g, '#22242b', 'wood', 0.3); for (const x of [x0 * K + 0.12, x1 * K - 0.12]) for (const [z, h] of [[Z - 1.12, 0.43], [Z - 0.12, 0.12]]) g.tube([[x, 0, z + L.o + 0.05], [x * 1.012, h * 0.4, z + L.o - 0.02], [x, h * 0.8, z + L.o + 0.03], [x, h, z + L.o]], (t) => 0.062 - 0.03 * Math.sin(t * PI), 9);
  for (const [x, seed] of [[-1.62, 5], [0.1, 9], [1.86, 15]]) heap(g, x, Z + 0.14 + L.o, 0.42, 0.12, 0.09, seed);
}
/** What is written on the desk and on your own board, as pictures. words: house, hand, honor, played. */
export function deskWords(R, L, base, words) {
  const on = (x, y, z = -0.022) => M.chain(base, M.t(x, y, z)), flat = (x, turn = 0) => M.chain(L.seatM(0, x, AT.board + 0.0015, AT.row), M.rx(-PI / 2), M.rz(turn));
  return [
    { d: word(R, words.house), model: on(PLACE.house, 0.975), op: 0.75 }, { d: word(R, words.hand), model: on(PLACE.hand, 0.975), op: 0.75 }, { d: word(R, words.honor), model: on((PLACE.honor[0] + PLACE.honor[1]) / 2, 0.41), op: 0.75 },
    { d: inlay(R, 0.66, 0.93), model: on(PLACE.house, 0.41, -0.021), op: 0.6 },
    ...AT.cards.map((x) => ({ d: inlay(R, 0.66, 0.9), model: flat(x), op: 0.7 })), { d: word(R, words.played), model: flat(-0.5, PI / 2), op: 0.6 },
  ];
}
