// Plays the real server over real sockets: node scripts/smoke-multiplayer.mjs <url> <people>
// Four or more people play one whole game as fast as they can answer; fewer are joined by computer players
// and play one round at the table's own pace. Checks that nobody is sent anything they may not know.
import assert from 'node:assert/strict';

const [base = 'http://localhost:8080', wanted = '4'] = process.argv.slice(2);
const people = Number(wanted), bots = Math.max(0, 4 - people), url = base.replace(/^http/, 'ws') + '/ws';
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** One page: keeps its last state and lets others wait for something to become true. */
class Page {
  waits = [];
  errors = [];
  pongs = 0;
  async open() {
    this.ws = new WebSocket(url);
    this.ws.onmessage = (m) => this.take(JSON.parse(m.data));
    await new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = () => no(new Error(`no socket at ${url}`)); });
    return this;
  }
  send(message) { this.ws.send(JSON.stringify(message)); }
  take(message) {
    if (message.t === 'joined') this.token = message.token;
    if (message.t === 'error') this.errors.push(message.code);
    if (message.t === 'pong') this.pongs++;
    if (message.t === 'replaced') this.replaced = true;
    if (message.t === 'state') { this.state = message; if (message.game) secrets(message); }
    this.waits = this.waits.filter((w) => !w());
  }
  until(what, test, ms = 20_000) {
    return new Promise((ok, no) => {
      const timer = setTimeout(() => no(new Error(`waited too long for: ${what}`)), ms);
      const look = () => { if (!test(this)) return false; clearTimeout(timer); ok(this); return true; };
      if (!look()) this.waits.push(look);
    });
  }
  get game() { return this.state?.game; }
}

/** Private fields of events, and who may see them. */
const PRIVATE = { peeked: ['house', 'houses', 'card'], dug: ['card'], looked: ['house', 'value'], traded: ['got', 'gave'], stole: ['value'], gained: ['value'] };

function secrets({ you, game }) {
  for (const p of game.players) if (p.seat !== you && !p.open && game.phase === 'night' && p.house) {
    assert(game.log.some((e) => e.e === 'opened' && e.seat === p.seat), `seat ${you} sees the closed house of ${p.seat}`);
  }
  for (const e of game.log) for (const field of PRIVATE[e.e] ?? []) if (e[field] !== undefined && e.seat !== you && e.target !== you) {
    assert.fail(`seat ${you} was sent ${field} of ${JSON.stringify(e)}`);
  }
  if (game.stage === 'choose') assert.deepEqual(game.waiting, [], 'waiting tells who has something to play');
}

/** Any legal answer. */
function answer(task) {
  switch (task.type) {
    case 'keep': return { type: 'keep', card: pick(task.cards) };
    case 'play': return { type: 'play', cards: task.cards.filter(() => Math.random() < 0.9) };
    case 'target': {
      const from = [...task.from].sort(() => Math.random() - 0.5);
      return { type: 'target', seats: from.slice(0, task.count) };
    }
    case 'kill': case 'open': return { type: 'choose', yes: Math.random() < 0.6 };
    case 'look': return { type: 'choose', option: pick(task.options) };
    case 'trade': return { type: 'trade', give: null };
    case 'dig': return { type: 'dig', card: pick(task.cards), now: false };
    case 'answer': return { type: 'answer', card: pick([null, ...task.cards]) };
    case 'ready': return { type: 'ready' };
    default: throw new Error(`unknown task ${task.type}`);
  }
}

const pages = [await new Page().open()];
pages[0].send({ t: 'create', name: 'An' });
await pages[0].until('a room', (p) => p.state);
const code = pages[0].state.room.code;
for (let i = 1; i < people; i++) {
  const p = await new Page().open();
  p.send({ t: 'join', code, name: `Khách ${i}` });
  pages.push(await p.until('a seat', (q) => q.state));
}
for (let i = 0; i < bots; i++) pages[0].send({ t: 'addBot', level: 'normal' });
pages[0].send({ t: 'settings', settings: { target: 6, timer: 45 } });
await pages[0].until('everybody at the table', (p) => p.state.room.seats.length === people + bots && p.state.room.settings.target === 6);

const stranger = await new Page().open();
stranger.send({ t: 'join', code: 'QQQQQ', name: 'x' });
await stranger.until('no such room', (p) => p.errors.includes('no_room'));
stranger.ws.close();

pages[0].send({ t: 'start' });
await Promise.all(pages.map((p) => p.until('the first hand', (q) => q.game?.task)));

const rounds = bots ? 1 : 99, started = Date.now(), seen = new Set();
let moves = 0, reconnected = false;
for (;;) {
  const all = pages[0].game;
  for (const e of all.log) seen.add(e.e);
  if (all.phase === 'over' || (all.phase === 'dawn' && all.round >= rounds)) break;
  assert(Date.now() - started < 360_000, `no end in sight (${all.phase}, round ${all.round})`);
  // Somebody loses the connection in the middle of the night and comes back to the same seat.
  if (!reconnected && all.phase === 'night' && all.watch >= 1) {
    reconnected = true;
    const i = pages.length - 1, old = pages[i], back = await new Page().open();
    back.send({ t: 'join', code, token: old.token });
    await back.until('the same seat', (p) => p.game);
    assert.equal(back.state.you, i);
    assert.deepEqual(back.game.me, old.game.me);
    pages[i] = back;
    await old.until('the old tab being told', (p) => p.replaced);
  }
  const p = pages.find((q) => q.game?.task);
  if (!p) { await new Promise((ok) => setTimeout(ok, 30)); continue; }
  const { task } = p.game, { pongs } = p;
  p.errors = [];
  p.send({ t: 'act', a: answer(task) });
  // A socket is answered in order: once the pong is here, so is the state after the move.
  p.send({ t: 'ping' });
  await p.until(`an answer to ${task.type}`, (q) => q.pongs > pongs);
  assert.deepEqual(p.errors, [], JSON.stringify(task));
  moves++;
}
const { phase, round, result, winners } = pages[0].game;
assert(reconnected && result);
if (phase === 'over') assert(winners.length);
console.log(`ok: ${people} people, ${bots} computers, ${round} rounds, ${moves} moves, ${Math.round((Date.now() - started) / 1000)} s; events: ${[...seen].join(' ')}`);
for (const p of pages) p.ws.close();
