// AI fairness: stances at Sultan level, and the difficulty ladder. Run: node tests/ai.test.mjs [games]
import { Game } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { PENINSULA_FACTIONS } from '../js/data.js';
const N = +(process.argv[2] || 60);
function play(seed, seats) {
  const g = new Game({ seed, seats });
  let guard = 0;
  while (g.phase !== 'over') {
    if (++guard > 6000) throw new Error('stuck');
    if (g.phase === 'setup' || g.phase === 'end') { g.startRound(); continue; }
    if (g.decisions.length) { g.resolveDecision(g.botDecision(g.decisions[0])); continue; }
    botTurn(g);
  }
  return g;
}
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let s = 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const share = (rows, key) => { const w = {}, n = {}; for (const [k, won] of rows) { n[k] = (n[k] || 0) + 1; if (won) w[k] = (w[k] || 0) + 1; } return Object.fromEntries(Object.keys(n).map(k => [k, `${Math.round(100 * (w[k] || 0) / n[k])}% of ${n[k]}`])); };
const t0 = Date.now();
// 1) stances: 3-player Peninsula games, one seat per stance, factions shuffled
let rows = [];
for (let i = 0; i < N; i++) {
  const fac = shuffle(PENINSULA_FACTIONS, r).slice(0, 3); const st = shuffle(['builder', 'conqueror', 'merchant'], r);
  const g = play(1000 + i, fac.map((f, k) => ({ faction: f, bot: true, ai: { diff: 'normal', stance: st[k] } })));
  g.players.forEach((p, k) => rows.push([st[k], g.winner.includes(k)]));
}
console.log('Stances at Sultan (3 players, fair share 33%):', share(rows));
// 2) ladder: one easy or hard seat against Sultans, 3 players
for (const diff of ['easy', 'hard']) {
  rows = []; const M = diff === 'hard' ? Math.max(12, Math.round(N / 3)) : N;
  for (let i = 0; i < M; i++) {
    const fac = shuffle(PENINSULA_FACTIONS, r).slice(0, 3); const seat = i % 3;
    const g = play(5000 + i, fac.map((f, k) => ({ faction: f, bot: true, ai: { diff: k === seat ? diff : 'normal' } })));
    rows.push([diff, g.winner.includes(seat)]);
  }
  console.log(`${diff} seat vs two Sultans (even share 33%):`, share(rows));
}
console.log(`time ${((Date.now() - t0) / 1000).toFixed(0)} s`);
// 3) do the stances play differently? average end-of-game footprint per stance
const st = {}; const add = (k, f, v) => { st[k] ||= {}; st[k][f] = (st[k][f] || 0) + v; };
for (let i = 0; i < 60; i++) {
  const fac = shuffle(PENINSULA_FACTIONS, r).slice(0, 3); const sts = shuffle(['builder', 'conqueror', 'merchant'], r);
  const g = play(9000 + i, fac.map((f, k) => ({ faction: f, bot: true, ai: { diff: 'normal', stance: sts[k] } })));
  g.players.forEach((p, k) => { const s = sts[k]; add(s, 'games', 1); add(s, 'Jajahan', p.jaj.length); add(s, 'Laskar', p.laskar.length);
    add(s, 'trade tiers', Object.values(p.trade).reduce((a, b) => a + b, 0)); add(s, 'buildings', p.jaj.filter(j => g.build[j]).length + p.uniques.length);
    add(s, 'war Daulat', p.src.War || 0); });
}
console.log('Average footprint at game end:');
for (const [k, v] of Object.entries(st)) console.log(' ', k.padEnd(10), Object.entries(v).filter(([f]) => f !== 'games').map(([f, x]) => `${f} ${(x / v.games).toFixed(1)}`).join(' · '));
