// Grafica stilizzata: tutto è fatto con forme semplici di three.js (niente immagini).
import * as THREE from 'three';
import { FUR } from '../items.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshBasicMaterial({ color, ...opts }));
  return matCache.get(key);
}
const geoCache = new Map();
function cached(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

export function rect(w, h, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(cached(`r${w},${h}`, () => new THREE.PlaneGeometry(w, h)), mat(color, opts));
  m.position.set(x, y, z); return m;
}
export function ellipse(rx, ry, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(cached('c', () => new THREE.CircleGeometry(1, 28)), mat(color, opts));
  m.scale.set(rx, ry, 1); m.position.set(x, y, z); return m;
}
export function poly(points, color, z = 0, opts) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(p[0], p[1])));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(color, opts));
  m.position.z = z; return m;
}
function pivot(x, y, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); return g; }

export function lerpColor(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex(); }

// ---------------------------------------------------------------- palette
export function palette(theme) {
  const t = theme.time, city = theme.place === 'city';
  const P = {
    day:    { skyTop: 0x7cc6f2, skyBot: 0xfdf3d8, far: city ? 0xa9c2d8 : 0x9cb8d6, mid: city ? 0x8aa1b8 : 0x7fb27a,
              wall: [0xf3e6cf, 0xe8d6b8, 0xd9c7a8, 0xf0dcc4], roof: [0x40506b, 0x4a5d7a, 0x5b4a6b], window: 0x7aa3c4, lit: 0.05 },
    sunset: { skyTop: 0xf08a7e, skyBot: 0xffd59e, far: 0xc48a9e, mid: city ? 0x8a5f7a : 0x7a6a5a,
              wall: [0xf0cfb0, 0xe2b89a, 0xd8a98a, 0xeec2a2], roof: [0x4d3a5a, 0x5a4060, 0x3e3550], window: 0xffc36b, lit: 0.35 },
    night:  { skyTop: 0x0b1033, skyBot: 0x30336e, far: 0x1d2350, mid: city ? 0x232a5c : 0x1b2b40,
              wall: [0x3a3f6b, 0x454a78, 0x353a62, 0x4b4f80], roof: [0x1c1f3a, 0x23264a, 0x2b2448], window: 0xffd36b, lit: 0.6 }
  };
  return P[t] || P.day;
}

