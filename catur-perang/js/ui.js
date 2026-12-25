import { Game, pickMap, LANDS, TERRAIN, UNITS, FACTIONS, nameOf, chance, dist, LAST_ROUND, H, Y, POINTS, COST, limitOf, costOf, legal, standard, muster, rng } from './engine.js';
import { choose, play, LEVELS } from './bot.js';
import { setBoard, SMALL, BIG } from './engine.js';
import { SCENARIOS, stage } from './scenarios.js';
import * as V from './view.js';
import * as S from './sound.js';
import * as Net from './net.js';
import { Room, commands, general, cleanName } from './room.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
let opt = { me: 'Kedah', foe: 'Feringgi', mode: 'sultan', land: 'rawak', army: 'build', size: 'biasa', sc: 'melaka', scSide: 0, mine: {}, ...(store.get('catur-opt') || {}) };
let g = null, sel = null, aim = null, peek = null, busy = false, phase = 'menu', undo = [], map = null, tag = 0, run = 0;
const newSeed = () => 1 + Math.floor(Math.random() * 2e9), pct = x => Math.round(x * 100) + '%';
let N = null; // the online room, when there is one
let fx = ['Kedah', 'Feringgi']; // the two armies in this battle
const tale = () => g?.sc ? SCENARIOS.find(x => x.id === g.sc.id) : null; // the scenario being played
const dua = () => !N && opt.mode === 'dua';
const me = () => N ? seat() % 2 : g?.sc ? opt.scSide : 0, human = s => N ? s === seat() : dua() || s === me(), nm = u => nameOf(g.f[u.s], u.t), who = s => tale()?.names[s] || g.f[s], other = u => 1 - u.s;
const button = (label, fn, cls = '', dis = false) => { const b = document.createElement('button'); b.innerHTML = label; b.className = cls; b.disabled = dis; b.onclick = fn; return b; };

