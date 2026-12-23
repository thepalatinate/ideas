import { Game, pickMap, LANDS, TERRAIN, UNITS, FACTIONS, nameOf, chance, dist, LAST_ROUND, H, Y, POINTS, COST, limitOf, costOf, legal, standard, muster, rng } from './engine.js';
import { choose, play, LEVELS } from './bot.js';
import * as V from './view.js';
import * as S from './sound.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
let opt = { me: 'Kedah', foe: 'Feringgi', mode: 'sultan', land: 'rawak', army: 'build', mine: {}, ...(store.get('catur-opt') || {}) };
let g = null, sel = null, aim = null, peek = null, busy = false, phase = 'menu', undo = [], map = null, tag = 0, run = 0;
const newSeed = () => 1 + Math.floor(Math.random() * 2e9), pct = x => Math.round(x * 100) + '%';
const human = s => opt.mode === 'dua' || s === 0, nm = u => nameOf(g.f[u.s], u.t), who = s => g.f[s], other = u => 1 - u.s;
const button = (label, fn, cls = '', dis = false) => { const b = document.createElement('button'); b.innerHTML = label; b.className = cls; b.disabled = dis; b.onclick = fn; return b; };

// ---------- opening screen ----------
function reland() { map = pickMap(opt.land, rng(newSeed())); V.clear(); V.setMap(map); }
function menu() {
  run++; phase = 'menu'; S.setMood('menu'); document.body.classList.remove('raise'); busy = false; g = null; sel = aim = null; undo = []; document.body.classList.add('menu'); store.set('catur-opt', opt); if (!map) reland(); V.turning(true);
  const el = $('setup'), saved = store.get('catur-save'); el.innerHTML = '<h1>Catur Perang</h1><p class="lead">A small battle on new land every time.</p>';
  if (saved?.state?.units?.[0]?.home !== undefined && saved.state.map.vs && !saved.state.over) { const r = document.createElement('div'); r.className = 'row'; r.append(button(`Continue: ${saved.state.f[0]} against ${saved.state.f[1]}, round ${saved.state.round}`, () => resume(saved), 'go')); el.append(r); }
  queueMicrotask(preview); const h = t => { const e = document.createElement('h3'); e.textContent = t; el.append(e); };
  const shields = (key, block) => { const d = document.createElement('div'); d.className = 'shields'; for (const f in FACTIONS) { const b = button(`<img src="img/emblems/${f}.png" alt="">${f}`, () => { opt[key] = f; menu(); }, '', f === opt[block]); b.setAttribute('aria-pressed', opt[key] === f); d.append(b); } el.append(d); const p = document.createElement('p'); p.className = 'perk'; p.innerHTML = `<b>${FACTIONS[opt[key]].perk}.</b> ${FACTIONS[opt[key]].text}`; el.append(p); };
  const chips = (list, cur, fn) => { const d = document.createElement('div'); d.className = 'chips'; for (const [k, l] of list) { const b = button(l, () => fn(k)); b.setAttribute('aria-pressed', k === cur); d.append(b); } el.append(d); return d; };
  h(opt.mode === 'dua' ? 'Player 1' : 'Your army'); shields('me', 'foe'); h(opt.mode === 'dua' ? 'Player 2' : 'The enemy'); shields('foe', 'me');
  h('Opponent'); chips([...Object.entries(LEVELS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), ['dua', 'Two players, one screen']], opt.mode, k => { opt.mode = k; menu(); });
  h('Land'); chips(Object.entries(LANDS).map(([k, l]) => [k, `${l.ms} (${l.en})`]), opt.land, k => { opt.land = k; reland(); menu(); });
  h('Armies'); chips([['build', `Build with ${POINTS} points`], ['ready', 'Ready-made']], opt.army, k => { opt.army = k; menu(); });
  const r = document.createElement('div'); r.className = 'row stick'; r.append(button('Shuffle the land', () => { reland(); }), button('To battle', start, 'go')); el.append(r);
  const r2 = document.createElement('div'); r2.className = 'row'; r2.append(button('How to play', rules)); el.append(r2);
  el.insertAdjacentHTML('beforeend', '<div class="dev"><img src="img/palatine-crest.png" alt="The Palatine"><span>A game by The Palatine, from the world of <a href="../golden-chersonese/">War of the Golden Chersonese</a>.<br>© 2026 Sidi Muhammad Yusoff Azli Shah. All rights reserved.</span></div>');
}
let framed = '';
function preview() { if (phase !== 'menu') return; const w = innerWidth, h = innerHeight, b = $('setup').getBoundingClientRect(), k = [w, h, Math.round(b.top), Math.round(b.left)].join(); if (k === framed) return; framed = k; V.cover(w >= 900 ? { r: w - b.left } : { b: h - b.top }); V.frame(0, false, true); }
addEventListener('resize', () => setTimeout(preview, 60));
function enter() { S.setMood('battle'); framed = ''; V.cover({ t: 46 }); document.body.classList.remove('menu'); V.turning(false); }
function start() { enter(); V.frame(0); if (opt.army === 'ready') return field([null, null]); raise(0, []); }
// each player spends points in secret, after seeing the land
function raise(s, chosen) {
  busy = false; phase = 'raise'; document.body.classList.add('raise'); g = null; V.clear(); V.marks({}); const f = s ? opt.foe : opt.me, a = legal(f, opt.mine[f]) ? { ...opt.mine[f] } : standard(f), p = $('panel'); V.frame(s); $('status').innerHTML = `<b>${f}</b>Raise your army for this land`;
  const show = () => {
    const left = POINTS - costOf(a), n = 1 + Object.values(a).reduce((x, y) => x + y, 0); p.innerHTML = `<h2>${left} <small>of ${POINTS} points left · ${n} units</small></h2><p class="soft">The ${nameOf(f, 'raja')} is free.</p>`; const box = document.createElement('div'); box.className = 'buy';
    for (const t in COST) { const m = limitOf(f, t), U = UNITS[t]; if (!m) continue; const d = document.createElement('div'); d.innerHTML = `<span><b>${nameOf(f, t)}</b><small>${U.en} · ${COST[t]} points · up to ${m}</small></span>`; const less = button('−', () => { a[t]--; show(); }, '', !a[t]), more = button('+', () => { a[t] = (a[t] || 0) + 1; show(); }, '', a[t] >= m || COST[t] > left); less.setAttribute('aria-label', `One ${U.en} fewer`); more.setAttribute('aria-label', `One ${U.en} more`); const c = document.createElement('i'); c.textContent = a[t] || 0; d.append(less, c, more); box.append(d); }
    p.append(box); const row = document.createElement('div'); row.className = 'row stick2';
    row.append(button('Ready-made', () => { for (const t in COST) a[t] = 0; Object.assign(a, standard(f)); show(); }), button('Muster', () => {
      if (n < 5) return; opt.mine[f] = { ...a }; store.set('catur-opt', opt); chosen[s] = { ...a }; if (opt.mode === 'dua' && s === 0) { p.innerHTML = `<h2>Pass the screen to player 2</h2><p>${opt.foe} chooses next. ${opt.me}’s army stays hidden until both are ready.</p>`; const q = document.createElement('div'); q.className = 'row'; q.append(button(`I’m ${opt.foe}`, () => raise(1, chosen), 'go')); p.append(q); return; }
      if (opt.mode !== 'dua') chosen[1] = opt.mode === 'muda' ? standard(opt.foe) : muster(opt.foe, map, rng(newSeed())); field(chosen); }, 'go', n < 5)); p.append(row);
  }; show();
}
function field(armies) { busy = false; document.body.classList.remove('raise'); g = new Game({ map, seed: newSeed(), factions: [opt.me, opt.foe], armies }); g.tag = ++tag; V.sync(g); arrange(0); }
function resume(s) { opt = { ...opt, ...s.opt }; g = new Game({ state: s.state }); map = g.map; g.tag = ++tag; V.setMap(map); V.sync(g); enter(); phase = 'play'; turn(true); }
const keep = () => g.over ? store.del('catur-save') : store.set('catur-save', { state: g.save(), opt });

