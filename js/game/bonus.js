// Livello bonus: la visuale passa dietro al gattino, che corre da solo lungo il colmo dei tetti.
// Si cambia corsia e si salta; si raccolgono pesci d'oro, vite e scatole regalo con potenziamenti.
import * as THREE from 'three';
import { input } from '../input.js';
import { sfx } from '../audio.js';
import { save, persist, MAX_LIVES } from '../save.js';
import { FUR } from '../items.js';
import { palette } from './art.js';

const LANE = 2, G = -32, JUMP_V = 11;

function lambert(c) { return new THREE.MeshLambertMaterial({ color: c }); }

function makeCat3D(look) {
  const fur = FUR[look.fur] || FUR.orange;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mBody = lambert(fur.body), mDark = lambert(fur.dark), mBelly = lambert(fur.belly), mPink = lambert(0xf6a5b5);
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), mBody); torso.scale.set(0.8, 0.75, 1.3); torso.position.y = 0.5; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), mBody); head.position.set(0, 0.85, -0.45); body.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), mBody); ear.position.set(s * 0.17, 1.15, -0.42); body.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 4), mPink); inner.position.set(s * 0.17, 1.13, -0.5); body.add(inner);
  }
  if (fur.patch) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lambert(fur.patch)); pt.position.set(0.18, 0.72, 0.1); body.add(pt); }
  const legs = [];
  for (const [x, z] of [[-0.18, -0.3], [0.18, -0.3], [-0.18, 0.3], [0.18, 0.3]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.35, z);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.35, 0.13), z < 0 ? mBody : mDark); l.position.y = -0.17; piv.add(l);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.17), mBelly); paw.position.y = -0.34; piv.add(paw);
    body.add(piv); legs.push(piv);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.6, 0.5); body.add(tail);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.8, 8), mBody); tm.position.y = 0.4; tail.add(tm);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mDark); tip.position.y = 0.8; tail.add(tip);
  tail.rotation.x = 0.5;
  if (look.acc === 'scarf' || look.acc === 'bell') {
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.25, look.acc === 'scarf' ? 0.08 : 0.04, 6, 16), lambert(0xd9483b));
    col.position.set(0, 0.68, -0.38); col.rotation.x = 1.2; body.add(col);
  }
  if (look.acc === 'headband') { const hb = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 6, 16), lambert(0xffffff)); hb.position.set(0, 0.95, -0.45); hb.rotation.x = Math.PI / 2; body.add(hb); }
  if (look.acc === 'bow') { const bw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lambert(0xff7eb6)); bw.scale.set(1.8, 0.8, 0.6); bw.position.set(0.15, 1.18, -0.4); body.add(bw); }
  let t = 0;
  return { group: g, animate(dt, air) {
    t += dt * 14;
    legs.forEach((l, i) => { l.rotation.x = air ? (i < 2 ? -0.8 : 0.8) : Math.sin(t + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.8; });
    body.position.y = air ? 0 : Math.abs(Math.sin(t)) * 0.07;
    tail.rotation.z = Math.sin(t * 0.5) * 0.3;
  } };
}

