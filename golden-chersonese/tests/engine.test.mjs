// Headless smoke test: play many complete all-bot games and check invariants.
// Run: node tests/engine.test.mjs
import { Game } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { FACTION_ORDER, PENINSULA_FACTIONS, GOODS } from '../js/data.js';

function playGame(seed, n) {
  const pool = n === 4 ? (seed % 2 ? ['Acheh', 'Siak', ...PENINSULA_FACTIONS.slice(seed % 3, seed % 3 + 2)] : PENINSULA_FACTIONS) : PENINSULA_FACTIONS.slice(0, n);
  const g = new Game({ seed, seats: pool.slice(0, n).map(f => ({ faction: f, bot: true })) });
  let guard = 0;
  while (g.phase !== 'over') {
    if (++guard > 5000) throw new Error('game did not finish');
    if (g.phase === 'setup' || g.phase === 'end') { g.startRound(); continue; }
    if (g.decisions.length) { const d = g.decisions[0]; g.resolveDecision(g.botDecision(d)); continue; }
    if (g.phase === 'mandat') botTurn(g);
    for (const p of g.players) {
      if (p.ring < 0) throw new Error(`negative Ringgit for ${p.name} in round ${g.round}`);
      for (const k of GOODS) if (p.goods[k] < 0) throw new Error(`negative ${k} for ${p.name}`);
      for (const j of p.jaj) if (g.owner[j] !== p.idx) throw new Error(`ownership mismatch ${j}`);
    }
  }
  return g;
}

let games = 0; const wins = {}; const seen = {};
for (const n of [2, 3, 4]) for (let s = 1; s <= 40; s++) {
  const g = playGame(s * 7 + n, n); games++;
  for (const w of g.winner) wins[g.players[w].faction] = (wins[g.players[w].faction] || 0) + 1;
  for (const p of g.players) seen[p.faction] = (seen[p.faction] || 0) + 1;
}
console.log(`OK: ${games} complete games without errors.`);
console.log('Win share by faction:', Object.fromEntries(Object.keys(seen).map(f => [f, ((wins[f] || 0) / seen[f]).toFixed(2)])));
const g = playGame(99, 4);
console.log('Sample final scores:', g.scores().map(s => `${s.faction} ${s.daulat}`).join(', '));
console.log('Last log lines:'); g.log.slice(-5).forEach(l => console.log('  ' + l.text));
