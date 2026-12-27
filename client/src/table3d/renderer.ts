import { STRIDE, TEXED, type Geo } from './geo';
import { cross, M, norm, sub, type Mat, type Vec } from './math';
import * as GL from './shaders';
import type { Decal, Lamp, Mesh, Picture, Solid } from './stage';

/**
 * The WebGL2 renderer of hearthlands, made to draw in ink. What stands still keeps its shadow, normals and ambient
 * occlusion for as long as the camera rests; then a frame only redraws colour (lamps flicker, snow falls).
 */

export interface Quality {
  shadow: number;
  taps: 4 | 8 | 16;
  /** Ambient occlusion samples. */
  ao: 10 | 20;
  dof: 0 | 20 | 40;
  bloom: boolean;
}
/** Levels of drawing. scale: picture points per page point; most: how many in all; idle: seconds between two frames at rest; cut: how fine shapes are. */
export interface Tier extends Quality { scale: number; most: number; idle: number; cut: number }
export type TierId = 'high' | 'mid' | 'low';
export const TIERS: Record<TierId, Tier> = {
  high: { shadow: 4096, taps: 16, ao: 20, dof: 40, bloom: true, scale: 1.5, most: 5e6, idle: 0.031, cut: 1 },
  mid: { shadow: 2048, taps: 8, ao: 10, dof: 20, bloom: true, scale: 1.8, most: 1.4e6, idle: 0.039, cut: 0.62 },
  low: { shadow: 1024, taps: 4, ao: 10, dof: 0, bloom: true, scale: 1, most: 0.8e6, idle: 0.06, cut: 0.5 },
};
export interface Light { dir: Vec; ext: number; sun: Vec; sky: Vec; gnd: Vec; fog: Vec; fogD: number; fogK: number; soft: number }
/** The night sky: colour at the horizon, above it, overhead; the moon (direction and size), its colour; stars 0..1; the hills. */
export interface Sky { h: Vec; m: Vec; z: Vec; moon: Vec; moonC: Vec; stars: number; ridge: Vec }
/** A sheet of mist at height y; hole: it thins inside these two radii, down to `thin`. */
export interface Mist { y: number; size: number; c: Vec; op: number; hole: Vec; thin: number }
/** Falling snow in a box. n: how many flakes (at most 900). */
export interface Dots { at: Vec; box: Vec; vel: Vec; size: number; c: Vec; op: number; n: number; twinkle?: number }
export interface Scene {
  /** What stands still. `still` names it: the same name reuses its shadow. */
  solids: Solid[];
  still: string;
  /** What moves this frame. */
  actors: Solid[];
  decals: Picture[];
  halos: Picture[];
  /** At most 24. */
  lamps: Lamp[];
  light: Light;
  sky: Sky;
  mist: Mist[];
  dots: Dots;
  /** Picture of the ground: a square of `size` units round the middle. */
  ground: { t: WebGLTexture; size: number };
  bg: Vec;
  /** The running clock: snow, mist. */
  t: number;
  exp: number;
  vig: number;
  sat: number;
  bloom: number;
  bloomTh: number;
  dof?: number;
  /** Outline: width at 900 pixels of height, and colour. */
  line: number;
  inkC: Vec;
  aoR: number;
  em: number;
}
export interface Eye { eye: Vec; at: Vec; fov: number; /** Moves the picture inside the frame, in half sizes. */ shift: number[] }

interface Program { p: WebGLProgram; u: Record<string, [WebGLUniformLocation, number]> }
interface Target { t: WebGLTexture; f: WebGLFramebuffer; r: WebGLRenderbuffer | null; w: number; h: number }
type Uniform = number | number[] | Float32Array | WebGLTexture;
interface Frame {
  w: number;
  h: number;
  /** Normals and depth. */
  g: Target;
  c: Target;
  out: Target;
  a: Target;
  b: Target;
  d: Target[];
  u: Target[];
  /** The moon's shadow of everything, and of what stands still alone. */
  sm: WebGLTexture;
  smF: WebGLFramebuffer;
  s0: WebGLTexture;
  s0F: WebGLFramebuffer;
  smN: number;
  stillKey: string;
  shadowKey: string;
  geoKey: string;
}