export class BonusLevel {
  constructor(def, hooks) {
    this.def = def; this.hooks = hooks;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 160);
    this.fishCount = 0; this.livesGot = 0; this.itemsGot = []; this.done = false; this.paused = false;
    this.speed = def.speed || 13; this.timeLeft = 0;
    this.build();
  }

  build() {
    const def = this.def, pal = palette(def.theme), night = def.theme.time === 'night';
    this.scene.background = new THREE.Color(pal.skyTop).lerp(new THREE.Color(pal.skyBot), 0.5);
    this.scene.fog = new THREE.Fog(this.scene.background, 25, 75);
    this.scene.add(new THREE.HemisphereLight(0xffffff, night ? 0x334 : 0x887766, night ? 1.4 : 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, night ? 0.6 : 1.4); sun.position.set(4, 10, 6); this.scene.add(sun);

    const L = def.length;
    this.gaps = (def.obstacles || []).filter(o => o.kind === 'gap').map(o => [o.z, o.z + (o.len || 2.6)]);
    // strada di tegole: segmenti, saltando i buchi
    const roofM = [lambert(pal.roof[0]), lambert(pal.roof[1] ?? pal.roof[0])], ridgeM = lambert(0x2a2a3a);
    const segGeo = new THREE.BoxGeometry(LANE * 3 + 0.8, 0.6, 2);
    for (let z = -4; z < L + 30; z += 2) {
      if (this.gaps.some(([a, b]) => z + 1 > a && z - 1 < b)) continue;
      const s = new THREE.Mesh(segGeo, roofM[(z / 2) & 1]); s.position.set(0, -0.3, -z); this.scene.add(s);
      if (((z / 2) & 3) === 0) { const r = new THREE.Mesh(new THREE.BoxGeometry(LANE * 3 + 1, 0.12, 0.2), ridgeM); r.position.set(0, 0.02, -z); this.scene.add(r); }
    }
    // palazzi ai lati
    const rand = (() => { let s = 99; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    for (let z = -10; z < L + 40; z += 3 + rand() * 3) for (const side of [-1, 1]) {
      const h = 2 + rand() * 6, w = 3 + rand() * 3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), lambert(pal.wall[Math.floor(rand() * pal.wall.length)]));
      b.position.set(side * (LANE * 1.5 + 2.5 + w / 2 + rand() * 2), h / 2 - 5, -z); this.scene.add(b);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.8, 1.2, 4), lambert(pal.roof[Math.floor(rand() * pal.roof.length)]));
      cap.rotation.y = Math.PI / 4; cap.position.set(b.position.x, h - 5 + 0.6, -z); this.scene.add(cap);
      if (night && rand() < 0.5) { const lan = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a4a })); lan.position.set(side * (LANE * 1.5 + 1.6), 1.5, -z); this.scene.add(lan); }
    }
    // ostacoli
    this.obs = [];
    const chimM = lambert(0x8a5a44), crowM = lambert(0x22222e), beakM = lambert(0xf2b632);
    for (const o of def.obstacles || []) {
      if (o.kind === 'gap') continue;
      let m;
      if (o.kind === 'chimney') {
        m = new THREE.Group();
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.2), chimM); c.position.y = 0.55; m.add(c);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1.4), lambert(0x5a3a2a)); top.position.y = 1.15; m.add(top);
      } else { // corvo che si sposta tra le corsie
        m = new THREE.Group();
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), crowM); b.scale.set(1, 0.8, 1.3); m.add(b);
        const bk = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6), beakM); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0, 0.55); m.add(bk);
        for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.5), crowM); w.position.x = s * 0.6; w.name = 'wing'; m.add(w); }
        m.position.y = 0.7;
      }
      m.position.x = (o.lane - 1) * LANE; m.position.z = -o.z; this.scene.add(m);
      this.obs.push({ ...o, mesh: m, x: m.position.x, hit: false, t: Math.random() * 6 });
    }
    // oggetti da raccogliere
    this.picks = [];
    const fishM = new THREE.MeshLambertMaterial({ color: 0xf4c542, emissive: 0x553300 });
    const heartM = new THREE.MeshLambertMaterial({ color: 0xe8445a, emissive: 0x440000 });
    const boxM = new THREE.MeshLambertMaterial({ color: 0x6ac0ff, emissive: 0x112244 });
    const fishGeo = new THREE.ConeGeometry(0.22, 0.7, 4); fishGeo.rotateZ(Math.PI / 2);
    for (const f of def.pickups || []) {
      let m;
      if (f.type === 'heart') m = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), heartM);
      else if (f.type === 'box') { m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), boxM)); const rb = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.64), lambert(0xd9483b)); m.add(rb); }
      else m = new THREE.Mesh(fishGeo, fishM);
      m.position.set((f.lane - 1) * LANE, (f.y ?? 0.6), -f.z); this.scene.add(m);
      this.picks.push({ ...f, mesh: m, taken: false });
    }
    // traguardo: un grande torii
    const tm = lambert(0xd9483b);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 5, 10), tm); c.position.set(s * 3.6, 2.2, -L); this.scene.add(c); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.5, 0.6), tm); beam.position.set(0, 4.8, -L); this.scene.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 0.4), tm); beam2.position.set(0, 3.9, -L); this.scene.add(beam2);

    this.cat = makeCat3D(save.equipped); this.scene.add(this.cat.group);
    this.p = { lane: 1, x: 0, y: 0, vy: 0, z: 0, inv: 0, falling: 0 };
  }

  resize(w, h) { this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 75 : 62; this.camera.updateProjectionMatrix(); }

  overGap(z) { return this.gaps.some(([a, b]) => z > a + 0.3 && z < b - 0.3); }

  hit() {
    const p = this.p;
    if (p.inv > 0) return;
    p.inv = 1.3; sfx('hurt'); this.hooks.msg('msg.ouch');
    this.fishCount = Math.max(0, this.fishCount - 5);
    this.speed = Math.max(this.def.speed || 13, this.speed - 3);
  }

  update(dt) {
    if (this.paused) return;
    const p = this.p, def = this.def;
    if (!this.done) {
      if (input.consume('left') || input.consume('swipeLeft')) p.lane = Math.max(0, p.lane - 1);
      if (input.consume('right') || input.consume('swipeRight')) p.lane = Math.min(2, p.lane + 1);
      const onRoof = p.y <= 0.001 && !p.falling;
      if ((input.consume('jump') || input.consume('swipeUp')) && onRoof) { p.vy = JUMP_V; sfx('jump'); }
      this.speed += dt * 0.12;
      p.z += this.speed * dt;
    }
    p.x += ((p.lane - 1) * LANE - p.x) * Math.min(1, dt * 12);
    p.vy += G * dt; p.y += p.vy * dt;
    if (p.y <= 0 && !p.falling) {
      if (this.overGap(p.z) && p.y > -0.2) p.falling = 1;
      else { p.y = 0; p.vy = 0; }
    }
    if (p.falling) {
      if (p.y < -4) { // caduto nel vuoto: si riparte dopo il buco, perdendo qualche pesce
        const gap = this.gaps.find(([a, b]) => p.z > a - 1 && p.z < b + 1);
        p.z = gap ? gap[1] + 0.5 : p.z + 3; p.y = 2; p.vy = 0; p.falling = 0; this.hit(); p.inv = 1.3;
      }
    }
    if (p.inv > 0) p.inv -= dt;

    // ostacoli
    for (const o of this.obs) {
      o.t += dt;
      if (o.kind === 'crow') {
        const range = o.move ?? 1;
        o.mesh.position.x = o.x + Math.sin(o.t * 1.5) * LANE * range * 0.5;
        o.mesh.position.y = 0.7 + Math.sin(o.t * 4) * 0.15;
        o.mesh.children.forEach(c => { if (c.name === 'wing') c.rotation.z = Math.sin(o.t * 14) * 0.6 * Math.sign(c.position.x); });
      }
      const dz = Math.abs(o.z - p.z);
      if (dz < 0.7 && Math.abs(o.mesh.position.x - p.x) < 1 && !this.done) {
        const clear = o.kind === 'chimney' ? p.y > 1.15 : p.y > 1.3;
        if (!clear) this.hit();
      }
    }
    // raccolta
    const now = performance.now() / 1000;
    for (const k of this.picks) {
      if (k.taken) continue;
      if (k.z < p.z - 1.5) { k.mesh.visible = false; continue; }   // già superato: non coprire la visuale
      k.mesh.rotation.y = now * 3;
      if (Math.abs(k.z - p.z) < 0.8 && Math.abs(k.mesh.position.x - p.x) < 0.9 && Math.abs(k.mesh.position.y - (p.y + 0.5)) < 1.1) {
        k.taken = true; k.mesh.visible = false;
        if (k.type === 'heart') { if (save.lives < MAX_LIVES) { save.lives++; this.livesGot++; } persist(); sfx('life'); this.hooks.msg('msg.life'); }
        else if (k.type === 'box') {
          const pool = ['shield', 'magnet', 'cloud', 'magnet', 'shield'];
          const it = pool[Math.floor(Math.random() * pool.length)];
          save.inventory[it]++; persist(); this.itemsGot.push(it); sfx('buy'); this.hooks.msg('item.' + it);
        } else { this.fishCount += k.big ? 5 : 2; sfx('fish'); }
      }
    }
    if (!this.done && p.z >= def.length) {
      this.done = true; sfx('win');
      setTimeout(() => this.hooks.end({ win: true, bonus: true, fish: this.fishCount, lives: this.livesGot, items: this.itemsGot, score: this.fishCount * 10 }), 800);
    }

    this.cat.animate(dt, p.y > 0.05 || p.falling);
    this.cat.group.position.set(p.x, p.y, -p.z);
    this.cat.group.visible = !(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0);
    const cam = this.camera;
    cam.position.set(p.x * 0.6, 3.4 + p.y * 0.3, -p.z + 6.5);
    cam.lookAt(p.x * 0.8, 0.8, -p.z - 6);
    this.hooks.hud({ fish: this.fishCount, score: this.fishCount * 10, time: Math.max(0, Math.ceil((def.length - p.z) / this.speed)) });
  }

  render(renderer) { renderer.render(this.scene, this.camera); }
  dispose() { this.scene.traverse(o => { o.geometry?.dispose?.(); }); }
}
