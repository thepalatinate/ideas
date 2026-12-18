// Heuristic computer opponent (ported from the balance simulator).
import { JAJAHAN, NODES, GOODS, BASIC_BUILD, nodeGives } from './data.js';

const rv = g => 0.30 * Math.max(0.15, (13 - g.round) / 12);
const resv = g => 0.50 * Math.max(0.15, (13 - g.round) / 12);
const left = g => 12 - g.round;

function jval(g, p, j) {
  const J = JAJAHAN[j]; const L = left(g);
  return (J.t * rv(g)) * L * 0.8 + (J.end || 0) + (J.entry && !g.entrepot(p) ? 0.8 : 0) + 0.4;
}
function laskarValue(g, p, name) {
  const s = g.laskarStats(name); const army = p.laskar.length; const L = left(g);
  let mil = (0.25 * s.A + 0.15 * s.D + 0.12 * s.mor) * (army < 2 ? 1.6 : army < 3 ? 1.1 : 0.5) * Math.max(0.2, L / 12 + 0.2);
  if (s.naval && !p.laskar.some(l => l.naval)) mil += 0.5 * Math.max(0.2, L / 12);
  if (army >= 3) mil -= rv(g) * L * 0.8;
  const own = s.unique && s.faction === p.faction ? 1 : 0;
  return own + mil;
}
function buildValue(g, p, card, j) {
  if (card.kind === 'U') return p.wonder ? 3 : 4;
  const L = left(g);
  let inc = { Kota: 1, Pelabohan: Object.keys(p.trade).length ? 1 : 0.4, Jelapang: g.taraf[j] === 'Ladang' ? 1.5 : 0.2, Kubu: 0.25, Parit: 0.25, Masjid: 0.5, Ketumbukan: 0.6, 'Gudang Senjata': 0.5 }[card.name] ?? 0;
  if (card.name === 'Lombong') inc = 2 + (['Bangka-Belitung', 'Sungai Ujong', 'Perak'].includes(j) ? 2 : 0) + (j === 'Ulu Pahang' ? 1 : 0);
  return 2 + (card.name === 'Gudang Senjata' ? 1 : 0) + inc * rv(g) * L * 0.85;
}

