// The score: one slow, sorrowful tune in D, played live with Web Audio (no files).
// Warm pads, a plucked gambus, a bamboo flute and a low reed, with a distant gong. No drums.
// makeMusic(ctx, dest) -> { start(mood), stop() }; moods: menu, play, battle.
const hz = m => 440 * Math.pow(2, (m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
const CHORDS = [[50, 57, 62, 65], [46, 53, 62, 65], [43, 55, 58, 62], [45, 52, 57, 62], [50, 57, 62, 65], [41, 53, 57, 60], [39, 51, 55, 58], [50, 57, 62, 69]];
// the tune, one line for each bar of 8 beats: [note, beats], 0 is a rest
const TUNE = [
  [[0, 1], [69, 3], [70, .5], [69, .5], [67, 1], [65, 2]],
  [[67, 1], [65, 1], [62, 4], [0, 2]],
  [[0, 1], [62, 1], [67, 2], [69, 1], [70, 2], [69, 1]],
  [[67, .5], [69, 5.5], [0, 2]],
  [[74, 3], [72, 1], [69, 2], [67, 1], [65, 1]],
  [[69, 1], [67, 1], [65, 3], [0, 3]],
  [[63, 2], [65, 1], [67, 2], [65, 1], [63, 2]],
  [[62, 6], [0, 2]],
];
// what plays in each pass of eight bars
const MOODS = {
  menu: { beat: .92, pad: .050, pluck: .15, busy: .62, gong: .13, form: ['flute', 'open', 'reed', 'open'] },
  play: { beat: 1.05, pad: .040, pluck: .11, busy: .45, gong: .08, form: ['flute', 'open', 'open', 'reed', 'open', 'open'] },
  battle: { beat: .84, pad: .048, pluck: .13, busy: .70, gong: .15, form: ['reed', 'open', 'flute', 'open'] },
};
const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 2, 1];

export function makeMusic(ctx, dest) {
  const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(dest);
  const verb = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 3.6), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 0; for (let i = 0; i < n; i++) { const k = i / n; s += ((Math.random() * 2 - 1) - s) * (.75 - .6 * k); d[i] = s * Math.pow(1 - k, 2.8); } }
  verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .9; verb.connect(vg); vg.connect(bus);
  const strings = {}, noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const out = (node, dry, wet, pan = 0) => { let o = node; if (pan && ctx.createStereoPanner) { o = ctx.createStereoPanner(); o.pan.value = pan; node.connect(o); } for (const [k, to] of [[dry, bus], [wet, verb]]) { const g = ctx.createGain(); g.gain.value = k; o.connect(g); g.connect(to); } };

  function pad(notes, t, d, level) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = .3; f.frequency.setValueAtTime(480, t); f.frequency.linearRampToValueAtTime(980, t + d * .5); f.frequency.linearRampToValueAtTime(480, t + d + 3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 3); g.gain.setValueAtTime(level, t + d); g.gain.linearRampToValueAtTime(0, t + d + 3.2);
    notes.forEach((m, i) => { for (const [type, cents, a] of [['sawtooth', -5, .32], ['sawtooth', 6, .32], ['triangle', 0, .8]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = hz(m); o.detune.value = cents; v.gain.value = a * (i ? 1 : .8); o.connect(v); v.connect(f); o.start(t); o.stop(t + d + 3.4); } });
    f.connect(g); out(g, .55, .5);
  }
  function string(m) { // a plucked gut string, worked out once for each note
    if (strings[m]) return strings[m]; const sr = ctx.sampleRate, L = Math.floor(sr * 3), b = ctx.createBuffer(1, L, sr), d = b.getChannelData(0), P = sr / hz(m) - .5, N = Math.floor(P), fr = P - N, ring = new Float32Array(N + 2); let s = 0;
    for (let i = 0; i < ring.length; i++) { s += ((Math.random() * 2 - 1) - s) * .42; ring[i] = s; } const keep = Math.pow(.001, 1 / (hz(m) * 2.6)); let p = 0, peak = 0;
    for (let i = 0; i < L; i++) { const a = ring[p % ring.length], q = ring[(p + 1) % ring.length], r = ring[(p + 2) % ring.length], x = a * (1 - fr) + q * fr, y = q * (1 - fr) + r * fr; d[i] = x; peak = Math.max(peak, Math.abs(x)); ring[p % ring.length] = (x + y) * .5 * keep; p++; }
    for (let i = 0; i < L; i++) d[i] *= Math.min(1, (L - i) / (sr * .4)) / (peak || 1); return strings[m] = b;
  }
  function pluck(m, t, level, pan) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = string(m); if (s.detune) s.detune.value = -6; f.type = 'lowpass'; f.frequency.value = 2300; g.gain.value = level; s.connect(f); f.connect(g); out(g, .7, .4, pan); s.start(t); }
  function gong(t, level, m) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .05); g.gain.exponentialRampToValueAtTime(.0006, t + 9);
    for (const [k, a] of [[1, 1], [2.02, .5], [2.74, .28], [3.9, .10]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = hz(m) * k; v.gain.value = a; o.connect(v); v.connect(g); o.start(t); o.stop(t + 9.2); } out(g, .6, .6);
  }
  // one bar of the tune on the flute, or an octave lower on the reed
  function sing(bar, t, beat, reed, level) {
    let at = t; const phrases = []; let cur = null; for (const [m, b] of bar) { if (!m) cur = null; else { if (!cur) phrases.push(cur = []); cur.push([hz(m - (reed ? 12 : 0)), at, b * beat]); } at += b * beat; }
    for (const p of phrases) {
      const t0 = p[0][1] + rnd(0, .05), end = p[p.length - 1][1] + p[p.length - 1][2], g = ctx.createGain(), f = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vd = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.setValueAtTime(0, t0); vib.frequency.value = reed ? 4.4 : 4.9; vib.connect(vd); vd.gain.value = 0; vib.start(t0); vib.stop(end + .9);
      f.type = 'lowpass'; f.frequency.value = reed ? 1050 : 2400; f.Q.value = .4;
      const voices = (reed ? [['sawtooth', 1, .34], ['triangle', 1, .9]] : [['sine', 1, 1], ['sine', 2, .16], ['triangle', 1, .22]]).map(([type, k, a]) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; v.gain.value = a; vd.connect(o.detune); o.connect(v); v.connect(f); o.start(t0); o.stop(end + .9); return [o, k]; });
      const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); ns.buffer = noise; ns.loop = true; nf.type = 'bandpass'; nf.Q.value = 3; ng.gain.value = reed ? .02 : .05; ns.connect(nf); nf.connect(ng); ng.connect(f); ns.start(t0); ns.stop(end + .9);
      p.forEach(([h, s, d], i) => {
        const S = i ? s : t0; for (const [o, k] of voices) { if (!i) { o.frequency.setValueAtTime(h * k * .955, S); o.frequency.setTargetAtTime(h * k, S, .07); } else { if (d > beat * 1.5) { o.frequency.setTargetAtTime(h * k * 1.06, S - .05, .02); o.frequency.setTargetAtTime(h * k, S + .07, .03); } else o.frequency.setTargetAtTime(h * k, S - .03, .045); } }
        nf.frequency.setTargetAtTime(h * 2, S, .05); vd.gain.setTargetAtTime(0, S, .05); if (d > beat) vd.gain.setTargetAtTime(reed ? 13 : 17, S + d * .35, .35);
        g.gain.setTargetAtTime(level * rnd(.82, 1), S, i ? .10 : .16); if (d > beat * 1.5) g.gain.setTargetAtTime(level * .62, S + d * .6, .5);
      });
      g.gain.setTargetAtTime(0, end - .15, .22); f.connect(g); out(g, .38, .62, reed ? -.18 : .15);
    }
  }
  function bar(k, t, M) {
    const c = CHORDS[(k + 8) % 8], len = M.beat * 8, what = k < 0 ? 'open' : M.form[Math.floor(k / 8) % M.form.length]; // two bars of introduction first
    pad(c, t, len, M.pad); if (k % 4 === 0) gong(t, M.gong, k % 8 ? 33 : 38);
    PATTERN.forEach((i, j) => { const strong = j % 8 === 0; if (!strong && Math.random() > M.busy * (what === 'open' ? 1 : .75)) return; const up = i === 3 && Math.random() < .3 ? 12 : 0; pluck(c[i] + (c[i] < 46 ? 12 : 0) + up, t + (j / 2) * M.beat + rnd(0, .035), M.pluck * (strong ? 1 : rnd(.5, .85)), rnd(-.3, .3)); });
    if (what !== 'open') sing(TUNE[k % 8], t, M.beat, what === 'reed', what === 'reed' ? .15 : .16); return len;
  }
  let timer = null, k = -2, next = 0;
  return {
    bus, bar: (i, t, mood) => bar(i, t, MOODS[mood]),
    start(mood) { clearTimeout(timer); const M = MOODS[mood], t = ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(1.7, t + 3); next = Math.max(next, t + .15); if (k > 0) k = Math.ceil(k / 8) * 8; const loop = () => { if (ctx.currentTime > next) next = ctx.currentTime + .15; while (next - ctx.currentTime < 4) next += bar(k++, next, M); timer = setTimeout(loop, 700); }; loop(); },
    stop(fade = 1.5) { clearTimeout(timer); timer = null; const t = ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + fade); },
  };
}
