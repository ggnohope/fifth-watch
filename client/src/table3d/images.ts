/** The pictures on cards, scrolls and pebbles as data URLs, for the page. Drawn once per language and kept. */
import '@fontsource/protest-revolution/400.css';
import { getLang } from '../shared/i18n';
import type { CardId, HouseId } from '../shared/types';
import { art } from './models/art';

const kept = new Map<string, string>();
let lettered = false;
/** Resolves when the lettering is there. Pictures asked for earlier are drawn with what is at hand and not kept. */
export const fontReady: Promise<void> = Promise.race([
  Promise.all(['Aa0123456789', 'ảộơưđĐ', 'āœ'].map((x) => document.fonts.load('400 40px "Protest Revolution"', x))).then(() => { lettered = true; }, () => undefined),
  new Promise<void>((done) => setTimeout(done, 4000)),
]);

function image(key: string, draw: () => HTMLCanvasElement): string {
  const id = `${getLang()}|${key}`,
    had = kept.get(id);
  if (had) return had;
  const url = draw().toDataURL();
  if (lettered) kept.set(id, url);
  return url;
}
export const cardImage = (id: CardId | 'back') => image(`card ${id}`, () => (id === 'back' ? art.cardBack() : art.card(id)));
export const houseImage = (h: HouseId | 'back', rank = 1) => image(`house ${h} ${rank}`, () => (h === 'back' ? art.houseBack() : art.house(h, rank)));
export const pebbleImage = (v: 2 | 3 | 4 | 0) => image(`pebble ${v}`, () => (v ? art.token(v) : art.tokenBack()));