// before the battle: put any unit on any square of your first two rows
function arrange(s) {
  phase = 'arrange'; sel = null; const side = s; if (s === 1 && !human(1)) return begin(); V.frame(s); g.arr = side; draw();
}
function begin() { g.arr = undefined; phase = 'play'; keep(); turn(); }

// ---------- turns ----------
async function turn(resumed) {
  sel = aim = peek = null; undo = []; V.lift(null); V.sync(g); if (g.over) return finish(); const mine = human(g.side); keep();
  if (opt.mode === 'dua') { busy = true; draw(); await V.frame(g.side); busy = false; } else if (resumed || g.round === 1) V.frame(0);
  draw(); if (!mine) computer();
}
async function computer() {
  busy = true; const me = run; draw(); await wait(350); let walks = [];
  for (;;) {
    const o = choose(g, opt.mode, tag * 31 + 7); if (me !== run) return; if (!o) { if (g.phase === 'fight') break; await Promise.all(walks); if (me !== run) return; g.toArms(); V.shade(g); if (!g.left) break; draw(); await wait(300); continue; }
    const u = g.units.find(k => k.id === o.u.id);
    if (o.e) { const foe = g.units.find(k => k.id === o.e.id); V.lift(u.id); V.marks({ me: [u.i], hit: [foe.i] }); await wait(420); if (me !== run) return; const ev = play(g, o); await battle(ev.fight); V.lift(null); V.marks({}); }
    else { const ev = play(g, o); S.play('step'); walks.push(V.walk(g, u, ev.move.path)); await wait(170); }
    if (me !== run) return; V.shade(g); status(); if (g.over) return finish();
  }
  await Promise.all(walks); if (me !== run) return; busy = false; endTurn();
}
function endTurn() { if (busy) return; g.endTurn(); turn(); }
async function finish() {
  store.del('catur-save'); busy = true; draw(); V.marks({}); const w = g.over.winner, how = { raja: 'the king has fallen', alone: 'the king has no army left and surrenders', time: `after ${LAST_ROUND} rounds, the stronger army stands` }[g.over.how]; const won = w !== null && human(w); S.play(won ? 'win' : 'lose'); await wait(700);
  const title = w === null ? 'A draw' : opt.mode === 'dua' ? `${who(w)} wins` : won ? 'Victory' : 'Defeat';
  sheet(`<h2>${title}</h2><p>${w === null ? 'Neither side can claim the field' : who(w) + ' takes the field'}: ${how}.</p><p class="soft">${who(0)}: ${g.army(0).length} units, ${g.strength(0)} strength left. ${who(1)}: ${g.army(1).length} units, ${g.strength(1)} strength left. Round ${g.round}.</p><div class="row" id="fin"></div>`);
  $('fin').append(button('Fight again on new land', () => { shut(); reland(); start(); }, 'go'), button('Same land again', () => { shut(); start(); }), button('Change armies', () => { shut(); menu(); }));
}

