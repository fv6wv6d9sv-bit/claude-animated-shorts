// The cafe set and everything that moves in it, posed per frame from story.ts.
// World meshes use twoTone() (shade.ts) and get world ink; the barista and the hands are lit cards (cardshade.ts)
// on the NOINK layer carrying their own plum ink; steam is a soft unlit card.
import * as THREE from "three";
import { twoTone, TONE, CHAR, untone } from "./shade";
import { cardShade, CARD_K } from "./cardshade";
import { NOINK } from "./ink";
import { Pen, bodyFront, INK, SKIN, Outfit, Expr, P2, shade as shadeHex } from "./toon";
import { woodTex, plasterTex, panelTex, tileTex, brickTileTex, windowView, chalkTex, lcdDraw, groundsTex, foamTex, rng } from "./paint";
import {
  V3, EV, ramp, lin, lerp, lerp3, smooth, TOP, GRINDER, SCALE, SERVER, KETTLE, CUP, JARS, BARISTA, SERVER_H, DRIP_H, DRIP_TOP, SHELF_Y, SHELF_Z, Shot,
} from "./story";

const lam = (c: THREE.ColorRepresentation | THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) =>
  twoTone(new THREE.MeshLambertMaterial(c instanceof THREE.Texture ? { map: c, ...extra } : { color: c, ...extra }));
const glass = (c: string, op: number) => twoTone(new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: op, depthWrite: true, side: THREE.DoubleSide }));

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0], parent?: THREE.Object3D) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...p); o.castShadow = true; o.receiveShadow = true;
  parent?.add(o);
  return o;
};
const box = (w: number, h: number, d: number, m: THREE.Material, p: V3, parent?: THREE.Object3D) => mesh(new THREE.BoxGeometry(w, h, d), m, [p[0], p[1] + h / 2, p[2]], parent);
const lathe = (pts: [number, number][], seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ---------------- palette ----------------
const C = {
  wall: "#efdcbc", wains: "#6f9a7e", counter: "#2f6e78", top: "#b5783f", shelf: "#8a5634", floorA: "#d9c3a0", floorB: "#a4573c",
  ceramic: "#f3eee4", steel: "#9aa2aa", grinder: "#c9473b", kettle: "#cf7f4c", beansL: "#b17b46", beansM: "#6e3d1d", beansD: "#3a2014",
  grounds: "#5a3418", coffee: "#3b1a0b", crema: "#a8682e", water: "#d6eef6", paper: "#f6f0e2", jars: ["#e9d6b0", "#c97a5a", "#8fb09a"],
};

const BARISTA_OUTFIT: Outfit = { arm: "#b57d5e", jacket: "#f2ece0", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#3a2418", apron: "#c0503a", buttons: "#c9bfae", skin: SKIN };

// ---------------- beans ----------------
const NB = 26;
const BEAN = (() => { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(0.0085, 0.0053, 0.0063); return g; })();
/** points filling a dome of radius r and height h (bottom first), deterministic */
const domePts = (n: number, r: number, h: number, seed: number): V3[] => {
  const R = rng(seed), out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const layer = i / n, rr = r * Math.sqrt(R()) * (1 - 0.55 * layer), a = R() * Math.PI * 2;
    out.push([rr * Math.cos(a), h * layer + 0.004, rr * Math.sin(a)]);
  }
  return out;
};
const rotsOf = (n: number, seed: number) => { const R = rng(seed); return Array.from({ length: n }, () => new THREE.Euler(R() * 6.3, R() * 6.3, R() * 6.3)); };

// ---------------- hand card ----------------
const HAND_SPAN = 0.21; // metres across the 512 px hand canvas
const drawHand = (g: CanvasRenderingContext2D, ang: number, grip: number) => {
  const p = new Pen(g); p.ol = 5;
  const c = 256, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const at = (t: number, s = 0): P2 => [c + dx * t + nx * s, c + dy * t + ny * s];
  p.line([at(20), at(150)], SKIN, 34);              // forearm
  p.line([at(140), at(300)], SKIN, 36);
  p.line([at(250), at(300)], "#f2ece0", 56);        // rolled-up shirt sleeve, at the frame edge
  // fist along the forearm, thumb on the far side of the grip
  const a = Math.atan2(dy, dx);
  p.ell(c, c, 40, 33, SKIN, 5, 0, 360, (a * 180) / Math.PI);
  const t0 = at(-6, -24 * grip);
  p.ell(t0[0], t0[1], 18, 11, SKIN, 4, 0, 360, (a * 180) / Math.PI + 20);
  for (const s of [-12, 0, 12]) { const q = at(-30, s), r = at(-38, s); p.stroke([q, r], 3, INK); }
};

class Card {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; cv: HTMLCanvasElement; tex: THREE.CanvasTexture; key = "";
  constructor(parent: THREE.Object3D, w: number, h: number, pw: number, ph: number, origin: "bottom" | "center") {
    this.cv = document.createElement("canvas"); this.cv.width = pw; this.cv.height = ph;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide }));
    const geo = new THREE.PlaneGeometry(w, h);
    if (origin === "bottom") geo.translate(0, h / 2, 0);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    parent.add(this.mesh);
  }
  draw(key: string, fn: (g: CanvasRenderingContext2D) => void) {
    if (key === this.key) return;
    this.key = key;
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    fn(g);
    this.tex.needsUpdate = true;
  }
}

