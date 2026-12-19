// Computer opponents: three difficulties and three stances.
import { JAJAHAN, NODES, GOODS, nodeGives } from './data.js';

export const DIFFICULTY = {
  easy: { name: 'Raja Muda', en: 'Easy' },
  normal: { name: 'Sultan', en: 'Normal' },
  hard: { name: 'Maharaja', en: 'Hard' },
};
export const STANCE = {
  builder: { name: 'Sang Pembina', en: 'Builder', blurb: 'Builds, improves and raises its Wonder early; defends well and rarely attacks.' },
  conqueror: { name: 'Sang Penakluk', en: 'Conqueror', blurb: 'Grabs land, keeps a large army and attacks at lower odds. Turns to trade when boxed in.' },
  merchant: { name: 'Sang Saudagar', en: 'Mercantilist', blurb: 'Spreads across trade nodes, barters, hoards demanded goods and contests node majorities.' },
};
export const FACTION_STANCE = { Acheh: 'conqueror', Ligor: 'conqueror', Kedah: 'builder', Siak: 'builder', Feringgi: 'merchant', Johore: 'merchant' };

// how much each stance values each kind of move (multiplies the gain, not the cost)
const W = {
  conqueror: { naung: 1.35, war: 1.4, cwar: 1.0, army: 1.35, build: 0.85, taraf: 0.85, trade: 0.75, barter: 0.75, cards: 1.0, demand: 1.0, threshold: 0.55, armyTarget: 4 },
  builder: { naung: 1.0, war: 0.6, cwar: 0.6, army: 1.0, build: 2.2, taraf: 1.8, trade: 0.9, barter: 0.9, cards: 1.4, demand: 1.1, threshold: 0.65, armyTarget: 3 },
  merchant: { naung: 1.3, war: 0.75, cwar: 1.5, army: 1.4, build: 0.9, taraf: 1.05, trade: 1.6, barter: 1.5, cards: 0.9, demand: 1.5, threshold: 0.6, armyTarget: 4 },
};
const D = {
  easy: { noise: 1.4, slip: 0.3, idle: 0.2, threshold: 0.25, samples: 8, demandAware: false, lookahead: false, watch: false },
  normal: { noise: 0.25, slip: 0, threshold: 0, samples: 30, demandAware: true, lookahead: false, watch: false },
  hard: { noise: 0.05, slip: 0, threshold: 0, samples: 40, demandAware: true, lookahead: true, watch: true },
};

export function profile(g, p) {
  const ai = p.ai || {};
  let stance = ai.stance && W[ai.stance] ? ai.stance : FACTION_STANCE[p.faction] || 'builder';
  if (p.shift && p.shift.z === g.zaman()) stance = p.shift.to;
  const diff = D[ai.diff] ? ai.diff : 'normal';
  return { stance, diff, w: W[stance], d: D[diff] };
}

// floors match the end-of-game treasury: 20 Ringgit or 4 goods = 1 Daulat
const rv = g => Math.max(0.05, 0.30 * Math.max(0.15, (13 - g.round) / 12));
const resv = g => Math.max(0.25, 0.50 * Math.max(0.15, (13 - g.round) / 12));
const left = g => 12 - g.round;
const leader = g => g.players.reduce((a, b) => (b.daulat > a.daulat ? b : a));

function jval(g, p, j) {
  const J = JAJAHAN[j]; const L = left(g);
  return (J.t * rv(g)) * L * 0.8 + (J.end || 0) + (J.entry && !g.entrepot(p) ? 0.8 : 0) + 0.4;
}
function laskarGain(g, p, name, target) {
  const s = g.laskarStats(name); const army = p.laskar.length; const L = left(g);
  let mil = (0.25 * s.A + 0.15 * s.D + 0.12 * s.mor) * (army < target - 1 ? 1.6 : army < target ? 1.1 : 0.5) * Math.max(0.2, L / 12 + 0.2);
  if (s.naval && !p.laskar.some(l => l.naval)) mil += 0.5 * Math.max(0.2, L / 12);
  return (s.unique && s.faction === p.faction ? 1 : 0) + mil;
}
const upkeepCost = (g, p) => (p.laskar.length >= 3 ? rv(g) * left(g) * 0.8 : 0);
function buildGain(g, p, card, j) {
  if (card.kind === 'U') return p.wonder ? 3 : 4;
  const L = left(g);
  let inc = { Kota: 1, Pelabohan: Object.keys(p.trade).length ? 1 : 0.4, Jelapang: g.taraf[j] === 'Ladang' ? 1.5 : 0.2, Kubu: 0.25, Parit: 0.25, Masjid: 0.5, Ketumbukan: 0.6, 'Gudang Senjata': 0.5 }[card.name] ?? 0;
  if (card.name === 'Lombong') inc = 2 + (['Bangka-Belitung', 'Sungai Ujong', 'Perak'].includes(j) ? 2 : 0) + (j === 'Ulu Pahang' ? 1 : 0);
  return 2 + (card.name === 'Gudang Senjata' ? 1 : 0) + inc * rv(g) * L * 0.85;
}
// value of spending goods: demanded goods are worth more to a demand-aware AI late in a Zaman
function goodsCost(g, p, list, pr) {
  const G = resv(g); const dm = pr.d.demandAware ? g.demand[g.zaman()] || [] : [];
  const late = ((g.round - 1) % 4) / 3;
  return list.reduce((s, k) => s + G * (dm.includes(k) ? 1 + 0.6 * late * pr.w.demand : 1), 0);
}

