// Traduzioni: ogni lingua è un file JSON in /lang. Per aggiungerne una basta
// creare lang/xx.json e aggiungerla a lang/index.json.
let dict = {}, fallback = {}, current = 'it', available = [];

export async function initI18n(preferred) {
  const idx = await (await fetch('lang/index.json')).json();
  available = idx.languages;
  fallback = await (await fetch(`lang/${idx.default}.json`)).json();
  const browser = (navigator.language || 'it').slice(0, 2);
  const want = preferred || browser;
  await setLang(available.some(l => l.code === want) ? want : idx.default);
}

export async function setLang(code) {
  try { dict = await (await fetch(`lang/${code}.json`)).json(); current = code; }
  catch { dict = fallback; }
  document.documentElement.lang = current;
  applyDom();
}

export const lang = () => current;
export const languages = () => available;

export function t(key, vars) {
  let s = dict[key] ?? fallback[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}

// Testi dentro i file dei livelli: { "it": "...", "en": "..." } oppure stringa.
export function tr(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[current] ?? obj.en ?? obj.it ?? Object.values(obj)[0] ?? '';
}

export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
}