// ---------- opening screen ----------
const wide = () => opt.size === 'besar' ? BIG : SMALL;
function reland() { setBoard(wide()); map = pickMap(opt.land, rng(newSeed())); V.clear(); V.setMap(map); }
function menu() {
  if (N) { N.link?.close(); N = null; } if (location.search.includes('room=')) history.replaceState(null, '', location.pathname);
  run++; phase = 'menu'; S.setMood('menu'); document.body.classList.remove('raise'); busy = false; g = null; sel = aim = null; undo = []; document.body.classList.add('menu'); store.set('catur-opt', opt); if (!map || (opt.size !== 'sejarah' && (map.w !== wide() || SCENARIOS.some(x => x.id === map.land)))) reland(); V.turning(true);
  const el = $('setup'), saved = store.get('catur-save'); el.innerHTML = '<h1>Catur Perang</h1><p class="lead">A small battle on new land every time.</p>';
  if (saved?.state?.units?.[0]?.home !== undefined && saved.state.map.vs && !saved.state.over) { const r = document.createElement('div'); r.className = 'row'; r.append(button(`Continue: ${SCENARIOS.find(x => x.id === saved.state.sc?.id)?.title || `${saved.state.f[0]} against ${saved.state.f[1]}`}, round ${saved.state.round | 0}`, () => resume(saved), 'go')); el.append(r); }
  if (opt.mode === 'jauh') opt.mode = 'sultan'; const room = store.get('catur-room'), code_ = Net.cleanCode(room?.code), q = document.createElement('div'); q.className = 'row'; if (code_) q.append(button(`Back to room ${code_}`, () => joinRoom(code_), 'go')); else q.append(button('Create a game room', () => hostRoom())); q.append(button('Join a room', askCode));
  el.insertAdjacentHTML('beforeend', '<h3>Play together</h3>'); const one = document.createElement('div'); one.className = 'row'; const ob = button('On this device: pass and play', () => { opt.mode = dua() ? 'sultan' : 'dua'; menu(); if (dua()) $('p1')?.scrollIntoView({ block: 'start' }); }); ob.setAttribute('aria-pressed', dua()); one.append(ob); el.append(one, q); el.insertAdjacentHTML('beforeend', `<p class="perk short">${dua() ? 'Two sides, one screen. The board turns to face each player. More friends can share a side.' : 'Share this screen, or play online with each friend on their own device.'}</p>`);
  queueMicrotask(preview); const h = t => { const e = document.createElement('h3'); e.textContent = t; if (t === 'Player 1') e.id = 'p1'; el.append(e); };
  const shields = (key, block) => { const d = document.createElement('div'); d.className = 'shields'; for (const f in FACTIONS) { const b = button(`<img src="img/emblems/${f}.png" alt="">${f}`, () => { opt[key] = f; menu(); }, '', f === opt[block]); b.setAttribute('aria-pressed', opt[key] === f); d.append(b); } el.append(d); const p = document.createElement('p'); p.className = 'perk'; p.innerHTML = `<b>${FACTIONS[opt[key]].perk}.</b> ${FACTIONS[opt[key]].text}`; el.append(p); };
  const chips = (list, cur, fn) => { const d = document.createElement('div'); d.className = 'chips'; for (const [k, l] of list) { const b = button(l, () => fn(k)); b.setAttribute('aria-pressed', k === cur); d.append(b); } el.append(d); return d; };
  h('Battle'); chips([['biasa', 'Ordinary'], ['besar', 'Grand'], ['sejarah', 'From history']], opt.size, k => { opt.size = k; menu(); });
  if (opt.size === 'besar') el.insertAdjacentHTML('beforeend', '<p class="perk short">30 squares wide, 90 points each, twice the units. A long battle, best on a tablet or computer.</p>');
  if (opt.size === 'sejarah') return history_(el, h, chips);
  h(dua() ? 'Player 1' : 'Your army'); shields('me', 'foe'); h(dua() ? 'Player 2' : 'The enemy'); shields('foe', 'me');
  h('Opponent'); chips([...Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), ['dua', 'Two players, one screen']], opt.mode, k => { opt.mode = k; menu(); });
  h('Land'); chips(Object.entries(LANDS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), opt.land, k => { opt.land = k; reland(); menu(); });
  h('Armies'); chips([['build', `Build with ${POINTS} points`], ['ready', 'Ready-made']], opt.army, k => { opt.army = k; menu(); });
  const r = document.createElement('div'); r.className = 'row stick'; r.append(button('Shuffle the land', () => { reland(); }), button('To battle', start, 'go')); el.append(r);
  const r2 = document.createElement('div'); r2.className = 'row'; r2.append(button('How to play', rules)); el.append(r2);
  el.insertAdjacentHTML('beforeend', '<div class="dev"><img src="img/palatine-crest.png" alt="The Palatine"><span>A game by The Palatine, from the world of <a href="../golden-chersonese/">War of the Golden Chersonese</a>.<br>© 2026 Sidi Muhammad Yusoff Azli Shah. All rights reserved.</span></div>');
}
function askCode() { sheet('<h2>Join a room</h2><p>Type the 6-letter code from your friend.</p><input class="link" id="code" maxlength="8" autocapitalize="characters" autocomplete="off" aria-label="Room code"><p id="code-no" class="soft" role="status"></p><div class="row" id="fin"></div>'); const go = () => { const c = Net.cleanCode($('code').value); if (!c) { $('code-no').textContent = 'A code has 6 letters and numbers.'; return; } shut(); joinRoom(c); }; $('code').onkeydown = e => { if (e.key === 'Enter') go(); }; $('fin').append(button('Join', go, 'go')); $('code').focus(); }
// battles from history: pick one and a side
function history_(el, h, chips) {
  const sc = SCENARIOS.find(x => x.id === opt.sc) || SCENARIOS[0], d = document.createElement('div'); d.className = 'tales';
  for (const x of SCENARIOS) { const b = button(`<b>${x.year}</b><span><strong>${x.title}</strong>${x.sub}</span>`, () => { opt.sc = x.id; opt.scSide = 0; map = stage(x).map; V.clear(); V.setMap(map); menu(); }); b.setAttribute('aria-pressed', x === sc); d.append(b); } el.append(d);
  if (map.land !== sc.id) { map = stage(sc).map; V.clear(); V.setMap(map); }
  h('Opponent'); chips([...Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), ['dua', 'Two players, one screen']], opt.mode, k => { opt.mode = k; menu(); });
  if (!dua()) { h('Your side'); chips([[0, sc.names[0]], [1, sc.names[1]]], opt.scSide, k => { opt.scSide = +k; menu(); }); }
  const r = document.createElement('div'); r.className = 'row stick'; r.append(button('How to play', rules), button('To battle', () => tell_(sc), 'go')); el.append(r);
  el.insertAdjacentHTML('beforeend', '<p class="copy">These battles really happened. The armies, numbers and land are the game’s own version.</p>');
}
function tell_(sc) {
  const st = stage(sc); g = new Game({ ...st, seed: newSeed() }); g.tag = ++tag; map = g.map; fx = [...g.f]; enter(); V.clear(); V.setMap(map); V.sync(g); phase = 'arrange'; busy = true; V.frame(me()); const goals = dua() ? [0, 1].map(s => `<p><b>${sc.names[s]}:</b> ${sc.goal[s]}</p>`).join('') : `<p><b>Your goal:</b> ${sc.goal[opt.scSide]}</p>`;
  sheet(`<p class="soft">${sc.year}</p><h2>${sc.title}</h2><p>${sc.intro}</p>${goals}<div class="row" id="fin"></div>`); const go = () => { onShut = null; shut(); busy = false; if (g?.sc && phase === 'arrange' && g.arr === undefined) arrange(dua() ? 0 : me()); }; $('fin').append(button('Take command', go, 'go')); onShut = go;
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
      if (n < 5) return; opt.mine[f + POINTS] = { ...a }; store.set('catur-opt', opt); chosen[s] = { ...a }; if (N) { p.innerHTML = '<h2>Your army is mustered</h2>'; return send({ k: 'army', a: chosen[s] }); } if (dua() && s === 0) { p.innerHTML = `<h2>Pass the screen to player 2</h2><p>${opt.foe} chooses next. ${opt.me}’s army stays hidden until both are ready.</p>`; const q = document.createElement('div'); q.className = 'row'; q.append(button(`I’m ${opt.foe}`, () => raise(1, chosen), 'go')); p.append(q); return; }
      if (!dua()) chosen[1] = opt.mode === 'muda' ? standard(opt.foe) : muster(opt.foe, map, rng(newSeed())); field(chosen); }, 'go', n < 5)); p.append(row);
  }; show();
}
function field(armies) { busy = false; document.body.classList.remove('raise'); g = new Game({ map, seed: newSeed(), factions: fx, armies }); g.tag = ++tag; V.sync(g); arrange(0); }
function resume(s) { fx = [...s.state.f]; opt = { ...opt, ...s.opt }; g = new Game({ state: s.state }); map = g.map; g.tag = ++tag; V.setMap(map); V.sync(g); enter(); phase = 'play'; turn(true); }
const keep = () => N ? 0 : g.over ? store.del('catur-save') : store.set('catur-save', { state: g.save(), opt });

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
  for (const [a, b] of rolls) { S.play('dice'); if (slow) for (let k = 0; k < 9; k++) { show(1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)); await wait(70); } show(a, b, true); el.insertAdjacentHTML('beforeend', `<b>${a === b ? 'A tie. Roll again.' : `${human(a > b ? 0 : 1) && !dua() ? 'You move' : who(a > b ? 0 : 1) + ' moves'} first`}</b>`); await wait(a === b ? 900 : 1700); if (here !== run) { el.classList.add('hidden'); return; } }
  el.classList.add('hidden'); phase = 'play'; busy = false; keep(); turn();
}