// ---------- your orders ----------
function select(u) { sel = u; aim = null; peek = null; V.lift(u ? u.id : null); draw(); }
async function doMove(to) { const u = sel, was = g.save(), r = g.move(u, to); if (!r) return; undo.push(was); busy = true; aim = null; V.marks({}); S.play('step'); await V.walk(g, u, r.path); busy = false; V.shade(g); sel = null; V.lift(null); keep(); draw(); }
function toArms() { undo.push(g.save()); g.toArms(); sel = null; V.lift(null); V.shade(g); if (!g.left) { undo = []; return endTurn(); } keep(); draw(); }
async function doAttack() {
  const { e } = aim, u = sel; aim = null; busy = true; V.marks({}); draw(); undo = []; const res = g.attack(u, e); if (res) await battle(res); busy = false; sel = null; V.lift(null); V.shade(g); if (g.over) return finish(); keep(); draw();
}
function takeBack() { if (!undo.length) return; g = new Game({ state: undo.pop() }); g.tag = ++tag; V.sync(g); sel = null; V.lift(null); draw(); }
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
  if (busy || !g || phase === 'menu' || phase === 'raise' || g.over) return; const u = unit !== null ? g.units.find(k => k.id === unit) : square !== null ? g.unitAt(square) : null;
  if (phase === 'arrange') { const to = u ? u.i : square; if (!sel) return u && u.s === g.arr ? select(u) : null; if (u === sel) return select(null); if (to !== null && g.place(sel, to)) { V.sync(g); S.play('step'); } return select(null); }
  if (!human(g.side)) return; const sq = u ? u.i : square; if (sq === null) return;
  if (u && u.s === g.side) { return select(sel === u ? null : u); }
  if (g.phase === 'fight' && u && sel && !sel.done && g.targets(sel, sel.i, !!sel.moved).includes(u)) { if (aim && aim.e === u) return doAttack(); aim = { e: u, o: g.odds(sel, sel.i, u, sel.moved || 0) }; peek = null; return draw(); }
  if (u) { aim = null; peek = { unit: u }; return draw(); }
  if (g.phase === 'move' && sel && !sel.done) { if (g.reach(sel).has(sq) && sq !== sel.i) return doMove(sq); }
  aim = null; peek = { sq }; draw();
}

