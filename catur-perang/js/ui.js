import { Game, pickMap, LANDS, TERRAIN, UNITS, FACTIONS, nameOf, chance, dist, LAST_ROUND, H, Y, POINTS, COST, limitOf, costOf, legal, standard, muster, rng } from './engine.js';
import { choose, play, LEVELS } from './bot.js';
import { setBoard, SMALL, BIG } from './engine.js';
import { SCENARIOS, stage } from './scenarios.js';
import * as V from './view.js';
import * as S from './sound.js';
import * as Net from './net.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
let opt = { me: 'Kedah', foe: 'Feringgi', mode: 'sultan', land: 'rawak', army: 'build', size: 'biasa', sc: 'melaka', scSide: 0, mine: {}, ...(store.get('catur-opt') || {}) };
let g = null, sel = null, aim = null, peek = null, busy = false, phase = 'menu', undo = [], map = null, tag = 0, run = 0;
const newSeed = () => 1 + Math.floor(Math.random() * 2e9), pct = x => Math.round(x * 100) + '%';
let N = null; // the online room, when there is one
let fx = ['Kedah', 'Feringgi']; // the two armies in this battle
const tale = () => g?.sc ? SCENARIOS.find(x => x.id === g.sc.id) : null; // the scenario being played
const me = () => N ? N.side : g?.sc ? opt.scSide : 0, human = s => N ? s === N.side : opt.mode === 'dua' || s === me(), nm = u => nameOf(g.f[u.s], u.t), who = s => tale()?.names[s] || g.f[s], other = u => 1 - u.s;
const button = (label, fn, cls = '', dis = false) => { const b = document.createElement('button'); b.innerHTML = label; b.className = cls; b.disabled = dis; b.onclick = fn; return b; };

