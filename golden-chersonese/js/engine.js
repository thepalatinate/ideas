// War of the Golden Chersonese — rules engine (v2.4). Pure logic, no DOM.
import {
  GOODS, GOOD_NAME, FACTIONS, HOMES, JAJAHAN, ADJ, BASIC_LASKAR, UNIQUE_LASKAR, BASIC_EQUIP, UNIQUE_EQUIP,
  BASIC_BUILD, UNIQUE_BUILD, TARAF, NODES, nodeCost, nodeGives, EVENTS, PENINSULA_FACTIONS,
} from './data.js';

// ---------- random ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const EMPTY_GOODS = () => Object.fromEntries(GOODS.map(g => [g, 0]));
const sum = a => a.reduce((x, y) => x + y, 0);
const EVENT_LASTS = Object.fromEntries(Object.entries(EVENTS).map(([k, v]) => [k, v.lasts]));

export class Game {
  constructor(config) {
    // config: { seats: [{ faction, name, bot }], seed }
    this.seed = config.seed ?? Math.floor(Math.random() * 1e9);
    this.rand = mulberry32(this.seed);
    this.uid = 1;
    this.n = config.seats.length;
    this.players = config.seats.map((s, i) => ({
      idx: i, faction: s.faction, name: s.name || s.faction, bot: !!s.bot,
      ring: 6, goods: EMPTY_GOODS(), daulat: 0, hand: [], laskar: [], jaj: [], trade: {},
      wonder: false, uniques: [], tradeGood: {}, used: {}, firsts: {}, src: {}, pangkor: null, ai: s.ai || null, grudge: {},
    }));
    for (const p of this.players) for (const g of FACTIONS[p.faction].goods) p.goods[g] += 1;
    // seat compensation: 0,1,2,3 Daulat clockwise from first player (seat 0 starts)
    this.players.forEach((p, i) => { if (i) this.gain(p, i, 'Starting seat'); });
    this.inPlay = new Set(Object.keys(JAJAHAN).filter(j => this.n > 2 || JAJAHAN[j].r === 'P'));
    this.owner = {}; this.naung = {}; this.dahagi = {}; this.build = {}; this.taraf = {};
    this.nodes = Object.fromEntries(Object.keys(NODES).map(k => [k, { 1: [], 2: [], 3: [] }]));
    this.log = []; this.round = 0; this.phase = 'setup'; this.pass = 0; this.cursor = 0;
    this.first = 0; this.lasting = []; this.demand = {}; this.decisions = []; this.pending = null;
    this.flags = {}; this.lastBattle = null; this.winner = null;
    this.opts = { hits: true, posts: true, ...(config.opts || {}) }; this.stats = { tw: 0, conquests: 0, razed: 0, captured: 0 }; this.truce = {}; this.breach = {};
    this.makeDeck();
    for (const p of this.players) for (let k = 0; k < 6; k++) this.drawTo(p);
    this.alam = []; for (let k = 0; k < 3; k++) { const c = this.draw(); if (c) this.alam.push(c); }
    this.makeEvents();
    this.say(`A new game begins with ${this.players.map(p => p.name + ' (' + p.faction + ')').join(', ')}.`, 'sys');
  }

  // Deep copy for AI look-ahead: no log, its own random stream.
  clone(seed) {
    const c = Object.create(Game.prototype);
    for (const [k, v] of Object.entries(this)) { if (typeof v === 'function' || k === 'log') continue; c[k] = structuredClone(v); }
    c.log = []; c.rand = mulberry32(seed); c.sim = true; return c;
  }

