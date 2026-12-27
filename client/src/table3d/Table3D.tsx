import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import type { EventJ, GameJ, House } from '../shared/types';
import { cardName } from '../shared/words';
import { Camera, type Inset } from './camera';
import { Director } from './director';
import { cardAnims } from './events/cards';
import { foresee } from './events/foresee';
import { killAnims } from './events/kill';
import { plain } from './events/plain';
import { lod } from './geo';
import { GLYPH } from './glyphs';
import { fontReady } from './images';
import { guess } from './quality';
import { TIERS, type TierId } from './renderer';
import type { Frame, Label, TableState } from './stage';
import { knownHouses } from './state';
import { Table } from './table';
import { arrange, type Box, type Tag } from './tags';
import { words } from './words';
import './table3d.css';

export interface TableProps {
  /** By seat. */
  names: string[];
  /** The state to show once all events before it have been played. */
  game: GameJ;
  /** Seats that may be tapped now, and those already picked. */
  picking: { from: number[]; chosen: number[] } | null;
  onPick(seat: number): void;
  /** While events are being played, and which one. */
  onQueue(busy: boolean, now: EventJ | null): void;
  /** 1 normal, 2 fast, 0 no animation. */
  speed: number;
  tier: 'auto' | TierId;
  /** How much of the picture's edges is covered by panels, in px. */
  inset?: Inset;
  /** A phone: the table has the screen to itself, and may be shown larger than between the panels of a wide window. */
  handheld?: boolean;
}

/** With a table that takes longer than this to set, the game goes on without waiting for it. */
const PATIENCE = 8000;
/** A finger that moves less than this has tapped. */
const TAP = 7;
/** A graphics card that gives up again and again is left alone. */
const TRIES = 3;

/** What the tags say, for React; where they stand is set by the drawing loop. */
interface Told { state: TableState; seq: number }

