/** What the server sends. The words behind it are in docs/contract.md. */

export type HouseId = 'moth' | 'viper' | 'stray';
export type RoleId = 'lookout' | 'diviner' | 'masker' | 'sleeper' | 'shade';
export type SpecialId = 'mirror' | 'martyr' | 'mastermind';
/** `lookout1` ... `shade6`, or one of the three special cards. */
export type CardId = `${RoleId}${1 | 2 | 3 | 4 | 5 | 6}` | SpecialId;
/** The five kinds of card in the order of their watches. */
export const ROLES: readonly RoleId[] = ['lookout', 'diviner', 'masker', 'sleeper', 'shade'];
/** The six Maskers by number: each does something else. */
export const MASKERS = ['shapeshifter', 'gravedigger', 'troublemaker', 'merchant', 'thief', 'judge'] as const;

export interface House { house: HouseId; rank: number }
export interface Pebble { id: number; value: 2 | 3 | 4 }

export interface PlayerJ {
  seat: number;
  alive: boolean;
  /** How many pebbles; what each is worth is secret until the game is over. */
  pebbles: number;
  /** Unplayed ninja cards in hand. */
  hand: number;
  /** Cards lying open on the board this round; acted = it has done its work (or was lost). */
  played: { card: CardId; acted: boolean }[];
  /** Whether the scroll lies open for all, and then what it shows. */
  open: boolean;
  house: House | null;
  /** Points; missing while the host keeps them hidden (SettingsJ.openPoints), until the game is over. */
  total?: number;
}

export type TaskJ =
  | { type: 'keep'; cards: CardId[]; step: 1 | 2 }
  | { type: 'play'; cards: CardId[] }
  | { type: 'target'; card: CardId; from: number[]; count: 1 | 2; optional: boolean }
  | { type: 'kill'; seat: number; house: House }
  | { type: 'open'; seat: number; house: House }
  | { type: 'look'; seat: number; options: ('house' | 'pebble')[] }
  | { type: 'trade'; seat: number; house?: House; value?: number; pebbles: Pebble[] }
  | { type: 'dig'; cards: CardId[]; now: CardId[] }
  | { type: 'answer'; by: number; cards: ('mirror' | 'martyr')[] }
  | { type: 'ready' };

/** Something only you learned this round. */
export interface KnownJ { seat: number; house?: House; card?: CardId; by: CardId; watch: number }

export interface ResultJ {
  /** The house that won, or null when none did. */
  winner: 'moth' | 'viper' | null;
  why: 'rank' | 'mastermind' | 'tie' | 'stray' | 'nobody';
  /** Living ranks side by side, best first, as far as they had to be compared. */
  compare: { moth: number | null; viper: number | null }[];
  houses: (House & { seat: number; alive: boolean })[];
  /** Whose Mastermind decided it. */
  mastermind: number | null;
  awards: { seat: number; why: 'win' | 'stray' | 'tie'; value?: number }[];
}

interface Ev { seq: number }
export type EventJ = Ev & (
  | { e: 'round'; round: number }
  | { e: 'dealt' | 'passed' | 'discarded' }
  | { e: 'kept'; seat: number }
  | { e: 'watch'; watch: number }
  | { e: 'played'; plays: { seat: number; card: CardId }[] }
  | { e: 'turn'; seat: number; card: CardId }
  | { e: 'peeked'; seat: number; targets: number[]; houses?: (House & { seat: number })[]; card?: CardId }
  | { e: 'swapped'; seat: number; targets: [number, number] }
  | { e: 'dug'; seat: number; now?: CardId; card?: CardId }
  | { e: 'opened'; seat: number; house: HouseId; rank: number; by: number }
  | { e: 'looked'; seat: number; target: number; what: 'house' | 'pebble'; house?: House; value?: number }
  | { e: 'traded'; seat: number; target: number; done: boolean; got?: number; gave?: number }
  | { e: 'stole'; seat: number; target: number; value?: number }
  | { e: 'spared'; seat: number; target: number }
  | { e: 'answered'; seat: number; card: 'mirror' | 'martyr'; by: number }
  | { e: 'killed'; seat: number; by: number; how: 'judge' | 'sleeper' | 'shade' | 'mirror' }
  | { e: 'gained'; seat: number; why: 'martyr' | 'win' | 'stray' | 'tie'; value?: number }
  | { e: 'lost'; seat: number; card: CardId }
  | { e: 'dawn'; result: ResultJ }
  | { e: 'over'; winners: number[]; totals: number[] }
);

export interface GameJ {
  round: number;
  phase: 'draft' | 'night' | 'dawn' | 'over';
  /** 0..4 at night, null before it, 4 at dawn. */
  watch: number | null;
  /** choose: picking cards for this watch; act: cards are doing their work. */
  stage: 'choose' | 'act' | null;
  you: number;
  target: number;
  players: PlayerJ[];
  me: {
    house: House | null;
    /** Your scroll was swapped: you may not look at the new one. */
    masked: boolean;
    hand: CardId[];
    pebbles: Pebble[];
    total: number;
  };
  known: KnownJ[];
  task: TaskJ | null;
  /** The card at work and those after it, in order. */
  acting: { seat: number; card: CardId } | null;
  queue: { seat: number; card: CardId }[];
  /** Seats the table may see as being waited for. */
  waiting: number[];
  discards: number;
  deck: number;
  result: ResultJ | null;
  winners: number[];
  log: EventJ[];
}

export type BotLevel = 'easy' | 'normal';
export interface SeatJ { name: string; online: boolean; out: boolean; bot?: BotLevel }
/** openPoints: everybody sees everybody's points, not only the number of pebbles. */
export interface SettingsJ { target: number; timer: number; openPoints: boolean }
export interface ChatJ { id: number; seat: number; text?: string; say?: string; about?: number; dead?: boolean }

export interface StateMsg {
  t: 'state';
  you: number;
  room: {
    code: string;
    host: number;
    seats: SeatJ[];
    settings: SettingsJ;
    started: boolean;
    /** Milliseconds left for the present decision, animation time included; null = no limit. */
    left: number | null;
  };
  chat: ChatJ[];
  game: GameJ | null;
}
