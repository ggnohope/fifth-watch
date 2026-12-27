/**
 * The table: draws a TableState, and an animation between two of them. What stands still is one list that keeps its
 * shadow for as long as it does not change; only what moves is drawn into the shadow again.
 */
import { ROLES, type CardId, type House } from '../shared/types';
import { Geo } from './geo';
import { AT, BIG, CARD, deskM, DISH, LAMP, layout, PEBBLE, SCROLL, STACK, tall, type Layout } from './layout';
import { between as nightBetween, reach, weather } from './light';
import { clamp, lerp, M, PI, rng, smooth, type Mat, type Vec } from './math';
import { andon, board, dish, lampM, LEAF, pile, PILE, pileTray } from './models/boards';
import { glowFace } from './models/brush';
import { courtyard } from './models/courtyard';
import { desk, deskWords, PLACE } from './models/desk';
import { figureMesh, footSnow, hasHat, hatLiesM, hatMesh, hatOf, lieM, sashLiesM, sashOf, shroud, standM, tagAt } from './models/figures';
import { gardens, ground, groundPicture, groundSize } from './models/ground';
import { lanternAt, lanternM, lanternParts, PANE } from './models/lanterns';
import { pieces } from './models/pieces';
import { rings } from './models/rings';
import { Renderer, type Eye, type Quality, type Scene } from './renderer';
import type { Cam, Decal, Frame, Hide, Lamp, Mesh, Picture, Piece, Pieces, Solid, Stage, TableState } from './stage';
import { words } from './words';

/** The table between two states: the animation's frame at second s of len. At rest only `state` counts. */
export interface Moment { state: TableState; next?: TableState; s?: number; len?: number; frame?: Frame | null }

/** Things on your desk have a light of their own, so that you can read them in every watch. */
const OWN = 0.8;
/** When in a change of watch the next lantern catches fire (events/watch.ts lets the flame arrive then). */
const CATCH = 0.86;
/** Three cards on a board are a little smaller; four never happen, but would fit too. */
const slots = (total: number) => (total <= 2 ? { x: AT.cards, s: 1 } : { x: Array.from({ length: total }, (_, k) => -0.14 + (0.98 * k) / (total - 1)), s: total === 3 ? 0.78 : 0.6 });
const ease = (x: number) => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Arrives fast, goes a little too far, settles. */
const spring = (x: number, over = 1.7) => { const t = clamp(x) - 1; return 1 + t * t * ((over + 1) * t + over); };
const near = (a: Mat, b: Mat) => a.every((v, i) => Math.abs(v - b[i]) < 1e-5);
/** How many poses of the animations are kept, for each seat. */
const POSES = 9;
const under = (list: string[] | undefined, key: string) => !!list?.some((p) => key === p || key.startsWith(`${p}:`));
/** Turns an upright picture towards the camera. */
const billboard = (p: Vec, yaw: number, pitch: number, s: number): Mat => M.chain(M.t(p[0], p[1], p[2]), M.ry(yaw), M.rx(-pitch), M.s(s));
const pause = () => new Promise<void>((done) => setTimeout(done, 0));

interface Part { key: string; piece: Piece; from: Mat; to: Mat; moves: boolean; own: boolean }
interface Lantern { stone: Mesh; windows: Mesh; cap: Mesh; foot: Mesh; ledge: Mesh; panes: Record<'off' | 'on' | 'out', Decal> }
interface Lists { solids: Solid[]; actors: Solid[]; decals: Picture[] }

export class Table implements Stage {
  readonly R: Renderer;
  readonly n: number;
  readonly L: Layout;
  readonly pieces: Pieces;
  homeCam!: Cam;
  open = 1;
  names: string[];
  private kept = new Map<string, unknown>();
  private scenery: Solid[] = [];
  private written: Picture[] = [];
  private ground!: Scene['ground'];
  private lanterns: Lantern[] = [];
  private marks!: ReturnType<typeof rings>;
  private base: Mat;
  /** The last pair of states and what lies on the table between them. */
  private poses = new Map<string, Mesh>();
  private laid: { a: TableState; b: TableState; id: number; parts: Part[] } | null = null;
  private count = 0;

  private constructor(canvas: HTMLCanvasElement, quality: Quality, lite: boolean, readonly you: number, names: string[]) {
    this.R = new Renderer(canvas, quality);
    this.R.lite = lite;
    this.n = names.length;
    this.names = names;
    this.L = layout(this.n);
    this.base = deskM(this.L);
    this.pieces = pieces(this.R);
  }