// ---------- opening screen ----------
const wide = () => opt.size === 'besar' && !(N && N.side) ? BIG : SMALL;
function reland() { setBoard(wide()); map = pickMap(opt.land, rng(newSeed())); V.clear(); V.setMap(map); }
function menu() {
  if (N) { N.link?.close(); N = null; } if (location.search.includes('room=')) history.replaceState(null, '', location.pathname);
  run++; phase = 'menu'; S.setMood('menu'); document.body.classList.remove('raise'); busy = false; g = null; sel = aim = null; undo = []; document.body.classList.add('menu'); store.set('catur-opt', opt); if (!map || (opt.size !== 'sejarah' && (map.w !== wide() || SCENARIOS.some(x => x.id === map.land)))) reland(); V.turning(true);
  const el = $('setup'), saved = store.get('catur-save'); el.innerHTML = '<h1>Catur Perang</h1><p class="lead">A small battle on new land every time.</p>';
  if (saved?.state?.units?.[0]?.home !== undefined && saved.state.map.vs && !saved.state.over) { const r = document.createElement('div'); r.className = 'row'; r.append(button(`Continue: ${SCENARIOS.find(x => x.id === saved.state.sc?.id)?.title || `${saved.state.f[0]} against ${saved.state.f[1]}`}, round ${saved.state.round | 0}`, () => resume(saved), 'go')); el.append(r); }
  const room = store.get('catur-net'); if (room?.code && room.state && !room.state.over) { const q = document.createElement('div'); q.className = 'row'; q.append(button(`Back to room ${Net.cleanCode(room.code) || ''}`, () => rejoin(room), 'go')); el.append(q); }
  const online = opt.mode === 'jauh';
  queueMicrotask(preview); const h = t => { const e = document.createElement('h3'); e.textContent = t; el.append(e); };
  const shields = (key, block) => { const d = document.createElement('div'); d.className = 'shields'; for (const f in FACTIONS) { const b = button(`<img src="img/emblems/${f}.png" alt="">${f}`, () => { opt[key] = f; menu(); }, '', f === opt[block]); b.setAttribute('aria-pressed', opt[key] === f); d.append(b); } el.append(d); const p = document.createElement('p'); p.className = 'perk'; p.innerHTML = `<b>${FACTIONS[opt[key]].perk}.</b> ${FACTIONS[opt[key]].text}`; el.append(p); };
  const chips = (list, cur, fn) => { const d = document.createElement('div'); d.className = 'chips'; for (const [k, l] of list) { const b = button(l, () => fn(k)); b.setAttribute('aria-pressed', k === cur); d.append(b); } el.append(d); return d; };
  h('Battle'); chips([['biasa', 'Ordinary'], ['besar', 'Grand'], ['sejarah', 'From history']], opt.size, k => { opt.size = k; if (k === 'sejarah' && opt.mode === 'jauh') opt.mode = 'sultan'; menu(); });
  if (opt.size === 'besar') el.insertAdjacentHTML('beforeend', '<p class="perk short">30 squares wide, 90 points each, twice the units. A long battle, best on a tablet or computer.</p>');
  if (opt.size === 'sejarah') return history_(el, h, chips);
  h(opt.mode === 'dua' ? 'Player 1' : 'Your army'); shields('me', online ? '' : 'foe'); if (!online) { h(opt.mode === 'dua' ? 'Player 2' : 'The enemy'); shields('foe', 'me'); }
  h('Opponent'); chips([...Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), ['dua', 'Two players, one screen'], ['jauh', 'A friend, online']], opt.mode, k => { opt.mode = k; menu(); });
  h('Land'); chips(Object.entries(LANDS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), opt.land, k => { opt.land = k; reland(); menu(); });
  h('Armies'); chips([['build', `Build with ${POINTS} points`], ['ready', 'Ready-made']], opt.army, k => { opt.army = k; menu(); });
  const r = document.createElement('div'); r.className = 'row stick'; r.append(button('Shuffle the land', () => { reland(); }), online ? button('Create a room', createRoom, 'go') : button('To battle', start, 'go')); el.append(r);
  const r2 = document.createElement('div'); r2.className = 'row'; r2.append(button('How to play', rules)); el.append(r2);
  el.insertAdjacentHTML('beforeend', '<div class="dev"><img src="img/palatine-crest.png" alt="The Palatine"><span>A game by The Palatine, from the world of <a href="../golden-chersonese/">War of the Golden Chersonese</a>.<br>© 2026 Sidi Muhammad Yusoff Azli Shah. All rights reserved.</span></div>');
}
// battles from history: pick one and a side
function history_(el, h, chips) {
  const sc = SCENARIOS.find(x => x.id === opt.sc) || SCENARIOS[0], d = document.createElement('div'); d.className = 'tales';
  for (const x of SCENARIOS) { const b = button(`<b>${x.year}</b><span><strong>${x.title}</strong>${x.sub}</span>`, () => { opt.sc = x.id; opt.scSide = 0; map = stage(x).map; V.clear(); V.setMap(map); menu(); }); b.setAttribute('aria-pressed', x === sc); d.append(b); } el.append(d);
  if (map.land !== sc.id) { map = stage(sc).map; V.clear(); V.setMap(map); }
  h('Opponent'); chips([...Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), ['dua', 'Two players, one screen']], opt.mode, k => { opt.mode = k; menu(); });
  if (opt.mode !== 'dua') { h('Your side'); chips([[0, sc.names[0]], [1, sc.names[1]]], opt.scSide, k => { opt.scSide = +k; menu(); }); }
  const r = document.createElement('div'); r.className = 'row stick'; r.append(button('How to play', rules), button('To battle', () => tell_(sc), 'go')); el.append(r);
  el.insertAdjacentHTML('beforeend', '<p class="copy">These battles really happened. The armies, numbers and land are the game’s own version.</p>');
}
function tell_(sc) {
  const st = stage(sc); g = new Game({ ...st, seed: newSeed() }); g.tag = ++tag; map = g.map; fx = [...g.f]; enter(); V.clear(); V.setMap(map); V.sync(g); phase = 'arrange'; busy = true; V.frame(me()); const goals = opt.mode === 'dua' ? [0, 1].map(s => `<p><b>${sc.names[s]}:</b> ${sc.goal[s]}</p>`).join('') : `<p><b>Your goal:</b> ${sc.goal[opt.scSide]}</p>`;
  sheet(`<p class="soft">${sc.year}</p><h2>${sc.title}</h2><p>${sc.intro}</p>${goals}<div class="row" id="fin"></div>`); const go = () => { onShut = null; shut(); busy = false; if (g?.sc && phase === 'arrange' && g.arr === undefined) arrange(opt.mode === 'dua' ? 0 : me()); }; $('fin').append(button('Take command', go, 'go')); onShut = go;
}
let onShut = null;
let framed = '';
function preview() { if (phase !== 'menu') return; const w = innerWidth, h = innerHeight, b = $('setup').getBoundingClientRect(), k = [w, h, Math.round(b.top), Math.round(b.left)].join(); if (k === framed) return; framed = k; V.cover(w >= 900 ? { r: w - b.left } : { b: h - b.top }); V.frame(0, false, true); }
addEventListener('resize', () => setTimeout(preview, 60));
function enter() { S.setMood('battle'); framed = ''; V.cover({ t: 46 }); document.body.classList.remove('menu'); V.turning(false); }
function start() { fx = [opt.me, opt.foe]; enter(); V.frame(0); if (opt.army === 'ready') return field([null, null]); raise(0, []); }
// each player spends points in secret, after seeing the land
function raise(s, chosen) {
  busy = false; phase = 'raise'; document.body.classList.add('raise'); g = null; V.clear(); V.marks({}); const f = fx[s], a = legal(f, opt.mine[f + POINTS]) ? { ...opt.mine[f + POINTS] } : standard(f), p = $('panel'); V.frame(s); $('status').innerHTML = `<b>${f}</b>Raise your army for this land`;
  const show = () => {
    const left = POINTS - costOf(a), n = 1 + Object.values(a).reduce((x, y) => x + y, 0); p.innerHTML = `<h2>${left} <small>of ${POINTS} points left · ${n} units</small></h2><p class="soft">The ${nameOf(f, 'raja')} is free.</p>`; const box = document.createElement('div'); box.className = 'buy';
    for (const t in COST) { const m = limitOf(f, t), U = UNITS[t]; if (!m) continue; const d = document.createElement('div'); d.innerHTML = `<span><b>${nameOf(f, t)}</b><small>${U.en} · ${COST[t]} points · up to ${m}</small></span>`; const less = button('−', () => { a[t]--; show(); }, '', !a[t]), more = button('+', () => { a[t] = (a[t] || 0) + 1; show(); }, '', a[t] >= m || COST[t] > left); less.setAttribute('aria-label', `One ${U.en} fewer`); more.setAttribute('aria-label', `One ${U.en} more`); const c = document.createElement('i'); c.textContent = a[t] || 0; d.append(less, c, more); box.append(d); }
    p.append(box); const row = document.createElement('div'); row.className = 'row stick2';
    row.append(button('Ready-made', () => { for (const t in COST) a[t] = 0; Object.assign(a, standard(f)); show(); }), button('Muster', () => {
      if (n < 5) return; opt.mine[f + POINTS] = { ...a }; store.set('catur-opt', opt); chosen[s] = { ...a }; if (N) return sendArmy(chosen[s]); if (opt.mode === 'dua' && s === 0) { p.innerHTML = `<h2>Pass the screen to player 2</h2><p>${opt.foe} chooses next. ${opt.me}’s army stays hidden until both are ready.</p>`; const q = document.createElement('div'); q.className = 'row'; q.append(button(`I’m ${opt.foe}`, () => raise(1, chosen), 'go')); p.append(q); return; }
      if (opt.mode !== 'dua') chosen[1] = opt.mode === 'muda' ? standard(opt.foe) : muster(opt.foe, map, rng(newSeed())); field(chosen); }, 'go', n < 5)); p.append(row);
  }; show();
}
function field(armies) { busy = false; document.body.classList.remove('raise'); g = new Game({ map, seed: newSeed(), factions: fx, armies }); g.tag = ++tag; V.sync(g); arrange(0); }
function resume(s) { fx = [...s.state.f]; opt = { ...opt, ...s.opt }; g = new Game({ state: s.state }); map = g.map; g.tag = ++tag; V.setMap(map); V.sync(g); enter(); phase = 'play'; turn(true); }
const keep = () => N ? saveRoom() : g.over ? store.del('catur-save') : store.set('catur-save', { state: g.save(), opt });