// ---------------------------------------------------------------- gattino
export function makeCat(look = { fur: 'orange', acc: 'none' }) {
  const fur = FUR[look.fur] || FUR.orange;
  const root = new THREE.Group();
  const body = pivot(0, 0); root.add(body);        // si inclina e rimbalza
  const z = 0;
  // zampe (dietro al corpo)
  const legs = [];
  for (const [lx, back] of [[0.32, 1], [0.18, 0], [-0.3, 1], [-0.42, 0]]) {
    const p = pivot(lx, 0.36, back ? -0.02 : 0.02);
    p.add(rect(0.13, 0.32, back ? fur.dark : fur.body, 0, -0.16));
    p.add(ellipse(0.08, 0.05, back ? fur.dark : fur.belly, 0, -0.31, 0.001));
    body.add(p); legs.push(p);
  }
  // coda (catena di segmenti)
  const tail = pivot(-0.5, 0.5, -0.01); body.add(tail);
  let seg = tail; const tailSegs = [];
  for (let i = 0; i < 5; i++) {
    const s = pivot(i === 0 ? 0 : -0.13, 0); s.add(ellipse(0.09, 0.07, i === 4 ? fur.dark : fur.body, -0.06, 0));
    seg.add(s); seg = s; tailSegs.push(s);
  }
  body.add(ellipse(0.56, 0.3, fur.body, 0, 0.5, z));
  body.add(ellipse(0.38, 0.16, fur.belly, 0.05, 0.38, z + 0.001));
  if (fur.patch) {
    body.add(ellipse(0.2, 0.14, fur.dark, -0.2, 0.6, z + 0.002));
    body.add(ellipse(0.14, 0.1, fur.patch, 0.12, 0.66, z + 0.002));
  } else {
    for (let i = 0; i < 3; i++) body.add(rect(0.06, 0.2, fur.dark, -0.28 + i * 0.16, 0.7, z + 0.002));
  }
  // testa
  const head = pivot(0.5, 0.76, 0.01); body.add(head);
  head.add(poly([[-0.26, 0.12], [-0.17, 0.42], [-0.02, 0.2]], fur.body, 0));
  head.add(poly([[0.04, 0.2], [0.18, 0.43], [0.27, 0.1]], fur.body, 0));
  head.add(poly([[-0.21, 0.16], [-0.16, 0.33], [-0.07, 0.2]], 0xf6a5b5, 0.001));
  head.add(poly([[0.09, 0.2], [0.17, 0.34], [0.22, 0.13]], 0xf6a5b5, 0.001));
  head.add(ellipse(0.31, 0.27, fur.body, 0, 0, 0.002));
  head.add(ellipse(0.14, 0.09, fur.belly, 0.12, -0.11, 0.003));
  const eyes = pivot(0, 0, 0.004); head.add(eyes);
  for (const ex of [-0.04, 0.15]) {
    eyes.add(ellipse(0.055, 0.075, 0x1a1a22, ex, 0.04, 0));
    eyes.add(ellipse(0.02, 0.025, 0xffffff, ex + 0.02, 0.07, 0.001));
  }
  head.add(poly([[0.2, -0.06], [0.27, -0.06], [0.235, -0.1]], 0xe87a8f, 0.005));
  for (const wy of [-0.09, -0.13]) head.add(rect(0.22, 0.012, 0x33333a, 0.36, wy, 0.005));
  for (const cx of [-0.12, 0.24]) head.add(ellipse(0.05, 0.03, 0xf6a5b5, cx, -0.07, 0.004, { transparent: true, opacity: 0.6 }));

  // accessori
  if (look.acc === 'scarf') {
    body.add(rect(0.2, 0.36, 0xd9483b, 0.3, 0.6, 0.02)).rotation.z = -0.25;
    const flap = rect(0.1, 0.32, 0xb8352a, 0.15, 0.42, 0.021); flap.rotation.z = 0.5; body.add(flap);
  } else if (look.acc === 'bell') {
    body.add(rect(0.08, 0.36, 0xd9483b, 0.33, 0.6, 0.02)).rotation.z = -0.25;
    body.add(ellipse(0.07, 0.07, 0xf4c542, 0.38, 0.44, 0.021));
  } else if (look.acc === 'headband') {
    const hb = rect(0.62, 0.08, 0xffffff, 0, 0.13, 0.006); hb.rotation.z = 0.08; head.add(hb);
    head.add(ellipse(0.04, 0.04, 0xd9483b, 0.05, 0.135, 0.007));
    const tie = rect(0.22, 0.05, 0xffffff, -0.38, 0.1, -0.01); tie.rotation.z = -0.4; head.add(tie);
  } else if (look.acc === 'bow') {
    head.add(poly([[0.05, 0.26], [-0.08, 0.36], [-0.08, 0.16]], 0xff7eb6, 0.01));
    head.add(poly([[0.05, 0.26], [0.18, 0.36], [0.18, 0.16]], 0xff7eb6, 0.01));
    head.add(ellipse(0.035, 0.035, 0xe0559a, 0.05, 0.26, 0.011));
  }

  let tAnim = 0, blink = 0;
  return {
    group: root,
    // state: 'idle' | 'run' | 'jump' | 'fall'
    animate(dt, state, speed = 1) {
      tAnim += dt * (state === 'run' ? 10 * speed : 3);
      const s = Math.sin(tAnim);
      if (state === 'run') {
        legs[0].rotation.z = s * 0.7; legs[1].rotation.z = -s * 0.7;
        legs[2].rotation.z = -s * 0.7; legs[3].rotation.z = s * 0.7;
        body.position.y = Math.abs(s) * 0.06; body.rotation.z = 0;
      } else if (state === 'jump' || state === 'fall') {
        const up = state === 'jump';
        legs[0].rotation.z = legs[1].rotation.z = up ? 0.9 : -0.5;
        legs[2].rotation.z = legs[3].rotation.z = up ? -0.9 : 0.4;
        body.rotation.z = up ? 0.15 : -0.1; body.position.y = 0;
      } else {
        legs.forEach(l => { l.rotation.z *= 0.8; });
        body.rotation.z *= 0.8; body.position.y = 0;
        body.scale.y = 1 + Math.sin(tAnim) * 0.02;
      }
      tailSegs.forEach((sg, i) => { sg.rotation.z = (state === 'run' ? -0.25 : -0.35) + Math.sin(tAnim * 0.6 + i * 0.7) * 0.18; });
      blink -= dt;
      if (blink < -3) blink = 0.12;
      eyes.scale.y = blink > 0 ? 0.15 : 1;
    }
  };
}

