import * as THREE from 'three';
import { initI18n, setLang, t, tr, languages, lang, applyDom } from './i18n.js';
import { detectDevice } from './device.js';
import { save, persist, resetSave, totalScore, MAX_LIVES, START_LIVES } from './save.js';
import { input, initInput, pressAction } from './input.js';
import { initAudio, setVolumes, playMusic, stopMusic, sfx } from './audio.js';
import { initLeaderboard, fetchBoard, submitScore, isOnline } from './leaderboard.js';
import { SHOP } from './items.js';
import { PlatformLevel } from './game/platform.js';
import { BonusLevel } from './game/bonus.js';

const $ = s => document.querySelector(s);
const device = detectDevice();
let manifest, sequence = [], groups = {};
let level = null, levelIndex = 0, running = false, keysTimer;

// ------------------------------------------------------------ renderer
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !device.mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, device.mobile ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  level?.resize(w, h);
  const portrait = h > w;
  $('#rotate-hint').classList.toggle('hidden', !(useTouch() && portrait && running));
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 200));

// ------------------------------------------------------------ dispositivo
function useTouch() {
  const c = save.settings.controls;
  return c === 'touch' || (c === 'auto' && device.mobile);
}
function applyControls() {
  const touch = useTouch();
  document.body.classList.toggle('mobile', touch);
  document.body.classList.toggle('desktop', !touch);
  $('#menu-device').textContent = t(touch ? 'menu.device.mobile' : 'menu.device.desktop');
}

// ------------------------------------------------------------ schermate
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + id));
}
function hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); }

let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
let msgTimer;
function hudMsg(key) {
  const el = $('#hud-msg'); el.textContent = t(key); el.classList.add('show');
  clearTimeout(msgTimer); msgTimer = setTimeout(() => el.classList.remove('show'), 1100);
}

function levelName(i) {
  const id = sequence[i]; const info = manifest.levels.find(l => l.id === id);
  return info ? tr(info.name) : id;
}

function renderMenu() {
  const i = Math.min(save.unlocked - 1, sequence.length - 1);
  const btn = document.querySelector('[data-act="continue"]');
  btn.textContent = save.unlocked > 1 ? t('menu.continueAt', { level: levelName(i) }) : t('menu.continue');
}

function renderLevels() {
  const list = $('#level-list'); list.innerHTML = '';
  let lastGroup = null;
  sequence.forEach((id, i) => {
    const info = manifest.levels.find(l => l.id === id);
    if (info.group !== lastGroup) {
      lastGroup = info.group;
      const g = document.createElement('div'); g.className = 'group-title'; g.textContent = tr(groups[info.group]?.name); list.appendChild(g);
    }
    const b = document.createElement('button');
    const locked = i >= save.unlocked;
    b.className = 'lvl' + (info.type === 'bonus' ? ' bonus' : '') + (save.best[id] != null ? ' done' : '');
    b.disabled = locked;
    b.innerHTML = `<b></b><small></small>`;
    b.querySelector('b').textContent = (info.type === 'bonus' ? '★ ' : `${info.label || i + 1}. `) + tr(info.name);
    b.querySelector('small').textContent = locked ? t('level.locked') : info.type === 'bonus' ? t('level.bonus') : save.best[id] != null ? t('level.best', { n: save.best[id] }) : '';
    b.onclick = () => { sfx('click'); startLevel(i); };
    list.appendChild(b);
  });
}

