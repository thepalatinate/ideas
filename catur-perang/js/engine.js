// Catur Perang: rules engine. No drawing here, so it also runs in Node for tests and simulation.
import { MAPS, GRAND } from './maps.js';
export const H = 11, SMALL = 12, BIG = 30;
export let W = SMALL, LAST_ROUND = 25, POINTS = 45; // these three depend on the board: an ordinary battle or a grand one
export function setBoard(w) { W = w === BIG ? BIG : SMALL; LAST_ROUND = W === BIG ? 30 : 25; POINTS = W === BIG ? 90 : 45; }
export const at = (x, y) => y * W + x, X = i => i % W, Y = i => (i / W) | 0;

// cover: dice needed to hit a unit standing here (4+ is normal)
export const TERRAIN = {
  padang: { ms: 'Padang', en: 'Open ground', cost: 1, hit: 4, rule: 'Costs 1.', perk: 'Horsemen charge here: +2 dice if they start 2 or more squares from the target.' },
  bukit: { ms: 'Bukit', en: 'Hill', cost: 2, hit: 5, rule: 'Costs 2.', perk: 'Cover: hit only on 5+. Shooters up here gain +1 range and see over everything.' },
  hutan: { ms: 'Hutan', en: 'Forest', cost: 2, hit: 5, rule: 'Costs 2. No horsemen or cannon.', perk: 'Cover: hit only on 5+. Can’t be shot from more than 2 squares away. Ambush: +1 die when attacking out of it.' },
  paya: { ms: 'Paya', en: 'Marsh', cost: 1, hit: 4, stop: true, rule: 'A unit must stop when it enters. No horsemen, elephant or cannon.', perk: 'Bogged down: anyone fighting hand to hand into it or out of it rolls 1 die fewer. No charges.' },
  sungai: { ms: 'Sungai', en: 'River', cost: 2, hit: 3, rule: 'Costs 2 to enter. No horsemen or cannon.', perk: 'Drift: moving from river to river costs only 1. But exposed: hit on 3+.' },
  jambatan: { ms: 'Jambatan', en: 'Bridge', cost: 1, hit: 4, rule: 'Costs 1. Everyone can cross.', perk: 'The way over a river for horsemen and cannon.' },
  kampung: { ms: 'Kampung', en: 'Village', cost: 1, hit: 5, rule: 'Costs 1. Somewhere new every battle.', perk: 'Cover: hit only on 5+. Rest: a unit that starts your turn here gets 1 strength back.' },
};
const SEEOVER = { bukit: 1, hutan: 1, kampung: 1 }; // blocks line of sight

