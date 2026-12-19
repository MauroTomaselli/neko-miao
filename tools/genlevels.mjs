// Genera i livelli di partenza in /levels. Uso: node tools/genlevels.mjs
// I file prodotti sono JSON normali: si possono modificare a mano o aggiungerne di nuovi.
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = new URL('../levels/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const r2 = n => Math.round(n * 100) / 100;
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const groups = [
  { id: 'village', name: { it: 'Villaggio di campagna', en: 'Country village' }, theme: { time: 'day', place: 'country' },
    music: { id: 'village', scale: 'yo', tempo: 92, root: 62, wave: 'triangle', seed: 11, density: 0.3 },
    enemies: ['tanuki'], names: [['Primi passi', 'First steps'], ['Tegole al sole', 'Sunny tiles'], ['Il ponte dei ciliegi', 'Cherry bridge']] },
  { id: 'sunset', name: { it: 'Città al tramonto', en: 'Sunset town' }, theme: { time: 'sunset', place: 'city' },
    music: { id: 'sunset', scale: 'hirajoshi', tempo: 84, root: 60, wave: 'triangle', seed: 23, density: 0.28 },
    enemies: ['tanuki', 'crow'], names: [['Strade arancioni', 'Orange streets'], ['Corvi sul tetto', 'Crows on the roof'], ['Lanterne accese', 'Lanterns on']] },
  { id: 'neon', name: { it: 'Metropoli di notte', en: 'Neon night city' }, theme: { time: 'night', place: 'city' },
    music: { id: 'neon', scale: 'insen', tempo: 104, root: 57, wave: 'square', seed: 37, density: 0.35, drum: true },
    enemies: ['tanuki', 'crow', 'frog'], names: [['Insegne al neon', 'Neon signs'], ['Grattacieli', 'Skyscrapers'], ['Mezzanotte', 'Midnight']] },
  { id: 'moon', name: { it: 'Campagna sotto la luna', en: 'Moonlit countryside' }, theme: { time: 'night', place: 'country' },
    music: { id: 'moon', scale: 'insen', tempo: 76, root: 59, wave: 'sine', seed: 51, density: 0.25 },
    enemies: ['tanuki', 'crow', 'frog', 'chestnut'], names: [['Lucciole', 'Fireflies'], ['Il tempio sulla collina', 'Hilltop temple'], ['Verso casa', 'The way home']] }
];
const bonusNames = [['Corsa sui tetti', 'Rooftop dash'], ['Volo al tramonto', 'Sunset sprint'], ['Fulmine al neon', 'Neon rush'], ['Luna piena', 'Full moon run']];

function platformLevel(gi, li, k) {
  const g = groups[gi], d = k / 11, rand = rng(1000 + k * 77);
  const length = Math.round(95 + k * 9);
  const roofs = [], platforms = [], fish = [], enemies = [], items = [];
  const city = g.theme.place === 'city';
  const style = () => city ? (rand() < 0.55 ? 'flat' : 'kawara') : (rand() < 0.4 ? 'thatch' : 'kawara');
  let x = 0, h = 3;
  roofs.push({ x: 0, w: 11, h, style: 'kawara' });
  x = 11;
  while (x < length) {
    const adjacent = rand() < 0.2 - d * 0.1;
    let gap = adjacent ? 0 : r2(1.3 + rand() * (0.8 + 2.4 * d));
    let dh = (rand() - 0.55) * (2 + 2 * d);
    if (gap > 3) dh = Math.min(dh, 0.8);
    dh = Math.max(-2.5, Math.min(1.5, dh));
    const nh = r2(Math.max(1.5, Math.min(7.5, h + dh)));
    const w = r2(Math.max(3.2, 4 + rand() * (7 - 3.5 * d)));
    const prev = roofs[roofs.length - 1];
    // pesci ad arco sopra il buco
    if (gap > 0.8) {
      const top = Math.max(prev.h, nh) + 1.9;
      fish.push([r2(x + gap / 2), r2(top)]);
      if (gap > 2) { fish.push([r2(x + gap * 0.2), r2(top - 0.5)]); fish.push([r2(x + gap * 0.8), r2(top - 0.5)]); }
    }
    // piattaforme sospese sui buchi larghi
    if (gap > 2.6 && rand() < 0.35 + d * 0.3) {
      const py = r2(Math.max(prev.h, nh) + 1.6 + rand() * 0.8);
      platforms.push({ x: r2(x + gap / 2 - 1.2), y: py, w: 2.4 });
      if (rand() < 0.5) fish.push([r2(x + gap / 2), r2(py + 2.3), 'big']);
    }
    x = r2(x + gap); h = nh;
    roofs.push({ x, w, h, style: style() });
    x = r2(x + w);
  }
  // tetto finale largo con la casetta
  const last = roofs[roofs.length - 1];
  const fx = r2(last.x + last.w + 1.6);
  roofs.push({ x: fx, w: 16, h: r2(Math.max(2, Math.min(6, last.h))), style: 'kawara' });
  const goal = r2(fx + 6);

  const mid = roofs[Math.floor(roofs.length / 2)];
  const checkpoint = r2(mid.x + Math.min(1.5, mid.w / 2));
  // pesci sui tetti, piattaforme decorative e nemici
  roofs.forEach((rf, i) => {
    if (i > 0 && i < roofs.length - 1) {
      const n = Math.max(1, Math.floor(rf.w / 1.6));
      if (rand() < 0.7) for (let j = 0; j < n; j++) fish.push([r2(rf.x + 0.9 + j * ((rf.w - 1.8) / Math.max(1, n - 1))), r2(rf.h + 0.7)]);
      if (rf.w > 6 && rand() < 0.25) {
        const py = r2(rf.h + 2.6);
        platforms.push({ x: r2(rf.x + rf.w / 2 - 1.5), y: py, w: 3 });
        fish.push([r2(rf.x + rf.w / 2), r2(py + 0.8)]);
        fish.push([r2(rf.x + rf.w / 2 - 0.9), r2(py + 0.8)]);
        fish.push([r2(rf.x + rf.w / 2 + 0.9), r2(py + 0.8)]);
      }
    }
    const isCp = rf === mid;
    if (i < 2 || i === roofs.length - 1 || isCp) return;
    if (rf.w >= 4.5 && rand() < 0.3 + d * 0.55) {
      const type = g.enemies[Math.floor(rand() * g.enemies.length)];
      const ex = r2(rf.x + rf.w * (0.4 + rand() * 0.3));
      if (type === 'crow') enemies.push({ type, x: ex, y: r2(rf.h + 2.1 + rand() * 0.6), range: r2(1.5 + rand() * 1.5) });
      else enemies.push({ type, x: ex, speed: type === 'tanuki' ? r2(1.3 + d * 1.6) : undefined });
      if (d > 0.5 && rf.w > 7 && rand() < d * 0.6) enemies.push({ type: 'tanuki', x: r2(rf.x + 1.2), speed: r2(1.3 + d * 1.6) });
    }
  });
  // un cuoricino nascosto in alto
  const hr = roofs[Math.floor(roofs.length * (0.6 + rand() * 0.2))];
  items.push({ type: 'heart', x: r2(hr.x + hr.w / 2), y: r2(hr.h + 2.8) });
  platforms.push({ x: r2(hr.x + hr.w / 2 - 1.2), y: r2(hr.h + 2.1), w: 2.4 });

  return {
    id: `${gi + 1}-${li + 1}`, type: 'platform',
    name: { it: g.names[li][0], en: g.names[li][1] },
    theme: g.theme, length: goal + 4, time: Math.round(110 + length * 0.9),
    start: [2, 4], checkpoint, goal, roofs, platforms, fish, enemies, items
  };
}

function bonusLevel(b) {
  const rand = rng(5000 + b * 31), g = groups[b];
  const length = 220 + b * 40, obstacles = [], pickups = [];
  let z = 18;
  while (z < length - 15) {
    const r = rand(), diff = b / 3;
    if (r < 0.18 + diff * 0.08) { obstacles.push({ z: r2(z), kind: 'gap', len: r2(2.2 + rand() * (0.8 + diff)) }); for (let l = 0; l < 3; l++) pickups.push({ z: r2(z + 1.3), lane: l, y: 2.2 }); }
    else if (r < 0.65) {
      const lanes = [0, 1, 2].sort(() => rand() - 0.5).slice(0, rand() < 0.3 + diff * 0.3 ? 2 : 1);
      lanes.forEach(l => { obstacles.push({ z: r2(z), lane: l, kind: 'chimney' }); pickups.push({ z: r2(z), lane: l, y: 2.1 }); });
    } else {
      obstacles.push({ z: r2(z), lane: Math.floor(rand() * 3), kind: 'crow', move: r2(0.5 + rand() * (0.6 + diff)) });
    }
    // fila di pesci prima dell'ostacolo successivo
    const lane = Math.floor(rand() * 3);
    for (let j = 0; j < 4; j++) pickups.push({ z: r2(z + 3 + j * 1.3), lane });
    z += 9 + rand() * 6 - b * 0.8;
  }
  for (let i = 0; i < 2; i++) pickups.push({ z: r2(length * (0.35 + i * 0.4)), lane: Math.floor(rand() * 3), type: 'heart', y: 0.7 });
  for (let i = 0; i < 3; i++) pickups.push({ z: r2(length * (0.2 + i * 0.27) + 4), lane: Math.floor(rand() * 3), type: 'box', y: 0.6 });
  for (let i = 0; i < 4; i++) pickups.push({ z: r2(length * (0.15 + i * 0.22) + 6), lane: Math.floor(rand() * 3), big: true, y: 0.6 });
  // niente oggetti dentro gli ostacoli
  const blocked = (p) => obstacles.some(o => o.kind !== 'gap' && o.lane === p.lane && Math.abs(o.z - p.z) < 1.2 && (p.y ?? 0.6) < 1.5)
    || obstacles.some(o => o.kind === 'gap' && p.z > o.z - 0.5 && p.z < o.z + o.len + 0.5 && (p.y ?? 0.6) < 1.5);
  return {
    id: `B${b + 1}`, type: 'bonus', name: { it: bonusNames[b][0], en: bonusNames[b][1] },
    theme: g.theme, length, speed: 12 + b * 1.4, obstacles, pickups: pickups.filter(p => !blocked(p))
  };
}

const index = {
  version: 1,
  menuMusic: { id: 'menu', scale: 'yo', tempo: 80, root: 60, wave: 'sine', seed: 3, density: 0.25 },
  groups: groups.map(g => ({ id: g.id, name: g.name, theme: g.theme, music: g.music })),
  levels: []
};
let k = 0;
groups.forEach((g, gi) => {
  for (let li = 0; li < 3; li++) {
    const lv = platformLevel(gi, li, k++);
    writeFileSync(new URL(`${lv.id}.json`, OUT), JSON.stringify(lv));
    index.levels.push({ id: lv.id, file: `${lv.id}.json`, group: g.id, type: 'platform', label: lv.id, name: lv.name });
  }
  const bl = bonusLevel(gi);
  writeFileSync(new URL(`${bl.id}.json`, OUT), JSON.stringify(bl));
  index.levels.push({ id: bl.id, file: `${bl.id}.json`, group: g.id, type: 'bonus', name: bl.name });
});
writeFileSync(new URL('index.json', OUT), JSON.stringify(index, null, 2));
console.log('ok', index.levels.length, 'livelli');
