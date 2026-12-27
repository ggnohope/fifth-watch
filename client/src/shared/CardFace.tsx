import { useId } from 'react';
import { cardGlyph, cardParts, GLYPH, maskOf } from './glyphs';
import { hairs } from './ink';
import { t } from './i18n';
import type { CardId, House, HouseId, RoleId } from './types';
import { cardKind, cardName, houseName } from './words';

/**
 * Cards, scrolls and pebbles drawn in SVG, after the ones on the 3D table. Sizes come from CSS:
 * the pictures fill the width of their class. `quiet` = the name already stands beside it.
 */
interface Quiet { quiet?: boolean }
const label = (name: string, quiet?: boolean) => (quiet ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': name });

const W = 348, H = 492;
const MIST = '#5c6476', DARK = '#282c36';

/** What stands behind each role's symbol: a small ink landscape, faint enough to leave the symbol alone. */
const LAND: Record<RoleId | 'special', { d: string; c: string; o: number }[]> = {
  // tiled eaves under a big moon
  lookout: [
    { d: hairs([[6, 286], [90, 264], [200, 290], [342, 250]], 22, 3), c: DARK, o: 0.5 },
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ d: hairs([[26 + k * 37, 286 - 9 * Math.sin(k)], [18 + k * 38, 316 - 8 * Math.sin(k)]], 7, k + 5, 0.1), c: DARK, o: 0.32 })),
  ],
  // smoke that turns into signs
  diviner: [
    { d: hairs([[74, 300], [44, 220], [98, 160], [52, 96], [88, 34]], 18, 7), c: MIST, o: 0.5 },
    { d: hairs([[278, 300], [308, 226], [250, 172], [300, 108], [262, 30]], 16, 9), c: MIST, o: 0.45 },
  ],
  // wind and leaves
  masker: ([[62, 3, -26], [128, 5, 30], [214, 8, -24], [284, 9, 22]] as const).map(([y, s, b]) => ({ d: hairs([[14, y + 18], [100, y + b], [220, y - b], [334, y - 12]], 14, s, 0.7), c: MIST, o: 0.42 })),
  // long clouds
  sleeper: ([[104, 14, 200, 2], [214, 150, 334, 4], [262, 14, 230, 6], [296, 170, 334, 7]] as const).map(([y, a, b, s]) => ({ d: hairs([[a, y], [(a + b) / 2, y - 12], [b, y + 3]], 22, s, 0.8), c: MIST, o: 0.42 })),
  // one cut across the paper
  shade: [{ d: hairs([[338, 14], [250, 116], [124, 226], [14, 300]], 78, 6, 0.75), c: DARK, o: 0.34 }],
  // three calm lines under the rare ones
  special: [330, 352, 374].map((y, k) => ({ d: hairs([[40, y + 6], [130, y - 8], [220, y + 8], [308, y - 4]], 12, k + 12, 0.6), c: MIST, o: 0.42 })),
};