function renderShop() {
  $('#shop-fish').textContent = save.fish; $('#shop-lives').textContent = save.lives;
  const list = $('#shop-list'); list.innerHTML = '';
  for (const cat of ['life', 'boost', 'fur', 'acc']) {
    const h = document.createElement('div'); h.className = 'group-title'; h.style.gridColumn = '1/-1'; h.textContent = t('shop.cat.' + cat); list.appendChild(h);
    for (const it of SHOP.filter(s => s.cat === cat)) {
      const el = document.createElement('div'); el.className = 'item';
      const nameKey = cat === 'fur' ? 'fur.' + it.id : cat === 'acc' ? 'acc.' + it.id : 'item.' + it.id;
      let desc = '', action = '', disabled = false, mode = 'buy';
      if (cat === 'life') { desc = t('item.life.d') + ' · ' + t('shop.lifeMax'); disabled = save.lives >= MAX_LIVES; }
      else if (cat === 'boost') desc = t('item.' + it.id + '.d') + ' · ' + t('common.owned', { n: save.inventory[it.id] || 0 });
      else {
        const owned = save.owned[cat].includes(it.id);
        if (owned) { mode = 'equip'; disabled = save.equipped[cat] === it.id; }
      }
      action = mode === 'equip' ? (disabled ? t('common.equipped') : t('common.equip')) : `🐟 ${it.price}`;
      el.innerHTML = `<div class="ico"></div><div class="info"><b></b><small></small></div><button class="btn"></button>`;
      el.querySelector('.ico').textContent = it.icon;
      el.querySelector('b').textContent = t(nameKey);
      el.querySelector('small').textContent = desc;
      const b = el.querySelector('button'); b.textContent = action; b.disabled = disabled;
      b.onclick = () => buy(it, mode);
      list.appendChild(el);
    }
  }
}

function buy(it, mode) {
  if (mode === 'equip') { save.equipped[it.cat] = it.id; persist(); sfx('click'); renderShop(); return; }
  if (save.fish < it.price) { toast(t('shop.noFish')); return; }
  if (it.cat === 'life') { if (save.lives >= MAX_LIVES) return; save.lives++; }
  else if (it.cat === 'boost') save.inventory[it.id]++;
  else { save.owned[it.cat].push(it.id); save.equipped[it.cat] = it.id; }
  save.fish -= it.price; persist(); sfx('buy'); toast(t('shop.bought')); renderShop();
}

async function renderBoard() {
  $('#board-list').innerHTML = '<li>…</li>';
  const res = await fetchBoard();
  $('#board-mode').textContent = (res.error ? t('board.error') + ' · ' : '') + (res.online ? t('board.online') : t('board.local')) + ' · ' + t('board.total', { n: totalScore() });
  const ol = $('#board-list'); ol.innerHTML = '';
  if (!res.list.length) { ol.innerHTML = `<li></li>`; ol.firstChild.textContent = t('board.empty'); return; }
  for (const r of res.list) { const li = document.createElement('li'); li.textContent = r.name; const s = document.createElement('span'); s.textContent = r.score; li.appendChild(s); ol.appendChild(li); }
}

function renderSettings() {
  $('#set-name').value = save.name;
  const sel = $('#set-lang'); sel.innerHTML = '';
  for (const l of languages()) { const o = document.createElement('option'); o.value = l.code; o.textContent = l.name; sel.appendChild(o); }
  sel.value = lang();
  $('#set-controls').value = save.settings.controls;
  $('#set-music').value = save.settings.music; $('#set-sfx').value = save.settings.sfx;
}

$('#set-name').addEventListener('change', e => { save.name = e.target.value.trim().slice(0, 16); persist(); });
$('#set-lang').addEventListener('change', async e => { save.settings.lang = e.target.value; persist(); await setLang(e.target.value); applyControls(); renderSettings(); });
$('#set-controls').addEventListener('change', e => { save.settings.controls = e.target.value; persist(); applyControls(); });
for (const id of ['music', 'sfx']) $('#set-' + id).addEventListener('input', e => {
  save.settings[id] = +e.target.value; persist(); setVolumes(save.settings.music, save.settings.sfx);
});

