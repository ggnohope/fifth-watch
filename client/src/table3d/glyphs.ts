/** The game's symbols, inked on cards, scrolls and lanterns: the very ones the page shows as icons. */
import { GLYPH, type GlyphId } from '../shared/glyphs';
import { MASKERS } from '../shared/types';

export { GLYPH, type GlyphId };
export const MASKER_MARK: readonly GlyphId[] = MASKERS;

const paths: Partial<Record<GlyphId, Path2D>> = {};
/** Fills a symbol, centred at x, y, in the canvas's current colour. */
export function glyph(c: CanvasRenderingContext2D, id: GlyphId, x: number, y: number, size: number) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  c.fill((paths[id] ??= new Path2D(GLYPH[id])), 'evenodd');
  c.restore();
}