function Symbol({ d, x, y, size, fill = '#101115' }: { d: string; x: number; y: number; size: number; fill?: string }) {
  return <path d={d} fill={fill} fillRule="evenodd" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})`} />;
}

export function CardFace({ id, quiet }: { id: CardId } & Quiet) {
  const p = cardParts(id), mask = maskOf(id);
  const [role, n] = 'role' in p ? [p.role, p.n] : [null, 0];
  const paper = useId();
  return (
    <svg className="card-face" viewBox={`0 0 ${W} ${H}`} {...label(cardName(id), quiet)}>
      <radialGradient id={paper} cx="46%" cy="36%" r="85%">
        <stop offset="0" stopColor="#fffefa" /><stop offset=".62" stopColor="#f7f5ef" /><stop offset="1" stopColor="#dcdad4" />
      </radialGradient>
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="17" fill={`url(#${paper})`} />
      {role === 'lookout' && <circle cx="196" cy="156" r="118" fill={MIST} opacity=".16" />}
      {role === 'sleeper' && <path d="M232 30a56 56 0 1 0 56 74a50 50 0 1 1-56-74Z" fill={MIST} opacity=".32" />}
      <g fill="none" strokeWidth="1.7" strokeLinecap="round">
        {LAND[role ?? 'special'].map((s, k) => <path key={k} d={s.d} stroke={s.c} opacity={s.o} />)}
      </g>
      <rect x="13" y="13" width={W - 26} height={H - 26} rx="9" fill="none" stroke="#14161c" strokeOpacity=".5" strokeWidth="2" />
      <Symbol d={GLYPH[cardGlyph(id)]} x={W / 2} y={role ? 168 : 184} size={!role ? 264 : mask ? 226 : 244} />
      {mask && <><circle cx="62" cy="62" r="37" fill="#f7f5ef" /><circle cx="62" cy="62" r="37" fill="none" stroke="#14161c" strokeWidth="3" /><Symbol d={GLYPH[mask]} x={62} y={62} size={44} /></>}
      {!role
        ? <text x={W / 2} y="440" className="card-word" fontSize="62" textLength={Math.min(280, cardKind(id).length * 32)} lengthAdjust="spacingAndGlyphs">{cardKind(id)}</text>
        : <>
          <text x={W / 2} y="450" className="card-word" fontSize="196">{n}</text>
          <text className="card-word" fontSize="35" fill="#4a4e58" transform={`translate(${W - 53} 372) rotate(90)`}>{cardKind(id)}</text>
          {Array.from({ length: n }, (_, k) => <circle key={k} cx="36" cy={452 - k * 23} r="7.5" fill="#4a4e58" />)}
        </>}
    </svg>
  );
}

const BACK_LINES = Array.from({ length: 12 }, (_, k) => hairs([[22, 40 + k * 38], [110, 24 + k * 38], [230, 54 + k * 38], [326, 34 + k * 38]], 9, k + 3, 0.6)).join('');
const BACK_RING = hairs(Array.from({ length: 13 }, (_, k) => { const a = 0.7 + (k / 12) * 5.4; return [174 + Math.cos(a) * 92, 246 + Math.sin(a) * 92] as [number, number]; }), 46, 4, 0.5);

export function CardBack({ quiet }: Quiet) {
  return (
    <svg className="card-face" viewBox={`0 0 ${W} ${H}`} {...label(t('card.back'), quiet)}>
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="17" fill="#1c1d22" />
      <g fill="none" strokeLinecap="round">
        <path d={BACK_LINES} stroke="#788092" strokeWidth="1.6" opacity=".3" />
        <path d={BACK_RING} stroke="#f0f2f6" strokeWidth="2.6" opacity=".85" />
      </g>
      <rect x="16" y="16" width={W - 32} height={H - 32} rx="9" fill="none" stroke="#f0f2f6" strokeOpacity=".7" strokeWidth="6" />
    </svg>
  );
}

const WASH: Record<HouseId, string> = { moth: '#e09622', viper: '#188c76', stray: '#787c84' };
const DEEP: Record<HouseId, string> = { moth: '#8b5d15', viper: '#0f5749', stray: '#4a4d52' };
const SCROLL_LAND: Record<HouseId, string> = {
  moth: hairs([[60, 316], [130, 300], [220, 318], [288, 302]], 14, 5, 0.6),
  viper: ([[62, 150, 26, 1], [84, 200, 16, 2], [282, 180, -22, 3], [296, 130, -30, 4], [264, 120, -8, 5]] as const).map(([x, h, b, s]) => hairs([[x, 330], [x + b * 0.2, 330 - h * 0.5], [x + b, 330 - h]], 9, s, 0.5)).join(''),
  stray: hairs([[50, 320], [150, 306], [300, 326]], 14, 2, 0.8),
};

