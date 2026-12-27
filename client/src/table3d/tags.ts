/** Finds room for the name tags: none covers another, and the ones that matter keep their place above their figure. */
export interface Tag { x: number; y: number; w: number; h: number; /** 0 is most important. */ rank: number; /** It must be shown, even if that is far from its figure. */ must: boolean }
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** x and y are the middle of a tag's lower edge. better: what a tag covers only if there is no other place. Gives each one's place, or null for a tag that has to go. */
export function arrange(tags: (Tag | null)[], free: Box, better: Box[] = []): ({ x: number; y: number } | null)[] {
  const boxes: Box[] = [],
    out: ({ x: number; y: number } | null)[] = tags.map(() => null);
  const order = tags.map((t, i) => ({ t, i })).filter((q): q is { t: Tag; i: number } => !!q.t).sort((a, b) => a.t.rank - b.t.rank || a.i - b.i);
  for (const { t, i } of order) {
    const hold = (x: number, y: number) => ({ x: Math.min(Math.max(x, free.x0 + t.w / 2), free.x1 - t.w / 2), y: Math.min(Math.max(y, free.y0 + t.h), free.y1) });
    const inside = t.x > free.x0 && t.x < free.x1 && t.y > free.y0 && t.y < free.y1 + t.h;
    if (!inside && !t.must) continue;
    const tries: { x: number; y: number; far: number }[] = [];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -3; dx <= 3; dx++) tries.push({ x: dx * t.w * 0.4, y: dy * (t.h + 2) * 0.75, far: Math.hypot(dx * t.w * 0.4, dy * t.h * 0.75) });
    tries.sort((a, b) => a.far - b.far);
    for (const [q, all] of [...tries.map((q) => [q, true] as const), ...tries.map((q) => [q, false] as const)]) {
      if (!t.must && q.far > t.h * 1.6) continue;
      const p = hold(t.x + q.x, t.y + q.y),
        box = { x0: p.x - t.w / 2 - 1, x1: p.x + t.w / 2 + 1, y0: p.y - t.h - 1, y1: p.y + 1 };
      if ([...boxes, ...(all ? better : [])].some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) continue;
      boxes.push(box);
      out[i] = p;
      break;
    }
    if (!out[i] && t.must) out[i] = hold(t.x, t.y);
  }
  return out;
}
