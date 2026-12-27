import { useLayoutEffect, useState, type RefObject } from 'react';

/** The height an element takes right now, 0 while it is not there. layout: the element may come or go when this changes. */
export function useHeight(ref: RefObject<HTMLElement>, layout: string): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) { setHeight(0); return; }
    const watch = new ResizeObserver(() => setHeight(Math.round(el.offsetHeight)));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref, layout]);
  return height;
}
