import { cardParts, maskOf } from './glyphs';
import { t } from './i18n';
import type { CardId, House, HouseId } from './types';

/** Names of cards, houses and lists in the chosen language. */

/** What a card is called, without its number: "Lookout", "Thief", "Mirror". */
export function cardKind(id: CardId): string {
  const p = cardParts(id), mask = maskOf(id);
  if (mask) return t(`mask.${mask}`);
  return 'role' in p ? t(`role.${p.role}`) : t(`special.${p.special}`);
}

/** With its number, which is also its turn inside the watch: "Lookout 3". The space does not break. */
export function cardName(id: CardId): string {
  const p = cardParts(id);
  return 'role' in p ? `${cardKind(id)}\u00a0${p.n}` : cardKind(id);
}

/** What the card does, in one sentence. */
export function cardFx(id: CardId): string {
  const p = cardParts(id);
  return t(`fx.${maskOf(id) ?? ('role' in p ? p.role : p.special)}`);
}

/** The Stray's rank means nothing, so it is left out. */
export const houseName = (h: { house: HouseId; rank: number }) =>
  h.house === 'stray' ? t('house.stray') : t('rank.of', { h: t(`house.${h.house}`), n: h.rank });

/** The name of a scroll that may be unknown. */
export const scrollName = (h: House | null) => (h ? houseName(h) : t('house.back'));

/** "Mai, Khoa and Lam". */
export function listOf(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return t('and', { a: names.slice(0, -1).join(', '), b: names[names.length - 1] });
}

/** A sentence that starts with a name may start with "you". */
export const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
