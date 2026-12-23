import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, makeMap, LANDS, W, H, at, CENTRE, FACTIONS, chance, near4, dist, POINTS, costOf, limitOf, legal, standard, muster, rng } from '../js/engine.js'; import { choose, play } from '../js/bot.js';
const names = Object.keys(FACTIONS);
test('land is fair, varied and always passable for cannon and horse', () => {
  for (const land in LANDS) for (let s = 1; s < 60; s++) { const m = makeMap(land, s), g = m.g; assert.equal(g.length, W * H); for (let i = 0; i < g.length; i++) assert.equal(g[i], g[g.length - 1 - i]); assert.equal(g[CENTRE], 'kampung');
    const seen = new Set([CENTRE]), q = [CENTRE]; while (q.length) for (const n of near4(q.pop())) if (!seen.has(n) && !['hutan', 'paya', 'sungai'].includes(g[n])) { seen.add(n); q.push(n); } assert.ok([...Array(W).keys()].some(x => seen.has(at(x, H - 1)) || seen.has(at(x, H - 2))), land + s); }
});
test('every unit may act once a turn', () => { const g = new Game({ land: 'rawak', seed: 3, factions: ['Acheh', 'Siak'] }); assert.equal(g.left, g.army(0).length); g.endTurn(); assert.equal(g.left, g.army(1).length); });
test('armies keep to the points and faction limits', () => {
  for (const f of names) { assert.ok(legal(f, standard(f)), f); for (let s = 1; s < 80; s++) { const a = muster(f, makeMap('rawak', s), rng(s)); assert.ok(legal(f, a)); assert.ok(costOf(a) <= POINTS); const g = new Game({ seed: s, factions: [f, names.find(n => n !== f)], armies: [a, null] }), me = g.army(0); assert.equal(me.length, 1 + Object.values(a).reduce((x, y) => x + y)); assert.equal(new Set(me.map(u => u.i)).size, me.length); assert.ok(me.every(u => u.i >= 81)); } }
  assert.equal(limitOf('Ligor', 'gajah'), 2); assert.equal(limitOf('Feringgi', 'gajah'), 0); assert.equal(limitOf('Feringgi', 'meriam'), 3); assert.ok(!legal('Siak', { gajah: 2 })); assert.ok(!legal('Siak', { perajurit: 6, pemanah: 3, berkuda: 3, hulubalang: 3 }));
});
test('a horseman charges a target 2 squares away, not one beside him', () => {
  const g = new Game({ map: { g: Array(W * H).fill('padang') }, factions: ['Acheh', 'Siak'] }), u = g.units.find(k => k.s === 0 && k.t === 'berkuda'), e = g.units.find(k => k.s === 1 && k.t === 'pemanah'); g.units = [u, e]; u.i = u.home = at(0, 5); e.i = at(2, 5);
  assert.ok(g.odds(u, at(1, 5), e, 1).why.includes('Charge +2')); e.i = at(1, 5); assert.ok(!g.odds(u, at(1, 4), e, 1).why.includes('Charge +2'));
});
test('odds match the dice', () => { const c = chance(2, 4, 2); assert.ok(Math.abs(c.kill - .25) < 1e-9); assert.ok(Math.abs(chance(3, 5, 1).kill - (1 - (2 / 3) ** 3)) < 1e-9); });
test('whole games finish, survive saving, and never break the board', () => {
  for (let n = 0; n < 24; n++) { let g = new Game({ land: Object.keys(LANDS)[n % 5], seed: n + 1, factions: [names[n % 6], names[(n + 1 + n % 5) % 6]] }); let k = 0;
    while (!g.over && k++ < 400) { const o = choose(g, n % 2 ? 'sultan' : 'muda', n); if (o) play(g, o); else g.endTurn(); if (k % 9 === 0) g = new Game({ state: JSON.parse(JSON.stringify(g.save())) }); const at = g.units.map(u => u.i); assert.equal(new Set(at).size, at.length); assert.ok(g.units.every(u => u.hp > 0)); } assert.ok(g.over); }
});