/** A house scroll between its rollers: open with symbol, colour and rank, or closed. */
export function HouseFace({ house, quiet }: { house: House | null } & Quiet) {
  const wash = useId(), wood = useId();
  return (
    <svg className="card-face" viewBox={`0 0 ${W} ${H}`} {...label(house ? houseName(house) : t('house.back'), quiet)}>
      <radialGradient id={wash}>
        <stop offset="0" stopColor={house ? WASH[house.house] : '#000'} stopOpacity=".62" /><stop offset=".55" stopColor={house ? WASH[house.house] : '#000'} stopOpacity=".38" /><stop offset="1" stopColor={house ? WASH[house.house] : '#000'} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={wood} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0b0c0f" /><stop offset=".3" stopColor="#3a3d46" /><stop offset=".55" stopColor="#121317" /><stop offset="1" stopColor="#050608" />
      </linearGradient>
      <rect x="34" y="24" width={W - 68} height={H - 48} fill={house ? '#fbfaf6' : '#8d929c'} />
      <g fill="#5b606b"><rect x="34" y="46" width={W - 68} height="18" /><rect x="34" y={H - 64} width={W - 68} height="18" /></g>
      {house ? (
        <>
          <ellipse cx={W / 2} cy="190" rx="138" ry="126" fill={`url(#${wash})`} />
          <path d={SCROLL_LAND[house.house]} fill="none" stroke={DEEP[house.house]} strokeWidth="1.7" strokeLinecap="round" opacity=".5" />
          <Symbol d={GLYPH[house.house]} x={W / 2} y={190} size={house.house === 'stray' ? 204 : 218} />
          {house.house === 'stray'
            ? <text x={W / 2} y="392" className="card-word" fontSize="50" textLength="220" lengthAdjust="spacingAndGlyphs">{t('House.stray')}</text>
            : <>
              <text x={W / 2} y="408" className="card-word" fontSize="140">{house.rank}</text>
              <text className="card-word" fontSize="33" fill={DEEP[house.house]} transform={`translate(${W - 76} 346) rotate(90)`}>{t(`house.${house.house}`)}</text>
            </>}
        </>
      ) : (
        <>
          <path d={hairs([[36, 150], [130, 124], [230, 164], [312, 138]], 30, 2, 0.7) + hairs([[36, 350], [130, 324], [230, 364], [312, 338]], 30, 4, 0.7)} fill="none" stroke={DARK} strokeWidth="1.8" opacity=".35" />
          <rect x="112" y="184" width="124" height="124" rx="14" fill="#17181c" />
          <path d="M196 214a42 42 0 1 0 18 50a34 34 0 1 1-18-50Z" fill="#c9d0dc" />
        </>
      )}
      {[4, H - 44].map((y) => (
        <g key={y}>
          <rect x="2" y={y} width={W - 4} height="40" rx="20" fill={`url(#${wood})`} />
          <rect x="2" y={y} width="24" height="40" rx="10" fill="#c3c7cf" /><rect x={W - 26} y={y} width="24" height="40" rx="10" fill="#c3c7cf" />
        </g>
      ))}
    </svg>
  );
}

/** An Honor pebble; without a value it lies face down. */
export function PebbleFace({ value, quiet }: { value?: number } & Quiet) {
  const stone = useId();
  return (
    <svg className="pebble-face" viewBox="0 0 160 160" {...label(value ? t('pebble.value', { n: value }) : t('pebble.back'), quiet)}>
      <radialGradient id={stone} cx="39%" cy="32%" r="66%">
        <stop offset="0" stopColor="#fff" /><stop offset=".68" stopColor="#eceef1" /><stop offset=".9" stopColor="#c9cdd5" /><stop offset="1" stopColor="#9da2ad" />
      </radialGradient>
      <circle cx="80" cy="80" r="77" fill={`url(#${stone})`} />
      {value ? <text x="80" y="124" className="card-word" fontSize="126">{value}</text> : <ellipse cx="82" cy="80" rx="34" ry="24" transform="rotate(-28 82 80)" fill="#17181c" />}
    </svg>
  );
}
