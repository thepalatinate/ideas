// Ambient score, synthesised live with Web Audio (no files).
// "menu": slow martial mood (drone, gendang heartbeat, gong, sparse bonang-like notes).
// "play": calmer (soft pad, sea wind, occasional plucked notes and a distant gong).
let ctx = null, master = null, verb = null, mode = null, timers = [], nodes = [], on = false;
const SCALE = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0]; // D E F# A B (pentatonic), two octaves
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

function setup() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3;
  master.connect(comp); comp.connect(ctx.destination);
  // simple reverb from a noise impulse
  verb = ctx.createConvolver(); const len = ctx.sampleRate * 3.2; const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(master);
}
const out = (node, dry = 0.6, wet = 0.5) => { const d = ctx.createGain(); d.gain.value = dry; node.connect(d); d.connect(master); const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); };

function drone(freqs, level, cutoff) {
  const g = ctx.createGain(); g.gain.value = 0; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.7;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05; const lg = ctx.createGain(); lg.gain.value = cutoff * 0.35; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  for (const fr of freqs) for (const det of [-6, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det; o.connect(f); o.start(); nodes.push(o); }
  f.connect(g); out(g, 0.5, 0.6); g.gain.linearRampToValueAtTime(level, ctx.currentTime + 6); nodes.push(lfo, g);
}
function wind(level) {
  const len = ctx.sampleRate * 4; const b = ctx.createBuffer(1, len, ctx.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.4;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); out(g, 0.6, 0.4); s.start(); g.gain.linearRampToValueAtTime(level, ctx.currentTime + 8); nodes.push(s, lfo, g);
}
function gong(level = 0.35, base = 68) {
  const t = ctx.currentTime; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 9);
  for (const [m, a] of [[1, 1], [2.02, 0.45], [2.74, 0.3], [3.9, 0.15], [5.4, 0.08]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(base * m * 1.01, t); o.frequency.exponentialRampToValueAtTime(base * m, t + 1.5);
    const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 9.2);
  }
  const lfo = ctx.createOscillator(); lfo.frequency.value = 4.2; const lg = ctx.createGain(); lg.gain.value = level * 0.25; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + 9.2);
  out(g, 0.7, 0.6);
}
function bonang(freq, level = 0.12, decay = 2.4) {
  const t = ctx.currentTime; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
  for (const [m, a] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * m; const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + decay + 0.1); }
  out(g, 0.6, 0.55);
}
function pluck(freq, level = 0.1) { // kecapi-like: bright attack, quick fall
  const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(400, t + 1.2);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.8);
  o.connect(f); f.connect(g); out(g, 0.6, 0.5); o.start(t); o.stop(t + 1.9);
}
// Serunai, played low and slow: a reed tone (sawtooth softened by a triangle), gentle body resonances, a little breath,
// slow late vibrato, gliding between notes. Phrases lean downward, like a lament.
const SERUNAI = [146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 261.63, 293.66]; // D Eb F G A Bb C D (Phrygian: dark, sorrowful)
function serunai(level = 0.06) {
  const t0 = ctx.currentTime + 0.05;
  const phrase = []; let i = Math.floor(rnd(3, 7)); const n = Math.floor(rnd(4, 6)); let t = t0;
  for (let k = 0; k < n; k++) { const last = k === n - 1; const d = last ? rnd(3.5, 5) : rnd(1.0, 2.2); phrase.push([SERUNAI[i], t, d]); t += d; i = Math.max(0, Math.min(SERUNAI.length - 1, i + pick([-2, -1, -1, -1, 1, 1]))); }
  const end = t + 0.8;
  const mk = type => { const o = ctx.createOscillator(); o.type = type; return o; };
  const reed = mk('sawtooth'), body = mk('triangle');
  const vib = ctx.createOscillator(); vib.frequency.value = 4.6; const vg = ctx.createGain(); vg.gain.value = 0; vib.connect(vg); vg.connect(reed.frequency); vg.connect(body.frequency);
  for (const o of [reed, body]) o.frequency.setValueAtTime(phrase[0][0], t0 - 0.01);
  for (const [f, st, d] of phrase) {
    for (const o of [reed, body]) o.frequency.setTargetAtTime(f, st, 0.09); // slow slide into each note
    vg.gain.setValueAtTime(0, st); vg.gain.linearRampToValueAtTime(f * 0.008, st + Math.min(1.0, d * 0.6));
  }
  const rg = ctx.createGain(); rg.gain.value = 0.55; const bg = ctx.createGain(); bg.gain.value = 0.9;
  const f1 = ctx.createBiquadFilter(); f1.type = 'peaking'; f1.frequency.value = 650; f1.Q.value = 1.1; f1.gain.value = 5;
  const f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 1500; f2.Q.value = 1.5; f2.gain.value = 2;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.5;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(level, t0 + 0.8);
  for (const [, st, d] of phrase) { g.gain.setTargetAtTime(level * rnd(0.8, 1), st, 0.2); g.gain.setTargetAtTime(level * 0.7, st + d * 0.65, 0.4); }
  g.gain.setTargetAtTime(0, end - 1.6, 0.5);
  const len = ctx.sampleRate * 2; const nb = ctx.createBuffer(1, len, ctx.sampleRate); const nd = nb.getChannelData(0); for (let k = 0; k < len; k++) nd[k] = Math.random() * 2 - 1;
  const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8; const ngain = ctx.createGain(); ngain.gain.value = 0.04;
  ns.connect(nf); nf.connect(ngain); ngain.connect(g);
  reed.connect(rg); body.connect(bg); rg.connect(f1); bg.connect(f1); f1.connect(f2); f2.connect(lp); lp.connect(g); out(g, 0.4, 0.85);
  for (const o of [reed, body, vib, ns]) { o.start(t0); o.stop(end + 0.3); }
}
// Distant birds in place of the sea: short bulbul-like chirps and, now and then, a koel's rising "ku-oo".
function voice(freqs, durs, level, pan) {
  const t0 = ctx.currentTime + 0.02; const o = ctx.createOscillator(); o.type = 'sine';
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) p.pan.value = pan;
  let t = t0;
  freqs.forEach(([f1, f2], i) => { const d = durs[i]; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + d * 0.25); g.gain.linearRampToValueAtTime(0, t + d); t += d + (i < freqs.length - 1 ? 0.06 : 0); });
  o.connect(g); if (p) { g.connect(p); out(p, 0.25, 0.8); } else out(g, 0.25, 0.8); o.start(t0); o.stop(t + 0.1);
}
function birdChirp(level = 0.018) {
  const base = rnd(2400, 3600), n = Math.floor(rnd(2, 5));
  voice(Array.from({ length: n }, () => [base * rnd(0.9, 1.05), base * rnd(1.15, 1.35)]), Array.from({ length: n }, () => rnd(0.05, 0.09)), level, rnd(-0.8, 0.8));
}
function koel(level = 0.03) { // "ku-oo", repeated and rising
  const pan = rnd(-0.6, 0.6); const base = rnd(640, 720); let delay = 0;
  for (let k = 0; k < Math.floor(rnd(2, 4)); k++) { const b = base * (1 + k * 0.06); setTimeout(() => on && voice([[b, b * 1.02], [b * 1.32, b * 1.38]], [0.16, 0.38], level, pan), delay); delay += 900; }
}
function drum(level = 0.5, pitch = 90) { // gendang
  const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(pitch * 1.8, t); o.frequency.exponentialRampToValueAtTime(pitch, t + 0.12);
  const g = ctx.createGain(); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(g); out(g, 0.8, 0.25); o.start(t); o.stop(t + 0.55);
}

