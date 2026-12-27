# Contract between server, page and 3D table

Everyone builds against this file. `client/src/shared/types.ts` is its exact form for the client. Change both together.

## Shape of the project

| Path | What | 
| --- | --- |
| `server/src/main/java/com/fifthwatch/game` | rules engine, no Spring: `Game`, `Settings`, `Card`, `GameView`, `GameException` |
| `server/.../lobby` | rooms, seats, event log, timers, JSON, `Connection`, `Lobby`, `Room`, `Store` (as in hearthlands) |
| `server/.../bot` | computer players: `Brain`, `Level` |
| `server/.../web` | `/ws` socket, static files |
| `client/src/shared` | `types.ts`, `net.ts` (socket store), `i18n.ts` (vi, en), `sound.ts`, preferences |
| `client/src/features` | `home`, `lobby`, `game` (screen, action sheet, chat, log, result), `rules` |
| `client/src/table3d` | renderer, models, the live table and its animations. Knows nothing about sockets |

The server owns all rules and sends every player only what that player may know. A page can never learn a hidden card by reading its messages.

## Engine API (Java, package com.fifthwatch.game)

```java
public final class Settings {            // Settings.fromJson(Map), toJson(); out-of-range values are clamped
  public int target = 10;                // 4..30 points to win
  public int timer = 45;                 // seconds per decision; 0 = off; one of 0, 20, 30, 45, 60, 90
  public boolean openPoints = false;     // false: everybody sees only how many pebbles the others have, until the game is over; true: also their points (players[i].total)
}
public final class Game {
  public Game(Settings s, int players, long seed);          // deals round 1; same seed + same actions = same game
  public final Settings s;
  public final int n;
  public String phase;                                      // "draft", "night", "dawn", "over"
  public final List<Task> pending;                          // choices the game waits for right now
  public static final class Task { public final int player; public final String type; /* + private data */ }
  public Task taskOf(int seat);                             // or null
  public void act(int seat, Map<String, Object> a);         // throws GameException(code) and changes nothing if refused
  public Map<String, Object> autoAction(Task t, Random r);  // the plainest legal answer: silent, no kill, first legal pick
  public void retire(int seat);                             // seat is played by the server from now on (kicked)
  public int seq();                                         // number of the last event
  public int beat();                                        // ms the events since the last call to clearBeat() take on screen
  public void clearBeat();
  public List<Integer> winners;                             // empty until phase is "over"
}
public final class GameView { public static Map<String, Object> view(Game g, int seat); }
```

## Messages

Page to server: `{t:'ping'}`, `{t:'create', name}`, `{t:'join', code, name?, token?}`, `{t:'leave'}`,
`{t:'settings', settings}` (host), `{t:'rename', name}`, `{t:'addBot', level}`, `{t:'botLevel', seat, level}`, `{t:'kick', seat}`, `{t:'start'}`, `{t:'restart'}` (host),
`{t:'chat', text}` or `{t:'chat', say: <phrase id>, seat?: <who it is about>}`, `{t:'act', a: <action>}`.

Server to page: `{t:'pong'}`, `{t:'joined', code, token}`, `{t:'state', ...}` (StateMsg), `{t:'error', code}`, `{t:'replaced'}`, `{t:'kicked'}`.

Error codes: `no_room room_broken room_full game_started host_only need_players not_joined not_started bad_param bad_message kicked` and from the engine
`not_your_task bad_card bad_target bad_choice`.

## Actions (`a` in `{t:'act', a}`)

Each answers the task the seat has (`game.task`):

| Task | Meaning | Action |
| --- | --- | --- |
| `keep` | draft: keep one of `cards` | `{type:'keep', card:<id>}` |
| `play` | choose what to play in this watch; `cards` = playable ones, may be empty | `{type:'play', cards:[ids]}`, empty = stay silent |
| `target` | pick `count` seats out of `from` for `card`; `optional`: may pick none | `{type:'target', seats:[...]}` |
| `kill` | Shade: you saw `house`, kill `seat`? | `{type:'choose', yes:boolean}` |
| `open` | Troublemaker: you saw `house`, open it for all? | `{type:'choose', yes:boolean}` |
| `look` | Merchant: look at the `house` or a `pebble` of `seat` (`options`) | `{type:'choose', option:'house'\|'pebble'}` |
| `trade` | Merchant: you saw `house` or `value`; give one of `pebbles` for theirs? | `{type:'trade', give:<pebble id>\|null}` |
| `dig` | Gravedigger: take one of `cards`; `now` = ids that may be played at once | `{type:'dig', card:<id>, now:boolean}` |
| `answer` | somebody (`by`) is about to kill you; `cards` = your Mirror / Martyr | `{type:'answer', card:<id>\|null}` |
| `ready` | dawn: go on to the next round | `{type:'ready'}` |

