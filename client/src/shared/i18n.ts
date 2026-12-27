import { useSyncExternalStore } from 'react';
import { EN, VI } from './texts';

export type Lang = 'vi' | 'en';
const DICTS: Record<Lang, Record<string, string>> = { vi: VI, en: EN };
const KEY = 'fw.lang';
const listeners = new Set<() => void>();

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  // Vietnamese unless the browser asks for another language.
  return navigator.language && !navigator.languages.some((l) => l.toLowerCase().startsWith('vi')) ? 'en' : 'vi';
}

let lang: Lang = initialLang();
document.documentElement.lang = lang;

export function setLang(l: Lang) {
  lang = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((f) => f());
}
export const getLang = () => lang;

export function useLang(): Lang {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => lang);
}

export const has = (key: string) => key in DICTS[lang];

/** The text for a key in the chosen language, with {name} places filled in. */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? EN[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const errorText = (code: string) => (has(`err.${code}`) ? t(`err.${code}`) : t('err.default', { code }));
