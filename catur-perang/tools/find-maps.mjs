// Finds fair maps: computer armies fight over each candidate, and it stays only if both ends win about equally often.
// Run: node tools/find-maps.mjs 150   (maps per kind of land; takes a while). Writes js/maps.js. Add the word grand for 30-wide maps.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { writeFileSync } from 'node:fs'; import { cpus } from 'node:os';
import { Game, FACTIONS, makeMap, setBoard, BIG } from '../js/engine.js'; import { turn } from '../js/bot.js';
const GRANDS = process.argv[3] === 'grand' || workerData?.grand; if (GRANDS) setBoard(BIG);
const fs = Object.keys(FACTIONS), LANDS = ['lembah', 'bukit', 'rimba', 'paya'], GATES = GRANDS ? { 10: [3, 7], 20: [7, 13], 30: [12, 18] } : { 12: [3, 9], 24: [8, 16], 48: [19, 29], 80: [34, 46] };
export function battle(map, k) { const g = new Game({ map, seed: k * 7919 + map.seed, factions: [fs[k % 6], fs[(k + 1 + (k / 6 | 0) % 5) % 6]] }); while (!g.over) turn(g, 'sultan', k + 1); return !g.over || g.over.winner === null ? .5 : g.over.winner === 0 ? 1 : 0; }
if (isMainThread) {
  const N = +process.argv[2] || 150, C = cpus().length, out = Object.fromEntries(LANDS.map(l => [l, []])); let tried = 0; const { MAPS, GRAND } = await import('../js/maps.js'); const save = () => writeFileSync(new URL('../js/maps.js', import.meta.url), `// Map seeds that passed tools/find-maps.mjs, where computer armies fight over each map. MAPS: both ends won 42-58% of 80 battles. GRAND (30 wide): 40-60% of 30.\nexport const MAPS = ${JSON.stringify(GRANDS ? MAPS : out)};\nexport const GRAND = ${JSON.stringify(GRANDS ? out : GRAND)};\n`);
  await Promise.all([...Array(C).keys()].map(k => new Promise(done => { const w = new Worker(new URL(import.meta.url), { workerData: { k, C, N, grand: GRANDS } }); w.on('message', m => { tried++; if (m.ok && out[m.land].length < N) { out[m.land].push(m.seed); } if (LANDS.every(l => out[l].length >= N)) w.postMessage('stop'); w.postMessage(LANDS.find(l => out[l].length < N) ? LANDS.map(l => out[l].length) : 'stop'); if (tried % 50 === 0) { save(); console.log(tried, LANDS.map(l => out[l].length).join(' ')); } }); w.on('exit', done); })));
  save(); console.log('done', tried, LANDS.map(l => out[l].length).join(' '));
} else {
  const { k, C, N } = workerData; let have = [0, 0, 0, 0], seed = k + 1;
  const next = () => { const i = have.indexOf(Math.min(...have)), land = LANDS[i], map = makeMap(land, seed); let w = 0, n = 0, ok = true; while (ok && n < (GRANDS ? 30 : 80)) { w += battle(map, n++); const g = GATES[n]; if (g && (w < g[0] || w > g[1])) ok = false; } parentPort.postMessage({ land, seed, ok }); seed += C; };
  parentPort.on('message', m => { if (m === 'stop') process.exit(); have = m; next(); }); next();
}
