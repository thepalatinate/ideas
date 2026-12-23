// Computer player. Each order: look at every move and attack, score it, take the best.
import { UNITS, TERRAIN, HOLD, W, H, near, dist, chance, near4, rng } from './engine.js';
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
function options(g, noise, rand, care = 1) {
  const CENTRE = g.map.v;
  const occ = g.occ(), me = g.side, foe = 1 - me, T = threat(g, foe, occ), king = g.units.find(u => u.s === foe && u.t === 'raja'), own = g.units.find(u => u.s === me && u.t === 'raja'), out = [];
  const mine = g.army(me).length, theirs = g.army(foe).length, ahead = g.strength(me) - g.strength(foe), late = Math.max(0, g.round - 12) / 12;
  const spot = (u, i, hp) => { // how good it is to be standing here
    const t = Math.min(T[i], 3.5), w = worth(g, u); let v = -care * t * w * (u.t === 'raja' ? 1.5 : .42) - (t >= hp ? care * UNITS[u.t].v * (u.t === 'raja' ? .6 : .10) : 0);
    if (u.t !== 'raja') { v -= dist(i, CENTRE) * (.34 + late * .3) + (king ? dist(i, king.i) * (.10 + (13 - theirs) * .03) : 0); if (UNITS[u.t].r) v += dist(i, CENTRE) < 2 ? -.5 : 0; }
    else v -= Math.abs(dist(i, CENTRE) - 4) * .15;
    if (i === CENTRE) v += 2.2 + g.hold[me] * 4; else if (g.hold[me] && u.i === CENTRE) v -= 3;
    if (own && u !== own && dist(i, own.i) === 1 && u.t !== 'meriam') v += .12;
    if (g.map.g[i] === 'sungai') v -= .6; return v;
  };
  for (const u of g.army(me)) {
    if (u.done) continue;
    const R = u.moved ? new Map([[u.i, { steps: 0 }]]) : g.reach(u, occ), here = spot(u, u.i, u.hp);
    for (const [i, r] of R) {
      const base = spot(u, i, u.hp) - here, old = u.i, steps = u.moved || r.steps;
      if (i !== u.i) out.push({ u, to: i, e: null, v: base });
      for (const e of g.targets(u, i, steps > 0)) {
        u.i = i; const o = g.odds(u, i, e, steps); u.i = old;
        const a = chance(o.a, o.needA, e.hp), d = o.d ? chance(o.d, o.needD, u.hp) : { exp: 0, kill: 0 };
        let v = base + gain(g, e, a) - gain(g, u, d) * (u.t === 'raja' ? 1.3 : .85) + (ahead > 0 ? .15 : 0);
        if (e.i === CENTRE) v += a.kill * (2 + g.hold[foe] * 5) + g.hold[foe] * .8;
        out.push({ u, to: i, e, v });
      }
    }
  }
  if (noise) for (const o of out) o.v += (rand() - .5) * noise;
  return out.sort((a, b) => b.v - a.v);
}
export function play(g, o) { // carry out one option; returns what happened, for drawing
  const u = g.units.find(k => k.id === o.u.id), ev = { u: u.id };
  if (o.to !== u.i) ev.move = g.move(u, o.to);
  if (o.e) { const e = g.units.find(k => k.id === o.e.id); if (e) ev.fight = g.attack(u, e); }
  if (!ev.fight) g.wait(u); return ev;
}
const value = (g, s) => { if (g.over) return g.over.winner === s ? 200 : g.over.winner === null ? 0 : -200; let v = 0; for (const u of g.units) v += (u.s === s ? 1 : -1) * UNITS[u.t].v * (.4 + .6 * u.hp / g.maxHp(u.s, u.t)); const k = g.unitAt(g.map.v); if (k) v += (k.s === s ? 1 : -1) * (1.5 + 4 * g.hold[k.s]); return v; };
function rest(g) { let n = 0; while (!g.over && g.left > 0 && n++ < 3) { const o = options(g, 0)[0]; if (!o || (o.v <= 0 && !o.e)) break; play(g, o); } if (!g.over) g.endTurn(); }
// choose the next order, or null to end the turn
export function choose(g, level = 'sultan', seed = 1) {
  if (g.over || g.left <= 0) return null; const rand = rng(seed * 7919 + g.round * 131 + g.left * 17 + g.side);
  if (level === 'muda') { const L = options(g, 7, rand, .15); return L[0] && L[0].v > -1 ? L[0] : null; }
  const L = options(g, .15, rand); if (!L.length) return null;
  if (level === 'maharaja') {
    const top = [], seen = {}; for (const o of L) { const k = o.u.id; if ((seen[k] = (seen[k] || 0) + 1) > 2) continue; top.push(o); if (top.length >= 7) break; }
    let best = null, bv = -1e9; const s = g.side;
    for (const o of top) { let t = 0; const n = 8; for (let k = 0; k < n; k++) { const c = g.clone(1000 + k * 77 + g.round * 5); play(c, o); rest(c); rest(c); t += value(c, s); } t = t / n + o.v * .35; if (t > bv) { bv = t; best = o; } }
    return best && (best.e || best.v > -1.5) ? best : null;
  }
  return L[0].v > .02 || L[0].e && L[0].v > -.3 ? L[0] : null;
}
