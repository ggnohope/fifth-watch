import { Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import type { House } from '../../shared/types';
import { houseName } from '../../shared/words';

/** A house in a line of text. secret: only you know it; short: symbol and rank only. */
export function HouseTag({ house, secret, short }: { house: House; secret?: boolean; short?: boolean }) {
  const name = houseName(house);
  return (
    <span className={`house-tag ${house.house}${secret ? ' secret' : ''}`} title={[short && name, secret && t('p.secret')].filter(Boolean).join(', ') || undefined}>
      <Glyph id={house.house} size={short ? 17 : 15} label={short ? name : undefined} />{!short ? name : house.house !== 'stray' && house.rank}
    </span>
  );
}
