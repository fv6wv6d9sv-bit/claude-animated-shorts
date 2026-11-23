// Painted Canvas2D textures for the cafe set (seams painted in as dark tints, soft hand-painted mottling).
import * as THREE from "three";

export const rng = (seed: number) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

export const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
};

const mottle = (g: CanvasRenderingContext2D, w: number, h: number, seed: number, n: number, alpha: number, light = "#ffffff", dark = "#000000") => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = (0.03 + r() * 0.12) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const c = r() < 0.5 ? light : dark;
    gr.addColorStop(0, c); gr.addColorStop(1, "transparent");
    g.globalAlpha = alpha * r(); g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
  }
  g.globalAlpha = 1;
};

/** horizontal wood planks with grain and near-black seams */
export const woodTex = (base: string, seed: number, planks = 5, repeat?: [number, number]) => ctex(1024, 512, (g, w, h) => {
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const ph = h / planks;
  for (let i = 0; i < planks; i++) {
    g.globalAlpha = 0.12 + 0.1 * r(); g.fillStyle = r() < 0.5 ? "#ffffff" : "#3a1e0c"; g.fillRect(0, i * ph, w, ph); g.globalAlpha = 1;
    for (let k = 0; k < 9; k++) { // grain
      const y0 = i * ph + r() * ph; g.strokeStyle = "rgba(70,35,12,0.22)"; g.lineWidth = 1.5 + r() * 2;
      g.beginPath(); g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + Math.sin(x * 0.01 + k + i) * 4 + (r() - 0.5) * 2);
      g.stroke();
    }
    g.fillStyle = "rgba(25,12,5,0.85)"; g.fillRect(0, i * ph, w, 5);
    const cut = r() * w; g.fillRect(cut, i * ph, 5, ph);
  }
  mottle(g, w, h, seed + 3, 30, 0.12);
}, repeat);

export const plasterTex = (base: string, seed: number) => ctex(1024, 1024, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  mottle(g, w, h, seed, 80, 0.1, "#fff8ea", "#a88a60");
});

/** vertical tongue-and-groove wainscot */
export const panelTex = (base: string, seed: number) => ctex(1024, 512, (g, w, h) => {
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const n = 10, bw = w / n;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.08 + 0.08 * r(); g.fillStyle = r() < 0.5 ? "#ffffff" : "#000000"; g.fillRect(i * bw, 0, bw, h); g.globalAlpha = 1;
    g.fillStyle = "rgba(10,20,15,0.75)"; g.fillRect(i * bw, 0, 5, h);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(i * bw + 5, 0, 4, h);
  }
  g.fillStyle = "rgba(10,20,15,0.8)"; g.fillRect(0, 0, w, 14);
  mottle(g, w, h, seed + 5, 20, 0.1);
});

export const tileTex = (a: string, b: string, seed: number, repeat: [number, number]) => ctex(512, 512, (g, w, h) => {
  const r = rng(seed), n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s);
    g.globalAlpha = 0.1 * r(); g.fillStyle = "#000"; g.fillRect(i * s, j * s, s, s); g.globalAlpha = 1;
  }
  g.strokeStyle = "rgba(40,25,15,0.7)"; g.lineWidth = 5;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
}, repeat);

/** subway tiles for the back splash */
export const brickTileTex = (base: string, seed: number, repeat: [number, number]) => ctex(512, 512, (g, w, h) => {
  const r = rng(seed), rows = 8, cols = 4, th = h / rows, tw = w / cols;
  g.fillStyle = "#4a3a30"; g.fillRect(0, 0, w, h);
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * tw + (j % 2 ? tw / 2 : 0);
    g.fillStyle = base; g.fillRect(x + 3, j * th + 3, tw - 6, th - 6);
    g.globalAlpha = 0.12 * r(); g.fillStyle = r() < 0.5 ? "#fff" : "#000"; g.fillRect(x + 3, j * th + 3, tw - 6, th - 6); g.globalAlpha = 1;
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(x + 8, j * th + 7, tw * 0.5, 5);
  }
}, repeat);

