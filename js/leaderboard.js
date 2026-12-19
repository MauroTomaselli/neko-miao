// Classifica: "local" (solo questo dispositivo) oppure "firebase" (Cloud Firestore, pubblica).
// Si configura in config/leaderboard.json — vedi README.
import { save, persist, totalScore } from './save.js';

let cfg = { provider: 'local' };

export async function initLeaderboard() {
  try { cfg = await (await fetch('config/leaderboard.json', { cache: 'no-store' })).json(); } catch {}
  if (cfg.provider === 'firebase' && !(cfg.firebase?.apiKey && cfg.firebase?.projectId)) cfg.provider = 'local';
}

export const isOnline = () => cfg.provider === 'firebase';

function fsBase() {
  const f = cfg.firebase;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(f.projectId)}/databases/(default)/documents`;
}

function cleanName(n) { return (n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16); }

function localBoard() {
  return [...save.localBoard].sort((a, b) => b.score - a.score).slice(0, 20);
}

export async function fetchBoard() {
  if (!isOnline()) return { online: false, list: localBoard() };
  try {
    const f = cfg.firebase;
    const res = await fetch(`${fsBase()}:runQuery?key=${encodeURIComponent(f.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: f.collection || 'scores' }],
        orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }],
        limit: 20 } })
    });
    if (!res.ok) throw new Error(res.status);
    const rows = await res.json();
    const list = rows.filter(r => r.document).map(r => ({
      name: r.document.fields.name?.stringValue ?? '?',
      score: Number(r.document.fields.score?.integerValue ?? 0)
    }));
    return { online: true, list };
  } catch (e) {
    console.warn('leaderboard', e);
    return { online: false, error: true, list: localBoard() };
  }
}

export async function submitScore() {
  const name = cleanName(save.name);
  const score = totalScore();
  // locale: un record per nome, tiene il migliore
  const ex = save.localBoard.find(r => r.name === name);
  if (ex) ex.score = Math.max(ex.score, score); else save.localBoard.push({ name, score });
  persist();
  if (!isOnline()) return { ok: true, online: false };
  try {
    const f = cfg.firebase;
    // un documento per giocatore (id casuale salvato in locale): niente doppioni
    const url = `${fsBase()}/${encodeURIComponent(f.collection || 'scores')}/${encodeURIComponent(save.playerId)}?key=${encodeURIComponent(f.apiKey)}`;
    const res = await fetch(url, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: {
        name: { stringValue: name },
        score: { integerValue: String(score) },
        levels: { integerValue: String(Object.keys(save.best).length) },
        updated: { timestampValue: new Date().toISOString() }
      } })
    });
    if (!res.ok) throw new Error(res.status);
    return { ok: true, online: true };
  } catch (e) {
    console.warn('leaderboard submit', e);
    return { ok: false, online: true };
  }
}
