// Catur Perang: the rules, following the Malay rulebook. No drawing here, so it also runs in Node.
export const H = 10, SMALL = 20, BIG = 30;
export let W = SMALL, POINTS = 45; export function setBoard(w) { W = w; POINTS = w === BIG ? 90 : 45; }
export const at = (x, y) => y * W + x, X = i => i % W, Y = i => (i / W) | 0;
export const TERRAIN = {
  padang: { ms: 'Padang', cost: 1, hit: 4, perk: 'Berkuda boleh menyerbu di sini.' },
  bukit: { ms: 'Bukit', cost: 2, hit: 5, perk: 'Jarak tembakan unit di atas bukit bertambah 1, dan tiada muka bumi yang menghalang pandangannya.' },
  hutan: { ms: 'Hutan', cost: 2, hit: 5, perk: 'Berkuda dan Meriam tidak boleh masuk. Unit yang menyerang keluar dari hutan mendapat +1 dadu.' },
  paya: { ms: 'Paya', cost: 1, hit: 4, stop: true, perk: 'Berkuda, Gajah dan Meriam tidak boleh masuk. Unit mesti berhenti sebaik sahaja masuk. −1 dadu bagi penyerang dan pihak yang bertahan.' },
  sungai: { ms: 'Sungai', cost: 2, hit: 3, perk: 'Berkuda dan Meriam tidak boleh masuk. Dari petak sungai ke petak sungai memerlukan 1 sahaja.' },
  jambatan: { ms: 'Jambatan', cost: 1, hit: 4, perk: 'Semua unit boleh menyeberang. Berkuda boleh menyerbu di sini.' },
  kampung: { ms: 'Perkampungan', cost: 1, hit: 5, perk: 'Unit anda di sini mendapat semula 1 Semangat sebelum fasa pergerakan.' },
};
const SEEOVER = { bukit: 1, hutan: 1, kampung: 1 }; // blocks line of sight
export const UNITS = { // m gerak, a serang, d tahan, hp Semangat, r jarak; v is only for the computer player
  raja: { ms: 'Raja', m: 2, a: 2, d: 2, hp: 3, v: 26, perk: 'Daulat: unit kawan di sebelahnya menyerang dengan +1 dadu. Tidak pernah berundur.' },
  hulubalang: { ms: 'Hulubalang', m: 2, a: 3, d: 3, hp: 3, v: 6, foot: 1, perk: 'Amuk: +1 dadu semasa menyerang atau bertahan apabila tinggal 1 Semangat.' },
  perajurit: { ms: 'Perajurit', m: 2, a: 2, d: 2, hp: 2, v: 3.5, foot: 1, perk: 'Membatalkan serbuan Berkuda.' },
  pemanah: { ms: 'Pemanah', m: 2, a: 2, d: 1, hp: 2, r: 3, v: 4, foot: 1, perk: 'Kurang 1 dadu jika menembak selepas bergerak.' },
  kerahan: { ms: 'Kerahan', m: 3, a: 1, d: 1, hp: 1, r: 2, v: 2.2, foot: 1, light: 1, perk: 'Dadu penuh walaupun selepas bergerak. Masuk hutan dengan 1 pergerakan. Tembakan mengenainya hanya pada 5 ke atas. Tidak boleh membentuk barisan.' },
  berkuda: { ms: 'Berkuda', m: 4, a: 3, d: 1, hp: 3, v: 6.2, perk: 'Serbu: +2 dadu, kemudian boleh menunggang pergi.' },
  gajah: { ms: 'Gajah', m: 2, a: 4, d: 3, hp: 4, v: 8, perk: 'Rempuh: apabila memusnahkan atau mengundurkan musuh dalam pertempuran jarak dekat, Gajah masuk ke petak musuh itu jika boleh.' },
  meriam: { ms: 'Meriam', m: 1, a: 2, d: 1, hp: 2, r: 4, min: 2, v: 6, perk: 'Mengabaikan perlindungan: sentiasa mengena pada 4 ke atas. Tidak boleh bergerak dan menembak dalam giliran yang sama.' },
};
export const FACTIONS = {
  Acheh: { color: '#2A2A2A', accent: '#C8352B', perk: 'Panglima', text: 'Hulubalang mendaki bukit dengan 1 pergerakan, dan mengamuk apabila tinggal 2 Semangat, bukan 1.', names: { raja: 'Sultan', hulubalang: 'Uleebalang', gajah: 'Po Meurah' } },
  Siak: { color: '#D9A92B', accent: '#7A1F1A', perk: 'Orang Sungai', text: 'Askar berjalan kaki masuk sungai dengan 1 pergerakan dan berlindung di situ: serangan hanya mengena pada 5 ke atas.', names: { raja: 'Yang Dipertuan', hulubalang: 'Dubalang', meriam: 'Lela' } },
  Kedah: { color: '#A8231F', accent: '#E2B33A', perk: 'Anak Bendang', text: 'Askar berjalan kaki tidak perlu berhenti di paya dan tidak kehilangan dadu di situ. Berkuda bergerak 5.', names: { raja: 'Sultan', hulubalang: 'Pahlawan', kerahan: 'Orang Bendang' } },
  Johore: { color: '#234C8F', accent: '#F0EBDD', perk: 'Anak Rimba', text: 'Askar berjalan kaki masuk hutan dengan 1 pergerakan.', names: { raja: 'Sultan', hulubalang: 'Bentara', kerahan: 'Orang Laut' } },
  Feringgi: { color: '#E9E2D0', accent: '#A8231F', perk: 'Bedil', text: 'Sehingga 3 Meriam, tetapi tiada Gajah.', names: { raja: 'Kapitan', hulubalang: 'Soldado', perajurit: 'Piqueiro', pemanah: 'Istinggar', kerahan: 'Auxiliar', berkuda: 'Cavaleiro', meriam: 'Bombarda' } },
  Ligor: { color: '#5A2E78', accent: '#D8A93A', perk: 'Gajah Perang', text: 'Sehingga 2 Gajah, setiap satu dengan 5 Semangat dan 4 dadu pertahanan.', names: { raja: 'Chao Phraya', hulubalang: 'Khun Phon', perajurit: 'Phrai', gajah: 'Chang Suek', meriam: 'Puen Yai' } },
};
export const nameOf = (f, t) => FACTIONS[f].names[t] || UNITS[t].ms;
// one unit's figures for one faction, as printed on its card
export const stats = (f, t) => ({ ...UNITS[t], ...(f === 'Acheh' && t === 'hulubalang' ? { perk: 'Amuk: +1 dadu semasa menyerang atau bertahan apabila tinggal 2 Semangat atau kurang. Mendaki bukit dengan 1 pergerakan.' } : {}), hp: UNITS[t].hp + (f === 'Ligor' && t === 'gajah' ? 1 : 0), d: UNITS[t].d + (f === 'Ligor' && t === 'gajah' ? 1 : 0), m: UNITS[t].m + (f === 'Kedah' && t === 'berkuda' ? 1 : 0) });
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function near4(i) { const o = []; if (X(i) > 0) o.push(i - 1); if (X(i) < W - 1) o.push(i + 1); if (i >= W) o.push(i - W); if (i < W * (H - 1)) o.push(i + W); return o; }
const beside = (a, b) => a !== b && Math.abs(X(a) - X(b)) <= 1 && Math.abs(Y(a) - Y(b)) <= 1;
export const near = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b))); // 1 = next to, diagonals too
export const dist = (a, b) => Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b));

