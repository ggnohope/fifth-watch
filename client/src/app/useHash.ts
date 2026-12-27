import { useSyncExternalStore } from 'react';

/** The part after # in the address: the rules have a page of their own there, so Back leaves it. */
export const useHash = () => useSyncExternalStore((f) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, () => location.hash);
