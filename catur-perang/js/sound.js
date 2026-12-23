// Small synthesised effects; no files to load.
let ctx, on = true; try { on = localStorage.getItem('catur-sound') !== '0'; } catch {}
export const isOn = () => on;
export function toggle() { on = !on; try { localStorage.setItem('catur-sound', on ? '1' : '0'); } catch {} return on; }
export function play(k) {
  if (!on) return; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { return; }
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