export default function Table3D(props: TableProps) {
  const lang = useLang(),
    [tier, setTier] = useState<TierId>(() => (props.tier === 'auto' ? guess() : props.tier)),
    [era, setEra] = useState(0),
    [ready, setReady] = useState(false),
    [told, setTold] = useState<Told | null>(null),
    [touched, setTouched] = useState(false),
    [broken, setBroken] = useState<Error | null>(null);
  const box = useRef<HTMLDivElement>(null),
    tagBox = useRef<HTMLDivElement>(null),
    labelBox = useRef<HTMLDivElement>(null),
    now = useRef(props),
    run = useRef<Running | null>(null);
  now.current = props;
  if (broken) throw broken; // the page shows its flat table instead

  // A level chosen by hand holds; on 'auto' the drawing loop may step down from the first guess.
  useEffect(() => setTier(props.tier === 'auto' ? guess() : props.tier), [props.tier]);
  const { cut } = TIERS[tier],
    n = props.names.length,
    you = props.game.you;

  // Shapes and lettering depend on these: when one changes the table is set anew.
  useEffect(() => {
    let wanted = true,
      quitting = false,
      made: Running | null = null;
    const canvas = document.createElement('canvas');
    canvas.className = 't3d-view';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', words().table);
    box.current!.prepend(canvas);
    const lost = (e: Event) => {
      e.preventDefault();
      if (quitting) return;
      if (era >= TRIES) setBroken(new Error('the graphics card gave up'));
      else setTimeout(() => wanted && setEra(era + 1), 400);
    };
    canvas.addEventListener('webglcontextlost', lost);
    const report = (busy: boolean, ev: EventJ | null) => now.current.onQueue(busy, ev);
    report(true, null);
    const late = setTimeout(() => report(false, null), PATIENCE);
    (async () => {
      await fontReady;
      if (!wanted) return;
      lod(cut);
      const table = await Table.build(canvas, { quality: TIERS[tier], lite: tier !== 'high', you, names: now.current.names }, () => wanted);
      clearTimeout(late);
      if (!table) return;
      made = new Running(canvas, table, box.current!, tagBox.current!, labelBox.current!, now, tier, {
        report,
        told: (state, seq) => setTold({ state, seq }),
        touched: setTouched,
        level: setTier,
      });
      run.current = made;
      made.take(now.current.game);
      setReady(true);
    })().catch((e: unknown) => { if (wanted) setBroken(e instanceof Error ? e : new Error(String(e))); });
    return () => {
      wanted = false;
      quitting = true;
      clearTimeout(late);
      made?.stop();
      run.current = null;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.remove();
      setReady(false);
    };
    // The level itself is not listed: one with the same shapes is changed in place, below.
  }, [n, you, lang, cut, era]);

  useEffect(() => run.current?.level(tier), [tier]);
  useEffect(() => run.current?.take(props.game), [props.game]);
  useEffect(() => run.current?.measure(), [props.inset?.top, props.inset?.right, props.inset?.bottom, props.inset?.left, props.handheld]);
  useEffect(() => { if (!props.speed) run.current?.take(now.current.game); }, [props.speed]);
  // New words or rings change the size of tags.
  useEffect(() => run.current?.retag(), [told, props.picking, props.names, props.game]);

  const known = useMemo(() => (told ? knownHouses(props.game.log, told.seq, you) : new Map<number, House>()), [props.game.log, told, you]),
    W = words(),
    { picking, game } = props;
  return (
    <div className="t3d" ref={box}>
      <div className="t3d-tags" ref={tagBox}>
        {props.names.map((name, seat) => {
          const x = told?.state.seats[seat],
            turn = x?.alive !== false && told?.state.acting?.seat === seat,
            next = !turn && x?.alive !== false && told?.state.next === seat,
            aim = !!picking?.from.includes(seat),
            chosen = !!picking?.chosen.includes(seat),
            open = x?.open ? x.house : null,
            secret = !open && seat !== you ? known.get(seat) : undefined,
            house = open ?? secret,
            kind = `${x && !x.alive ? ' dead' : turn ? ' turn' : next ? ' next' : ''}${aim ? ' aim' : ''}${chosen ? ' chosen' : ''}${seat === you ? ' you' : ''}`;
          const inner = (
            <>
              <b>{name}</b>
              {x && !x.alive && <em>{W.dead}</em>}
              {turn && <em>{game.waiting.includes(seat) ? W.turn : cardName(told!.state.acting!.card)}</em>}
              {next && <em>{W.next}</em>}
              {house && <i className={`${house.house}${secret ? ' secret' : ''}`}><svg viewBox="0 0 100 100" aria-hidden="true"><path fillRule="evenodd" d={GLYPH[house.house]} /></svg>{house.rank}</i>}
            </>
          );
          return (
            <div key={seat} className={`t3d-seat${kind}`} hidden={!ready} data-seat={seat}>
              {aim && <span className="t3d-ring" aria-hidden="true" />}
              {aim
                ? <button type="button" className="t3d-tag" aria-pressed={chosen} aria-label={(chosen ? W.picked : W.pick).replace('{p}', name)} onClick={() => now.current.onPick(seat)}>{inner}</button>
                : <span className="t3d-tag">{inner}</span>}
            </div>
          );
        })}
      </div>
      <div className="t3d-labels" ref={labelBox} aria-hidden="true" />
      {touched && ready && <button type="button" className="t3d-reset" style={{ right: (props.inset?.right ?? 0) + 12, bottom: (props.inset?.bottom ?? 0) + 12 }} aria-label={W.reset} onClick={() => run.current?.reset()}>{props.handheld ? <Icon id="back" /> : W.reset}</button>}
      {!ready && <div className="t3d-wait" aria-hidden="true"><span /></div>}
    </div>
  );
}