// before the battle: put any unit on any square of your first two rows
function arrange(s) {
  phase = 'arrange'; sel = null; const side = s; if (!human(s)) return begin(); V.frame(s); g.arr = side; draw();
}
async function begin() {
  g.arr = undefined; if (g.sc) { g.begin(tale().first); phase = 'play'; busy = false; keep(); return turn(true); } const rolls = roll(); g.begin(rolls.at(-1)[0] > rolls.at(-1)[1] ? 0 : 1); await opening(rolls);
}
// one die each, highest goes first; ties roll again
function roll() { const o = [], d = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 6; do o.push([d(), d()]); while (o.at(-1)[0] === o.at(-1)[1]); return o; }
async function opening(rolls) {
  phase = 'roll'; busy = true; sel = null; V.lift(null); V.marks({}); const here = run, el = $('dice'), p = $('panel'), slow = !matchMedia('(prefers-reduced-motion: reduce)').matches; $('status').innerHTML = '<b>Who goes first?</b>'; p.innerHTML = '<h2>Who goes first?</h2><p>Each army rolls one die. The higher roll moves first.</p>';
  const show = (a, b, end) => { el.innerHTML = [a, b].map((v, s) => `<div class="dline"><span>${who(s)}</span>${die(v, end ? (v > [a, b][1 - s] ? 'hit' : a === b ? '' : 'no') : '')}</div>`).join(''); }; el.classList.remove('hidden');
  for (const [a, b] of rolls) { S.play('dice'); if (slow) for (let k = 0; k < 9; k++) { show(1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)); await wait(70); } show(a, b, true); el.insertAdjacentHTML('beforeend', `<b>${a === b ? 'A tie. Roll again.' : `${human(a > b ? 0 : 1) && opt.mode !== 'dua' ? 'You move' : who(a > b ? 0 : 1) + ' moves'} first`}</b>`); await wait(a === b ? 900 : 1700); if (here !== run) { el.classList.add('hidden'); return; } }
  el.classList.add('hidden'); phase = 'play'; busy = false; keep(); turn();
}

// ---------- turns ----------
async function turn(resumed) {
  sel = aim = peek = null; undo = []; V.lift(null); V.sync(g); if (g.over) return finish(); const mine = human(g.side); keep();
  if (!N && opt.mode === 'dua') { busy = true; draw(); await V.frame(g.side); busy = false; } else if (resumed || g.round === 1) V.frame(me());
  draw(); if (!mine && !N) computer();
}
async function computer() {
  busy = true; const me = run; draw(); await wait(350); let walks = [];
  for (;;) {
    const o = choose(g, opt.mode, tag * 31 + 7); if (me !== run) return; if (!o) { if (g.phase === 'fight') break; await Promise.all(walks); if (me !== run) return; g.toArms(); V.shade(g); if (!g.left) break; draw(); await wait(300); continue; }
    const u = g.units.find(k => k.id === o.u.id);
    if (o.e) { const foe = g.units.find(k => k.id === o.e.id); V.lift(u.id); V.marks({ me: [u.i], hit: [foe.i] }); await V.focus(foe.i); await wait(420); if (me !== run) return; const ev = play(g, o); await battle(ev.fight); V.lift(null); V.marks({}); }
    else if (o.ride) { const ev = play(g, o); if (ev.move?.path) { S.play('step'); await V.walk(g, u, ev.move.path); } }
    else { const ev = play(g, o); S.play('step'); walks.push(V.walk(g, u, ev.move.path)); await wait(170); }
    if (me !== run) return; V.shade(g); status(); if (g.over) return finish();
  }
  await Promise.all(walks); if (me !== run) return; busy = false; endTurn();
}
function endTurn() { if (busy) return; g.endTurn(); tell({ k: 'end' }); turn(); }
async function finish() {
  if (N) saveRoom(); else store.del('catur-save'); busy = true; draw(); V.marks({}); const w = g.over.winner, how = { exit: 'the Raja got away', raja: 'the king has fallen', alone: 'the king has no army left and surrenders', time: g.sc ? 'the last round is over' : `after ${LAST_ROUND} rounds, the stronger army stands` }[g.over.how]; const won = w !== null && human(w); S.play(won ? 'win' : 'lose'); await wait(700);
  const title = w === null ? 'A draw' : !N && opt.mode === 'dua' ? `${who(w)} wins` : won ? 'Victory' : 'Defeat';
  sheet(`<h2>${title}</h2><p>${w === null ? 'Neither side can claim the field' : who(w) + ' takes the field'}: ${how}.</p><p class="soft">${who(0)}: ${g.army(0).length} units, ${g.strength(0)} strength left. ${who(1)}: ${g.army(1).length} units, ${g.strength(1)} strength left. Round ${g.round}.</p><div class="row" id="fin"></div>`);
  if (g.sc) { const sc = tale(); $('fin').insertAdjacentHTML('beforebegin', `<h3>What really happened</h3><p>${sc.after}</p>`); $('fin').append(button('Fight it again', () => { shut(); tell_(sc); }, 'go'), ...(opt.mode === 'dua' ? [] : [button('Take the other side', () => { shut(); opt.scSide = 1 - opt.scSide; tell_(sc); })]), button('Main menu', () => { shut(); menu(); })); return; }
  if (N) { $('fin').append(button('Fight again', askAgain, 'go'), button('Leave the room', () => { shut(); store.del('catur-net'); menu(); })); againNote(); return; }
  $('fin').append(button('Fight again on new land', () => { shut(); reland(); start(); }, 'go'), button('Same land again', () => { shut(); start(); }), button('Change armies', () => { shut(); menu(); }));
}