  /** Builds everything in small steps, so that the page stays alive meanwhile. Gives null if `wanted` turns false. */
  static async build(canvas: HTMLCanvasElement, o: { quality: Quality; lite: boolean; you: number; names: string[] }, wanted: () => boolean): Promise<Table | null> {
    const T = new Table(canvas, o.quality, o.lite, o.you, o.names),
      { R, L, n } = T;
    const steps: (() => void)[] = [
      () => {
        const close = new Geo(),
          far = new Geo(),
          big = M.s(reach(L));
        courtyard(close, far);
        T.scenery.push({ mesh: R.mesh(close), model: big }, { mesh: R.mesh(far), model: big, noShadow: true });
      },
      () => T.scenery.push({
        mesh: T.mesh((g) => {
          ground(g, L);
          for (let i = 0; i < n; i++) board(g, L, i);
          desk(g, L, T.base);
          if (n === 4) gardens(g, L);
        }),
      }),
      () => {
        T.ground = { t: R.picture(groundPicture(L), false), size: groundSize(L) };
        T.written = deskWords(R, L, T.base, words());
        T.marks = rings(R);
      },
      () => { T.lanterns = lanternParts(R) as Lantern[]; },
      ...Array.from({ length: n }, (_, seat) => () => { T.figure(seat, ''); T.feet(seat); T.lamp(seat, true); }),
      () => { T.pieces.card(null); T.pieces.house(null); T.pieces.pebble(null); T.tray(); T.sheets(); },
    ];
    for (const step of steps) {
      if (!wanted()) { R.dispose(); return null; }
      step();
      await pause();
    }
    return T;
  }

  // ------------------------------------------------------------------ made once and kept

  once<T>(key: string, make: () => T): T {
    if (!this.kept.has(key)) this.kept.set(key, make());
    return this.kept.get(key) as T;
  }
  private mesh(draw: (g: Geo) => void): Mesh {
    const g = new Geo();
    draw(g);
    g.tex(null);
    return this.R.mesh(g);
  }
  place(seat: number) { return (seat - this.you + this.n) % this.n; }
  hatOf(seat: number) { return hatOf(seat); }
  sashOf(seat: number) { return sashOf(seat); }
  figure(seat: number, pose: string, bare = false): Mesh {
    const key = `figure:${seat}:${pose}:${bare}`,
      make = () => figureMesh(this.R, this.L, this.place(seat), seat, pose, bare);
    if (!pose || pose === 'fallen') return this.once(key, make);
    // Poses of the animations come and go: those not seen for longest make room.
    const mesh = this.poses.get(key) ?? make();
    this.poses.delete(key);
    this.poses.set(key, mesh);
    if (this.poses.size > this.n * POSES) {
      const [old, m] = this.poses.entries().next().value!;
      this.poses.delete(old);
      this.R.free(m);
    }
    return mesh;
  }
  stand(seat: number) { return standM(this.L, this.place(seat)); }
  lie(seat: number) { return lieM(this.L, this.place(seat)); }
  shroud(seat: number): Solid {
    const i = this.place(seat);
    return { mesh: this.once(`shroud:${seat}`, () => this.mesh((g) => shroud(g, i))), model: this.L.seatM(i) };
  }
  sashLies(seat: number) { return sashLiesM(this.L, this.place(seat)); }
  hasHat(seat: number) { return hasHat(seat); }
  hat(seat: number): Mesh { return this.once(`hat:${seat}`, () => hatMesh(this.R, seat)); }
  hatLies(seat: number) { return hatLiesM(this.L, this.place(seat), seat); }
  /** Everything that is drawn of somebody who has fallen. */
  fallen(seat: number): Solid[] {
    return [{ mesh: this.figure(seat, 'fallen', true), model: this.lie(seat) }, this.shroud(seat), ...(hasHat(seat) ? [{ mesh: this.hat(seat), model: this.hatLies(seat) }] : [])];
  }
  private feet(seat: number): Solid {
    const i = this.place(seat);
    return { mesh: this.once(`feet:${seat}`, () => this.mesh((g) => footSnow(g, i))), model: this.L.seatM(i) };
  }
  lamp(seat: number, hot: boolean): Solid {
    return { mesh: this.once(`lamp:${hot}`, () => this.mesh((g) => andon(g, hot, 2))), model: lampM(this.L, this.place(seat), hot) };
  }
  lampAt(seat: number): Vec {
    const i = this.place(seat),
      [x, z] = LAMP(this.L, i);
    return this.L.seatP(i, x, 0.3, z);
  }
  private dish() { return this.once('dish', () => this.mesh((g) => dish(g))); }
  private tray() { return this.once('tray', () => this.mesh((g) => pileTray(g, 5))); }
  private sheets() { return this.once('sheets', () => this.mesh((g) => pile(g, CARD.w, CARD.h))); }
  private halo(rgb: string, core: number) { return this.once(`halo:${rgb}`, () => this.R.decal(glowFace(rgb, core), 1, 1)); }
  tagAt(seat: number, alive: boolean): Vec { return tagAt(this.L, this.place(seat), seat, alive); }
  /** The first stack of somebody's Honor, for the name tags to keep clear of. Yours lies on your desk. */
  honorAt(seat: number, pebbles: number): { foot: Vec; top: Vec; r: number } | null {
    const i = this.place(seat);
    if (!i || !pebbles) return null;
    const at = (k: number) => M.pt(this.stacked(i, k), [0, 0, 0]).slice(0, 3);
    return { foot: at(0), top: at(Math.min(pebbles, STACK.high) - 1), r: PEBBLE.r * STACK.big };
  }
  /** Middle and half height of the figure of a seat, for fingers and target rings. */
  bodyAt(seat: number, alive: boolean): { p: Vec; r: number } {
    const m = alive ? this.stand(seat) : this.lie(seat);
    return { p: M.pt(m, [0, alive ? 0.72 : 0.2, 0]).slice(0, 3), r: 0.8 * BIG };
  }

