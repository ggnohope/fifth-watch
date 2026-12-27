/** Loose cards, scrolls and pebbles. A piece lies flat, its middle at the origin, face up, its picture's top towards -z. */
import { Geo } from '../geo';
import { CARD, PEBBLE, SCROLL } from '../layout';
import { M, PI } from '../math';
import type { Renderer } from '../renderer';
import type { Decal, Mesh, Piece, Pieces } from '../stage';
import { art } from './art';

const SIZE = { card: CARD, house: SCROLL, pebble: { w: PEBBLE.r * 2, h: PEBBLE.r * 2, t: PEBBLE.t } };

export function pieces(R: Renderer): Pieces {
  const made = new Map<string, Piece>(),
    body: Partial<Record<Piece['kind'], Mesh>> = {},
    backs: Partial<Record<Piece['kind'], Decal>> = {};
  /** face: draws its picture; none for a piece whose face this page was not told: then it has a back on both sides. */
  const make = (kind: Piece['kind'], key: string, face?: () => HTMLCanvasElement): Piece => {
    const had = made.get(kind + key);
    if (had) return had;
    const { w, h, t } = SIZE[kind];
    if (!body[kind]) {
      const g = new Geo();
      g.set({ card: art.edge, house: art.plaqueEdge, pebble: art.tokenEdge }[kind], art.mat);
      if (kind === 'pebble') {
        const { r, foot } = PEBBLE;
        g.at(M.t(0, -t / 2, 0), () => g.cyl(r, t - foot, 28, 0.012));
        g.set('#17181c', art.mat).at(M.t(0, t / 2 - foot, 0), () => g.cyl(r - 0.02, foot, 28, 0.002));
      } else g.at(M.t(0, -t / 2, 0), () => g.box(w, t, h, 0.014));
      body[kind] = R.mesh(g);
    }
    const back = (backs[kind] ??= R.decal({ card: art.cardBack, house: art.houseBack, pebble: art.tokenBack }[kind](), w, h, true)),
      piece: Piece = { kind, mesh: body[kind]!, face: face ? R.decal(face(), w, h, true) : back, back, w, h, t };
    made.set(kind + key, piece);
    return piece;
  };
  return {
    card: (id) => (id ? make('card', id, () => art.card(id)) : make('card', '?')),
    house: (h) => (h ? make('house', h.house + h.rank, () => art.house(h.house, h.rank)) : make('house', '?')),
    pebble: (v) => (v ? make('pebble', String(v), () => art.token(v)) : make('pebble', '?')),
    put(out, q, model, look = {}) {
      (out.actors ??= []).push({ mesh: q.mesh, model });
      (out.decals ??= []).push({ d: q.face, model: M.chain(model, M.t(0, q.t / 2 + 0.003, 0)), ...look }, { d: q.back, model: M.chain(model, M.t(0, -q.t / 2 - 0.003, 0), M.rz(PI)), ...look });
    },
  };
}