/** A table on the page: its clock, its camera in the player's hands, and where the tags stand. */
class Running {
  private camera: Camera;
  private director: Director;
  private still = matchMedia('(prefers-reduced-motion: reduce)');
  private raf = 0;
  private last = performance.now();
  private t = 0;
  /** Frames to draw even if nothing moves. */
  private dirty = 40;
  private scale = 1;
  private slow = 0;
  private fingers = new Map<number, [number, number]>();
  private gap = 0;
  private travelled = 0;
  /** The player took hold of the picture while an animation had the camera: it stays his until that one ends. */
  private taken = false;
  /** What to prepare while nothing happens. */
  private chores: (() => void)[] = [];
  private shot: Frame['cam'] = null;
  /** The animation whose first picture has been drawn. */
  private begun: Director['playing'] = null;
  private sizes: { w: number; h: number }[] = [];
  private stale = true;
  private words = '';
  private seen: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement, private table: Table, private box: HTMLElement, private tags: HTMLElement, private labels: HTMLElement,
    private props: { current: TableProps }, private tier: TierId,
    private say: { report(busy: boolean, ev: EventJ | null): void; told(s: TableState, seq: number): void; touched(on: boolean): void; level(t: TierId): void },
  ) {
    this.camera = new Camera(table.L, this.still.matches);
    this.director = new Director(table, { ...cardAnims, ...killAnims }, plain, {
      shown: () => { const s = this.director.told; if (s) say.told(s, this.director.seq); if (!this.director.playing && this.director.state) this.chores = [...foresee(table, this.director.state), ...table.foresee(this.director.state)]; this.wake(); },
      queue: (busy, ev) => { this.taken = false; say.report(busy, ev); },
    });
    Object.defineProperty(table, 'homeCam', { get: () => this.camera.seen });
    this.seen = new ResizeObserver(() => this.measure());
    this.seen.observe(box);
    this.measure();
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => canvas.addEventListener(k, f, o);
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e));
    on('pointercancel', (e) => { this.fingers.delete(e.pointerId); this.gap = 0; });
    on('wheel', (e) => { e.preventDefault(); this.hold(); this.camera.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0012)); }, { passive: false });
    on('keydown', (e) => this.key(e));
    this.raf = requestAnimationFrame(this.loop);
    if (import.meta.env.DEV) (self as unknown as { t3d: unknown }).t3d = this;
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.seen.disconnect();
    this.table.R.dispose();
  }
  take(game: GameJ) {
    this.table.names = this.props.current.names;
    this.director.take(game, this.props.current.speed);
    this.wake();
  }
  level(tier: TierId) {
    if (tier === this.tier) return;
    this.tier = tier;
    this.scale = 1;
    this.table.R.setQuality(TIERS[tier]);
    this.wake();
  }
  reset() { this.camera.reset(); this.say.touched(false); this.wake(); }
  retag() { this.stale = true; this.wake(); }
  measure() {
    const { clientWidth: w, clientHeight: h } = this.box;
    if (w && h) this.table.open = this.camera.frame(w, h, this.props.current.inset ?? {}, 26, this.props.current.handheld);
    this.wake();
  }
  private wake() { this.dirty = 40; }

  // ------------------------------------------------------------------ the clock

  private loop = (at: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const { director, camera } = this,
      q = TIERS[this.tier],
      dt = Math.min((at - this.last) / 1000, 0.5),
      busy = !!director.playing || camera.moving || this.fingers.size > 0,
      calm = this.still.matches;
    // At rest snow falls and lamps flicker more slowly drawn, which spares the battery.
    if (!busy && dt < q.idle) return;
    if (!busy) for (const t = performance.now(); this.chores.length && performance.now() - t < 2; ) this.chores.shift()!();
    if (!busy && calm && this.dirty <= 0) return;
    this.last = at;
    this.dirty--;
    this.pass(dt, calm);
    this.breathe(dt, busy);
  };
  private pass(dt: number, calm: boolean) {
    if (!calm) this.t += Math.min(dt, 0.1);
    // Preparing an animation can take a moment; its clock starts with its first picture.
    const { playing } = this.director;
    this.director.step(playing === this.begun ? Math.min(dt, 0.25) : 0, this.props.current.speed);
    this.begun = this.director.playing;
    if (!this.shot) this.camera.step(Math.min(dt, 0.1));
    this.draw();
  }
  /** Drawing falls behind: first fewer points, then, if the player left the choice to us, a lighter level. */
  private breathe(dt: number, busy: boolean) {
    // A window behind others is drawn about twice a second: that says nothing about the machine.
    if (dt > 0.35) return;
    if (dt <= (busy ? 0.042 : 0.085)) { this.slow = Math.max(0, this.slow - 0.4); return; }
    if (++this.slow <= 14) return;
    this.slow = 0;
    if (this.scale > 0.7) this.scale *= 0.84;
    // Changing shapes would set the table anew in the middle of a game, so only the drawing gets lighter.
    else if (this.props.current.tier === 'auto' && this.tier !== 'low') {
      this.tier = this.tier === 'high' ? 'mid' : 'low';
      this.scale = 1;
      this.table.R.setQuality(TIERS[this.tier]);
    }
  }

  // ------------------------------------------------------------------ the picture

  private draw() {
    const { director: D, camera, table, canvas, box } = this,
      w = box.clientWidth,
      h = box.clientHeight;
    if (!D.state || !w || !h) return;
    const q = TIERS[this.tier],
      dpr = Math.min(window.devicePixelRatio || 1, 2);
    let k = Math.max(dpr >= 1.4 ? Math.min(dpr, q.scale * 1.1) : q.scale, 0.5) * this.scale;
    k = Math.min(k, Math.sqrt(q.most / (w * h)));
    const cw = Math.max(2, Math.round(w * k)),
      ch = Math.max(2, Math.round(h * k));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }

    const p = D.playing,
      look = (c: { yaw: number; pitch: number }) => ({ yaw: (c.yaw * Math.PI) / 180, pitch: (c.pitch * Math.PI) / 180 });
    let view = look(this.shot ?? camera.cur),
      frame = p ? p.anim.frame(p.s, { mine: true, ...view, t: this.t }) : null;
    const shot = this.taken ? null : (frame?.cam ?? null);
    // Pictures that face the camera need this frame's camera, not the last one's.
    if (shot && p) { view = look(shot); frame = p.anim.frame(p.s, { mine: true, ...view, t: this.t }); }
    if (this.shot && !shot && !this.taken) camera.resume(this.shot);
    this.shot = shot;
    table.draw(p ? { state: p.before, next: p.after, s: p.s, len: p.anim.len, frame } : { state: D.state }, camera.eye(shot), view, this.t);
    this.place(frame, w, h, !!shot && !frame?.tags);
  }

  private place(frame: Frame | null, w: number, h: number, away: boolean) {
    const { table, tags } = this,
      state = this.director.told!,
      inset = this.props.current.inset ?? {},
      els = [...tags.children] as HTMLElement[];
    if (this.stale) {
      this.stale = false;
      this.sizes = els.map((el) => { const tag = el.querySelector<HTMLElement>('.t3d-tag')!; return { w: tag.offsetWidth, h: tag.offsetHeight }; });
    }
    tags.style.visibility = away ? 'hidden' : '';
    const free = { x0: 4 + (inset.left ?? 0), x1: w - 4 - (inset.right ?? 0), y0: 4 + (inset.top ?? 0), y1: h - 4 - (inset.bottom ?? 0) };
    const list = els.map((el, seat): Tag | null => {
      const x = state.seats[seat],
        size = this.sizes[seat];
      if (!x || !size) return null;
      const [fx, fy, z] = table.R.project(table.tagAt(seat, x.alive)),
        aim = el.classList.contains('aim');
      if (z < 0.5 && !aim) return null;
      const rank = aim ? 0 : state.acting?.seat === seat ? 1 : state.next === seat ? 2 : x.open ? 3 : x.alive ? 4 : 5;
      return { x: fx * w, y: fy * h, ...size, rank, must: aim };
    });
    // Names make room for the Honor beside a figure, so that everybody can count it.
    const piles = state.seats.flatMap((x, seat): Box[] => {
      const pile = table.honorAt(seat, x.pebbles);
      if (!pile) return [];
      const [bx, by, z] = table.R.project(pile.foot),
        [, ty] = table.R.project(pile.top),
        r = this.px(pile.r, z, h);
      return z < 0.5 ? [] : [{ x0: bx * w - r, x1: bx * w + r, y0: ty * h - r, y1: by * h + r }];
    });
    arrange(list, free, piles).forEach((p, seat) => {
      const el = els[seat],
        tag = el.querySelector<HTMLElement>('.t3d-tag')!,
        ring = el.querySelector<HTMLElement>('.t3d-ring');
      tag.style.visibility = p ? '' : 'hidden';
      if (p) tag.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
      if (ring) {
        const at = this.body(seat, w, h);
        ring.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%)`;
        ring.style.width = ring.style.height = `${(at.r * 2).toFixed(1)}px`;
      }
    });
    this.caption(frame?.labels ?? [], w, h);
  }
  /** Words that belong to an animation. */
  private caption(list: Label[], w: number, h: number) {
    const key = JSON.stringify(list.map((l) => [l.text, l.cls]));
    if (key !== this.words) {
      this.words = key;
      this.labels.replaceChildren(...list.map((l) => {
        const el = document.createElement('span');
        el.className = `t3d-tag ${l.cls ?? ''}`;
        el.textContent = l.text;
        return el;
      }));
    }
    list.forEach((l, i) => {
      const [x, y, z] = this.table.R.project(l.p),
        el = this.labels.children[i] as HTMLElement;
      el.style.visibility = z < 0.5 ? 'hidden' : '';
      el.style.transform = `translate(${(x * w).toFixed(1)}px,${(y * h).toFixed(1)}px) translate(-50%,-100%)`;
    });
  }
  /** Where a figure is on the page, and how big: never too small for a finger. */
  private body(seat: number, w: number, h: number) {
    const { p, r } = this.table.bodyAt(seat, this.director.told!.seats[seat]?.alive !== false),
      [x, y, z] = this.table.R.project(p);
    return { x: x * w, y: y * h, r: Math.max(24, this.px(r, z, h)), z };
  }
  /** Length r on the page, at distance z from the eye. */
  private px(r: number, z: number, h: number) { return ((r / Math.max(0.5, z)) * h) / (2 * Math.tan((this.camera.cur.fov * Math.PI) / 360)); }

  // ------------------------------------------------------------------ hands

  private hold() {
    if (this.shot) this.taken = true;
    if (!this.camera.touched) this.say.touched(true);
    this.wake();
  }
  private down(e: PointerEvent) {
    this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
    this.canvas.setPointerCapture(e.pointerId);
    this.gap = 0;
    if (this.fingers.size === 1) this.travelled = 0;
    else this.travelled = TAP;
  }
  private move(e: PointerEvent) {
    const was = this.fingers.get(e.pointerId);
    if (!was) return;
    const dx = e.clientX - was[0],
      dy = e.clientY - was[1];
    this.travelled += Math.hypot(dx, dy);
    this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.travelled < TAP) return;
    this.hold();
    if (this.fingers.size === 1) {
      this.camera.turn(-dx * 0.32, dy * 0.24);
      this.camera.follow();
    } else {
      const [a, b] = [...this.fingers.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (this.gap && d) this.camera.zoom(this.gap / d);
      this.gap = d;
    }
  }
  private up(e: PointerEvent) {
    const tapped = this.fingers.has(e.pointerId) && this.travelled < TAP;
    this.fingers.delete(e.pointerId);
    this.gap = 0;
    this.wake();
    const { picking, onPick } = this.props.current;
    if (!tapped || !picking || this.shot) return;
    const rect = this.canvas.getBoundingClientRect();
    let best = -1,
      near = 1;
    for (const seat of picking.from) {
      const b = this.body(seat, rect.width, rect.height),
        d = Math.hypot(e.clientX - rect.left - b.x, e.clientY - rect.top - b.y) / (b.r * 1.15);
      if (b.z > 0.5 && d < near) [best, near] = [seat, d];
    }
    if (best >= 0) onPick(best);
  }
  private key(e: KeyboardEvent) {
    const turn: Record<string, [number, number]> = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] },
      zoom: Record<string, number> = { '+': 0.92, '=': 0.92, '-': 1.09 };
    if (e.key === '0' || e.key === 'Home') { e.preventDefault(); this.reset(); return; }
    if (!turn[e.key] && !zoom[e.key]) return;
    e.preventDefault();
    this.hold();
    if (turn[e.key]) this.camera.turn(...turn[e.key]);
    else this.camera.zoom(zoom[e.key]);
  }

  /** For the dev page and tests: moves the clock by ms at once and draws. */
  show(ms: number) {
    for (let left = ms / 1000; left > 0; left -= 0.05) {
      const dt = Math.min(0.05, left);
      if (!this.still.matches) this.t += dt;
      this.director.step(dt, this.props.current.speed);
      if (!this.shot) this.camera.step(dt);
    }
    this.draw();
  }
  /** Stops or starts the clock, so that a test decides when to draw. */
  freeze(on: boolean) {
    cancelAnimationFrame(this.raf);
    if (!on) { this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  }
}
