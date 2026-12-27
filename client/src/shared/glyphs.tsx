import { MASKERS, type CardId, type HouseId, type RoleId, type SpecialId } from './types';

/** Symbols as SVG path data in a 100 x 100 box, filled even-odd: the same ones the 3D table paints on cards. */

const PI = Math.PI;
const pt = (r: number, a: number, cx = 50, cy = 50) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;

const viper = (() => {
  const left: string[] = [], right: string[] = [], n = 72;
  for (let k = 0; k <= n; k++) {
    const s = k / n, a = -PI * 0.62 - (1 - s) * PI * 3.55, r = 7 + 31 * s ** 0.85, w = 1 + 5.4 * Math.min(1, s * 2.6);
    left.push(pt(r + w, a, 50, 54));
    right.unshift(pt(r - w, a, 50, 54));
  }
  const a = -PI * 0.62, hx = 50 + Math.cos(a) * 38, hy = 54 + Math.sin(a) * 38, t = a + PI / 2 + 0.05;
  const at = (x: number, y: number) => `${(hx + Math.cos(t) * x - Math.sin(t) * y).toFixed(1)} ${(hy + Math.sin(t) * x + Math.cos(t) * y).toFixed(1)}`;
  const head = [[3, -10], [15, -9], [25, -1.6], [33, -6], [29, 0], [33, 5], [25, 1.8], [15, 9], [3, 10]].map(([x, y]) => at(x, y));
  return `M${left.join('L')}L${head.join('L')}L${right.join('L')}Z`;
})();

const stray = (() => {
  const out: string[] = [], back: string[] = [];
  for (let k = 0; k <= 48; k++) {
    const a = -0.55 + (k / 48) * 5.35, w = 3 + 5.5 * Math.sin((k / 48) * PI);
    out.push(pt(37 + w, a));
    back.unshift(pt(37 - w, a));
  }
  return `M${out.join('L')}L${back.join('L')}ZM47 26L56 24L53 78L48 78Z`;
})();

export type MaskId = (typeof MASKERS)[number];
export type GlyphId = HouseId | RoleId | SpecialId | MaskId;