// ---------- your orders ----------
function select(u) { sel = u; aim = null; peek = null; V.lift(u ? u.id : null); draw(); }
async function doMove(to) { const u = sel, was = g.save(), r = g.move(u, to); if (!r) return; undo.push(was); tell({ k: 'move', u: u.id, path: r.path }); busy = true; aim = null; V.marks({}); S.play('step'); await V.walk(g, u, r.path); busy = false; V.shade(g); sel = null; V.lift(null); keep(); draw(); }
function toArms() { undo.push(g.save()); g.toArms(); tell({ k: 'arms' }); sel = null; V.lift(null); V.shade(g); if (!g.left) { undo = []; return endTurn(); } keep(); draw(); }
async function doAttack() {
  const { e } = aim, u = sel; aim = null; busy = true; V.marks({}); draw(); undo = []; const res = g.attack(u, e); if (res) { tell({ k: 'hit', res }); await battle(res); } busy = false; sel = null; V.lift(null); V.shade(g); if (g.over) return finish(); keep(); if (g.riding != null) return select(u); draw();
}
async function doRide(to) { const u = sel, r = g.ride(u, to); if (!r) return; tell({ k: 'ride', u: u.id, path: r.path }); sel = null; V.lift(null); if (r.path) { busy = true; V.marks({}); S.play('step'); await V.walk(g, u, r.path); busy = false; } V.shade(g); keep(); draw(); }
function takeBack() { if (!undo.length) return; g = new Game({ state: undo.pop() }); g.tag = ++tag; tell({ k: 'back' }); V.sync(g); sel = null; V.lift(null); draw(); }
const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (v, c = '') => `<div class="d ${c}">${[...Array(9)].map((_, k) => `<i${PIP[v].includes(k) ? ' class="on"' : ''}></i>`).join('')}</div>`;
async function battle(r) {
  const el = $('dice'), all = [...g.units], f = id => { const u = all.find(k => k.id === id); return u ? nm(u) : null; }; const A = names[r.u] || f(r.u), B = names[r.e] || f(r.e); el.classList.remove('hidden'); S.play('dice');
  const show = (roll) => { const L = (n, d, need) => `<div class="dline"><span>${n}</span>${d.map(v => die(roll ? 1 + Math.floor(Math.random() * 6) : v, roll ? '' : v >= need ? 'hit' : 'no')).join('')}</div>`; el.innerHTML = L(A, r.ra, r.needA) + (r.rd.length ? L(B, r.rd, r.needD) : ''); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let k = 0; k < 7; k++) { show(true); await wait(62); } show(false); const say = r.trapped !== undefined ? `${r.trapped === r.e ? B : A} is trapped and destroyed` : r.back ? `${r.back.id === r.e ? B : A} falls back` : ''; if (say) el.insertAdjacentHTML('beforeend', `<b>${say}</b>`); await wait(say ? 750 : 430);
  if (r.kind === 'shoot') S.play(/Meriam|Istinggar/.test(A) ? 'gun' : 'arrow'); await V.fight(g, r, () => S.play(r.ha || r.hd ? 'hit' : 'miss')); await wait(320); el.classList.add('hidden');
}
let names = {}; const learn = () => { if (g) for (const u of g.units) names[u.id] = nm(u); };

function tap({ unit, square }) {
  if (busy || !g || phase === 'menu' || phase === 'raise' || phase === 'roll' || g.over) return; const u = unit !== null ? g.units.find(k => k.id === unit) : square !== null ? g.unitAt(square) : null;
  if (phase === 'arrange' && N?.placed) return; if (phase === 'arrange') { const to = u ? u.i : square; if (!sel) return u && u.s === g.arr ? select(u) : null; if (u === sel) return select(null); if (to !== null && g.place(sel, to)) { V.sync(g); S.play('step'); } return select(null); }
  if (g.riding != null) { if (human(g.side)) { sel = g.units.find(k => k.id === g.riding); if (!u && square !== null && g.rides(sel).includes(square)) doRide(square); } return; }
  if (!human(g.side)) return; const sq = u ? u.i : square; if (sq === null) return;
  if (u && u.s === g.side) { return select(sel === u ? null : u); }
  if (g.phase === 'fight' && u && sel && !sel.done && g.targets(sel, sel.i, !!sel.moved).includes(u)) { if (aim && aim.e === u) return doAttack(); aim = { e: u, o: g.odds(sel, sel.i, u, sel.moved || 0) }; peek = null; return draw(); }
  if (u) { aim = null; peek = { unit: u }; return draw(); }
  if (g.phase === 'move' && sel && !sel.done) { if (g.reach(sel).has(sq) && sq !== sel.i) return doMove(sq); }
  aim = null; peek = { sq }; draw();
}

