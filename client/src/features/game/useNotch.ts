import { useSyncExternalStore } from 'react';

/** At which side of a phone held sideways its camera sits. null: unknown, so both sides are kept clear. */
export type NotchSide = 'left' | 'right' | null;

function read(): NotchSide {
  // Safari and Android both count 90 when the top of the phone points to the left.
  const turned = (window as { orientation?: number }).orientation ?? screen.orientation?.angle;
  return turned === 90 ? 'left' : turned === -90 || turned === 270 ? 'right' : null;
}

function subscribe(cb: () => void) {
  addEventListener('orientationchange', cb);
  screen.orientation?.addEventListener?.('change', cb);
  return () => { removeEventListener('orientationchange', cb); screen.orientation?.removeEventListener?.('change', cb); };
}

/** The phone tells the page the same margin for both sides; only one of them needs it. */
export const useNotch = () => useSyncExternalStore(subscribe, read);
