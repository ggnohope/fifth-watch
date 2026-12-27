/** How much this device is asked to draw. */
import type { TierId } from './renderer';

let found: 'fast' | 'slow' | 'none' | null = null;
/** WebGL2 on a graphics card, WebGL2 worked out by the processor, or none. Looked up once. */
export function support(): 'fast' | 'slow' | 'none' {
  if (found) return found;
  const probe = (opts?: WebGLContextAttributes) => {
    try {
      const g = document.createElement('canvas').getContext('webgl2', opts);
      if (!g) return false;
      const ok = !!(g.getExtension('EXT_color_buffer_float') ?? g.getExtension('EXT_color_buffer_half_float'));
      g.getExtension('WEBGL_lose_context')?.loseContext();
      return ok;
    } catch {
      return false;
    }
  };
  return (found = probe({ failIfMajorPerformanceCaveat: true }) ? 'fast' : probe() ? 'slow' : 'none');
}
/** Phones get coarser shapes and fewer points; a computer without a graphics card gets the lightest picture. */
export const guess = (): TierId => (support() !== 'fast' ? 'low' : matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 ? 'mid' : 'high');