// ---------- what you see ----------
function status() { learn(); const k = g.army(0).length, n = g.army(1).length; $('status').innerHTML = phase === 'arrange' ? '<b>Before the battle</b>' : `<b>${(N || opt.mode !== 'dua') && human(g.side) ? 'You' : who(g.side)}: ${g.phase === 'move' ? 'move' : 'attack'}</b>Round ${g.round}${g.sc ? ' of ' + g.sc.limit : ''} · ${me() ? n : k} ${g.sc ? '' : 'units '}against ${me() ? k : n}${N && N.state !== 'on' ? '<br>Reconnecting…' : ''}`; }
function terrainCard(i) { const t = TERRAIN[g.terr(i)]; return `<h2>${t.ms} <small>${t.en}</small></h2><p>${t.rule}</p><p>${t.perk}</p>`; }
function unitCard(u) { const U = UNITS[u.t], t = TERRAIN[g.terr(u.i)], tr = u.t === 'gajah' && g.f[u.s] === 'Ligor' ? 1 : 0; return `<h2>${nm(u)} <small>${U.en}, ${who(u.s)}</small></h2><div class="stats"><span>Strength <b>${u.hp}/${g.maxHp(u.s, u.t)}</b></span><span>Moves <b>${g.moves(u)}</b></span><span>Attack <b>${U.a}</b></span><span>Defence <b>${U.d + tr}</b></span>${U.r ? `<span>Range <b>${U.min ? U.min + '–' : ''}${g.range(u)}</b></span>` : ''}</div><p>${U.perk}</p><p class="soft">On ${t.en.toLowerCase()}: hit on ${t.hit}+.${g.inLine(u) ? ' Standing in line: +1 die.' : ''}</p>`; }
function draw() {
  if (!g || phase === 'raise' || phase === 'roll') return; status(); const p = $('panel'); p.innerHTML = ''; const row = document.createElement('div'); row.className = 'row'; const add = h => p.insertAdjacentHTML('beforeend', h);
  if (phase === 'arrange') {
    const s = g.arr; add(`<h2>${!N && opt.mode === 'dua' ? who(s) + ', arrange your army' : 'Arrange your army'}</h2><p>${sel ? `Tap any green square for ${nm(sel)}. If a unit is there, they change places.` : g.sc ? 'Tap two of your units to swap their places, or start as you are.' : 'Tap a unit, then tap where it should stand: anywhere in your first two rows. Foot soldiers side by side form a line and fight better.'}</p>`); V.marks(sel ? { go: g.camp(s), me: [sel.i] } : { me: g.army(s).map(u => u.i) });
    if (N) { if (N.placed) { p.innerHTML = '<h2>Your army is ready</h2><p>Waiting for the other player to finish placing.</p>'; V.marks({}); return; } row.append(button('Ready', sendPlaces, 'go')); p.append(row); return; }
    row.append(button(s === 0 && opt.mode === 'dua' ? 'Done: over to player 2' : 'Begin the battle', () => { sel = null; V.lift(null); if (s === 0 && opt.mode === 'dua') arrange(1); else begin(); }, 'go')); p.append(row); return;
  }
  const mine = human(g.side) && !busy && !g.over, m = {};
  if (mine && sel && !sel.done) { m.me = [sel.i]; if (g.phase === 'move') m.go = [...g.reach(sel).keys()].filter(i => i !== sel.i); else m.hit = g.targets(sel, sel.i, !!sel.moved).map(e => e.i); }
  else if (mine && sel) m.me = [sel.i]; else if (mine && g.phase === 'fight') m.foe = g.army(g.side).filter(u => !u.done).map(u => u.i); if (aim) m.hit = [aim.e.i];
  if (peek?.unit) { const e = peek.unit; m.foe = [...g.reach(e).keys()]; m.go = []; m.hit = []; } if (peek?.sq !== undefined) m.from = [peek.sq]; if (!busy) V.marks(m);
  if (!mine) { add(`<h2>${who(g.side)} ${human(g.side) ? '' : g.phase === 'move' ? 'is moving' : 'attacks'}</h2><p class="soft">${N ? N.state === 'on' ? 'You’ll see each move as it’s made.' : 'The connection dropped. The battle is saved and will carry on once you’re both back.' : 'Gold dice are hits.'}</p>`); return; }
  if (aim) {
    const { e, o } = aim, F = g.forecast(sel, sel.i, e, o), die_ = n => n + (n === 1 ? ' die' : ' dice'), ground = TERRAIN[g.terr(e.i)].en.toLowerCase();
    add(`<div class="vs"><div><strong>${nm(sel)}</strong>${die_(o.a)}, hits on ${o.needA}+<small>${o.why.join(' · ') || '&nbsp;'}</small></div><div><strong>${nm(e)}</strong>${o.d ? `${die_(o.d)}, hits on ${o.needD}+` : 'Can’t strike back'}<small>${[`On ${ground}`, ...o.whyD].join(' · ')}</small></div></div><p>Destroys it: <b>${pct(F.kill)}</b>${o.d ? ` · You lose the unit: <b>${pct(F.lose)}</b>` : ''}</p>${F.te ? '<p>It is trapped: if it loses, it is destroyed.</p>' : ''}${F.tu ? '<p>Your unit has no way back: if it loses, it is destroyed.</p>' : ''}`);
    row.append(button('Attack', doAttack, 'go'), button('Cancel', () => { aim = null; draw(); })); p.append(row); return;
  }
  if (g.riding != null) { const h = sel = g.units.find(k => k.id === g.riding); V.lift(h.id); V.marks({ me: [h.i], go: g.rides(h) }); add('<h2>Ride away</h2><p>The charge won. Tap a green square to ride up to 2 squares away, or stay.</p>'); row.append(button('Stay here', () => doRide(h.i), 'go')); p.append(row); return; }
  const mv = g.phase === 'move', n = g.left, some = `${n} unit${n === 1 ? '' : 's'}`;
  if (peek?.unit) add(unitCard(peek.unit)); else if (peek?.sq !== undefined) add(terrainCard(peek.sq)); else if (sel) { add(unitCard(sel)); if (sel.done) add(`<p class="soft">${mv ? 'Has moved. It can attack once everyone has moved.' : sel.hit ? 'Has attacked.' : 'No enemy in reach.'}</p>`); }
  else add(mv ? `<h2>1. Move <small>${n ? some + ' still can' : 'everyone has moved'}</small></h2><p>${n ? 'Tap a unit, then a green square. Get two units beside the same enemy for a flank bonus.' : 'Now attack.'}</p>${g.sc ? `<p class="soft">${tale().goal[g.side]}</p>` : ''}` : `<h2>2. Attack <small>${n ? some + ' can attack' : 'no attacks left'}</small></h2><p>${n ? 'Tap a unit on an orange square, then a red enemy. You don’t have to attack.' : 'End your turn.'}</p>`);
  if (undo.length) row.append(button('Take back', takeBack)); if (peek || sel) row.append(button('Back', () => select(null)));
  row.append(mv ? button('Done moving', toArms, n && !g.army(g.side).some(u => u.moved) ? '' : 'go') : button('End turn', endTurn, n ? '' : 'go pulse')); p.append(row);
}