// Every legal move with its gain (by kind) and cost.
function candidates(g, p, pr) {
  const out = []; const add = (cat, gain, cost, action) => out.push({ cat, gain, cost, action });
  const R = rv(g), G = resv(g), L = left(g); const w = pr.w;
  for (const o of g.naungOptions(p)) if (o.afford) add('naung', 1 + jval(g, p, o.j), o.cost * R + 1.5 * R, { type: 'naung', j: o.j });
  const war = g.warOptions(p);
  const party = [...p.laskar].filter(l => l.ready && l.cur > 0).sort((a, b) => (b.A + (b.equip?.dA || 0)) * 2 + b.cur - ((a.A + (a.equip?.dA || 0)) * 2 + a.cur)).map(l => l.uid);
  const th = Math.min(0.9, w.threshold + pr.d.threshold); const lead = leader(g);
  const grudgeBonus = owner => (owner !== undefined && p.grudge[owner] >= g.round ? 0.8 : 0);
  const leadBonus = owner => (pr.d.watch && owner !== undefined && g.players[owner] === lead && lead !== p && lead.daulat >= p.daulat ? 0.6 : 0);
  for (const o of war.tw) {
    if (!o.afford) continue;
    const st = g.battleSetup(p, { kind: 'tw', j: o.j }, party); if (!st.party.length) continue;
    const prb = g.winProb(st, pr.d.samples); if (prb < th) continue;
    let gain = 2 + jval(g, p, o.j) + 0.5 + grudgeBonus(o.owner) + leadBonus(o.owner); if (o.nonadj && g.event !== 7) gain -= 1.2;
    add('war', prb * gain, (1 - prb) * 1.3 + o.cost * R + 0.4, { type: 'gempur', kind: 'tw', j: o.j, party });
  }
  for (const o of war.cw) {
    if (!o.afford) continue;
    const st = g.battleSetup(p, { kind: 'cw', node: o.node, owner: o.owner }, party); if (!st.party.length) continue;
    const prb = g.winProb(st, pr.d.samples); if (prb < th) continue;
    add('cwar', prb * (2.6 + grudgeBonus(o.owner) + leadBonus(o.owner)), (1 - prb) * 1.3 + o.cost * R + 0.4, { type: 'gempur', kind: 'cw', node: o.node, owner: o.owner, party });
  }
  for (const o of war.pacify) add('taraf', 1.4 + JAJAHAN[o.j].t * R * 2, 2 * R + G, { type: 'gempur', kind: 'pacify', j: o.j });
  for (const o of g.kerahOptions(p)) {
    if (!o.afford) continue;
    if (o.kind === 'laskar') add('army', laskarGain(g, p, o.card.name, w.armyTarget), o.cost * R + upkeepCost(g, p), { type: 'kerah', uid: o.uid });
    else { const t = [...o.targets].sort((a, b) => buildGain(g, p, o.card, b) - buildGain(g, p, o.card, a))[0]; add('build', buildGain(g, p, o.card, t), o.cost * R + (o.kain ? goodsCost(g, p, Array(o.kain).fill('Kain'), pr) : 0), { type: 'kerah', uid: o.uid, target: t }); }
  }
  const t = g.tarafOptions(p);
  for (const o of t.equip) if (o.afford) { const s = g.equipStats(o.card.name); add('army', (0.35 * s.dA + 0.2 * s.dD + 0.2 * s.dM) * Math.max(0.2, L / 12 + 0.2), o.cost * R, { type: 'taraf', equip: o.uid }); }
  for (const o of t.improve) if (o.afford) {
    const inc = o.name === 'Ladang' ? G * L * 0.9 + 0.3 : o.name === 'Pagar' ? 0.3 : 0.8;
    add('taraf', 1 + inc, o.cost * R + o.goods * G, { type: 'taraf', name: o.name, j: o.j });
  }
  for (const o of g.dagangOptions(p)) {
    if (!o.afford) continue;
    const d = NODES[o.node]; const inc = o.tier >= 2 ? (R + G * 0.6) * L * 0.9 : 0.5 + (pr.stance === 'merchant' ? 0.4 : 0);
    const dl = o.tier === 2 ? 1 : o.tier === 3 ? d.d3 : 0.4;
    add('trade', inc + dl + (o.node === 'China' && o.tier === 3 ? 2 * R * L : 0), goodsCost(g, p, o.req, pr) * 0.7 + o.extra * R, { type: 'dagang', node: o.node, good: o.tier >= 2 ? botTradeGood(g, p, o.node, pr) : undefined });
  }
  const b = g.barterInfo(p);
  if (b?.ok && p.ring >= b.cost + 3) {
    // buy goods for a blocked trade move, or (demand-aware) top up a demand set near the end of a Zaman
    for (const o of g.dagangOptions(p)) {
      if (o.afford || o.why !== 'not enough goods') continue;
      const need = []; const have = { ...p.goods };
      for (const x of o.req) { if (have[x] > 0) have[x]--; else need.push(x); }
      if (need.length && need.length <= 3 && p.ring >= need.length * b.cost) { add('barter', 0.8 * need.length * G + 0.3, need.length * b.cost * R, { type: 'barter', buy: need }); break; }
    }
    const dm = g.demand[g.zaman()] || [];
    if (pr.d.demandAware && dm.length && (g.round % 4 === 0 || g.round % 4 === 3)) {
      const have = dm.reduce((s, k) => s + p.goods[k], 0); const short = (3 - (have % 3)) % 3;
      if (short && short <= 2 && p.ring >= short * b.cost) add('barter', 1.0 * pr.w.demand, short * b.cost * R, { type: 'barter', buy: Array(short).fill(dm[0]) });
    }
  }
  const jo = g.jelajahOptions(p).filter(o => o.afford).map(o => {
    let v;
    if (o.card.kind === 'L') v = laskarGain(g, p, o.card.name, w.armyTarget) * w.army - o.cost * R - upkeepCost(g, p);
    else if (o.card.kind === 'E') { const s = g.equipStats(o.card.name); v = (0.35 * s.dA + 0.2 * s.dD + 0.2 * s.dM) * w.army - o.cost * R; }
    else { const tt = [...o.targets].sort((a, c) => buildGain(g, p, o.card, c) - buildGain(g, p, o.card, a))[0]; o.target = tt; v = buildGain(g, p, o.card, tt) * w.build - o.cost * R - (o.kain || 0) * G; }
    return [v, o];
  }).filter(x => x[0] > 0).sort((a, c) => c[0] - a[0]);
  if (jo.length) {
    const picks = []; let ring = p.ring, val = 0; const used = new Set();
    for (const [v, o] of jo) { if (picks.length >= (g.event === 9 ? 3 : 2)) break; if (o.cost > ring || (o.target && used.has(o.target))) continue; picks.push({ uid: o.uid, target: o.target }); ring -= o.cost; val += v; if (o.target) used.add(o.target); }
    if (picks.length) add('cards', val, 0, { type: 'jelajah', picks });
  }
  if (!p.used.Rencana) add('cards', (0.15 + (p.hand.length < 3 ? 0.6 : 0.25) + (pr.stance === 'builder' && !p.hand.some(c => c.kind === 'B' || (c.kind === 'U' && c.faction === p.faction)) ? 0.5 : 0)) * Math.max(0.3, L / 12), 0, { type: 'rencana' });
  return out;
}