  // ---------- setup helpers ----------
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  card(kind, name, extra = {}) { return { uid: this.uid++, kind, name, ...extra }; }
  makeDeck() {
    let basic = [];
    for (const [n, d] of Object.entries(BASIC_LASKAR)) for (let i = 0; i < d.qty; i++) basic.push(this.card('L', n, { cost: d.cost }));
    for (const [n, d] of Object.entries(BASIC_EQUIP)) for (let i = 0; i < d.qty; i++) basic.push(this.card('E', n, { cost: d.cost }));
    for (const [n, d] of Object.entries(BASIC_BUILD)) for (let i = 0; i < d.qty; i++) basic.push(this.card('B', n, { cost: d.cost }));
    this.shuffle(basic);
    const deck = basic.slice(0, { 2: 30, 3: 35, 4: 40 }[this.n]);
    for (const p of this.players) {
      const f = p.faction;
      for (const u of UNIQUE_LASKAR[f]) deck.push(this.card('L', u[0], { cost: u[2], faction: f, unique: true }));
      for (const u of UNIQUE_EQUIP[f]) deck.push(this.card('E', u[0], { cost: 3, faction: f, unique: true }));
      for (const u of UNIQUE_BUILD[f]) deck.push(this.card('U', u[0], { cost: 6, faction: f, unique: true }));
    }
    this.deck = this.shuffle(deck); this.discard = [];
  }
  makeEvents() {
    const z1 = this.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 3);
    const z2 = this.shuffle([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]).slice(0, 4);
    const z3 = this.shuffle([21, 22, 23, 24, 25, 26, 27, 28, 29]).slice(0, 3);
    this.events = [1, ...z1, ...z2, ...z3, 30];
  }
  draw() {
    if (!this.deck.length) { if (!this.discard.length) return null; this.deck = this.shuffle(this.discard); this.discard = []; }
    return this.deck.pop();
  }
  drawTo(p) { const c = this.draw(); if (c) p.hand.push(c); return c; }

  // ---------- info ----------
  say(text, cls = '') { this.log.push({ round: this.round, text, cls }); }
  zaman() { return Math.min(3, Math.floor((Math.max(1, this.round) - 1) / 4) + 1); }
  ev(n) { return this.event === n || this.lasting.some(l => l.n === n); }
  has(f) { return this.players.some(p => p.faction === f); }
  pl(f) { return this.players.find(p => p.faction === f); }
  home(p) { return FACTIONS[p.faction].home; }
  homeRegion(p) { return FACTIONS[p.faction].region; }
  controlled(p) { return p.jaj.filter(j => !(j in this.dahagi)); }
  ownerOf(j) { const o = this.owner[j]; return o === undefined ? null : this.players[o]; }
  gain(p, n, src) { const before = p.daulat; p.daulat = Math.max(0, p.daulat + n); p.src[src] = (p.src[src] || 0) + (p.daulat - before); }
  goodsTotal(p) { return sum(Object.values(p.goods)); }
  storageCap(p) { return 4 + (p.jaj.some(j => this.build[j] === 'Gudang Senjata') ? 2 : 0); }
  isFirst(p, key) { return !p.firsts[key]; }
  markFirst(p, key) { p.firsts[key] = true; }
  laskarStats(name, faction) {
    if (BASIC_LASKAR[name]) { const d = BASIC_LASKAR[name]; return { type: d.type, cost: d.cost, mor: d.mor, A: d.A, D: d.D, naval: !!d.naval, text: d.text }; }
    for (const [f, arr] of Object.entries(UNIQUE_LASKAR)) for (const u of arr) if (u[0] === name) return { type: u[1], cost: u[2], mor: u[3], A: u[4], D: u[5], naval: u[6], text: u[7], faction: f, unique: true };
    return null;
  }
  equipStats(name) {
    if (BASIC_EQUIP[name]) return BASIC_EQUIP[name];
    for (const [f, arr] of Object.entries(UNIQUE_EQUIP)) for (const u of arr) if (u[0] === name) return { cost: 3, dA: u[1], dD: u[2], dM: u[3], faction: f, text: (u[1] ? '+1 Attack Die. ' : '') + (u[2] ? '+1 Defence Die. ' : '') + (u[3] ? '+1 Morale. ' : '') };
    return null;
  }
  cardText(c) {
    if (c.kind === 'L') return this.laskarStats(c.name)?.text || '';
    if (c.kind === 'E') return this.equipStats(c.name)?.text || '';
    if (c.kind === 'B') return BASIC_BUILD[c.name]?.text || '';
    if (c.kind === 'U') { for (const u of UNIQUE_BUILD[c.faction]) if (u[0] === c.name) return u[1]; }
    return '';
  }
  hasUnique(p, name) { return p.uniques.includes(name); }

  // ---------- map ----------
  neighbours(s) { return Object.keys(ADJ[s] || {}); }
  mine(p, s) { return s === this.home(p) || this.owner[s] === p.idx; }
  adjacentTo(p, j) {
    const lock = this.ev(19);
    return this.neighbours(j).some(n => {
      if (!this.mine(p, n)) return false;
      if (lock) { const r = n in JAJAHAN ? JAJAHAN[n].r : FACTIONS[HOMES[n].faction].region; if (r !== JAJAHAN[j].r) return false; }
      return true;
    });
  }
  readyNaval(p) { return p.laskar.some(l => l.ready && l.naval && l.cur > 0 && !l.post); }
  warParty(p) { return p.laskar.filter(l => !l.post); }
  garrison(p, j) { return p.laskar.filter(l => l.post === j); }
  reach(p, j, forWar = false) {
    if (!this.inPlay.has(j)) return { ok: false, why: 'not in play' };
    if (this.ev(19)) {
      const sameRegion = this.homeRegion(p) === JAJAHAN[j].r || p.jaj.some(x => JAJAHAN[x].r === JAJAHAN[j].r);
      if (!sameRegion) return { ok: false, why: 'British-Dutch Treaty: no crossing between regions' };
    }
    let adj = this.adjacentTo(p, j);
    if (forWar && this.event === 12 && p.faction === 'Siak' && this.ownerOf(j)?.faction === 'Johore') adj = true;
    if (forWar && j === 'Riau Islands' && !this.readyNaval(p)) return { ok: false, why: 'Riau Islands can only be attacked with Orang Laut or Kapal Perang' };
    if (adj) return { ok: true, nonadj: false };
    if (this.readyNaval(p)) return { ok: true, nonadj: true };
    return { ok: false, why: 'not adjacent (needs a ready Orang Laut or Kapal Perang)' };
  }
  entrepot(p) {
    const c = this.controlled(p);
    if (p.faction === 'Feringgi' && c.length >= 1) return true;
    return c.some(j => JAJAHAN[j].entry) && c.length >= 2;
  }

  // ---------- income tracks ----------
  income(p) {
    const parts = []; const goods = EMPTY_GOODS(); let ring = 0;
    const R = (n, why) => { if (n) { ring += n; parts.push([why, n, 'R']); } };
    const G = (g, n, why) => { if (n) { goods[g] += n; parts.push([why, n, g]); } };
    const f = FACTIONS[p.faction];
    R(4, 'Tanah Air income');
    for (const g of f.goods) G(g, 1, 'Home goods');
    const ctl = this.controlled(p); const set = new Set(p.jaj);
    for (const j of ctl) {
      const J = JAJAHAN[j]; R(J.t, j);
      const b = this.build[j], t = this.taraf[j];
      if (t === 'Ladang') { if (b === 'Jelapang') R(2, `${j} Jelapang`); else G(J.g, 1, `${j} Ladang`); }
      if (b === 'Kota') R(1, `${j} Kota`);
      if (b === 'Pelabohan' && Object.keys(p.trade).length) R(1, `${j} Pelabohan`);
      if (b === 'Lombong') {
        R(2, `${j} Lombong`);
        if (['Bangka-Belitung', 'Sungai Ujong', 'Perak'].includes(j)) R(2, `${j} ability`);
        if (j === 'Ulu Pahang') R(1, `${j} ability`);
        if (this.ev(24) && J.g === 'Timah') R(1, 'Tin-Mining Boom');
      }
      if (j === 'Pasai' && ['Pidie', 'Gayo', 'Aru'].some(x => set.has(x))) R(1, 'Pasai ability');
      if ((j === 'Kampar' || j === 'Muar') && this.neighbours(j).some(n => set.has(n))) R(1, `${j} ability`);
      if (j === 'Palembang' || j === 'Lampung') R(1, `${j} ability`);
      if (j === 'Temasek' && (set.has('Pulau Pinang') || set.has('Riau Islands'))) R(2, 'Temasek ability');
      if (j === 'Pulau Pinang' && set.has('Temasek')) R(1, 'Pulau Pinang ability');
      if (j === 'Pantai Timur' && (set.has('Pattani') || set.has('Singgora'))) R(1, 'Pantai Timur ability');
      if (j === 'Singgora' && (set.has('Pattani') || set.has('Thrang-Setul'))) R(1, 'Singgora ability');
      if (j === 'Pulau Pinang' && this.ev(15)) R(1, 'Opening of Penang');
      if (j === 'Temasek' && this.ev(18)) R(1, 'Opening of Singapore');
      if ((j === 'Pulau Pinang' || j === 'Temasek') && this.ev(20)) R(1, 'Straits Settlements');
    }
    if (p.faction === 'Siak') {
      const sum_ = ctl.filter(j => JAJAHAN[j].r === 'S');
      if (sum_.length >= 3) R(1, 'Jaringan Hulu-Hilir');
      if (sum_.length) G(JAJAHAN[sum_[0]].g, 1, 'Hasil Sumatra');
    }
    if (this.ev(16)) {
      if (this.has('Kedah')) { if (p.faction === 'Kedah') R(1, 'Kedah-British Agreement'); }
      else if (ctl.includes('Pulau Pinang')) R(1, 'Kedah-British Agreement');
    }
    for (const [node, t] of Object.entries(p.trade)) {
      if (t >= 2) { R(t - 1, `${node} Tier ${t === 2 ? 'II' : 'III'}`); const tg = p.tradeGood?.[node]; if (tg) G(tg, 1, `${node} trade`); }
      if (t === 3 && node === 'China') R(2, 'China Emporium');
    }
    if (this.hasUnique(p, 'Stadhuys')) R(1, 'Stadhuys');
    if (this.hasUnique(p, 'Wat Phra Mahathat')) R(1, 'Wat Phra Mahathat');
    return { ring, goods, parts };
  }
  upkeep(p) {
    const parts = []; let ring = 0, goods = 0;
    const army = Math.max(0, p.laskar.length - 3);
    if (army) { ring += army; parts.push([`Army (${p.laskar.length} Laskar, 3 free)`, army, 'R']); }
    const nn = p.jaj.filter(j => this.naung[j] > 0).length;
    if (nn) {
      const r = nn <= 2 ? 1 : nn <= 4 ? 2 : 4, g = nn <= 2 ? 0 : 1;
      ring += r; goods += g; parts.push([`Naung upkeep (${nn} Jajahan)`, r, 'R']); if (g) parts.push(['Naung upkeep', g, 'good']);
    }
    for (const j of p.jaj) if (j in this.dahagi) {
      const t = this.dahagi[j]; const r = Math.max(0, 2 - (this.taraf[j] === 'Istana Hinggap' ? 1 : 0)), g = t >= 2 ? 1 : 0;
      ring += r; goods += g; parts.push([`Dahagi ${j} (${t} token${t > 1 ? 's' : ''})`, r, 'R']); if (g) parts.push([`Dahagi ${j}`, g, 'good']);
    }
    return { ring, goods, parts };
  }
  payGoods(p, k, keep = []) {
    const paid = [];
    for (let i = 0; i < k; i++) {
      let opts = GOODS.filter(g => p.goods[g] > 0 && !keep.includes(g));
      if (!opts.length) opts = GOODS.filter(g => p.goods[g] > 0);
      if (!opts.length) return paid;
      const g = opts.sort((a, b) => p.goods[b] - p.goods[a])[0]; p.goods[g]--; paid.push(g);
    }
    return paid;
  }

  // ---------- round flow ----------
  startRound() {
    this.round++; this.phase = 'event'; this.event = this.events[this.round - 1];
    for (const p of this.players) { p.used = {}; p.firsts = {}; p.pangkor = null; }
    this.flags = {};
    if ((this.round - 1) % 4 === 0) {
      const z = this.zaman(); this.demand[z] = this.shuffle([...GOODS]).slice(0, 2);
      this.say(`Zaman ${['I', 'II', 'III'][z - 1]} begins. Market demand: ${this.demand[z].map(g => GOOD_NAME[g]).join(' and ')}.`, 'zaman');
    }
    const E = EVENTS[this.event];
    this.say(`Round ${this.round} — Event: ${E.ms} (${E.en}, ${E.yr}). ${E.text}`, 'event');
    this.eventPhase();
    if (!this.decisions.length) this.tadbirPhase();
  }
  resolveDecision(choice) {
    const d = this.decisions.shift(); const p = this.players[d.player];
    if (d.type === 'johorLama') {
      if (choice === 'laskar' && p.laskar.length) { const l = p.laskar.sort((a, b) => a.cost - b.cost)[0]; this.removeLaskar(p, l); this.say(`${p.name} discards ${l.name} (Fall of Old Johor).`); }
      else { this.gain(p, -1, 'Event'); this.say(`${p.name} loses 1 Daulat (Fall of Old Johor).`); }
    } else if (d.type === 'perak') {
      if (choice === 'pay' && p.ring >= 2) { p.ring -= 2; this.gain(p, 1, 'Event'); this.say(`${p.name} backs a claimant: pays 2 Ringgit, gains 1 Daulat.`); }
      else this.addToken(p, 'Perak');
    } else if (d.type === 'repair') {
      this.repairWalls(p, d.j, +choice || 0);
    } else if (d.type === 'answer') {
      const w = this.warPending; this.warPending = null;
      if (w) { const r = this.fight(this.players[w.att], w.target, w.party, choice === 'yes'); if (!this.decisions.length && this.phase === 'event') this.tadbirPhase(); return r; }
    } else if (d.type === 'pangkor') {
      p.pangkor = choice;
      if (choice === 'accept') { const k = Math.min(3, this.controlled(p).filter(j => JAJAHAN[j].r === 'P').length); this.gain(p, k, 'Event'); this.say(`${p.name} accepts a British Resident: +${k} Daulat, no wars this round.`); }
      else this.say(`${p.name} refuses a Resident: Jajahan defend with +1 Defence Die this round.`);
    }
    if (!this.decisions.length && this.phase === 'event') this.tadbirPhase();
  }
  botDecision(d) {
    const p = this.players[d.player];
    if (d.type === 'johorLama') return p.laskar.length > 1 ? 'laskar' : 'daulat';
    if (d.type === 'perak') return p.ring >= 4 ? 'pay' : 'token';
    if (d.type === 'repair') return String(this.botRepair(p, d.j));
    if (d.type === 'answer') { const w = this.warPending; return w && this.wouldAnswer(this.players[w.att], w.target, w.party) ? 'yes' : 'no'; }
    if (d.type === 'pangkor') return this.controlled(p).filter(j => JAJAHAN[j].r === 'P').length >= 2 ? 'accept' : 'refuse';
  }
  eventPhase() {
    const e = this.event, P = this.players;
    const mostBy = (fn) => { const c = P.map(p => fn(p)); const m = Math.max(...c); return m > 0 ? P.filter((p, i) => c[i] === m) : []; };
    if (e === 1) P.forEach(p => p.ring += 2);
    if (e === 5) for (const p of mostBy(p => this.controlled(p).filter(j => JAJAHAN[j].r === 'P').length)) this.decisions.push({ player: p.idx, type: 'johorLama', text: 'The Fall of Old Johor: discard your cheapest Laskar, or lose 1 Daulat?', options: [['laskar', 'Discard a Laskar'], ['daulat', 'Lose 1 Daulat']] });
    if (e === 6) P.forEach(p => { const k = Math.min(3, Object.keys(p.trade).filter(n => P.some(q => q !== p && q.trade[n])).length); if (k) { p.ring += k; this.say(`${p.name} gains ${k} Ringgit from shared trade nodes.`); } });
    if (e === 9) { this.discard.push(...this.alam); this.alam = []; for (let i = 0; i < 5; i++) { const c = this.draw(); if (c) this.alam.push(c); } }
    if (e === 10 && this.has('Feringgi')) this.gain(this.pl('Feringgi'), 2, 'Event');
    if (e === 11) for (const p of mostBy(p => p.jaj.length)) { const j = [...p.jaj].sort((a, b) => JAJAHAN[a].t - JAJAHAN[b].t)[0]; this.addToken(p, j); }
    if (e === 12) {
      if (this.has('Siak')) this.gain(this.pl('Siak'), 2, 'Event');
      else P.forEach(p => this.controlled(p).filter(j => JAJAHAN[j].r === 'S').slice(0, 2).forEach(j => p.goods[JAJAHAN[j].g]++));
    }
    if (e === 13) P.forEach(p => { if (p.jaj.includes('Riau Islands')) this.gain(p, 2, 'Event'); });
    if (e === 14) { const w = mostBy(p => this.controlled(p).filter(j => JAJAHAN[j].r === 'S').length); w.forEach(p => this.gain(p, w.length === 1 ? 2 : 1, 'Event')); }
    if (e === 17) P.forEach(p => { if (Object.keys(p.trade).length) p.ring += 2; });
    if (e === 18) P.forEach(p => { if (p.jaj.includes('Temasek')) this.gain(p, 1, 'Event'); });
    if (e === 20) P.forEach(p => { if (this.entrepot(p)) p.ring += 2; });
    if (e === 22) P.forEach(p => { if (p.jaj.includes('Temasek')) this.gain(p, 1, 'Event'); if (this.entrepot(p)) p.ring += 1; });
    if (e === 25) P.forEach(p => { if (p.jaj.includes('Perak')) this.addToken(p, 'Perak'); });
    if (e === 26) mostBy(p => p.jaj.filter(j => JAJAHAN[j].r === 'P').length).forEach(p => this.gain(p, -1, 'Event'));
    if (e === 27) P.forEach(p => { if (p.jaj.includes('Selangor')) this.addToken(p, 'Selangor'); });
    if (e === 29) P.forEach(p => { if (p.jaj.includes('Perak')) this.decisions.push({ player: p.idx, type: 'perak', text: 'Perak Succession Crisis: pay 2 Ringgit to gain 1 Daulat, or Perak gains a Dahagi token?', options: [['pay', 'Pay 2 Ringgit, +1 Daulat'], ['token', 'Perak gains 1 Dahagi token']] }); });
    if (e === 30) {
      P.forEach(p => { if (p.jaj.includes('Dinding')) this.gain(p, 1, 'Dinding'); });
      P.forEach(p => this.decisions.push({ player: p.idx, type: 'pangkor', text: 'Pangkor: accept a British Resident (+1 Daulat per Peninsula Jajahan, max 3, no wars this round) or refuse (+1 Defence Die this round)?', options: [['accept', 'Accept a Resident'], ['refuse', 'Refuse']] }));
    }
    if (EVENT_LASTS[e] !== 'Round') this.lasting.push({ n: e, lasts: EVENT_LASTS[e], z: this.zaman() });
  }
  addToken(p, j) {
    if (!p.jaj.includes(j)) return;
    if (j in this.dahagi) {
      this.dahagi[j]++;
      if (this.dahagi[j] >= 3) this.loseDahagi(p, j);
      else this.say(`${j} gains a Dahagi token (${this.dahagi[j]}).`, 'warn');
    } else { this.dahagi[j] = 1; this.say(`${j} falls into Dahagi (unrest) with 1 token.`, 'warn'); }
  }
  loseDahagi(p, j) {
    this.loseJaj(j); this.gain(p, -2, 'Dahagi loss'); this.payGoods(p, 2);
    this.say(`${p.name} loses ${j} to unrest: −2 Daulat, −2 goods.`, 'bad');
  }
  loseJaj(j) {
    for (const q of this.players) for (const l of q.laskar) if (l.post === j) l.post = null;
    const o = this.ownerOf(j); if (o) o.jaj = o.jaj.filter(x => x !== j);
    delete this.owner[j]; delete this.dahagi[j]; delete this.naung[j];
  }
  tadbirPhase() {
    this.phase = 'tadbir'; this.breach = {};
    for (const p of this.players) {
      const inc = this.income(p);
      p.ring += inc.ring; for (const g of GOODS) p.goods[g] += inc.goods[g];
      for (const l of p.laskar) { l.ready = true; l.cur = l.mor + (l.equip?.dM || 0); }
      // army upkeep
      const army = Math.max(0, p.laskar.length - 3);
      if (army) {
        if (p.ring >= army) p.ring -= army;
        else { while (p.laskar.length > 3 + p.ring) { const l = [...p.laskar].sort((a, b) => a.cost - b.cost)[0]; this.removeLaskar(p, l); this.say(`${p.name} can't pay army upkeep and disbands ${l.name}.`, 'warn'); } p.ring -= Math.max(0, p.laskar.length - 3); }
      }
      // naung upkeep
      const nn = p.jaj.filter(j => this.naung[j] > 0);
      if (nn.length) {
        const r = nn.length <= 2 ? 1 : nn.length <= 4 ? 2 : 4, g = nn.length <= 2 ? 0 : 1;
        if (p.ring >= r && this.goodsTotal(p) >= g) { p.ring -= r; this.payGoods(p, g); nn.forEach(j => this.naung[j]--); }
        else nn.forEach(j => { delete this.naung[j]; this.dahagi[j] = 2; this.say(`${p.name} can't pay Naung upkeep: ${j} becomes Dahagi.`, 'warn'); });
      }
      // dahagi
      for (const j of [...p.jaj]) if (j in this.dahagi) {
        const t = this.dahagi[j]; const r = Math.max(0, 2 - (this.taraf[j] === 'Istana Hinggap' ? 1 : 0)), g = t >= 2 ? 1 : 0;
        if (p.ring >= r && this.goodsTotal(p) >= g) { p.ring -= r; this.payGoods(p, g); this.dahagi[j]--; if (this.dahagi[j] <= 0) { delete this.dahagi[j]; this.say(`${j} is pacified.`, 'good'); } }
        else { this.dahagi[j]++; if (this.dahagi[j] >= 3) this.loseDahagi(p, j); else this.say(`${p.name} can't pay for ${j}: it gains a Dahagi token.`, 'warn'); }
      }
      // storage
      const cap = this.storageCap(p);
      for (const g of GOODS) if (p.goods[g] > cap) p.goods[g] = cap;
    }
    this.say('Tadbir: everyone collects income and pays upkeep.', 'sys');
    this.phase = 'mandat'; this.pass = 0; this.cursor = 0;
  }
  passOrder(pass = this.pass) { return Array.from({ length: this.n }, (_, i) => (this.first + pass + i) % this.n); }
  current() { return this.phase === 'mandat' ? this.players[this.passOrder()[this.cursor]] : null; }
  advance() {
    this.pending = null;
    this.cursor++;
    if (this.cursor >= this.n) { this.cursor = 0; this.pass++; }
    if (this.pass >= 3) this.endPhase();
  }
  endPhase() {
    this.phase = 'end';
    const c = this.draw(); if (c) this.alam.push(c);
    while (this.alam.length > 10) this.discard.push(this.alam.shift());
    if (this.round % 4 === 0) this.endZaman();
    this.first = (this.first + 1) % this.n;
    if (this.round >= 12) this.endGame();
  }
  endZaman() {
    const z = this.zaman(), dm = this.demand[z]; const del = {};
    for (const p of this.players) {
      const tot = sum(dm.map(g => p.goods[g])); const sets = Math.floor(tot / 3); let k = sets * 3;
      for (const g of dm) { const u = Math.min(p.goods[g], k); p.goods[g] -= u; k -= u; }
      del[p.idx] = sets * 3; if (sets) { this.gain(p, sets, 'Market demand'); this.say(`${p.name} delivers ${sets * 3} goods to market: +${sets} Daulat.`, 'good'); }
    }
    const mx = Math.max(...Object.values(del)); const top = Object.keys(del).filter(k => del[k] === mx);
    if (mx > 0 && top.length === 1) { this.gain(this.players[top[0]], 2, 'Market demand'); this.say(`${this.players[top[0]].name} delivered the most: +2 Daulat.`, 'good'); }
    for (const node of Object.keys(NODES)) {
      const hold = this.players.filter(p => p.trade[node]); if (!hold.length) continue;
      const m = Math.max(...hold.map(p => p.trade[node])); const top2 = hold.filter(p => p.trade[node] === m);
      if (top2.length === 1) { this.gain(top2[0], 1, 'Node majority'); this.say(`${top2[0].name} holds the majority in ${node}: +1 Daulat.`); }
    }
    this.players.forEach(p => { if (p.trade.Maluku === 3) this.gain(p, 1, 'Emporium'); });
    this.lasting = this.lasting.filter(l => l.lasts === 'Game');
    this.say(`End of Zaman ${['I', 'II', 'III'][z - 1]}.`, 'zaman');
  }
  endGame() {
    for (const p of this.players) for (const j of this.controlled(p)) if (JAJAHAN[j].end) this.gain(p, JAJAHAN[j].end, 'Endgame');
    // the treasury: every 4 goods left is 1 Daulat; 20 / 40 / 60 Ringgit left is 1 / 2 / 3 Daulat
    for (const p of this.players) {
      const fromGoods = Math.floor(this.goodsTotal(p) / 4), fromRing = Math.min(3, Math.floor(p.ring / 20));
      if (fromGoods + fromRing) { this.gain(p, fromGoods + fromRing, 'Treasury'); this.say(`${p.name}'s treasury: +${fromGoods + fromRing} Daulat (${this.goodsTotal(p)} goods, ${p.ring} Ringgit).`); }
    }
    const best = Math.max(...this.players.map(p => p.daulat));
    let w = this.players.filter(p => p.daulat === best);
    if (w.length > 1) { const m = Math.max(...w.map(p => this.controlled(p).length)); w = w.filter(p => this.controlled(p).length === m); }
    if (w.length > 1) { const m = Math.max(...w.map(p => p.ring)); w = w.filter(p => p.ring === m); }
    this.winner = w.map(p => p.idx); this.phase = 'over';
    this.say(`Game over! ${w.map(p => p.name).join(' and ')} win${w.length > 1 ? '' : 's'} with ${best} Daulat.`, 'zaman');
  }

  // ---------- cost calculators (with breakdowns) ----------
  naungCost(p, j) {
    const parts = [[`${j} Naung cost`, JAJAHAN[j].n]]; const add = (d, w) => parts.push([w, d]);
    const P = JAJAHAN[j].r === 'P'; const e = this.event;
    if (j === 'Temasek' && this.ev(18)) add(2, 'Opening of Singapore');
    if (this.ev(2) && P) add(-1, 'Rise of Johor');
    if (e === 5 && P) add(-1, 'Fall of Old Johor');
    if (e === 11) add(1, 'Johor Succession Crisis');
    if (this.ev(26) && P) add(1, 'British Intervention');
    if ((e === 25 || e === 29) && j === 'Perak' && !this.owner[j]) add(-2, 'Perak unrest');
    if (e === 27 && j === 'Selangor') add(-1, 'Selangor Civil War');
    if (p.faction === 'Acheh' && !p.used.PengaruhBarat) add(-1, 'Pengaruh Barat (once per round)');
    if (p.trade.Hadramaut === 3 && this.isFirst(p, 'naungHd')) add(-1, 'Hadramaut Emporium');
    if ((this.hasUnique(p, 'Balai Nobat') || this.hasUnique(p, 'Batu Sawar')) && P && this.isFirst(p, 'naungUB')) add(-1, 'Unique Building');
    if (this.hasUnique(p, 'Koetaradja') && this.isFirst(p, 'naungKo')) add(-1, 'Koetaradja');
    return { total: Math.max(0, sum(parts.map(x => x[1]))), parts };
  }
  naungOptions(p) {
    if (p.used.Naung) return [];
    const out = [];
    for (const j of this.inPlay) {
      if (this.owner[j] !== undefined) continue;
      const r = this.reach(p, j); if (!r.ok) continue;
      const c = this.naungCost(p, j);
      const bunga = p.faction === 'Ligor' && !p.used.BungaMas && this.goodsTotal(p) > 0 ? 1 : 0;
      out.push({ j, cost: c.total, parts: c.parts, nonadj: r.nonadj, afford: p.ring + bunga >= c.total });
    }
    return out.sort((a, b) => a.cost - b.cost);
  }
  laskarCost(p, c) {
    const s = this.laskarStats(c.name); const parts = [[c.name, s.cost]]; const add = (d, w) => parts.push([w, d]);
    if (this.isFirst(p, 'laskar')) {
      for (const j of ['Pasaman', 'Selangor', 'Pahang']) if (this.controlled(p).includes(j)) add(-1, `${j} (first Laskar)`);
      if (p.jaj.some(j => this.build[j] === 'Ketumbukan')) add(-1, 'Ketumbukan (first Laskar)');
      if (this.hasUnique(p, 'Kota Seluyut')) add(-1, 'Kota Seluyut (first Laskar)');
    }
    if (this.ev(13) && (c.name === 'Orang Laut' || c.name === 'Kapal Perang')) add(-1, 'Rise of Bugis Influence');
    if (p.trade.Makassar === 3 && (c.name === 'Orang Laut' || c.name === 'Kapal Perang')) add(-1, 'Makassar Emporium');
    if (p.trade.Europe === 3 && (c.name === 'Kapal Perang' || s.type === 'Artillery')) add(-1, 'Europe Emporium');
    return { total: Math.max(0, sum(parts.map(x => x[1]))), parts };
  }
  equipCost(p, c) {
    const s = this.equipStats(c.name); const parts = [[c.name, s.cost]]; const add = (d, w) => parts.push([w, d]);
    if (this.isFirst(p, 'equip')) {
      if (this.controlled(p).includes('Rokan')) add(-1, 'Rokan (first Equipment)');
      if (p.jaj.some(j => this.build[j] === 'Gudang Senjata')) add(-1, 'Gudang Senjata (first Equipment)');
    }
    if (this.event === 28) add(-1, 'Arms Market');
    let total = Math.max(0, sum(parts.map(x => x[1])));
    if (p.trade.Goa === 3 && this.isFirst(p, 'equip')) { parts.push(['Goa Emporium (first Equipment free)', -total]); total = 0; }
    return { total, parts };
  }
  buildCost(p, c) {
    const parts = [[c.name, c.kind === 'U' ? 6 : BASIC_BUILD[c.name].cost]]; const add = (d, w) => parts.push([w, d]);
    if (p.trade.Bengal === 3 && this.isFirst(p, 'build')) add(-1, 'Bengal Emporium (first Building)');
    if (c.name === 'Lombong' && this.event === 24 && this.isFirst(p, 'boom')) add(-1, 'Tin-Mining Boom');
    return { total: Math.max(0, sum(parts.map(x => x[1]))), parts, kain: c.kind === 'U' ? 2 : 0 };
  }
  buildTargets(p, c) {
    if (c.kind === 'U') return c.faction === p.faction ? ['HOME'] : [];
    return this.controlled(p).filter(j => !this.build[j] && (c.name !== 'Lombong' || ['Timah', 'Emas'].includes(JAJAHAN[j].g)));
  }
  kerahOptions(p) {
    if (p.used.Kerah) return [];
    const out = [];
    for (const c of p.hand) {
      if (c.kind === 'L') { const k = this.laskarCost(p, c); const full = this.opts.armyCap && p.laskar.length >= this.opts.armyCap; out.push({ uid: c.uid, card: c, kind: 'laskar', cost: k.total, parts: k.parts, afford: !full && p.ring >= k.total, why: full ? `army limit of ${this.opts.armyCap} Laskar` : '' }); }
      if (c.kind === 'B' || c.kind === 'U') {
        const k = this.buildCost(p, c); const t = this.buildTargets(p, c);
        out.push({ uid: c.uid, card: c, kind: 'build', cost: k.total, kain: k.kain, parts: k.parts, targets: t, afford: p.ring >= k.total && p.goods.Kain >= k.kain && t.length > 0, why: !t.length ? (c.kind === 'U' ? 'not your faction' : 'no free Jajahan to build on') : '' });
      }
    }
    return out;
  }
  tarafOptions(p) {
    if (p.used.Taraf) return { equip: [], improve: [] };
    const bare = p.laskar.filter(l => !l.equip);
    const equip = p.hand.filter(c => c.kind === 'E').map(c => {
      const k = this.equipCost(p, c); const own = !c.faction || c.faction === p.faction;
      return { uid: c.uid, card: c, cost: k.total, parts: k.parts, targets: bare.map(l => l.uid), afford: own && bare.length > 0 && p.ring >= k.total, why: !own ? 'another faction\u2019s Unique Equipment' : !bare.length ? 'no Laskar without Equipment' : '' };
    });
    const improve = [];
    for (const j of this.controlled(p).concat(p.jaj.filter(j => j in this.dahagi))) {
      if (this.taraf[j]) continue;
      for (const [name, d] of Object.entries(TARAF)) {
        if (name === 'Istana Hinggap' && !(j in this.dahagi)) continue;
        if (name !== 'Istana Hinggap' && j in this.dahagi) continue;
        const parts = [[name, d.ring]];
        if (p.faction === 'Ligor' && ['Timah', 'Emas'].includes(JAJAHAN[j].g) && this.isFirst(p, 'hasilLigor')) parts.push(['Hasil Ligor', -1]);
        if (name === 'Ladang' && this.event === 24 && this.isFirst(p, 'boom')) parts.push(['Tin-Mining Boom', -1]);
        const total = Math.max(0, sum(parts.map(x => x[1])));
        improve.push({ name, j, cost: total, goods: d.goods, parts, afford: p.ring >= total && this.goodsTotal(p) >= d.goods });
      }
    }
    return { equip, improve };
  }
  dagangReq(p, node, tier) {
    let req = nodeCost(node, tier); const parts = [[`${node} Tier ${['I', 'II', 'III'][tier - 1]} cost`, req.join(', ')]];
    let red = 0; const e = this.event;
    const extra0 = this.ev(8) && !this.entrepot(p) ? 1 : 0;
    const free = why => ({ req: [], extra: extra0, parts: [parts[0], [why, 'free'], ...(extra0 ? [['Portuguese Cartaz', '+1 Ringgit']] : [])] });
    if (e === 1 && tier === 1) return free('Fall of Melaka: Tier I');
    if (e === 21 && tier > 1 && (this.controlled(p).includes('Pulau Pinang') || this.controlled(p).includes('Temasek')) && !p.used.e21) return free('Straits Consolidation: one upgrade');
    if (p.faction === 'Acheh' && req.some(g => g === 'Kain' || g === 'Emas')) { red++; parts.push(['Jaringan Pedagang', '−1 good']); }
    if (p.faction === 'Kedah' && !p.used.PedagangUtara && req.length > red) { red++; parts.push(['Pedagang Utara (once per round)', '−1 good']); }
    if (p.faction === 'Johore' && this.controlled(p).includes('Temasek') && this.isFirst(p, 'dagang') && req.length > red) { red++; parts.push(['Bandar Persinggahan', '−1 good']); }
    req = req.slice(0, Math.max(0, req.length - red));
    const extra = this.ev(8) && !this.entrepot(p) ? 1 : 0; if (extra) parts.push(['Portuguese Cartaz', '+1 Ringgit']);
    return { req, extra, parts };
  }
  canPayGoods(p, req) {
    const need = {}; req.forEach(g => need[g] = (need[g] || 0) + 1);
    let short = sum(Object.entries(need).map(([g, c]) => Math.max(0, c - p.goods[g])));
    if (!short) return true;
    if (p.trade.Gujarat === 3 && short === 1 && p.goods.Kain > (need.Kain || 0)) return true;
    return false;
  }
  payReq(p, req) {
    const need = {}; req.forEach(g => need[g] = (need[g] || 0) + 1);
    for (const [g, c] of Object.entries(need)) { const u = Math.min(c, p.goods[g]); p.goods[g] -= u; if (u < c) p.goods.Kain -= (c - u); }
  }
  dagangOptions(p) {
    if (p.used.Dagang) return [];
    const emp = Object.values(p.trade).filter(t => t === 3).length; const out = [];
    for (const [node, d] of Object.entries(NODES)) {
      const cur = p.trade[node] || 0; if (cur === 3) continue; const tier = cur + 1;
      let why = '';
      if (this.round < d.open) why = `opens in Round ${d.open}`;
      else if (tier === 3 && emp >= 2) why = 'you already hold 2 Emporium';
      else if (this.nodes[node][tier].length >= 2) why = `Tier ${tier} is full`;
      const r = this.dagangReq(p, node, tier);
      const afford = !why && p.ring >= r.extra && this.canPayGoods(p, r.req);
      out.push({ node, tier, req: r.req, extra: r.extra, parts: r.parts, afford, why: why || (!afford ? 'not enough goods' : '') });
    }
    return out;
  }
  barterInfo(p) {
    if (p.used.Barter) return null;
    if (!this.entrepot(p)) return { ok: false, why: 'You need an active Entrepot (your Entry Port plus 1 other Jajahan).' };
    let cost = 2; const parts = [['Per exchange', 2]];
    if (this.event === 17) { cost--; parts.push(['Free Port of Penang', -1]); }
    return { ok: true, cost, parts, firstFree: this.ev(8) };
  }
  warCost(p, kind) {
    const parts = [['Declare war', this.event === 4 ? 2 : 1]]; if (this.event === 4) parts[0][0] += ' (Siege of Melaka)';
    let total = parts[0][1];
    if (kind === 'tw' && this.opts.weary) { const n = (p.twz || {})[this.zaman()] || 0; if (n) { total += this.opts.weary * n; parts.push([`War weariness (${n} war${n > 1 ? 's' : ''} this Zaman)`, this.opts.weary * n]); } }
    if (this.event === 3 && p.faction === 'Acheh') { total = 0; parts.push(['Acehnese Assault', 'free']); }
    if (this.event === 7 && kind === 'tw' && this.isFirst(p, 'tw')) { total = 0; parts.push(['Iskandar Muda (first war)', 'free']); }
    if (this.event === 10 && kind === 'cw' && (p.faction === 'Feringgi' || (!this.has('Feringgi') && this.isFirst(p, 'cw')))) { total = 0; parts.push(['VOC Conquest', 'free']); }
    return { total, parts };
  }
  warOptions(p) {
    if (p.used.Gempur) return { tw: [], cw: [], pacify: [] };
    const noWar = this.event === 30 && p.pangkor === 'accept';
    const tw = [], cw = [], pacify = [];
    const ready = p.laskar.filter(l => l.ready && l.cur > 0 && !l.post);
    if (!noWar && ready.length) {
      const cost = this.warCost(p, 'tw');
      const capped = this.opts.warCap && ((p.twz || {})[this.zaman()] || 0) >= this.opts.warCap;
      for (const j of this.inPlay) {
        if (capped) break;
        if (this.truce[j] > this.round) continue;
        const o = this.ownerOf(j); if (!o || o === p) continue;
        if (this.ev(16) && p.faction === 'Kedah' && o.jaj.includes('Pulau Pinang')) continue;
        const r = this.reach(p, j, true); if (!r.ok) continue;
        tw.push({ j, owner: o.idx, nonadj: r.nonadj, cost: cost.total, parts: cost.parts, max: JAJAHAN[j].max, afford: p.ring >= cost.total });
      }
      const cc = this.warCost(p, 'cw');
      for (const [node, sl] of Object.entries(this.nodes)) for (const oi of sl[1]) if (oi !== p.idx && !p.trade[node]) cw.push({ node, owner: oi, cost: cc.total, parts: cc.parts, max: 3, afford: p.ring >= cc.total });
    }
    if (ready.length && p.ring >= 2 && this.goodsTotal(p) >= 1) for (const j of p.jaj) if (j in this.dahagi) pacify.push({ j });
    return { tw, cw, pacify, noWar };
  }

  // ---------- battle ----------
  // Who would defend: the garrison of the Jajahan; if it has none, the owner may answer with ready war-party Laskar.
  responders(owner, j, max) {
    if (!this.opts.posts) return [];
    return owner.laskar.filter(l => !l.post && l.ready && l.cur > 0).sort((a, b) => (b.D + (b.equip?.dD || 0)) * 2 + b.cur - ((a.D + (a.equip?.dD || 0)) * 2 + a.cur)).slice(0, max);
  }
  canAnswer(owner, target) {
    if (!this.opts.posts) return false;
    if (target.kind !== 'cw' && this.garrison(owner, target.j).some(l => l.cur > 0)) return false;
    return this.responders(owner, target.j, 3).length > 0;
  }
  // The owner's choice to answer with the war party (computer players and look-ahead copies decide at once).
  wouldAnswer(p, target, partyUids) {
    const st = this.battleSetup(p, target, partyUids, false);
    if (!st.party.length) return false;
    return this.winProb(st, 16) > 0.3;
  }
  battleSetup(p, target, partyUids, respond) {
    const cw = target.kind === 'cw';
    const j = cw ? null : target.j;
    const owner = cw ? this.players[target.owner] : this.ownerOf(j);
    const r = cw ? { ok: true, nonadj: false } : this.reach(p, j, true);
    const max = cw ? 3 : JAJAHAN[j].max;
    const amax = this.opts.attCap ? Math.min(max, this.opts.attCap) : max;
    let party = p.laskar.filter(l => partyUids.includes(l.uid) && l.ready && l.cur > 0 && !l.post).slice(0, amax);
    let defenders, answered = false;
    if (!this.opts.posts) defenders = owner.laskar.filter(l => l.ready && l.cur > 0);
    else {
      defenders = cw ? [] : this.garrison(owner, j).filter(l => l.cur > 0);
      if (!defenders.length && this.canAnswer(owner, target)) {
        if (respond === undefined) respond = this.wouldAnswer(p, target, partyUids);
        if (respond) { defenders = this.responders(owner, j, max); answered = true; }
      }
    }
    if (this.opts.defCap) defenders = defenders.slice(0, this.opts.defCap === 'sym' ? max : this.opts.defCap);
    let walls, ddef; const modsA = [], modsD = []; let pre = 0;
    if (cw) { walls = this.opts.cwWalls ?? 2; ddef = 1; }
    else {
      const J = JAJAHAN[j]; walls = J.m; ddef = J.d + (this.opts.garrison ?? 1) + (this.opts.devDef && (this.build[j] || this.taraf[j]) ? 1 : 0);
      if (['Kubu', 'Parit'].includes(this.build[j])) walls++;
      if (this.taraf[j] === 'Pagar') modsD.push(['Pagar', 1]);
      if (this.taraf[j] === 'Istana Hinggap' && j in this.dahagi) modsD.push(['Istana Hinggap', 1]);
      if (j === 'Pattani') walls++;
      if (j === 'Pidie' && defenders.some(l => l.type === 'Infantry')) walls++;
      const br = (this.breach || {})[j] || 0; if (br) walls = Math.max(0, walls - br);
      if (['Gayo', 'Jambi', 'Bengkulu', 'Thrang-Setul'].includes(j)) pre = 1;
      if (j === 'Aru' && r.nonadj) modsD.push(['Aru ability', 1]);
      if (owner.faction === 'Siak' && !owner.used.Pertahanan && this.neighbours(j).some(n => owner.jaj.includes(n))) modsD.push(['Pertahanan Bersekutu', 1, 'Pertahanan']);
      else if (owner.faction === 'Kedah' && !owner.used.Benteng && this.neighbours(j).includes('KEDAH')) modsD.push(['Benteng Utara', 1, 'Benteng']);
      if (['Inong Balee', 'Benteng Siak', 'Kota Kuala Muda', 'Middelburg', 'Phra Puttha Sihing'].some(u => this.hasUnique(owner, u))) modsD.push(['Unique Building', 1]);
      if (this.event === 3 && owner.faction === 'Johore') modsD.push(['Acehnese Assault', 1]);
      if (this.event === 12 && owner.faction === 'Johore') modsD.push(['Raja Kecil', 1]);
      if (this.event === 30 && owner.pangkor === 'refuse') modsD.push(['Refused the Resident', 1]);
    }
    if (this.event === 4) modsD.push(['Siege of Melaka', 1]);
    if (this.event === 23) modsD.push(['Naning War', 1]);
    // attacker modifiers
    if (!cw) {
      if (p.faction === 'Acheh' && !p.used.Serangan) modsA.push(['Serangan Sultan', 1, 'Serangan']);
      else if (p.faction === 'Ligor' && !p.used.Kempen) modsA.push(['Kempen Selatan', 1, 'Kempen']);
      else if (p.faction === 'Johore' && r.nonadj && !p.used.SeranganLaut) modsA.push(['Serangan Laut', 1, 'SeranganLaut']);
      if (this.event === 3) { if (p.faction === 'Acheh') modsA.push(['Acehnese Assault', 2]); else if (!this.has('Acheh') && this.isFirst(p, 'tw')) modsA.push(['Assault (first war)', 1]); }
      if (this.event === 7 && this.isFirst(p, 'tw')) modsA.push(['Iskandar Muda (first war)', 1]);
      if (this.event === 25 && JAJAHAN[j].g === 'Timah') modsA.push(['First Larut War', 1]);
      if (this.event === 27 && j === 'Selangor') modsA.push(['Selangor Civil War', 1]);
      if (party.some(l => l.name === 'Laskar Rencong' || l.name === 'Kuda Tombak') && this.neighbours(j).some(n => this.mine(p, n))) modsA.push(['Rencong / Kuda Tombak', 1]);
    } else if (this.event === 10 && p.faction === 'Feringgi') modsA.push(['VOC Conquest', 1]);
    if (this.event === 28) modsA.push(['Arms Market', 1]);
    if (r.nonadj && !party.some(l => l.naval)) {
      const nav = p.laskar.find(l => l.naval && l.ready && l.cur > 0 && !l.post); if (nav) { party = party.slice(0, max - 1).concat([nav]); }
    }
    return { cw, j, node: target.node, owner, party, defenders, answered, breached: !cw && ((this.breach || {})[j] || 0), walls, ddef, modsA, modsD, pre, nonadj: r.nonadj, max };
  }
  rollBattle(st, sim = false, attacker = null, maxR) {
    if (this.opts.hits) return this.rollHits(st, sim, attacker, maxR);
    const rand = this.rand;
    const ord = { Infantry: 0, Cavalry: 1, Artillery: 2 };
    const A = st.party.map(l => ({ l, type: l.type, cur: l.cur, a: l.A + (l.equip?.dA || 0), d: l.D + (l.equip?.dD || 0) })).sort((x, y) => ord[x.type] - ord[y.type]);
    const D = st.defenders.map(l => ({ l, type: l.type, cur: l.cur, a: l.A + (l.equip?.dA || 0), d: l.D + (l.equip?.dD || 0) })).sort((x, y) => ord[x.type] - ord[y.type]);
    const cap = n => Math.max(-2, Math.min(2, n));
    const mA = cap(sum(st.modsA.map(m => m[1]))), mD = cap(sum(st.modsD.map(m => m[1])));
    let walls = st.walls; const rounds = [];
    if (st.pre && A.length) { A[0].cur -= st.pre; if (A[0].cur <= 0) A.shift(); }
    const dmg = (side, n, isDef) => { while (n > 0) { if (isDef && walls > 0) { walls--; n--; continue; } if (!side.length) return; side[0].cur--; n--; if (side[0].cur <= 0) side.shift(); } };
    let reroll = attacker && attacker.faction === 'Feringgi' && !attacker.used.Meriam;
    for (let r = 1; r <= 4; r++) {
      if (!A.length || (!D.length && walls <= 0)) break;
      const nA = Math.min(8, Math.max(0, sum(A.map(x => x.a)) + mA)), nD = Math.min(8, Math.max(1, sum(D.map(x => x.d)) + st.ddef + mD));
      const ra = Array.from({ length: nA }, () => 1 + Math.floor(rand() * 6)), rd = Array.from({ length: nD }, () => 1 + Math.floor(rand() * 6));
      if (reroll && ra.length) { const i = ra.indexOf(Math.min(...ra)); ra[i] = 1 + Math.floor(rand() * 6); reroll = false; if (!sim) attacker.used.Meriam = true; }
      const ta = sum(ra), td = sum(rd); let out = 'Tie: no damage';
      if (ta !== td) { const n = Math.abs(ta - td) >= 5 ? 2 : 1; if (ta > td) { dmg(D, n, true); out = `Attacker deals ${n}`; } else { dmg(A, n, false); out = `Defender deals ${n}`; } }
      rounds.push({ r, ra, rd, ta, td, out, aLeft: sum(A.map(x => x.cur)), dLeft: sum(D.map(x => x.cur)) + walls });
    }
    const am = sum(A.map(x => x.cur)), dm = sum(D.map(x => x.cur)) + walls;
    return { win: am > dm, rounds, A, D, walls, am, dm, mA, mD };
  }
  // Hit-counting battle: every die at or above the threshold is a hit; both sides strike each round;
  // attacker hits break walls first (every round, or only the first round), then defenders' Morale.
  // The attacker takes the target only by breaking all walls and every defender within the rounds allowed.
  rollHits(st, sim = false, attacker = null, maxR) {
    const rand = this.rand, o = this.opts;
    const R = maxR || o.rounds || 4, aT = o.attHit || 5, dT = o.defHit || 5;
    const ord = { Infantry: 0, Cavalry: 1, Artillery: 2 };
    const mk = l => ({ l, type: l.type, cur: l.cur, a: l.A + (l.equip?.dA || 0), d: l.D + (l.equip?.dD || 0) });
    const A = st.party.map(mk).sort((x, y) => ord[x.type] - ord[y.type]), D = st.defenders.map(mk).sort((x, y) => ord[x.type] - ord[y.type]);
    const cap = n => Math.max(-2, Math.min(2, n)); const mA = cap(sum(st.modsA.map(m => m[1]))), mD = cap(sum(st.modsD.map(m => m[1])));
    let walls = st.walls; const rounds = []; const d6 = () => 1 + Math.floor(rand() * 6);
    if (st.pre && A.length) { A[0].cur -= st.pre; if (A[0].cur <= 0) A.shift(); }
    let reroll = attacker && attacker.faction === 'Feringgi' && !attacker.used.Meriam;
    const snap = S => S.map(x => ({ n: x.l.name, c: x.cur, t: x.type, u: x.l.uid }));
    const start = { a: snap(A), d: snap(D), walls };
    for (let r = 1; r <= R; r++) {
      if (!A.length || (!D.length && (walls <= 0 || (o.wallsFirst && r > 1)))) break;
      const nA = Math.min(8, Math.max(0, sum(A.map(x => x.a)) + mA)), nD = Math.min(8, Math.max(1, sum(D.map(x => x.d)) + st.ddef + mD));
      const ra = Array.from({ length: nA }, d6), rd = Array.from({ length: nD }, d6);
      if (reroll && ra.length) { const i = ra.indexOf(Math.min(...ra)); if (ra[i] < aT) ra[i] = d6(); reroll = false; if (!sim) attacker.used.Meriam = true; }
      let ah = ra.filter(x => x >= aT).length, dh = rd.filter(x => x >= dT).length; const hitsA = ah, hitsD = dh;
      if (!o.wallsFirst || r === 1) while (ah > 0 && walls > 0) { walls--; ah--; }
      while (ah > 0 && D.length) { D[0].cur--; ah--; if (D[0].cur <= 0) D.shift(); }
      while (dh > 0 && A.length) { A[0].cur--; dh--; if (A[0].cur <= 0) A.shift(); }
      rounds.push({ r, nA, ra, rd, ta: hitsA, td: hitsD, out: `Attacker ${hitsA} hit${hitsA === 1 ? '' : 's'}, defender ${hitsD}`, aLeft: sum(A.map(x => x.cur)), dLeft: sum(D.map(x => x.cur)) + Math.max(0, walls), aU: snap(A), dU: snap(D), walls, aT, dT });
    }
    const wallsLeft = o.wallsFirst ? 0 : walls;
    const win = A.length > 0 && D.length === 0 && wallsLeft <= 0;
    return { win, rounds, start, A, D, walls, am: sum(A.map(x => x.cur)), dm: sum(D.map(x => x.cur)) + Math.max(0, wallsLeft), mA, mD, hits: true };
  }
  winProb(st, n = 40) {
    const save = this.rand; let w = 0; const r = mulberry32(Math.floor(save() * 1e9)); this.rand = r;
    for (let i = 0; i < n; i++) if (this.rollBattle(st, true).win) w++;
    this.rand = save; return w / n;
  }
  removeLaskar(p, l) { p.laskar = p.laskar.filter(x => x !== l); this.discard.push(this.card('L', l.name, { cost: l.cost, faction: l.faction, unique: l.unique })); }

  // ---------- actions ----------
  // action = { type, ... }; returns { ok, msg, battle? }
  act(a) {
    const p = this.current(); if (!p) return { ok: false, msg: 'Not in the Mandat phase.' };
    if (this.pending && a.type !== 'rencanaPlace') return { ok: false, msg: 'Finish placing cards in the Alam first.' };
    if (this.battlePending) return { ok: false, msg: 'Finish the battle first.' };
    const r = this['do_' + a.type]?.(p, a);
    if (!r) return { ok: false, msg: 'Unknown action.' };
    if (r.ok && !r.keepTurn) this.advance();
    return r;
  }
  do_skip(p) { this.say(`${p.name} skips this pass.`, 'muted'); return { ok: true }; }
  do_naung(p, a) {
    const o = this.naungOptions(p).find(x => x.j === a.j); if (!o) return { ok: false, msg: 'You can\u2019t Naung there.' };
    let cost = o.cost;
    if (p.ring < cost && p.faction === 'Ligor' && !p.used.BungaMas && this.goodsTotal(p) > 0) { const g = this.payGoods(p, 1); cost--; p.used.BungaMas = true; this.say(`Bunga Mas: ${p.name} pays 1 ${GOOD_NAME[g[0]]} instead of 1 Ringgit.`); }
    if (p.ring < cost) return { ok: false, msg: 'Not enough Ringgit.' };
    p.ring -= cost;
    if (o.parts.some(x => x[0].startsWith('Pengaruh'))) p.used.PengaruhBarat = true;
    if (o.parts.some(x => x[0].startsWith('Hadramaut'))) this.markFirst(p, 'naungHd');
    if (o.parts.some(x => x[0] === 'Unique Building')) this.markFirst(p, 'naungUB');
    if (o.parts.some(x => x[0] === 'Koetaradja')) this.markFirst(p, 'naungKo');
    this.owner[a.j] = p.idx; p.jaj.push(a.j); this.naung[a.j] = 2; p.used.Naung = true;
    this.gain(p, 1, 'Naung');
    this.say(`${p.name} brings ${a.j} under Naung for ${cost} Ringgit (+1 Daulat).`, 'good');
    return { ok: true };
  }
  do_kerah(p, a) {
    const o = this.kerahOptions(p).find(x => x.uid === a.uid); if (!o || !o.afford) return { ok: false, msg: o?.why || 'You can\u2019t afford that.' };
    const c = o.card; p.hand = p.hand.filter(x => x !== c); p.used.Kerah = true;
    if (o.kind === 'laskar') this.field(p, c, o, a.post);
    else this.doBuild(p, c, a.target || o.targets[0], o);
    return { ok: true };
  }
  postOk(p, j) { return !!j && this.opts.posts && p.jaj.includes(j) && this.garrison(p, j).length < 2; }
  // Free action, once per round: move Laskar between garrisons and the war party.
  do_deploy(p, a) {
    if (!this.opts.posts) return { ok: false, msg: 'Garrisons are off in this game.' };
    if (p.used.Deploy) return { ok: false, msg: 'You have already redeployed this round.' };
    const next = new Map(p.laskar.map(l => [l.uid, l.post || null]));
    for (const m of a.moves || []) if (next.has(m.uid)) next.set(m.uid, m.post || null);
    const count = {};
    for (const [, j] of next) if (j) { if (!p.jaj.includes(j)) return { ok: false, msg: `You don’t hold ${j}.` }; count[j] = (count[j] || 0) + 1; if (count[j] > 2) return { ok: false, msg: `At most 2 Laskar can garrison ${j}.` }; }
    let n = 0; for (const l of p.laskar) { const j = next.get(l.uid); if ((l.post || null) !== j) { l.post = j; n++; } }
    if (!n) return { ok: false, msg: 'Nothing moved.' };
    p.used.Deploy = true;
    const g = p.laskar.filter(l => l.post);
    this.say(`${p.name} redeploys: ${g.length ? g.map(l => `${l.name} holds ${l.post}`).join(', ') : 'everyone joins the war party'}.`);
    return { ok: true, keepTurn: true };
  }
  field(p, c, o, post) {
    const s = this.laskarStats(c.name); p.ring -= o.cost; this.markFirst(p, 'laskar');
    p.laskar.push({ uid: this.uid++, name: c.name, type: s.type, cost: s.cost, mor: s.mor, A: s.A, D: s.D, naval: s.naval, unique: !!s.unique, faction: s.faction, cur: s.mor, ready: true, equip: null, post: this.postOk(p, post) ? post : null });
    const own = s.unique && s.faction === p.faction;
    if (own) this.gain(p, 1, 'Unique Laskar');
    this.say(`${p.name} fields ${c.name} for ${o.cost} Ringgit${own ? ' (+1 Daulat)' : ''}.`);
  }
  doBuild(p, c, target, o) {
    p.ring -= o.cost; p.goods.Kain -= o.kain || 0; this.markFirst(p, 'build');
    if (c.name === 'Lombong' && this.event === 24) this.markFirst(p, 'boom');
    if (c.kind === 'U') {
      p.uniques.push(c.name);
      if (!p.wonder) { p.wonder = true; this.gain(p, 4, 'Unique Building'); this.say(`${p.name} raises ${c.name} as their Wonder (+4 Daulat).`, 'good'); }
      else { this.gain(p, 3, 'Unique Building'); this.say(`${p.name} builds ${c.name} (+3 Daulat).`, 'good'); }
    } else {
      this.build[target] = c.name; this.gain(p, 2, 'Building');
      if (c.name === 'Gudang Senjata') this.gain(p, 1, 'Building');
      if (c.name === 'Lombong' && target === 'Pariaman') p.ring += 2;
      this.say(`${p.name} builds ${c.name} in ${target} (+2 Daulat).`, 'good');
      this.discard.push(c);
    }
  }
  do_taraf(p, a) {
    const t = this.tarafOptions(p);
    if (a.equip) {
      const o = t.equip.find(x => x.uid === a.equip); if (!o || !o.afford) return { ok: false, msg: o?.why || 'Can\u2019t attach that.' };
      const l = p.laskar.find(x => x.uid === (a.laskar ?? o.targets[0])) || p.laskar.find(x => !x.equip);
      const s = this.equipStats(o.card.name); p.ring -= o.cost; p.hand = p.hand.filter(x => x !== o.card); this.discard.push(o.card);
      l.equip = { name: o.card.name, dA: s.dA, dD: s.dD, dM: s.dM }; l.cur += s.dM; this.markFirst(p, 'equip'); p.used.Taraf = true;
      this.say(`${p.name} equips ${l.name} with ${o.card.name}.`);
      return { ok: true };
    }
    const o = t.improve.find(x => x.name === a.name && x.j === a.j); if (!o || !o.afford) return { ok: false, msg: 'Can\u2019t build that improvement.' };
    p.ring -= o.cost; this.payGoods(p, o.goods); this.taraf[a.j] = a.name; p.used.Taraf = true;
    if (o.parts.some(x => x[0] === 'Hasil Ligor')) this.markFirst(p, 'hasilLigor');
    if (o.parts.some(x => x[0] === 'Tin-Mining Boom')) this.markFirst(p, 'boom');
    this.gain(p, 1, 'Taraf'); this.say(`${p.name} builds ${a.name} in ${a.j} (+1 Daulat).`, 'good');
    return { ok: true };
  }
  do_dagang(p, a) {
    const o = this.dagangOptions(p).find(x => x.node === a.node); if (!o || !o.afford) return { ok: false, msg: o?.why || 'Can\u2019t trade there.' };
    this.payReq(p, o.req); p.ring -= o.extra;
    if (o.parts.some(x => x[0].startsWith('Pedagang'))) p.used.PedagangUtara = true;
    if (o.parts.some(x => String(x[0]).startsWith('Straits'))) p.used.e21 = true;
    this.markFirst(p, 'dagang'); p.used.Dagang = true;
    const cur = p.trade[a.node] || 0;
    if (cur) this.nodes[a.node][cur] = this.nodes[a.node][cur].filter(i => i !== p.idx);
    this.nodes[a.node][o.tier].push(p.idx); p.trade[a.node] = o.tier;
    if (o.tier >= 2) {
      const opts = nodeGives(a.node);
      if (o.tier === 2 || a.good) p.tradeGood[a.node] = opts.includes(a.good) ? a.good : (p.tradeGood[a.node] || (opts.includes('Kain') ? 'Kain' : opts[0]));
    }
    if (p.trade.Pasai === 3) p.ring += o.req.filter(g => g === 'Lada').length;
    let msg = `${p.name} ${cur ? 'upgrades to' : 'establishes'} Tier ${['I', 'II', 'III'][o.tier - 1]} in ${a.node}${o.tier >= 2 ? ` (receives ${GOOD_NAME[p.tradeGood[a.node]]})` : ''}`;
    if (o.tier === 2) { this.gain(p, 1, 'Trade'); msg += ' (+1 Daulat)'; }
    if (o.tier === 3) { this.gain(p, NODES[a.node].d3, 'Trade'); msg += ` (+${NODES[a.node].d3} Daulat, Emporium)`; }
    this.say(msg + '.', 'good');
    return { ok: true };
  }
  do_barter(p, a) {
    const b = this.barterInfo(p); if (!b?.ok) return { ok: false, msg: b?.why || 'No Barter.' };
    const buys = (a.buy || []).slice(0, 3); let spent = 0;
    buys.forEach((g, i) => { const c = (i === 0 && b.firstFree) ? 0 : b.cost; if (p.ring >= c) { p.ring -= c; spent += c; p.goods[g]++; } });
    for (const sw of (a.swap || []).slice(0, 2)) { if (this.canPayGoods(p, sw.give) && sw.give.length === 2) { this.payReq(p, sw.give); p.goods[sw.get]++; } }
    p.used.Barter = true;
    this.say(`${p.name} barters at their Entrepot (${spent} Ringgit spent).`);
    return { ok: true };
  }
  do_rencana(p) {
    if (p.used.Rencana) return { ok: false, msg: 'Already used Rencana.' };
    const n = 3 + (p.jaj.some(j => this.build[j] === 'Masjid') ? 1 : 0) + (this.hasUnique(p, 'Koetaradja') ? 1 : 0);
    const drawn = []; for (let i = 0; i < n; i++) { const c = this.drawTo(p); if (c) drawn.push(c); }
    p.used.Rencana = true;
    const k = 2 + (n - 3); const extra = Math.max(0, p.hand.length - k - 10);
    this.pending = { type: 'rencanaPlace', n: Math.min(p.hand.length, k + extra), drawn: drawn.map(c => c.uid) };
    this.say(`${p.name} draws ${drawn.length} cards (Rencana).`);
    return { ok: true, keepTurn: true };
  }
  do_rencanaPlace(p, a) {
    if (!this.pending) return { ok: false, msg: 'Nothing to place.' };
    const uids = a.uids.slice(0, this.pending.n);
    if (uids.length !== this.pending.n) return { ok: false, msg: `Choose ${this.pending.n} cards.` };
    for (const u of uids) { const c = p.hand.find(x => x.uid === u); if (c) { p.hand = p.hand.filter(x => x !== c); this.alam.push(c); } }
    while (this.alam.length > 10) this.discard.push(this.alam.shift());
    return { ok: true };
  }
  jelajahOptions(p) {
    if (p.used.Jelajah) return [];
    const out = [];
    for (const c of this.alam) {
      if (c.kind === 'L' && this.opts.armyCap && p.laskar.length >= this.opts.armyCap) { out.push({ uid: c.uid, card: c, afford: false, why: `army limit of ${this.opts.armyCap} Laskar` }); continue; }
      if (c.kind === 'L') { if (c.unique && c.faction !== p.faction) { out.push({ uid: c.uid, card: c, afford: false, why: `only ${c.faction} can take this Unique Laskar` }); continue; } const k = this.laskarCost(p, c); out.push({ uid: c.uid, card: c, cost: k.total, parts: k.parts, afford: p.ring >= k.total }); }
      else if (c.kind === 'E') { const k = this.equipCost(p, c); const own = !c.faction || c.faction === p.faction; const ok = own && p.laskar.some(l => !l.equip); out.push({ uid: c.uid, card: c, cost: k.total, parts: k.parts, afford: ok && p.ring >= k.total, why: !own ? `only ${c.faction} can take this Unique Equipment` : ok ? '' : 'needs a Laskar without Equipment' }); }
      else { const k = this.buildCost(p, c); const t = this.buildTargets(p, c); out.push({ uid: c.uid, card: c, cost: k.total, kain: k.kain, parts: k.parts, targets: t, afford: t.length > 0 && p.ring >= k.total && p.goods.Kain >= k.kain, why: t.length ? '' : c.kind === 'U' ? `only ${c.faction} can build this Unique Building` : 'nowhere to build it' }); }
    }
    return out;
  }
  do_jelajah(p, a) {
    const lim = this.event === 9 ? 3 : 2; const picks = (a.picks || []).slice(0, lim); let n = 0;
    for (const pk of picks) {
      const o = this.jelajahOptions(p).find(x => x.uid === pk.uid); if (!o || !o.afford) continue;
      const c = o.card; this.alam = this.alam.filter(x => x !== c);
      if (c.kind === 'L') this.field(p, c, o, pk.post);
      else if (c.kind === 'E') { const l = p.laskar.find(x => x.uid === pk.laskar) || p.laskar.find(x => !x.equip); const s = this.equipStats(c.name); p.ring -= o.cost; l.equip = { name: c.name, dA: s.dA, dD: s.dD, dM: s.dM }; l.cur += s.dM; this.markFirst(p, 'equip'); this.discard.push(c); this.say(`${p.name} takes ${c.name} from the Alam for ${l.name}.`); }
      else this.doBuild(p, c, pk.target || o.targets[0], o);
      n++;
    }
    if (!n) return { ok: false, msg: 'Pick at least one affordable card.' };
    p.used.Jelajah = true; return { ok: true };
  }
  do_gempur(p, a) {
    const w = this.warOptions(p);
    if (a.kind === 'pacify') {
      const l = p.laskar.find(x => x.ready && x.cur > 0 && !x.post); if (!l || !(a.j in this.dahagi) || p.ring < 2 || !this.goodsTotal(p)) return { ok: false, msg: 'Can\u2019t pacify.' };
      p.ring -= 2; this.payGoods(p, 1); l.ready = false; delete this.dahagi[a.j]; p.used.Gempur = true;
      this.say(`${p.name} pacifies ${a.j}.`, 'good'); return { ok: true };
    }
    const o = a.kind === 'tw' ? w.tw.find(x => x.j === a.j) : w.cw.find(x => x.node === a.node && x.owner === a.owner);
    if (!o || !o.afford) return { ok: false, msg: 'You can\u2019t attack that.' };
    const target = { kind: a.kind, j: a.j, node: a.node, owner: a.owner }, party = a.party || p.laskar.map(l => l.uid);
    const st0 = this.battleSetup(p, target, party, false);
    if (!st0.party.length) return { ok: false, msg: 'Choose at least one ready Laskar.' };
    p.ring -= o.cost; p.used.Gempur = true; this.markFirst(p, a.kind);
    const owner = st0.owner;
    if (this.canAnswer(owner, target) && !owner.bot && !this.sim && a.respond === undefined) {
      const nm = a.kind === 'cw' ? `your Tier I in ${a.node}` : a.j;
      this.warPending = { att: p.idx, target, party };
      this.decisions.push({ player: owner.idx, type: 'answer', text: `${p.name} attacks ${nm}, which has no garrison. Send your war party to defend it? They will be spent for the round.`, options: [['yes', 'Send the war party'], ['no', 'Leave it to the walls']], odds: { yes: this.winProb(this.battleSetup(p, target, party, true), 200), no: this.winProb(st0, 200) } });
      this.say(`${p.name} marches on ${nm}…`);
      return { ok: true, pendingBattle: true };
    }
    return this.fight(p, target, party, a.respond);
  }
  fight(p, target, party, respond) {
    const a = target;
    const st = this.battleSetup(p, target, party, respond);
    if (a.kind === 'tw') { this.stats.tw++; const z = this.zaman(); p.twz = p.twz || {}; p.twz[z] = (p.twz[z] || 0) + 1; }
    if (a.kind === 'tw' || a.kind === 'cw') { const tgtOwner = a.kind === 'cw' ? this.players[a.owner] : this.ownerOf(a.j); if (tgtOwner) tgtOwner.grudge[p.idx] = this.round + 2; }
    for (const m of st.modsA) if (m[2]) p.used[m[2]] = true;
    for (const m of st.modsD) if (m[2]) st.owner.used[m[2]] = true;
    const odds = !this.sim && this.players.some(q => !q.bot) ? this.winProb(st, 1000) : null;
    const base = this.opts.rounds || 4;
    const res = this.rollBattle(st, false, p, this.opts.hits ? 6 : undefined);
    const ctx = { p, target, st, res, odds, k: this.opts.hits ? Math.min(base, res.rounds.length) : res.rounds.length, base };
    if (this.opts.hits) {
      while (this.canExtend(ctx)) {
        if (!p.bot && !this.sim) { this.battlePending = ctx; return { ok: true, battle: this.battleView(ctx, true), awaitExtend: true }; }
        if (!this.botExtends(ctx)) break;
        this.payExtension(ctx);
      }
    }
    return this.finishFight(ctx);
  }
  // State after k rounds of a hit-counting battle.
  repairWalls(o, j, n) {
    n = Math.min(n, o.ring, this.breach[j] || 0); if (n <= 0) return;
    o.ring -= n; this.breach[j] -= n; if (!this.breach[j]) delete this.breach[j];
    this.say(`${o.name} repairs ${n} wall${n === 1 ? '' : 's'} of ${j} for ${n} Ringgit.`);
  }
  botRepair(o, j) {
    const threat = this.players.some(q => q !== o && this.reach(q, j, true).ok && q.laskar.some(l => !l.post && l.ready && l.cur > 0));
    return threat ? Math.max(0, Math.min(this.breach[j] || 0, o.ring - 2)) : 0;
  }
  stageAt(res, k) {
    const R = k ? res.rounds[k - 1] : { aU: res.start.a, dU: res.start.d, walls: res.start.walls };
    const win = R.aU.length > 0 && R.dU.length === 0 && (this.opts.wallsFirst ? true : R.walls <= 0);
    return { R, win, decided: win || !R.aU.length };
  }
  // Past Round 4 the attacker may pay to fight on: Round 5 costs 2 Ringgit; Round 6 costs 2 Ringgit and 1 card.
  extCost(n) { return { ring: 2, cards: n >= 6 ? 1 : 0 }; }
  canExtend(c) {
    const n = c.k + 1; if (c.k < c.base || n > 6 || c.res.rounds.length < n || this.stageAt(c.res, c.k).decided) return false;
    const cost = this.extCost(n); return c.p.ring >= cost.ring && c.p.hand.length >= cost.cards;
  }
  botExtends(c) {
    const { R } = this.stageAt(c.res, c.k); const need = R.walls + sum(R.dU.map(u => u.c));
    const exp = (c.res.rounds[c.k - 1]?.nA || 0) / 3; return need <= exp * (c.k + 1 >= 6 ? 1 : 1.3);
  }
  payExtension(c, cardUid) {
    const n = c.k + 1, cost = this.extCost(n), p = c.p; p.ring -= cost.ring;
    if (cost.cards) { const card = p.hand.find(x => x.uid === cardUid) || [...p.hand].sort((a, b) => (a.cost || 0) - (b.cost || 0))[0]; p.hand = p.hand.filter(x => x !== card); this.discard.push(card); }
    c.k = n; this.say(`${p.name} presses the attack into Round ${n} (${cost.ring} Ringgit${cost.cards ? ' and 1 card' : ''}).`);
  }
  extendBattle(yes, cardUid) {
    const c = this.battlePending; if (!c) return { ok: false, msg: 'No battle waiting.' };
    if (yes && this.canExtend(c)) {
      this.payExtension(c, cardUid);
      if (this.canExtend(c)) return { ok: true, battle: this.battleView(c, true), awaitExtend: true };
    }
    this.battlePending = null; return this.finishFight(c);
  }
  battleView(c, waiting) {
    const st = c.st, res = this.opts.hits ? { ...c.res, rounds: c.res.rounds.slice(0, c.k), win: this.stageAt(c.res, c.k).win } : c.res;
    const nx = c.k + 1, cost = this.extCost(nx);
    return { attacker: c.p.idx, defender: st.owner.idx, target: st.cw ? `${st.owner.name}'s Tier I in ${st.node}` : st.j, kind: c.target.kind, j: st.j, node: st.node, odds: c.odds, res, awaitExtend: waiting,
      ext: waiting ? { next: nx, ring: cost.ring, cards: cost.cards, hand: c.p.hand.map(x => ({ uid: x.uid, name: x.name })) } : null, extended: c.k > c.base ? c.k - c.base : 0, broke: c.broke || 0, repulse: !!(c.broke && c.wallsAfter <= 0),
      st: { nonadj: st.nonadj, answered: st.answered, garrisoned: !st.cw && !st.answered && st.defenders.length > 0, walls: st.walls, ddef: st.ddef, modsA: st.modsA, modsD: st.modsD, pre: st.pre, party: st.party.map(l => l.name), defenders: st.defenders.map(l => l.name) } };
  }
  finishFight(c) {
    const { p, st, target } = c; let res = c.res;
    if (this.opts.hits) {
      const sg = this.stageAt(res, c.k); res = { ...res, rounds: res.rounds.slice(0, c.k), win: sg.win };
      c.wallsAfter = sg.R.walls; c.broke = Math.max(0, st.walls - sg.R.walls);
      const left = new Map([...sg.R.aU, ...sg.R.dU].map(u => [u.u, u.c]));
      for (const l of [...st.party, ...st.defenders]) l.cur = left.get(l.uid) || 0;
    } else {
      const applyBack = (side, left) => { for (const x of side) x.l.cur = 0; for (const x of left) x.l.cur = x.cur; };
      applyBack(st.party.map(l => ({ l })), res.A); applyBack(st.defenders.map(l => ({ l })), res.D);
    }
    if (!st.cw) { const k = st.answered ? 'answered' : st.defenders.length ? 'garrisoned' : 'empty'; this.stats[k] = (this.stats[k] || 0) + 1; this.stats[k + 'Won'] = (this.stats[k + 'Won'] || 0) + (res.win ? 1 : 0); }
    if (c.k > c.base) { this.stats.ext = (this.stats.ext || 0) + 1; this.stats.extWon = (this.stats.extWon || 0) + (res.win ? 1 : 0); }
    for (const l of st.party) { l.ready = false; if (l.cur <= 0) this.removeLaskar(p, l); }
    for (const l of st.defenders) { l.ready = false; if (l.cur <= 0) this.removeLaskar(st.owner, l); }
    if (this.event === 25 && !st.cw && JAJAHAN[st.j].g === 'Timah') p.ring = Math.max(0, p.ring - 1);
    const name = st.cw ? `${st.owner.name}'s Tier I in ${st.node}` : st.j;
    if (res.win) {
      this.gain(p, 2, 'War');
      if (st.cw) {
        this.nodes[st.node][1] = this.nodes[st.node][1].filter(i => i !== st.owner.idx); delete st.owner.trade[st.node];
        this.nodes[st.node][1].push(p.idx); p.trade[st.node] = 1; this.gain(st.owner, -1, 'Lost battle');
        if (p.faction === 'Feringgi' && !p.used.Kontrak) { p.ring += 1; p.used.Kontrak = true; }
      } else {
        if (this.build[st.j] || this.taraf[st.j]) { if (this.opts.raze) { this.stats.razed++; delete this.build[st.j]; if (this.opts.raze === 'all') delete this.taraf[st.j]; } else this.stats.captured++; }
        this.stats.conquests++; if (this.opts.truce) this.truce[st.j] = this.round + this.opts.truce;
        for (const l of this.garrison(st.owner, st.j)) this.removeLaskar(st.owner, l);
        this.loseJaj(st.j); this.gain(st.owner, -1, 'Lost battle');
        this.owner[st.j] = p.idx; p.jaj.push(st.j);
        if (st.nonadj && this.event !== 7) this.dahagi[st.j] = 2;
      }
      this.say(`${p.name} wins the battle for ${name}! (+2 Daulat)`, 'good');
    } else if (c.broke && c.wallsAfter <= 0) this.say(`${p.name} breaks every wall of ${name} but is driven back: an honourable repulse, no Daulat lost.`, 'muted');
    else { this.gain(p, -1, 'Lost battle'); this.say(`${p.name}'s attack on ${name} fails (−1 Daulat).`, 'bad'); }
    // B: the walls stay broken until the next Tadbir; the defender may repair them at once for 1 Ringgit each
    if (!st.cw && c.broke) {
      this.breach[st.j] = (this.breach[st.j] || 0) + c.broke;
      if (!res.win && this.opts.repair !== false) {
        const o = st.owner, n = this.breach[st.j];
        if (o.bot || this.sim) this.repairWalls(o, st.j, this.botRepair(o, st.j));
        else if (o.ring > 0) this.decisions.push({ player: o.idx, type: 'repair', j: st.j, text: `${p.name} broke ${n} wall${n === 1 ? '' : 's'} of ${st.j}. Repair them now for 1 Ringgit each? Unrepaired walls stay down until the next Tadbir. You have ${o.ring} Ringgit.`, options: Array.from({ length: Math.min(n, o.ring) + 1 }, (_, k) => [String(Math.min(n, o.ring) - k), Math.min(n, o.ring) - k ? `Repair ${Math.min(n, o.ring) - k} (${Math.min(n, o.ring) - k} Ringgit)` : 'Leave them']) });
      }
    }
    this.lastBattle = { ...this.battleView(c, false), res }; return { ok: true, battle: this.lastBattle };
  }
  do_orangLaut(p, a) {
    if (p.faction !== 'Johore' || p.used.OrangLaut || !p.trade[a.from] || p.trade[a.from] !== 1 || p.trade[a.to] || this.nodes[a.to][1].length >= 2 || this.round < NODES[a.to].open || !this.goodsTotal(p)) return { ok: false, msg: 'Can\u2019t move that Trade Presence.' };
    this.payGoods(p, 1); this.nodes[a.from][1] = this.nodes[a.from][1].filter(i => i !== p.idx); delete p.trade[a.from];
    this.nodes[a.to][1].push(p.idx); p.trade[a.to] = 1; p.used.OrangLaut = true;
    this.say(`Orang Laut: ${p.name} moves their Tier I Trade Presence from ${a.from} to ${a.to}.`);
    return { ok: true, keepTurn: true };
  }

  // ---------- reminders ----------
  bonuses(p) {
    const out = []; const e = this.event; const E = EVENTS[e];
    if (E) out.push({ k: 'Event', t: `${E.ms}: ${E.text}` });
    for (const l of this.lasting) if (l.n !== e) out.push({ k: l.lasts === 'Game' ? 'Lasting (game)' : 'Lasting (Zaman)', t: `${EVENTS[l.n].ms}: ${EVENTS[l.n].text}` });
    const F = FACTIONS[p.faction];
    out.push({ k: 'Faction', t: F.passive });
    const onceStatus = [];
    if (p.faction === 'Acheh') onceStatus.push(['Serangan Sultan', !p.used.Serangan], ['Pengaruh Barat', !p.used.PengaruhBarat]);
    if (p.faction === 'Kedah') onceStatus.push(['Pedagang Utara', !p.used.PedagangUtara]);
    if (p.faction === 'Ligor') onceStatus.push(['Bunga Mas', !p.used.BungaMas], ['Kempen Selatan', !p.used.Kempen]);
    if (p.faction === 'Johore') onceStatus.push(['Orang Laut', !p.used.OrangLaut], ['Serangan Laut', !p.used.SeranganLaut]);
    if (p.faction === 'Feringgi') onceStatus.push(['Kuasa Meriam', !p.used.Meriam], ['Kontrak Dagang', !p.used.Kontrak]);
    for (const [n, ok] of onceStatus) out.push({ k: ok ? 'Ready' : 'Used', t: `${n} (once per round)` });
    const set = new Set(this.controlled(p));
    if (this.isFirst(p, 'laskar')) { const s = ['Pasaman', 'Selangor', 'Pahang'].filter(j => set.has(j)); if (s.length) out.push({ k: 'Discount', t: `First Laskar this round: −${s.length} Ringgit (${s.join(', ')})` }); }
    if (this.isFirst(p, 'equip') && set.has('Rokan')) out.push({ k: 'Discount', t: 'First Equipment this round: −1 Ringgit (Rokan)' });
    for (const [node, t] of Object.entries(p.trade)) if (t === 3) out.push({ k: 'Emporium', t: `${node}: ${NODES[node].ab}` });
    out.push({ k: this.entrepot(p) ? 'Entrepot' : 'No Entrepot', t: this.entrepot(p) ? 'You can Barter at your active Entrepot.' : `Barter needs an active Entrepot: control ${F.entry === 'MELAKA' ? '1 Jajahan' : F.entry + ' plus 1 other Jajahan'}.` });
    const z = this.zaman(); if (this.demand[z]) out.push({ k: 'Demand', t: `End of this Zaman (Round ${z * 4}): deliver ${this.demand[z].map(g => GOOD_NAME[g]).join(' + ')} — every 3 = 1 Daulat; most +2.` });
    const cap = this.storageCap(p); const over = GOODS.filter(g => p.goods[g] >= cap);
    if (over.length) out.push({ k: 'Storage', t: `At your limit of ${cap}: ${over.map(g => GOOD_NAME[g]).join(', ')}. Extra is lost at Tadbir — spend or deliver it.` });
    const up = this.upkeep(p); if (up.ring || up.goods) out.push({ k: 'Upkeep', t: `Next Tadbir you pay ${up.ring} Ringgit${up.goods ? ` + ${up.goods} good` : ''} (${up.parts.map(x => x[0]).join('; ')}).` });
    return out;
  }
  phaseLabel() {
    if (this.phase === 'over') return 'Game over';
    if (this.phase === 'event') return 'Event';
    if (this.phase === 'mandat') return `Mandat pass ${this.pass + 1} of 3`;
    return this.phase;
  }
  scores() { return this.players.map(p => ({ name: p.name, faction: p.faction, daulat: p.daulat, src: p.src })); }
}