// ---------- a friend, online ----------
// The host is side 0 and settles the shared things: the land, the first dice, a new battle. Whoever's turn it is
// sends each step with the state after it; N.n counts the steps, so after a dropped connection the longer record wins.
const roomLink = () => { const u = new URL(location.href); u.search = ''; u.hash = ''; const b = new URLSearchParams(location.search).get('broker'); u.searchParams.set('room', N.code); if (b) u.searchParams.set('broker', b); return u.href; };
const saveRoom = () => { if (N) store.set('catur-net', { code: N.code, side: N.side, key: N.key, guest: N.guest, n: N.n, gid: N.gid, state: g && phase === 'play' ? g.save() : null }); };
const send = m => N?.link?.send(m);
function tell(m) { if (!N) return; N.n++; send({ ...m, n: N.n, gid: N.gid, state: g.save() }); saveRoom(); }
function mine() { send({ k: 'me', gid: N.gid, f: N.f, army: N.army, placed: N.placed, again: N.again }); }
function openRoom(o) {
  N = { n: 0, gid: 1, state: 'opening', f: null, army: undefined, placed: null, again: false, them: {}, queue: [], ...o }; const room = N; document.body.classList.add('menu');
  Net.connect({ side: N.side, code: N.code, key: N.side ? N.key : N.guest, onOpen: k => { if (N !== room) return; if (k) N.guest = k; hello(); }, onData: m => { if (N === room) { N.queue.push(m); pump(); } }, onState: s => { if (N !== room) return; N.state = s; if (N.show) N.show(); else if (g && phase === 'play') { if (!busy || !human(g.side)) draw(); else status(); } } }).then(l => { if (N === room) N.link = l; else l.close(); }).catch(e => { console.error(e); if (N === room) { N.state = 'unsupported'; N.show?.(); } });
}
function hello() { // on every new connection, both sides repeat all they know
  if (N.side === 0) send({ k: 'host', gid: N.gid, map, f: N.f, army: opt.army }); mine(); if (g && phase === 'arrange' && N.side === 0) send({ k: 'field', gid: N.gid, state: g.save() }); if (g && phase === 'play') send({ k: 'sync', gid: N.gid, n: N.n, state: g.save() });
}
const card = h => { const el = $('setup'); el.innerHTML = h; framed = ''; queueMicrotask(preview); return el; };
const NOTE = { opening: 'Opening the room…', waiting: 'Waiting for your friend to open the link…', joining: 'Joining…', absent: 'The other player isn’t in the room yet. Trying again…', lost: 'Connection lost. Trying again…', busy: 'Still opening the room. Trying again…', unsupported: 'This browser can’t connect to another player. Try the latest Chrome, Edge, Firefox or Safari.', on: 'Connected.' };
function createRoom() {
  store.del('catur-net'); run++; const code = Net.newCode(); fx = [opt.me, null]; openRoom({ side: 0, code, f: opt.me });
  N.show = () => {
    const el = card(`<h1>Room ${N.code}</h1><p class="lead">Send this link to your friend. Keep this page open.</p>`), i = document.createElement('input'); i.readOnly = true; i.value = roomLink(); i.className = 'link'; i.setAttribute('aria-label', 'Link to the room'); i.onclick = () => i.select(); el.append(i);
    const r = document.createElement('div'); r.className = 'row'; if (navigator.share) r.append(button('Share the link', () => navigator.share({ title: 'Catur Perang', text: 'Fight me at Catur Perang:', url: roomLink() }).catch(() => {}), 'go'));
    const c = button('Copy the link', async () => { try { await navigator.clipboard.writeText(roomLink()); c.textContent = 'Copied'; } catch { i.select(); } }, navigator.share ? '' : 'go'); r.append(c, button('Cancel', menu)); el.append(r); el.insertAdjacentHTML('beforeend', `<p role="status">${N.state === 'on' ? 'Your friend is here and choosing an army…' : NOTE[N.state]}</p><p class="copy">You two connect directly, so each of you can see the other’s internet address. Play with people you know.</p>`);
  }; N.show();
}
function joinRoom(code) {
  run++; const old = store.get('catur-net'), key = old?.code === code && old.side === 1 && typeof old.key === 'string' ? old.key : Net.newKey(); if (!map) reland(); phase = 'menu'; V.turning(true); openRoom({ side: 1, code, key }); saveRoom();
  N.show = () => {
    const F = N.them.f; if (!F) { const el = card(`<h1>Catur Perang</h1><p class="lead">You’re invited to a battle in room ${N.code}.</p><p role="status">${N.full ? 'This room already has two players.' : NOTE[N.state] || ''}</p>`), r = document.createElement('div'); r.className = 'row'; r.append(button('Main menu', () => { store.del('catur-net'); menu(); })); el.append(r); return; }
    const el = card(`<h1>Catur Perang</h1><p class="lead">You’re facing ${F}. Choose your army.</p>`), d = document.createElement('div'); d.className = 'shields'; N.pick = N.pick && N.pick !== F ? N.pick : Object.keys(FACTIONS).find(k => k !== F);
    for (const f in FACTIONS) { const b = button(`<img src="img/emblems/${f}.png" alt="">${f}`, () => { N.pick = f; N.show(); }, '', f === F); b.setAttribute('aria-pressed', N.pick === f); d.append(b); }
    el.append(d); el.insertAdjacentHTML('beforeend', `<p class="perk"><b>${FACTIONS[N.pick].perk}.</b> ${FACTIONS[N.pick].text}</p>${N.state === 'on' ? '' : `<p role="status">${NOTE[N.state] || ''}</p>`}`); const r = document.createElement('div'); r.className = 'row'; r.append(button('How to play', rules), button('To battle', () => { N.f = N.pick; mine(); advance(); }, 'go')); el.append(r);
  }; N.show();
}
function rejoin(s) {
  const state = Net.readState(s.state), code = Net.cleanCode(s.code); if (!state || !code) { store.del('catur-net'); return menu(); }
  run++; g = new Game({ state }); map = g.map; fx = [...g.f]; g.tag = ++tag; V.clear(); V.setMap(map); V.sync(g); const side = s.side ? 1 : 0; openRoom({ side, code, key: s.key, guest: s.guest, n: s.n | 0, gid: s.gid | 0 || 1, f: g.f[side], army: null, placed: [] }); N.them = { f: g.f[1 - side] }; enter(); phase = 'play'; turn(true);
}
function sendArmy(a) { N.army = a; mine(); waiting('Your army is mustered', 'Waiting for the other player to finish choosing.'); advance(); }
function waiting(h, t) { if (phase === 'raise') $('panel').innerHTML = `<h2>${h}</h2><p>${t}</p>`; }
function sendPlaces() { sel = null; V.lift(null); N.placed = g.army(N.side).map(u => [u.id, u.i]); mine(); draw(); advance(); }
// move on when both players have done their part
function advance() {
  const T = N.them; if (N.show && N.f && T.f) { N.show = null; fx = N.side ? [T.f, N.f] : [N.f, T.f]; phase = 'raise'; enter(); if ((N.side ? N.mode : opt.army) === 'ready') { document.body.classList.add('raise'); V.clear(); V.frame(N.side); N.army = null; mine(); waiting('Ready-made armies', 'Waiting for the other player…'); } else raise(N.side, []); }
  if (N.side !== 0) return;
  if (phase === 'raise' && N.army !== undefined && T.army !== undefined) { g = new Game({ map, seed: newSeed(), factions: fx, armies: [N.army, T.army] }); send({ k: 'field', gid: N.gid, state: g.save() }); placing(); }
  if (phase === 'arrange' && N.placed && T.placed) { const all = new Map([...N.placed, ...T.placed]); if (g.units.every(u => g.camp(u.s).includes(all.get(u.id))) && new Set(all.values()).size === g.units.length) for (const u of g.units) u.i = u.home = all.get(u.id); const rolls = roll(); g.begin(rolls.at(-1)[0] > rolls.at(-1)[1] ? 0 : 1); N.n = 1; send({ k: 'go', gid: N.gid, n: 1, rolls, state: g.save() }); g.arr = undefined; V.sync(g); opening(rolls); }
}
function placing() { document.body.classList.remove('raise'); busy = false; g.tag = ++tag; V.sync(g); arrange(N.side); }
function take(state) { g = new Game({ state }); g.tag = tag; }
async function pump() { if (N.pumping) return; const room = N; room.pumping = true; while (N === room && room.queue.length) { if (busy && phase === 'roll') { await wait(120); continue; } try { await hear(room.queue.shift()); } catch (e) { console.error(e); } } room.pumping = false; }
async function hear(m) {
  const T = N.them, gid = Number.isInteger(m.gid) ? m.gid : 0;
  if (m.k === 'full') { N.full = true; N.link?.close(); return N.show?.(); }
  if (m.k === 'host' && N.side === 1) { const mp = Net.readMap(m.map); if (!mp || !Net.okFaction(m.f) || (g && phase === 'play' && gid === N.gid)) return; if (gid !== N.gid) fresh(gid); const next = gid > 1 && !N.show; T.f = m.f; N.mode = m.army === 'ready' ? 'ready' : 'build'; if (!map || map.seed !== mp.seed || map.g.join() !== mp.g.join()) { map = mp; V.clear(); V.setMap(map); } if (N.show) N.show(); if (N.f === T.f) { N.f = null; N.show?.(); } mine(); if (next && N.army === undefined && phase === 'raise') rematch(); return advance(); }
  if (m.k === 'me' && gid === N.gid) { if (Net.okFaction(m.f) && (N.side || !T.f) && m.f !== N.f && !T.f) T.f = m.f; if (T.f && m.army !== undefined && T.army === undefined && Net.okArmy(T.f, m.army)) T.army = m.army; if (m.placed) T.placed = Net.readPlaces(m.placed); T.again = !!m.again; if (N.show && N.side === 0) N.show(); advance(); againNote(); return maybeAgain(); }
  if (m.k === 'ask') { if (g && phase === 'play') send({ k: 'sync', gid: N.gid, n: N.n, state: g.save() }); return; } if (gid !== N.gid) return; const st = Net.readState(m.state); if (!st) return;
  if (m.k === 'field' && N.side === 1 && !(g && ['arrange', 'roll', 'play'].includes(phase))) { map = st.map; g = new Game({ state: st }); return placing(); }
  if (m.k === 'go' && N.side === 1 && phase !== 'play') { const rolls = Net.readRolls(m.rolls); if (!rolls) return; g = new Game({ state: st }); g.tag = ++tag; V.sync(g); N.n = 1; N.show = null; return opening(rolls); }
  if (m.k === 'sync') { if (!Number.isInteger(m.n) || m.n <= N.n) return; const was = phase; N.show = null; map = st.map; g = new Game({ state: st }); g.tag = ++tag; N.n = m.n; fx = [...st.f]; if (was !== 'play') { document.body.classList.remove('raise', 'menu'); enter(); } phase = 'play'; busy = false; return turn(true); }
  if (!g || phase !== 'play' || human(g.side) || !Number.isInteger(m.n)) return; if (m.n !== N.n + 1) { if (m.n > N.n) send({ k: 'ask' }); return; }
  N.n = m.n; const here = run; busy = true;
  if (m.k === 'move' || m.k === 'ride') { const path = Net.readPath(m.path), u = g.units.find(k => k.id === m.u); take(st); if (path && u) { S.play('step'); await V.walk(g, u, path); } }
  else if (m.k === 'hit') { const res = Net.readFight(m.res), u = res && g.units.find(k => k.id === res.u), e = res && g.units.find(k => k.id === res.e); if (u && e) { V.lift(u.id); V.marks({ me: [u.i], hit: [e.i] }); await V.focus(e.i); await wait(380); } take(st); if (u && e) await battle(res); V.lift(null); V.marks({}); }
  else { take(st); if (m.k === 'back') V.sync(g); }
  if (here !== run) return; busy = false; V.shade(g); saveRoom(); if (m.k === 'end' || g.over) return g.over ? finish() : turn(); draw();
}
function askAgain() { N.again = true; mine(); againNote(); maybeAgain(); }
function againNote() { const f = $('fin'); if (!N || !f || $('sheet').classList.contains('hidden')) return; let p = $('again'); if (!p) { p = document.createElement('p'); p.id = 'again'; f.after(p); } p.textContent = N.again ? 'Waiting for the other player…' : N.them.again ? 'The other player wants to fight again.' : ''; }
function fresh(gid) { run++; shut(); Object.assign(N, { gid, n: 0, army: undefined, placed: null, again: false }); N.them = { f: N.them.f }; g = null; busy = false; phase = 'raise'; }
function maybeAgain() { if (N.side !== 0 || !N.again || !N.them.again || !g?.over) return; const T = N.them.f; fresh(N.gid + 1); N.them.f = T; reland(); hello(); rematch(); }
function rematch() { saveRoom(); phase = 'raise'; enter(); if ((N.side ? N.mode : opt.army) === 'ready') { document.body.classList.add('raise'); N.army = null; mine(); waiting('Ready-made armies', 'Waiting for the other player…'); } else raise(N.side, []); }