const LINEAR = 0x2601,
  NEAREST = 0x2600;
/** Bytes per vertex: place, normal (10 bits an axis), colour with the texture's number, material, place on the texture, its side and strength. */
const BYTES = 44;
const HERE = M.id();

export class Renderer {
  readonly g: WebGL2RenderingContext;
  q!: Quality;
  /** Phones: pictures at half size. */
  lite = false;
  private pr: Record<string, Program> = {};
  private F: Frame | null = null;
  private cur!: Program;
  private unit = 0;
  private empty: WebGLVertexArrayObject;
  private white: WebGLTexture;
  private flakes: WebGLVertexArrayObject;
  private skins: WebGLTexture;
  private aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null;
  private vp: Mat = M.id();
  private pairs = new Map<Mesh, Map<Mesh, Mesh>>();

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    const g = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('no webgl2');
    if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets');
    this.g = g;
    this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.empty = g.createVertexArray()!;
    this.white = this.tex(1, 1, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, NEAREST, new Uint8Array([255, 255, 255, 255]));
    this.setQuality(quality);
    this.skins = this.paint(512, 16);
    const seeds = new Float32Array(900 * 4).map((_, i) => Math.abs((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1));
    this.flakes = g.createVertexArray()!;
    g.bindVertexArray(this.flakes);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, seeds, g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0);
    g.bindVertexArray(null);
  }

  setQuality(q: Quality) {
    const defs = `\n#define TAPS ${q.taps}\n#define AOS ${q.ao}\n#define DOFS ${q.dof || 20}\n`,
      P = (v: string, f: string) => this.program(v, f.replace('\n', defs)),
      old = this.pr;
    this.q = q;
    this.pr = {
      depth: P(GL.VS_DEPTH, GL.FS_DEPTH),
      gbuf: P(GL.VS_SOLID, GL.FS_GBUF),
      ao: P(GL.VS_FULL, GL.FS_AO),
      aoBlur: P(GL.VS_FULL, GL.FS_AOBLUR),
      solid: P(GL.VS_SOLID, GL.FS_SOLID),
      sky: P(GL.VS_FULL, GL.FS_SKY),
      decal: P(GL.VS_DECAL, GL.FS_DECAL),
      mist: P(GL.VS_MIST, GL.FS_MIST),
      dots: P(GL.VS_DOTS, GL.FS_DOTS),
      down: P(GL.VS_FULL, GL.FS_DOWN),
      up: P(GL.VS_FULL, GL.FS_UP),
      comp: P(GL.VS_FULL, GL.FS_COMP),
      aa: P(GL.VS_FULL, GL.FS_AA),
    };
    for (const p of Object.values(old)) this.g.deleteProgram(p.p);
    this.forget();
  }
  /** Draws shadows and depth anew next time. */
  forget() {
    if (this.F) this.F.geoKey = this.F.shadowKey = this.F.stillKey = '';
  }
  /** Frees the memory of the graphics card at once instead of whenever the page lets go of the canvas. */
  dispose() {
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // ------------------------------------------------------------------ resources

  private program(vs: string, fs: string): Program {
    const g = this.g,
      p = g.createProgram()!;
    for (const [type, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as [number, string][]) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      g.attachShader(p, s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s) ?? 'shader');
      g.deleteShader(s);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) ?? 'program');
    const u: Program['u'] = {},
      n = (g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number) || 0;
    for (let i = 0; i < n; i++) {
      const a = g.getActiveUniform(p, i)!;
      u[a.name.replace('[0]', '')] = [g.getUniformLocation(p, a.name)!, a.type];
    }
    return { p, u };
  }

  /** The texture layers (wood, stone, cloth ...), drawn once by the graphics card instead of downloaded. */
  private paint(size: number, layers: number): WebGLTexture {
    const g = this.g,
      A = g.TEXTURE_2D_ARRAY,
      x = g.createTexture()!,
      f = g.createFramebuffer()!,
      P = this.program(GL.VS_FULL, GL.FS_PAINT);
    g.bindTexture(A, x);
    g.texStorage3D(A, 1 + Math.log2(size), g.RGBA8, size, size, layers);
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.viewport(0, 0, size, size);
    g.useProgram(P.p);
    g.bindVertexArray(this.empty);
    g.disable(g.BLEND);
    g.disable(g.DEPTH_TEST);
    for (let k = 0; k < layers; k++) {
      g.framebufferTextureLayer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, x, 0, k);
      if (P.u.uLayer) g.uniform1i(P.u.uLayer[0], k);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    g.deleteFramebuffer(f);
    g.deleteProgram(P.p);
    g.bindTexture(A, x);
    g.generateMipmap(A);
    g.texParameteri(A, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) g.texParameterf(A, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return x;
  }

  private tex(w: number, h: number, inner: number, fmt: number, type: number, filter: number, data: ArrayBufferView | null = null): WebGLTexture {
    const g = this.g,
      x = g.createTexture()!;
    g.bindTexture(g.TEXTURE_2D, x);
    g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, filter);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, filter);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return x;
  }

  private target(w: number, h: number, depth = false, half = true): Target {
    const g = this.g,
      t = half ? this.tex(w, h, g.RGBA16F, g.RGBA, g.HALF_FLOAT, LINEAR) : this.tex(w, h, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, LINEAR),
      f = g.createFramebuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    let r: WebGLRenderbuffer | null = null;
    if (depth) {
      r = g.createRenderbuffer();
      g.bindRenderbuffer(g.RENDERBUFFER, r);
      g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h);
      g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, r);
    }
    return { t, f, r, w, h };
  }

  /** Everything whose size follows the picture; made anew when that changes. */
  private frame(w: number, h: number): Frame {
    const g = this.g,
      old = this.F,
      smN = Math.min(this.q.shadow, g.getParameter(g.MAX_TEXTURE_SIZE) as number);
    if (old && old.w === w && old.h === h && old.smN === smN) return old;
    if (old) {
      for (const t of [old.sm, old.s0]) g.deleteTexture(t);
      for (const f of [old.smF, old.s0F]) g.deleteFramebuffer(f);
      for (const t of [old.g, old.c, old.out, old.a, old.b, ...old.d, ...old.u]) {
        g.deleteTexture(t.t);
        g.deleteFramebuffer(t.f);
        g.deleteRenderbuffer(t.r);
      }
    }
    const T = (k: number, depth = false, half = true) => this.target(Math.max(1, w >> k), Math.max(1, h >> k), depth, half);
    const map = (filter: number): [WebGLTexture, WebGLFramebuffer] => {
      const t = this.tex(smN, smN, g.DEPTH_COMPONENT32F, g.DEPTH_COMPONENT, g.FLOAT, filter),
        f = g.createFramebuffer()!;
      if (filter === LINEAR) {
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
      }
      g.bindFramebuffer(g.FRAMEBUFFER, f);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0);
      return [t, f];
    };
    const [sm, smF] = map(LINEAR),
      [s0, s0F] = map(NEAREST);
    return (this.F = { w, h, sm, smF, s0, s0F, smN, g: T(0, true), c: T(0, true), out: T(0, false, false), a: T(1), b: T(1), d: [T(2), T(3), T(4), T(5)], u: [T(3), T(4), T(5)], stillKey: '', shadowKey: '', geoKey: '' });
  }

  mesh(geo: Geo): Mesh {
    const g = this.g,
      n = geo.v.length / STRIDE,
      buf = new ArrayBuffer(n * BYTES),
      F = new Float32Array(buf),
      I = new Int32Array(buf),
      U = new Uint8Array(buf),
      H = new Int16Array(buf),
      B = new Int8Array(buf),
      V = geo.v,
      X = geo.x;
    const clip = (x: number, k: number) => Math.round(Math.max(-1, Math.min(1, x)) * k),
      ten = (x: number) => clip(x, 511) & 1023;
    for (let i = 0, v = 0, x = 0, o = 0; i < n; i++, v += STRIDE, x += TEXED, o += BYTES) {
      const f = o >> 2,
        h = o >> 1;
      for (let k = 0; k < 3; k++) {
        F[f + k] = V[v + k];
        U[o + 16 + k] = Math.max(0, Math.min(255, Math.round(V[v + 6 + k] * 255)));
        F[f + 7 + k] = X[x + k];
        B[o + 40 + k] = clip(X[x + 4 + k], 127);
      }
      I[f + 3] = ten(V[v + 3]) | (ten(V[v + 4]) << 10) | (ten(V[v + 5]) << 20);
      U[o + 19] = X[x + 3];
      for (let k = 0; k < 4; k++) H[h + 10 + k] = clip(V[v + 9 + k] / 2, 32767);
      B[o + 43] = clip(X[x + 7] / 2, 127);
    }
    const v = g.createVertexArray()!;
    const b = g.createBuffer()!,
      e = g.createBuffer()!;
    g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, buf, g.STATIC_DRAW);
    this.corners();
    const few = n < 65536;
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, few ? new Uint16Array(geo.i) : new Uint32Array(geo.i), g.STATIC_DRAW);
    g.bindVertexArray(null);
    return { v, n: geo.i.length, type: few ? g.UNSIGNED_SHORT : g.UNSIGNED_INT, b, e };
  }
  /** How a corner lies in the bytes of the buffer bound now; second: its place, normal and texture as the goal of a blend. */
  private corners(second = false) {
    const g = this.g;
    for (const [loc, size, type, unit, at] of second ? [[6, 3, g.FLOAT, 0, 0], [7, 4, g.INT_2_10_10_10_REV, 1, 12], [8, 3, g.FLOAT, 0, 28]] : [
      [0, 3, g.FLOAT, 0, 0],
      [1, 4, g.INT_2_10_10_10_REV, 1, 12],
      [2, 4, g.UNSIGNED_BYTE, 1, 16],
      [3, 4, g.SHORT, 1, 20],
      [4, 3, g.FLOAT, 0, 28],
      [5, 4, g.BYTE, 1, 40],
    ]) {
      g.enableVertexAttribArray(loc);
      g.vertexAttribPointer(loc, size, type, !!unit, BYTES, at);
    }
  }
  /**
   * Two meshes with the same corners in the same order (one figure in two poses), drawn with Solid.mix as anything between
   * them. One may lack the end of the other's list; then the end is not drawn.
   */
  pair(a: Mesh, b: Mesh): Mesh {
    let goals = this.pairs.get(a);
    if (!goals) this.pairs.set(a, (goals = new Map()));
    const known = goals.get(b);
    if (known) return known;
    const g = this.g,
      v = g.createVertexArray()!,
      less = a.n <= b.n ? a : b;
    g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, a.b);
    this.corners();
    g.bindBuffer(g.ARRAY_BUFFER, b.b);
    this.corners(true);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, less.e);
    g.bindVertexArray(null);
    const made: Mesh = { v, n: less.n, type: less.type, b: a.b, e: less.e };
    goals.set(b, made);
    return made;
  }
  /** Gives back the memory of a mesh that will not be drawn again, and of its pairs. */
  free(m: Mesh) {
    const g = this.g;
    for (const p of this.pairs.get(m)?.values() ?? []) g.deleteVertexArray(p.v);
    this.pairs.delete(m);
    for (const goals of this.pairs.values()) {
      const p = goals.get(m);
      if (p) { g.deleteVertexArray(p.v); goals.delete(m); }
    }
    g.deleteVertexArray(m.v);
    g.deleteBuffer(m.b);
    g.deleteBuffer(m.e);
  }

  picture(pic: HTMLCanvasElement, premult = true): WebGLTexture {
    if (this.lite && pic.width > 260) {
      const c = document.createElement('canvas');
      c.width = pic.width >> 1;
      c.height = pic.height >> 1;
      const x = c.getContext('2d')!;
      x.imageSmoothingQuality = 'high';
      x.drawImage(pic, 0, 0, c.width, c.height);
      pic = c;
    }
    const g = this.g,
      x = g.createTexture()!;
    g.bindTexture(g.TEXTURE_2D, x);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premult);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, pic);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return x;
  }

  /** A picture as a card in the world: upright in x,y or lying flat in x,z (its top towards -z). */
  decal(pic: HTMLCanvasElement, w: number, h: number, flat = false): Decal {
    const g = this.g,
      x = this.picture(pic),
      a = w / 2,
      b = h / 2;
    const at = (x0: number, y0: number, u: number, v: number) => (flat ? [x0, 0, -y0, u, v] : [x0, y0, 0, u, v]);
    const quad = [at(-a, -b, 0, 0), at(a, -b, 1, 0), at(-a, b, 0, 1), at(a, -b, 1, 0), at(a, b, 1, 1), at(-a, b, 0, 1)].flat();
    const v = g.createVertexArray()!;
    g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(quad), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 3, g.FLOAT, false, 20, 0);
    g.enableVertexAttribArray(1);
    g.vertexAttribPointer(1, 2, g.FLOAT, false, 20, 12);
    g.bindVertexArray(null);
    return { v, x };
  }

  // ------------------------------------------------------------------ drawing

  private use(name: string, u: Record<string, Uniform>) {
    this.cur = this.pr[name];
    this.g.useProgram(this.cur.p);
    this.unit = 0;
    this.set(u);
  }
  private set(u: Record<string, Uniform>) {
    const g = this.g;
    for (const k in u) {
      const at = this.cur.u[k];
      if (!at) continue;
      const [l, type] = at,
        v = u[k];
      if (type === g.FLOAT) g.uniform1f(l, v as number);
      else if (type === g.INT) g.uniform1i(l, v as number);
      else if (type === g.FLOAT_VEC2) g.uniform2fv(l, v as number[]);
      else if (type === g.FLOAT_VEC3) g.uniform3fv(l, v as number[]);
      else if (type === g.FLOAT_VEC4) g.uniform4fv(l, v as number[]);
      else if (type === g.FLOAT_MAT4) g.uniformMatrix4fv(l, false, v as number[]);
      else {
        g.activeTexture(g.TEXTURE0 + this.unit);
        g.bindTexture(type === g.SAMPLER_2D_ARRAY ? g.TEXTURE_2D_ARRAY : g.TEXTURE_2D, v as WebGLTexture);
        g.uniform1i(l, this.unit++);
      }
    }
  }
  private bind(t: Target | null) {
    const g = this.g;
    g.bindFramebuffer(g.FRAMEBUFFER, t ? t.f : null);
    g.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
  }
  private full(t: Target | null, name: string, u: Record<string, Uniform>) {
    this.bind(t);
    this.quad(name, u);
  }
  private quad(name: string, u: Record<string, Uniform>) {
    this.use(name, u);
    this.g.bindVertexArray(this.empty);
    this.g.drawArrays(this.g.TRIANGLES, 0, 3);
  }
  /** Tells the shader where a solid stands, and how far it has gone to its second shape. */
  private stand(it: Solid) {
    const model = it.model ?? HERE;
    this.set(it.mix ? { uModel: model, uModel2: it.model2 ?? model, uMix: it.mix } : { uModel: model, uMix: 0 });
  }
  private draw(m: Mesh) {
    this.g.bindVertexArray(m.v);
    this.g.drawElements(this.g.TRIANGLES, m.n, m.type, 0);
  }

  /** Draws a scene onto the canvas, which must have its size already. key: changes whenever an actor moves. */
  render(sc: Scene, cam: Eye, key: string) {
    const g = this.g,
      w = this.canvas.width,
      h = this.canvas.height,
      F = this.frame(w, h),
      asp = w / h,
      shift = cam.shift;
    const pj = M.persp(cam.fov, asp, 0.4, 160);
    pj[8] += shift[0];
    pj[9] += shift[1];
    const VP = (this.vp = M.mul(pj, M.look(cam.eye, cam.at, [0, 1, 0])));
    const fwd = norm(sub(cam.at, cam.eye)),
      rt = norm(cross(fwd, [0, 1, 0])),
      up = cross(rt, fwd),
      tan = [Math.tan(cam.fov / 2) * asp, Math.tan(cam.fov / 2)];
    const L = sc.light,
      S = L.ext,
      moon = norm(L.dir),
      LVP = M.mul(M.ortho(-S, S, -S, S, 1, 60), M.look([moon[0] * 26, moon[1] * 26, moon[2] * 26], [0, 0, 0], [0, 1, 0]));
    g.disable(g.BLEND);
    g.depthMask(true);
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);
    g.cullFace(g.BACK);

    // 1. What the moon sees. What stands still keeps its own shadow picture; what moves is added to a copy of it.
    const all = sc.actors.length ? [...sc.solids, ...sc.actors] : sc.solids,
      stillKey = `${sc.still}|${moon.map((x) => x.toFixed(3)).join()}`,
      shadowKey = `${key}|${stillKey}`;
    if (F.shadowKey !== shadowKey) {
      const cast = (list: Solid[]) => {
        g.enable(g.POLYGON_OFFSET_FILL);
        g.polygonOffset(1.5, 3);
        this.use('depth', { uVP: LVP });
        for (const it of list)
          if (!it.noShadow) {
            this.stand(it);
            this.draw(it.mesh);
          }
        g.disable(g.POLYGON_OFFSET_FILL);
      };
      F.shadowKey = shadowKey;
      F.geoKey = '';
      g.viewport(0, 0, F.smN, F.smN);
      if (F.stillKey !== stillKey) {
        F.stillKey = stillKey;
        g.bindFramebuffer(g.FRAMEBUFFER, F.s0F);
        g.clear(g.DEPTH_BUFFER_BIT);
        cast(sc.solids);
      }
      g.bindFramebuffer(g.READ_FRAMEBUFFER, F.s0F);
      g.bindFramebuffer(g.DRAW_FRAMEBUFFER, F.smF);
      g.blitFramebuffer(0, 0, F.smN, F.smN, 0, 0, F.smN, F.smN, g.DEPTH_BUFFER_BIT, NEAREST);
      if (sc.actors.length) {
        g.bindFramebuffer(g.FRAMEBUFFER, F.smF);
        cast(sc.actors);
      }
    }

    // 2. Normals, depth and ambient occlusion.
    const geoKey = `${key}|${sc.still}|${VP.map((x) => x.toFixed(4)).join()}`;
    if (F.geoKey !== geoKey) {
      F.geoKey = geoKey;
      this.bind(F.g);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      this.use('gbuf', { uVP: VP, uCam: cam.eye, uFwd: fwd });
      for (const it of all) {
        this.stand(it);
        this.draw(it.mesh);
      }
      g.disable(g.DEPTH_TEST);
      g.disable(g.CULL_FACE);
      this.full(F.a, 'ao', { uG: F.g.t, uVP: VP, uCam: cam.eye, uFwd: fwd, uRt: rt, uUp: up, uTan: tan, uShift: shift, uRad: sc.aoR });
      this.full(F.b, 'aoBlur', { uA: F.a.t, uG: F.g.t, uDir: [1 / F.a.w, 0] });
      this.full(F.a, 'aoBlur', { uA: F.b.t, uG: F.g.t, uDir: [0, 1 / F.a.h] });
    }

    // 3. The picture: sky, solids, then everything see-through.
    const lp = new Float32Array(96),
      lc = new Float32Array(72),
      lamps = sc.lamps.slice(0, 24);
    lamps.forEach((l, i) => {
      lp.set([l.p[0], l.p[1], l.p[2], l.r], i * 4);
      lc.set(l.c.map((x) => x * (l.k ?? 1)), i * 3);
    });
    const lit: Record<string, Uniform> = {
      uVP: VP, uCam: cam.eye, uMoonD: moon, uSunC: L.sun, uSky: L.sky, uGnd: L.gnd, uFogC: L.fog, uFog: L.fogD, uFogK: L.fogK,
      uLVP: LVP, uSoft: L.soft / S / 2, uRes: [w, h], uSM: F.sm, uL: lp, uLC: lc, uLN: lamps.length, uAO: F.a.t,
    };
    this.bind(F.c);
    g.clearColor(sc.bg[0], sc.bg[1], sc.bg[2], 1);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.CULL_FACE);
    const K = sc.sky;
    this.quad('sky', { uFwd: fwd, uRt: rt, uUp: up, uTan: tan, uShift: shift, uH: K.h, uMd: K.m, uZ: K.z, uMoon: K.moon, uMoonC: K.moonC, uStars: K.stars, uRidge: K.ridge, uT: sc.t });
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);
    this.use('solid', { ...lit, uEm: sc.em, uGT: sc.ground.t, uGS: 1 / sc.ground.size, uTA: this.skins, uAlpha: 1 });
    for (const it of all) {
      this.stand(it);
      this.set({ uGlow: it.glow ?? 0, uTintC: it.tintC ?? [1, 1, 1] });
      this.draw(it.mesh);
    }
    g.disable(g.CULL_FACE);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.depthMask(false);
    const pictures = (list: Picture[]) => {
      if (!list.length) return;
      this.use('decal', lit);
      const unit = this.unit;
      for (const d of list) {
        this.unit = unit;
        this.set({ uModel: d.model, uLit: d.lit ?? 0, uOp: d.op ?? 1, uAdd: d.add ? 1 : 0, uTex: d.d.x });
        g.bindVertexArray(d.d.v);
        if (d.over) g.disable(g.DEPTH_TEST);
        g.drawArrays(g.TRIANGLES, 0, 6);
        if (d.over) g.enable(g.DEPTH_TEST);
      }
    };
    pictures(sc.decals);
    for (const m of sc.mist) {
      this.use('mist', { uVP: VP, uCam: cam.eye, uFwd: fwd, uRes: [w, h], uG: F.g.t, uY: m.y, uSize: m.size, uC: m.c, uOp: m.op, uT: sc.t, uHole: m.hole, uThin: m.thin });
      g.bindVertexArray(this.empty);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
    pictures(sc.halos);
    const d = sc.dots;
    if (d.n > 0) {
      this.use('dots', { uVP: VP, uCtr: d.at, uBox: d.box, uVel: d.vel, uT: sc.t, uPx: h / (2 * tan[1]), uSz: d.size, uTw: d.twinkle ?? 0, uC: d.c, uOp: d.op });
      g.bindVertexArray(this.flakes);
      g.drawArrays(g.POINTS, 0, Math.min(900, d.n));
    }
    g.depthMask(true);
    g.disable(g.BLEND);
    g.disable(g.DEPTH_TEST);

    // 4. Bloom, blur, outlines, tone; then onto the canvas with smoothed edges.
    const bloom = this.q.bloom ? sc.bloom : 0;
    if (bloom) {
      this.full(F.d[0], 'down', { uA: F.c.t, uPx: [2 / w, 2 / h], uTh: sc.bloomTh });
      for (let i = 1; i < 4; i++) this.full(F.d[i], 'down', { uA: F.d[i - 1].t, uPx: [1 / F.d[i - 1].w, 1 / F.d[i - 1].h], uTh: 0 });
      for (let i = 0; i < 3; i++) this.full(F.u[i], 'up', { uA: F.d[i + 1].t, uPx: [1 / F.d[i + 1].w, 1 / F.d[i + 1].h] });
    }
    const far = Math.hypot(...sub(cam.at, cam.eye));
    this.full(F.out, 'comp', {
      uA: F.c.t, uB1: bloom ? F.u[0].t : this.white, uB2: bloom ? F.u[1].t : this.white, uB3: bloom ? F.u[2].t : this.white, uG: F.g.t, uPx: [1 / w, 1 / h], uBloom: bloom,
      uDof: this.q.dof ? ((sc.dof ?? 0) * h) / 900 : 0, uFocus: far, uExp: sc.exp, uVig: sc.vig, uSat: sc.sat, uLine: (h / 900) * sc.line, uReach: Math.max(1, far / 13), uInkC: sc.inkC,
    });
    this.full(null, 'aa', { uA: F.out.t, uPx: [1 / w, 1 / h] });
  }

  /** Where a point of the world is in the last picture: fractions, y down; z is its distance from the eye. */
  project(p: Vec): [number, number, number] {
    const q = M.pt(this.vp, p);
    return [(q[0] / q[3]) * 0.5 + 0.5, 0.5 - (q[1] / q[3]) * 0.5, q[3]];
  }
}
