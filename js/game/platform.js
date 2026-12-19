// Livello "normale": il gattino si muove a destra e sinistra e salta di tetto in tetto.
import * as THREE from 'three';
import { input } from '../input.js';
import { sfx } from '../audio.js';
import { save, persist, MAX_LIVES } from '../save.js';
import { BOOSTS } from '../items.js';
import * as A from './art.js';

const G = -42, JUMP_V = 15.5, RUN = 7.2, ACC = 55, AIR_ACC = 38, VIEW_H = 13;
const STOMP_V = 11;

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hashStr(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

export class PlatformLevel {
  constructor(def, hooks) {
    this.def = def; this.hooks = hooks;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 300);
    this.time = def.time ?? 200;
    this.fishCount = 0; this.enemyKills = 0;
    this.boosts = { cloud: 0, magnet: 0 };
    this.done = false; this.paused = false;
    this.build();
  }

  build() {
    const def = this.def, theme = def.theme, night = theme.time === 'night';
    const rand = rng(hashStr(def.id));
    this.pal = A.palette(theme);
    this.sky = A.makeSky(this.pal); this.sky.position.z = -90; this.scene.add(this.sky);
    this.layers = A.makeBackdrop(theme, this.pal, def.length, rand);
    this.layers.forEach((l, i) => { l.group.position.z = -80 + i * 10; this.scene.add(l.group); });

    this.solids = def.roofs.map(r => ({ l: r.x, r: r.x + r.w, top: r.h }));
    this.oneway = (def.platforms || []).map(p => ({ l: p.x, r: p.x + p.w, top: p.y }));
    const world = new THREE.Group(); this.scene.add(world); this.world = world;
    def.roofs.forEach(r => world.add(A.makeRoof(r, this.pal, rand, night)));
    (def.platforms || []).forEach(p => { const m = A.makePlatform(p, night); m.position.z = 0.5; world.add(m); });

    // pesciolini
    this.fish = (def.fish || []).map(f => {
      const big = f[2] === 'big' || f.big;
      const fx = Array.isArray(f) ? f[0] : f.x, fy = Array.isArray(f) ? f[1] : f.y;
      const m = A.makeFish(big); m.position.set(fx, fy, 3); world.add(m);
      return { x: fx, y: fy, big, taken: false, mesh: m, ph: rand() * 6 };
    });
    // oggetti
    this.items = (def.items || []).map(it => {
      const m = it.type === 'heart' ? A.makeHeart() : A.makeFish(true);
      m.position.set(it.x, it.y, 3); world.add(m);
      return { ...it, taken: false, mesh: m };
    });
    // nemici
    this.enemies = (def.enemies || []).map(e => this.spawnEnemy(e)).filter(Boolean);
    // checkpoint e traguardo
    const cpX = def.checkpoint ?? def.length / 2;
    this.cp = { x: cpX, y: this.groundAt(cpX, 50) ?? 4, on: false, obj: A.makeCheckpoint() };
    this.cp.obj.group.position.set(cpX, this.cp.y, 1); world.add(this.cp.obj.group);
    const gy = this.groundAt(def.goal + 1, 50) ?? 4;
    this.goal = A.makeGoal(); this.goal.group.position.set(def.goal + 1, gy, 1); world.add(this.goal.group);

    // gattino
    const [sx, sy] = def.start || [2, 8];
    this.spawn = { x: sx, y: this.groundAt(sx, 50) ?? sy };
    this.p = { x: this.spawn.x, y: this.spawn.y, vx: 0, vy: 0, w: 0.9, h: 0.85, onGround: true, facing: 1, coyote: 0, jumpBuf: 0, inv: 0 };
    this.cat = A.makeCat(save.equipped); this.cat.group.position.z = 5; this.scene.add(this.cat.group);
    this.cloud = A.makeCloud(); this.cloud.visible = false; this.cloud.position.z = 4.9; this.scene.add(this.cloud);
    this.shieldFx = A.ellipse(0.85, 0.75, 0x9fe8ff, 0, 0, 5.5, { transparent: true, opacity: 0.25 });
    this.shieldFx.visible = false; this.scene.add(this.shieldFx);

    // particelle d'atmosfera (petali o lucciole)
    const amb = theme.place === 'country' ? (night ? 'firefly' : 'petal') : (night ? 'firefly' : null);
    if (amb) {
      this.amb = [];
      const col = amb === 'petal' ? 0xffb7cf : 0xfff27a;
      for (let i = 0; i < 26; i++) {
        const m = A.ellipse(amb === 'petal' ? 0.08 : 0.06, amb === 'petal' ? 0.05 : 0.06, col, 0, 0, 7, { transparent: true, opacity: 0.85 });
        m.userData = { x: rand() * 30 - 15, y: rand() * 14 - 7, ph: rand() * 6, kind: amb };
        this.scene.add(m); this.amb.push(m);
      }
    }
    this.sparks = [];
    this.camX = this.p.x; this.camY = Math.max(5.5, this.p.y + 2.5);
  }

  spawnEnemy(e) {
    let mesh, w = 0.8, h = 0.75;
    switch (e.type) {
      case 'tanuki': mesh = A.makeTanuki(); w = 0.8; h = 0.95; break;
      case 'crow': mesh = A.makeCrow(); w = 0.9; h = 0.5; break;
      case 'frog': mesh = A.makeFrog(); w = 0.7; h = 0.6; break;
      case 'chestnut': mesh = A.makeChestnut(); w = 0.6; h = 0.6; break;
      default: return null;
    }
    const y = e.type === 'crow' ? e.y : (this.groundAt(e.x, 50) ?? 2);
    mesh.group.position.set(e.x, y, 4); this.world.add(mesh.group);
    const speed = e.speed ?? (e.type === 'tanuki' ? 1.6 : e.type === 'chestnut' ? 2.4 : 2.6);
    return { type: e.type, x: e.x, y, x0: e.x, y0: y, vx: -speed, vy: 0, speed, w, h, range: e.range ?? 3,
      t: Math.random() * 6, wait: 1, alive: true, dying: 0, onGround: true, mesh, spiky: e.type === 'chestnut' };
  }

  // superficie più alta sotto x (con il piede a quota <= y)
  groundAt(x, y) {
    let best = null;
    for (const s of this.solids) if (x >= s.l && x <= s.r && s.top <= y + 0.05 && (best === null || s.top > best)) best = s.top;
    for (const s of this.oneway) if (x >= s.l && x <= s.r && s.top <= y + 0.05 && (best === null || s.top > best)) best = s.top;
    return best;
  }

  moveBody(b, dt, dropThrough = false) {
    const hw = b.w / 2;
    // asse X: i tetti sono blocchi pieni dal basso fino a "top"
    b.x += b.vx * dt;
    for (const s of this.solids) {
      if (b.y < s.top - 0.02 && b.x + hw > s.l && b.x - hw < s.r) {
        if (b.vx > 0 && b.x < s.l + hw) { b.x = s.l - hw; b.vx = 0; b.hitWall = true; }
        else if (b.vx < 0 && b.x > s.r - hw) { b.x = s.r + hw; b.vx = 0; b.hitWall = true; }
      }
    }
    // asse Y
    const prevY = b.y;
    b.y += b.vy * dt;
    b.onGround = false;
    if (b.vy <= 0) {
      let land = null;
      for (const s of this.solids) if (b.x + hw * 0.7 > s.l && b.x - hw * 0.7 < s.r && prevY >= s.top - 0.02 && b.y <= s.top) land = Math.max(land ?? -1e9, s.top);
      if (!dropThrough) for (const s of this.oneway) if (b.x + hw * 0.6 > s.l && b.x - hw * 0.6 < s.r && prevY >= s.top - 0.02 && b.y <= s.top) land = Math.max(land ?? -1e9, s.top);
      if (land !== null) { b.y = land; b.vy = 0; b.onGround = true; }
    }
  }

  get viewW() { return VIEW_H * this.aspect; }

  resize(w, h) {
    this.aspect = w / h;
    const vw = VIEW_H * this.aspect;
    Object.assign(this.camera, { left: -vw / 2, right: vw / 2, top: VIEW_H / 2, bottom: -VIEW_H / 2 });
    this.camera.updateProjectionMatrix();
    this.sky.scale.set(vw + 2, VIEW_H + 2, 1);
  }

  useBoost(kind) {
    if (this.done || !(save.inventory[kind] > 0) || this.boosts[kind] > 0) return;
    save.inventory[kind]--; persist();
    this.boosts[kind] = BOOSTS[kind].duration;
    sfx('boost');
    if (kind === 'cloud') { this.p.vy = 4; }
    this.hooks.boostsChanged?.();
  }

  hurt() {
    const p = this.p;
    if (p.inv > 0 || this.done || this.boosts.cloud > 0) return;
    if (save.inventory.shield > 0) {
      save.inventory.shield--; persist(); p.inv = 1.5; sfx('stomp');
      this.hooks.msg('msg.shield'); this.hooks.boostsChanged?.(); return;
    }
    sfx('hurt'); this.hooks.msg('msg.ouch');
    p.inv = 2; p.vx = -p.facing * 6; p.vy = 9;
    this.loseLife();
  }

  loseLife() {
    save.lives--; persist();
    if (save.lives <= 0) { this.finish(false); return false; }
    return true;
  }

  fall() {
    sfx('hurt');
    if (!this.loseLife()) return;
    const sp = this.cp.on ? this.cp : this.spawn;
    Object.assign(this.p, { x: sp.x, y: sp.y + 0.1, vx: 0, vy: 0, inv: 2 });
  }

  finish(win) {
    if (this.done) return;
    this.done = true;
    const timeBonus = win ? Math.floor(this.time) * 5 : 0;
    const score = this.fishCount * 10 + this.enemyKills * 100 + timeBonus;
    sfx(win ? 'win' : 'lose');
    setTimeout(() => this.hooks.end({ win, fish: this.fishCount, enemies: this.enemyKills, timeBonus, score }), win ? 900 : 700);
  }

  spark(x, y, color) {
    for (let i = 0; i < 6; i++) {
      const m = A.ellipse(0.07, 0.07, color, x, y, 8, { transparent: true, opacity: 1 });
      const a = Math.random() * Math.PI * 2;
      m.userData = { vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 + 2, life: 0.5 };
      this.scene.add(m); this.sparks.push(m);
    }
  }

  update(dt) {
    if (this.paused) return;
    const p = this.p;
    if (!this.done) this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateCamera(dt);
    this.updateFx(dt);
    if (!this.done) {
      this.time -= dt;
      if (this.time <= 0) { this.hooks.msg('msg.timeup'); this.time = 60; this.fall(); }
      if (p.x >= this.def.goal) this.finish(true);
    }
    this.hooks.hud({ fish: this.fishCount, score: this.fishCount * 10 + this.enemyKills * 100, time: Math.ceil(this.time) });
  }

  updatePlayer(dt) {
    const p = this.p;
    if (input.consume('boost1')) this.useBoost('cloud');
    if (input.consume('boost2')) this.useBoost('magnet');
    for (const k in this.boosts) if (this.boosts[k] > 0) { this.boosts[k] = Math.max(0, this.boosts[k] - dt); if (!this.boosts[k]) this.hooks.boostsChanged?.(); }
    const flying = this.boosts.cloud > 0;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const max = flying ? RUN * 1.25 : RUN;
    const acc = p.onGround ? ACC : AIR_ACC;
    if (dir) { p.vx += dir * acc * dt; p.facing = dir; }
    else { const f = (p.onGround ? ACC : AIR_ACC * 0.4) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
    p.vx = Math.max(-max, Math.min(max, p.vx));

    if (input.consume('jump')) p.jumpBuf = 0.13;
    p.jumpBuf -= dt; p.coyote -= dt;
    if (flying) {
      const target = input.jump ? 6 : input.down ? -6 : -0.6;
      p.vy += (target - p.vy) * Math.min(1, dt * 5);
    } else {
      p.vy += G * dt;
      if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
        p.vy = JUMP_V; p.jumpBuf = 0; p.coyote = 0; p.onGround = false; sfx('jump');
      }
      if (!input.jump && p.vy > 4) p.vy -= 80 * dt;   // salto più corto se rilasci
      p.vy = Math.max(p.vy, -24);
    }
    this.prevY = p.y;
    this.moveBody(p, dt, input.down);
    if (p.onGround) p.coyote = 0.1;
    p.x = Math.max(0.5, Math.min(this.def.length + 2, p.x));
    if (flying && p.y < 1) { p.y = 1; p.vy = Math.max(p.vy, 0); }
    if (flying && p.y > 12) { p.y = 12; p.vy = Math.min(p.vy, 0); }
    if (p.y < -5) this.fall();

    if (p.inv > 0) p.inv -= dt;
    if (!this.cp.on && p.x >= this.cp.x) { this.cp.on = true; this.cp.obj.light(); this.cp.y = this.groundAt(this.cp.x, 50) ?? p.y; sfx('check'); this.hooks.msg('msg.checkpoint'); }

    // animazione
    const st = flying ? 'idle' : !p.onGround ? (p.vy > 0 ? 'jump' : 'fall') : Math.abs(p.vx) > 0.5 ? 'run' : 'idle';
    this.cat.animate(dt, st, Math.abs(p.vx) / RUN);
    this.cat.group.position.set(p.x, p.y + (flying ? 0.35 : 0), 5);
    this.cat.group.scale.x = p.facing;
    this.cat.group.visible = !(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0);
    this.cloud.visible = flying;
    if (flying) { this.cloud.position.set(p.x - 0.05 * p.facing, p.y + 0.2 + Math.sin(performance.now() / 200) * 0.05, 4.9); this.cloud.scale.setScalar(this.boosts.cloud < 2 && Math.floor(this.boosts.cloud * 8) % 2 ? 0.8 : 1); }
    this.shieldFx.visible = save.inventory.shield > 0;
    this.shieldFx.position.set(p.x, p.y + 0.5, 5.5);
  }

  updateEnemies(dt) {
    const p = this.p;
    for (const e of this.enemies) {
      if (!e.alive) {
        if (e.dying > 0) { e.dying -= dt; e.mesh.group.scale.y = Math.max(0.1, e.dying / 0.4) * 0.4; if (e.dying <= 0) e.mesh.group.visible = false; }
        continue;
      }
      if (Math.abs(e.x - p.x) > this.viewW + 6) continue;   // fuori schermo: in pausa
      e.t += dt;
      if (e.type === 'crow') {
        e.x = e.x0 + Math.sin(e.t * 0.9) * e.range;
        e.y = e.y0 + Math.sin(e.t * 2.3) * 0.5;
        e.mesh.group.scale.x = Math.cos(e.t * 0.9) >= 0 ? 1 : -1;
      } else if (e.type === 'frog') {
        if (e.onGround) {
          e.vx = 0; e.wait -= dt;
          if (e.wait <= 0) {
            const dir = p.x < e.x ? -1 : 1;
            const ahead = this.groundAt(e.x + dir * 1.6, e.y);
            const d = ahead !== null && Math.abs(ahead - e.y) < 0.6 ? dir : -dir;
            e.vx = d * e.speed; e.vy = 10; e.wait = 1 + Math.random() * 0.8; e.mesh.group.scale.x = d;
            e.onGround = false;
          }
        }
        if (!e.onGround || e.vy > 0) { e.vy += G * 0.8 * dt; this.moveBody(e, dt); }
        e.mesh.animate(dt, !e.onGround);
      } else { // tanuki e castagna: camminano e girano ai bordi
        const dir = Math.sign(e.vx) || -1;
        const ahead = this.groundAt(e.x + dir * (e.w / 2 + 0.15), e.y);
        if (e.type === 'tanuki' && (ahead === null || Math.abs(ahead - e.y) > 0.05)) e.vx = -e.vx;
        e.hitWall = false;
        e.vy += G * dt;
        this.moveBody(e, dt);
        if (e.hitWall) e.vx = -dir * e.speed;
        else if (!e.vx) e.vx = dir * e.speed;
        if (e.y < -6) { e.alive = false; e.mesh.group.visible = false; continue; }
        e.mesh.group.scale.x = e.vx > 0 ? 1 : -1;
        e.mesh.animate(dt, e.vx);
      }
      e.mesh.group.position.set(e.x, e.y, 4);

      // collisione con il gattino
      if (this.done) continue;
      const pw = p.w / 2 * 0.85, ew = e.w / 2;
      if (p.x + pw > e.x - ew && p.x - pw < e.x + ew && p.y + p.h > e.y && p.y < e.y + e.h) {
        const fromAbove = p.vy < 0 && (this.prevY ?? p.y) >= e.y + e.h * 0.45;
        if (fromAbove && !e.spiky) {
          e.alive = false; e.dying = 0.4; this.enemyKills++;
          p.vy = input.jump ? JUMP_V : STOMP_V; sfx('stomp'); this.spark(e.x, e.y + e.h, 0xffffff);
        } else if (this.boosts.cloud > 0 && !e.spiky) {
          e.alive = false; e.dying = 0.4; this.enemyKills++; sfx('stomp');
        } else this.hurt();
      }
    }
  }

  updatePickups(dt) {
    const p = this.p, cx = p.x, cy = p.y + 0.45;
    const magnet = this.boosts.magnet > 0, now = performance.now() / 1000;
    for (const f of this.fish) {
      if (f.taken) continue;
      if (magnet) {
        const dx = cx - f.x, dy = cy - f.y, d = Math.hypot(dx, dy);
        if (d < 6) { f.x += dx / d * 12 * dt; f.y += dy / d * 12 * dt; }
      }
      f.mesh.position.set(f.x, f.y + Math.sin(now * 3 + f.ph) * 0.08, 3);
      f.mesh.rotation.z = Math.sin(now * 2 + f.ph) * 0.2;
      if (!this.done && Math.hypot(cx - f.x, cy - f.y) < 0.7) {
        f.taken = true; f.mesh.visible = false; this.fishCount += f.big ? 5 : 1; sfx('fish');
        this.spark(f.x, f.y, f.big ? 0xf4c542 : 0x9fd8ff);
      }
    }
    for (const it of this.items) {
      if (it.taken) continue;
      it.mesh.position.y = it.y + Math.sin(now * 3) * 0.1;
      if (!this.done && Math.hypot(cx - it.x, cy - it.y) < 0.8) {
        it.taken = true; it.mesh.visible = false;
        if (it.type === 'heart') { save.lives = Math.min(MAX_LIVES, save.lives + 1); persist(); sfx('life'); this.hooks.msg('msg.life'); }
        else { this.fishCount += 5; sfx('fish'); }
      }
    }
    this.goal.animate(dt);
  }

  updateCamera(dt) {
    const p = this.p, vw = this.viewW;
    const tx = p.x + p.facing * 2;
    this.camX += (tx - this.camX) * Math.min(1, dt * 4);
    this.camX = Math.max(vw / 2 - 1, Math.min(this.def.length + 4 - vw / 2, this.camX));
    const ty = Math.max(4.5, p.y + 2);
    this.camY += (ty - this.camY) * Math.min(1, dt * 3);
    this.camera.position.set(this.camX, this.camY, 50);
    this.sky.position.set(this.camX, this.camY, -90);
    for (const l of this.layers) {
      if (l.fixed) l.group.position.set(this.camX, this.camY, l.group.position.z);
      else l.group.position.set(this.camX * (1 - l.f), this.camY * (1 - l.f) * 0.5 + (l.f < 0.3 ? 1 : 0), l.group.position.z);
    }
  }

  updateFx(dt) {
    const now = performance.now() / 1000, vw = this.viewW;
    if (this.amb) for (const m of this.amb) {
      const u = m.userData;
      if (u.kind === 'petal') { u.x += dt * (0.6 + Math.sin(now + u.ph) * 0.5) - dt * 0.3; u.y -= dt * 0.8; m.rotation.z += dt; }
      else { u.x += Math.sin(now * 0.7 + u.ph) * dt * 0.5; u.y += Math.cos(now * 0.9 + u.ph) * dt * 0.4; m.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(now * 2 + u.ph)); }
      if (u.y < -VIEW_H / 2 - 1) { u.y = VIEW_H / 2 + 1; u.x = (Math.random() - 0.5) * vw; }
      if (u.x > vw / 2 + 1) u.x -= vw + 2; if (u.x < -vw / 2 - 1) u.x += vw + 2;
      m.position.set(this.camX + u.x, this.camY + u.y, 7);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const m = this.sparks[i], u = m.userData;
      u.life -= dt; u.vy -= 10 * dt;
      m.position.x += u.vx * dt; m.position.y += u.vy * dt;
      m.scale.setScalar(0.09 * Math.max(0, u.life / 0.5));
      if (u.life <= 0) { this.scene.remove(m); this.sparks.splice(i, 1); }
    }
  }

  render(renderer) { renderer.render(this.scene, this.camera); }

  dispose() {
    this.scene.traverse(o => { if (o.geometry && o.geometry.type === 'ShapeGeometry') o.geometry.dispose(); });
  }
}