// ---------- what you see ----------
function status() { learn(); const k = g.army(0).length, n = g.army(1).length; $('status').innerHTML = phase === 'arrange' ? '<b>Before the battle</b>' : `<b>${opt.mode !== 'dua' && g.side === 0 ? 'You' : who(g.side)}: ${g.phase === 'move' ? 'move' : 'attack'}</b>Round ${g.round} · ${k} units against ${n}`; }
function terrainCard(i) { const t = TERRAIN[g.terr(i)]; return `<h2>${t.ms} <small>${t.en}</small></h2><p>${t.rule}</p><p>${t.perk}</p>`; }
function unitCard(u) { const U = UNITS[u.t], t = TERRAIN[g.terr(u.i)], tr = u.t === 'gajah' && g.f[u.s] === 'Ligor' ? 1 : 0; return `<h2>${nm(u)} <small>${U.en}, ${who(u.s)}</small></h2><div class="stats"><span>Strength <b>${u.hp}/${g.maxHp(u.s, u.t)}</b></span><span>Moves <b>${g.moves(u)}</b></span><span>Attack <b>${U.a}</b></span><span>Defence <b>${U.d + tr}</b></span>${U.r ? `<span>Range <b>${U.min ? U.min + '–' : ''}${g.range(u)}</b></span>` : ''}</div><p>${U.perk}</p><p class="soft">On ${t.en.toLowerCase()}: hit on ${t.hit}+.${g.inLine(u) ? ' Standing in line: +1 die.' : ''}</p>`; }
function draw() {
  if (!g || phase === 'raise') return; status(); const p = $('panel'); p.innerHTML = ''; const row = document.createElement('div'); row.className = 'row'; const add = h => p.insertAdjacentHTML('beforeend', h);
  if (phase === 'arrange') {
    const s = g.arr; add(`<h2>${opt.mode === 'dua' ? who(s) + ', arrange your army' : 'Arrange your army'}</h2><p>${sel ? `Tap any green square for ${nm(sel)}. If a unit is there, they change places.` : 'Tap a unit, then tap where it should stand: anywhere in your first two rows. Foot soldiers side by side form a line and fight better.'}</p>`); V.marks(sel ? { go: g.camp(s), me: [sel.i] } : { me: g.army(s).map(u => u.i) });
    row.append(button(s === 0 && opt.mode === 'dua' ? 'Done: over to player 2' : 'Begin the battle', () => { sel = null; V.lift(null); if (s === 0 && opt.mode === 'dua') arrange(1); else begin(); }, 'go')); p.append(row); return;
  }
  const mine = human(g.side) && !busy && !g.over, m = {};
  if (mine && sel && !sel.done) { m.me = [sel.i]; if (g.phase === 'move') m.go = [...g.reach(sel).keys()].filter(i => i !== sel.i); else m.hit = g.targets(sel, sel.i, !!sel.moved).map(e => e.i); }
  else if (mine && sel) m.me = [sel.i]; else if (mine && g.phase === 'fight') m.foe = g.army(g.side).filter(u => !u.done).map(u => u.i); if (aim) m.hit = [aim.e.i];
  if (peek?.unit) { const e = peek.unit; m.foe = [...g.reach(e).keys()]; m.go = []; m.hit = []; } if (peek?.sq !== undefined) m.from = [peek.sq]; if (!busy) V.marks(m);
  if (!mine) { add(`<h2>${who(g.side)} ${human(g.side) ? '' : g.phase === 'move' ? 'is moving' : 'attacks'}</h2><p class="soft">Gold dice are hits.</p>`); return; }
  if (aim) {
    const { e, o } = aim, F = g.forecast(sel, sel.i, e, o), die_ = n => n + (n === 1 ? ' die' : ' dice'), ground = TERRAIN[g.terr(e.i)].en.toLowerCase();
    add(`<div class="vs"><div><strong>${nm(sel)}</strong>${die_(o.a)}, hits on ${o.needA}+<small>${o.why.join(' · ') || '&nbsp;'}</small></div><div><strong>${nm(e)}</strong>${o.d ? `${die_(o.d)}, hits on ${o.needD}+` : 'Can’t strike back'}<small>${[`On ${ground}`, ...o.whyD].join(' · ')}</small></div></div><p>Destroys it: <b>${pct(F.kill)}</b>${o.d ? ` · You lose the unit: <b>${pct(F.lose)}</b>` : ''}</p>${F.te ? '<p>It is trapped: if it loses, it is destroyed.</p>' : ''}${F.tu ? '<p>Your unit has no way back: if it loses, it is destroyed.</p>' : ''}`);
    row.append(button('Attack', doAttack, 'go'), button('Cancel', () => { aim = null; draw(); })); p.append(row); return;
  }
  const mv = g.phase === 'move', n = g.left, some = `${n} unit${n === 1 ? '' : 's'}`;
  if (peek?.unit) add(unitCard(peek.unit)); else if (peek?.sq !== undefined) add(terrainCard(peek.sq)); else if (sel) { add(unitCard(sel)); if (sel.done) add(`<p class="soft">${mv ? 'Has moved. It can attack once everyone has moved.' : sel.hit ? 'Has attacked.' : 'No enemy in reach.'}</p>`); }
  else add(mv ? `<h2>1. Move <small>${n ? some + ' still can' : 'everyone has moved'}</small></h2><p>${n ? 'Tap a unit, then a green square. Get two units beside the same enemy for a flank bonus.' : 'Now attack.'}</p>` : `<h2>2. Attack <small>${n ? some + ' can attack' : 'no attacks left'}</small></h2><p>${n ? 'Tap a unit on an orange square, then a red enemy. You don’t have to attack.' : 'End your turn.'}</p>`);
  if (undo.length) row.append(button('Take back', takeBack)); if (peek || sel) row.append(button('Back', () => select(null)));
  row.append(mv ? button('Done moving', toArms, n && !g.army(g.side).some(u => u.moved) ? '' : 'go') : button('End turn', endTurn, n ? '' : 'go pulse')); p.append(row);
}

