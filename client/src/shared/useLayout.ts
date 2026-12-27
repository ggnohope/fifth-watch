import { useSyncExternalStore } from 'react';

/**
 * How much room the game screen has:
 *  - desk: wide screens (the table fills the window, panels float at its edges)
 *  - tall: phones and portrait tablets (table on top, everything you press below)
 *  - wide: phones held sideways (table on the left, a column on the right)
 */
export type Layout = 'desk' | 'tall' | 'wide';

const WIDE = '(orientation: landscape) and (max-height: 540px)';
const TALL = '(max-width: 899px)';

function read(): Layout {
  if (matchMedia(WIDE).matches) return 'wide';
  if (matchMedia(TALL).matches) return 'tall';
  return 'desk';
}

function subscribe(cb: () => void) {
  const qs = [WIDE, TALL].map((q) => matchMedia(q));
  qs.forEach((q) => q.addEventListener('change', cb));
  return () => qs.forEach((q) => q.removeEventListener('change', cb));
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, read);
}