// ---------- turns ----------
async function turn(resumed) {
  sel = aim = peek = null; undo = []; V.lift(null); V.sync(g); if (g.over) return finish(); const mine = human(g.side); keep();
  if (dua()) { busy = true; draw(); await V.frame(g.side); busy = false; } else if (resumed || g.round === 1) V.frame(me());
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
function endTurn() { if (busy) return; if (N) return order({ k: 'done', phase: g.phase, round: g.round }); g.endTurn(); turn(); }
async function finish() {
  if (!N) store.del('catur-save'); busy = true; draw(); V.marks({}); const w = g.over.winner, how = { exit: 'the Raja got away', raja: 'the king has fallen', alone: 'the king has no army left and surrenders', time: g.sc ? 'the last round is over' : `after ${LAST_ROUND} rounds, the stronger army stands` }[g.over.how]; const won = w !== null && human(w); S.play(won || (N && seat() === 2) ? 'win' : 'lose'); await wait(700);
  const title = w === null ? 'A draw' : dua() || (N && seat() === 2) ? `${who(w)} wins` : won ? 'Victory' : 'Defeat';
  sheet(`<h2>${title}</h2><p>${w === null ? 'Neither side can claim the field' : who(w) + ' takes the field'}: ${how}.</p><p class="soft">${who(0)}: ${g.army(0).length} ${g.army(0).length === 1 ? 'unit' : 'units'}, ${g.strength(0)} strength left. ${who(1)}: ${g.army(1).length} ${g.army(1).length === 1 ? 'unit' : 'units'}, ${g.strength(1)} strength left. Round ${g.round}.</p><div class="row" id="fin"></div>`);
  if (g.sc) $('fin').insertAdjacentHTML('beforebegin', `<h3>What really happened</h3><p>${tale().after}</p>`); if (N) return roomEnd();
  if (g.sc) { const sc = tale(); $('fin').append(button('Fight it again', () => { shut(); tell_(sc); }, 'go'), ...(dua() ? [] : [button('Take the other side', () => { shut(); opt.scSide = 1 - opt.scSide; tell_(sc); })]), button('Main menu', () => { shut(); menu(); })); return; }
  $('fin').append(button('Fight again on new land', () => { shut(); reland(); start(); }, 'go'), button('Same land again', () => { shut(); start(); }), button('Change armies', () => { shut(); menu(); }));
}

// ---------- your orders ----------
function select(u) { sel = u; aim = null; peek = null; V.lift(u ? u.id : null); draw(); }
async function doMove(to) { if (N) return order({ k: 'move', u: sel.id, to }); const u = sel, was = g.save(), r = g.move(u, to); if (!r) return; undo.push(was); busy = true; aim = null; V.marks({}); S.play('step'); await V.walk(g, u, r.path); busy = false; V.shade(g); sel = null; V.lift(null); keep(); draw(); }
function toArms() { if (N) return order({ k: 'done', phase: g.phase, round: g.round }); undo.push(g.save()); g.toArms(); sel = null; V.lift(null); V.shade(g); if (!g.left) { undo = []; return endTurn(); } keep(); draw(); }
async function doAttack() {
  if (N) return order({ k: 'hit', u: sel.id, e: aim.e.id });
  const { e } = aim, u = sel; aim = null; busy = true; V.marks({}); draw(); undo = []; const res = g.attack(u, e); if (res) await battle(res); busy = false; sel = null; V.lift(null); V.shade(g); if (g.over) return finish(); keep(); if (g.riding != null) return select(u); draw();
}
async function doRide(to) { if (N) return order({ k: 'ride', u: sel.id, to }); const u = sel, r = g.ride(u, to); if (!r) return; sel = null; V.lift(null); if (r.path) { busy = true; V.marks({}); S.play('step'); await V.walk(g, u, r.path); busy = false; } V.shade(g); keep(); draw(); }
function takeBack() { if (N) return order({ k: 'back' }); if (!undo.length) return; g = new Game({ state: undo.pop() }); g.tag = ++tag; V.sync(g); sel = null; V.lift(null); draw(); }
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
  if (phase === 'arrange' && g.arr === undefined) return; if (phase === 'arrange') { const to = u ? u.i : square; if (!sel) return u && u.s === g.arr ? select(u) : null; if (u === sel) return select(null); if (to !== null && g.place(sel, to)) { V.sync(g); S.play('step'); } return select(null); }
  if (g.riding != null) { if (human(g.side) && mineU(g.units.find(k => k.id === g.riding))) { sel = g.units.find(k => k.id === g.riding); if (!u && square !== null && g.rides(sel).includes(square)) doRide(square); } return; }
  if (!human(g.side)) return; const sq = u ? u.i : square; if (sq === null) return;
  if (u && u.s === g.side) { return select(sel === u ? null : u); }
  if (g.phase === 'fight' && u && sel && !sel.done && mineU(sel) && !waitingFor() && g.targets(sel, sel.i, !!sel.moved).includes(u)) { if (aim && aim.e === u) return doAttack(); aim = { e: u, o: g.odds(sel, sel.i, u, sel.moved || 0) }; peek = null; return draw(); }
  if (u) { aim = null; peek = { unit: u }; return draw(); }
  if (g.phase === 'move' && sel && !sel.done && mineU(sel) && !waitingFor()) { if (g.reach(sel).has(sq) && sq !== sel.i) return doMove(sq); }
  aim = null; peek = { sq }; draw();
}