// Position score used by the Maharaja's look-ahead
function position(g, p) {
  const L = left(g), R = rv(g), G = resv(g); const dm = g.demand[g.zaman()] || [];
  let v = p.daulat + p.ring * R * 0.9;
  for (const k of GOODS) v += p.goods[k] * G * (dm.includes(k) ? 1.3 : 1);
  for (const j of g.controlled(p)) v += jval(g, p, j);
  for (const j of p.jaj) if (j in g.dahagi) v -= 0.8 * g.dahagi[j];
  for (const [n, t] of Object.entries(p.trade)) if (t >= 2) v += ((t - 1) * R + G * 0.6) * L * 0.9;
  v += p.laskar.reduce((s, l) => s + 0.12 * (l.A + l.D) + 0.05 * l.cur, 0);
  return v;
}
function relative(g, p) {
  const others = g.players.filter(q => q !== p).map(q => position(g, q));
  return position(g, p) - 0.35 * Math.max(...others);
}
function rollout(g, p, action, seed) {
  const c = g.clone(seed); const me = c.players[p.idx]; const r = c.round;
  for (const q of c.players) q.ai = { ...(q.ai || {}), diff: 'normal', fast: true };
  const res = c.act(action); if (!res.ok) return -1e9;
  if (c.pending?.type === 'rencanaPlace') c.act({ type: 'rencanaPlace', uids: botRencanaPlace(c, me, c.pending.n) });
  let guard = 0;
  while (c.phase === 'mandat' && c.round === r && guard++ < 60) botTurn(c);
  return relative(c, me);
}