  // ------------------------------------------------------------------ where things lie

  private pileAt(which: 'deck' | 'discards'): Vec { return [which === 'deck' ? 0.02 : 0.82, 0.036, 1.18 + this.L.o * 0.42]; }
  /** A place in the row of cards in front of a seat. */
  private onBoard(i: number, x: number, t: number, seed: number, up: boolean, s = 1): Mat {
    const m = M.chain(this.L.seatM(i, x, AT.board + (t * s) / 2 + 0.001, AT.row), M.ry(this.L.flip(i) + (rng(i * 31 + seed * 7 + 5)() - 0.5) * 0.09), M.s(s));
    return up ? m : M.mul(m, M.rz(PI));
  }
  /** Standing on the slope of your desk; y: height of its middle. */
  private onDesk(x: number, y: number, t: number, s = 1): Mat { return M.chain(this.base, M.t(x, y, (t * s) / 2), M.rx(PI / 2), M.s(s)); }

  spot(state: TableState, key: string): Mat {
    const [kind, a, b] = key.split(':'),
      k = +b || 0;
    if (kind === 'deck' || kind === 'discards') {
      const [x, y, z] = this.pileAt(kind);
      return M.chain(M.t(x, y + CARD.t / 2, z), M.rz(PI));
    }
    const seat = state.seats[+a],
      i = this.place(seat.seat),
      hand = i ? seat.hand : Math.max(seat.hand, state.me.hand.length);
    if (kind === 'house') return i || seat.open ? this.onBoard(i, AT.scroll, SCROLL.t, 1, seat.open) : this.onDesk(PLACE.house, SCROLL.h / 2, SCROLL.t);
    if (kind === 'played' || (kind === 'hand' && i)) {
      const at = kind === 'played' ? k : seat.played.length + k,
        q = slots(seat.played.length + (i ? hand : 0));
      return this.onBoard(i, q.x[Math.min(at, q.x.length - 1)], CARD.t, 2 + at, kind === 'played', q.s);
    }
    if (kind === 'hand') return this.onDesk(PLACE.hand + (k - (hand - 1) / 2) * Math.min(PLACE.step, (2 * PLACE.step) / Math.max(1, hand - 1)), CARD.h / 2, CARD.t);
    if (i) return this.stacked(i, k);
    return this.pebbleOnDesk(k, Math.max(1, seat.pebbles, state.me.pebbles.length));
  }
  /** Pebble k of place i: on the stack on his dish, or, past the first five, on the next one in the snow beside it. */
  private stacked(i: number, k: number): Mat {
    const { high, big } = STACK,
      [x, z] = DISH(this.L, i),
      stack = Math.floor(k / high),
      r = rng(i * 17 + k * 5 + 3),
      loose = () => (r() - 0.5) * 0.03;
    return M.chain(this.L.seatM(i, x + Math.sign(x) * stack * 0.5 + loose(), (stack ? 0.01 : 0.05) + ((k % high) + 0.5) * PEBBLE.t * big, z + loose()), M.ry(k * 1.7 + i), M.rz(PI), M.s(big));
  }
  /** Your pebbles stand in the dish of the desk: one row of three, or smaller ones in more rows. */
  private pebbleOnDesk(k: number, count: number): Mat {
    const [x0, x1] = PLACE.honor,
      wide = x1 - x0,
      d = PEBBLE.r * 2 + 0.01;
    let rows = 1,
      s = 0;
    for (let r = 1; r <= 4; r++) {
      const z = Math.min(1, 0.375 / (r * d), wide / (Math.ceil(count / r) * d));
      if (z > s) [rows, s] = [r, z];
    }
    const cols = Math.max(1, Math.ceil(count / rows)),
      row = Math.floor(k / cols),
      here = Math.min(cols, count - row * cols);
    return this.onDesk((x0 + x1) / 2 + ((k % cols) - (here - 1) / 2) * Math.min(0.36, wide / cols), (rows - 1 - row + 0.5) * d * s, PEBBLE.t, s);
  }

