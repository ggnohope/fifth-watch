import { MASKERS, ROLES, type CardId } from '../../shared/types';

/** The whole deck: one of each card. docs/rules.md, "What is dealt". */
export const DECK_SIZE = 33;
export const SPECIALS = ['mirror', 'martyr', 'mastermind'] as const;
export const NUMBERS = [1, 2, 3, 4, 5, 6] as const;
export const KINDS: { id: (typeof ROLES)[number] | 'special'; cards: CardId[] }[] = [
  ...ROLES.map((r) => ({ id: r, cards: NUMBERS.map((n) => `${r}${n}` as CardId) })),
  { id: 'special', cards: [...SPECIALS] },
];
export const MASKER_CARDS = MASKERS.map((_, k) => `masker${k + 1}` as CardId);

/** The bag of Honor pebbles when full: how many are worth what. */
export const BAG = [{ value: 2, count: 14 }, { value: 3, count: 14 }, { value: 4, count: 7 }] as const;

/** Three cards for everybody, of which each keeps two and one goes to the middle; the rest stays away. */
export const dealFor = (players: number) => ({ dealt: 3 * players, held: 2 * players, middle: players, away: DECK_SIZE - 3 * players, chance: (3 * players) / DECK_SIZE });