// nuvoletta mochi (potenziamento volo): rosa pastello, con faccina
export function makeCloud() {
  const g = new THREE.Group();
  for (const [x, y, r] of [[-0.55, 0, 0.32], [-0.2, 0.12, 0.4], [0.2, 0.1, 0.42], [0.55, 0, 0.32], [0, -0.08, 0.38]])
    g.add(ellipse(r, r * 0.8, 0xfff0f6, x, y, 0));
  for (const [x, y, r] of [[-0.35, -0.12, 0.2], [0.35, -0.12, 0.2]]) g.add(ellipse(r, r * 0.7, 0xffd3e6, x, y, -0.01));
  g.add(ellipse(0.04, 0.05, 0x553344, -0.12, 0.02, 0.01));
  g.add(ellipse(0.04, 0.05, 0x553344, 0.12, 0.02, 0.01));
  g.add(ellipse(0.06, 0.035, 0xff9ec4, -0.24, -0.06, 0.01));
  g.add(ellipse(0.06, 0.035, 0xff9ec4, 0.24, -0.06, 0.01));
  return g;
}

// ---------------------------------------------------------------- oggetti
export function makeFish(big = false) {
  const g = new THREE.Group();
  const c = big ? 0xf4c542 : 0x6fb7e8, d = big ? 0xd99a1e : 0x3f86c2;
  g.add(ellipse(0.28, 0.15, c, 0, 0, 0));
  g.add(poly([[-0.2, 0], [-0.42, 0.15], [-0.42, -0.15]], d, -0.001));
  g.add(ellipse(0.035, 0.035, 0x1a1a22, 0.15, 0.03, 0.001));
  g.add(rect(0.04, 0.2, d, -0.02, 0, 0.001));
  if (big) g.scale.setScalar(1.5);
  return g;
}

export function makeHeart() {
  const g = new THREE.Group();
  g.add(ellipse(0.17, 0.17, 0xe8445a, -0.13, 0.06));
  g.add(ellipse(0.17, 0.17, 0xe8445a, 0.13, 0.06));
  g.add(poly([[-0.29, 0.02], [0.29, 0.02], [0, -0.32]], 0xe8445a));
  g.add(ellipse(0.05, 0.05, 0xffffff, -0.15, 0.12, 0.01));
  return g;
}