/** soft steam wisps (unlit, see-through, no ink) */
const steamTex = (seed: number) => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 512;
  const g = c.getContext("2d")!, R = rng(seed);
  g.filter = "blur(5px)"; g.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = `rgba(255,255,255,${0.55 + 0.3 * R()})`; g.lineWidth = 16 + 10 * R();
    const x0 = 80 + k * 50 + R() * 20;
    g.beginPath(); g.moveTo(x0, 500);
    for (let y = 500; y > 30; y -= 20) g.lineTo(x0 + Math.sin(y * 0.022 + k * 2 + R()) * 28 * (1 - y / 600), y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export class Cafe {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#fff1dc", 3);
  private beans: THREE.InstancedMesh;
  private nb = 0;
  private dummy = new THREE.Object3D();
  private barista: Card;
  private hand: Card;
  private scoop = new THREE.Group(); private bowl = new THREE.Group(); private catchCup = new THREE.Group();
  private kettle = new THREE.Group(); private server = new THREE.Group(); private dripper = new THREE.Group(); private cup = new THREE.Group();
  private grinder = new THREE.Group(); private scale = new THREE.Group();
  private lcd: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; v: number };
  private groundsPile: THREE.Mesh; private bed: THREE.Mesh; private dome: THREE.Mesh; private serverCoffee: THREE.Mesh; private cupCoffee: THREE.Mesh;
  private streamMat: THREE.Material; private dripMat: THREE.Material; private groundsMat: THREE.Material; private coffeeStreamMat: THREE.Material;
  private streams: THREE.Mesh[] = [];
  private steam: THREE.Mesh[] = [];
  private jarHeaps: V3[][]; private rots: THREE.Euler[];
  private spoutTip = new THREE.Vector3(); private serverLip = new THREE.Vector3(); private cupLip = new THREE.Vector3(); private grinderSpout = new THREE.Vector3();

  constructor() {
    const R = this.root;
    // ---- light: warm morning key from the front left, frozen for the whole film ----
    this.sun.position.set(-1.6, 3.2, 2.4); this.sun.target.position.set(0, 0.9, -0.4);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -2.2; sc.right = 2.2; sc.top = 2.2; sc.bottom = -2.2; sc.near = 0.5; sc.far = 8;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.01;
    R.add(this.sun, this.sun.target);
    TONE.uLitCol.value.set(1.5, 1.4, 1.24); TONE.uShadeCol.value.set(0.5, 0.45, 0.62); TONE.uShadeLift.value.set(0.05, 0.05, 0.09);
    TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.86; TONE.uTerm.value = 0.18; TONE.uSat.value = 1.06;
    CHAR.uCharTint.value.set(1, 0.95, 0.9); CHAR.uCharShade.value = 0.88; CHAR.uGrad.value = 0.07; CHAR.uBodyGrad.value = 0.2; CHAR.uSideTint.value.set(0.92, 0.9, 0.97);

    // ---- room ----
    const floor = mesh(new THREE.PlaneGeometry(8, 8), lam(tileTex(C.floorA, C.floorB, 3, [16, 16])), [0, 0, 0], R); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    const wallM = lam(plasterTex(C.wall, 5)), wainsM = lam(panelTex(C.wains, 9));
    const BZ = -1.6;
    // back wall with a window hole (x -0.85..-0.2, y 1.72..2.5)
    const wx0 = -0.85, wx1 = -0.2, wy0 = 1.72, wy1 = 2.5;
    box(5, 0.72, 0.1, wallM, [0, 1.0, BZ - 0.05], R); // band under the window
    box(5, 1.0, 0.1, wainsM, [0, 0, BZ - 0.04], R);
    box(5, 1.0, 0.1, wallM, [0, 2.5, BZ - 0.05], R);
    box(wx0 + 2.5, 0.78, 0.1, wallM, [(-2.5 + wx0) / 2, wy0, BZ - 0.05], R);
    box(2.5 - wx1, 0.78, 0.1, wallM, [(2.5 + wx1) / 2, wy0, BZ - 0.05], R);
    box(5, 0.08, 0.06, lam(C.shelf), [0, 0.98, BZ + 0.02], R); // dado rail
    const view = mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: windowView(), color: new THREE.Color(1.15, 1.12, 1.08) }), [(wx0 + wx1) / 2, (wy0 + wy1) / 2, BZ - 0.6], R);
    view.castShadow = false; view.receiveShadow = false;
    const frameM = lam("#f4f0e6");
    for (const [w, h, x, y] of [[wx1 - wx0 + 0.08, 0.05, (wx0 + wx1) / 2, wy0 - 0.04], [wx1 - wx0 + 0.08, 0.05, (wx0 + wx1) / 2, wy1 - 0.01],
      [0.05, wy1 - wy0, wx0 - 0.015, wy0], [0.05, wy1 - wy0, wx1 + 0.015, wy0], [0.03, wy1 - wy0, (wx0 + wx1) / 2, wy0], [wx1 - wx0, 0.03, (wx0 + wx1) / 2, (wy0 + wy1) / 2]] as number[][])
      box(w, h, 0.07, frameM, [x, y, BZ + 0.01], R);
    box(wx1 - wx0 + 0.12, 0.03, 0.12, frameM, [(wx0 + wx1) / 2, wy0 - 0.05, BZ + 0.05], R); // sill
    // chalkboard (doodles only)
    const chalk = mesh(new THREE.PlaneGeometry(0.55, 0.69), lam(chalkTex()), [0.48, 2.08, BZ + 0.01], R); chalk.castShadow = false;
    box(0.6, 0.74, 0.02, lam(C.shelf), [0.48, 1.735, BZ - 0.005], R);
    // shelf + jars
    box(1.3, 0.035, 0.3, lam(C.shelf), [0, SHELF_Y - 0.035, SHELF_Z + 0.03], R);
    for (const s of [-0.5, 0.5]) box(0.03, 0.12, 0.25, lam(C.shelf), [s, SHELF_Y - 0.15, SHELF_Z - 0.02], R);
    JARS.forEach((j, i) => {
      const jar = mesh(lathe([[0, 0], [0.068, 0], [0.074, 0.01], [0.074, 0.17], [0.07, 0.18], [0.064, 0.18], [0.064, 0.16], [0, 0.16]]), lam(C.jars[i]), j, R);
      const tag = mesh(new THREE.PlaneGeometry(0.07, 0.05), lam("#d8b98a"), [j[0], j[1] + 0.085, j[2] + 0.0745], R); tag.castShadow = false;
      const dot = mesh(new THREE.CircleGeometry(0.012, 20), lam([C.beansL, C.beansM, C.beansD][i]), [j[0], j[1] + 0.085, j[2] + 0.0752], R); dot.castShadow = false;
      void jar;
    });
    // mugs and a plant on the shelf ends
    for (const [x, col] of [[-0.5, "#e8a34a"], [-0.42, "#5d8fb8"], [0.47, "#e8e0cf"]] as [number, string][]) {
      const m = mesh(lathe([[0, 0], [0.035, 0], [0.038, 0.08], [0.033, 0.08], [0.03, 0.01], [0, 0.01]]), lam(col), [x, SHELF_Y, SHELF_Z + 0.02], R);
      void m;
    }
    // back counter, espresso machine silhouette, cake dome
    box(3.4, 0.9, 0.42, lam(woodTex("#9b6238", 4)), [0, 0, BZ + 0.21], R);
    box(3.4, 0.03, 0.46, lam(C.top), [0, 0.9, BZ + 0.23], R);
    box(1.2, 0.5, 0.02, lam(brickTileTex("#f1ece1", 2, [2, 1])), [0, 0.93, BZ + 0.005], R).castShadow = false;
    // front counter: teal panelled front, wooden top
    const front = box(3.0, 0.92, 0.6, lam(panelTex(C.counter, 4)), [0, 0, 0], R); void front;
    box(3.08, 0.035, 0.74, lam(woodTex(C.top, 8, 3)), [0, 0.915, 0], R);
    box(3.0, 0.08, 0.04, lam("#26545c"), [0, 0, 0.31], R);
    // pendant lamps: emissive bulbs for the bloom
    for (const x of [-0.55, 0.55]) {
      mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.9, 6), lam("#2a2420"), [x, 2.75, 0.0], R).castShadow = false;
      const shadeG = lathe([[0.012, 0], [0.012, 0.02], [0.13, -0.14], [0.135, -0.15]], 32);
      const sh = mesh(shadeG, lam("#2f5e4e", { side: THREE.DoubleSide }), [x, 2.3, 0], R); sh.castShadow = false;
      const bulb = mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.6) }), [x, 2.18, 0], R); bulb.castShadow = false;
    }
    // plant pot on the counter far left, sugar jar on the right
    const pot = mesh(lathe([[0, 0], [0.06, 0], [0.075, 0.13], [0, 0.13]]), lam("#c9653f"), [-1.32, TOP, -0.1], R); void pot;
    const R2 = rng(99);
    for (let i = 0; i < 9; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.05, 10, 8), lam("#4f8a4a"), [-1.32 + (R2() - 0.5) * 0.12, TOP + 0.16 + R2() * 0.18, -0.1 + (R2() - 0.5) * 0.12], R);
      leaf.scale.set(0.6, 1.4, 0.35); leaf.rotation.set(R2() - 0.5, R2() * 6, (R2() - 0.5) * 0.8);
    }

    // ---- scale + bowl ----
    this.scale.position.set(...SCALE); R.add(this.scale);
    box(0.17, 0.022, 0.15, lam("#3a3d42"), [0, 0, 0], this.scale);
    box(0.13, 0.004, 0.11, lam("#8e959c"), [0, 0.022, -0.01], this.scale);
    const lc = document.createElement("canvas"); lc.width = 256; lc.height = 96;
    const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    this.lcd = { cv: lc, tex: lt, v: -1 };
    const lcdM = new THREE.MeshBasicMaterial({ map: lt, color: new THREE.Color(1.3, 1.3, 1.3) });
    const lm = mesh(new THREE.PlaneGeometry(0.07, 0.016), lcdM, [0.02, 0.011, 0.0752], this.scale); lm.castShadow = false;
    this.bowl.position.set(0, 0.026, -0.01); this.scale.add(this.bowl);
    mesh(lathe([[0, 0], [0.03, 0], [0.055, 0.025], [0.062, 0.045], [0.058, 0.045], [0.05, 0.026], [0.028, 0.004], [0, 0.004]]), lam(C.ceramic, { side: THREE.DoubleSide }), [0, 0, 0], this.bowl);

    // ---- scoop (pivot = where the hand grips the handle end) ----
    R.add(this.scoop);
    const sc0 = new THREE.Group(); sc0.position.set(-0.11, 0, 0); this.scoop.add(sc0);
    mesh(lathe([[0, 0], [0.032, 0], [0.034, 0.035], [0.031, 0.035], [0.029, 0.003], [0, 0.003]]), lam(C.steel, { side: THREE.DoubleSide }), [0, -0.018, 0], sc0);
    box(0.09, 0.006, 0.014, lam(C.steel), [0.06, 0.008, 0], sc0);

    // ---- grinder ----
    this.grinder.position.set(...GRINDER); R.add(this.grinder);
    box(0.16, 0.035, 0.18, lam("#2f3236"), [0, 0, 0], this.grinder);
    box(0.13, 0.2, 0.14, lam(C.grinder), [0, 0.035, -0.02], this.grinder);
    box(0.1, 0.03, 0.03, lam("#2f3236"), [0, 0.135, 0.065], this.grinder); // spout housing
    box(0.12, 0.012, 0.12, lam("#2f3236"), [0, 0.235, -0.02], this.grinder);
    const hop = mesh(lathe([[0.03, 0], [0.07, 0.1], [0.072, 0.1]], 32), glass("#8aa3a8", 0.2), [0, 0.247, -0.02], this.grinder); hop.castShadow = false;
    const dial = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 24), lam("#e9e3d6"), [0.071, 0.16, -0.02], this.grinder); dial.rotation.z = Math.PI / 2;
    this.grinderSpout.set(0, 0.13, 0.08);
    this.catchCup.position.set(0, 0.035, 0.065); this.grinder.add(this.catchCup);
    mesh(lathe([[0, 0], [0.03, 0], [0.033, 0.06], [0.031, 0.06], [0.028, 0.003], [0, 0.003]]), lam(C.steel, { side: THREE.DoubleSide }), [0, 0, 0], this.catchCup);
    this.groundsMat = lam(groundsTex(C.grounds, 4));
    this.groundsPile = mesh(new THREE.ConeGeometry(0.03, 0.03, 24), this.groundsMat, [0, 0, 0], this.catchCup); this.groundsPile.castShadow = false;

    // ---- server + dripper ----
    this.server.position.set(...SERVER); R.add(this.server);
    const sv = mesh(lathe([[0, 0], [0.05, 0], [0.058, 0.04], [0.058, 0.1], [0.045, SERVER_H], [0.047, SERVER_H]], 40), glass("#8aa3a8", 0.16), [0, 0, 0], this.server); sv.castShadow = false;
    this.serverCoffee = mesh(new THREE.CylinderGeometry(0.054, 0.049, 1, 32), new THREE.MeshBasicMaterial({ color: untone("#4e2410") }), [0, 0, 0], this.server); this.serverCoffee.castShadow = false;
    mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI), lam("#2b2b2e"), [0.064, 0.065, 0], this.server).rotation.z = -Math.PI / 2;
    this.serverLip.set(-0.05, SERVER_H, 0);
    this.dripper.position.set(SERVER[0], TOP + SERVER_H, SERVER[2]); R.add(this.dripper);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.008, 32), lam(C.ceramic), [0, 0.004, 0], this.dripper);
    mesh(lathe([[0.022, 0.006], [0.025, 0.006], [0.068, DRIP_H], [0.064, DRIP_H], [0.02, 0.008]], 40), lam(C.ceramic, { side: THREE.DoubleSide }), [0, 0, 0], this.dripper);
    const filt = mesh(lathe([[0.004, 0.012], [0.059, DRIP_H + 0.012], [0.058, DRIP_H + 0.012], [0.003, 0.013]], 40), lam(C.paper, { side: THREE.DoubleSide }), [0, 0, 0], this.dripper); filt.castShadow = false;
    this.bed = mesh(new THREE.CylinderGeometry(1, 0.15, 1, 32), this.groundsMat, [0, 0, 0], this.dripper); this.bed.castShadow = false;
    this.dome = mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam(foamTex()), [0, 0, 0], this.dripper); this.dome.castShadow = false;

    // ---- gooseneck kettle (spout toward -x, handle +x) ----
    this.kettle.position.set(...KETTLE); R.add(this.kettle);
    const kb = new THREE.Group(); kb.position.set(-0.11, -0.055, 0); this.kettle.add(kb); // pivot = handle grip
    const km = lam(C.kettle);
    mesh(lathe([[0, 0], [0.07, 0], [0.074, 0.02], [0.072, 0.1], [0.055, 0.12], [0.03, 0.125], [0, 0.125]], 40), km, [0, 0, 0], kb);
    mesh(new THREE.SphereGeometry(0.012, 12, 8), lam("#2b2b2e"), [0, 0.133, 0], kb);
    const sp = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.06, 0.02, 0), new THREE.Vector3(-0.1, 0.04, 0), new THREE.Vector3(-0.115, 0.12, 0), new THREE.Vector3(-0.15, 0.155, 0), new THREE.Vector3(-0.19, 0.15, 0)]);
    mesh(new THREE.TubeGeometry(sp, 32, 0.006, 10), km, [0, 0, 0], kb);
    const hd = mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 20, Math.PI * 1.1), lam("#2b2b2e"), [0.075, 0.065, 0], kb); hd.rotation.z = -Math.PI / 2 - 0.1;
    this.spoutTip.set(-0.19 - 0.11, 0.15 - 0.055, 0); // in kettle (pivot) space

    // ---- cup + saucer ----
    this.cup.position.set(...CUP); R.add(this.cup);
    mesh(lathe([[0, 0], [0.07, 0], [0.075, 0.008], [0.072, 0.01], [0, 0.006]], 40), lam(C.ceramic), [0, 0, 0], this.cup);
    mesh(lathe([[0, 0.008], [0.03, 0.008], [0.046, 0.06], [0.044, 0.062], [0.026, 0.014], [0, 0.014]], 40), lam(C.ceramic, { side: THREE.DoubleSide }), [0, 0, 0], this.cup);
    mesh(new THREE.TorusGeometry(0.016, 0.005, 8, 16, Math.PI * 1.2), lam(C.ceramic), [0.05, 0.04, 0], this.cup).rotation.z = -Math.PI * 0.6;
    this.cupCoffee = mesh(new THREE.CircleGeometry(1, 32), lam(C.crema), [0, 0, 0], this.cup); this.cupCoffee.rotation.x = -Math.PI / 2; this.cupCoffee.castShadow = false;
    this.cupLip.set(0, 0.062, 0);

    // ---- streams (rebuilt per frame) ----
    this.streamMat = lam(C.water);
    this.dripMat = lam(C.coffee);
    this.coffeeStreamMat = new THREE.MeshBasicMaterial({ color: untone("#5a2a12") });

    // ---- beans ----
    this.beans = new THREE.InstancedMesh(BEAN, lam("#ffffff"), 700);
    this.beans.castShadow = true; this.beans.receiveShadow = true; this.beans.frustumCulled = false;
    R.add(this.beans);
    this.jarHeaps = JARS.map((_, i) => domePts(60, 0.058, 0.035, 10 + i));
    this.rots = rotsOf(700, 3);

    // ---- cards ----
    this.barista = new Card(R, 600 * 0.00216, 1000 * 0.00216, 1500, 2500, "bottom");
    this.barista.mesh.position.set(...BARISTA);
    this.hand = new Card(R, HAND_SPAN, HAND_SPAN, 512, 512, "center");
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), new THREE.MeshBasicMaterial({ map: steamTex(i + 1), transparent: true, depthWrite: false, opacity: 0, toneMapped: true }));
      m.layers.set(NOINK); m.renderOrder = 3; R.add(m); this.steam.push(m);
    }
    void untone; void lerp3;
  }

  // ---------------- per-frame helpers ----------------
  private bean(p: THREE.Vector3 | V3, i: number, col: string, s = 1) {
    if (this.nb >= 700) return;
    const d = this.dummy;
    if (Array.isArray(p)) d.position.set(p[0], p[1], p[2]); else d.position.copy(p);
    d.rotation.copy(this.rots[i % 700]); d.scale.setScalar(s); d.updateMatrix();
    this.beans.setMatrixAt(this.nb, d.matrix);
    this.beans.setColorAt(this.nb, new THREE.Color(col));
    this.nb++;
  }
  private local(o: THREE.Object3D, p: V3) { o.updateWorldMatrix(true, false); return new THREE.Vector3(...p).applyMatrix4(o.matrixWorld); }
  private stream(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, bend = 0) {
    const mid = a.clone().lerp(b, 0.5); mid.x += bend;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, r, 8), mat);
    m.castShadow = false; m.receiveShadow = true;
    this.root.add(m); this.streams.push(m);
  }
  private handAt(world: THREE.Vector3, cam: THREE.Camera, ang: number, grip = 1) {
    const h = this.hand;
    h.mesh.visible = true;
    h.draw(`h${ang.toFixed(2)}|${grip}`, (g) => drawHand(g, ang, grip));
    h.mesh.quaternion.copy(cam.quaternion);
    const toCam = new THREE.Vector3().subVectors(cam.position, world).normalize().multiplyScalar(0.018);
    h.mesh.position.copy(world).add(toCam);
  }
  private puff(i: number, at: THREE.Vector3, t: number, size: number, op: number) {
    const m = this.steam[i]; m.visible = true;
    m.position.set(at.x, at.y + size * (1 + t * 0.6), at.z);
    m.scale.set(size, size, size);
    (m.material as THREE.MeshBasicMaterial).opacity = op;
  }

  /** pose everything for frame f of shot s */
  update(f: number, s: Shot, cam: THREE.PerspectiveCamera) {
    for (const m of this.streams) { m.geometry.dispose(); this.root.remove(m); }
    this.streams = [];
    this.nb = 0;
    this.hand.mesh.visible = false;
    for (const m of this.steam) m.visible = false;
    const id = s.id;

    // ----- resting state -----
    this.scoop.visible = false;
    this.scale.position.set(...SCALE); this.bowl.position.set(0, 0.026, -0.01); this.bowl.rotation.set(0, 0, 0);
    if (this.bowl.parent !== this.scale) this.scale.add(this.bowl);
    this.grinder.position.set(...GRINDER); this.grinder.rotation.set(0, 0, 0);
    this.catchCup.position.set(0, 0.035, 0.065); this.catchCup.rotation.set(0, 0, 0);
    if (this.catchCup.parent !== this.grinder) this.grinder.add(this.catchCup);
    this.server.position.set(...SERVER); this.server.rotation.set(0, 0, 0);
    this.dripper.visible = true;
    this.kettle.position.set(...KETTLE); this.kettle.rotation.set(0, 0, 0); this.kettle.position.y += 0.055; this.kettle.position.x += 0.11;
    this.cup.position.set(...CUP);
    this.groundsPile.visible = false; this.bed.visible = false; this.dome.visible = false;
    const grindAmt = lin(f, EV.grind[0], EV.grind[1]);
    const doseAmt = lin(f, EV.groundsFall[0], EV.groundsFall[1]);
    const drip = lin(f, EV.drip[0], EV.drip[1]);
    const cupAmt = lin(f, EV.cupPour[0], EV.cupPour[1]);
    let serverLevel = 0.065 * Math.pow(drip, 0.8) * (1 - 0.85 * cupAmt);

    // jars on the shelf (middle jar loses a scoop at the dip)
    JARS.forEach((j, k) => {
      const heap = this.jarHeaps[k], col = [C.beansL, C.beansM, C.beansD][k];
      const n = k === 1 && f >= EV.dip[0] + 6 ? heap.length - NB : heap.length;
      for (let i = 0; i < n; i++) this.bean([j[0] + heap[i][0], j[1] + 0.155 + heap[i][1], j[2] + heap[i][2]], i + k * 60, col);
    });

    // ----- shot specific -----
    const scoopHeap = domePts(NB, 0.026, 0.016, 41);
    const bowlHeap = domePts(NB, 0.045, 0.012, 42);
    if (id === "beans") {
      // hand + scoop: in from the right, hover jar 1, jar 3, then dip into jar 2 and lift
      const J = (k: number): V3 => [JARS[k][0] + 0.02, JARS[k][1] + 0.27, JARS[k][2] + 0.02];
      const off: V3 = [0.45, 1.25, -0.9];
      let p = lerp3(off, J(2), ramp(f, EV.handIn[0], EV.handIn[1]));
      p = lerp3(p, J(0), ramp(f, EV.handIn[1] + 2, EV.hover1));
      p = lerp3(p, J(2), ramp(f, EV.hover1 + 4, EV.hover3));
      p = lerp3(p, J(1), ramp(f, EV.hover3 + 4, EV.pick));
      const dip = ramp(f, EV.dip[0], EV.dip[0] + 6) - ramp(f, EV.dip[1] - 4, EV.dip[1]);
      p = [p[0], p[1] - 0.09 * dip + 0.16 * ramp(f, EV.lift[0], EV.lift[1]), p[2]];
      this.scoop.visible = true;
      this.scoop.position.set(p[0] + 0.11, p[1], p[2]);
      this.scoop.rotation.set(0, 0.5, -0.25 * dip + 0.08 * Math.sin(f * 0.15));
      if (f >= EV.dip[1] - 4) for (let i = 0; i < NB; i++) this.bean(this.local(this.scoop, [-0.11 + scoopHeap[i][0], -0.015 + scoopHeap[i][1], scoopHeap[i][2]]), 300 + i, C.beansM);
      this.handAt(this.local(this.scoop, [0, 0.008, 0]), cam, -0.35);
    }
    if (id === "weigh" || id === "intro" || id === "beans" || id === "grind" || id === "dose" || id === "bloom" || id === "spiral" || id === "cup" || id === "serve") {
      // the bowl on the scale fills during "weigh"
      const landed = (i: number) => EV.beans[0] + i * ((EV.beans[1] - EV.beans[0] - 10) / NB) + 10;
      if (id === "weigh") {
        const t = ramp(f, EV.tilt[0], EV.tilt[1]);
        this.scoop.visible = true;
        this.scoop.position.set(SCALE[0] + 0.12, TOP + 0.15, SCALE[2] - 0.0);
        this.scoop.rotation.set(0, 0, -0.1 - 0.9 * t);
        const mouth = this.local(this.scoop, [-0.13, 0.0, 0]);
        let grams = 0;
        for (let i = 0; i < NB; i++) {
          const fl = landed(i), leave = fl - 10;
          const target = this.local(this.bowl, [bowlHeap[i][0], 0.006 + bowlHeap[i][1], bowlHeap[i][2]]);
          if (f < leave) this.bean(this.local(this.scoop, [-0.11 + scoopHeap[i][0], -0.015 + scoopHeap[i][1], scoopHeap[i][2]]), 300 + i, C.beansM);
          else if (f < fl) { const u = (f - leave) / 10; const q = mouth.clone().lerp(target, u); q.y = lerp(mouth.y, target.y, u * u); this.bean(q, 300 + i, C.beansM); }
          else { this.bean(target, 300 + i, C.beansM); grams += 1; }
        }
        this.setLcd(Math.min(18, grams * 18 / NB + (grams === NB ? 0 : (f % 4) * 0.1)));
        this.handAt(this.local(this.scoop, [0, 0.008, 0]), cam, -0.25);
      } else if (id === "beans" || id === "intro") this.setLcd(0);
    }
    if (id === "grind") {
      // bowl tipped into the hopper, then the motor runs
      const t = ramp(f, EV.tipHopper[0], EV.tipHopper[1]);
      this.grinder.add(this.bowl);
      this.bowl.position.set(0.1 - 0.04 * t, 0.42 - 0.04 * t, -0.02);
      this.bowl.rotation.set(0, 0, 1.2 * t);
      const hopperHeap = domePts(NB, 0.04, 0.02, 43);
      const mouth = this.local(this.bowl, [-0.06, 0.04, 0]);
      for (let i = 0; i < NB; i++) {
        const leave = EV.hopperFall[0] + i * 1.1, fl = leave + 8;
        const gone = EV.grind[0] + 6 + i * 2.3; // swallowed by the burrs
        const target = this.local(this.grinder, [hopperHeap[i][0] * 0.8, 0.255 + hopperHeap[i][1] * 1.4 - 0.012 * lin(f, gone - 4, gone), -0.02 + hopperHeap[i][2] * 0.8]);
        if (f < leave) this.bean(this.local(this.bowl, [bowlHeap[i][0], 0.006 + bowlHeap[i][1], bowlHeap[i][2]]), 300 + i, C.beansM);
        else if (f < fl) { const u = (f - leave) / 8; const q = mouth.clone().lerp(target, u); q.y = lerp(mouth.y, target.y, u * u); this.bean(q, 300 + i, C.beansM); }
        else if (f < gone) this.bean(target, 300 + i, C.beansM);
      }
      this.handAt(this.local(this.bowl, [0.065, 0.03, 0]), cam, -0.05);
      if (f > EV.tipHopper[1] + 14) { this.hand.mesh.visible = false; this.bowl.visible = false; } else this.bowl.visible = true;
      // motor buzz: tiny vertical jitter while grinding
      if (f >= EV.grind[0] && f < EV.grind[1]) { this.grinder.position.y += (f % 2 ? 1 : -1) * 0.0015; this.grinder.rotation.z = (f % 2 ? 1 : -1) * 0.006; }
      if (grindAmt > 0) {
        this.groundsPile.visible = true;
        this.groundsPile.scale.set(0.95, grindAmt + 0.01, 0.95); this.groundsPile.position.y = 0.003 + 0.015 * (grindAmt + 0.01);
        if (f < EV.grind[1]) this.stream(this.local(this.grinder, [0, 0.13, 0.072]), this.local(this.catchCup, [0, 0.01 + 0.03 * grindAmt, 0]), 0.004, this.groundsMat);
        if (f < EV.grind[1] + 6) this.puff(0, this.local(this.catchCup, [0, 0.05, 0]), lin(f, EV.grind[0], EV.grind[1] + 6), 0.05, 0.35 * (1 - lin(f, EV.grind[1] - 4, EV.grind[1] + 6)));
      }
    } else if (f >= EV.grind[1]) { this.groundsPile.visible = true; this.groundsPile.scale.set(0.95, 1, 0.95); this.groundsPile.position.y = 0.018; }
    if (!(id === "grind")) this.bowl.visible = true;

    // grounds bed in the filter
    const bedH = 0.03 * doseAmt;
    const bloomUp = ramp(f, EV.bloom[0], EV.bloom[0] + 30) * (1 - 0.6 * ramp(f, EV.bloom[1] - 10, EV.spiral[1]));
    const wet = f >= EV.bloomPour[0];
    if (doseAmt > 0) {
      const y0 = 0.012, rTop = 0.025 + (0.064 - 0.025) * ((y0 + bedH - 0.006) / (DRIP_H - 0.006));
      this.bed.visible = bedH > 0.001;
      this.bed.scale.set(rTop * 0.92, Math.max(bedH, 0.001), rTop * 0.92); this.bed.position.y = y0 + bedH / 2;
      this.dome.visible = wet || f >= EV.tap[0];
      this.dome.scale.set(rTop * 0.92, 0.002 + 0.022 * bloomUp, rTop * 0.92); this.dome.position.y = y0 + bedH;
      (this.dome.material as THREE.MeshLambertMaterial).map = wet ? (this.dome.material as THREE.MeshLambertMaterial).map : null;
      if (!wet) (this.dome.material as THREE.MeshLambertMaterial).color.set(C.grounds); else (this.dome.material as THREE.MeshLambertMaterial).color.set("#ffffff");
    }
    if (id === "dose") {
      // the catch cup comes off the grinder and is tipped into the filter, then a tap to level the bed
      const t = ramp(f, EV.dose[0], EV.dose[1]);
      this.root.add(this.catchCup);
      this.catchCup.position.set(SERVER[0] + 0.07, DRIP_TOP + 0.07 + 0.01 * Math.sin(f * 0.2), SERVER[2] + 0.02);
      this.catchCup.rotation.set(0, 0, 1.7 * t);
      this.groundsPile.visible = doseAmt < 0.98;
      this.groundsPile.scale.set(0.95, Math.max(0.02, 1 - doseAmt), 0.95);
      if (f >= EV.groundsFall[0] && f < EV.groundsFall[1]) this.stream(this.local(this.catchCup, [-0.03, 0.055, 0]), this.local(this.dripper, [0, 0.015 + bedH, 0]), 0.009 * (1 - 0.5 * doseAmt), this.groundsMat, -0.01);
      this.handAt(this.local(this.catchCup, [0.035, 0.03, 0]), cam, 0.25);
      const tap = f >= EV.tap[0] && f < EV.tap[1] ? (f % 4 < 2 ? 0.003 : -0.003) : 0;
      this.server.position.y += tap; this.dripper.position.y = TOP + SERVER_H + tap;
    } else this.dripper.position.y = TOP + SERVER_H;

    // the kettle pour: bloom, then the spiral
    if (id === "bloom" || id === "spiral") {
      const inT = ramp(f, EV.kettleIn[0], EV.kettleIn[1]);
      const pour = Math.max(ramp(f, EV.bloomPour[0] - 6, EV.bloomPour[0]) - ramp(f, EV.bloomPour[1], EV.bloomPour[1] + 8), ramp(f, EV.spiral[0] - 6, EV.spiral[0]) - ramp(f, EV.spiral[1], EV.spiral[1] + 8));
      const target = new THREE.Vector3(SERVER[0], DRIP_TOP + 0.01, SERVER[2]);
      const ang = 0.15 + 0.55 * pour;
      const ks = new THREE.Vector3(KETTLE[0] + 0.1, TOP + 0.3, KETTLE[2]).lerp(new THREE.Vector3(SERVER[0] + 0.33, DRIP_TOP + 0.2, SERVER[2] + 0.01), inT);
      this.kettle.position.copy(ks);
      this.kettle.rotation.set(0, 0, ang);
      const spiral = f >= EV.spiral[0] - 6 ? (f - EV.spiral[0]) * 0.22 : 0;
      const sr = f >= EV.spiral[0] - 6 ? 0.012 + 0.014 * (0.5 + 0.5 * Math.sin(f * 0.07)) : 0;
      const tip = this.local(this.kettle, [this.spoutTip.x, this.spoutTip.y, this.spoutTip.z]);
      // nudge the kettle so its tip sits over the target point
      const aim = new THREE.Vector3(target.x + sr * Math.cos(spiral), tip.y, target.z + sr * Math.sin(spiral));
      this.kettle.position.add(new THREE.Vector3(aim.x - tip.x, 0, aim.z - tip.z).multiplyScalar(inT));
      const tip2 = this.local(this.kettle, [this.spoutTip.x, this.spoutTip.y, this.spoutTip.z]);
      if (pour > 0.4) {
        const land = new THREE.Vector3(tip2.x - 0.004, DRIP_TOP - DRIP_H + 0.012 + bedH + 0.022 * bloomUp, tip2.z);
        this.stream(tip2, land, 0.0028, this.streamMat, -0.004);
      }
      this.handAt(this.local(this.kettle, [0, 0, 0]), cam, -0.15);
      this.kettle.visible = true;
      if (bloomUp > 0.2 && id === "bloom") this.puff(0, new THREE.Vector3(SERVER[0], DRIP_TOP, SERVER[2]), lin(f, EV.bloom[0], EV.bloom[1]), 0.05, 0.45 * ramp(f, EV.bloom[0], EV.bloom[0] + 20));
      if (id === "spiral") this.puff(1, new THREE.Vector3(SERVER[0] - 0.02, DRIP_TOP, SERVER[2]), lin(f, EV.spiral[0], EV.spiral[1]), 0.06, 0.4);
    }
    // coffee dripping into the server
    if (f >= EV.drip[0] && f < EV.serverLift[0] && id !== "cup") {
      const top = new THREE.Vector3(SERVER[0], TOP + SERVER_H + 0.004, SERVER[2]);
      const pulse = 0.6 + 0.4 * Math.sin(f * 0.9);
      this.stream(top, new THREE.Vector3(SERVER[0], TOP + 0.006 + serverLevel, SERVER[2]), 0.0018 * pulse + 0.0008, this.coffeeStreamMat);
    }
    if (id === "cup" || id === "serve") {
      // dripper set aside, the server lifted and poured into the cup
      this.dripper.visible = false;
      const up = ramp(f, EV.serverLift[0], EV.serverLift[1]) - ramp(f, EV.serverDown[0], EV.serverDown[1]);
      const tilt = ramp(f, EV.cupPour[0] - 6, EV.cupPour[0] + 4) - ramp(f, EV.cupPour[1] - 4, EV.cupPour[1] + 4);
      if (id === "cup") {
        this.server.position.set(lerp(SERVER[0], CUP[0] + 0.1, up), TOP + 0.09 * up, lerp(SERVER[2], CUP[2], up));
        this.server.rotation.set(0, 0, 1.0 * tilt);
        if (tilt > 0.5 && f < EV.cupPour[1]) this.stream(this.local(this.server, [this.serverLip.x, this.serverLip.y, 0]), this.local(this.cup, [0, 0.015 + 0.04 * cupAmt, 0]), 0.0042, this.coffeeStreamMat, -0.006);
        this.handAt(this.local(this.server, [0.075, 0.06, 0]), cam, -0.6);
        if (cupAmt > 0.3) this.puff(2, this.local(this.cup, [0, 0.07, 0]), lin(f, EV.cupPour[0], EV.serverDown[1] + 20), 0.05, 0.5 * ramp(f, EV.cupPour[0] + 10, EV.cupPour[1]));
      } else { this.server.position.set(SERVER[0], TOP, SERVER[2]); }
    }
    this.serverCoffee.visible = serverLevel > 0.002;
    this.serverCoffee.scale.set(1, Math.max(serverLevel, 0.001), 1); this.serverCoffee.position.y = 0.005 + serverLevel / 2;
    const lv = 0.014 + 0.04 * cupAmt;
    this.cupCoffee.visible = cupAmt > 0;
    this.cupCoffee.position.y = lv; this.cupCoffee.scale.setScalar(0.03 + (0.044 - 0.03) * ((lv - 0.014) / 0.048));
    (this.cupCoffee.material as THREE.MeshLambertMaterial).color.set(cupAmt > 0.9 ? C.crema : C.coffee);
    this.cup.visible = id !== "serve";

    // ----- barista -----
    this.barista.mesh.visible = s.barista;
    if (s.barista) this.poseBarista(f, cam);

    // steam cards face the lens and sway
    for (const m of this.steam) if (m.visible) { m.quaternion.copy(cam.quaternion); m.position.x += 0.004 * Math.sin(f * 0.05 + m.id); }

    this.beans.count = this.nb;
    this.beans.instanceMatrix.needsUpdate = true;
    if (this.beans.instanceColor) this.beans.instanceColor.needsUpdate = true;
  }

  private setLcd(v: number) {
    if (Math.abs(v - this.lcd.v) < 1e-6) return;
    this.lcd.v = v;
    lcdDraw(this.lcd.cv.getContext("2d")!, 256, 96, v);
    this.lcd.tex.needsUpdate = true;
  }

  private poseBarista(f: number, cam: THREE.PerspectiveCamera) {
    const b = this.barista;
    b.mesh.quaternion.copy(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(cam.position.x - BARISTA[0], cam.position.z - BARISTA[2]), 0)));
    // blinks every ~1.7 s (4 frames), plus a closed-eye smile at the end
    const bp = f % 52, blink = bp < 4 ? [0.5, 1, 1, 0.5][bp] : 0;
    let expr: Expr = "neutral", armL = [0.3, 0.35, 0.15, 0.62], armR = [0.3, 0.35, 0.15, 0.62];
    let holdR: ((p: Pen, h: P2, u: number) => void) | undefined;
    let look = 0, headTilt = 0;
    if (f < 915) {
      expr = f >= EV.smile ? "smile" : "neutral";
      headTilt = f >= EV.smile ? 4 * ramp(f, EV.smile, EV.smile + 10) : 0;
      look = f < 40 ? -0.6 : 0;
    } else {
      const t = ramp(f, EV.present[0], EV.present[1]);
      expr = f >= EV.wink ? "smile_closed" : f >= EV.grin ? "grin" : "smile";
      armR = [lerp(0.3, 0.32, t), lerp(0.35, 0.42, t), lerp(0.15, 0.02, t), lerp(0.62, 0.3, t)];
      armL = [-0.1, 0.42, -0.57, 0.36];
      headTilt = -5 * ramp(f, EV.grin, EV.grin + 8);
      holdR = (p, h, u) => {
        const [x, y] = h;
        p.ell(x, y + 6 * u, 34 * u, 7 * u, "#f3eee4", 2 * u);                                     // saucer
        p.poly([[x - 21 * u, y - 26 * u], [x + 21 * u, y - 26 * u], [x + 15 * u, y + 2 * u], [x - 15 * u, y + 2 * u]], "#f3eee4", 2.4 * u);
        p.ell(x + 24 * u, y - 14 * u, 7 * u, 8 * u, null, 2.4 * u);
        p.ell(x, y - 26 * u, 21 * u, 5 * u, "#a8682e", 2 * u);                                  // crema
        p.ell(x - 4 * u, y - 26.5 * u, 8 * u, 2 * u, "#d39a5c", 0);
      };
      // steam over the cup in 3D, at the card's hand position
      const S = 0.00216, k = Math.sin(f * 0.04);
      const handY = 975 - (420 + 0.12 * 222 + armR[3] * 222);
      const pos = new THREE.Vector3(BARISTA[0] + 0.06, BARISTA[1] + handY * S + 0.08, BARISTA[2] + 0.06);
      if (t > 0.6) this.puff(2, pos, (f - EV.present[1]) / 140, 0.08 + 0.005 * k, 0.55 * ramp(f, EV.present[1] - 6, EV.present[1] + 10));
    }
    const key = `${expr}|${blink}|${armL.map((v) => v.toFixed(3))}|${armR.map((v) => v.toFixed(3))}|${look}|${headTilt.toFixed(1)}`;
    b.draw(key, (g) => {
      g.setTransform(2.5, 0, 0, 2.5, 0, 0);
      bodyFront(new Pen(g), BARISTA_OUTFIT, { mode: "stand", expr, blink, look, headTilt, armL, armR, holdR, seed: 4, facing: 0 });
    });
  }
}
