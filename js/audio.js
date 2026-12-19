// Musica ed effetti generati con Web Audio: niente file da scaricare.
// Ogni gruppo di livelli ha un "tema" (scala, tempo, timbro) definito in levels/index.json.

let ctx = null, master, musicBus, sfxBus;
let musicVol = 0.45, sfxVol = 0.7;
let seq = null;

const SCALES = {
  // scale pentatoniche giapponesi (semitoni dalla tonica)
  yo: [0, 2, 5, 7, 9],
  insen: [0, 1, 5, 7, 10],
  hirajoshi: [0, 2, 3, 7, 8],
  ryukyu: [0, 4, 5, 7, 11],
  major: [0, 2, 4, 7, 9]
};

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  setVolumes(musicVol * 100, sfxVol * 100);
}

export function setVolumes(music, sfx) {
  musicVol = music / 100; sfxVol = sfx / 100;
  if (!ctx) return;
  musicBus.gain.value = musicVol * 0.22;   // volutamente bassa: non invasiva
  sfxBus.gain.value = sfxVol * 0.5;
}

function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

function pluck(freq, t, dur, type, gain, bus = musicBus) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq;
  f.type = 'lowpass'; f.frequency.value = 2200;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}

function pad(freq, t, dur, gain) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.3);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.05);
}

// generatore pseudo-casuale con seme, così ogni tema suona sempre uguale
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function buildPattern(theme) {
  const r = rng(theme.seed || 7);
  const scale = SCALES[theme.scale] || SCALES.yo;
  const steps = 64, notes = [];
  let deg = 0;
  for (let i = 0; i < steps; i++) {
    const strong = i % 4 === 0;
    if (r() < (strong ? 0.75 : theme.density ?? 0.3)) {
      deg = Math.max(-2, Math.min(7, deg + Math.round((r() - 0.5) * 4)));
      const oct = Math.floor(deg / scale.length), idx = ((deg % scale.length) + scale.length) % scale.length;
      notes[i] = theme.root + 12 + scale[idx] + oct * 12;
    }
  }
  const bass = [];
  for (let bar = 0; bar < 4; bar++) bass[bar] = theme.root - 12 + scale[[0, 3, 1, 0][bar] % scale.length];
  return { notes, bass };
}

export function playMusic(theme) {
  if (!ctx || !theme) return;
  if (seq && seq.themeId === theme.id) return;
  stopMusic();
  const pat = buildPattern(theme);
  const stepDur = 60 / (theme.tempo || 90) / 4;
  let step = 0, next = ctx.currentTime + 0.1;
  const timer = setInterval(() => {
    while (next < ctx.currentTime + 0.25) {
      const i = step % 64;
      if (pat.notes[i]) pluck(midi(pat.notes[i]), next, stepDur * 6, theme.wave || 'triangle', 0.25);
      if (i % 16 === 0) pad(midi(pat.bass[(i / 16) | 0]), next, stepDur * 16, 0.18);
      if (theme.drum && i % 8 === 4) noiseHit(next, 0.05, 0.04, 1800, musicBus);
      step++; next += stepDur;
    }
  }, 60);
  seq = { timer, themeId: theme.id };
}

export function stopMusic() {
  if (seq) clearInterval(seq.timer);
  seq = null;
}

function noiseHit(t, dur, gain, freq, bus = sfxBus) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = gain;
  s.connect(f); f.connect(g); g.connect(bus); s.start(t);
}

function sweep(f0, f1, dur, type = 'square', gain = 0.3) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.02);
}

export function sfx(name) {
  if (!ctx || sfxVol <= 0) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'jump': sweep(380, 760, 0.14, 'square', 0.12); break;
    case 'fish': pluck(midi(84), t, 0.15, 'triangle', 0.3, sfxBus); pluck(midi(91), t + 0.06, 0.2, 'triangle', 0.3, sfxBus); break;
    case 'stomp': sweep(300, 90, 0.16, 'square', 0.25); noiseHit(t, 0.08, 0.3, 600); break;
    case 'hurt': sweep(500, 120, 0.35, 'sawtooth', 0.2); break;
    case 'life': [72, 76, 79, 84].forEach((n, i) => pluck(midi(n), t + i * 0.08, 0.25, 'triangle', 0.3, sfxBus)); break;
    case 'win': [67, 72, 76, 79, 84, 88].forEach((n, i) => pluck(midi(n), t + i * 0.1, 0.4, 'triangle', 0.3, sfxBus)); break;
    case 'lose': [72, 67, 63, 60].forEach((n, i) => pluck(midi(n), t + i * 0.15, 0.4, 'triangle', 0.3, sfxBus)); break;
    case 'buy': pluck(midi(88), t, 0.2, 'sine', 0.35, sfxBus); pluck(midi(93), t + 0.08, 0.3, 'sine', 0.35, sfxBus); break;
    case 'boost': sweep(300, 1200, 0.4, 'triangle', 0.25); break;
    case 'check': pluck(midi(79), t, 0.5, 'sine', 0.35, sfxBus); pluck(midi(86), t + 0.12, 0.6, 'sine', 0.3, sfxBus); break;
    case 'click': pluck(midi(76), t, 0.06, 'square', 0.12, sfxBus); break;
  }
}
