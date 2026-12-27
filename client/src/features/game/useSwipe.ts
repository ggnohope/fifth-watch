import { useRef, type PointerEvent } from 'react';

/** A finger that goes less far than this has tapped. */
const FAR = 26;

/** Handlers for something that is stroked up or down. It needs `touch-action: none`, or the page takes the finger away. */
export function useSwipe(onSwipe: (way: 'up' | 'down') => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) => { from.current = { x: e.clientX, y: e.clientY }; },
    onPointerUp: (e: PointerEvent) => {
      const a = from.current;
      from.current = null;
      if (!a) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (Math.abs(dy) > FAR && Math.abs(dy) > Math.abs(dx)) onSwipe(dy > 0 ? 'down' : 'up');
    },
    onPointerCancel: () => { from.current = null; },
  };
}
