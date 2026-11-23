// Shot plan for "Morning Pour": a barista picks beans, weighs, grinds, blooms and pours a filter coffee.
// 30 fps, 1080x1920. No voice, no captions: music + SFX carry it, every action lands on a sound hit (audio/timeline).
export const FPS = 30;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { x = clamp01(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
/** 0..1 ramp between frames a and b, smootherstep */
export const ramp = (f: number, a: number, b: number) => smooth((f - a) / (b - a));
export const lin = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------- set positions (metres; counter top at y = 0.95, the lens looks toward -z) ----------------
export const TOP = 0.95;
export const GRINDER: V3 = [-0.95, TOP, -0.05];
export const SCALE: V3 = [-0.42, TOP, 0.05];
export const SERVER: V3 = [0.3, TOP, 0.05];
export const KETTLE: V3 = [0.8, TOP, -0.08];
export const CUP: V3 = [0.02, TOP, 0.14];
export const SHELF_Y = 1.36, SHELF_Z = -1.4;
export const JARS: V3[] = [[-0.17, SHELF_Y, SHELF_Z], [0, SHELF_Y, SHELF_Z], [0.17, SHELF_Y, SHELF_Z]];
export const BARISTA: V3 = [0, 0, -0.78];
export const SERVER_H = 0.13, DRIP_H = 0.085;
export const DRIP_TOP = TOP + SERVER_H + DRIP_H; // rim of the dripper

// ---------------- the beats (global frames) ----------------
export const EV = {
  smile: 52, blink1: 30,
  handIn: [112, 138], hover1: 146, hover3: 160, pick: 176, dip: [186, 198], lift: [198, 226],
  tilt: [252, 272], beans: [258, 312], beep: 326,
  tipHopper: [372, 392], hopperFall: [376, 410], grind: [416, 482],
  dose: [522, 546], groundsFall: [528, 566], tap: [572, 586],
  kettleIn: [616, 636], bloomPour: [640, 676], bloom: [648, 720], spiral: [732, 800], drip: [662, 900],
  serverLift: [818, 838], cupPour: [840, 892], serverDown: [894, 912],
  present: [918, 940], grin: 936, wink: 990,
};

export type Cam = { pos: V3; look: V3; fov: number; roll?: number };
export type Shot = { id: string; a: number; b: number; from: Cam; to: Cam; dof: number; barista: boolean; dur?: number };

export const SHOTS: Shot[] = [
  { id: "intro", a: 0, b: 105, dof: 4, barista: true,
    from: { pos: [0.55, 1.5, 3.0], look: [0.05, 1.22, -0.8], fov: 40, roll: 2 }, to: { pos: [0.2, 1.45, 2.15], look: [0, 1.25, -0.8], fov: 40, roll: 0 } },
  { id: "beans", a: 105, b: 240, dof: 13, barista: false,
    from: { pos: [0.2, 1.98, -0.22], look: [0.02, 1.52, SHELF_Z], fov: 40, roll: -3 }, to: { pos: [0.06, 1.92, -0.36], look: [0, 1.52, SHELF_Z], fov: 39, roll: 0 } },
  { id: "weigh", a: 240, b: 360, dof: 13, barista: false,
    from: { pos: [-0.22, 1.2, 0.46], look: [-0.42, 1.03, 0.04], fov: 38, roll: 3 }, to: { pos: [-0.28, 1.16, 0.38], look: [-0.42, 1.03, 0.04], fov: 37, roll: 1 } },
  { id: "grind", a: 360, b: 510, dof: 12, barista: false,
    from: { pos: [-0.66, 1.34, 0.6], look: [-0.95, 1.13, -0.05], fov: 40, roll: -2 }, to: { pos: [-0.74, 1.3, 0.5], look: [-0.95, 1.12, -0.05], fov: 39, roll: -4 } },
  { id: "dose", a: 510, b: 615, dof: 12, barista: false,
    from: { pos: [0.4, 1.55, 0.4], look: [0.3, 1.15, 0.04], fov: 36, roll: 2 }, to: { pos: [0.36, 1.5, 0.33], look: [0.3, 1.15, 0.04], fov: 35, roll: 0 } },
  { id: "bloom", a: 615, b: 728, dof: 13, barista: false,
    from: { pos: [0.3, 1.45, 1.02], look: [0.44, 1.22, 0.03], fov: 40, roll: -2 }, to: { pos: [0.35, 1.42, 0.9], look: [0.44, 1.22, 0.03], fov: 39, roll: -4 } },
  { id: "spiral", a: 728, b: 812, dof: 12, barista: false,
    from: { pos: [0.12, 1.17, 0.78], look: [0.33, 1.13, 0.05], fov: 40, roll: 3 }, to: { pos: [0.16, 1.16, 0.68], look: [0.33, 1.13, 0.05], fov: 39, roll: 4 } },
  { id: "cup", a: 812, b: 915, dof: 12, barista: false,
    from: { pos: [-0.16, 1.26, 0.62], look: [0.06, 1.05, 0.12], fov: 38, roll: 0 }, to: { pos: [-0.12, 1.22, 0.52], look: [0.05, 1.04, 0.13], fov: 37, roll: -2 } },
  { id: "serve", a: 915, b: 1050, dof: 10, barista: true,
    from: { pos: [0.05, 1.42, 1.05], look: [0, 1.36, -0.78], fov: 38, roll: -2 }, to: { pos: [0.02, 1.44, 0.62], look: [0, 1.38, -0.78], fov: 38, roll: 0 } },
];
export const TOTAL = 1050;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

/** grinder kicks: flip-sign shakes that decay over 7 f, at motor start and on each "chunk" of beans */
export const KICKS = [416, 432, 448, 464, 522, 574, 579, 584];
const kick = (f: number) => {
  let k = 0;
  for (const a of KICKS) { const d = f - a; if (d >= 0 && d < 7) k += (d % 2 ? -1 : 1) * (1 - d / 7) * (a === 416 ? 1 : 0.5); }
  return k;
};

/** camera: a smootherstep glide over the first ~40 % of the shot, then a slow creeping push (no static holds) */
export const camAt = (f: number): Cam & { shot: Shot } => {
  const s = shotAt(f), t = (f - s.a) / (s.b - s.a);
  const g = 0.75 * smooth(t / 0.45) + 0.25 * t; // glide then creep
  const pos = lerp3(s.from.pos, s.to.pos, g), look = lerp3(s.from.look, s.to.look, g);
  const k = kick(f) * 0.006;
  pos[0] += k; pos[1] += k * 0.6;
  return { pos, look, fov: lerp(s.from.fov, s.to.fov, g), roll: lerp(s.from.roll ?? 0, s.to.roll ?? 0, g) + kick(f) * 0.6, shot: s };
};

/** crossfade frames at the place/time jumps (in -> serve) */
export const XFADE: number[] = [];
export const FLASH_AT = -1;
