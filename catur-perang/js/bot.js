// Computer player. First it moves units one by one, each to where it can fight or stand best; then it picks its attacks.
import { UNITS, TERRAIN, W, H, near, dist, chance, near4, rng, Y } from './engine.js';
export const LEVELS = { muda: { ms: 'Raja Muda', en: 'Easy' }, sultan: { ms: 'Sultan', en: 'Normal' }, maharaja: { ms: 'Maharaja', en: 'Hard' } };
const worth = (g, u) => UNITS[u.t].v / g.maxHp(u.s, u.t);
const gain = (g, e, c) => c.exp * worth(g, e) * .75 + c.kill * UNITS[e.t].v * (e.t === 'raja' ? 3 : .6);
// how much each square is threatened by side s next turn
function threat(g, s, occ) {
  const T = new Float32Array(W * H);
  for (const u of g.army(s)) {
    const U = UNITS[u.t], S = new Set();
    for (const i of g.reach(u, occ).keys()) {
      if (u.t !== 'meriam') for (let j = 0; j < W * H; j++) if (near(i, j) === 1) S.add(j);
      if (U.r && (u.t !== 'meriam' || i === u.i)) { const r = g.range(u, i); for (let j = 0; j < W * H; j++) { const d = dist(i, j); if (d <= r && near(i, j) > 1 && !S.has(j) && !(g.map.g[j] === 'hutan' && d > 2) && g.sees(i, j)) S.add(j); } }
    }
    for (const i of S) T[i] += U.a * .5 * (TERRAIN[g.map.g[i]].hit === 5 && u.t !== 'meriam' ? .66 : 1);
  }
  return T;
}
// moves' worth of ground from every square to the king, for one kind of unit
function road(g, u, goal) {
  const D = new Float32Array(W * H).fill(60), q = [goal]; D[goal] = 0;
  while (q.length) { let k = 0; for (let j = 1; j < q.length; j++) if (D[q[j]] < D[q[k]]) k = j; const c = q[k]; q[k] = q[q.length - 1]; q.pop(); for (const n of near4(c)) { const s = c === goal ? 1 : g.stepCost(u, n, c), d = D[c] + (s >= 99 ? 9 : s); if (d < D[n] - .001) { D[n] = d; q.push(n); } } }
  return D;
}
function scorer(g, care) {
  const roads = {}, way = u => roads[u.t] || (roads[u.t] = road(g, u, king.i));
  const occ = g.occ(), me = g.side, foe = 1 - me, T = threat(g, foe, occ), king = g.units.find(u => u.s === foe && u.t === 'raja'), own = g.units.find(u => u.s === me && u.t === 'raja');
  const edge = g.strength(me) - g.strength(foe), sc = g.sc, haste = sc?.timeWin === undefined ? 1 : sc.timeWin === me ? .3 : 1.35, push = haste * (.34 + Math.min(.6, g.round * .035) + Math.max(0, edge) * .03), danger = own ? g.units.filter(u => u.s === foe && dist(u.i, own.i) <= 4).length : 0;
  const bold = care * Math.max(.25, 1 - g.round * .03 - Math.max(0, edge) * .04);
  const spot = (u, i) => { // how good it is to be standing here
    const t = Math.min(T[i], 4), w = worth(g, u); let v = -(u.t === 'raja' ? care : bold) * t * w * (u.t === 'raja' ? 1.6 : .30) - (t >= u.hp ? (u.t === 'raja' ? care : bold) * UNITS[u.t].v * (u.t === 'raja' ? .8 : .07) : 0);
    if (u.t === 'raja' && sc?.exit?.side === me) return v - Math.abs(Y(i) - sc.exit.row) * 1.6 + (Y(i) === sc.exit.row ? 60 : 0);
    if (u.t === 'raja') return v + (g.units.filter(k => k.s === me && k !== u && near(k.i, i) === 1).length) * .25 - Math.abs(Y(i) - (me ? 0 : H - 1)) * .25;
    if (king) v -= way(u)[i] * push * (u.t === 'meriam' ? .5 : UNITS[u.t].r && dist(i, king.i) <= 3 ? 0 : 1);
    if (own && danger) v -= Math.max(0, dist(i, own.i) - 2) * .06 * Math.min(4, danger);
    if (g.inLine(u, i)) v += .35; if (g.map.g[i] === 'kampung') v += u.hp < g.maxHp(u.s, u.t) ? 1.2 : .1;
    if (g.map.g[i] === 'sungai') v -= .6; return v;
  };
  const hits = (n, need) => { const p = (7 - need) / 6; let D = [1]; for (let k = 0; k < n; k++) { const E = Array(D.length + 1).fill(0); D.forEach((v, j) => { E[j] += v * (1 - p); E[j + 1] += v * p; }); D = E; } return D; };
  const fight = (u, i, e, steps) => {
    const old = u.i; u.i = i; const o = g.odds(u, i, e, steps); let push = 0; // what falling back is worth: a trapped unit is lost
    if (o.kind === 'melee') { const A = hits(o.a, o.needA), D = hits(o.d, o.needD), be = g.fallBack(e, i), bu = g.fallBack(u, e.i); let win = 0, lose = 0; A.forEach((p, a) => D.forEach((q, d) => { if (a > d && a < e.hp) win += p * q; if (d > a && d < u.hp) lose += p * q; })); push = win * (be === null ? worth(g, e) * e.hp * .8 : be === 'hold' ? 0 : .3) - lose * (bu === null ? worth(g, u) * u.hp * .7 : bu === 'hold' ? 0 : .2); }
    u.i = old; const a = chance(o.a, o.needA, e.hp), d = o.d ? chance(o.d, o.needD, u.hp) : { exp: 0, kill: 0 }; return gain(g, e, a) - gain(g, u, d) * (u.t === 'raja' ? 1.3 : .75) + (edge > 0 ? .15 : 0) + push; };
  return { spot, fight, occ };
}
function options(g, noise, rand, care = 1) {
  const { spot, fight, occ } = scorer(g, care), out = [], n = () => noise ? (rand() - .5) * noise : 0;
  if (g.riding != null) { const u = g.units.find(k => k.id === g.riding); if (u) return [u.i, ...g.rides(u)].map(i => ({ u, to: i, e: null, ride: true, v: spot(u, i) })).sort((a, b) => b.v - a.v); }
  if (g.phase === 'fight') { for (const u of g.army(g.side)) if (!u.done) for (const e of g.targets(u, u.i, !!u.moved)) out.push({ u, to: u.i, e, v: fight(u, u.i, e, u.moved || 0) + n() }); return out.sort((a, b) => b.v - a.v); }
  for (const u of g.army(g.side)) {
    if (u.done) continue; const list = [];
    for (const [i, r] of g.reach(u, occ)) { let f = 0; for (const e of g.targets(u, i, r.steps > 0)) f = Math.max(f, fight(u, i, e, r.steps)); list.push({ u, to: i, e: null, v: spot(u, i) + f + n() }); }
    const stay = list.find(o => o.to === u.i).v; for (const o of list) if (o.to !== u.i) { o.v -= stay; out.push(o); }
  }
  return out.sort((a, b) => b.v - a.v);
}
export function play(g, o) { // carry out one option; returns what happened, for drawing
  const u = g.units.find(k => k.id === o.u.id), ev = { u: u.id };
  if (o.ride) { ev.move = g.ride(u, o.to); return ev; }
  if (o.e) { const e = g.units.find(k => k.id === o.e.id); if (e) ev.fight = g.attack(u, e); } else ev.move = g.move(u, o.to); return ev;
}
const value = (g, s) => { if (g.over) return g.over.winner === s ? 200 : g.over.winner === null ? 0 : -200; let v = 0; for (const u of g.units) v += (u.s === s ? 1 : -1) * UNITS[u.t].v * (.4 + .6 * u.hp / g.maxHp(u.s, u.t)); return v; };
function finishTurn(g, moves) { let n = 0; while (!g.over && g.phase === 'move' && n++ < moves) { const o = options(g, 0)[0]; if (!o || o.v <= .02) break; play(g, o); } g.toArms(); for (n = 0; !g.over && n < 14; n++) { const o = options(g, 0)[0]; if (!o || (o.v <= -.1 && !o.ride)) break; play(g, o); } if (!g.over) g.endTurn(); }
// the next move or attack, or null when this phase is finished
export function choose(g, level = 'sultan', seed = 1) {
  if (g.over) return null; if (g.riding != null) return options(g, 0)[0]; const rand = rng(seed * 7919 + g.round * 131 + g.left * 17 + g.side), fight = g.phase === 'fight';
  if (level === 'muda') { const L = options(g, 5, rand, .15); return L[0] && L[0].v > (fight ? -1 : .5) ? L[0] : null; }
  const L = options(g, .12, rand); if (!L.length) return null; const least = fight ? -.1 : .06;
  if (level === 'maharaja') {
    const top = [], seen = {}; for (const o of L) { const k = o.u.id; if (o.v < -1 || (seen[k] = (seen[k] || 0) + 1) > 2) continue; top.push(o); if (top.length >= (W > 12 ? 3 : 5)) break; }
    let best = null, bv = -1e9; const s = g.side;
    for (const o of [...top, null]) { let t = 0; const n = W > 12 ? 2 : 5; for (let k = 0; k < n; k++) { const c = g.clone(1000 + k * 77 + g.round * 5); if (o) play(c, o); else if (!fight) c.toArms(); if (!(fight && !o)) finishTurn(c, 4); else c.endTurn(); if (!c.over) finishTurn(c, 5); t += value(c, s); } t = t / n + (o ? o.v * .5 : least * .5); if (t > bv) { bv = t; best = o; } }
    return best;
  }
  return L[0].v > least ? L[0] : null;
}
// play a whole turn (for simulations)
export function turn(g, level, seed) { for (let n = 0; n < 60 && !g.over; n++) { const o = choose(g, level, seed); if (o) play(g, o); else if (g.phase === 'move') g.toArms(); else break; } if (!g.over) g.endTurn(); }