export function botAction(g, p) {
  const pr = profile(g, p);
  if (p.ai?.fast) pr.d = { ...D.normal, samples: 10 };
  // an expansionist with nowhere to go turns to trade for the rest of the Zaman
  if (pr.stance === 'conqueror' && !p.shift) {
    const w = g.warOptions(p);
    if (g.round > 2 && !g.naungOptions(p).length && !w.tw.length) p.shift = { z: g.zaman(), to: 'merchant' };
  }
  const cand = candidates(g, p, pr);
  const scored = cand.map(c => ({ ...c, score: c.gain * (pr.w[c.cat] ?? 1) - c.cost + (g.rand() - 0.5) * pr.d.noise })).sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score < -0.3) return { type: 'skip' };
  if (pr.d.idle && g.rand() < pr.d.idle) return { type: 'skip' };
  if (pr.d.slip && g.rand() < pr.d.slip) { const top = scored.slice(0, Math.min(5, scored.length)).filter(s => s.score > -0.3); if (top.length) return top[Math.floor(g.rand() * top.length)].action; }
  if (pr.d.lookahead && !p.ai?.fast && scored.length > 1) {
    const top = scored.slice(0, 4); const base = Math.floor(g.rand() * 1e9);
    let best = null, bv = -1e18;
    for (const [i, c] of top.entries()) {
      let v = 0; for (let k = 0; k < 3; k++) v += rollout(g, p, c.action, base + i * 7 + k);
      v = v / 3 + c.score * 0.15;
      if (v > bv) { bv = v; best = c; }
    }
    return best.action;
  }
  return scored[0].action;
}

export function botRencanaPlace(g, p, n) {
  const keep = c => {
    if (c.kind === 'L') return c.unique && c.faction !== p.faction ? 0.2 : 1 + (c.faction === p.faction ? 1 : 0);
    if (c.kind === 'U') return c.faction === p.faction ? 3 : -1;
    if (c.kind === 'E') return c.faction && c.faction !== p.faction ? -1 : 0.6;
    return 1.5;
  };
  return [...p.hand].sort((a, b) => keep(a) - keep(b)).slice(0, n).map(c => c.uid);
}

// Garrison plan: stance decides how much of the army stays home; border land with buildings comes first.
const GARRISON_SHARE = { builder: 0.35, merchant: 0.4, conqueror: 0.25 };
export function botDeployPlan(g, p, pr = profile(g, p)) {
  if (!g.opts.posts || p.used.Deploy || p.laskar.length < 2) return null;
  const threat = j => g.players.filter(q => q !== p && g.reach(q, j, true).ok).length;
  const worth = j => jval(g, p, j) + (g.build[j] ? 1.5 : 0) + (g.taraf[j] ? 1 : 0);
  const spots = p.jaj.map(j => [j, threat(j) ? worth(j) * (0.6 + 0.4 * threat(j)) : 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const share = (g.opts.gshare || GARRISON_SHARE)[pr.stance];
  const n = Math.min(Math.round(p.laskar.length * share), spots.length * 2);
  const keepers = [...p.laskar].filter(l => !l.naval).sort((a, b) => (b.D - b.A) - (a.D - a.A) || b.cur - a.cur).slice(0, n);
  const want = new Map(p.laskar.map(l => [l.uid, null]));
  let k = 0; for (let pass = 0; pass < 2; pass++) for (const [j] of spots) if (k < keepers.length) want.set(keepers[k++].uid, j);
  const moves = p.laskar.filter(l => (l.post || null) !== want.get(l.uid)).map(l => ({ uid: l.uid, post: want.get(l.uid) }));
  return moves.length ? { type: 'deploy', moves } : null;
}

// Play one bot turn (handles Rencana's follow-up placement)
export function botTurn(g) {
  const p = g.current(); if (!p) return null;
  const dp = botDeployPlan(g, p); if (dp) g.act(dp);
  const a = botAction(g, p);
  let r = g.act(a);
  if (!r.ok) r = g.act({ type: 'skip' });
  if (g.pending && g.pending.type === 'rencanaPlace') g.act({ type: 'rencanaPlace', uids: botRencanaPlace(g, p, g.pending.n) });
  return r;
}

// Pick the good it is shortest of, favouring this Zaman's market demand.
export function botTradeGood(g, p, node, pr) {
  const dm = (!pr || pr.d.demandAware) ? g.demand[g.zaman()] || [] : [];
  return nodeGives(node).map(k => [p.goods[k] - (dm.includes(k) ? 1.5 : 0) + g.rand() * 0.3, k]).sort((a, c) => a[0] - c[0])[0][1];
}