// ---------- raising an army ----------
export const COST = { kerahan: 2, perajurit: 2, pemanah: 4, berkuda: 4, hulubalang: 4, gajah: 5, meriam: 7 };
const LIMIT = { kerahan: 3, perajurit: 6, pemanah: 3, berkuda: 3, hulubalang: 3, meriam: 2, gajah: 1 }, OWN = { Ligor: { gajah: 2 }, Feringgi: { gajah: 0, meriam: 3 } };
export const baseLimit = (f, t) => t === 'raja' ? 1 : OWN[f]?.[t] ?? LIMIT[t];
export const limitOf = (f, t) => baseLimit(f, t) * (W === BIG && t !== 'raja' ? 2 : 1);
export const costOf = a => Object.keys(COST).reduce((n, t) => n + COST[t] * (a[t] || 0), 0);
export const legal = (f, a) => !!a && Object.keys(a).every(t => t in COST && Number.isInteger(a[t]) && a[t] >= 0 && a[t] <= limitOf(f, t)) && costOf(a) <= POINTS && costOf(a) > 0;
export const standard = f => { const k = W === BIG ? 2 : 1, a = f === 'Feringgi' ? { perajurit: 3, pemanah: 2, berkuda: 2, hulubalang: 2, meriam: 2 } : { perajurit: 4, pemanah: 2, berkuda: 2, hulubalang: 2, meriam: 1, gajah: 1 }; for (const t in a) a[t] *= k; return a; };
// a computer general's army: random, but it leans towards units that suit the land
export function muster(f, map, r) {
  const n = t => map.g.filter(x => x === t).length / (W * H), rough = n('hutan') + n('paya') + n('sungai'), hill = n('bukit'), w = { kerahan: .8 + rough * 2, perajurit: 1.5 + rough * 2, pemanah: 1 + hill * 2, berkuda: Math.max(.2, 1.5 - rough * 3 - hill * 2), hulubalang: 1.2 + rough * 2, meriam: Math.max(.2, 1 + hill - rough * 1.5), gajah: 1.2 }, a = { kerahan: 0, perajurit: 2, pemanah: 1, berkuda: 0, hulubalang: 1, meriam: 0, gajah: 0 };
  for (;;) { const can = Object.keys(COST).filter(t => (a[t] || 0) < limitOf(f, t) && costOf(a) + COST[t] <= POINTS); if (!can.length) return a; let k = r() * can.reduce((x, t) => x + w[t], 0), t = can[0]; for (t of can) if ((k -= w[t]) <= 0) break; a[t]++; }
}
// where each unit starts: [unit, x, row], row 0 is the front. Shooters go behind, and whatever doesn't fit in front joins them.
export function deploy(a) { // foot soldiers in line in the middle, elephants beside them, horses on the wings
  const MID = [...Array(W).keys()].sort((a, b) => Math.abs(a - W / 2 + .4) - Math.abs(b - W / 2 + .4)), WING = W === BIG ? [6, 23, 7, 22, 5, 24, 4, 25, ...MID] : [3, 16, 4, 15, 2, 17, 5, 14, ...MID], off = l => l.map(x => x + Math.floor((W - 12) / 2)).concat(MID);
  const front = Array(W).fill(null), back = Array(W).fill(null); back[MID[0]] = 'raja';
  const put = (t, order, row, other) => { let x = order.find(k => !row[k]); if (x === undefined) { row = other; x = order.find(k => !row[k]); } row[x] = t; };
  for (const [t, order, row, other] of [['berkuda', WING, front, back], ['perajurit', MID, front, back], ['hulubalang', MID, front, back], ['gajah', MID, front, back], ['meriam', off([4, 7, 3, 8, 2, 9, 6, 1, 10, 0, 11, 5]), back, front], ['pemanah', off([3, 8, 6, 4, 2, 9, 7, 1, 10, 0, 11, 5]), back, front], ['kerahan', W === BIG ? [8, 21, 10, 19, 7, 22, ...MID] : WING.slice().reverse(), back, front]]) for (let k = 0; k < (a[t] || 0); k++) put(t, order, row, other);
  return [...front.map((t, x) => [t, x, 0]), ...back.map((t, x) => [t, x, 1])].filter(q => q[0]);
}