  /** Every loose piece of a state, with what this page may show of it. */
  private *list(st: TableState): Generator<{ key: string; piece: () => Piece; own: boolean }> {
    for (const x of st.seats) {
      const mine = x.seat === st.you,
        house: House | null = x.open ? x.house : mine ? st.me.house : null;
      // Before the first deal there is nothing on the boards.
      if (st.round) yield { key: `house:${x.seat}`, piece: () => this.pieces.house(house), own: mine && !x.open };
      for (const [k, c] of x.played.entries()) yield { key: `played:${x.seat}:${k}`, piece: () => this.pieces.card(c.card), own: false };
      const hand: (CardId | null)[] = Array.from({ length: mine ? Math.max(x.hand, st.me.hand.length) : x.hand }, (_, k) => (mine ? (st.me.hand[k] ?? null) : null));
      for (const [k, c] of hand.entries()) yield { key: `hand:${x.seat}:${k}`, piece: () => this.pieces.card(c), own: mine };
      const pebbles = mine ? Math.max(x.pebbles, st.me.pebbles.length) : x.pebbles;
      for (let k = 0; k < pebbles; k++) yield { key: `pebble:${x.seat}:${k}`, piece: () => this.pieces.pebble(mine ? (st.me.pebbles[k]?.value ?? null) : null), own: mine };
    }
  }
  /** The pieces of state a, each on its way to where it lies in state b if it is still there. */
  private lay(a: TableState, b: TableState) {
    if (this.laid?.a === a && this.laid.b === b) return this.laid;
    const left = a === b ? null : new Set([...this.list(b)].map((x) => x.key)),
      parts = [...this.list(a)].map(({ key, piece, own }): Part => {
        const from = this.spot(a, key),
          to = left?.has(key) ? this.spot(b, key) : from;
        return { key, piece: piece(), from, to, moves: !near(from, to), own };
      });
    return (this.laid = { a, b, id: ++this.count, parts });
  }

  /** Pictures that will soon be needed: a card takes a moment to paint, so the table does it while the players think. */
  foresee(st: TableState): (() => void)[] {
    const numbers = [1, 2, 3, 4, 5, 6] as const,
      cards = [st.watch, st.watch + 1].flatMap((w) => (ROLES[w] ? numbers.map((k) => () => void this.pieces.card(`${ROLES[w]}${k}`)) : [])),
      houses = st.watch < 3 ? [] : [...Array.from({ length: this.n >> 1 }, (_, k) => k + 1).flatMap((rank) => (['moth', 'viper'] as const).map((house) => () => void this.pieces.house({ house, rank }))), ...(this.n % 2 ? [() => void this.pieces.house({ house: 'stray', rank: 1 })] : [])];
    return [...cards, ...houses];
  }

  // ------------------------------------------------------------------ a frame

  /** One picture of a piece at rest: the side that can be seen, and for things on your desk also the back. */
  private show(out: Lists, part: Part, m: Mat, moving: boolean) {
    const { piece, own } = part,
      up = m[5] > 0 || own,
      face = up ? piece.face : piece.back;
    (moving ? out.actors : out.solids).push({ mesh: piece.mesh, model: m });
    out.decals.push({ d: face, model: up ? M.mul(m, M.t(0, piece.t / 2 + 0.003, 0)) : M.chain(m, M.t(0, -piece.t / 2 - 0.003, 0), M.rz(PI)), lit: own ? OWN : 0 });
    if (own) out.decals.push({ d: piece.back, model: M.chain(m, M.t(0, -piece.t / 2 - 0.003, 0), M.rz(PI)) });
  }

