import type { EventJ, GameJ } from '../../shared/types';
import type { Tier } from '../../shared/prefs';

/** What the page and any table, 3D or flat, agree on (docs/contract.md, 3D table). */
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
  tier: Tier;
  /** How much of the picture's edges is covered by panels, in px. */
  inset?: Inset;
  /** A phone: the table has the screen to itself, and may be shown larger than between the panels of a wide window. */
  handheld?: boolean;
}
export interface Inset { top: number; right: number; bottom: number; left: number }
