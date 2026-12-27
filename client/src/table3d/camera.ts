/** Where the picture is taken from: the usual place, what the player's hands make of it, and what an animation takes over. */
import type { Layout } from './layout';
import { clamp, lerp, M, PI, type Vec } from './math';
import type { Eye } from './renderer';
import type { Cam } from './stage';

/** Room taken by panels at the edges, in page points. */
export interface Inset { top?: number; right?: number; bottom?: number; left?: number }

/** From this height on (-1 bottom, 1 top of the picture) what covers the lower edge is a sheet, not a bar. */
const SHEET = -0.5;
const LOW = 6, HIGH = 86, CLOSE = 2.4, FAR = 30;
const eyeOf = (c: Cam, dist: number): Vec => {
  const p = (c.pitch * PI) / 180,
    y = (c.yaw * PI) / 180;
  return [c.at[0] + Math.sin(y) * Math.cos(p) * dist, c.at[1] + Math.sin(p) * dist, c.at[2] + Math.cos(y) * Math.cos(p) * dist];
};

export class Camera {
  /** Where it is, and where it is going. dist is counted for a picture that needs no stepping back (see fit). */
  cur: Cam;
  private goal: Cam;
  private home: Cam;
  /** How far to step back so that all seats stand in the free part of the picture, and how to move it there. */
  private fit = { k: 0, shift: [0, 0] };
  /** Where that is going: a sheet that opens or closes moves the picture gently. */
  private fitGoal = this.fit;
  private free = { x0: -1, x1: 1, y0: -1, y1: 1 };
  private asp = 1.6;
  private handheld = false;
  /** How far the camera looks down in a wide window, in degrees. */
  private usual: number;
  touched = false;

  constructor(private L: Layout, private still: boolean) {
    const grown = L.o / 1.42; // 0 up to seven players, 1 for eleven
    this.usual = lerp(36, 40, grown);
    this.home = { yaw: 0, pitch: this.usual, dist: 12.6, fov: 38, at: [0, 0.2, L.n < 7 ? 0.85 : lerp(0.35, 1.05, grown)], shift: [0, 0] };
    this.goal = { ...this.home };
    this.cur = { ...this.home, yaw: still ? 0 : 14 };
  }

  /** The size of the picture on the page, and the edges that are covered. Gives the part of its width that stays free. */
  frame(w: number, h: number, inset: Inset, tagRoom: number, handheld = false): number {
    const { top = 0, right = 0, bottom = 0, left = 0 } = inset;
    this.asp = w / Math.max(1, h);
    const f = { x0: -1 + (2 * left) / w, x1: 1 - (2 * right) / w, y0: -1 + (2 * bottom) / h, y1: 1 - (2 * (top + tagRoom)) / h };
    // Panels that cover nearly everything cannot be respected.
    if (f.x1 - f.x0 < 0.5) [f.x0, f.x1] = [-1, 1];
    if (f.y1 - f.y0 < 0.5) [f.y0, f.y1] = [-1, 1];
    this.free = f;
    this.handheld = handheld;
    // In a tall window the ring is as small as the width makes it, so look at it from higher up: it fills the height and its cards are easier to read.
    const wide = (this.asp * (f.x1 - f.x0)) / (f.y1 - f.y0),
      pitch = this.usual + 15 * clamp((1.5 - wide) / 0.6) + (handheld ? 9 * clamp((0.9 - wide) / 0.25) : 0);
    this.home = { ...this.home, pitch };
    if (!this.touched) this.goal = { ...this.goal, pitch };
    this.settleFit();
    return (f.x1 - f.x0) / 2;
  }
  private settleFit() {
    // A sheet that asks something shows your own cards itself, so your side of the table may lie under it; the others stay large enough to tap.
    const { L, free: f, home: c } = this,
      desk = [L.seatP(0, -2.75, 0, 5.62), L.seatP(0, 2.42, 0, 5.62)],
      // Held sideways a phone is so low that the desk may slip out below: its cards lie in the corner of the page as well.
      P = f.y0 > SHEET ? [] : this.handheld && this.asp > 1 ? [L.seatP(0, 0, 0, 4.7)] : desk,
      // On a phone the width decides how large the ring is, so it may touch both edges.
      brim = this.handheld ? 1.02 : 0.97;
    for (let i = 1; i < L.n; i++) P.push(L.seatP(i, 0, 1.9, 4), L.seatP(i, -0.7, 0, 4.15), L.seatP(i, 0.7, 0, 4.15));
    let lo = 0.4,
      hi = 6,
      shift = [0, 0];
    for (let n = 0; n < 24; n++) {
      const k = (lo + hi) / 2,
        vp = M.mul(M.persp((c.fov * PI) / 180, this.asp, 0.4, 160), M.look(eyeOf(c, c.dist * k), c.at, [0, 1, 0]));
      let x0 = 99, x1 = -99, y0 = 99, y1 = -99, behind = false;
      for (const p of P) {
        const q = M.pt(vp, p);
        if (q[3] < 0.5) { behind = true; break; }
        x0 = Math.min(x0, q[0] / q[3]); x1 = Math.max(x1, q[0] / q[3]);
        y0 = Math.min(y0, q[1] / q[3]); y1 = Math.max(y1, q[1] / q[3]);
      }
      if (!behind && x1 - x0 < (f.x1 - f.x0) * brim && y1 - y0 < (f.y1 - f.y0) * 0.98) {
        hi = k;
        shift = [(x0 + x1 - f.x0 - f.x1) / 2, (y0 + y1 - f.y0 - f.y1) / 2];
      } else lo = k;
    }
    this.fitGoal = { k: hi, shift };
    if (!this.fit.k || this.still) this.fit = this.fitGoal;
  }

