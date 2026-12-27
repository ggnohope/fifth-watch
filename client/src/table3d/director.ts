/**
 * Plays what happened. New events in a state from the server are shown one after another, each between the table before
 * it and the table after it; then the table rests on that state. A page that comes in late sees the present at once.
 */
import type { EventJ, GameJ } from '../shared/types';
import { bare, reduce, tableOf } from './state';
import type { Anim, EventAnim, EventAnims, Stage, TableState } from './stage';

/** Seconds an event takes on screen (docs/contract.md); 0: it is not shown by itself. */
export const BEAT: Record<EventJ['e'], number> = {
  round: 1.2, dealt: 2.6, kept: 0, passed: 1.8, discarded: 1.2, watch: 2.2, played: 1.5, turn: 0.9, peeked: 1.7, swapped: 2, dug: 1.5, opened: 1.6, looked: 1.5,
  traded: 1.5, stole: 1.6, spared: 1, answered: 1.5, killed: 4.5, gained: 0, lost: 0.7, dawn: 11, over: 4,
};
/** Further behind than this (seconds of animation) the table hurries; further than that, after a long absence, it shows the present at once. */
const BEHIND = 16,
  LONG_AGO = 45;

export interface Playing { ev: EventJ; anim: Anim; s: number; before: TableState; after: TableState }
/** Events whose outcome the name tags tell at once. Who has fallen or whose scroll opens they tell only when it has been seen. */
const AT_ONCE: EventJ['e'][] = ['round', 'dealt', 'passed', 'watch', 'played', 'turn', 'lost'];

export class Director {
  state: TableState | null = null;
  /** What the name tags tell. */
  told: TableState | null = null;
  playing: Playing | null = null;
  /** The last event the table has shown, or is showing. */
  seq = 0;
  private queue: EventJ[] = [];
  private newest: GameJ | null = null;

  constructor(
    private stage: Stage,
    private anims: EventAnims,
    private plain: (st: Stage, ev: EventJ, before: TableState, after: TableState) => Anim | null,
    private tell: { shown(): void; queue(busy: boolean, now: EventJ | null): void },
  ) {}

  /** Seconds of animation still to come. */
  private get left() { return (this.playing ? this.playing.anim.len - this.playing.s : 0) + this.queue.reduce((a, e) => a + BEAT[e.e], 0); }

  /** A state from the server. speed 0: nothing is played. */
  take(game: GameJ, speed: number) {
    const last = game.log[game.log.length - 1]?.seq ?? 0,
      first = game.log[0]?.seq ?? 0,
      known = this.queue[this.queue.length - 1]?.seq ?? this.seq,
      fresh = game.log.filter((e) => e.seq > known),
      // a first state, a new game, or a gap in the log: there is no way from the old table to the new one
      lost = !this.newest || last < known || (fresh.length > 0 && first > known + 1);
    this.newest = game;
    if (lost) {
      this.playing = null;
      this.queue = [];
      // Only the very first deal is played from the start: whoever sees it has just sat down.
      const opening = game.round === 1 && game.log.every((e) => e.e === 'round' || e.e === 'dealt');
      if (opening && speed) {
        this.state = bare(game.players.length, game.you);
        this.queue = [...game.log];
      } else return this.settle();
    } else this.queue.push(...fresh);
    if (!speed || this.left > LONG_AGO) return this.settle();
    if (!this.playing) this.begin();
  }

  /** The table as it is now, without another word. */
  settle() {
    this.playing = null;
    this.queue = [];
    if (!this.newest) return;
    this.seq = this.newest.log[this.newest.log.length - 1]?.seq ?? 0;
    this.told = this.state = tableOf(this.newest);
    this.tell.shown();
    this.tell.queue(false, null);
  }

  /** Starts the next event that has something to show; when none is left the table rests on the newest state. */
  private begin() {
    const g = this.newest!;
    while (this.queue.length) {
      const ev = this.queue.shift()!,
        before = this.state!,
        after = this.queue.length ? reduce(before, ev, g) : tableOf(g);
      this.seq = ev.seq;
      const anim = this.animate(ev, before, after, g);
      if (anim && anim.len > 0) {
        this.playing = { ev, anim, s: 0, before, after };
        this.told = AT_ONCE.includes(ev.e) ? after : { ...before, acting: after.acting, next: after.next };
        this.tell.shown();
        this.tell.queue(true, ev);
        return;
      }
      this.state = after;
    }
    this.playing = null;
    this.told = this.state = tableOf(g);
    this.tell.shown();
    this.tell.queue(false, null);
  }
  private animate(ev: EventJ, before: TableState, after: TableState, g: GameJ): Anim | null {
    const own = this.anims[ev.e] as EventAnim | undefined;
    try {
      const anim = own?.(this.stage, ev as never, before, after, g);
      if (anim !== undefined) return anim;
    } catch (e) {
      // A mistake in one animation must not stop the game: that event is shown plainly.
      console.error(`table: ${ev.e}`, e);
    }
    return this.plain(this.stage, ev, before, after);
  }

  /** Moves on by dt seconds. */
  step(dt: number, speed: number) {
    const p = this.playing;
    if (!p) return;
    p.s += dt * (speed || 1) * Math.min(6, Math.max(1, 1 + (this.left - BEHIND) / 4));
    if (p.s < p.anim.len) return;
    this.state = p.after;
    this.playing = null;
    this.begin();
  }
}
