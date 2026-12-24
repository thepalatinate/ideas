import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, makeMap, pickMap, LANDS, W, H, at, FACTIONS, chance, near4, dist, POINTS, costOf, limitOf, legal, standard, muster, rng } from '../js/engine.js'; import { setBoard, BIG, SMALL } from '../js/engine.js'; import { SCENARIOS, stage } from '../js/scenarios.js'; import { choose, play, turn } from '../js/bot.js';
const names = Object.keys(FACTIONS);
test('land is fair, varied and always passable for cannon and horse', () => {
  for (const land in LANDS) for (let s = 1; s < 60; s++) { const m = s % 2 ? makeMap(land, s) : pickMap(land, rng(s)), g = m.g; assert.equal(g.length, W * H); assert.ok(m.vs.length >= 3 && m.vs.every(i => g[i] === 'kampung')); assert.equal(g.filter(t => t === 'kampung').length, m.vs.length); for (let x = 0; x < W * 2; x++) assert.ok(g[x] === 'padang' && g[g.length - 1 - x] === 'padang');
    const seen = new Set([m.vs[0]]), q = [m.vs[0]]; while (q.length) for (const n of near4(q.pop())) if (!seen.has(n) && !['hutan', 'paya', 'sungai'].includes(g[n])) { seen.add(n); q.push(n); } assert.ok([...Array(W).keys()].some(x => seen.has(at(x, H - 1)) || seen.has(at(x, H - 2))), land + s); assert.ok([...Array(W).keys()].some(x => seen.has(at(x, 1)))); }
  const vs = new Set([...Array(60).keys()].map(s => makeMap('rawak', s + 1).vs[0])); assert.ok(vs.size > 12);
});
test('everyone moves, then everyone attacks', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), v: at(8, 5) }, factions: ['Acheh', 'Siak'] }), [a, b] = g.army(0).filter(u => u.t === 'perajurit'), e = g.army(1).find(u => u.t === 'gajah'); assert.equal(g.left, 14); a.i = at(3, 7); b.i = at(6, 6); e.i = at(4, 5);
  assert.ok(g.move(a, at(3, 6))); assert.equal(g.attack(a, e), null); assert.ok(g.move(b, at(5, 5))); assert.equal(g.move(b, at(5, 6)), null); g.toArms(); assert.ok(!a.done && !b.done); assert.equal(g.move(a, at(2, 6)), null);
  assert.ok(g.odds(a, a.i, e).why.includes('Flank +1')); assert.ok(g.attack(a, e)); assert.equal(g.attack(a, e), null); g.endTurn(); assert.equal(g.side, 1); assert.equal(g.phase, 'move');
});
test('line and flank bonuses', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), v: at(8, 9) }, factions: ['Acheh', 'Siak'] }), [a, b] = g.army(0).filter(u => u.t === 'perajurit'), h = g.army(0).find(u => u.t === 'berkuda'), e = g.army(1).find(u => u.t === 'gajah'); g.units = [a, b, h, e];
  e.i = at(4, 5); a.i = at(4, 6); b.i = at(0, 9); h.i = at(8, 9); assert.deepEqual(g.odds(a, a.i, e).why, []); b.i = at(3, 6); assert.deepEqual(g.odds(a, a.i, e).why, ['Flank +1', 'Line +1']); assert.ok(g.odds(e, e.i, a).whyD.includes('Tombak +1'));
  b.i = at(4, 7); assert.deepEqual(g.odds(a, a.i, e).why, []); h.i = at(4, 4); assert.deepEqual(g.odds(a, a.i, e).why, ['Both sides +2']);
});
test('units can be placed anywhere in the first two rows, and nowhere else', () => { const g = new Game({ land: 'rawak', seed: 2 }), u = g.army(0)[0], v = g.army(0)[1], old = u.i, free = g.camp(0).find(i => !g.unitAt(i)); assert.ok(g.place(u, free)); assert.equal(u.i, free); assert.ok(g.place(u, v.i)); assert.equal(v.i, free); assert.ok(!g.place(u, at(4, 8))); assert.ok(!g.place(u, at(4, 0))); });
test('the king falls, or surrenders when he is alone', () => { for (const lone of [0, 1]) { const g = new Game({ land: 'rawak', seed: 2 }); g.units = g.units.filter(u => u.s === 0 || (lone ? u.t === 'raja' : u.t !== 'raja')); g.check(); assert.equal(g.over.winner, 0); assert.equal(g.over.how, lone ? 'alone' : 'raja'); } });
test('armies keep to the points and faction limits', () => {
  for (const f of names) { assert.ok(legal(f, standard(f)), f); for (let s = 1; s < 80; s++) { const a = muster(f, makeMap('rawak', s), rng(s)); assert.ok(legal(f, a)); assert.ok(costOf(a) <= POINTS); const g = new Game({ seed: s, factions: [f, names.find(n => n !== f)], armies: [a, null] }), me = g.army(0); assert.equal(me.length, 1 + Object.values(a).reduce((x, y) => x + y)); assert.equal(new Set(me.map(u => u.i)).size, me.length); assert.ok(me.every(u => u.i >= W * 9)); } }
  assert.equal(limitOf('Ligor', 'gajah'), 2); assert.equal(limitOf('Feringgi', 'gajah'), 0); assert.equal(limitOf('Feringgi', 'meriam'), 3); assert.ok(!legal('Siak', { gajah: 2 })); assert.ok(!legal('Siak', { perajurit: 6, pemanah: 3, berkuda: 3, hulubalang: 3 })); assert.ok(!legal('Siak', { kerahan: 4 }));
});
test('a horseman charges a target 2 squares away, not one beside him', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), v: at(8, 5) }, factions: ['Acheh', 'Siak'] }), u = g.units.find(k => k.s === 0 && k.t === 'berkuda'), e = g.units.find(k => k.s === 1 && k.t === 'pemanah'); g.units = [u, e]; u.i = u.home = at(0, 5); e.i = at(2, 5);
  assert.ok(g.odds(u, at(1, 5), e, 1).why.includes('Charge +2')); e.i = at(1, 6); assert.ok(!g.odds(u, at(1, 5), e, 1).why.includes('Charge +2'));
});
test('odds match the dice', () => { const c = chance(2, 4, 2); assert.ok(Math.abs(c.kill - .25) < 1e-9); assert.ok(Math.abs(chance(3, 5, 1).kill - (1 - (2 / 3) ** 3)) < 1e-9); });
test('whole games finish, survive saving, and never break the board', () => {
  for (let n = 0; n < 24; n++) { let g = new Game({ land: Object.keys(LANDS)[n % 5], seed: n + 1, factions: [names[n % 6], names[(n + 1 + n % 5) % 6]] }); let k = 0;
    while (!g.over && k++ < 2000) { const o = choose(g, n % 2 ? 'sultan' : 'muda', n); if (o) play(g, o); else if (g.phase === 'move') g.toArms(); else g.endTurn(); if (k % 9 === 0) g = new Game({ state: JSON.parse(JSON.stringify(g.save())) }); const at = g.units.map(u => u.i); assert.equal(new Set(at).size, at.length); assert.ok(g.units.every(u => u.hp > 0)); } assert.ok(g.over); }
});
test('the loser of a fight falls back, holds on a friend, or is lost if trapped', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), vs: [at(11, 9)] }, factions: ['Acheh', 'Siak'] }), u = g.army(0).find(k => k.t === 'hulubalang'), e = g.army(1).find(k => k.t === 'berkuda'), f = g.army(1).find(k => k.t === 'perajurit'); g.units = [u, e, f]; u.i = at(5, 6); e.i = at(5, 5); f.i = at(0, 0);
  assert.equal(g.fallBack(e, u.i), at(5, 4)); for (const x of [4, 5, 6]) g.map.g[at(x, 4)] = 'sungai'; assert.equal(g.fallBack(e, u.i), null); f.i = at(5, 4); assert.equal(g.fallBack(e, u.i), 'hold'); f.i = at(0, 0);
  g.phase = 'fight'; let k = 0; g.rand = () => k++ < 3 ? .99 : 0; g.army(0)[0].done = false; g.units.push({ id: 90, s: 0, t: 'raja', i: at(0, 10), hp: 3 }, { id: 91, s: 1, t: 'raja', i: at(11, 0), hp: 3 }); e.hp = 9; const r = g.attack(u, e); assert.equal(r.trapped, e.id); assert.ok(r.eDead);
});
test('either side can win the opening roll; a round is one turn each', () => { const g = new Game({ land: 'rawak', seed: 4 }); g.begin(1); assert.equal(g.side, 1); assert.equal(g.left, g.army(1).length); g.endTurn(); assert.equal(g.round, 1); assert.equal(g.side, 0); g.endTurn(); assert.equal(g.round, 2); });
test('online: real states pass the check and tampered ones do not', async () => {
  const N = await import('../js/net.js'), g = new Game({ land: 'rawak', seed: 9, factions: ['Siak', 'Ligor'] }), s = g.save(); assert.deepEqual(new Game({ state: N.readState(s) }).units.map(u => u.i), g.units.map(u => u.i));
  for (const bad of [{ f: ['<img src=x onerror=alert(1)>', 'Siak'] }, { f: ['constructor', 'Siak'] }, { round: '<b>' }, { units: [{ ...s.units[0], t: '__proto__' }] }, { units: [s.units[0], s.units[0]] }, { map: { ...s.map, g: ['x'] } }]) assert.equal(N.readState({ ...s, ...bad }), null);
  assert.equal(N.okArmy('Siak', { gajah: 9 }), false); assert.equal(N.okArmy('Siak', { perajurit: 6 }), true); assert.equal(N.cleanCode('ab-c123'), 'ABC123');
});
test('a horseman who wins a charge may ride away, but never to beside an enemy', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), vs: [at(11, 9)] }, factions: ['Acheh', 'Siak'] }), h = g.army(0).find(k => k.t === 'berkuda'), e = g.army(1).find(k => k.t === 'pemanah'), x = g.army(1).find(k => k.t === 'perajurit'), kings = g.units.filter(k => k.t === 'raja'); g.units = [h, e, x, ...kings]; kings[0].i = at(0, 10); kings[1].i = at(11, 0); h.i = h.home = at(5, 8); e.i = at(5, 5); x.i = at(8, 6);
  assert.ok(g.move(h, at(5, 6))); g.toArms(); g.rand = () => .99; e.hp = 3; let k = 0; g.rand = () => k++ < 5 ? .99 : 0; const r = g.attack(h, e); assert.ok(r.ride && r.eDead); const to = g.rides(h); assert.ok(to.includes(at(5, 8)) && !to.includes(at(7, 6)) && !to.includes(at(5, 9)));
  assert.equal(g.ride(h, at(7, 6)), null); assert.ok(g.ride(h, at(5, 8)).path); assert.equal(h.i, at(5, 8)); assert.equal(g.ride(h, at(5, 7)), null);
});
test('Kerahan: full dice after moving, hard to shoot, no line', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), vs: [at(11, 9)] }, factions: ['Acheh', 'Siak'], armies: [{ kerahan: 2, perajurit: 2 }, { pemanah: 1, perajurit: 2 }] }), [k, k2] = g.army(0).filter(u => u.t === 'kerahan'), e = g.army(1).find(u => u.t === 'pemanah'); g.units = [k, k2, e]; k.i = at(4, 6); k2.i = at(5, 6); e.i = at(4, 4);
  assert.ok(!g.inLine(k)); assert.deepEqual([g.odds(k, k.i, e, 2).a, g.odds(k, k.i, e, 2).needA], [1, 4]); assert.equal(g.odds(e, e.i, k).needA, 5);
});
test('grand battle: 30 wide, 90 points, doubled limits, and it finishes', () => {
  setBoard(BIG); assert.equal(limitOf('Ligor', 'gajah'), 4); assert.equal(POINTS, 90); for (const f of names) assert.ok(legal(f, standard(f)), f); const m = pickMap('rawak', rng(3)); assert.equal(m.g.length, 330); const g = new Game({ map: m, seed: 3, factions: ['Siak', 'Ligor'], armies: [muster('Siak', m, rng(1)), null] }); assert.equal(new Set(g.units.map(u => u.i)).size, g.units.length);
  const h = new Game({ state: JSON.parse(JSON.stringify(g.save())) }); assert.equal(W, 30); while (!h.over) turn(h, 'muda', 2); assert.ok(h.over); setBoard(SMALL);
});
test('scenarios start legally, finish, and keep to their own rules', () => {
  for (const sc of SCENARIOS) { const st = stage(sc), g = new Game({ ...st, seed: 5 }); assert.equal(st.map.g.length, 132); assert.equal(g.units.filter(u => u.t === 'raja').length, 2); for (const u of g.units) assert.ok(g.stepCost(u, u.i, u.i) < 99, sc.id + ' ' + u.t); g.begin(sc.first); let k = 0; while (!g.over && k++ < 80) { turn(g, 'sultan', 3); assert.equal(new Set(g.units.map(u => u.i)).size, g.units.length); assert.equal(new Set(g.units.map(u => u.id)).size, g.units.length); } assert.ok(g.over, sc.id); assert.ok(g.round <= sc.rules.limit); }
  const g = new Game({ ...stage(SCENARIOS.find(s => s.id === 'kualakedah')), seed: 1 }); g.begin(1); g.endTurn(); assert.equal(g.side, 1); assert.equal(g.round, 2);
});