function every(ms, fn, jitter = 0) { let alive = true; const loop = () => { if (!alive) return; fn(); timers.push(setTimeout(loop, ms + rnd(-jitter, jitter))); }; timers.push(setTimeout(loop, rnd(200, 1200))); return () => { alive = false; }; }
function clear() {
  timers.forEach(clearTimeout); timers = [];
  const t = ctx.currentTime;
  for (const n of nodes) { if (n.gain) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + 2.5); } else if (n.stop) { try { n.stop(t + 2.6); } catch {} } }
  nodes = [];
}
function start(m) {
  clear();
  if (m === 'menu') {
    drone([73.42, 110.0], 0.05, 520);
    // no drums, gong or sea: a slow drone, distant birds, a lone serunai and a few soft bonang notes
    every(6500, () => { if (Math.random() < 0.6) birdChirp(); }, 3000);
    every(28000, () => koel(), 8000);
    every(20000, () => serunai(0.06), 4000);
    every(3400, () => { if (Math.random() < 0.25) bonang(pick(SCALE.slice(2, 8)), 0.05, 3); }, 900);
  } else {
    drone([73.42, 110.0, 146.83], 0.032, 380);
    every(8000, () => { if (Math.random() < 0.5) birdChirp(0.014); }, 4000);
    every(40000, () => koel(0.022), 12000);
    every(4200, () => { const n = Math.floor(rnd(1, 4)); let i = Math.floor(rnd(0, SCALE.length - 3)); for (let k = 0; k < n; k++) setTimeout(() => pluck(SCALE[Math.min(SCALE.length - 1, i + k)], 0.07), k * 260); }, 1800);
    every(23000, () => gong(0.18, 58), 6000);
  }
}

