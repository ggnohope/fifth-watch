/**
 * How the live table and the animations of single events fit together.
 *
 * TableState is what lies on the table right now; reduce() moves it on by one event. The table draws a TableState at any
 * time, minus whatever an animation says it draws itself (Frame.hide). An animation plays between the state before an
 * event and the state after it, depends on its own clock only, and must end exactly where the next state is drawn.
 *
 * While it plays the table draws the state before the event, minus Frame.hide. What of it lies elsewhere afterwards slides
 * there by itself; so do the circles, and at a change of watch the light and the lanterns (the next one catches after 0.86 s).
 */
import type { CardId, EventJ, GameJ, House } from '../shared/types';

export type Vec = number[];
export type Mat = number[];
/** v: how its corners are read; n: how many; b, e: the buffers of corners and of their order. */
export interface Mesh { v: WebGLVertexArrayObject; n: number; type: number; b: WebGLBuffer; e: WebGLBuffer }
export interface Decal { v: WebGLVertexArrayObject; x: WebGLTexture }
/** mix: how far a pair of meshes (Renderer.pair) has gone from the first to the second, 0..1; model2: where the second stands, if elsewhere. */
export interface Solid { mesh: Mesh; model?: Mat; noShadow?: boolean; glow?: number; tintC?: number[]; mix?: number; model2?: Mat }
export interface Picture { d: Decal; model: Mat; lit?: number; op?: number; add?: boolean; gloss?: number; over?: boolean }
export interface Lamp { p: Vec; r: number; c: number[]; k?: number }
export interface Look {
  light?: { dir?: Vec; sun?: Vec; sky?: Vec; gnd?: Vec; fog?: Vec; fogD?: number; fogK?: number; soft?: number };
  sky?: { h?: Vec; m?: Vec; z?: Vec; moon?: Vec; moonC?: Vec; ridge?: Vec };
  exp?: number; vig?: number; sat?: number; bloom?: number; line?: number;
  [more: string]: unknown;
}
export interface Cam { yaw: number; pitch: number; dist: number; fov: number; at: Vec; shift?: number[] }
export interface Label { p: Vec; text: string; cls?: string }

/** One seat as it is on the table. Ring place 0 is yours: see Stage.place. */
export interface SeatState {
  seat: number;
  alive: boolean;
  /** Cards lying open on the board, in the order they were played. */
  played: { card: CardId; acted: boolean }[];
  /** Unplayed cards: how many backs lie on the board (yours stand on your desk, with faces). */
  hand: number;
  /** null: the scroll lies closed. Your own is on your desk; `open` says whether everybody sees it. */
  house: House | null;
  open: boolean;
  /** Honor pebbles, backs up; yours on your desk with values. */
  pebbles: number;
}
export interface TableState {
  seats: SeatState[];
  you: number;
  me: { house: House | null; masked: boolean; hand: CardId[]; pebbles: { id: number; value: number }[] };
  /** -1 before the night, 0..4, 5 at dawn. */
  watch: number;
  acting: { seat: number; card: CardId } | null;
  next: number | null;
  discards: number;
  deck: number;
  round: number;
}

/** What an animation takes over from the table while it plays. */
export interface Hide {
  figures?: number[];
  /** Seats whose lamp the animation draws. */
  lamps?: number[];
  /** Pieces: 'house:<seat>', 'hand:<seat>:<index>', 'played:<seat>:<index>', 'pebble:<seat>:<index>', 'deck', 'discards', 'desk' (all that stands on your desk), or a prefix such as 'hand:3'. */
  pieces?: string[];
  lanterns?: boolean;
  rings?: boolean;
}
export interface Frame {
  actors?: Solid[];
  decals?: Picture[];
  halos?: Picture[];
  lamps?: Lamp[];
  look?: Look;
  /** null: the player's own camera. Only big moments (killed, dawn, over) take the camera; it is used exactly as given, so begin and end at Stage.homeCam. */
  cam?: Cam | null;
  labels?: Label[];
  /** While an animation has the camera the name tags are away, unless it asks for them. */
  tags?: boolean;
  hide?: Hide;
}
export interface Anim { /** seconds at normal speed */ len: number; frame(s: number, view: { mine: boolean; yaw: number; pitch: number; t: number }): Frame }

/** Loose cards, scrolls and pebbles (see pieces() in models). A piece lies flat, face up, its picture's top towards -z. */
export interface Pieces {
  card(id: CardId | null): Piece;
  house(h: House | null): Piece;
  pebble(v: number | null): Piece;
  put(out: Frame, piece: Piece, model: Mat, look?: Partial<Picture>): void;
}
export interface Piece { kind: 'card' | 'house' | 'pebble'; mesh: Mesh; face: Decal; back: Decal; w: number; h: number; t: number }

export interface Stage {
  /** The renderer (renderer.ts), for making meshes and decals. Things made once belong in once(). */
  R: import('./renderer').Renderer;
  n: number;
  you: number;
  names: string[];
  /** Ring place of a seat: 0 is yours, then round the table. */
  place(seat: number): number;
  /** Ring geometry by ring place, with M.chain-able matrices (layout() in layout.ts). */
  L: import('./layout').Layout;
  pieces: Pieces;
  /** Where a piece lies in a given state: the same keys as Hide.pieces. */
  spot(state: TableState, key: string): Mat;
  /** Where a figure stands and which way it faces. */
  stand(seat: number): Mat;
  /** Where a fallen one lies (figure(seat, 'fallen', true): his hat has come off), and all that is drawn about him: snow, blade, red sash. */
  lie(seat: number): Mat;
  shroud(seat: number): Solid;
  /** The space the red sash of the shroud is laid out in (shroud() in models/figures.ts): let yours unroll in the same one. */
  sashLies(seat: number): Mat;
  /** Whether the seat's headgear can come off: some wear only their hair. */
  hasHat(seat: number): boolean;
  /** The hat of such a seat alone, in world size, centred on where the head was. */
  hat(seat: number): Mesh;
  /** Where that hat lies in the snow beside the fallen: let it fly there and land exactly so. */
  hatLies(seat: number): Mat;
  /** The paper lamp of a seat, burning or fallen and out; its light is at `lampAt`. */
  lamp(seat: number, hot: boolean): Solid;
  lampAt(seat: number): Vec;
  /** The figure of a seat in a pose (built on first use, then kept). bare: without its hat. */
  figure(seat: number, pose: string, bare?: boolean): Mesh;
  hatOf(seat: number): string;
  sashOf(seat: number): string;
  /** The player's own camera as it is now: hold things up before this one. */
  homeCam: Cam;
  /** The part of the picture's width that no panel covers, 0..1. */
  open: number;
  /** Makes something once per renderer, e.g. a smear picture. */
  once<T>(key: string, make: () => T): T;
}

/**
 * An event's animation, or null for none. events/kill.ts and events/cards.ts export `Partial<Record<EventJ['e'], EventAnim>>`.
 * before and after are the table on either side of the event; game is the newest state (for dawn and over).
 */
export type EventAnim<E extends EventJ['e'] = EventJ['e']> = (stage: Stage, ev: Extract<EventJ, { e: E }>, before: TableState, after: TableState, game: GameJ) => Anim | null;
export type EventAnims = { [E in EventJ['e']]?: EventAnim<E> };
