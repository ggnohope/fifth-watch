/**
 * Dev page of the table (table.html): plays recorded games without a server. The recordings are real ones, made by the
 * engine and kept in client/dev/games.json, each state with only the events that were new in it.
 *
 * Address: ?n=4|7|11  &at=<state to start from>  &tier=low|mid|high  &speed=0|1|2  &play  &bare (no buttons)  &inset=top,right,bottom,left
 * For screenshots: self.go(i) feeds state i, self.jump(i) sets the table there at once, self.show(ms) moves the clock and draws.
 */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { EventJ, GameJ } from '../shared/types';
import Table3D, { type TableProps } from './Table3D';

type Recorded = Omit<GameJ, 'log'> & { news: EventJ[] };
const NAMES = ['Khánh', 'Linh', 'Bảo', 'Quân', 'Mai', 'Tú', 'Vy', 'Khoa', 'An', 'Hà', 'My'];
const q = new URLSearchParams(location.search),
  bar = document.getElementById('bar')!,
  line = document.createElement('output');
document.body.classList.toggle('bare', q.has('bare'));

const games = (await (await fetch('/dev/games.json')).json()) as Record<string, { you: number; states: Recorded[] }>;
let n = q.get('n') ?? '7',
  at = +(q.get('at') ?? 0),
  busy = false,
  playing = q.has('play'),
  picks: { from: number[]; chosen: number[] } | null = null,
  root: Root | null = null,
  life = 0;

/** State i as the server would have sent it, with the events of its own round and the one before. */
function state(i: number): GameJ {
  const { states } = games[n],
    { news: _, ...now } = states[i],
    log = states.slice(0, i + 1).flatMap((s) => s.news),
    old = log.findIndex((e) => e.e === 'round' && e.round >= now.round - 1);
  return { ...now, log: log.slice(Math.max(0, old)) };
}
let shown = state(at);

function draw() {
  const [top, right, bottom, left] = (q.get('inset') ?? '0,0,0,0').split(',').map(Number);
  const props: TableProps = {
    names: NAMES.slice(0, +n), game: shown, picking: busy ? null : picks, speed: +(q.get('speed') ?? 1), tier: (q.get('tier') ?? 'auto') as TableProps['tier'], inset: { top, right, bottom, left },
    onPick(seat) { if (picks) { picks = { ...picks, chosen: picks.chosen.includes(seat) ? picks.chosen.filter((x) => x !== seat) : [...picks.chosen, seat] }; draw(); } },
    onQueue(b, ev) { if (busy !== b) { busy = b; queueMicrotask(draw); } line.textContent = `state ${at + 1} of ${games[n].states.length} · ${b ? `plays ${ev?.e ?? '...'}` : 'rests'}`; if (!b && playing) setTimeout(next, 350); },
  };
  root!.render(createElement(Table3D, { ...props, key: life }));
}
function go(i: number) {
  at = Math.max(0, Math.min(games[n].states.length - 1, i));
  shown = state(at);
  picks = shown.task?.type === 'target' ? { from: shown.task.from, chosen: [] } : null;
  draw();
}
/** On to the next state that brings news. */
function next() {
  if (busy) return;
  const { states } = games[n];
  let i = at + 1;
  while (i < states.length - 1 && !states[i].news.some((e) => e.e !== 'kept')) i++;
  if (i < states.length) go(i);
}
/** The table is set anew at state i, as for somebody who has just come back. */
function jump(i: number) { life++; go(i); }

const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = act; return b; };
const sizes = document.createElement('select');
for (const k of Object.keys(games)) sizes.add(new Option(`${k} seats`, k, k === n, k === n));
sizes.onchange = () => { n = sizes.value; jump(0); };
bar.append(sizes, button('Next', next), button('Play / stop', () => { playing = !playing; if (playing) next(); }), button('Set anew here', () => jump(at)), line);

root = createRoot(document.getElementById('root')!);
go(at);
interface Hooks { go(i: number): void; jump(i: number): void; next(): void; pick(p: typeof picks): void; show(ms: number): void; find(e: string, k?: number): number; state(i: number): GameJ; busy(): boolean }
const table = () => (self as unknown as { t3d?: { show(ms: number): void; freeze(on: boolean): void } }).t3d;
Object.assign(self, {
  go, jump, next, state,
  pick(p) { picks = p; draw(); },
  show(ms) { table()?.freeze(true); table()?.show(ms); },
  /** The k-th state that brings an event of this kind; the first one does not count, it brings the whole past. */
  find: (e, k = 0) => games[n].states.map((s, i) => ({ s, i })).filter(({ s, i }) => i > 0 && s.news.some((x) => x.e === e))[k]?.i ?? -1,
  busy: () => busy,
} satisfies Hooks);