// ---------- what you see ----------
function status() { learn(); const k = g.army(0).length, n = g.army(1).length; $('status').innerHTML = phase === 'arrange' ? '<b>Before the battle</b>' : `<b>${!dua() && human(g.side) ? 'You' : who(g.side)}: ${g.phase === 'move' ? 'move' : 'attack'}</b>Round ${g.round}${g.sc ? ' of ' + g.sc.limit : ''} · ${me() ? n : k} ${g.sc ? '' : 'units '}against ${me() ? k : n}${N && !N.srv && N.state !== 'on' ? '<br>Reconnecting…' : ''}`; }
function terrainCard(i) { const t = TERRAIN[g.terr(i)]; return `<h2>${t.ms} <small>${t.en}</small></h2><p>${t.rule}</p><p>${t.perk}</p>`; }
function unitCard(u) { const U = UNITS[u.t], t = TERRAIN[g.terr(u.i)], tr = u.t === 'gajah' && g.f[u.s] === 'Ligor' ? 1 : 0; return `<h2>${nm(u)} <small>${U.en}, ${who(u.s)}</small></h2><div class="stats"><span>Strength <b>${u.hp}/${g.maxHp(u.s, u.t)}</b></span><span>Moves <b>${g.moves(u)}</b></span><span>Attack <b>${U.a}</b></span><span>Defence <b>${U.d + tr}</b></span>${U.r ? `<span>Range <b>${U.min ? U.min + '–' : ''}${g.range(u)}</b></span>` : ''}</div><p>${U.perk}</p><p class="soft">On ${t.en.toLowerCase()}: hit on ${t.hit}+.${g.inLine(u) ? ' Standing in line: +1 die.' : ''}</p>`; }
// in a room: true when it's this side's turn but not this person's
const waitingFor = () => { if (!N || !g || !human(g.side)) return false; const h = g.riding != null && g.units.find(k => k.id === g.riding); return N.v.done.includes(N.v.you) || !!(h && !mineU(h)) || !g.army(g.side).some(mineU); };
function draw() {
  if (!g || phase === 'raise' || phase === 'roll' || (phase === 'arrange' && g.arr === undefined)) return; status(); const p = $('panel'); p.innerHTML = ''; const row = document.createElement('div'); row.className = 'row'; const add = h => p.insertAdjacentHTML('beforeend', h);
  if (phase === 'arrange') {
    const s = g.arr; add(`<h2>${dua() ? who(s) + ', arrange your army' : 'Arrange your army'}</h2><p>${sel ? `Tap any green square for ${nm(sel)}. If a unit is there, they change places.` : g.sc ? 'Tap two of your units to swap their places, or start as you are.' : 'Tap a unit, then tap where it should stand: anywhere in your first two rows. Foot soldiers side by side form a line and fight better.'}</p>`); V.marks(sel ? { go: g.camp(s), me: [sel.i] } : { me: g.army(s).map(u => u.i) });
    if (N) { row.append(button('Ready', () => { const l = g.army(s).map(u => [u.id, u.i]); sel = null; V.lift(null); g.arr = undefined; V.marks({}); p.innerHTML = '<h2>Your army is ready</h2>'; send({ k: 'places', l }); }, 'go')); p.append(row); return; }
    row.append(button(s === 0 && dua() ? 'Done: over to player 2' : 'Begin the battle', () => { sel = null; V.lift(null); if (s === 0 && dua()) arrange(1); else begin(); }, 'go')); p.append(row); return;
  }
  const mine = human(g.side) && !busy && !g.over && !waitingFor(), m = {};
  if (mine && sel && !sel.done && mineU(sel)) { m.me = [sel.i]; if (g.phase === 'move') m.go = [...g.reach(sel).keys()].filter(i => i !== sel.i); else m.hit = g.targets(sel, sel.i, !!sel.moved).map(e => e.i); }
  else if (mine && sel) m.me = [sel.i]; else if (mine && g.phase === 'fight') m.foe = g.army(g.side).filter(u => !u.done && mineU(u)).map(u => u.i); else if (mine && team()) m.me = g.army(g.side).filter(u => !u.done && mineU(u)).map(u => u.i); if (aim) m.hit = [aim.e.i];
  if (peek?.unit) { const e = peek.unit; m.foe = [...g.reach(e).keys()]; m.go = []; m.hit = []; } if (peek?.sq !== undefined) m.from = [peek.sq]; if (!busy) V.marks(m);
  if (!mine && N && !busy && !g.over && human(g.side)) { // a teammate is still busy
    const h = g.riding != null && g.units.find(k => k.id === g.riding), left = crew(g.side).filter(q => q.on && q.id !== N.v.you && !N.v.done.includes(q.id)).map(q => q.name); if (peek?.unit) add(unitCard(peek.unit)); else add(h && !mineU(h) ? `<h2>${chief(h)?.name || 'A teammate'} may ride away</h2><p>The charge won. You can go on in a moment.</p>` : N.v.done.includes(N.v.you) ? `<h2>You’re done</h2><p>Waiting for ${list(left) || 'the room'}.</p>` : '<h2>You have no units left</h2><p>Your teammates fight on.</p>');
    if (peek) row.append(button('Back', () => select(null))); if (N.v.done.includes(N.v.you)) row.append(button('Not done yet', () => order({ k: 'done', on: false, phase: g.phase, round: g.round }))); p.append(row); return;
  }
  if (!mine) { if (N && peek?.unit && !busy) add(unitCard(peek.unit)); else if (N && peek?.sq !== undefined && !busy) add(terrainCard(peek.sq)); else { const off = N && away(g.side), names_ = N ? crew(g.side).filter(q => q.on).map(q => q.name) : []; add(off ? `<h2>${who(g.side)} is away</h2><p>${list(crew(g.side).map(q => q.name))} lost the connection. The battle waits. ${boss() || seat() === 2 ? 'Tap Menu to find someone else to play.' : ''}</p>` : `<h2>${who(g.side)} ${human(g.side) ? '' : g.phase === 'move' ? 'is moving' : 'attacks'}</h2><p class="soft">${N ? N.srv || N.state === 'on' ? `${names_.length ? list(names_) : 'The computer'} ${names_.length > 1 ? 'are' : 'is'} in command.` : 'The connection dropped. The battle carries on once you’re back.' : 'Gold dice are hits.'}</p>`); } return; }
  if (aim) {
    const { e, o } = aim, F = g.forecast(sel, sel.i, e, o), die_ = n => n + (n === 1 ? ' die' : ' dice'), ground = TERRAIN[g.terr(e.i)].en.toLowerCase();
    add(`<div class="vs"><div><strong>${nm(sel)}</strong>${die_(o.a)}, hits on ${o.needA}+<small>${o.why.join(' · ') || '&nbsp;'}</small></div><div><strong>${nm(e)}</strong>${o.d ? `${die_(o.d)}, hits on ${o.needD}+` : 'Can’t strike back'}<small>${[`On ${ground}`, ...o.whyD].join(' · ')}</small></div></div><p>Destroys it: <b>${pct(F.kill)}</b>${o.d ? ` · You lose the unit: <b>${pct(F.lose)}</b>` : ''}</p>${F.te ? '<p>It is trapped: if it loses, it is destroyed.</p>' : ''}${F.tu ? '<p>Your unit has no way back: if it loses, it is destroyed.</p>' : ''}`);
    row.append(button('Attack', doAttack, 'go'), button('Cancel', () => { aim = null; draw(); })); p.append(row); return;
  }
  if (g.riding != null) { const h = sel = g.units.find(k => k.id === g.riding); V.lift(h.id); V.marks({ me: [h.i], go: g.rides(h) }); add('<h2>Ride away</h2><p>The charge won. Tap a green square to ride up to 2 squares away, or stay.</p>'); row.append(button('Stay here', () => doRide(h.i), 'go')); p.append(row); return; }
  const mv = g.phase === 'move', n = N ? g.army(g.side).filter(u => !u.done && mineU(u)).length : g.left, some = `${n} unit${n === 1 ? '' : 's'}`;
  if (peek?.unit) add(unitCard(peek.unit)); else if (peek?.sq !== undefined) add(terrainCard(peek.sq)); else if (sel) { add(unitCard(sel)); if (!mineU(sel)) add(`<p class="soft">${chief(sel)?.name || 'A teammate'} commands this unit.</p>`); else if (sel.done) add(`<p class="soft">${mv ? 'Has moved. It can attack once everyone has moved.' : sel.hit ? 'Has attacked.' : 'No enemy in reach.'}</p>`); }
  else add(mv ? `<h2>1. Move <small>${n ? some + ' still can' : 'everyone has moved'}</small></h2><p>${n ? 'Tap a unit, then a green square. Get two units beside the same enemy for a flank bonus.' : 'Now attack.'}</p>${team() ? `<p class="soft">You command ${g.army(g.side).filter(mineU).length} of ${g.army(g.side).length} units: the marked ones.</p>` : ''}${g.sc ? `<p class="soft">${tale().goal[g.side]}</p>` : ''}` : `<h2>2. Attack <small>${n ? some + ' can attack' : 'no attacks left'}</small></h2><p>${n ? 'Tap a unit on an orange square, then a red enemy. You don’t have to attack.' : 'End your turn.'}</p>`);
  if (N ? N.v.undo === N.v.you : undo.length) row.append(button('Take back', takeBack)); if (peek || sel) row.append(button('Back', () => select(null)));
  row.append(mv ? button('Done moving', toArms, n && !g.army(g.side).some(u => u.moved && mineU(u)) ? '' : 'go') : button('End turn', endTurn, n ? '' : 'go pulse')); p.append(row);
}