export function makeTanuki() {
  const g = new THREE.Group(), b = pivot(0, 0); g.add(b);
  const tail = pivot(-0.4, 0.35, -0.01); b.add(tail);
  tail.add(ellipse(0.22, 0.14, 0x8a6240, -0.15, 0));
  tail.add(rect(0.06, 0.25, 0x4a3424, -0.2, 0, 0.001)); tail.add(rect(0.06, 0.25, 0x4a3424, -0.06, 0, 0.001));
  const feet = [pivot(0.2, 0.15), pivot(-0.2, 0.15)];
  feet.forEach(f => { f.add(rect(0.14, 0.18, 0x4a3424, 0, -0.07, -0.005)); b.add(f); });
  b.add(ellipse(0.42, 0.33, 0x9a7048, 0, 0.42));
  b.add(ellipse(0.25, 0.2, 0xe8d2b0, 0.05, 0.35, 0.001));
  const h = pivot(0.25, 0.75, 0.01); b.add(h);
  h.add(ellipse(0.08, 0.1, 0x4a3424, -0.12, 0.2, -0.001)); h.add(ellipse(0.08, 0.1, 0x4a3424, 0.12, 0.2, -0.001));
  h.add(ellipse(0.27, 0.22, 0x9a7048, 0, 0, 0));
  h.add(ellipse(0.22, 0.08, 0x3a2a1e, 0.03, 0.02, 0.001));
  h.add(ellipse(0.035, 0.035, 0xffffff, -0.05, 0.03, 0.002)); h.add(ellipse(0.035, 0.035, 0xffffff, 0.1, 0.03, 0.002));
  h.add(ellipse(0.06, 0.04, 0x1a1a1a, 0.22, -0.07, 0.002));
  // fogliolina in testa
  const leaf = poly([[0, 0.18], [0.12, 0.38], [0.2, 0.2]], 0x5fae4e, 0.003); h.add(leaf);
  let t = 0;
  return { group: g, animate(dt) { t += dt * 9; feet[0].rotation.z = Math.sin(t) * 0.5; feet[1].rotation.z = -Math.sin(t) * 0.5; b.position.y = Math.abs(Math.sin(t)) * 0.04; tail.rotation.z = Math.sin(t * 0.5) * 0.3; } };
}

export function makeCrow() {
  const g = new THREE.Group();
  const wingBack = pivot(0, 0.05, -0.01), wing = pivot(0, 0.05, 0.01);
  wingBack.add(poly([[0, 0], [-0.5, 0.35], [-0.35, 0]], 0x1a1a24)); wing.add(poly([[0, 0], [-0.55, 0.4], [-0.4, -0.02]], 0x2c2c3a));
  g.add(wingBack);
  g.add(ellipse(0.36, 0.2, 0x22222e, 0, 0, 0));
  g.add(poly([[-0.3, 0.02], [-0.6, 0.12], [-0.58, -0.1]], 0x22222e, -0.001));
  g.add(ellipse(0.17, 0.16, 0x22222e, 0.3, 0.1, 0.001));
  g.add(poly([[0.42, 0.12], [0.62, 0.06], [0.42, 0.03]], 0xf2b632, 0.002));
  g.add(ellipse(0.04, 0.04, 0xffffff, 0.35, 0.14, 0.002)); g.add(ellipse(0.02, 0.02, 0x000000, 0.36, 0.14, 0.003));
  g.add(wing);
  let t = Math.random() * 6;
  return { group: g, animate(dt) { t += dt * 12; const a = Math.sin(t) * 0.9; wing.rotation.z = a; wingBack.rotation.z = a * 0.8; } };
}

export function makeFrog() {
  const g = new THREE.Group(), b = pivot(0, 0); g.add(b);
  const leg = pivot(-0.2, 0.15, -0.01); leg.add(ellipse(0.2, 0.1, 0x3f8f3a, 0, 0)); b.add(leg);
  b.add(ellipse(0.36, 0.25, 0x5cb85c, 0, 0.3));
  b.add(ellipse(0.25, 0.12, 0xd8f0b0, 0.08, 0.2, 0.001));
  for (const ex of [-0.08, 0.18]) { b.add(ellipse(0.1, 0.1, 0x5cb85c, ex, 0.55, 0.001)); b.add(ellipse(0.06, 0.06, 0xffffff, ex, 0.57, 0.002)); b.add(ellipse(0.03, 0.04, 0x111111, ex + 0.015, 0.57, 0.003)); }
  b.add(rect(0.2, 0.02, 0x2a5a2a, 0.22, 0.3, 0.002));
  return { group: g, body: b, leg, animate(dt, air) { b.scale.y = air ? 1.15 : 1; leg.rotation.z = air ? -0.8 : 0; } };
}

export function makeChestnut() {
  const g = new THREE.Group(), r = pivot(0, 0.32); g.add(r);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, s = poly([[-0.08, 0], [0.08, 0], [0, 0.18]], 0x6b4a1e, -0.001);
    s.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.001); s.rotation.z = a - Math.PI / 2; r.add(s);
  }
  r.add(ellipse(0.3, 0.3, 0x8a6a2e, 0, 0));
  r.add(ellipse(0.16, 0.14, 0x6a3c1a, 0.05, -0.02, 0.001));
  r.add(ellipse(0.03, 0.04, 0xffffff, 0, 0.05, 0.002)); r.add(ellipse(0.03, 0.04, 0xffffff, 0.12, 0.05, 0.002));
  return { group: g, animate(dt, vx) { r.rotation.z -= vx * dt / 0.3; } };
}