/** the street seen through the window: morning sky, painted houses, a tree */
export const windowView = () => ctex(1024, 1024, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, "#6fa6e6"); sky.addColorStop(1, "#d6e6f4");
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rng(7);
  for (let i = 0; i < 5; i++) { // clouds
    const x = r() * w, y = 80 + r() * 200;
    g.fillStyle = "rgba(255,255,255,0.9)";
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 45, y - (k % 2) * 20, 60, 34, 0, 0, Math.PI * 2); g.fill(); }
  }
  const houses = ["#e8b48a", "#f0d7a2", "#c98b74", "#e9c7b2", "#b9c9a2"];
  let x = -20;
  while (x < w) {
    const bw = 160 + r() * 120, bh = 360 + r() * 240, c = houses[Math.floor(r() * houses.length)];
    g.fillStyle = c; g.fillRect(x, h - bh, bw, bh);
    g.fillStyle = "#9a4c3a"; g.beginPath(); g.moveTo(x - 10, h - bh); g.lineTo(x + bw / 2, h - bh - 70); g.lineTo(x + bw + 10, h - bh); g.fill();
    g.fillStyle = "#5c7fa8";
    for (let wy = h - bh + 50; wy < h - 120; wy += 110) for (let wx = x + 25; wx < x + bw - 50; wx += 70) g.fillRect(wx, wy, 34, 60);
    g.strokeStyle = "#241a1a"; g.lineWidth = 5; g.strokeRect(x, h - bh, bw, bh);
    x += bw + 8;
  }
  g.fillStyle = "#4f8a4a";
  for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(760 + Math.cos(k) * 90, 560 + Math.sin(k * 2) * 70, 110, 90, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#6a4426"; g.fillRect(745, 600, 30, 424);
  g.fillStyle = "rgba(255,240,215,0.25)"; g.fillRect(0, 0, w, h); // morning haze
});

/** chalkboard with doodles only (no text): a cup, beans, a kettle, little stars */
export const chalkTex = () => ctex(512, 640, (g, w, h) => {
  g.fillStyle = "#2c3b34"; g.fillRect(0, 0, w, h);
  mottle(g, w, h, 11, 40, 0.15, "#ffffff", "#000000");
  g.strokeStyle = "rgba(245,240,225,0.9)"; g.lineWidth = 7; g.lineCap = "round";
  // cup
  g.beginPath(); g.moveTo(150, 260); g.lineTo(175, 400); g.lineTo(325, 400); g.lineTo(350, 260); g.stroke();
  g.beginPath(); g.ellipse(250, 260, 100, 22, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(365, 315, 35, -1.3, 1.3); g.stroke();
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(205 + i * 45, 220); g.bezierCurveTo(185 + i * 45, 180, 230 + i * 45, 160, 210 + i * 45, 110); g.stroke(); }
  g.beginPath(); g.ellipse(250, 430, 150, 18, 0, 0, Math.PI * 2); g.stroke();
  // beans
  g.strokeStyle = "rgba(232,190,140,0.9)";
  for (const [x, y, a] of [[110, 530, 0.4], [200, 560, -0.3], [300, 535, 0.2], [400, 560, -0.5]]) {
    g.beginPath(); g.ellipse(x, y, 32, 22, a, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(x - 22 * Math.cos(a), y - 22 * Math.sin(a)); g.quadraticCurveTo(x, y + 6, x + 22 * Math.cos(a), y + 22 * Math.sin(a)); g.stroke();
  }
  g.fillStyle = "rgba(245,220,120,0.9)";
  for (const [x, y] of [[80, 90], [430, 120], [90, 330], [440, 420]]) { g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 8 : 20, aa = (k * Math.PI) / 5; g.lineTo(x + rr * Math.cos(aa), y + rr * Math.sin(aa)); } g.fill(); }
  g.strokeStyle = "#6b4a2a"; g.lineWidth = 26; g.strokeRect(0, 0, w, h);
});

/** scale display: grams as a seven-segment-ish readout (a device readout, not a caption) */
export const lcdDraw = (g: CanvasRenderingContext2D, w: number, h: number, v: number) => {
  g.fillStyle = "#1c2a22"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#8fe0a8"; g.font = `bold ${Math.round(h * 0.72)}px monospace`; g.textAlign = "right"; g.textBaseline = "middle";
  g.fillText(v.toFixed(1), w - 16, h * 0.54);
};

/** grain-flecked surface for the coffee grounds */
export const groundsTex = (base: string, seed: number) => ctex(256, 256, (g, w, h) => {
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? "rgba(20,8,2,0.6)" : "rgba(190,130,80,0.45)"; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
}, [2, 2]);

/** bloom crust: lighter tan foam with bubbles */
export const foamTex = () => ctex(256, 256, (g, w, h) => {
  const r = rng(21);
  g.fillStyle = "#a8743e"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const x = r() * w, y = r() * h, rr = 3 + r() * 10;
    g.fillStyle = "rgba(220,170,110,0.8)"; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(70,35,12,0.7)"; g.lineWidth = 1.5; g.stroke();
  }
});