// ---------- a game room, online ----------
// The host's device keeps the true battle (room.js). Here we show the room, send orders, and play back what the host says happened.
const roomLink = () => { const u = new URL(location.href), t = new URLSearchParams(location.search); u.search = ''; u.hash = ''; u.searchParams.set('room', N.code); if (t.get('broker')) u.searchParams.set('broker', t.get('broker')); return u.href; };
const send = m => { if (N.srv) queueMicrotask(() => N?.srv?.hear(1, m)); else N.link?.send(m); };
function order(o) { if (!N || N.wait || (!N.srv && N.state !== 'on')) return; N.wait = true; const here = N; setTimeout(() => { if (N === here && here.wait) { here.wait = false; send({ k: 'ask' }); } }, 6000); send({ k: 'order', o }); }
const seat = () => N?.v?.people.find(p => p.id === N.v.you)?.seat ?? 2, crew = s => N?.v ? N.v.people.filter(p => p.seat === s) : [], hostName = () => N.v.people.find(p => p.id === N.v.host)?.name || 'The host';
const mineU = u => !N || commands(N.v, N.v.you, u), team = () => !!N && seat() < 2 && crew(seat()).length > 1, boss = () => N.v.you === N.v.host;
const chief = u => N?.v.people.find(p => p.id === N.v.own[u.id]), away = s => N && !N.v.cpu[s] && !crew(s).some(p => p.on), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const card = h => { const el = $('setup'); el.innerHTML = h; framed = ''; queueMicrotask(preview); return el; };
const NOTE = { opening: 'Opening the room…', joining: 'Joining the room…', absent: 'The host isn’t in the room yet. Trying again…', lost: 'Connection lost. Trying again…', busy: 'Still opening the room. If it’s open in another tab, use that one.', unsupported: 'This browser can’t connect to other players. Try the latest Chrome, Edge, Firefox or Safari.', full: 'This room is full, or the host has closed it to you.', out: 'The host has removed you from the room.', moved: 'You opened this room in another tab, so this one has stopped.', closed: 'The host has closed the room.' };
const keepRoom = () => { if (N) store.set('catur-room', { code: N.code, key: N.key, host: !!N.srv, srv: N.srv ? N.srv.save() : undefined }); };
function openRoom(o) { run++; if (N) N.link?.close(); if (!map) reland(); g = null; phase = 'menu'; busy = false; document.body.classList.remove('raise'); document.body.classList.add('menu'); V.turning(true); N = { state: 'opening', queue: [], walks: [], wait: false, v: null, gid: -1, n: 0, ...o }; history.replaceState(null, '', roomLink() + (/[?&]test\b/.test(location.search) ? '&test' : '')); return N; }
function onState(room) { return s => { if (N !== room) return; room.state = s; if (s !== 'on' && s !== 'open') room.wait = false; else if (!room.srv) setTimeout(() => N === room && opt.name && send({ k: 'name', name: opt.name }), 50); if (phase === 'menu') lobby(); else if (g && !busy) draw(); else if (g) status(); }; }
function give(room, m) { const c = structuredClone(m); queueMicrotask(() => { if (N === room) { room.queue.push(c); pump(); } }); }
async function hostRoom(saved) {
  if (!saved) for (const k of ['catur-room']) store.del(k); const code = saved?.code || Net.newCode(), room = openRoom({ code, key: 'host' }), ok = saved?.srv && Net.readView({ ...saved.srv, you: 1, armed: saved.srv.armed }) && (!saved.srv.g || Net.readState(saved.srv.g)); if (saved && !ok) { N = null; store.del('catur-room'); return menu(); }
  let last = 0, due = 0; const keepSoon = () => { if (N !== room) return; clearTimeout(due); if (Date.now() - last > 1000) { last = Date.now(); keepRoom(); } else due = setTimeout(() => N === room && keepRoom(), 1000); };
  room.srv = new Room({ code, name: opt.name || '', cfg: { size: opt.size, land: opt.land, army: opt.army, level: LEVELS[opt.mode] ? opt.mode : 'sultan', sc: opt.sc, f: [opt.me, opt.foe] }, saved: saved ? Room.restore(saved.srv) : null, keep: keepSoon, send: (id, m) => { if (id === 1) give(room, m); else room.link?.send(id, m); if (m.k === 'out') room.link?.cut(id); } });
  room.srv.hear(1, { k: 'ask' }); room.srv.think(); keepRoom(); wake();
  try { const l = await Net.open({ code, join: (key, name) => room.srv.join(key, name), data: (id, m) => room.srv.hear(id, m), away: id => room.srv.away(id), onState: onState(room) }); if (N === room) room.link = l; else l.close(); } catch (e) { console.error(e); onState(room)('unsupported'); }
}
async function joinRoom(code) {
  const old = store.get('catur-room'); if (old?.code === code && old.host) return hostRoom(old); const key = old?.code === code && typeof old.key === 'string' ? old.key : Net.newKey(), room = openRoom({ code, key, state: 'joining' }); keepRoom(); lobby();
  try { const l = await Net.enter({ code, key, name: () => opt.name || '', onState: onState(room), onData: m => { if (N === room) { room.queue.push(m); pump(); } } }); if (N === room) room.link = l; else l.close(); } catch (e) { console.error(e); onState(room)('unsupported'); }
}
function leaveRoom() { const h = N?.srv; if (h) { for (const p of h.people) if (p.id !== 1) h.send(p.id, { k: 'closed' }); } else N?.link?.send({ k: 'bye' }); store.del('catur-room'); shut(); menu(); }
let lock = null; async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} } document.addEventListener('visibilitychange', () => { if (!document.hidden && N?.srv) wake(); }); // a sleeping phone would stop the room
const nameBox = document.createElement('input'); Object.assign(nameBox, { className: 'link', maxLength: 16, placeholder: 'Your name', autocomplete: 'nickname' }); nameBox.setAttribute('aria-label', 'Your name'); nameBox.onchange = () => { const n = cleanName(nameBox.value); if (!n || !N) return; opt.name = n; store.set('catur-opt', opt); send({ k: 'name', name: n }); }; nameBox.onkeydown = e => { if (e.key === 'Enter') nameBox.blur(); };