  /** The camera as animations know it (Stage.homeCam): with its real distance and shift. */
  get seen(): Cam { return { ...this.cur, dist: this.cur.dist * this.fit.k, shift: this.cur.shift!.map((x, i) => x + this.fit.shift[i]) }; }
  /** The picture as it is now, or exactly as an animation wants it. */
  eye(own: Cam | null | undefined): Eye {
    const c = own ?? this.seen;
    return { at: c.at, eye: eyeOf(c, c.dist), fov: (c.fov * PI) / 180, shift: [c.shift?.[0] ?? 0, c.shift?.[1] ?? 0] };
  }

  get moving() { return this.steering || this.fitting; }
  private get fitting() {
    const { fit: a, fitGoal: b } = this;
    return Math.abs(a.k - b.k) * 20 + Math.hypot(...a.shift.map((x, i) => x - b.shift[i])) * 20 > 0.03;
  }
  private get steering() {
    const { cur: a, goal: b } = this;
    return Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) + Math.abs(a.dist - b.dist) * 4 + Math.abs(a.fov - b.fov) + Math.hypot(...a.at.map((x, i) => x - b.at[i])) * 10 + Math.hypot(...a.shift!.map((x, i) => x - b.shift![i])) * 20 > 0.03;
  }
  step(dt: number) {
    const k = this.still ? 1 : 1 - Math.exp(-dt * 6.5),
      { cur: a, goal: b, fit: f, fitGoal: g } = this;
    this.fit = this.fitting ? { k: lerp(f.k, g.k, k), shift: f.shift.map((x, i) => lerp(x, g.shift[i], k)) } : g;
    if (!this.steering) { this.cur = { ...b }; return; }
    this.cur = { yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), dist: lerp(a.dist, b.dist, k), fov: lerp(a.fov, b.fov, k), at: a.at.map((x, i) => lerp(x, b.at[i], k)), shift: a.shift!.map((x, i) => lerp(x, b.shift![i], k)) };
  }
  /** After an animation had the camera, the player's own picks up where that one ended. */
  resume(from: Cam) { this.cur = { ...from, dist: from.dist / this.fit.k, shift: this.fit.shift.map((x, i) => (from.shift?.[i] ?? 0) - x) }; }

  turn(yaw: number, pitch: number) {
    this.touched = true;
    this.goal = { ...this.goal, yaw: this.goal.yaw + yaw, pitch: clamp(this.goal.pitch + pitch, LOW, HIGH) };
  }
  /** Fingers want the picture to follow at once. */
  follow() { this.cur = { ...this.cur, yaw: lerp(this.cur.yaw, this.goal.yaw, 0.6), pitch: lerp(this.cur.pitch, this.goal.pitch, 0.6) }; }
  zoom(by: number) {
    this.touched = true;
    this.goal = { ...this.goal, dist: clamp(this.goal.dist * by, CLOSE / this.fit.k, Math.max(this.home.dist * 1.3, FAR / this.fit.k)) };
  }
  reset() {
    this.touched = false;
    const yaw = this.home.yaw + Math.round((this.goal.yaw - this.home.yaw) / 360) * 360; // the short way round
    this.goal = { ...this.home, yaw };
  }
}