  private pilesOf(out: Lists, st: TableState, hide: Hide | undefined) {
    for (const which of ['deck', 'discards'] as const) {
      const count = st[which];
      if (!count) continue;
      const [x, y, z] = this.pileAt(which);
      out.solids.push({ mesh: this.tray(), model: M.t(x, 0, z) });
      if (under(hide?.pieces, which)) continue;
      out.solids.push({ mesh: this.sheets(), model: M.chain(M.t(x, y, z), M.s(1, count / PILE, 1)) });
      out.decals.push({ d: this.pieces.card(null).back, model: M.t(x, y + count * LEAF + 0.003, z) });
    }
  }

  private people(out: Lists, st: TableState, hide: Hide | undefined) {
    for (const x of st.seats) {
      const gone = hide?.figures?.includes(x.seat);
      if (!gone) {
        if (x.alive) out.solids.push({ mesh: this.figure(x.seat, ''), model: this.stand(x.seat) }, this.feet(x.seat));
        else out.solids.push(...this.fallen(x.seat));
      }
      if (!hide?.lamps?.includes(x.seat)) out.solids.push(this.lamp(x.seat, x.alive));
      const i = this.place(x.seat);
      if (i && x.pebbles && !under(hide?.pieces, `pebble:${x.seat}`)) {
        const [u, v] = DISH(this.L, i);
        out.solids.push({ mesh: this.dish(), model: this.L.seatM(i, u, 0, v) });
      }
    }
  }

  /** The five lanterns between watch a and watch b, t seconds after the change began. */
  private lights(out: Lists, a: number, b: number, t: number, clock: number): { on: number[]; at: Vec[] } {
    const moving = a !== b,
      to = moving ? out.actors : out.solids,
      on: number[] = [],
      at: Vec[] = [];
    this.lanterns.forEach((q, k) => {
      const burnt = (w: number) => (k < w ? 1 : 0),
        lit = !moving ? +(k === a) : k === b ? (t < CATCH ? 0 : spring((t - CATCH) / 0.45, 2.4)) : k === a ? 1 - ease((t - 0.12) / 0.4) : 0,
        dead = !moving ? burnt(a) : lerp(burnt(a), burnt(b), ease((t - 0.2) / 1.9)),
        melt = !moving ? +(k <= a) : lerp(+(k <= a), +(k <= b), k === b ? ease((t - CATCH) / 1.3) : ease(t / 1.9)),
        m = lanternM(this.L, k, dead),
        glow = lit * flicker(clock, k),
        pane = M.mul(m, PANE);
      to.push(
        { mesh: q.stone, model: m },
        { mesh: q.windows, model: m, glow: glow * 5.2, tintC: lit > 0 ? [1.5, 0.36, 0.08] : undefined },
        { mesh: q.cap, model: M.chain(m, M.t(0, 0.735, 0), M.s(1, lerp(lerp(0.78, 0.42, melt), 1.12, dead), 1)) },
        { mesh: q.foot, model: M.chain(m, M.s(1, lerp(0.42, 1.05, dead), 1)) },
      );
      if (lit < 0.5) to.push({ mesh: q.ledge, model: M.chain(m, M.t(0, 0.385, 0.17), M.s(1, lerp(0.55, 1, dead), 1)) });
      out.decals.push(dead > 0.02 ? { d: q.panes.out, model: pane, lit: 0.5 } : { d: q.panes.off, model: pane, lit: 0.42 });
      if (lit > 0.01) out.decals.push({ d: q.panes.on, model: M.mul(pane, M.t(0, 0, 0.002)), lit: 2.3 * flicker(clock, k), op: Math.min(1, lit) });
      on.push(lit);
      at.push(M.pt(m, [0, 0.54, 0.22]).slice(0, 3));
    });
    return { on, at };
  }

  private circles(a: TableState, b: TableState, t: number): Picture[] {
    const out: Picture[] = [],
      ring = (kind: 'turn' | 'next', from: number | null, to: number | null) => {
        const draw = (seat: number, op: number, k: number) => { if (op > 0.01) out.push(this.marks[kind](this.L, this.place(seat), op, k)); };
        if (from === to || a === b) { if (from !== null) draw(from, 1, 1); return; }
        if (from !== null) draw(from, 1 - ease(t / 0.3), 1);
        if (to !== null) draw(to, ease((t - 0.1) / 0.4), 0.86 + 0.14 * spring((t - 0.1) / 0.55, 1.4));
      },
      after = (s: TableState) => (s.next === s.acting?.seat ? null : s.next);
    ring('next', after(a), after(b));
    ring('turn', a.acting?.seat ?? null, b.acting?.seat ?? null);
    return out;
  }