export const GLYPH: Record<GlyphId, string> = {
  moth: 'M50 40C41 23 20 13 3 17C3 36 13 52 34 55C23 59 17 69 21 84C34 86 46 73 50 58C54 73 66 86 79 84C83 69 77 59 66 55C87 52 97 36 97 17C80 13 59 23 50 40ZM17 33A7 7 0 1 0 31 33A7 7 0 1 0 17 33ZM69 33A7 7 0 1 0 83 33A7 7 0 1 0 69 33ZM48.6 35C46 25 42 17 34 11L37 8.6C45 15 49 25 50 34C51 25 55 15 63 8.6L66 11C58 17 54 25 51.4 35Z',
  viper,
  stray,
  lookout: 'M3 50C20 23 80 23 97 50C80 77 20 77 3 50ZM31 50A19 19 0 1 0 69 50A19 19 0 1 0 31 50ZM40 50A10 10 0 1 0 60 50A10 10 0 1 0 40 50Z',
  diviner: 'M52 3C58 24 82 38 80 65C79 85 66 97 50 97C34 97 21 85 20 66C19 50 30 44 34 29C40 37 42 42 44 47C50 35 53 20 52 3ZM51 56C58 67 63 73 63 80C63 87 57 91 50 91C43 91 37 87 37 80C37 73 44 67 51 56Z',
  masker: 'M12 13C34 22 66 22 88 13C94 52 79 85 50 97C21 85 6 52 12 13ZM22 40C31 33 42 38 46 49C36 53 27 50 22 40ZM78 40C69 33 58 38 54 49C64 53 73 50 78 40ZM35 67C44 73 56 73 65 67C61 83 39 83 35 67Z',
  sleeper: 'M5 40C22 72 78 72 95 40L90 36C74 61 26 61 10 36ZM20 60L11 72L17 76L27 65ZM37 67.5L32 82L39 84L44 69.5ZM63 67.5L68 82L61 84L56 69.5ZM80 60L89 72L83 76L73 65Z',
  shade: 'M50 2L63 47L50 55L37 47ZM27 58L73 58L73 66L27 66ZM45 69L55 69L55 83L45 83ZM41 91A9 9 0 1 0 59 91A9 9 0 1 0 41 91ZM46 91A4 4 0 1 0 54 91A4 4 0 1 0 46 91Z',
  // A round hand mirror with the blade it turns away caught in the glass.
  mirror: 'M50 3C70 3 85 18 85 37C85 53 74 66 59 70L58 75L56 97L44 97L42 75L41 70C26 66 15 53 15 37C15 18 30 3 50 3ZM50 11C35 11 24 23 24 37C24 51 35 62 50 62C65 62 76 51 76 37C76 23 65 11 50 11ZM66 20L45 44L52 47L35 56L43 41L36 38Z',
  // A candle burnt almost down, its flame leaning in the wind.
  martyr: 'M55 3C58 17 73 26 71 42C70 52 61 58 52 58C42 58 34 51 34 41C34 31 42 28 45 18C49 22 51 26 51 31C55 23 57 13 55 3ZM52 36C57 42 60 45 60 49C60 53 56 55 52 55C48 55 45 53 45 49C45 45 48 42 52 36ZM33 62C40 65 47 60 54 63C60 66 65 62 70 63L69 86L79 88C84 90 83 96 77 96L24 96C17 96 17 90 22 88L32 86Z',
  // A fan with one eye open: the one who planned the night.
  mastermind: 'M50 92C44 80 26 52 4 40C16 18 33 8 50 8C67 8 84 18 96 40C74 52 56 80 50 92ZM27 41C35 29 65 29 73 41C65 53 35 53 27 41ZM41 41A9 9 0 1 0 59 41A9 9 0 1 0 41 41Z',
  // What each Masker does, small beside the mask: scrolls changing places, a spade, an open scroll, a scale, a hand closing, a gavel.
  shapeshifter: 'M8 34C24 14 58 12 78 30L86 20L92 50L63 45L72 37C56 24 32 26 18 40ZM92 66C76 86 42 88 22 70L14 80L8 50L37 55L28 63C44 76 68 74 82 60Z',
  gravedigger: 'M44 4L56 4L56 8L74 8L74 18L56 18L56 50L74 50C75 72 66 88 50 97C34 88 25 72 26 50L44 50L44 18L26 18L26 8L44 8ZM36 59C37 72 42 80 50 86C58 80 63 72 64 59Z',
  troublemaker: 'M10 6L90 6L90 20L82 20L82 80L90 80L90 94L10 94L10 80L18 80L18 20L10 20ZM27 21L27 79L73 79L73 21ZM33 50C42 36 58 36 67 50C58 64 42 64 33 50ZM44 50A6 6 0 1 0 56 50A6 6 0 1 0 44 50Z',
  merchant: 'M46 6L54 6L54 16L90 24L89 31L54 24L54 84L72 88L72 95L28 95L28 88L46 84L46 24L11 31L10 24L46 16ZM17 34L30 60C27 72 7 72 4 60ZM83 34L96 60C93 72 73 72 70 60Z',
  thief: 'M20 96L20 66C10 52 8 38 14 34C20 30 24 40 28 48L28 14C28 4 40 4 40 14L42 40L44 8C45 -2 57 0 56 9L55 40L60 14C62 5 73 8 71 17L66 44L73 30C77 22 87 27 83 36L70 72L70 96ZM36 62A11 11 0 1 0 58 62A11 11 0 1 0 36 62Z',
  judge: 'M36 6L70 40L60 50L26 16ZM20 22L54 56L47 63L13 29ZM56 46L94 84L85 93L47 55ZM8 82L56 82L56 95L8 95Z',
};

/** A symbol in the current text colour. Decorative unless it gets a label. */
export function Glyph({ id, size = 24, label }: { id: GlyphId; size?: number; label?: string }) {
  return (
    <svg className="glyph" viewBox="0 0 100 100" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path fill="currentColor" fillRule="evenodd" d={GLYPH[id]} />
    </svg>
  );
}

/** What a card is: its kind and number, or one of the three special cards. */
export function cardParts(id: CardId): { role: RoleId; n: number } | { special: SpecialId } {
  if (id === 'mirror' || id === 'martyr' || id === 'mastermind') return { special: id };
  return { role: id.slice(0, -1) as RoleId, n: Number(id.slice(-1)) };
}
export const cardGlyph = (id: CardId): GlyphId => {
  const p = cardParts(id);
  return 'role' in p ? p.role : p.special;
};
/** Which of the six Maskers a card is, or null. */
export function maskOf(id: CardId): MaskId | null {
  const p = cardParts(id);
  return 'role' in p && p.role === 'masker' ? MASKERS[p.n - 1] : null;
}