export function makeGoal() {
  const g = new THREE.Group();
  g.add(rect(2.2, 1.6, 0xf3e6cf, 0, 0.8, 0));
  g.add(poly([[-1.5, 1.5], [1.5, 1.5], [1.1, 2.4], [-1.1, 2.4]], 0x3a3550, 0.01));
  g.add(poly([[-1.5, 1.5], [-1.75, 1.75], [-1.3, 1.6]], 0x3a3550, 0.01));
  g.add(poly([[1.5, 1.5], [1.75, 1.75], [1.3, 1.6]], 0x3a3550, 0.01));
  // noren (tendina)
  for (let i = 0; i < 3; i++) g.add(rect(0.3, 0.6, 0x2f4a7a, -0.35 + i * 0.35, 1.1, 0.02));
  g.add(rect(0.9, 0.06, 0x6a4a2a, 0, 1.42, 0.021));
  // lanterna rossa
  const lan = pivot(1.35, 1.2, 0.03); g.add(lan);
  lan.add(rect(0.02, 0.3, 0x222222, 0, 0.25));
  lan.add(ellipse(0.22, 0.3, 0xe0402e, 0, -0.1, 0.001));
  lan.add(rect(0.3, 0.05, 0x222222, 0, 0.18, 0.002)); lan.add(rect(0.3, 0.05, 0x222222, 0, -0.38, 0.002));
  lan.add(ellipse(0.4, 0.45, 0xffb36b, 0, -0.1, -0.01, { transparent: true, opacity: 0.25 }));
  // gatto della fortuna sulla soglia
  const mk = pivot(-0.85, 0.05, 0.03); g.add(mk);
  mk.add(ellipse(0.18, 0.2, 0xffffff, 0, 0.2)); mk.add(ellipse(0.16, 0.14, 0xffffff, 0, 0.48, 0.001));
  mk.add(ellipse(0.04, 0.09, 0xffffff, 0.16, 0.42, 0.002));
  mk.add(ellipse(0.06, 0.06, 0xf4c542, 0, 0.3, 0.002));
  let t = 0;
  return { group: g, animate(dt) { t += dt; lan.rotation.z = Math.sin(t * 2) * 0.08; mk.children[2].rotation.z = Math.sin(t * 6) * 0.5; } };
}

export function makeCheckpoint() {
  const g = new THREE.Group();
  g.add(rect(0.1, 1.6, 0x5a3e2a, 0, 0.8, 0));
  g.add(rect(0.6, 0.08, 0x5a3e2a, 0.25, 1.55, 0));
  const lan = ellipse(0.18, 0.24, 0x8a8a8a, 0.45, 1.25, 0.01);
  const glow = ellipse(0.4, 0.45, 0xffb36b, 0.45, 1.25, 0, { transparent: true, opacity: 0 });
  g.add(glow); g.add(lan);
  return { group: g, light() { lan.material = mat(0xe0402e); glow.material = mat(0xffb36b, { transparent: true, opacity: 0.35 }); } };
}