export const UNITS = {
  raja: { ms: 'Raja', en: 'King', m: 2, a: 2, d: 2, hp: 3, v: 26, perk: 'Daulat: friends beside him roll +1 die when they attack. Lose him and you lose.' },
  hulubalang: { ms: 'Hulubalang', en: 'Champion', m: 2, a: 3, d: 3, hp: 3, v: 6, foot: 1, perk: 'Amuk: rolls +1 die when down to 1 strength.' },
  perajurit: { ms: 'Perajurit', en: 'Spearman', m: 2, a: 2, d: 2, hp: 2, v: 3.5, foot: 1, perk: 'Tombak: +1 die more when he defends in a line. Cancels charges.' },
  pemanah: { ms: 'Pemanah', en: 'Archer', m: 2, a: 2, d: 1, hp: 2, r: 3, v: 4, foot: 1, perk: 'Shoots up to 3 squares. He can move first, but then rolls 1 die fewer.' },
  kerahan: { ms: 'Kerahan', en: 'Skirmisher', m: 3, a: 1, d: 1, hp: 1, r: 2, v: 2.2, foot: 1, light: 1, perk: 'Throws up to 2 squares, at full dice even after moving. Spread out, so shots hit them only on 5+. Enters forest for 1, but never stands in line.' },
  berkuda: { ms: 'Berkuda', en: 'Horseman', m: 4, a: 3, d: 1, hp: 2, v: 5, perk: 'Serbu: +2 dice against a target that was 2 or more squares away at the start of your turn. Both must be on open ground. If he wins a charge, he may ride away up to 2 squares, but not to a square next to an enemy.' },
  gajah: { ms: 'Gajah', en: 'War elephant', m: 2, a: 4, d: 3, hp: 4, v: 8, perk: 'Rempuh: when it destroys a unit, it tramples into that square.' },
  meriam: { ms: 'Meriam', en: 'Cannon', m: 1, a: 2, d: 1, hp: 2, r: 5, min: 2, v: 6, perk: 'Shoots 2 to 5 squares and ignores cover. Can’t move and shoot in the same turn.' },
};
export const FACTIONS = {
  Acheh: { color: '#2A2A2A', accent: '#C8352B', perk: 'Panglima', text: 'Hulubalang climb hills for 1 and go Amuk at 2 strength, not 1.' },
  Siak: { color: '#D9A92B', accent: '#7A1F1A', perk: 'Orang Sungai', text: 'Foot soldiers enter rivers for 1 and take cover in them: hit on 5+, not 3+.' },
  Kedah: { color: '#A8231F', accent: '#E2B33A', perk: 'Anak Bendang', text: 'Foot soldiers walk through marsh: no stopping, and no dice lost. Horsemen move 5.' },
  Johore: { color: '#234C8F', accent: '#F0EBDD', perk: 'Anak Rimba', text: 'Foot soldiers enter forest for 1.' },
  Feringgi: { color: '#E9E2D0', accent: '#A8231F', perk: 'Bedil', text: 'Up to three cannon, but no elephants.', names: { raja: 'Kapitan', pemanah: 'Istinggar', hulubalang: 'Soldado', kerahan: 'Auxiliar' } },
  Ligor: { color: '#5A2E78', accent: '#D8A93A', perk: 'Gajah Perang', text: 'Up to two elephants, with 5 strength and 4 defence dice each.' },
};
export const nameOf = (f, t) => FACTIONS[f].names?.[t] || UNITS[t].ms;

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- random maps: anything goes, aiming for about the same cover on both sides ----------
export const LANDS = {
  rawak: { ms: 'Rawak', en: 'Anything' }, lembah: { ms: 'Lembah', en: 'River valley' }, bukit: { ms: 'Tanah Tinggi', en: 'Highlands' },
  rimba: { ms: 'Rimba', en: 'Deep forest' }, paya: { ms: 'Tanah Paya', en: 'Marshland' },
};
const MIX = { lembah: [4, 5, 3, 1], bukit: [11, 4, 2, .5], rimba: [4, 11, 2, .5], paya: [3, 4, 9, .6] };
const ROADLESS = { hutan: 1, paya: 1, sungai: 1 };
// how many moves' worth of ground lies between each army's front row and the village: [on foot, for horse and cannon]
function road(g, v, y0, foot) {
  const D = Array(W * H).fill(99), q = [v]; D[v] = 0;
  while (q.length) { let k = 0; for (let j = 1; j < q.length; j++) if (D[q[j]] < D[q[k]]) k = j; const c = q.splice(k, 1)[0]; for (const n of near4(c)) { if (!foot && ROADLESS[g[c]] && c !== v) continue; const d = D[c] + (foot && g[c] === 'paya' ? 2 : TERRAIN[g[c]].cost); if (d < D[n] && (foot || !ROADLESS[g[n]])) { D[n] = d; q.push(n); } } }
  const row = [...Array(W).keys()].map(x => D[at(x, y0)]).sort((a, b) => a - b); return (row[0] + row[1] + row[2] + row[3] + row[4]) / 5;
}
function river(r, g) { // across, down one side, or cutting a corner; anywhere between the two armies
  const kind = r(), path = [], across = kind < .5, corner = kind >= .8; let x = across || corner ? 0 : Math.floor(r() * W), y = across || corner ? 2 + Math.floor(r() * 7) : 2; const flip = r() < .5, down = r() < .5;
  for (let n = 0; n < 120 && x < W && x >= 0 && y >= 2 && y <= 8; n++) {
    path.push(at(flip ? W - 1 - x : x, y)); const last = path[path.length - 2], turned = last !== undefined && X(last) === X(path[path.length - 1]);
    if (across) { if (r() < .30 && !turned) { const ny = y + (r() < .5 ? 1 : -1); if (ny >= 2 && ny <= 8) { y = ny; continue; } } x++; }
    else if (corner) { if (r() < .5) x++; else y += down ? 1 : -1; }
    else if (r() < .30 && last !== undefined && turned) { const nx = x + (r() < .5 ? 1 : -1); if (nx >= 0 && nx < W) { x = nx; continue; } y++; } else y++;
  }
  for (const i of path) g[i] = 'sungai'; const wet = i => i !== undefined && g[i] === 'sungai';
  const side = (i, d) => { const n = i + d; return n >= 0 && n < W * H && (Math.abs(d) > 1 || Y(n) === Y(i)) ? n : undefined; };
  const flat = path.filter(i => { const n = [side(i, -W), side(i, W)], m = [side(i, -1), side(i, 1)]; return n.every(k => k !== undefined && !wet(k)) || m.every(k => k !== undefined && !wet(k)); });
  let want = W === BIG && across ? 5 : across ? 2 : path.length > 5 ? 2 : 1; while (want-- > 0 && flat.length) { const i = flat.splice(Math.floor(r() * flat.length), 1)[0]; if (near4(i).some(k => g[k] === 'jambatan')) { want++; continue; } g[i] = 'jambatan'; }
  return path.length > 3 && path.some(i => g[i] === 'jambatan');
}
export function makeMap(land, seed) {
  const r = rng(seed), ks = Object.keys(MIX);
  if (!MIX[land]) land = ks[Math.floor(r() * ks.length)];
  const [nb, nh, np, wet] = MIX[land], hasRiver = r() < wet, vs = [], k = W / SMALL, many = W === BIG ? 7 : r() < .3 ? 4 : 3; let best = null, v;
  while (vs.length < many) { const i = at(Math.floor(r() * W), 2 + Math.floor(r() * 7)); if (vs.every(k => dist(k, i) >= 4)) vs.push(i); } v = vs[0];
  for (let tries = 0; tries < 400; tries++) {
    const g = Array(W * H).fill('padang'); if (hasRiver && !river(r, g)) continue; if (vs.some(i => g[i] !== 'padang')) continue; for (const i of vs) g[i] = 'kampung';
    const blob = (t, n) => { // grow patches rather than scatter single squares
      let guard = 0; while (n > 0 && guard++ < 900) {
        let i = at(Math.floor(r() * W), 2 + Math.floor(r() * 7)), len = 2 + Math.floor(r() * 4);
        while (len-- > 0 && n > 0) { if (g[i] === 'padang') { g[i] = t; n--; } const o = [i - 1, i + 1, i - W, i + W][Math.floor(r() * 4)]; if (Y(o) < 2 || Y(o) > 8 || Math.abs(X(o) - X(i)) > 1) break; i = o; }
      }
    };
    const some = n => Math.max(1, Math.round(n * (.75 + r() * .5))); blob('bukit', some(nb * k)); blob('hutan', some(nh * k)); blob('paya', some(np * k));
    if (g.filter(t => t === 'padang').length < 88 * k) continue;
    const foot = [road(g, v, 9, 1), road(g, v, 1, 1)], cart = [road(g, v, 9, 0), road(g, v, 1, 0)]; if (cart[0] > 30 || cart[1] > 30) continue; // horses and cannon must have a way through
    const cover = a => { let n = 0; for (let i = a * W; i < (a + 3) * W; i++) n += g[i] === 'bukit' ? 1.4 : g[i] === 'hutan' ? 1 : g[i] === 'sungai' || g[i] === 'paya' ? .3 : 0; return n; };
    const unfair = Math.abs(foot[0] - foot[1]) * .2 + Math.abs(cart[0] - cart[1]) * .1 + Math.abs(cover(6) - cover(2)) * .35 / k, m = { land, seed, g, vs, w: W };
    if (!best || unfair < best.unfair) best = { unfair, m }; if (unfair < 1) break;
  }
  return best ? best.m : makeMap(land, seed + 1);
}
// a battlefield from the tested list (js/maps.js): one that computer armies fought over many times and won equally often from both ends
export function pickMap(land, r) {
  const MAPS_ = W === BIG ? GRAND : MAPS, ks = Object.keys(MAPS_), l = MAPS_[land] ? land : ks[Math.floor(r() * ks.length)], m = makeMap(l, MAPS_[l][Math.floor(r() * MAPS_[l].length)]); if (r() < .5) return m;
  const flip = i => at(W - 1 - X(i), Y(i)); return { ...m, g: m.g.map((_, i) => m.g[flip(i)]), vs: m.vs.map(flip) };
}
export function near4(i) { const o = []; if (X(i) > 0) o.push(i - 1); if (X(i) < W - 1) o.push(i + 1); if (i >= W) o.push(i - W); if (i < W * (H - 1)) o.push(i + W); return o; }
const beside = (a, b) => a !== b && Math.abs(X(a) - X(b)) <= 1 && Math.abs(Y(a) - Y(b)) <= 1;
export const near = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b))); // 1 = next to, diagonals too
export const dist = (a, b) => Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b));