// ---------- rules ----------
const sheet = h => { $('sheet-body').innerHTML = h; $('sheet').classList.remove('hidden'); $('sheet-x').focus(); }, shut = () => $('sheet').classList.add('hidden');
function rules() {
  const tr = Object.values(TERRAIN).map(t => `<tr><td><b>${t.ms}</b>${t.en}</td><td>${t.rule}</td><td>${t.perk}</td></tr>`).join(''), un = Object.values(UNITS).map(u => `<tr><td><b>${u.ms}</b>${u.en}</td><td>${u.m}</td><td>${u.a}</td><td>${u.d}</td><td>${u.hp}</td><td>${u.perk}</td></tr>`).join(''), fa = Object.entries(FACTIONS).map(([k, f]) => `<tr><td><b>${k}</b></td><td><b>${f.perk}</b>${f.text}</td></tr>`).join('');
  sheet(`<h2>How to play</h2><p>Two armies, a board of 12 by 11 squares, and new land every battle. Every map was tested with computer armies, and only the ones where both ends win about equally often are used.</p>
  <h3>Defeat the king</h3><p>Destroy the enemy Raja to win. A Raja with no army left surrenders. If both still stand after round ${LAST_ROUND}, the army with more strength left wins.</p>
  <h3>Raise your army</h3><p>Look at the land, then spend up to ${POINTS} points in secret. The Raja is free. Place each unit on any square of your first two rows.</p><table><tr><th>Unit</th><th>Points</th><th>Most</th></tr>${Object.keys(COST).map(t => `<tr><td>${UNITS[t].ms}</td><td>${COST[t]}</td><td>${limitOf('Acheh', t)}${t === 'gajah' ? ' (Ligor 2, Feringgi none)' : t === 'meriam' ? ' (Feringgi 3)' : ''}</td></tr>`).join('')}</table>
  <h3>Your turn</h3><ol><li><b>Move.</b> Each of your units may move once, in any order.</li><li><b>Attack.</b> When everyone is in place, each unit may attack once. You never have to attack.</li></ol><p>Then the enemy does the same.</p><p>Units move up, down, left or right, not diagonally. They can pass friends but not enemies. A unit can always move at least 1 square, unless it is barred from that ground.</p>
  <h3>Attacking</h3><ol><li>Fight an enemy on any of the 8 squares around you, diagonals too, or shoot one within range.</li><li>Roll your attack dice. On open ground, every 4, 5 or 6 is a hit. Cover makes it 5+; a river makes it 3+.</li><li>In hand-to-hand fighting the defender rolls defence dice at the same time and can hurt you. Nobody strikes back at a shot.</li><li>Each hit takes 1 strength. At 0 the unit is gone.</li></ol><p>Hills, forest and the village block shots, unless the shooter is on a hill.</p>
  <h3>Falling back</h3><p>In hand-to-hand fighting, the side that took more hits falls back 1 square, away from the enemy. If the hits are equal, nobody moves.</p><ul><li>If a friend is standing behind, the unit holds its ground.</li><li>If there is no way out (board edge, enemies, or ground it can’t enter), the unit is destroyed.</li><li>A Raja never falls back.</li></ul>
  <h3>Line and flank</h3><p>These count in hand-to-hand fighting only.</p><ul><li><b>Line (+1 die).</b> Two or more foot soldiers side by side in the same row have higher morale. Each rolls 1 more die, attacking or defending.</li><li><b>Flank (+1 die).</b> Another of your units is also next to the enemy you attack, diagonals too. A cannon doesn’t count.</li><li><b>Both sides (+2 dice).</b> Your other unit stands on the exact opposite side of that enemy. This replaces the +1.</li></ul>
  <h3>The land</h3><table><tr><th>Ground</th><th>Moving</th><th>Perk</th></tr>${tr}</table>
  <h3>The units</h3><table><tr><th>Unit</th><th>Mov</th><th>Att</th><th>Def</th><th>Str</th><th>Perk</th></tr>${un}</table>
  <h3>The six armies</h3><table>${fa}</table><p class="soft">Foot soldiers are the Hulubalang, Perajurit and Pemanah. Faction perks for foot soldiers help the Raja too, but he doesn’t stand in line.</p><p class="copy">© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved.</p>`);
}
$('b-rules').onclick = rules; $('sheet-x').onclick = () => { if (!g?.over) shut(); else { shut(); menu(); } }; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').classList.contains('hidden')) $('sheet-x').click(); });
$('b-menu').onclick = () => menu(); $('b-view').onclick = () => V.frame(opt.mode === 'dua' && g ? g.side : 0); const snd = () => { $('b-sound').textContent = S.isOn() ? '♪' : '♪̸'; $('b-sound').setAttribute('aria-label', S.isOn() ? 'Sound on' : 'Sound off'); $('b-sound').style.opacity = S.isOn() ? 1 : .6; }; $('b-sound').onclick = () => { S.toggle(); snd(); }; snd();
try { await V.init($('stage')); V.onTap(tap); menu(); } catch (e) { console.error(e); $('setup').innerHTML = '<h1>Catur Perang</h1><p>The 3D board couldn’t start. This game needs a browser with WebGL turned on. Try the latest Chrome, Edge, Firefox or Safari.</p>'; }
if (/[?&]test\b/.test(location.search)) window.__c = { get g() { return g; }, get busy() { return busy; }, tap, V, draw };
