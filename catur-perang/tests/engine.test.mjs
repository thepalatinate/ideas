import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, makeMap, pickMap, LANDS, W, H, at, FACTIONS, chance, near4, dist, POINTS, costOf, limitOf, legal, standard, muster, rng } from '../js/engine.js'; import { choose, play } from '../js/bot.js';
const names = Object.keys(FACTIONS);
test('land is fair, varied and always passable for cannon and horse', () => {
  for (const land in LANDS) for (let s = 1; s < 60; s++) { const m = s % 2 ? makeMap(land, s) : pickMap(land, rng(s)), g = m.g; assert.equal(g.length, W * H); assert.equal(g[m.v], 'kampung'); assert.equal(g.filter(t => t === 'kampung').length, 1); for (let x = 0; x < W * 2; x++) assert.ok(g[x] === 'padang' && g[g.length - 1 - x] === 'padang');
    const seen = new Set([m.v]), q = [m.v]; while (q.length) for (const n of near4(q.pop())) if (!seen.has(n) && !['hutan', 'paya', 'sungai'].includes(g[n])) { seen.add(n); q.push(n); } assert.ok([...Array(W).keys()].some(x => seen.has(at(x, H - 1)) || seen.has(at(x, H - 2))), land + s); assert.ok([...Array(W).keys()].some(x => seen.has(at(x, 1)))); }
  const vs = new Set([...Array(60).keys()].map(s => makeMap('rawak', s + 1).v)); assert.ok(vs.size > 12);
});
test('every unit may act once a turn', () => { const g = new Game({ land: 'rawak', seed: 3, factions: ['Acheh', 'Siak'] }); assert.equal(g.left, g.army(0).length); g.endTurn(); assert.equal(g.left, g.army(1).length); });
test('armies keep to the points and faction limits', () => {
  for (const f of names) { assert.ok(legal(f, standard(f)), f); for (let s = 1; s < 80; s++) { const a = muster(f, makeMap('rawak', s), rng(s)); assert.ok(legal(f, a)); assert.ok(costOf(a) <= POINTS); const g = new Game({ seed: s, factions: [f, names.find(n => n !== f)], armies: [a, null] }), me = g.army(0); assert.equal(me.length, 1 + Object.values(a).reduce((x, y) => x + y)); assert.equal(new Set(me.map(u => u.i)).size, me.length); assert.ok(me.every(u => u.i >= 81)); } }
  assert.equal(limitOf('Ligor', 'gajah'), 2); assert.equal(limitOf('Feringgi', 'gajah'), 0); assert.equal(limitOf('Feringgi', 'meriam'), 3); assert.ok(!legal('Siak', { gajah: 2 })); assert.ok(!legal('Siak', { perajurit: 6, pemanah: 3, berkuda: 3, hulubalang: 3 }));
});
test('a horseman charges a target 2 squares away, not one beside him', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), v: at(8, 5) }, factions: ['Acheh', 'Siak'] }), u = g.units.find(k => k.s === 0 && k.t === 'berkuda'), e = g.units.find(k => k.s === 1 && k.t === 'pemanah'); g.units = [u, e]; u.i = u.home = at(0, 5); e.i = at(2, 5);
  assert.ok(g.odds(u, at(1, 5), e, 1).why.includes('Charge +2')); e.i = at(1, 6); assert.ok(!g.odds(u, at(1, 5), e, 1).why.includes('Charge +2'));
});
test('odds match the dice', () => { const c = chance(2, 4, 2); assert.ok(Math.abs(c.kill - .25) < 1e-9); assert.ok(Math.abs(chance(3, 5, 1).kill - (1 - (2 / 3) ** 3)) < 1e-9); });
test('whole games finish, survive saving, and never break the board', () => {
  for (let n = 0; n < 24; n++) { let g = new Game({ land: Object.keys(LANDS)[n % 5], seed: n + 1, factions: [names[n % 6], names[(n + 1 + n % 5) % 6]] }); let k = 0;
    while (!g.over && k++ < 400) { const o = choose(g, n % 2 ? 'sultan' : 'muda', n); if (o) play(g, o); else g.endTurn(); if (k % 9 === 0) g = new Game({ state: JSON.parse(JSON.stringify(g.save())) }); const at = g.units.map(u => u.i); assert.equal(new Set(at).size, at.length); assert.ok(g.units.every(u => u.hp > 0)); } assert.ok(g.over); }
});
test('a unit can move, let others act, then attack; diagonals count', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang'), v: at(8, 5) }, factions: ['Acheh', 'Siak'] }), [a, b] = g.army(0).filter(u => u.t === 'perajurit'), e = g.army(1).find(u => u.t === 'gajah'); a.i = at(3, 7); b.i = at(6, 7); e.i = at(4, 5);
  g.move(a, at(3, 6)); assert.ok(!a.done); g.move(b, at(6, 6)); assert.ok(b.done); assert.equal(g.canHit(a, a.i, e, true), 'melee'); assert.ok(g.attack(a, e)); assert.ok(a.done || a.hp <= 0); assert.equal(g.attack(a, e), null);
});