// ---------- raising an army: points to spend, and a limit on each kind of unit ----------
export const COST = { kerahan: 2, perajurit: 2, pemanah: 4, berkuda: 4, hulubalang: 4, meriam: 6, gajah: 5 };
const LIMIT = { kerahan: 3, perajurit: 6, pemanah: 3, berkuda: 3, hulubalang: 3, meriam: 2, gajah: 1 }, OWN = { Ligor: { gajah: 2 }, Feringgi: { gajah: 0, meriam: 3 } };
export const limitOf = (f, t) => (OWN[f]?.[t] ?? LIMIT[t]) * (W === BIG ? 2 : 1);
export const costOf = a => Object.keys(COST).reduce((n, t) => n + COST[t] * (a[t] || 0), 0);
export const legal = (f, a) => !!a && Object.keys(a).every(t => t in COST && Number.isInteger(a[t]) && a[t] >= 0 && a[t] <= limitOf(f, t)) && costOf(a) <= POINTS;
export const standard = f => W === BIG ? { kerahan: 3, perajurit: 10, pemanah: 4, berkuda: 4, hulubalang: 3, meriam: f === 'Feringgi' ? 3 : 2, gajah: f === 'Feringgi' ? 0 : 1 } : ({ perajurit: f === 'Feringgi' ? 4 : 5, pemanah: 2, berkuda: 2, hulubalang: 2, meriam: f === 'Feringgi' ? 2 : 1, gajah: f === 'Feringgi' ? 0 : 1 });
// a computer general's army: random, but it leans towards units that suit the land
export function muster(f, map, r) {
  const n = t => map.g.filter(x => x === t).length / (W * H), rough = n('hutan') + n('paya') + n('sungai'), hill = n('bukit'), w = { kerahan: .8 + rough * 2, perajurit: 1.5 + rough * 2, pemanah: 1 + hill * 2, berkuda: Math.max(.2, 1.5 - rough * 3 - hill * 2), hulubalang: 1.2 + rough * 2, meriam: Math.max(.2, 1 + hill - rough * 1.5), gajah: 1.2 }, a = { kerahan: 0, perajurit: 2, pemanah: 1, berkuda: 0, hulubalang: 1, meriam: 0, gajah: 0 };
  for (;;) { const can = Object.keys(COST).filter(t => (a[t] || 0) < limitOf(f, t) && costOf(a) + COST[t] <= POINTS); if (!can.length) return a; let k = r() * can.reduce((x, t) => x + w[t], 0), t = can[0]; for (t of can) if ((k -= w[t]) <= 0) break; a[t]++; }
}
// where each unit starts: [unit, x, row], row 0 is the front. Shooters go behind, and whatever doesn't fit in front joins them.
export function deploy(a) { // foot soldiers in line in the middle, elephants beside them, horses on the wings
  const MID = [...Array(W).keys()].sort((a, b) => Math.abs(a - W / 2 + .4) - Math.abs(b - W / 2 + .4)), WING = W === BIG ? [6, 23, 7, 22, 5, 24, 4, 25, ...MID] : [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6], off = l => l.map(x => x + (W - 12) / 2).concat(MID);
  const front = Array(W).fill(null), back = Array(W).fill(null); back[MID[0]] = 'raja';
  const put = (t, order, row, other) => { let x = order.find(k => !row[k]); if (x === undefined) { row = other; x = order.find(k => !row[k]); } row[x] = t; };
  for (const [t, order, row, other] of [['berkuda', WING, front, back], ['perajurit', MID, front, back], ['hulubalang', MID, front, back], ['gajah', MID, front, back], ['meriam', off([4, 7, 3, 8, 2, 9, 6, 1, 10, 0, 11, 5]), back, front], ['pemanah', off([3, 8, 6, 4, 2, 9, 7, 1, 10, 0, 11, 5]), back, front], ['kerahan', W === BIG ? [8, 21, 10, 19, 7, 22, ...MID] : WING.slice().reverse(), back, front]]) for (let k = 0; k < (a[t] || 0); k++) put(t, order, row, other);
  return [...front.map((t, x) => [t, x, 0]), ...back.map((t, x) => [t, x, 1])].filter(q => q[0]);
}