export class Game {
  constructor(o = {}) {
    if (o.state) { Object.assign(this, o.state); setBoard(this.map.w); this.reseed(); return; }
    setBoard(o.map.w); this.map = o.map; this.f = o.factions; this.units = []; this.round = 1; this.side = this.first = 0; this.phase = 'move'; this.over = null; this.dice = o.seed ?? 1; this.reseed();
    if (o.units) for (const [s, t, i, hp] of o.units) this.units.push({ id: this.units.length, s, t, i, hp: hp || this.maxHp(s, t), done: false });
    else for (const s of [0, 1]) for (const [t, x, row] of deploy(o.armies[s])) { const i = at(x, H - 2 + row); this.units.push({ id: this.units.length, s, t, i: this.near_(s, t, s ? W * H - 1 - i : i), hp: this.maxHp(s, t), done: false }); }
    const c = {}; for (const u of this.units) { u.home = u.i; u.n = c[u.s + u.t] = (c[u.s + u.t] || 0) + 1; } // n: the number under the figure, and its row on the card
    this.left = this.army(0).length; // units that can still move (or, in the attack phase, still attack)
  }
  near_(s, t, i) { const ok = k => !this.unitAt(k) && this.standOk(s, t, k); return ok(i) ? i : this.camp(s).filter(ok).sort((a, b) => dist(a, i) - dist(b, i))[0]; }
  standOk(s, t, i) { return this.map.g[i] !== 'sungai' && this.stepCost({ s, t }, i, i) < 99; } // may this unit start here?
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
  camp(s) { return [...Array(W * 2).keys()].map(i => s ? i : W * H - 1 - i); }
  place(u, i) { if (!this.camp(u.s).includes(i) || !this.standOk(u.s, u.t, i)) return false; const o = this.unitAt(i); if (o && o !== u && !this.standOk(o.s, o.t, u.i)) return false; if (o && o !== u) o.i = o.home = u.i; u.i = u.home = i; return true; }
  // foot soldiers side by side in a row stand in line
  inLine(u, i = u.i) { const solid = t => UNITS[t].foot && !UNITS[t].light; return !!solid(u.t) && this.units.some(k => k !== u && k.s === u.s && solid(k.t) && Y(k.i) === Y(i) && Math.abs(X(k.i) - X(i)) === 1); }
  // how many of side s's units stand around square i, u counted as standing on `from`
  around(s, i, u, from) { let n = u && near(from, i) === 1 ? 1 : 0; for (const k of this.units) if (k !== u && k.s === s && near(k.i, i) === 1) n++; return n; }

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
  // can u hit enemy e while standing on `from`? returns 'melee', 'shoot' or null. Range is counted in squares around the shooter
  canHit(u, from, e, moved) {
    const d = near(from, e.i), U = UNITS[u.t]; if (d === 1) return u.t === 'meriam' ? null : 'melee';
    if (!U.r || d > this.range(u, from) || (u.t === 'meriam' && moved)) return null; return this.sees(from, e.i) ? 'shoot' : null;
  }
  targets(u, from = u.i, moved = false) { return this.units.filter(e => e.s !== u.s && this.canHit(u, from, e, moved)); }
  // dice for both sides, with the reasons: [name, dice]
  odds(u, from, e, steps = 0) {
    const kind = this.canHit(u, from, e, steps > 0) || 'melee', melee = kind === 'melee', D = UNITS[e.t], ta = this.terr(from), td = this.terr(e.i), why = [], whyD = [], open = t => t === 'padang' || t === 'jambatan';
    const foot = q => UNITS[q.t].foot || q.t === 'raja', bog = q => !(this.f[q.s] === 'Kedah' && foot(q)), wet = ta === 'paya' || td === 'paya', baseD = D.d + (e.t === 'gajah' && this.f[e.s] === 'Ligor' ? 1 : 0), ring = this.around(u.s, e.i, u, from), others = this.around(u.s, e.i, null) - (near(u.i, e.i) === 1 ? 1 : 0);
    if (this.units.some(k => k.s === u.s && k.t === 'raja' && k !== u && near(k.i, from) === 1)) why.push(['Daulat', 1]);
    if (ta === 'hutan') why.push(['Gerila', 1]); if (this.amuk(u)) why.push(['Amuk', 1]); if (melee && this.inLine(u, from)) why.push(['Barisan', 1]);
    if (melee && others) why.push(['Serangan tepi', 1]); if (melee && ring >= 3) why.push(['Kepung', 2]);
    if (u.t === 'berkuda' && melee && steps && near(u.home, e.i) >= 2 && near(u.home, e.i) <= 4 && open(ta) && open(td) && e.t !== 'perajurit') why.push(['Serbu', 2]);
    if (!melee && steps && !UNITS[u.t].light) why.push(['Bergerak dan menembak', -1]); if (wet && bog(u)) why.push(['Paya', -1]);
    if (melee) { if (this.inLine(e)) whyD.push(['Barisan', 1]); if (this.amuk(e)) whyD.push(['Amuk', 1]); if (wet && bog(e)) whyD.push(['Paya', -1]); }
    const hitOn = (q, t) => t === 'sungai' && this.f[q.s] === 'Siak' && foot(q) ? 5 : TERRAIN[t].hit, sum = l => l.reduce((n, w) => n + w[1], 0); let needA = hitOn(e, td); if (!melee && D.light) needA = Math.max(5, needA); if (u.t === 'meriam') needA = 4;
    const baseA = UNITS[u.t].a; return { kind, baseA, baseD: melee ? baseD : 0, a: Math.max(1, baseA + sum(why)), d: melee ? Math.max(1, baseD + sum(whyD)) : 0, needA, needD: hitOn(u, ta), why, whyD };
  }
  // ---- first every unit may move, then every unit may attack
  move(u, to) {
    if (this.over || this.phase !== 'move' || u.s !== this.side || u.done) return null;
    const occ = this.occ(), R = this.reach(u, occ), r = R.get(to); if (!r || to === u.i) return null;
    const path = this.path(u, to, occ); u.i = to; u.moved = r.steps; this.finish(u); return { path };
  }
  toArms() { if (this.phase !== 'move' || this.over) return; this.phase = 'fight'; this.ready(); }
  ready() { this.left = 0; for (const u of this.army(this.side)) { if (!u.hit) u.done = !this.targets(u, u.i, !!u.moved).length; if (!u.done) this.left++; } }
  // where a beaten unit goes: a free square behind it, 'hold' for a Raja, null if there is no way out
  fallBack(u, foe) {
    if (u.t === 'raja') return 'hold'; const dx = Math.sign(X(u.i) - X(foe)), dy = Math.sign(Y(u.i) - Y(foe)), ways = dx && dy ? [[dx, dy], [0, dy], [dx, 0]] : dx ? [[dx, 0], [dx, 1], [dx, -1]] : [[0, dy], [1, dy], [-1, dy]];
    for (const [a, b] of ways) { const x = X(u.i) + a, y = Y(u.i) + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = at(x, y); if (this.unitAt(i)) continue; if (this.stepCost(u, u.i, i) < 99) return i; }
    return null;
  }
  // the chance that an attack removes each unit, falling back included
  forecast(u, from, e, o) {
    const hits = (n, need) => { const p = (7 - need) / 6; let D = [1]; for (let k = 0; k < n; k++) { const E = Array(D.length + 1).fill(0); D.forEach((v, j) => { E[j] += v * (1 - p); E[j + 1] += v * p; }); D = E; } return D; };
    const A = hits(o.a, o.needA), D = hits(o.d, o.needD), melee = o.kind === 'melee', old = u.i; u.i = from; const te = melee && this.fallBack(e, from) === null, tu = melee && this.fallBack(u, e.i) === null; u.i = old; let kill = 0, lose = 0;
    A.forEach((p, a) => D.forEach((q, d) => { if (a >= e.hp || (te && a > d)) kill += p * q; if (d >= u.hp || (tu && d > a)) lose += p * q; })); return { kill, lose, te, tu };
  }
  // a horseman whose charge struck home may ride away at once
  rides(u) { if (this.riding !== u.id) return []; return [...this.reach(u).keys()].filter(i => i !== u.i); }
  ride(u, to) { if (this.riding !== u.id) return null; if (to === u.i) { this.riding = null; return { path: null }; } if (!this.rides(u).includes(to)) return null; const path = this.path(u, to); u.i = to; this.riding = null; return { path }; }
  attack(u, e, forced) { // forced: the dice of a lesson
    if (this.over || this.phase !== 'fight' || u.s !== this.side || u.done) return null;
    if (!this.canHit(u, u.i, e, !!u.moved)) return null;
    const o = this.odds(u, u.i, e, u.moved || 0), roll = n => Array.from({ length: n }, () => 1 + Math.floor(this.rand() * 6));
    const ra = forced?.[0] || roll(o.a), rd = forced?.[1] || roll(o.d), ha = ra.filter(v => v >= o.needA).length, hd = rd.filter(v => v >= o.needD).length;
    const res = { ...o, ra, rd, ha, hd, u: u.id, e: e.id, from: u.i, to: e.i }; e.hp -= ha; u.hp -= hd;
    if (o.kind === 'melee' && ha !== hd) { // the loser of a fight falls back
      const k = ha > hd ? e : u, way = k.hp > 0 ? this.fallBack(k, ha > hd ? u.i : e.i) : 'hold';
      if (way === null) { k.hp = 0; res.trapped = k.id; } else if (way !== 'hold') { res.back = { id: k.id, from: k.i, to: way }; k.i = way; }
    }
    res.eDead = e.hp <= 0; res.uDead = u.hp <= 0; this.units = this.units.filter(k => k.hp > 0);
    if ((res.eDead || res.back?.id === e.id) && !res.uDead && u.t === 'gajah' && o.kind === 'melee' && this.stepCost(u, u.i, res.to) < 99) { u.i = res.to; res.trample = true; }
    u.hit = 1; u.done = true; this.ready(); this.check(); this.riding = null;
    if (!this.over && u.t === 'berkuda' && !res.uDead && ha > 0 && o.why.some(w => w[0] === 'Serbu')) { this.riding = u.id; if (this.rides(u).length) res.ride = true; else this.riding = null; }
    return res;
  }
  finish(u) { u.done = true; this.left--; }
  strength(s) { return this.army(s).reduce((t, u) => t + u.hp, 0); }
  check() {
    if (this.over) return; const lost = [0, 1].map(s => !this.army(s).some(u => u.t === 'raja')), alone = [0, 1].map(s => this.army(s).length === 1), pick = (l, how) => { if (l[0] || l[1]) this.over = { winner: l[0] && l[1] ? null : l[0] ? 1 : 0, how }; };
    pick(lost, 'raja'); if (!this.over) pick(alone, 'alone');
  }
  endTurn() {
    if (this.over) return; this.side = 1 - this.side; if (this.side === this.first) this.round++; this.phase = 'move'; this.riding = null; this.healed = [];
    for (const k of this.units) { k.done = false; k.moved = 0; k.hit = 0; k.home = k.i; }
    for (const u of this.army(this.side)) if (this.map.g[u.i] === 'kampung' && u.hp < this.maxHp(u.s, u.t)) { u.hp++; this.healed.push(u.id); } this.left = this.army(this.side).length;
  }
}
// the average number of hits, and the chance of enough of them
const memo = {};
export function chance(n, need, hp) {
  const key = n * 1000 + need * 100 + hp; if (memo[key]) return memo[key];
  const p = (7 - need) / 6; let exp = 0, kill = 0, c = 1;
  for (let k = 0; k <= n; k++) { const pr = c * p ** k * (1 - p) ** (n - k); exp += pr * Math.min(k, hp); if (k >= hp) kill += pr; c = c * (n - k) / (k + 1); }
  return memo[key] = { exp, kill };
}
