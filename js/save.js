// Salvataggio locale (localStorage) dei progressi.
const KEY = 'nekomiao.save.v1';
export const MAX_LIVES = 9;
export const START_LIVES = 5;

function fresh() {
  return {
    version: 1,
    playerId: (crypto.randomUUID?.() || String(Math.random()).slice(2)),
    name: '',
    lives: START_LIVES,
    fish: 0,
    unlocked: 1,            // quanti livelli della sequenza sono sbloccati
    best: {},               // id livello -> miglior punteggio
    inventory: { shield: 0, magnet: 0, cloud: 0 },
    owned: { fur: ['orange'], acc: ['none'] },
    equipped: { fur: 'orange', acc: 'none' },
    settings: { lang: null, controls: 'auto', music: 45, sfx: 70 },
    localBoard: []
  };
}

export let save = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw), f = fresh();
    return { ...f, ...s, inventory: { ...f.inventory, ...s.inventory }, owned: { ...f.owned, ...s.owned },
      equipped: { ...f.equipped, ...s.equipped }, settings: { ...f.settings, ...s.settings } };
  } catch { return fresh(); }
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
}

export function resetSave() {
  const keep = { playerId: save.playerId, name: save.name, settings: save.settings };
  save = Object.assign(fresh(), keep);
  persist();
  return save;
}

export function totalScore() {
  return Object.values(save.best).reduce((a, b) => a + b, 0);
}