export class Game {
  constructor(o = {}) {
    if (o.state) { Object.assign(this, o.state); setBoard(this.map.w); this.reseed(); return; }
    if (o.w || o.map) setBoard(o.w || o.map.w);
    this.map = o.map || makeMap(o.land || 'rawak', o.seed ?? 1);
    this.f = o.factions || ['Kedah', 'Feringgi']; this.units = []; this.round = 1; this.side = this.first = 0; this.phase = 'move'; this.over = null; this.dice = o.seed ?? 1; this.reseed();
    if (o.sc) { // a scenario places its own armies and may bend the rules (see scenarios.js)
      this.sc = o.sc.rules; this.raised = 0; for (const [s, t, i] of o.sc.units) this.units.push({ id: this.units.length, s, t, i, hp: this.maxHp(s, t), done: false }); this.nid = this.units.length;
    } else for (const s of [0, 1]) {
      const a = o.armies?.[s] && (o.free || legal(this.f[s], o.armies[s])) ? o.armies[s] : standard(this.f[s]);
      for (const [t, x, row] of deploy(a)) { const i = at(x, 9 + row); this.units.push({ id: this.units.length, s, t, i: s ? W * H - 1 - i : i, hp: this.maxHp(s, t), done: false }); }
    }
    for (const u of this.units) u.home = u.i;
    this.left = this.army(0).length; // units that can still move (or, in the attack phase, still attack)
  }
  begin(first) { this.side = this.first = first; this.left = this.army(first).length; } // who won the opening roll
  reseed() { Object.defineProperty(this, 'rand', { value: rng((this.dice = (this.dice * 48271 + 11) % 2147483647)), writable: true, enumerable: false, configurable: true }); }
  clone(seed) { const c = Object.create(Game.prototype); Object.assign(c, this); c.units = this.units.map(u => ({ ...u })); c.dice = seed ?? this.dice; c.reseed(); return c; }
  save() { return JSON.parse(JSON.stringify(this)); }
  maxHp(s, t) { return UNITS[t].hp + (t === 'gajah' && this.f[s] === 'Ligor' ? 1 : 0); }
  moves(u) { if (this.riding === u.id) return 2; return UNITS[u.t].m + (u.t === 'berkuda' && this.f[u.s] === 'Kedah' ? 1 : 0); }
  amuk(u) { return u.t === 'hulubalang' && u.hp <= (this.f[u.s] === 'Acheh' ? 2 : 1); }
  terr(i) { return this.map.g[i]; }
  unitAt(i) { return this.units.find(u => u.i === i); }
  occ() { const o = new Array(W * H).fill(null); for (const u of this.units) o[u.i] = u; return o; }
  army(s) { return this.units.filter(u => u.s === s); }
  // before the battle: any square of the side's first two rows
  camp(s) { if (this.sc) return this.sc.camp[s]; return [...Array(W * 2).keys()].map(i => s ? i : W * H - 1 - i); }
  place(u, i) { if (!this.camp(u.s).includes(i)) return false; const o = this.unitAt(i); if (o && o !== u) o.i = o.home = u.i; u.i = u.home = i; return true; }
  // foot soldiers side by side in a row stand in line
  inLine(u, i = u.i) { const solid = t => UNITS[t].foot && !UNITS[t].light; return !!solid(u.t) && this.units.some(k => k !== u && k.s === u.s && solid(k.t) && Y(k.i) === Y(i) && Math.abs(X(k.i) - X(i)) === 1); }
  // friends next to the enemy too: 2 if one stands on the far side, 1 if anywhere else, 0 if none
  flank(u, from, e) { let f = 0; for (const k of this.units) if (k !== u && k.s === u.s && k.t !== 'meriam' && near(k.i, e.i) === 1) { if (X(k.i) + X(from) === 2 * X(e.i) && Y(k.i) + Y(from) === 2 * Y(e.i)) return 2; f = 1; } return f; }