// ------------------------------------------------------------ azioni dei bottoni
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  initAudio(); setVolumes(save.settings.music, save.settings.sfx);
  const act = b.dataset.act;
  switch (act) {
    case 'menu': sfx('click'); renderMenu(); show('menu'); playMusic(manifest.menuMusic); break;
    case 'continue': sfx('click'); startLevel(Math.min(save.unlocked - 1, sequence.length - 1)); break;
    case 'levels': sfx('click'); renderLevels(); show('levels'); break;
    case 'shop': sfx('click'); renderShop(); show('shop'); break;
    case 'board': sfx('click'); show('board'); renderBoard(); break;
    case 'settings': sfx('click'); renderSettings(); show('settings'); break;
    case 'reset': // conferma con un secondo tocco (niente finestre di sistema)
      if (b.dataset.armed) { delete b.dataset.armed; b.textContent = t('settings.reset'); resetSave(); toast('OK'); renderMenu(); show('menu'); }
      else { b.dataset.armed = '1'; b.textContent = t('settings.resetConfirm'); setTimeout(() => { delete b.dataset.armed; b.textContent = t('settings.reset'); }, 4000); }
      break;
    case 'submit-score':
      if (!save.name) { toast(t('board.needName')); return; }
      { const r = await submitScore(); toast(r.ok ? t('board.sent') : t('board.error')); renderBoard(); }
      break;
    case 'go': hideScreens(); level.paused = false; running = true; resize();
      $('#hud-keys').classList.remove('fade'); clearTimeout(keysTimer); keysTimer = setTimeout(() => $('#hud-keys').classList.add('fade'), 7000); break;
    case 'resume': hideScreens(); level.paused = false; break;
    case 'restart': startLevel(levelIndex); break;
    case 'quit': quitToMenu(); break;
    case 'next': startLevel(levelIndex + 1); break;
  }
});
$('#btn-pause').addEventListener('click', () => pause());

function pause() {
  if (!level || level.done || !running || level.paused) return;
  level.paused = true; show('pause');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ------------------------------------------------------------ livelli
async function loadLevelDef(id) {
  const info = manifest.levels.find(l => l.id === id);
  const def = await (await fetch('levels/' + info.file)).json();
  return { ...def, id, group: info.group, type: info.type || def.type || 'platform' };
}

async function startLevel(i) {
  if (i >= sequence.length) { quitToMenu(); return; }
  if (save.lives <= 0) { save.lives = START_LIVES; persist(); }
  levelIndex = i;
  disposeLevel();
  const def = await loadLevelDef(sequence[i]);
  const hooks = { hud: updateHud, msg: hudMsg, end: onLevelEnd, boostsChanged: renderBoosts };
  level = def.type === 'bonus' ? new BonusLevel(def, hooks) : new PlatformLevel(def, hooks);
  level.paused = true; running = false;
  level.resize(innerWidth, innerHeight);
  playMusic(groups[def.group]?.music);
  $('#hud').classList.remove('hidden');
  $('#touch').classList.toggle('hidden', !useTouch());
  $('#hud-level').textContent = tr(def.name);
  $('#hud-keys').textContent = def.type === 'bonus' ? t('help.bonusKeys') : t('help.keys');
  $('#intro-title').textContent = def.type === 'bonus' ? '★ ' + tr(def.name) : tr(def.name);
  $('#intro-sub').textContent = def.type === 'bonus' ? t('level.bonus') : tr(groups[def.group]?.name);
  let help = def.type === 'bonus' ? t(useTouch() ? 'help.bonusTouch' : 'help.bonusKeys') : t('help.platform') + ' ' + t(useTouch() ? 'help.touch' : 'help.keys');
  if (def.enemies?.some(e => e.type === 'chestnut')) help += ' ' + t('help.spiky');
  $('#intro-help').textContent = help;
  renderBoosts();
  show('intro');
}

function disposeLevel() { if (level) { level.dispose(); level = null; } }

function quitToMenu() {
  disposeLevel(); running = false;
  $('#hud').classList.add('hidden'); $('#touch').classList.add('hidden');
  renderMenu(); show('menu'); playMusic(manifest.menuMusic); resize();
}

function updateHud(s) {
  $('#hud-lives').textContent = '❤ ' + save.lives;
  $('#hud-fish').textContent = '🐟 ' + s.fish;
  $('#hud-score').textContent = s.score;
  $('#hud-time').textContent = '⏱ ' + s.time;
}

function renderBoosts() {
  const hud = $('#hud-boosts'), tb = $('#t-boosts');
  hud.innerHTML = ''; tb.innerHTML = '';
  const isBonus = level instanceof BonusLevel;
  const items = [['shield', '🛡'], ['cloud', '☁'], ['magnet', '🔔']];
  for (const [k, ico] of items) {
    const n = save.inventory[k] || 0;
    const active = level?.boosts?.[k] > 0;
    if (!n && !active) continue;
    const s = document.createElement('span'); s.className = 'hud-item';
    s.textContent = `${ico} ${n}${k === 'cloud' ? ' [1]' : k === 'magnet' ? ' [2]' : ''}${active ? ' ✨' : ''}`;
    hud.appendChild(s);
    if (!isBonus && k !== 'shield' && n > 0 && !active) {
      const b = document.createElement('button'); b.className = 'tbtn small'; b.textContent = ico;
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); pressAction(k === 'cloud' ? 'boost1' : 'boost2'); });
      tb.appendChild(b);
    }
  }
}