// ---------- rules ----------
const sheet = h => { $('sheet-body').innerHTML = h; $('sheet').classList.remove('hidden'); $('sheet-x').focus(); }, shut = () => { $('sheet').classList.add('hidden'); const f = onShut; onShut = null; f?.(); };
function rules() {
  const tr = Object.values(TERRAIN).map(t => `<tr><td><b>${t.ms}</b>${t.en}</td><td>${t.rule}</td><td>${t.perk}</td></tr>`).join(''), un = Object.values(UNITS).map(u => `<tr><td><b>${u.ms}</b>${u.en}</td><td>${u.m}</td><td>${u.a}</td><td>${u.d}</td><td>${u.hp}</td><td>${u.perk}</td></tr>`).join(''), fa = Object.entries(FACTIONS).map(([k, f]) => `<tr><td><b>${k}</b></td><td><b>${f.perk}</b>${f.text}</td></tr>`).join('');
  sheet(`<h2>How to play</h2><p>${g?.sc ? `<b>${tale().title}.</b> ${opt.mode === 'dua' ? '' : 'Your goal: ' + tale().goal[me()]}</p><p>` : ''}Two armies, a board of 12 by 11 squares, and new land every battle. Every map was tested with computer armies, and only the ones where both ends win about equally often are used.</p>
  <h3>Defeat the king</h3><p>Destroy the enemy Raja to win. A Raja with no army left surrenders. If both still stand after round ${LAST_ROUND}, the army with more strength left wins.</p>
  <h3>Raise your army</h3><p>Look at the land, then spend up to ${POINTS} points in secret. The Raja is free. Place each unit on any square of your first two rows.</p><table><tr><th>Unit</th><th>Points</th><th>Most</th></tr>${Object.keys(COST).map(t => `<tr><td>${UNITS[t].ms}</td><td>${COST[t]}</td><td>${limitOf('Acheh', t)}${t === 'gajah' ? ' (Ligor 2, Feringgi none)' : t === 'meriam' ? ' (Feringgi 3)' : ''}</td></tr>`).join('')}</table>
  <h3>Who goes first</h3><p>When both armies are in place, each side rolls one die. The higher roll moves first. Ties roll again.</p>
  <h3>Grand battles</h3><p>The board is 30 squares wide, each army has 90 points, and every limit is doubled. The last round is 30. On a phone, drag to move along the field, pinch to zoom, or tap the small map to jump. On a computer, drag with the right mouse button, scroll to zoom, or click the small map.</p>
  <h3>Battles from history</h3><p>Each has its own land, armies, goal and last round. You can swap your units’ places first, and the attacker moves first instead of rolling.</p>
  <h3>Your turn</h3><ol><li><b>Move.</b> Each of your units may move once, in any order.</li><li><b>Attack.</b> When everyone is in place, each unit may attack once. You never have to attack.</li></ol><p>Then the enemy does the same.</p><p>Units move up, down, left or right, not diagonally. They can pass friends but not enemies. A unit can always move at least 1 square, unless it is barred from that ground.</p>
  <h3>Attacking</h3><ol><li>Fight an enemy on any of the 8 squares around you, diagonals too, or shoot one within range.</li><li>Roll your attack dice. On open ground, every 4, 5 or 6 is a hit. Cover makes it 5+; a river makes it 3+.</li><li>In hand-to-hand fighting the defender rolls defence dice at the same time and can hurt you. Nobody strikes back at a shot.</li><li>Each hit takes 1 strength. At 0 the unit is gone.</li></ol><p>Hills, forest and the village block shots, unless the shooter is on a hill.</p>
  <h3>Falling back</h3><p>In hand-to-hand fighting, the side that took more hits falls back 1 square, away from the enemy. If the hits are equal, nobody moves.</p><ul><li>If a friend is standing behind, the unit holds its ground.</li><li>If there is no way out (board edge, enemies, or ground it can’t enter), the unit is destroyed.</li><li>A horseman who wins a charge may ride away at once, up to 2 squares, but not to a square next to an enemy.</li><li>A Raja never falls back.</li></ul>
  <h3>Line and flank</h3><p>These count in hand-to-hand fighting only.</p><ul><li><b>Line (+1 die).</b> Two or more foot soldiers side by side in the same row have higher morale. Each rolls 1 more die, attacking or defending.</li><li><b>Flank (+1 die).</b> Another of your units is also next to the enemy you attack, diagonals too. A cannon doesn’t count.</li><li><b>Both sides (+2 dice).</b> Your other unit stands on the exact opposite side of that enemy. This replaces the +1.</li></ul>
  <h3>The land</h3><table><tr><th>Ground</th><th>Moving</th><th>Perk</th></tr>${tr}</table>
  <h3>The units</h3><table><tr><th>Unit</th><th>Mov</th><th>Att</th><th>Def</th><th>Str</th><th>Perk</th></tr>${un}</table>
  <h3>The six armies</h3><table>${fa}</table><p class="soft">Foot soldiers are the Hulubalang, Perajurit, Pemanah and Kerahan. Faction perks for foot soldiers help the Raja too, but he doesn’t stand in line. Neither do Kerahan.</p><p class="copy">© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved.</p>`);
}
$('b-rules').onclick = rules; $('sheet-x').onclick = () => { if (!g?.over || phase !== 'play') shut(); else { shut(); menu(); } }; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').classList.contains('hidden')) $('sheet-x').click(); });
$('b-menu').onclick = () => menu(); $('b-view').onclick = () => V.frame(N ? me() : opt.mode === 'dua' && g ? g.side : 0); const snd = () => { $('b-sound').textContent = S.isOn() ? '♪' : '♪̸'; $('b-sound').setAttribute('aria-label', S.isOn() ? 'Sound on' : 'Sound off'); $('b-sound').style.opacity = S.isOn() ? 1 : .6; }; $('b-sound').onclick = () => { S.toggle(); snd(); }; snd();
try { await V.init($('stage')); V.onTap(tap); const code = Net.cleanCode(new URLSearchParams(location.search).get('room')); if (code) { const old = store.get('catur-net'); if (old?.code === code && old.state && !old.state.over) rejoin(old); else joinRoom(code); } else menu(); } catch (e) { console.error(e); $('setup').innerHTML = '<h1>Catur Perang</h1><p>The 3D board couldn’t start. This game needs a browser with WebGL turned on. Try the latest Chrome, Edge, Firefox or Safari.</p>'; }
if (/[?&]test\b/.test(location.search)) window.__c = { get g() { return g; }, get busy() { return busy; }, tap, V, draw };
