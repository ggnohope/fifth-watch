// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** The circles brushed in the snow round the feet. */
import { M } from '../math';
import { brushArc, canvas } from './brush';

/** The circles painted round the feet: whose turn it is, and who comes next. */
export function rings(R) {
  const ring = R.decal(canvas(1024, 1024, (c) => brushArc(c, 512, 512, 408, 118, '226,46,16', -1.1, 4.95, 6, { hairs: 92, dry: 0.42 })), 1, 1, true);
  const thin = R.decal(canvas(768, 768, (c) => brushArc(c, 384, 384, 316, 34, '30,33,42', 0.4, 6.2, 3, { hairs: 24, dry: 0.3, op: 0.95 })), 1, 1, true);
  const flat = (d, size, L, i, z, op) => ({ d, op, model: M.chain(L.seatM(i, 0, 0.012, z), M.ry(L.flip(i)), M.s(size)) });
  // Yours is a wide one round your desk, so that nothing hides it.
  const loop = (w, rgb, seed, dry) => R.decal(canvas(1536, 1536, (c) => brushArc(c, 768, 768, 690, w, rgb, 2.2, 8.25, seed, { hairs: Math.round(w * 0.8), dry, wob: 0.008 })), 1, 1, true), yours = loop(92, '226,46,16', 6, 0.42), soon = loop(30, '30,33,42', 3, 0.3);
  const mine = (d, k, L, op) => ({ d, op, model: M.chain(L.seatM(0, 0.02, 0.012, 4.95), M.s(6 * k, 1, 3.8 * k)) });
  return { turn: (L, i, op = 1, k = 1) => (i ? flat(ring, 3.5 * k, L, i, 4.2, op) : mine(yours, k, L, op)), next: (L, i, op = 1, k = 1) => (i ? flat(thin, 2.5 * k, L, i, 4.1, op) : mine(soon, k, L, op)) };
}