A card's id is its name: `lookout1` ... `shade6`, `mirror`, `martyr`, `mastermind`. A pebble's id is a number that stays with it.

**No leaks.** During `play` every living player has a task, also those without a matching card (their `cards` is empty and the page still shows the same wait). `waiting` never names who is still choosing in `play`; for `answer` it names the attacker. The room lets seats with nothing to play answer by themselves after a random 2 to 6 s.

## Events (`game.log`)

Every state carries the events of the last two rounds, each with a rising `seq`. The page plays the ones it has not shown yet, in order, then shows the new state; prompts wait until the queue is empty. Fields marked * are only sent to the seats that may know them.

| `e` | Fields | On screen, ms (`beat`) |
| --- | --- | --- |
| `round` | round | 1200 |
| `dealt` | | 2600 |
| `kept` | seat | 0 |
| `passed` | | 1800 |
| `discarded` | | 1200 |
| `watch` | watch 0..4 | 2200 |
| `played` | plays: [{seat, card}] (all at once; empty = silence) | 1500 |
| `turn` | seat, card (this card acts now) | 900 |
| `peeked` | seat, targets, house*, houses* [{seat, house, rank}], card* | 1700 |
| `swapped` | seat, targets [a, b] | 2000 |
| `dug` | seat, now?: card (played at once), card* | 1500 |
| `opened` | seat (owner), house, rank, by | 1600 |
| `looked` | seat, target, what 'house'\|'pebble', house*, value* | 1500 |
| `traded` | seat, target, done:boolean, got* , gave* | 1500 |
| `stole` | seat, target, value* | 1600 |
| `spared` | seat, target | 1000 |
| `answered` | seat, card, by | 1500 |
| `killed` | seat, by, how 'judge'\|'sleeper'\|'shade'\|'mirror' | 4500 |
| `gained` | seat, why 'martyr'\|'win'\|'stray'\|'tie', value* | 0 (martyr 1200) |
| `lost` | seat, card (no legal target, or its owner died) | 700 |
| `dawn` | result | 11000 |
| `over` | winners, totals | 4000 |

The room gives every decision `beat()` extra time, so nobody loses thinking time to an animation, and computer players wait for it too.

## View (`game` in StateMsg)

See `GameJ` in `client/src/shared/types.ts`. `players[i]` is public; `me`, `task`, `known` are yours alone. `house` of another player is filled only when it is open (or at dawn). `me.house` is null and `me.masked` true after somebody swapped your scroll.

## 3D table (`client/src/table3d/index.ts`)

```ts
export interface TableProps {
  names: string[];                 // by seat
  game: GameJ;                     // the state to show once all events before it have been played
  picking: { from: number[]; chosen: number[] } | null;  // seats that may be tapped now
  onPick(seat: number): void;
  onQueue(busy: boolean, now: EventJ | null): void;      // while events are being played, and which one
  speed: number;                   // 1 normal, 2 fast; 0 = no animation (reduced motion)
  tier: 'auto' | 'high' | 'mid' | 'low';
  inset?: { top?: number; right?: number; bottom?: number; left?: number };  // px covered by panels: the table stands in what is left
}
export default function Table3D(props: TableProps): JSX.Element;   // fills its parent; name tags are real buttons while picking
export function cardImage(id: CardId | 'back'): string;            // data URL, for the action sheet, chat and log
export function houseImage(h: HouseId | 'back', rank?: number): string;
export function pebbleImage(v: 2 | 3 | 4 | 0): string;             // 0 = back
export const support: () => 'fast' | 'slow' | 'none';              // WebGL2
```

While the table loads it reports `onQueue(true, null)`. A page that falls more than 45 s of animation behind is shown the present at once.

Killing scenes: `events/kill.ts` says who stands where in which pose, `events/acting.ts` turns that into movement by blending one pose into the next on the graphics card (all poses of a figure have the same corners in the same order), and `events/foresee.ts` builds the poses while the table rests. A new pose goes into `STANCE` in `models/ninja.ts`; anything only some poses show has to go through `slot()` there.

`client/table.html` (with `npm run dev`) plays recorded games on the table without a server.

You always sit at the near side; seat i stands at angle ((i - you + n) % n) / n of a turn, so passing "left" runs clockwise seen from above on every screen.