// ---------------------------------------------------------------- tetti
// roof: { x, w, h, style } — il cammino è sul bordo superiore (y = h)
export function makeRoof(roof, pal, rand, night) {
  const g = new THREE.Group();
  const { x, w, h } = roof;
  const style = roof.style || 'kawara';
  const wall = pal.wall[Math.floor(rand() * pal.wall.length)];
  const roofC = pal.roof[Math.floor(rand() * pal.roof.length)];
  const capH = style === 'flat' ? 0.3 : 0.7;
  const wallTop = h - capH, bottom = -14;
  g.add(rect(w - 0.3, wallTop - bottom, wall, x + w / 2, (wallTop + bottom) / 2, 0));
  // finestre
  const cols = Math.max(1, Math.floor((w - 0.8) / 1.3));
  const rows = Math.max(1, Math.floor((wallTop - bottom) / 1.6));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (rand() < 0.25) continue;
    const wx = x + 0.55 + (c + 0.5) * ((w - 1.1) / cols), wy = wallTop - 0.9 - r * 1.6;
    if (wy < -8) continue;
    const litOn = rand() < pal.lit;
    g.add(rect(0.6, 0.7, litOn ? 0xffd36b : (night ? 0x262a4e : pal.window), wx, wy, 0.01));
    if (style !== 'flat') { g.add(rect(0.02, 0.7, 0x6a4a2a, wx, wy, 0.02)); g.add(rect(0.6, 0.02, 0x6a4a2a, wx, wy, 0.02)); }
  }
  // tetto
  if (style === 'flat') {
    g.add(rect(w, capH, lerpColor(wall, 0x000000, 0.25), x + w / 2, h - capH / 2, 0.02));
    if (w > 4 && rand() < 0.6) { // condizionatore / serbatoio decorativi (dietro al cammino)
      const dx = x + 1 + rand() * (w - 3);
      g.add(rect(0.8, 0.6, 0x9aa3ad, dx, h + 0.3, -0.05)); g.add(ellipse(0.2, 0.2, 0x6a737d, dx, h + 0.3, -0.04));
    }
    if (night && rand() < 0.5 && w > 3) { // insegna al neon
      const cols2 = [0xff4fa3, 0x4fe3ff, 0xfff04f, 0x7dff6a];
      const nc = cols2[Math.floor(rand() * cols2.length)];
      const sx = x + w / 2 + (rand() - 0.5) * (w - 2.5);
      g.add(rect(1.6, 0.9, 0x111122, sx, wallTop - 1.4, 0.03));
      g.add(rect(1.4, 0.7, nc, sx, wallTop - 1.4, 0.031, { transparent: true, opacity: 0.85 }));
      g.add(rect(1.9, 1.2, nc, sx, wallTop - 1.4, 0.025, { transparent: true, opacity: 0.2 }));
    }
  } else if (style === 'thatch') {
    g.add(poly([[x - 0.35, wallTop], [x + w + 0.35, wallTop], [x + w - 0.1, h], [x + 0.1, h]], 0xb08a4a, 0.02));
    g.add(rect(w - 0.2, 0.18, 0x8a6a34, x + w / 2, h - 0.09, 0.03));
    for (let i = 0.6; i < w; i += 0.7) g.add(rect(0.03, capH - 0.2, 0x9a7638, x + i, wallTop + (capH - 0.2) / 2, 0.025));
  } else { // kawara: tegole giapponesi con estremità rialzate
    g.add(poly([[x - 0.45, wallTop - 0.05], [x + w + 0.45, wallTop - 0.05], [x + w + 0.1, h - 0.15], [x - 0.1, h - 0.15]], roofC, 0.02));
    g.add(poly([[x - 0.45, wallTop - 0.05], [x - 0.7, wallTop + 0.2], [x - 0.2, wallTop + 0.05]], roofC, 0.02));
    g.add(poly([[x + w + 0.45, wallTop - 0.05], [x + w + 0.7, wallTop + 0.2], [x + w + 0.2, wallTop + 0.05]], roofC, 0.02));
    const tileC = lerpColor(roofC, 0xffffff, 0.12);
    for (let i = 0.3; i < w; i += 0.45) g.add(rect(0.05, capH - 0.25, tileC, x + i, wallTop + (capH - 0.2) / 2 - 0.05, 0.025));
    g.add(rect(w + 0.2, 0.15, lerpColor(roofC, 0x000000, 0.3), x + w / 2, h - 0.075, 0.03));
  }
  return g;
}