// the lobby: who is here, which side they take, and what the host has chosen
function lobby() {
  if (!N || phase !== 'menu') return; const el = $('setup'), top = el.scrollTop, typing = document.activeElement === nameBox, v = N.v, bad = ['full', 'out', 'moved', 'closed'].includes(N.state);
  if (!v || bad) { card(`<h1>Room ${N.code}</h1><p class="lead" role="status">${NOTE[N.state] || 'Joining the room…'}</p>`); const r = document.createElement('div'); r.className = 'row'; r.append(button('Main menu', () => { if (bad) { store.del('catur-room'); N.link?.close(); } menu(); })); el.append(r); return; }
  const c = v.cfg, sc = c.size === 'sejarah' ? SCENARIOS.find(x => x.id === c.sc) : null, f = sc ? sc.f : c.f, h = t => { const e = document.createElement('h3'); e.textContent = t; el.append(e); }, row = (...b) => { const r = document.createElement('div'); r.className = 'row'; r.append(...b); el.append(r); return r; };
  const chips = (l, cur, fn) => { const d = document.createElement('div'); d.className = 'chips'; for (const [k, t] of l) { const b = button(t, () => fn(k)); b.setAttribute('aria-pressed', k === cur); d.append(b); } el.append(d); };
  card(`<h1>Room ${N.code}</h1><p class="lead">${boss() ? 'Send the link to your friends. Up to 8 devices can join. Keep this page open: the room runs on your device.' : `${hostName()} is the host.`}</p>${N.state === 'on' || N.state === 'open' ? '' : `<p role="status">${NOTE[N.state]}</p>`}`);
  const cp = button('Copy the link', async () => { try { await navigator.clipboard.writeText(roomLink()); cp.textContent = 'Copied'; } catch { prompt('Copy this link', roomLink()); } }, boss() && !navigator.share ? 'go' : ''); cp.dataset.link = roomLink(); row(...(navigator.share ? [button('Share the link', () => navigator.share({ title: 'Catur Perang', text: 'Join my battle in Catur Perang:', url: roomLink() }).catch(() => {}), boss() ? 'go' : '')] : []), cp);
  h('Your name'); if (!typing) nameBox.value = v.people.find(p => p.id === v.you).name; el.append(nameBox); h('Sides'); const sides = document.createElement('div'); sides.className = 'sides';
  const names = (s, none) => { const u = document.createElement('ul'); for (const p of crew(s)) { const li = document.createElement('li'); li.className = p.on ? '' : 'off'; li.textContent = p.name + (p.id === v.you ? ' (you)' : '') + (p.on ? '' : ', away'); if (boss() && p.id !== v.you) { const x = button('×', () => send({ k: 'remove', id: p.id }), 'tiny'); x.setAttribute('aria-label', `Remove ${p.name}`); li.append(x); } u.append(li); } if (!crew(s).length) { const li = document.createElement('li'); li.className = 'off'; li.textContent = none; u.append(li); } return u; };
  for (const s of [0, 1]) { const d = document.createElement('div'); d.innerHTML = `<img src="img/emblems/${f[s]}.png" alt=""><strong>${sc ? sc.names[s] : f[s]}</strong>`; d.append(names(s, `The computer (${LEVELS[c.level].ms})`)); if (seat() !== s) d.append(button('Join this side', () => send({ k: 'sit', seat: s }))); sides.append(d); } el.append(sides);
  if (crew(2).length || seat() !== 2) { const w = document.createElement('div'); w.className = 'watch'; w.innerHTML = '<strong>Watching</strong>'; w.append(names(2, 'Nobody')); if (seat() !== 2) w.append(button('Just watch', () => send({ k: 'sit', seat: 2 }))); el.append(w); }
  const lead = s => !sc && (crew(s).length ? general(v, s)?.id === v.you : boss()); for (const s of [0, 1]) if (lead(s)) { h(seat() === s ? 'Your army' : 'The computer’s army'); const d = document.createElement('div'); d.className = 'shields'; for (const k in FACTIONS) { const b = button(`<img src="img/emblems/${k}.png" alt="">${k}`, () => send({ k: 'set', f: [s, k] }), '', k === f[1 - s]); b.setAttribute('aria-pressed', f[s] === k); d.append(b); } el.append(d); el.insertAdjacentHTML('beforeend', `<p class="perk short"><b>${FACTIONS[f[s]].perk}.</b> ${FACTIONS[f[s]].text}</p>`); }
  const set = o => send({ k: 'set', ...o }), empty = !crew(0).length || !crew(1).length;
  if (boss()) {
    h('Battle'); chips([['biasa', 'Ordinary'], ['besar', 'Grand'], ['sejarah', 'From history']], c.size, k => set({ size: k })); if (c.size === 'besar') el.insertAdjacentHTML('beforeend', '<p class="perk short">30 squares wide, 90 points each. Good for teams.</p>');
    if (sc) { const d = document.createElement('div'); d.className = 'tales'; for (const x of SCENARIOS) { const b = button(`<b>${x.year}</b><span><strong>${x.title}</strong>${x.sub}</span>`, () => set({ sc: x.id })); b.setAttribute('aria-pressed', x === sc); d.append(b); } el.append(d); }
    else { h('Land'); chips(Object.entries(LANDS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), c.land, k => set({ land: k })); h('Armies'); chips([['build', `Build with ${c.size === 'besar' ? 90 : 45} points`], ['ready', 'Ready-made']], c.army, k => set({ army: k })); }
    if (empty) { h('Computer'); chips(Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), c.level, k => set({ level: k })); }
  } else { h('Battle'); el.insertAdjacentHTML('beforeend', `<p class="perk short">${sc ? `${sc.title}, ${sc.year}: ${sc.sub.replace(/^The /, 'the ')}.` : `${c.size === 'besar' ? 'Grand battle, 90 points each' : 'Ordinary battle, 45 points each'}. ${c.army === 'ready' ? 'Ready-made armies' : 'You build your own army'}.`}</p>`); }
  el.insertAdjacentHTML('beforeend', '<p class="copy">Teammates share one army. The first name on a side raises and places it; then each commands a part of it.</p>'); row(button('How to play', rules), button(boss() ? 'Close the room' : 'Leave the room', leaveRoom));
  const go = row(boss() ? button('Start the battle', () => send({ k: 'start' }), 'go', !crew(0).length && !crew(1).length) : button(`Waiting for ${hostName()} to start`, () => {}, '', true)); go.classList.add('stick'); el.scrollTop = top; if (typing) nameBox.focus();
}
function roomSheet() { // the Menu button during a battle
  const who_ = s => crew(s).map(p => p.name + (p.on ? '' : ' (away)')).join(', ') || (N.v.cpu[s] ? 'The computer' : 'Nobody'); sheet(`<h2>Room ${N.code}</h2><p><b>${who(0)}:</b> ${who_(0)}<br><b>${who(1)}:</b> ${who_(1)}${crew(2).length ? `<br><b>Watching:</b> ${who_(2)}` : ''}</p>${N.srv ? '<p class="soft">The room runs on your device. If you go to the main menu, everyone waits until you come back.</p>' : ''}<div class="row" id="fin"></div>`);
  const f = $('fin'); f.append(button('Keep playing', shut, 'go')); for (const s of [0, 1]) if (away(s)) { if (seat() === 2) f.append(button(`Take over ${who(s)}`, () => { shut(); send({ k: 'sit', seat: s }); })); if (boss()) f.append(button(`Let the computer play ${who(s)}`, () => { shut(); send({ k: 'cpu', side: s }); })); } if (seat() === 2) for (const s of [0, 1]) if (N.v.cpu[s]) f.append(button(`Play ${who(s)} instead of the computer`, () => { shut(); send({ k: 'sit', seat: s }); }));
  if (boss()) f.append(button('End this battle', () => { shut(); send({ k: 'lobby' }); })); f.append(button('Main menu', () => { shut(); menu(); }), button(boss() ? 'Close the room' : 'Leave the room', leaveRoom));
}