  stepCost(u, from, to) {
    const t = this.terr(to), T = TERRAIN[t], f = this.f[u.s], foot = UNITS[u.t].foot || u.t === 'raja';
    if ((u.t === 'berkuda' || u.t === 'meriam') && (t === 'hutan' || t === 'paya' || t === 'sungai')) return 99;
    if (u.t === 'gajah' && t === 'paya') return 99;
    if (t === 'sungai') return this.terr(from) === 'sungai' || (f === 'Siak' && foot) ? 1 : 2;
    if (t === 'hutan' && ((f === 'Johore' && foot) || UNITS[u.t].light)) return 1;
    if (t === 'bukit' && u.t === 'hulubalang' && f === 'Acheh') return 1;
    return T.cost;
  }
  stops(u, i) { return this.terr(i) === 'paya' && !(this.f[u.s] === 'Kedah' && (UNITS[u.t].foot || u.t === 'raja')); }
  // squares u can reach: Map(square -> {cost, prev, steps}); friends can be passed, enemies can't. A unit can always manage one step.
  reach(u, occ = this.occ()) {
    const best = new Map([[u.i, { cost: 0, prev: null, steps: 0 }]]), q = [u.i], mv = this.moves(u);
    while (q.length) {
      let k = 0; for (let j = 1; j < q.length; j++) if (best.get(q[j]).cost < best.get(q[k]).cost) k = j;
      const c = q.splice(k, 1)[0], b = best.get(c); if (b.cost && this.stops(u, c)) continue;
      for (const n of near4(c)) {
        if (occ[n] && occ[n].s !== u.s) continue; const s = this.stepCost(u, c, n); if (s >= 99) continue;
        const cost = b.cost + s; if (cost > mv && b.steps) continue; const o = best.get(n);
        if (!o || cost < o.cost) { best.set(n, { cost, prev: c, steps: b.steps + 1 }); if (!q.includes(n)) q.push(n); }
      }
    }
    for (const i of [...best.keys()]) if (i !== u.i && occ[i]) best.delete(i) ;
    return best;
  }
  path(u, to, occ = this.occ()) { // rebuild with friends kept in the tree
    const saved = this.units, best = new Map([[u.i, { cost: 0, prev: null, steps: 0 }]]), q = [u.i], mv = this.moves(u);
    while (q.length) { let k = 0; for (let j = 1; j < q.length; j++) if (best.get(q[j]).cost < best.get(q[k]).cost) k = j; const c = q.splice(k, 1)[0], b = best.get(c); if (b.cost && this.stops(u, c)) continue; for (const n of near4(c)) { if (occ[n] && occ[n].s !== u.s) continue; const s = this.stepCost(u, c, n); if (s >= 99) continue; const cost = b.cost + s; if (cost > mv && b.steps) continue; const o = best.get(n); if (!o || cost < o.cost) { best.set(n, { cost, prev: c, steps: b.steps + 1 }); if (!q.includes(n)) q.push(n); } } }
    const p = []; for (let i = to; i !== null && i !== undefined; i = best.get(i)?.prev) p.unshift(i); return p;
  }
  range(u, i = u.i) { const r = UNITS[u.t].r; return r ? r + (this.terr(i) === 'bukit' ? 1 : 0) : 0; }
  sees(a, b) {
    if (this.terr(a) === 'bukit') return true;
    const dx = X(b) - X(a), dy = Y(b) - Y(a), n = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
    for (let k = 1; k < n; k++) { const i = at(Math.round(X(a) + dx * k / n), Math.round(Y(a) + dy * k / n)); if (i !== a && i !== b && SEEOVER[this.terr(i)]) return false; }
    return true;
  }
  // can u hit enemy e while standing on `from`? returns 'melee', 'shoot' or null
  canHit(u, from, e, moved) {
    const d = dist(from, e.i), U = UNITS[u.t];
    if (near(from, e.i) === 1) return u.t === 'meriam' ? null : 'melee';
    if (!U.r || d > this.range(u, from) || d < (U.min || 1)) return null;
    if (u.t === 'meriam' && moved) return null;
    if (this.terr(e.i) === 'hutan' && d > 2) return null;
    return this.sees(from, e.i) ? 'shoot' : null;
  }
  targets(u, from = u.i, moved = false) { return this.units.filter(e => e.s !== u.s && this.canHit(u, from, e, moved)); }
  // dice for both sides, with the reasons
  odds(u, from, e, steps = 0) {
    const kind = this.canHit(u, from, e, steps > 0) || 'melee', A = UNITS[u.t], D = UNITS[e.t], ta = this.terr(from), td = this.terr(e.i), fa = this.f[u.s], fd = this.f[e.s];
    let a = A.a, d = kind === 'melee' ? D.d : 0; const why = [], whyD = [];
    if (this.units.some(k => k.s === u.s && k.t === 'raja' && k !== u && beside(k.i, from))) { a++; why.push('Daulat +1'); }
    if (this.amuk(u)) { a++; why.push('Amuk +1'); }
    if (ta === 'hutan') { a++; why.push('Ambush +1'); }
    if (kind === 'shoot' && steps && !UNITS[u.t].light) { a--; why.push('Moved −1'); }
    if (kind === 'melee') {
      const f = this.flank(u, from, e); if (f) { a += f; why.push(f === 2 ? 'Both sides +2' : 'Flank +1'); }
      if (this.inLine(u, from)) { a++; why.push('Line +1'); }
      if (this.inLine(e)) { d++; whyD.push('Line +1'); if (e.t === 'perajurit') { d++; whyD.push('Tombak +1'); } }
      if (e.t === 'gajah' && fd === 'Ligor') d++;
      const open = t => t === 'padang' || t === 'jambatan';
      if (u.t === 'berkuda' && steps && near(u.home, e.i) >= 2 && open(ta) && open(td) && e.t !== 'perajurit') { a += 2; why.push('Charge +2'); }
      if (this.amuk(e)) { d++; whyD.push('Amuk +1'); }
      const bog = (q, f) => !(f === 'Kedah' && (UNITS[q.t].foot || q.t === 'raja'));
      if (ta === 'paya' || td === 'paya') { if (bog(u, fa)) { a--; why.push('Marsh −1'); } if (bog(e, fd)) { d--; whyD.push('Marsh −1'); } }
    }
    const hitOn = (q, t) => t === 'sungai' && this.f[q.s] === 'Siak' && (UNITS[q.t].foot || q.t === 'raja') ? 5 : TERRAIN[t].hit;
    let needA = hitOn(e, td); if (u.t === 'meriam' && needA > 4) { needA = 4; why.push('Ignores cover'); }
    if (kind === 'shoot' && D.light && needA < 5) { needA = 5; whyD.push('Loose order'); }
    return { kind, a: Math.max(1, a), d: kind === 'melee' ? Math.max(1, d) : 0, needA, needD: hitOn(u, ta), why, whyD };
  }
  // ---- first every unit may move, then every unit may attack
  move(u, to) {
    if (this.over || this.phase !== 'move' || u.s !== this.side || u.done) return null;
    const occ = this.occ(), R = this.reach(u, occ), r = R.get(to); if (!r || to === u.i) return null;
    const path = this.path(u, to, occ); u.i = to; u.moved = r.steps; this.finish(u); if (this.sc?.exit && u.t === 'raja') this.check(); return { path };
  }
  toArms() { if (this.phase !== 'move' || this.over) return; this.phase = 'fight'; this.ready(); }
  ready() { this.left = 0; for (const u of this.army(this.side)) { if (!u.hit) u.done = !this.targets(u, u.i, !!u.moved).length; if (!u.done) this.left++; } }
  // where a beaten unit goes: a square behind it, 'hold' if a friend is standing there or it is a Raja, null if there is no way out
  fallBack(u, foe) {
    if (u.t === 'raja') return 'hold'; const dx = Math.sign(X(u.i) - X(foe)), dy = Math.sign(Y(u.i) - Y(foe)), ways = dx && dy ? [[dx, dy], [0, dy], [dx, 0]] : dx ? [[dx, 0], [dx, 1], [dx, -1]] : [[0, dy], [1, dy], [-1, dy]]; let friend = false;
    for (const [a, b] of ways) { const x = X(u.i) + a, y = Y(u.i) + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = at(x, y), k = this.unitAt(i); if (k) { if (k.s === u.s) friend = true; continue; } if (this.stepCost(u, u.i, i) < 99) return i; }
    return friend ? 'hold' : null;
  }
  // the chance that an attack removes each unit, falling back included
  forecast(u, from, e, o) {
    const hits = (n, need) => { const p = (7 - need) / 6; let D = [1]; for (let k = 0; k < n; k++) { const E = Array(D.length + 1).fill(0); D.forEach((v, j) => { E[j] += v * (1 - p); E[j + 1] += v * p; }); D = E; } return D; };
    const A = hits(o.a, o.needA), D = hits(o.d, o.needD), melee = o.kind === 'melee', old = u.i; u.i = from; const te = melee && this.fallBack(e, from) === null, tu = melee && this.fallBack(u, e.i) === null; u.i = old; let kill = 0, lose = 0;
    A.forEach((p, a) => D.forEach((q, d) => { if (a >= e.hp || (te && a > d)) kill += p * q; if (d >= u.hp || (tu && d > a)) lose += p * q; })); return { kill, lose, te, tu };
  }
  // a horseman who has won his charge may ride away at once: open squares with no enemy beside them
  rides(u) { if (this.riding !== u.id) return []; const foes = this.army(1 - u.s); return [...this.reach(u).keys()].filter(i => i !== u.i && !foes.some(e => near(e.i, i) === 1)); }
  ride(u, to) { if (this.riding !== u.id) return null; if (to === u.i) { this.riding = null; return { path: null }; } if (!this.rides(u).includes(to)) return null; const path = this.path(u, to); u.i = to; this.riding = null; return { path }; }
  attack(u, e) {
    if (this.over || this.phase !== 'fight' || u.s !== this.side || u.done) return null;
    if (!this.canHit(u, u.i, e, !!u.moved)) return null;
    const o = this.odds(u, u.i, e, u.moved || 0), roll = n => Array.from({ length: n }, () => 1 + Math.floor(this.rand() * 6));
    const ra = roll(o.a), rd = roll(o.d), ha = ra.filter(v => v >= o.needA).length, hd = rd.filter(v => v >= o.needD).length;
    const res = { ...o, ra, rd, ha, hd, u: u.id, e: e.id, from: u.i, to: e.i }; e.hp -= ha; u.hp -= hd;
    if (o.kind === 'melee' && ha !== hd) { // the loser of a fight falls back
      const k = ha > hd ? e : u, way = k.hp > 0 ? this.fallBack(k, ha > hd ? u.i : e.i) : 'hold';
      if (way === null) { k.hp = 0; res.trapped = k.id; } else if (way !== 'hold') { res.back = { id: k.id, from: k.i, to: way }; k.i = way; }
    }
    res.eDead = e.hp <= 0; res.uDead = u.hp <= 0; this.units = this.units.filter(k => k.hp > 0);
    if ((res.eDead || res.back?.id === e.id) && !res.uDead && u.t === 'gajah' && o.kind === 'melee' && this.stepCost(u, u.i, res.to) < 99) { u.i = res.to; res.trample = true; }
    u.hit = 1; u.done = true; this.ready(); this.check(); this.riding = null;
    if (!this.over && u.t === 'berkuda' && !res.uDead && ha > hd && o.why.includes('Charge +2')) { this.riding = u.id; if (this.rides(u).length) res.ride = true; else this.riding = null; }
    return res;
  }
  finish(u) { u.done = true; this.left--; }
  strength(s) { return this.army(s).reduce((t, u) => t + u.hp, 0); }
  check() {
    if (this.over) return; const x = this.sc?.exit; if (x) { const k = this.units.find(u => u.t === 'raja' && u.s === x.side); if (k && Y(k.i) === x.row) { this.over = { winner: x.side, how: 'exit' }; return; } }
    const dead = [0, 1].map(s => !this.army(s).some(u => u.t === 'raja'));
    if (dead[0] || dead[1]) this.over = { winner: dead[0] && dead[1] ? null : dead[0] ? 1 : 0, how: 'raja' };
    else { const n = [0, 1].map(s => this.army(s).length === 1); if (n[0] || n[1]) this.over = { winner: n[0] && n[1] ? null : n[0] ? 1 : 0, how: 'alone' }; } // a king with no army left surrenders
  }
  endTurn() {
    if (this.over) return; const sc = this.sc, last = sc?.limit || LAST_ROUND;
    do { this.side = 1 - this.side; if (this.side === (this.first || 0) && ++this.round > last) { this.round = last; const [a, b] = [this.strength(0), this.strength(1)]; this.over = { winner: sc && sc.timeWin !== undefined ? sc.timeWin : a === b ? null : a > b ? 0 : 1, how: 'time' }; } }
    while (!this.over && sc?.asleep?.side === this.side && this.round <= sc.asleep.rounds); // an army taken by surprise misses its first turns
    this.phase = 'move'; this.riding = null;
    for (const k of this.units) { k.done = false; k.moved = 0; k.hit = 0; k.home = k.i; }
    for (const u of this.army(this.side)) if (this.map.g[u.i] === 'kampung') u.hp = Math.min(this.maxHp(u.s, u.t), u.hp + 1);
    if (sc && !this.over) this.arrive(); this.left = this.army(this.side).length;
  }
  // scenarios: fresh troops marching in, and villagers rising where a friend holds their village
  arrive() {
    const add = (t, i) => this.units.push({ id: this.nid++, s: this.side, t, i, home: i, hp: this.maxHp(this.side, t), done: false, moved: 0, hit: 0 }), sc = this.sc;
    for (const w of sc.relief || []) if (w.side === this.side && w.round === this.round) for (const t of w.units) { const i = w.at.find(i => !this.unitAt(i) && this.stepCost({ t, s: this.side }, i, i) < 99); if (i !== undefined) add(t, i); }
    if (sc.rise?.side === this.side) for (const u of this.army(this.side)) if (this.map.g[u.i] === 'kampung' && this.raised < sc.rise.most) { const i = near4(u.i).find(i => !this.unitAt(i) && this.map.g[i] !== 'sungai'); if (i !== undefined) { add('kerahan', i); this.raised++; } }
  }
}
// chance table for n dice hitting on `need`+ against hp: { exp: expected strength lost, kill }
const memo = {};
export function chance(n, need, hp) {
  const key = n * 1000 + need * 100 + hp; if (memo[key]) return memo[key];
  const p = (7 - need) / 6; let exp = 0, kill = 0, c = 1;
  for (let k = 0; k <= n; k++) { const pr = c * p ** k * (1 - p) ** (n - k); exp += pr * Math.min(k, hp); if (k >= hp) kill += pr; c = c * (n - k) / (k + 1); }
  return memo[key] = { exp, kill };
}
