// The score (music.js) and small synthesised effects; no files to load.
import { makeMusic } from './music.js';
let ctx, music, on = true, mood = 'menu', quiet = null; try { on = localStorage.getItem('catur-meja-bunyi') !== '0'; } catch {}
export const isOn = () => on;
function wake() { // browsers allow sound only after a tap; the silent clip lets iPhones play with the mute switch on
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!quiet) { const n = 800, v = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); quiet = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }))); quiet.loop = true; quiet.volume = .01; }
  quiet.play().catch(() => {}); if (!music) { const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; c.connect(ctx.destination); music = makeMusic(ctx, c); music.start(mood); }
}
export function setMood(m) { if (m === mood) return; mood = m; if (on && music) music.start(m); }
export function toggle() { on = !on; try { localStorage.setItem('catur-meja-bunyi', on ? '1' : '0'); } catch {} try { if (on) { const had = music; wake(); if (had) music.start(mood); } else { music?.stop(); quiet?.pause(); } } catch {} return on; }
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, k => { if (on && !k.target?.closest?.('#b-sound') && (!music || ctx.state !== 'running')) try { wake(); } catch {} }, true);
document.addEventListener('visibilitychange', () => { if (!music || !on) return; if (document.hidden) { ctx.suspend(); quiet?.pause(); } else { ctx.resume(); quiet?.play().catch(() => {}); } });
export function play(k) {
  if (!on || !ctx) return;
  const t = ctx.currentTime, out = (n, g0, d) => { const g = ctx.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); n.connect(g); g.connect(ctx.destination); };
  const noise = (d, f, q, g0, at = 0) => { const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ctx.createBufferSource(); s.buffer = b; const w = ctx.createBiquadFilter(); w.type = q ? 'bandpass' : 'lowpass'; w.frequency.value = f; if (q) w.Q.value = q; const g = ctx.createGain(); g.gain.value = g0; s.connect(w); w.connect(g); g.connect(ctx.destination); s.start(t + at); };
  const tone = (f0, f1, d, g0, type = 'sine') => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); out(o, g0, d); o.start(t); o.stop(t + d); };
  if (k === 'dice') for (let i = 0; i < 7; i++) noise(.03, 1800 + Math.random() * 1500, 2.5, .35, i * .06);
  if (k === 'step') noise(.06, 420, 1, .22);
  if (k === 'hit') { tone(150, 55, .28, .45); noise(.08, 2400, 1.5, .25); }
  if (k === 'miss') noise(.12, 900, 1, .12);
  if (k === 'arrow') noise(.20, 2600, 3, .22);
  if (k === 'gun') { noise(.55, 260, 0, 1.0); tone(90, 34, .5, .55); }
  if (k === 'win') [98, 148, 196, 270].forEach((f, i) => tone(f, f * .995, 3 - i * .4, .16)); if (k === 'lose') [73, 104, 139].forEach((f, i) => tone(f, f * .98, 3 - i * .4, .18));
}