export function setMode(m) { mode = m; if (on && ctx) start(m); }
export function isOn() { return on; }
export function toggle() { return on ? stop() : play(); }
// iPhones mute Web Audio when the ring/silent switch is on. A silent looping <audio> element (or the newer
// audioSession API) moves the page to the "playback" channel, which plays like a video does.
let unlockEl = null;
function unlockIOS() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  try {
    if (!unlockEl) {
      const sr = 8000, n = 800, b = new ArrayBuffer(44 + n * 2), v = new DataView(b); const w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      unlockEl = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); unlockEl.loop = true; unlockEl.setAttribute('playsinline', ''); unlockEl.volume = 0.01;
    }
    unlockEl.play().catch(() => {});
  } catch {}
}
export function play() {
  setup(); unlockIOS(); ctx.resume(); on = true; try { localStorage.setItem('wotgc-sound', '1'); } catch {}
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2);
  start(mode || 'menu'); return true;
}
export function stop() {
  on = false; try { unlockEl?.pause(); } catch {} try { localStorage.setItem('wotgc-sound', '0'); } catch {}
  if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); setTimeout(() => { if (!on) clear(); }, 1100); }
  return false;
}
// The browser only allows sound after the player interacts; start on the first click unless they turned it off before.
export function armAutostart(onChange) {
  let pref = '1'; try { pref = localStorage.getItem('wotgc-sound') ?? '1'; } catch {}
  if (pref !== '1') return;
  const EV = ['pointerdown', 'touchend', 'click', 'keydown'];
  const go = e => {
    if (e.target?.closest?.('#btn-sound, #btn-sound2')) return; // the sound button handles itself
    EV.forEach(t => window.removeEventListener(t, go, true));
    if (!on) { play(); onChange?.(); }
  };
  EV.forEach(t => window.addEventListener(t, go, true));
}
// Some browsers (Safari especially) start or re-suspend the audio until a real tap; resume on any later tap,
// and when the tab comes back into view.
if (typeof window !== 'undefined') {
  ['touchend', 'click', 'keydown'].forEach(t => window.addEventListener(t, () => { if (on && ctx && ctx.state !== 'running') { unlockIOS(); ctx.resume(); } }, true));
  document.addEventListener('visibilitychange', () => { if (on && ctx && document.visibilityState === 'visible') ctx.resume(); });
}

// Battle effects: rattling dice, a drum for hits, a gong for the result. Silent when sound is off.
export function sfx(kind, n = 1) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  if (kind === 'dice') {
    for (let k = 0; k < Math.min(10, 3 + n * 2); k++) {
      const len = Math.floor(ctx.sampleRate * 0.03); const b = ctx.createBuffer(1, len, ctx.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(1800, 3400); f.Q.value = 2.5;
      const g = ctx.createGain(); g.gain.value = rnd(0.25, 0.5); s.connect(f); f.connect(g); out(g, 0.9, 0.15); s.start(t + k * rnd(0.04, 0.07));
    }
  } else if (kind === 'hit') {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); o.connect(g); out(g, 0.8, 0.3); o.start(t); o.stop(t + 0.45);
  } else if (kind === 'win') gong(0.45, 82);
  else if (kind === 'lose') gong(0.4, 52);
}