export function botAction(g, p) {
  const opts = []; const noise = () => (g.rand() - 0.5) * 0.25;
  const R = rv(g), G = resv(g), L = left(g);
  // Naung
  for (const o of g.naungOptions(p)) if (o.afford) opts.push([1 + jval(g, p, o.j) - o.cost * R - 1.5 * R + noise(), { type: 'naung', j: o.j }]);
  // Gempur
  const w = g.warOptions(p);
  const party = [...p.laskar].filter(l => l.ready && l.cur > 0).sort((a, b) => (b.A + (b.equip?.dA || 0)) * 2 + b.cur - ((a.A + (a.equip?.dA || 0)) * 2 + a.cur)).map(l => l.uid);
  for (const o of w.tw) {
    if (!o.afford) continue;
    const st = g.battleSetup(p, { kind: 'tw', j: o.j }, party); if (!st.party.length) continue;
    const pr = g.winProb(st, 30); if (pr < 0.55) continue;
    let gain = 2 + jval(g, p, o.j) + 0.5; if (o.nonadj && g.event !== 7) gain -= 1.2;
    opts.push([pr * gain - (1 - pr) * 1.3 - o.cost * R - 0.4 + noise(), { type: 'gempur', kind: 'tw', j: o.j, party }]);
  }
  for (const o of w.cw) {
    if (!o.afford) continue;
    const st = g.battleSetup(p, { kind: 'cw', node: o.node, owner: o.owner }, party); if (!st.party.length) continue;
    const pr = g.winProb(st, 30); if (pr < 0.55) continue;
    opts.push([pr * 2.6 - (1 - pr) * 1.3 - o.cost * R - 0.4 + noise(), { type: 'gempur', kind: 'cw', node: o.node, owner: o.owner, party }]);
  }
  for (const o of w.pacify) opts.push([1.4 + JAJAHAN[o.j].t * R * 2 + noise(), { type: 'gempur', kind: 'pacify', j: o.j }]);
  // Kerah
  for (const o of g.kerahOptions(p)) {
    if (!o.afford) continue;
    if (o.kind === 'laskar') opts.push([laskarValue(g, p, o.card.name) - o.cost * R + noise(), { type: 'kerah', uid: o.uid }]);
    else { const t = [...o.targets].sort((a, b) => buildValue(g, p, o.card, b) - buildValue(g, p, o.card, a))[0]; opts.push([buildValue(g, p, o.card, t) - o.cost * R - (o.kain || 0) * G + noise(), { type: 'kerah', uid: o.uid, target: t }]); }
  }
  // Taraf
  const t = g.tarafOptions(p);
  for (const o of t.equip) if (o.afford) { const s = g.equipStats(o.card.name); opts.push([(0.35 * s.dA + 0.2 * s.dD + 0.2 * s.dM) * Math.max(0.2, L / 12 + 0.2) - o.cost * R + noise(), { type: 'taraf', equip: o.uid }]); }
  for (const o of t.improve) if (o.afford) {
    const inc = o.name === 'Ladang' ? G * L * 0.9 + 0.3 : o.name === 'Pagar' ? 0.3 : 0.8;
    opts.push([1 + inc - o.cost * R - o.goods * G + noise(), { type: 'taraf', name: o.name, j: o.j }]);
  }
  // Dagang
  for (const o of g.dagangOptions(p)) {
    if (!o.afford) continue;
    const d = NODES[o.node]; const inc = o.tier >= 2 ? (R + G * 0.6) * L * 0.9 : 0.5;
    const dl = o.tier === 2 ? 1 : o.tier === 3 ? d.d3 : 0.4;
    opts.push([inc + dl + (o.node === 'China' && o.tier === 3 ? 2 * R * L : 0) - o.req.length * G * 0.7 - o.extra * R + noise(), { type: 'dagang', node: o.node, good: o.tier >= 2 ? botTradeGood(g, p, o.node) : undefined }]);
  }
  // Barter: buy goods for a blocked Dagang
  const b = g.barterInfo(p);
  if (b?.ok && p.ring >= b.cost + 3) {
    for (const o of g.dagangOptions(p)) {
      if (o.afford || o.why !== 'not enough goods') continue;
      const need = []; const have = { ...p.goods };
      for (const x of o.req) { if (have[x] > 0) have[x]--; else need.push(x); }
      if (need.length && need.length <= 3 && p.ring >= need.length * b.cost) { opts.push([0.8 * need.length * G + 0.3 - need.length * b.cost * R + noise(), { type: 'barter', buy: need }]); break; }
    }
  }
  // Jelajah
  const jo = g.jelajahOptions(p).filter(o => o.afford).map(o => {
    let v;
    if (o.card.kind === 'L') v = laskarValue(g, p, o.card.name) - o.cost * R;
    else if (o.card.kind === 'E') { const s = g.equipStats(o.card.name); v = 0.35 * s.dA + 0.2 * s.dD + 0.2 * s.dM - o.cost * R; }
    else { const tt = [...o.targets].sort((a, b) => buildValue(g, p, o.card, b) - buildValue(g, p, o.card, a))[0]; o.target = tt; v = buildValue(g, p, o.card, tt) - o.cost * R - (o.kain || 0) * G; }
    return [v, o];
  }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
  if (jo.length) {
    const picks = []; let ring = p.ring, val = 0; const used = new Set();
    for (const [v, o] of jo) { if (picks.length >= (g.event === 9 ? 3 : 2)) break; if (o.cost > ring || (o.target && used.has(o.target))) continue; picks.push({ uid: o.uid, target: o.target }); ring -= o.cost; val += v; if (o.target) used.add(o.target); }
    if (picks.length) opts.push([val + noise(), { type: 'jelajah', picks }]);
  }
  // Rencana
  if (!p.used.Rencana) opts.push([(0.15 + (p.hand.length < 3 ? 0.6 : 0.25)) * Math.max(0.3, L / 12) + noise(), { type: 'rencana' }]);
  // Johore Orang Laut: free move to an empty node (cheap, simple)
  opts.sort((a, b) => b[0] - a[0]);
  if (!opts.length || opts[0][0] < -0.3) return { type: 'skip' };
  return opts[0][1];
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

// Play one bot turn (handles Rencana's follow-up placement)
export function botTurn(g) {
  const p = g.current(); if (!p) return null;
  let a = botAction(g, p);
  let r = g.act(a);
  if (!r.ok) r = g.act({ type: 'skip' });
  if (g.pending && g.pending.type === 'rencanaPlace') g.act({ type: 'rencanaPlace', uids: botRencanaPlace(g, p, g.pending.n) });
  return r;
}

// Pick the good it is shortest of, favouring this Zaman's market demand.
export function botTradeGood(g, p, node) {
  const dm = g.demand[g.zaman()] || [];
  return nodeGives(node).map(k => [p.goods[k] - (dm.includes(k) ? 1.5 : 0) + g.rand() * 0.3, k]).sort((a, c) => a[0] - c[0])[0][1];
}
