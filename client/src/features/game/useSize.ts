import { useLayoutEffect, useState, type RefObject } from 'react';

interface Size { width: number; height: number }
const NONE: Size = { width: 0, height: 0 };

/** The room an element takes right now, 0 while it is not there. layout: the element may come or go when this changes. */
export function useSize(ref: RefObject<HTMLElement>, layout: string): Size {
  const [size, setSize] = useState(NONE);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) { setSize(NONE); return; }
    const watch = new ResizeObserver(() => {
      const width = Math.round(el.offsetWidth), height = Math.round(el.offsetHeight);
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref, layout]);
  return size;
}