function onLevelEnd(r) {
  const id = sequence[levelIndex];
  const body = $('#res-body'); body.innerHTML = '';
  const line = (txt, cls) => { const p = document.createElement('div'); p.textContent = txt; if (cls) p.className = cls; body.appendChild(p); };
  $('#res-next').classList.toggle('hidden', !r.win);
  if (r.win) {
    save.fish += r.fish;
    const record = (save.best[id] ?? -1) < r.score;
    if (record) save.best[id] = r.score;
    save.unlocked = Math.max(save.unlocked, Math.min(sequence.length, levelIndex + 2));
    persist();
    $('#res-title').textContent = t(r.bonus ? 'result.bonusEnd' : 'result.win');
    line(t('result.fish', { n: r.fish }));
    if (r.bonus) {
      if (r.lives) line(t('result.lives', { n: r.lives }));
      if (r.items?.length) line(t('result.items', { list: r.items.map(i => t('item.' + i)).join(', ') }));
    } else {
      line(t('result.enemies', { n: r.enemies }));
      line(t('result.time', { n: r.timeBonus }));
      line(t('result.score', { n: r.score }));
      if (record) line('⭐ ' + t('result.record'));
    }
    if (levelIndex + 1 >= sequence.length) { line(t('result.allDone')); $('#res-next').classList.add('hidden'); }
    line('🐟 ' + save.fish + '  ❤ ' + save.lives, 'muted');
  } else {
    save.lives = START_LIVES; persist();
    $('#res-title').textContent = t('result.gameover');
    line(t('result.gameoverText', { n: START_LIVES }));
  }
  show('result');
}

// ------------------------------------------------------------ ciclo di gioco
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  if (level) {
    if (input.consume('pause')) { if (level.paused && running && $('#scr-pause').classList.contains('active')) { hideScreens(); level.paused = false; } else pause(); }
    if (running) level.update(dt);
    level.render(renderer);
  } else {
    renderer.setClearColor(0x1b1f3b); renderer.clear();
  }
  input.endFrame();
}

// ------------------------------------------------------------ avvio
async function boot() {
  await initI18n(save.settings.lang);
  applyControls(); initInput();
  await initLeaderboard();
  manifest = await (await fetch('levels/index.json', { cache: 'no-cache' })).json();
  groups = Object.fromEntries(manifest.groups.map(g => [g.id, g]));
  sequence = manifest.levels.map(l => l.id);
  setVolumes(save.settings.music, save.settings.sfx);
  resize(); renderMenu(); show('menu');
  requestAnimationFrame(frame);
  // su smartphone: schermo intero al primo tocco
  if (device.mobile) document.addEventListener('pointerdown', () => { document.documentElement.requestFullscreen?.().catch(() => {}); screen.orientation?.lock?.('landscape').catch(() => {}); }, { once: true });
}
window.__neko = () => level; // per i test
boot().catch(err => { console.error(err); $('#scr-loading p').textContent = 'Errore: ' + err.message; });