// ---------- playing back what the host says ----------
async function pump() { if (!N || N.pumping) return; const room = N; room.pumping = true; while (N === room && room.queue.length) { try { await hear(room.queue.shift(), room); } catch (e) { console.error(e); } } room.pumping = false; }
const still = async () => { const w = N?.walks || []; if (N) N.walks = []; await Promise.all(w); };
function take(state) { g = new Game({ state }); g.tag = tag; if (sel) { sel = g.units.find(k => k.id === sel.id) || null; if (!sel) V.lift(null); } if (aim) { const e = g.units.find(k => k.id === aim.e.id); aim = sel && e && !sel.done && g.phase === 'fight' && g.targets(sel, sel.i, !!sel.moved).includes(e) ? { e, o: g.odds(sel, sel.i, e, sel.moved || 0) } : null; } if (peek?.unit) { const u = g.units.find(k => k.id === peek.unit.id); peek = u ? { unit: u } : null; } }
function waitPanel(h, t) { document.body.classList.remove('raise'); $('panel').innerHTML = `<h2>${h}</h2><p>${t}</p>`; $('status').innerHTML = '<b>Before the battle</b>'; }
async function hear(m, room) {
  if (['full', 'out', 'moved', 'closed'].includes(m.k)) { room.state = m.k; room.link?.close(); if (m.k !== 'moved') store.del('catur-room'); shut(); g = null; phase = 'menu'; busy = false; document.body.classList.remove('raise'); document.body.classList.add('menu'); $('dice').classList.add('hidden'); V.clear(); return lobby(); }
  if (m.k === 'room') { const v = Net.readView(m.v); if (!v) return; const old = room.v; room.v = v; if (!room.srv && !old) keepRoom(); return follow(old); }
  if (!room.v) return; const st = Net.readState(m.state), gid = Number.isInteger(m.gid) ? m.gid : -1; if (!st || !Number.isInteger(m.n) || gid !== room.v.gid) return;
  if (m.k === 'set') { await still(); room.wait = false; room.gid = gid; room.n = m.n; const again = phase === 'play' && g?.over && st.over; show(st); sel = aim = peek = null; if (m.phase === 'arrange') { phase = 'arrange'; V.frame(me()); return placing(); } phase = 'play'; if (again) return; V.lift(null); return turn(true); }
  if (m.k === 'go') { const rolls = Net.readRolls(m.rolls); if (!rolls) return; room.gid = gid; room.n = m.n; room.wait = false; shut(); show(st); g.arr = undefined; if (rolls.length) return opening(rolls); phase = 'play'; busy = false; return turn(true); }
  if (m.k !== 'ev' || phase !== 'play' || !g || m.n <= room.n) return; if (m.n !== room.n + 1 || gid !== room.gid) return send({ k: 'ask' });
  room.n = m.n; room.wait = false; Object.assign(room.v, Net.readDone(m)); const e = m.e || {}, here = run, fast = document.hidden || room.queue.length > 30;
  if (e.k === 'move' || e.k === 'ride') { const path = Net.readPath(e.path), u = g.units.find(k => k.id === e.u), mine = sel && sel.id === e.u; take(st); if (mine) { sel = null; V.lift(null); } if (path && u && !fast) { S.play('step'); room.walks.push(V.walk(g, u, path)); await wait(room.queue.length ? 150 : 30); } else V.sync(g); }
  else if (e.k === 'hit') { const res = Net.readFight(e.res), u = res && g.units.find(k => k.id === res.u), x = res && g.units.find(k => k.id === res.e); await still(); if (here !== run) return; const mine = sel && res && sel.id === res.u, was = sel?.id; if (u && x && !fast) { busy = true; if (mine) aim = null; V.marks({}); V.lift(u.id); if (!mine) { V.marks({ me: [u.i], hit: [x.i] }); await V.focus(x.i); await wait(300); } take(st); if (here !== run) return; await battle(res); if (here !== run) return; busy = false; V.marks({}); } else { take(st); V.sync(g); } if (mine) sel = null; V.lift(sel ? sel.id : null); if (g.riding === was && mine && !g.over) { const k = g.units.find(k => k.id === was); if (k) return select(k); } }
  else { await still(); if (here !== run) return; take(st); if (e.k === 'end') { V.lift(null); return g.over ? finish() : turn(); } if (e.k === 'arms') { sel = aim = null; V.lift(null); } V.sync(g); }
  if (here !== run) return; if (g.over) { await still(); if (here !== run) return; return finish(); } V.shade(g); draw();
}
function show(st) { if (document.body.classList.contains('menu')) enter(); document.body.classList.remove('raise', 'menu'); $('dice').classList.add('hidden'); if (!map || map.w !== st.map.w || map.seed !== st.map.seed || map.g.join() !== st.map.g.join()) { V.clear(); V.setMap(st.map); } map = st.map; g = new Game({ state: st }); g.tag = ++tag; fx = [...g.f]; busy = false; V.sync(g); }
// the room changed: go where the host is
function follow(old) {
  const v = N.v; if (v.phase === 'lobby') {
    if (phase !== 'menu') { run++; shut(); phase = 'menu'; S.setMood('menu'); g = null; busy = false; sel = aim = peek = null; document.body.classList.remove('raise'); document.body.classList.add('menu'); $('dice').classList.add('hidden'); V.clear(); V.turning(true); } if (!map || map.w !== v.map.w || map.seed !== v.map.seed || map.g.join() !== v.map.g.join()) { map = v.map; setBoard(map.w); V.clear(); V.setMap(map); framed = ''; } else setBoard(map.w); return lobby();
  }
  if (v.phase === 'raise') {
    const s = seat(), new_ = N.gid !== v.gid; if (new_) { run++; N.gid = v.gid; N.raising = false; g = null; map = v.map; setBoard(map.w); V.clear(); V.setMap(map); fx = [...v.cfg.f]; shut(); enter(); phase = 'raise'; V.frame(me()); } if (s < 2 && !v.armed[s] && general(v, s)?.id === v.you) { if (!N.raising) { N.raising = true; raise(s, []); } return; }
    N.raising = false; const left = [0, 1].filter(k => !v.armed[k]).map(k => general(v, k)?.name).filter(Boolean); return waitPanel(s < 2 && v.armed[s] ? 'Your army is mustered' : 'Raising the armies', left.length ? `Waiting for ${list(left)} to finish choosing.` : 'Almost ready…');
  }
  if (phase === 'arrange' && g && N.gid === v.gid) return placing(); if (phase === 'play' && g && !busy && !g.over) { if (old && seat() !== old.people.find(p => p.id === old.you)?.seat) { sel = aim = null; V.lift(null); V.frame(me()); } return draw(); } if (g?.over) roomEnd();
}
function placing() { const s = seat(), v = N.v; if (s < 2 && !v.placed[s] && general(v, s)?.id === v.you) { if (g.arr === undefined) { document.body.classList.remove('raise'); busy = false; if (g.sc && !N.told) { N.told = v.gid; tellRoom(); } arrange(s); } return; } g.arr = undefined; sel = null; V.marks({}); if (g.sc && N.told !== v.gid) { N.told = v.gid; tellRoom(); } const left = [0, 1].filter(k => !v.placed[k]).map(k => general(v, k)?.name).filter(Boolean); waitPanel(s < 2 && v.placed[s] ? 'Your army is ready' : 'Placing the armies', left.length ? `Waiting for ${list(left)}.` : 'Almost ready…'); }
function tellRoom() { const sc = tale(), s = seat(); sheet(`<p class="soft">${sc.year}</p><h2>${sc.title}</h2><p>${sc.intro}</p>${s < 2 ? `<p><b>Your goal:</b> ${sc.goal[s]}</p>` : [0, 1].map(k => `<p><b>${sc.names[k]}:</b> ${sc.goal[k]}</p>`).join('')}<div class="row" id="fin"></div>`); $('fin').append(button(s < 2 ? 'Take command' : 'Watch', shut, 'go')); }
function roomEnd() { const f = $('fin'); if (!N || !f || !g?.over || $('sheet').classList.contains('hidden')) return; f.innerHTML = ''; if (boss()) f.append(button('Fight again', () => send({ k: 'start', again: true }), 'go'), button('Back to the room', () => send({ k: 'lobby' }))); else f.innerHTML = `<p>Waiting for ${hostName()} to start the next battle.</p>`; f.append(button(boss() ? 'Close the room' : 'Leave the room', leaveRoom)); }