  /** Draws one moment. t: the running clock (flames, snow). */
  draw({ state: a, next: b = a, s = 0, len = 1, frame: f }: Moment, cam: Eye, view: { yaw: number; pitch: number }, t: number) {
    const hide = f?.hide,
      out: Lists = { solids: [...this.scenery], actors: [], decals: [] },
      laid = this.lay(a, b),
      way = ease(s / Math.min(len, 1)),
      turning = a.watch !== b.watch;
    let seen = '';
    for (const part of laid.parts) {
      if (under(hide?.pieces, part.key) || (part.own && under(hide?.pieces, 'desk'))) { seen += '.'; continue; }
      seen += 'x';
      this.show(out, part, part.moves ? part.from.map((v, i) => lerp(v, part.to[i], way)) : part.from, part.moves);
    }
    this.pilesOf(out, a, hide);
    this.people(out, a, hide);
    const T = tall(this.L),
      fires = hide?.lanterns ? { on: [], at: [] } : this.lights(out, a.watch, b.watch, turning ? (s / Math.min(len, 2.2)) * 2.2 : 0, t);

    // light: the night, the burning lantern, the lamp over your desk, a paper lamp for everyone alive
    const u = turning ? smooth(0.1, 0.92, s / Math.min(len, 8.5)) : 0,
      sky = weather(this.L, nightBetween(a.watch, b.watch, u)),
      day = Math.max(0, lerp(a.watch, b.watch, u) - 4),
      lamps: Lamp[] = [...(f?.lamps ?? [])],
      halos: Picture[] = [];
    fires.on.forEach((on, k) => {
      if (on <= 0.02) return;
      const [x, z] = lanternAt(this.L, k),
        w = flicker(t, k) * on;
      lamps.push({ p: [x, 0.5 * T, z + 0.36 * T], r: 2.5 * T, c: [3.6, 0.62, 0.12], k: w });
      halos.push({ d: this.halo('255,96,40', 0.1), model: billboard(fires.at[k], view.yaw, view.pitch, 1.7 * T * Math.min(1.4, on)), lit: 1, op: Math.min(1, 0.55 * w), add: true });
    });
    lamps.push({ p: [0.15, 2.0, 6.1 + this.L.o], r: 5, c: [1.5, 1.58, 1.74] });
    for (const x of a.seats) {
      if (!x.alive || hide?.lamps?.includes(x.seat)) continue;
      const p = this.lampAt(x.seat);
      lamps.push({ p, r: 1.7, c: [1.15, 1.0, 0.78], k: (1 - 0.25 * day) * (1 + 0.07 * Math.sin(t * 7 + x.seat * 2.1)) });
      halos.push({ d: this.halo('255,236,205', 0.12), model: billboard(p, view.yaw, view.pitch, 0.95), lit: 1, op: 0.3, add: true });
    }

    const still = `${laid.id}|${seen}|${hide?.figures ?? ''}|${hide?.lamps ?? ''}|${!!hide?.lanterns}|${turning}|${under(hide?.pieces, 'deck')}${under(hide?.pieces, 'discards')}`,
      look = f?.look;
    const scene = {
      line: 1.25, inkC: [0.006, 0.0065, 0.009], aoR: 0.3, em: 3, sat: 1.05, bloom: 0.32, bloomTh: 1.1,
      ...sky, ...look,
      light: { ...sky.light, ...look?.light }, sky: { ...sky.sky, ...look?.sky },
      solids: out.solids, still, actors: [...out.actors, ...(f?.actors ?? [])], decals: [...this.written, ...(hide?.rings ? [] : this.circles(a, b, s)), ...out.decals, ...(f?.decals ?? [])], halos: [...halos, ...(f?.halos ?? [])],
      lamps, ground: this.ground, t,
    } as Scene;
    this.R.render(scene, cam, a === b && !f ? 'rest' : `${laid.id}|${s.toFixed(3)}`);
  }
}
/** How a flame trembles. */
const flicker = (t: number, k: number) => 1 + 0.09 * Math.sin(t * 9.1 + k) + 0.06 * Math.sin(t * 23.3);