export function makePlatform(p, night) {
  const g = new THREE.Group();
  g.add(rect(p.w, 0.25, 0x7a5233, p.x + p.w / 2, p.y - 0.125, 0));
  g.add(rect(p.w, 0.06, 0x9a6e48, p.x + p.w / 2, p.y - 0.03, 0.001));
  for (const sx of [p.x + 0.3, p.x + p.w - 0.3]) g.add(rect(0.08, 0.5, 0x5a3e2a, sx, p.y - 0.4, -0.01));
  // lanterne di carta appese sotto
  const n = Math.max(1, Math.floor(p.w / 1.5));
  for (let i = 0; i < n; i++) {
    const lx = p.x + (i + 0.5) * (p.w / n);
    g.add(rect(0.02, 0.25, 0x333333, lx, p.y - 0.37, 0.01));
    g.add(ellipse(0.13, 0.17, night ? 0xff6a4a : 0xe0503e, lx, p.y - 0.6, 0.011));
    if (night) g.add(ellipse(0.3, 0.32, 0xffb36b, lx, p.y - 0.6, 0.005, { transparent: true, opacity: 0.25 }));
  }
  return g;
}

// ---------------------------------------------------------------- sfondo con parallasse
export function makeSky(pal) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  const top = new THREE.Color(pal.skyTop), bot = new THREE.Color(pal.skyBot);
  const cols = [top, top, bot, bot].flatMap(c => [c.r, c.g, c.b]);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false }));
  return m;
}