// ---------- rules ----------
const sheet = h => { $('sheet-body').innerHTML = h; $('sheet').classList.remove('hidden'); $('sheet-x').focus(); }, shut = () => { $('sheet').classList.add('hidden'); const f = onShut; onShut = null; f?.(); };
function rules() {
  const tr = Object.values(TERRAIN).map(t => `<tr><td><b>${t.ms}</b>${t.en}</td><td>${t.rule}</td><td>${t.perk}</td></tr>`).join(''), un = Object.values(UNITS).map(u => `<tr><td><b>${u.ms}</b>${u.en}</td><td>${u.m}</td><td>${u.a}</td><td>${u.d}</td><td>${u.hp}</td><td>${u.perk}</td></tr>`).join(''), fa = Object.entries(FACTIONS).map(([k, f]) => `<tr><td><b>${k}</b></td><td><b>${f.perk}</b>${f.text}</td></tr>`).join('');
  sheet(`<h2>How to play</h2><p>${g?.sc ? `<b>${tale().title}.</b> ${dua() ? '' : 'Your goal: ' + tale().goal[me()]}</p><p>` : ''}Two armies, a board of 12 by 11 squares, and new land every battle. Every map was tested with computer armies, and only the ones where both ends win about equally often are used.</p>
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
  <h3>Playing together on one device</h3><p>Tap On this device at the top of the menu. Each side raises its army in secret, then passes the screen. The board turns to face whoever is playing. Several friends can share a side and agree on the moves.</p>
  <h3>Playing together online</h3><p>One person creates a game room and sends the link. Up to 8 devices can join, and each person takes a side or watches.</p><ul><li><b>Sharing an army.</b> The first name on a side raises and places the army. Then the units are divided from left to right, and each player commands their own.</li><li><b>Ending a turn.</b> Moving ends when every teammate has tapped Done moving, and attacking ends the same way.</li><li><b>If someone drops out,</b> their teammates can use their units until they return. If a whole side is away, the battle waits.</li><li><b>An empty side</b> is played by the computer, so friends can also fight it together.</li><li><b>The host</b> keeps the page open: the room runs on that device.</li></ul>
  <h3>The six armies</h3><table>${fa}</table><p class="soft">Foot soldiers are the Hulubalang, Perajurit, Pemanah and Kerahan. Faction perks for foot soldiers help the Raja too, but he doesn’t stand in line. Neither do Kerahan.</p><p class="copy">© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved.</p>`);
}
$('b-rules').onclick = rules; $('sheet-x').onclick = () => { if (N || !g?.over || phase !== 'play') shut(); else { shut(); menu(); } }; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').classList.contains('hidden')) $('sheet-x').click(); });
$('b-menu').onclick = () => N ? g?.over ? (finish()) : roomSheet() : menu(); $('b-view').onclick = () => V.frame(N ? me() : dua() && g ? g.side : 0); const snd = () => { $('b-sound').textContent = S.isOn() ? '♪' : '♪̸'; $('b-sound').setAttribute('aria-label', S.isOn() ? 'Sound on' : 'Sound off'); $('b-sound').style.opacity = S.isOn() ? 1 : .6; }; $('b-sound').onclick = () => { S.toggle(); snd(); }; snd();
try { await V.init($('stage')); V.onTap(tap); const code = Net.cleanCode(new URLSearchParams(location.search).get('room')); if (code) joinRoom(code); else menu(); } catch (e) { console.error(e); $('setup').innerHTML = '<h1>Catur Perang</h1><p>The 3D board couldn’t start. This game needs a browser with WebGL turned on. Try the latest Chrome, Edge, Firefox or Safari.</p>'; }
if (/[?&]test\b/.test(location.search)) window.__c = { get g() { return g; }, get busy() { return busy || !!N?.wait || !!N?.queue.length || !!N?.pumping; }, get N() { return N; }, tap, V, draw };