export function makeBackdrop(theme, pal, length, rand) {
  const layers = [];
  const night = theme.time === 'night', city = theme.place === 'city';
  const span = length + 60;
  // sole / luna e stelle (fissi rispetto alla camera)
  const fixed = new THREE.Group();
  if (night) {
    fixed.add(ellipse(1.1, 1.1, 0xfdf6d8, 6, 4.5, 0)); fixed.add(ellipse(1.8, 1.8, 0xfdf6d8, 6, 4.5, -0.1, { transparent: true, opacity: 0.12 }));
    fixed.add(ellipse(0.2, 0.2, 0xe6dfbf, 5.7, 4.8, 0.01)); fixed.add(ellipse(0.13, 0.13, 0xe6dfbf, 6.4, 4.2, 0.01));
    const pts = [];
    for (let i = 0; i < 140; i++) pts.push((rand() - 0.5) * 60, rand() * 9 - 1, -0.2);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    fixed.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false })));
  } else if (theme.time === 'sunset') {
    fixed.add(ellipse(1.8, 1.8, 0xffe08a, 5, 0.5, 0)); fixed.add(ellipse(2.8, 2.8, 0xffc070, 5, 0.5, -0.1, { transparent: true, opacity: 0.3 }));
  } else {
    fixed.add(ellipse(1, 1, 0xfff6c0, 7, 5, 0)); fixed.add(ellipse(1.6, 1.6, 0xfff6c0, 7, 5, -0.1, { transparent: true, opacity: 0.25 }));
  }
  layers.push({ group: fixed, f: 1, fixed: true });

  // nuvole (lente)
  const clouds = new THREE.Group();
  const cloudC = night ? 0x3a3f75 : theme.time === 'sunset' ? 0xffc0b0 : 0xffffff;
  for (let x = -10; x < span * 0.1 + 30; x += 6 + rand() * 8) {
    const y = 3 + rand() * 4, s = 0.6 + rand() * 0.8;
    for (let k = 0; k < 3; k++) clouds.add(ellipse(s * (1 + rand() * 0.6), s * 0.45, cloudC, x + k * s * 0.9, y + rand() * 0.3, 0, { transparent: true, opacity: 0.75 }));
  }
  layers.push({ group: clouds, f: 0.08 });

  // livello lontano
  const far = new THREE.Group();
  if (city) {
    for (let x = -12; x < span * 0.2 + 30; x += 1 + rand() * 2.5) {
      const h = 1.5 + rand() * 3.5, w = 1 + rand() * 2;
      far.add(rect(w, h + 10, pal.far, x, h / 2 - 5 - 1.5, 0));
      if (night) for (let k = 0; k < 4; k++) if (rand() < 0.5) far.add(rect(0.15, 0.2, 0xffe08a, x + (rand() - 0.5) * w * 0.8, -1.5 + rand() * h, 0.01, { transparent: true, opacity: 0.7 }));
    }
    // torre a traliccio stilizzata
    const tx = 18 + rand() * 10;
    far.add(poly([[tx - 1.2, -1.5], [tx + 1.2, -1.5], [tx + 0.15, 8], [tx - 0.15, 8]], night ? 0xc8402e : 0xd9583b, -0.02));
    far.add(rect(1.4, 0.3, 0xffffff, tx, 3, -0.01)); far.add(rect(0.8, 0.25, 0xffffff, tx, 5.5, -0.01));
  } else {
    for (let x = -15; x < span * 0.2 + 30; x += 8 + rand() * 8) {
      const h = 3 + rand() * 3, w = 6 + rand() * 6;
      far.add(poly([[x - w / 2, -3], [x + w / 2, -3], [x, h]], pal.far, 0));
    }
    const fx = 14 + rand() * 8; // vulcano innevato
    far.add(poly([[fx - 9, -3], [fx + 9, -3], [fx + 1.4, 6.5], [fx - 1.4, 6.5]], lerpColor(pal.far, 0x000000, 0.1), 0.01));
    far.add(poly([[fx - 2.7, 4.4], [fx - 1.4, 6.5], [fx + 1.4, 6.5], [fx + 2.7, 4.4], [fx + 1.5, 4.8], [fx + 0.5, 4.3], [fx - 0.6, 4.8], [fx - 1.6, 4.3]], night ? 0xc8cce8 : 0xffffff, 0.02));
  }
  layers.push({ group: far, f: 0.2 });

  // livello medio
  const mid = new THREE.Group();
  if (city) {
    for (let x = -10; x < span * 0.45 + 30; x += 2 + rand() * 2) {
      const h = 1 + rand() * 4, w = 1.5 + rand() * 2;
      mid.add(rect(w, h + 10, pal.mid, x, h / 2 - 5 - 2, 0));
      if (rand() < 0.3) mid.add(poly([[x - w / 2 - 0.3, h - 2], [x + w / 2 + 0.3, h - 2], [x, h - 1.2]], lerpColor(pal.mid, 0x000000, 0.2), 0.01));
      if (night) for (let k = 0; k < 6; k++) if (rand() < 0.45) mid.add(rect(0.25, 0.3, 0xffd36b, x + (rand() - 0.5) * w * 0.8, -2 + rand() * h, 0.01));
    }
  } else {
    for (let x = -10; x < span * 0.45 + 30; x += 3 + rand() * 4) {
      mid.add(ellipse(3 + rand() * 3, 1.5 + rand(), pal.mid, x, -2, 0));
      const r = rand();
      if (r < 0.35) { // ciliegio in fiore
        const tx = x + rand() * 2; mid.add(rect(0.2, 1.4, 0x5a3e2a, tx, -0.6, 0.01));
        const pc = night ? 0xb07aa0 : 0xffb7cf;
        for (let k = 0; k < 4; k++) mid.add(ellipse(0.6 + rand() * 0.3, 0.45, pc, tx + (rand() - 0.5) * 1.2, 0.3 + rand() * 0.6, 0.02));
      } else if (r < 0.45) { // torii
        const tc = night ? 0x9a3a32 : 0xd9483b, tx = x + 1;
        mid.add(rect(0.18, 2, tc, tx - 0.7, -0.2, 0.01)); mid.add(rect(0.18, 2, tc, tx + 0.7, -0.2, 0.01));
        mid.add(rect(2.2, 0.22, tc, tx, 0.85, 0.01)); mid.add(rect(1.8, 0.14, tc, tx, 0.45, 0.01));
      } else if (r < 0.52) { // pagoda
        const px = x + 1, pc = lerpColor(pal.mid, 0x000000, 0.35);
        for (let k = 0; k < 4; k++) { const w = 2 - k * 0.35, y = -1 + k * 0.9; mid.add(poly([[px - w / 2, y], [px + w / 2, y], [px + w / 2 - 0.4, y + 0.4], [px - w / 2 + 0.4, y + 0.4]], pc, 0.01)); mid.add(rect(w * 0.6, 0.5, pc, px, y + 0.6, 0.01)); }
      }
    }
  }
  layers.push({ group: mid, f: 0.45 });
  return layers;
}
