// War of the Golden Chersonese — browser interface
import { Game } from './engine.js';
import { botTurn, botRencanaPlace, DIFFICULTY, STANCE, FACTION_STANCE } from './bot.js';
import { GEO, TRADE_GEO } from './geo.js';
import { mountIntro, stopIntro } from './intro.js';
import * as sound from './audio.js';
import { showBattleScene } from './battle.js';
let autoNext = false;
if (/[?&]test\b/.test(location.search)) window.__wotgc = { get g() { return g; }, tick: () => tick(), render: () => render(), battle: (b, inst) => showBattle(b, tick, inst) }; const autoPref = () => { try { return localStorage.getItem('wotgc-autobattle') === '1'; } catch { return false; } };
import {
  GOODS, GOOD_NAME, GOOD_COLOR, GOOD_EN, FACTIONS, FACTION_ORDER, PENINSULA_FACTIONS, HOMES, JAJAHAN, LAND, SEA, SEA_CURVE,
  NODES, nodeCost, nodeGives, EVENTS, MANDATS, MANDAT_ORDER, TARAF,
} from './data.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROMAN = ['I', 'II', 'III'];
const TYPE = { L: ['Laskar', '#8A2C22'], E: ['Equipment', '#2D4A6B'], B: ['Building', '#6B4A2B'], U: ['Unique Building', '#6B4A2B'] };
const BOT_DELAY = 650;

let drawerOpen = false;
let g = null, showStances = true, tips = true, sel = null, tab = 'players', lastHuman = null, revealed = null, tadbirReport = null, busy = false, tutorialMode = false;

// ======================= SETUP =======================
function seatRow(i, n) {
  const opts = (n === 2 ? PENINSULA_FACTIONS : FACTION_ORDER).map(f => `<option value="${f}">${f}</option>`).join('');
  return `<div class="seat" data-i="${i}">
    <strong>Seat ${i + 1}</strong>
    <select class="s-fac" aria-label="Seat ${i + 1} faction">${opts}</select>
    <input type="text" class="s-name" aria-label="Seat ${i + 1} name" placeholder="Name">
    <select class="s-bot" aria-label="Seat ${i + 1} controller"><option value="0">Human</option><option value="1">Computer</option></select>
    <div class="ai-row">
      <label>Difficulty <select class="s-diff" aria-label="Seat ${i + 1} difficulty">${Object.entries(DIFFICULTY).map(([k, d]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${d.name} (${d.en})</option>`).join('')}</select></label>
      <label>Stance <select class="s-stance" aria-label="Seat ${i + 1} stance"><option value="default">Faction default</option>${Object.entries(STANCE).map(([k, s]) => `<option value="${k}">${s.name} (${s.en})</option>`).join('')}<option value="random">Random</option></select></label>
      <span class="s-hint small muted"></span>
    </div>
  </div>`;
}
function seatHint(el) {
  const bot = el.querySelector('.s-bot').value === '1'; el.querySelector('.ai-row').classList.toggle('hidden', !bot);
  const v = el.querySelector('.s-stance').value, f = el.querySelector('.s-fac').value;
  const k = v === 'default' ? FACTION_STANCE[f] : v;
  el.querySelector('.s-hint').textContent = k === 'random' ? 'A stance is drawn at random and kept secret if stances are hidden.' : `${v === 'default' ? STANCE[k].name + ': ' : ''}${STANCE[k].blurb}`;
}
function renderSeats() {
  const n = +$('#num-players').value;
  $('#seats').innerHTML = Array.from({ length: n }, (_, i) => seatRow(i, n)).join('');
  const defaults = { 2: ['Kedah', 'Feringgi'], 3: ['Kedah', 'Feringgi', 'Johore'], 4: ['Kedah', 'Feringgi', 'Johore', 'Ligor'] }[n];
  document.querySelectorAll('.seat').forEach((el, i) => {
    el.querySelector('.s-fac').value = defaults[i];
    el.querySelector('.s-bot').value = i === 0 ? '0' : '1';
    el.querySelector('.s-name').value = i === 0 ? 'You' : '';
    el.querySelectorAll('select').forEach(s => s.addEventListener('change', () => seatHint(el)));
    seatHint(el);
  });
}
function readSeats() {
  const keys = Object.keys(STANCE);
  const seats = [...document.querySelectorAll('.seat')].map(el => {
    const faction = el.querySelector('.s-fac').value, bot = el.querySelector('.s-bot').value === '1';
    let stance = el.querySelector('.s-stance').value;
    if (stance === 'default') stance = FACTION_STANCE[faction];
    if (stance === 'random') stance = keys[Math.floor(Math.random() * keys.length)];
    return { faction, bot, name: el.querySelector('.s-name').value.trim(), ai: bot ? { diff: el.querySelector('.s-diff').value, stance } : null };
  });
  const fs = seats.map(s => s.faction);
  if (new Set(fs).size !== fs.length) return 'Each seat needs a different faction.';
  if (fs.includes('Acheh') !== fs.includes('Siak')) return 'Acheh and Siak play together: pick both or neither.';
  seats.forEach(s => { if (!s.name) s.name = s.bot ? `${s.faction} (AI)` : s.faction; });
  return seats;
}
function startGame(seats, seed) {
  g = new Game({ seats, seed });
  const orig = g.tadbirPhase.bind(g);
  g.tadbirPhase = () => { tadbirReport = g.players.map(p => ({ inc: g.income(p), up: g.upkeep(p) })); orig(); };
  lastHuman = null; revealed = null; sel = null; tab = 'hand';
  stopIntro($('#intro')); sound.setMode('play'); $('#setup').classList.add('hidden'); $('#game').classList.remove('hidden');
  buildMap(); render();
  if (tips) startCoach(INTRO_STEPS);
  tick();
}

// ======================= MAP =======================
const pos = n => { const p = GEO.pos[n]; return { x: p[0], y: p[1] }; };
// label placement where real places crowd each other: [dx, dy, anchor]
const LABEL = { 'KOTA TINGGI': [36, 5, 'start'], MELAKA: [-36, 5, 'end'], Temasek: [-20, 24, 'end'], 'Riau Islands': [20, 30, 'start'], 
  Muar: [20, 22, 'start'], 'Sungai Ujong': [-22, -4, 'end'], Selangor: [-22, 4, 'end'], Dinding: [-22, 4, 'end'], 'Pulau Pinang': [-22, 4, 'end'],
  Perak: [22, 4, 'start'], KEDAH: [34, 4, 'start'], Pidie: [0, 30, 'middle'], ACHEH: [0, -26, 'middle'], Pasai: [22, -6, 'start'] };
function seaPath(a, b) {
  const A = pos(a), B = pos(b); const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
  const bend = Math.min(60, L * 0.18) * (SEA_CURVE[`${a}|${b}`] < 0 || SEA_CURVE[`${b}|${a}`] > 0 ? -1 : 1);
  return `M${A.x} ${A.y} Q${(A.x + B.x) / 2 - dy / L * bend} ${(A.y + B.y) / 2 + dx / L * bend} ${B.x} ${B.y}`;
}
function buildMap() {
  const o = [];
  o.push(`<svg viewBox="0 0 ${GEO.w} ${GEO.h}" role="img" aria-label="Map of the Golden Chersonese">
    <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#DDD3BD"/><line x1="0" y1="0" x2="0" y2="8" stroke="#C7BBA0" stroke-width="3"/></pattern>
    <filter id="coast" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/><feFlood flood-color="#B9CBD1"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="${GEO.w}" height="${GEO.h}" fill="#CFDCE0"/>`);
  const SEA_LABELS = [['Selat Melaka', 505, 545, 47, 30], ['Laut China Selatan', 1060, 330, 0, 30], ['Lautan Hindi', 260, 1080, 0, 34], ['Laut Jawa', 1150, 1330, 0, 26], ['Selat Sunda', 905, 1400, 0, 17]];
  for (const [t, x, y, r, s] of SEA_LABELS) o.push(`<text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})" text-anchor="middle" font-family="Cormorant Garamond" font-style="italic" font-size="${s}" fill="#7F99A3" letter-spacing="2">${t}</text>`);
  o.push(`<g filter="url(#coast)"><path d="${GEO.neutral}" fill="#E6DCC4" stroke="#8C7A5E" stroke-width="1.2"/><g id="regions"></g></g>`);
  // compass rose
  o.push(`<g transform="translate(120 1300)" opacity=".8"><circle r="46" fill="none" stroke="#8C7A5E" stroke-width="1.5"/><path d="M0 -58 L9 0 L0 58 L-9 0Z" fill="#6B4A2B"/><path d="M-58 0 L0 -9 L58 0 L0 9Z" fill="#A9802F"/><text y="-64" text-anchor="middle" font-family="Cormorant Garamond" font-weight="700" font-size="20" fill="#6B4A2B">U</text></g>`);
  o.push('<g id="links"></g><g id="provs"></g></svg>');
  $('#map').innerHTML = o.join('');
  const L = [];
  for (const [a, b] of LAND) if (GEO.pos[a] && GEO.pos[b]) { const A = pos(a), B = pos(b); L.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="#6B4A2B" stroke-width="2" opacity=".32"/>`); }
  for (const [a, b] of SEA) if (GEO.pos[a] && GEO.pos[b]) L.push(`<path d="${seaPath(a, b)}" fill="none" stroke="#2D5E8A" stroke-width="2.5" stroke-dasharray="8 6" opacity=".85"/>`);
  $('#links').innerHTML = L.join('');
  // on small screens the map is wider than the screen: start centred on the first human's home
  setTimeout(() => {
    const box = $('#map'), svg = box.querySelector('svg'); if (!svg || box.scrollWidth <= box.clientWidth + 4) return;
    const me = humans()[0] || g.players[0]; const p = pos(FACTIONS[me.faction].home); const k = svg.clientWidth / GEO.w;
    box.scrollLeft = p.x * k - box.clientWidth / 2; box.scrollTop = p.y * k - box.clientHeight / 2;
  }, 50);
}
function renderMap() {
  const P = [], R = []; const cur = viewer();
  const targets = new Set();
  if (cur && g.current() === cur && !cur.bot) g.naungOptions(cur).filter(o => o.afford).forEach(o => targets.add(o.j));
  const lab = (n, x, y, text, size = 15, weight = 600) => { const [dx, dy, an] = LABEL[n] || [0, 36, 'middle']; return `<text x="${x + dx}" y="${y + dy}" text-anchor="${an}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="#2B1D12" paint-order="stroke" stroke="#F4ECDB" stroke-width="4" stroke-linejoin="round" pointer-events="none">${esc(text)}</text>`; };
  for (const [h, d] of Object.entries(HOMES)) {
    const F = FACTIONS[d.faction]; const inGame = g.has(d.faction); const { x, y } = pos(h);
    R.push(`<path class="rg" data-n="${h}" d="${GEO.regions[h]}" fill="${inGame ? F.color : '#CFC4AC'}" fill-opacity="${inGame ? .78 : .6}" stroke="#4A3524" stroke-width="1.4"/>`);
    P.push(`<g class="prov home${sel === h ? ' sel' : ''}" data-n="${h}" tabindex="0" role="button" aria-label="${esc(F.homeName)} (home of ${d.faction})">
      <g class="em"><image href="img/emblems/${d.faction}.png" x="${x - 24}" y="${y - 29}" width="48" height="58" opacity="${inGame ? 1 : 0.55}"/></g>
      ${lab(h, x, y + 12, F.homeName || h, 14, 700)}</g>`);
  }
  for (const [j, J] of Object.entries(JAJAHAN)) {
    const o = g.ownerOf(j); const inPlay = g.inPlay.has(j); const { x, y } = pos(j);
    const fill = o ? FACTIONS[o.faction].color : inPlay ? '#FFF8EA' : '#D9CFBB';
    const dh = g.dahagi[j] || 0; const nn = g.naung[j] > 0;
    R.push(`<path class="rg${targets.has(j) ? ' tgt' : ''}" data-n="${esc(j)}" d="${GEO.regions[j]}" fill="${o ? FACTIONS[o.faction].color : inPlay ? '#F5EDD8' : 'url(#hatch)'}" fill-opacity="${o ? .55 : 1}" stroke="#6B4A2B" stroke-width="1.2"/>`);
    const marks = [];
    if (g.build[j]) marks.push(`<rect x="${x + 11}" y="${y - 26}" width="15" height="15" rx="3" fill="#6B4A2B" stroke="#fff" stroke-width="2"><title>${esc(g.build[j])}</title></rect>`);
    if (g.taraf[j]) marks.push(`<circle cx="${x - 18}" cy="${y - 18}" r="7" fill="#3F6B35" stroke="#fff" stroke-width="2"><title>${esc(g.taraf[j])}</title></circle>`);
    for (let k = 0; k < dh; k++) marks.push(`<circle cx="${x - 12 + k * 12}" cy="${y + 20}" r="5.5" fill="#C0392B" stroke="#fff" stroke-width="1.5"/>`);
    if (nn) marks.push(`<text x="${x + 17}" y="${y + 22}" font-size="14" font-weight="700" fill="#2B1D12">N</text>`);
    if (J.entry) marks.push(`<text x="${x - 30}" y="${y + 6}" font-size="15" fill="#2D4A6B" font-weight="700">⚓</text>`);
    const gar = o ? g.garrison(o, j) : [];
    if (gar.length) marks.push(`<g class="garr"><rect x="${x + 9}" y="${y + 6}" width="${gar.length * 11 + 6}" height="15" rx="3" fill="#8A2C22" stroke="#fff" stroke-width="1.5"/>${gar.map((l, k) => `<path d="M${x + 15 + k * 11} ${y + 9} l3 0 0 3 2 0 0 6 -7 0 0 -6 2 0z" fill="#F4ECDB"/>`).join('')}<title>Garrison: ${esc(gar.map(l => l.name).join(', '))}</title></g>`);
    P.push(`<g class="prov${sel === j ? ' sel' : ''}${targets.has(j) ? ' target' : ''}" data-n="${esc(j)}" tabindex="0" role="button" aria-label="${esc(j)}${o ? ', held by ' + esc(o.faction) : ''}${dh ? ', Dahagi ' + dh : ''}">
      <g class="em"><image href="img/emblems/${o ? o.faction : 'none'}.png" x="${x - 15}" y="${y - 18}" width="30" height="36" opacity="${inPlay ? 1 : 0.45}"/>
      <circle cx="${x + 13}" cy="${y - 15}" r="5.5" fill="${GOOD_COLOR[J.g]}" stroke="#F4ECDB" stroke-width="1.6"><title>${GOOD_NAME[J.g]}</title></circle></g>
      ${lab(j, x, y, j)}${marks.join('')}</g>`);
  }
  $('#regions').innerHTML = R.join('');
  $('#provs').innerHTML = P.join('');
}
function showInfo(n) {
  sel = n; const box = $('#map-info'); box.classList.remove('hidden');
  const p = viewer(); const myTurn = p && g.current() === p && !p.bot && !busy;
  let h = `<button class="close" aria-label="Close">×</button>`;
  if (n in HOMES) {
    const F = FACTIONS[HOMES[n].faction];
    h += `<h3>${esc(n)}</h3><p class="muted">Tanah Air (home) of ${F.name}${g.has(F.name) ? '' : ' — not in this game'}.</p><p>${esc(F.passive)}</p><p>${esc(F.once1)}</p><p>${esc(F.once2)}</p>`;
  } else {
    const J = JAJAHAN[n]; const o = g.ownerOf(n);
    h += `<h3>${esc(n)} ${J.entry ? '<span class="chip">⚓ Entry Port</span>' : ''}</h3>
      <div class="stats"><span class="chip">${J.r === 'P' ? 'Peninsula' : 'Sumatra'}</span><span class="chip"><i style="background:${GOOD_COLOR[J.g]}"></i>${GOOD_NAME[J.g]}</span>
      <span class="chip">Tadbir +${J.t} R</span><span class="chip">Naung ${J.n} R</span><span class="chip">Def ${J.d}+1</span><span class="chip">Walls ${J.m}</span><span class="chip">Max ${J.max} Laskar</span>${J.end ? `<span class="chip">Endgame +${J.end}</span>` : ''}</div>
      ${J.ab ? `<p>${esc(J.ab)}</p>` : ''}
      <p class="muted">${!g.inPlay.has(n) ? 'Not in play in a 2-player game.' : o ? `Held by <strong>${esc(o.name)}</strong> (${o.faction})` : 'Unowned — can only be taken by Naung.'}
      ${g.build[n] ? ` · Building: ${esc(g.build[n])}` : ''}${g.taraf[n] ? ` · ${esc(g.taraf[n])}` : ''}${g.dahagi[n] ? ` · <strong style="color:#8A2C22">Dahagi ${g.dahagi[n]}/3</strong>` : ''}${g.breach?.[n] ? ` · <strong style="color:#8A2C22">${g.breach[n]} wall${g.breach[n] === 1 ? '' : 's'} broken until Tadbir</strong>` : ''}${g.naung[n] > 0 ? ` · Naung upkeep for ${g.naung[n]} more Tadbir` : ''}</p>`;
    if (myTurn) {
      const nopt = g.naungOptions(p).find(x => x.j === n);
      if (nopt) h += `<p class="breakdown">${breakdown(nopt.parts, 'Ringgit')}</p><button class="primary" data-act="naung" ${nopt.afford ? '' : 'disabled'}>Naung for ${nopt.cost} Ringgit</button> `;
      else if (!o && g.inPlay.has(n) && !p.used.Naung) h += `<p class="muted small">You can't Naung here: ${esc(g.reach(p, n).why || 'out of reach')}.</p>`;
      const w = g.warOptions(p).tw.find(x => x.j === n);
      if (w) h += `<button data-act="war">Declare war…</button>`;
    }
  }
  box.innerHTML = h;
  box.querySelector('.close').onclick = () => { sel = null; box.classList.add('hidden'); renderMap(); };
  box.querySelector('[data-act=naung]')?.addEventListener('click', () => doAct({ type: 'naung', j: n }));
  box.querySelector('[data-act=war]')?.addEventListener('click', () => openGempur(n));
  renderMap();
}

// ======================= HELPERS =======================
function viewer() {
  if (!g) return null;
  const c = g.current();
  if (c && !c.bot && (revealed === c.idx || humans().length === 1)) return c;
  if (lastHuman !== null) return g.players[lastHuman];
  return humans()[0] || null;
}
const humans = () => g.players.filter(p => !p.bot);
function breakdown(parts, unit) {
  if (!parts?.length) return '';
  const bits = parts.map(([w, n], i) => {
    if (typeof n !== 'number') return `${esc(w)}: ${esc(n)}`;
    if (i === 0) return `${esc(w)} ${n}`;
    return `<span class="${n < 0 ? 'minus' : 'plus'}">${esc(w)} ${n > 0 ? '+' : '−'}${Math.abs(n)}</span>`;
  });
  const nums = parts.filter(x => typeof x[1] === 'number');
  const tot = Math.max(0, nums.reduce((a, b) => a + b[1], 0));
  return bits.join(' · ') + (nums.length > 1 ? ` = <strong>${tot} ${unit}</strong>` : '');
}
function goodsChips(goods) { return GOODS.map(k => `<span class="chip" title="${GOOD_EN[k]}"><i style="background:${GOOD_COLOR[k]}"></i>${GOOD_NAME[k]} ${goods[k]}</span>`).join(''); }
function aiLabel(p) {
  const d = DIFFICULTY[p.ai?.diff || 'normal']; const s = STANCE[p.ai?.stance || FACTION_STANCE[p.faction]];
  const shifted = p.shift && p.shift.z === g.zaman() && showStances ? ' → turned Sang Saudagar (boxed in)' : '';
  return `AI · ${d.name}${showStances ? ` · ${s.name}` : ' · stance hidden'}${shifted}`;
}
function cardHTML(c, extra = '') {
  const [tn, col] = TYPE[c.kind]; let body = '', stats = '';
  if (c.kind === 'L') { const s = g.laskarStats(c.name); stats = `<span>A ${s.A}</span><span>D ${s.D}</span><span>M ${s.mor}</span>`; body = `${s.type}${s.naval ? ' · Naval' : ''}. ${esc(s.text || '')}`; }
  else if (c.kind === 'E') { const s = g.equipStats(c.name); body = esc(s.text || ''); }
  else body = esc(g.cardText(c));
  const fac = c.faction ? `<div class="ct" style="color:${FACTIONS[c.faction].color === '#1F1F1F' ? '#555' : FACTIONS[c.faction].color}">${c.faction} unique</div>` : '';
  return `<div class="card ${extra}" data-uid="${c.uid}"><div class="ch" style="background:${col}"><span>${esc(c.name)}</span><span>${c.cost ?? ''}${c.kind === 'U' ? '+2K' : ''}</span></div>
    <div class="cb"><div class="ct">${tn}</div>${fac}${body}</div>${stats ? `<div class="cs">${stats}</div>` : ''}</div>`;
}
function laskarHTML(l) {
  return `<div class="card"><div class="ch" style="background:#8A2C22"><span>${esc(l.name)}</span><span>${l.ready ? '' : 'spent'}</span></div>
    <div class="cb"><div class="ct">${l.type}${l.naval ? ' · Naval' : ''} · ${l.post ? `Garrison: ${esc(l.post)}` : 'War party'}</div>${l.equip ? `Equipped: <strong>${esc(l.equip.name)}</strong>` : '<span class="muted">No Equipment</span>'}</div>
    <div class="cs"><span>A ${l.A + (l.equip?.dA || 0)}</span><span>D ${l.D + (l.equip?.dD || 0)}</span><span>M ${l.cur}/${l.mor + (l.equip?.dM || 0)}</span></div></div>`;
}
function later(fn, ms = BOT_DELAY) { setTimeout(fn, ms); }

// ======================= MAIN LOOP =======================
function tick() {
  render();
  if (!g) return;
  if (g.phase === 'over') return showGameOver();
  if (g.phase === 'setup') { g.startRound(); return afterRoundStart(); }
  if (g.phase === 'end') return showRoundEnd();
  if (g.decisions.length) {
    const d = g.decisions[0]; const p = g.players[d.player];
    if (p.bot) { g.resolveDecision(g.botDecision(d)); if (g.phase === 'mandat') return afterRoundStart(); return later(tick, 200); }
    return showDecision(d);
  }
  if (g.phase !== 'mandat') return;
  const p = g.current();
  if (p.bot) {
    busy = true; render();
    later(() => {
      const before = g.log.length; const r = botTurn(g); busy = false;
      const involved = r?.battle && !g.players[r.battle.defender].bot;
      if (r?.pendingBattle) return tick();
      if (involved) return showBattle(r.battle, tick);
      flash(g.log.slice(before).map(l => l.text).join(' '));
      tick();
    });
    return;
  }
  if (humans().length > 1 && revealed !== p.idx) return showHandoff(p);
  lastHuman = p.idx; revealed = p.idx; render();
}
function afterRoundStart() {
  if (g.decisions.length) return tick();
  showRoundStart();
}
function doAct(a) {
  if (busy) return;
  const r = g.act(a);
  if (!r.ok) { alertModal('Not possible', esc(r.msg)); return; }
  closeModal(); sel = null; $('#map-info').classList.add('hidden');
  if (g.pending?.type === 'rencanaPlace') return openRencanaPlace();
  if (r.battle) { const inst = autoNext; autoNext = false; return showBattle(r.battle, tick, inst); }
  tick();
}
function flash(text) { const h = $('#hint'); if (text && tips) h.innerHTML = `<strong>Last move:</strong> ${esc(text)}`; }

// ======================= RENDER =======================
function render() {
  if (!g) return;
  renderTracker(); renderMap(); renderSide(); renderTab();
}
function renderTracker() {
  const steps = ['Event', 'Tadbir', 'Pass 1', 'Pass 2', 'Pass 3', 'End of round'];
  let now = 0;
  if (g.phase === 'event') now = 0; else if (g.phase === 'tadbir') now = 1; else if (g.phase === 'mandat') now = 2 + g.pass; else if (g.phase === 'end' || g.phase === 'over') now = 5;
  const z = g.zaman();
  $('#tracker').innerHTML = `<li class="round">Round ${g.round || 1}/12 · Zaman ${ROMAN[z - 1]}${g.round === 12 ? ' · final' : ''}</li>` +
    steps.map((s, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}" ${i === now ? 'aria-current="step"' : ''}>${s}</li>`).join('');
}
function renderSide() {
  const c = g.current(); const v = viewer();
  const ban = $('#turn-banner');
  if (g.phase === 'over') { ban.style.background = '#2B1D12'; ban.style.color = '#F4ECDB'; ban.textContent = 'Game over'; }
  else if (c) {
    const F = FACTIONS[c.faction]; ban.style.background = F.color; ban.style.color = F.fg;
    const order = g.passOrder().map(i => g.players[i].faction).join(' → ');
    ban.innerHTML = `${c.bot ? esc(c.name) + ` is thinking…<span class="small" style="font-family:var(--sans);opacity:.85;margin-left:8px">${esc(aiLabel(c).replace('AI · ', ''))}</span>` : c.name === 'You' ? 'Your turn' : esc(c.name) + '’s turn'}<div class="small" style="font-family:var(--sans);opacity:.85">Pass ${g.pass + 1} of 3 · order: ${esc(order)}</div>`;
  }
  // player panel
  if (v) {
    const F = FACTIONS[v.faction]; const inc = g.income(v); const up = g.upkeep(v);
    const myTurn = c === v && !busy;
    const orangLaut = v.faction === 'Johore' && myTurn && !v.used.OrangLaut && Object.entries(v.trade).some(([, t]) => t === 1);
    $('#player-panel').innerHTML = `<h3 style="color:${F.color === '#1F1F1F' ? '#2B1D12' : F.color};display:flex;align-items:center;gap:8px"><img src="img/emblems/${v.faction}.png" alt="" width="26" height="31">${esc(v.name)} · ${v.faction}</h3>
      <div class="stats"><span class="chip">Daulat ${v.daulat}</span><span class="chip">Ringgit ${v.ring}</span><span class="chip">Laskar ${v.laskar.length}</span><span class="chip">Jajahan ${v.jaj.length}</span><span class="chip">Hand ${v.hand.length}</span></div>
      <div class="stats">${goodsChips(v.goods)}</div>
      <div class="small muted">Next Tadbir: +${inc.ring} Ringgit${GOODS.filter(k => inc.goods[k]).map(k => `, +${inc.goods[k]} ${GOOD_NAME[k]}`).join('')}${up.ring ? `, then pay ${up.ring} upkeep` : ''}. Storage limit ${g.storageCap(v)} per good.
      <button class="small" id="btn-income" style="padding:2px 8px;margin-left:4px">Breakdown</button></div>
      ${orangLaut ? '<div style="margin-top:8px"><button id="btn-orang">Orang Laut: move a Tier I Trade Presence (free, 1 good)</button></div>' : ''}
      ${g.opts.posts && v.laskar.length ? `<div style="margin-top:8px"><button id="btn-deploy" ${myTurn && !v.used.Deploy && g.phase === 'mandat' ? '' : 'disabled'}>Garrisons: ${v.laskar.filter(l => l.post).length} stationed, ${v.laskar.filter(l => !l.post).length} in war party${v.used.Deploy ? ' (moved this round)' : ' — redeploy (free)'}</button></div>` : ''}`;
    $('#btn-income').onclick = () => showIncome(v);
    $('#btn-orang')?.addEventListener('click', openOrangLaut);
    $('#btn-deploy')?.addEventListener('click', openDeploy);
  } else $('#player-panel').innerHTML = '<p class="muted">Computer players only — watching.</p>';
  // mandats
  const canAct = c && !c.bot && c === v && !busy && g.phase === 'mandat';
  $('#mandats').innerHTML = MANDAT_ORDER.map(m => {
    const used = canAct && c.used[m];
    return `<button data-m="${m}" title="${esc(MANDATS[m])}" class="${used ? 'used' : ''}" ${!canAct || used ? 'disabled' : ''}>${m}</button>`;
  }).join('') + `<button class="skip" data-m="skip" ${canAct ? '' : 'disabled'}>Skip this pass</button>`;
  document.querySelectorAll('#mandats button').forEach(b => b.onclick = () => openMandat(b.dataset.m));
  // bonuses
  $('#bonuses').innerHTML = v ? g.bonuses(v).map(b => `<li class="${b.k.split(' ')[0]}"><b>${esc(b.k)}</b>${esc(b.t)}</li>`).join('') : '';
  // hint
  if (tips && canAct) $('#hint').innerHTML = turnHint(c);
  else if (!tips) $('#hint').innerHTML = '';
}
function turnHint(p) {
  const used = MANDAT_ORDER.filter(m => p.used[m]);
  const tipsList = [];
  const n = g.naungOptions(p).filter(o => o.afford);
  if (n.length) tipsList.push(`Naung: you can afford ${n.length} Jajahan (cheapest ${esc(n[0].j)} for ${n[0].cost}). They are outlined in green on the map.`);
  const d = g.dagangOptions(p).filter(o => o.afford);
  if (d.length) tipsList.push(`Dagang: ${d.length} trade move${d.length > 1 ? 's' : ''} available, e.g. ${esc(d[0].node)} Tier ${ROMAN[d[0].tier - 1]}.`);
  const k = g.kerahOptions(p).filter(o => o.afford);
  if (k.length) tipsList.push(`Kerah: you can play ${k.map(o => esc(o.card.name)).slice(0, 3).join(', ')} from your hand.`);
  if (!p.laskar.length) tipsList.push('You have no Laskar: your Jajahan are only protected by garrison dice and walls.');
  if (p.hand.length < 2 && !p.used.Rencana) tipsList.push('Your hand is thin — Rencana draws 3 cards.');
  return `<strong>Pass ${g.pass + 1} of 3.</strong> Pick one Mandat${used.length ? ` (used: ${used.join(', ')})` : ''}.` + (tipsList.length ? `<ul style="margin:6px 0 0;padding-left:18px">${tipsList.slice(0, 3).map(t => `<li>${t}</li>`).join('')}</ul>` : '');
}
function renderTab() {
  document.querySelectorAll('.map-tools button').forEach(b => { const on = drawerOpen && b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  const v = viewer(); let h = '';
  if (tab === 'players') {
    h = `<table><thead><tr><th>Player</th><th>Daulat</th><th>Ringgit</th><th>Goods</th><th>Jajahan</th><th>Laskar</th><th>Trade</th><th>Hand</th></tr></thead><tbody>` +
      g.players.map(p => `<tr><td><span class="chip"><img src="img/emblems/${p.faction}.png" alt="" width="16" height="19">${esc(p.name)}</span>${p.bot ? `<div class="small muted">${aiLabel(p)}</div>` : ''}</td>
        <td><strong>${p.daulat}</strong></td><td>${p.ring}</td><td class="small">${GOODS.filter(k => p.goods[k]).map(k => `${GOOD_NAME[k]} ${p.goods[k]}`).join(', ') || '—'}</td>
        <td class="small">${p.jaj.map(j => esc(j) + (g.dahagi[j] ? ` (D${g.dahagi[j]})` : '')).join(', ') || '—'}</td>
        <td class="small">${p.laskar.map(l => esc(l.name) + (l.post ? ` (holds ${esc(l.post)})` : '')).join(', ') || '—'}</td>
        <td class="small">${Object.entries(p.trade).map(([n, t]) => `${n} ${ROMAN[t - 1]}`).join(', ') || '—'}</td><td>${p.hand.length}</td></tr>`).join('') + '</tbody></table>';
  } else if (tab === 'hand') {
    if (!v) h = '<p class="muted">No human player.</p>';
    else h = `<h3>${v.name === 'You' ? 'Your' : esc(v.name) + '’s'} army</h3><div class="cards">${v.laskar.map(laskarHTML).join('') || '<p class="muted">No Laskar yet. The first 3 have no upkeep; each extra costs 1 Ringgit per Tadbir.</p>'}</div>
      <h3 style="margin-top:14px">Hand</h3><div class="cards">${v.hand.map(c => cardHTML(c)).join('') || '<p class="muted">Empty. Use Rencana to draw.</p>'}</div>
      ${v.uniques.length ? `<h3 style="margin-top:14px">Unique Buildings</h3><p>${v.uniques.map(esc).join(', ')}</p>` : ''}`;
  } else if (tab === 'trade') {
    h = `<h3 style="display:flex;justify-content:space-between;align-items:center">Trade map <button class="small" id="btn-trade-big">Enlarge</button></h3><div class="trade-scroll">${tradeMapSVG()}</div><p class="small muted" style="margin:6px 0 14px">Each node shows its three Tiers with 2 places each; a coloured place is held by that faction, and its dot is the good it receives each Tadbir. Each card is tied to its historical port; dashed lines are the sea lanes from the Straits. Gold numbers are the Daulat for reaching Tier II and III. Your nodes and their lanes are drawn in your colour; faded ones haven't opened yet. Hover a place for details.</p><h3>Node details</h3>` + `<table><thead><tr><th>Node</th><th>Opens</th><th>Buys</th><th>Gives</th><th>Tier I</th><th>Tier II</th><th>Tier III</th><th>Emporium bonus</th></tr></thead><tbody>` +
      Object.entries(NODES).map(([n, d]) => `<tr><td><strong>${n}</strong></td><td>${d.open > 1 ? 'Round ' + d.open : 'Start'}</td><td class="small">${d.buys.map(x => GOOD_NAME[x]).join(', ')}</td><td class="small">${nodeGives(n).map(x => GOOD_NAME[x]).join(', ')} (choose 1)</td>` +
        [1, 2, 3].map(t => `<td>${g.nodes[n][t].map(i => `<span class="chip"><i style="background:${FACTIONS[g.players[i].faction].color}"></i>${g.players[i].faction}</span>`).join(' ') || '<span class="muted">—</span>'}</td>`).join('') +
        `<td class="small">+${d.d3} Daulat. ${esc(d.ab)}</td></tr>`).join('') + '</tbody></table>' +
      `<p class="small muted">Tier I costs 1 good and gives nothing yet; Tier II: +1 Daulat, +1 Ringgit per Tadbir and 1 good of your choice that the node doesn't buy; Tier III (Emporium): more Daulat, +2 Ringgit and the bonus. Two players per tier; up to 2 Emporium each. End of each Zaman: the player highest in a node gets +1 Daulat.</p>`;
  } else if (tab === 'alam') {
    h = `<p class="muted">The Alam is the shared market of cards. Jelajah takes up to 2 (3 during the Pirate Era).</p><div class="cards">${g.alam.map(c => cardHTML(c)).join('') || '<p class="muted">Empty.</p>'}</div>`;
  } else if (tab === 'event') {
    const E = EVENTS[g.event];
    h = E ? `<h3>${esc(E.ms)} <span class="muted small">${esc(E.en)} · ${esc(E.yr)} · lasts: ${esc(E.lasts)}</span></h3><p>${esc(E.text)}</p><p class="small muted">${esc(E.bg || '')}</p>` : '';
    if (g.lasting.length) h += `<h3>Still in effect</h3><ul>${g.lasting.filter(l => l.n !== g.event).map(l => `<li><strong>${esc(EVENTS[l.n].ms)}</strong> (${l.lasts}): ${esc(EVENTS[l.n].text)}</li>`).join('')}</ul>`;
    const z = g.zaman(); if (g.demand[z]) h += `<p><strong>Market demand this Zaman:</strong> ${g.demand[z].map(k => GOOD_NAME[k]).join(' and ')}. At the end of Round ${z * 4}, every 3 of these goods you hold are delivered for 1 Daulat; whoever delivers the most gains +2.</p>`;
  } else if (tab === 'log') h = `<div class="log">${g.log.map(l => `<div class="${l.cls}"><span class="muted small">R${l.round}</span> ${esc(l.text)}</div>`).join('')}</div>`;
  $('#tabpanel').innerHTML = h;
  $('#btn-trade-big')?.addEventListener('click', () => { openModal('Trade map', `<div class="trade-big">${tradeMapSVG()}</div>`); document.querySelector('.modal-card').classList.add('wide'); });
}


// Schematic map of the trade nodes with every Trade Presence on it.
// Trade map on real geography: ports, monsoon sea lanes and a card per node.
const CARD_POS = { Europe: [110, 300], Hadramaut: [520, 280], Gujarat: [725, 180], Goa: [700, 590], Bengal: [945, 180], China: [1185, 180], Pasai: [930, 690], Makassar: [1190, 760], Maluku: [1300, 400] };
function tradeMapSVG() {
  const v = viewer(); const T = TRADE_GEO; const W = 186, H = 114; const out = [];
  out.push(`<svg viewBox="0 0 ${T.w} ${T.h}" role="img" aria-label="Trade map: the nine trade nodes at their ports, the sea lanes, and who holds each Tier" style="width:100%;height:auto;display:block;background:#CFDCE0;border:1px solid #6B4A2B;border-radius:10px">`);
  out.push(`<path d="${T.land}" fill="#EFE3C8"/><path d="${T.coast}" fill="none" stroke="#8C7A5E" stroke-width="1.1"/>`);
  for (const [n, d] of Object.entries(T.lanes)) { const mine = v?.trade[n]; out.push(`<path d="${d}" fill="none" stroke="${mine ? FACTIONS[v.faction].color : '#2D5E8A'}" stroke-width="${mine ? 4 : 2.5}" stroke-dasharray="${mine ? '' : '8 6'}" opacity="${g.round >= NODES[n].open ? .85 : .35}"/>`); }
  const [hx, hy] = T.hub;
  out.push(`<circle cx="${hx}" cy="${hy}" r="9" fill="#A9802F" stroke="#2B1D12" stroke-width="2"/><text x="${hx + 14}" y="${hy + 26}" font-family="Cormorant Garamond" font-style="italic" font-weight="700" font-size="17" fill="#2B1D12" paint-order="stroke" stroke="#EFE3C8" stroke-width="4">Golden Chersonese</text>`);
  for (const [n, [px, py]] of Object.entries(T.ports)) {
    const [cx, cy] = CARD_POS[n]; const ex = Math.max(cx - W / 2, Math.min(px, cx + W / 2)), ey = Math.max(cy - H / 2, Math.min(py, cy + H / 2));
    out.push(`<line x1="${px}" y1="${py}" x2="${ex}" y2="${ey}" stroke="#6B4A2B" stroke-width="1.5" opacity=".7"/><circle cx="${px}" cy="${py}" r="6" fill="#A9802F" stroke="#2B1D12" stroke-width="1.5"/>`);
  }
  for (const [n, [cx, cy]] of Object.entries(CARD_POS)) {
    const d = NODES[n]; const open = g.round >= d.open; const x = cx - W / 2, y = cy - H / 2; const mine = v && v.trade[n];
    out.push(`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="9" fill="#FBF6EA"/><g opacity="${open ? 1 : .5}"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="9" fill="#FBF6EA" stroke="${mine ? FACTIONS[v.faction].color : '#6B4A2B'}" stroke-width="${mine ? 4 : 1.8}"/>`);
    out.push(`<text x="${x + 9}" y="${y + 20}" font-family="Cormorant Garamond" font-weight="700" font-size="18" fill="#2B1D12">${n}</text>`);
    out.push(`<text x="${x + W - 9}" y="${y + 19}" text-anchor="end" font-family="Inter" font-size="10" fill="#6E5D4B">${open ? esc(T.portName[n]) : `opens Round ${d.open}`}</text>`);
    out.push(`<text x="${x + 9}" y="${y + 35}" font-family="Inter" font-size="10" fill="#6E5D4B">buys ${d.buys.map(k => GOOD_NAME[k]).join(', ')}</text>`);
    [3, 2, 1].forEach((t, r) => {
      const ry = y + 44 + r * 22;
      out.push(`<text x="${x + 9}" y="${ry + 14}" font-family="Inter" font-weight="700" font-size="11" fill="#2B1D12">${ROMAN[t - 1]}</text>`);
      const dl = t === 3 ? `+${d.d3}` : t === 2 ? '+1' : '';
      if (dl) out.push(`<text x="${x + W - 8}" y="${ry + 14}" text-anchor="end" font-family="Inter" font-size="10.5" fill="#A9802F" font-weight="700"><title>Daulat on reaching Tier ${ROMAN[t - 1]}</title>${dl}</text>`);
      for (let s = 0; s < 2; s++) {
        const pi = g.nodes[n][t][s]; const sx = x + 30 + s * 64;
        if (pi === undefined) { out.push(`<rect x="${sx}" y="${ry}" width="59" height="19" rx="4" fill="none" stroke="#B9AD95" stroke-dasharray="3 3"/>`); continue; }
        const P = g.players[pi], F = FACTIONS[P.faction]; const tg = P.tradeGood?.[n];
        out.push(`<g><title>${esc(P.name)} (${P.faction}) · Tier ${ROMAN[t - 1]}${tg ? ' · receives ' + GOOD_NAME[tg] : ''}</title><rect x="${sx}" y="${ry}" width="59" height="19" rx="4" fill="${F.color}" stroke="#2B1D12" stroke-width="1"/>
          <text x="${sx + (tg ? 24 : 29.5)}" y="${ry + 13.5}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="10" fill="${F.fg}">${esc(P.faction)}</text>${tg ? `<circle cx="${sx + 50}" cy="${ry + 9.5}" r="5.5" fill="${GOOD_COLOR[tg]}" stroke="#fff" stroke-width="1.5"/>` : ''}</g>`);
      }
    });
    out.push('</g>');
  }
  out.push('</svg>');
  return out.join('');
}
// ======================= MODALS =======================
function openModal(title, body, actions = [{ label: 'Close' }]) {
  $('#modal-title').textContent = title; $('#modal-body').innerHTML = body;
  const box = $('#modal-actions'); box.innerHTML = '';
  for (const a of actions) {
    const b = document.createElement('button'); b.textContent = a.label; if (a.primary) b.className = 'primary'; if (a.disabled) b.disabled = true; if (a.id) b.id = a.id;
    b.onclick = () => { if (a.onClick) a.onClick(); else closeModal(); }; box.appendChild(b);
  }
  $('#modal').classList.remove('hidden');
  setTimeout(() => ($('#modal-body').querySelector('button,input,select') || box.querySelector('button.primary') || box.querySelector('button'))?.focus(), 30);
}
function closeModal() { document.querySelector('.modal-card')?.classList.remove('wide'); $('#modal').classList.add('hidden'); }
function alertModal(t, b) { openModal(t, `<p>${b}</p>`); }
function optRow({ title, sub, cost, ok, why, btn = 'Choose', data = '', control = '' }) {
  return `<div class="opt ${ok ? '' : 'off'}"><div><div class="t">${title}</div>${sub ? `<div class="breakdown">${sub}</div>` : ''}${!ok && why ? `<div class="why">${esc(why)}</div>` : ''}${control}</div>
    <div>${cost !== undefined ? `<span class="chip">${cost}</span> ` : ''}<button class="primary go" ${data} ${ok ? '' : 'disabled'}>${btn}</button></div></div>`;
}
function bindGo(fn) { document.querySelectorAll('#modal-body .go').forEach(b => b.onclick = () => fn(b)); }

function openMandat(m) {
  const p = g.current(); if (!p || p.bot) return;
  if (m === 'skip') return openModal('Skip this pass?', '<p>You can still use your unused Mandats in later passes.</p>', [{ label: 'Cancel' }, { label: 'Skip', primary: true, onClick: () => doAct({ type: 'skip' }) }]);
  ({ Naung: openNaung, Kerah: openKerah, Taraf: openTaraf, Dagang: openDagang, Gempur: () => openGempur(), Jelajah: openJelajah, Rencana: openRencana, Barter: openBarter })[m]();
}
function openNaung() {
  const p = g.current(); const o = g.naungOptions(p);
  const body = `<p>${esc(MANDATS.Naung)} You gain +1 Daulat. The Jajahan carries Naung upkeep for its next 2 Tadbir. You have <strong>${p.ring} Ringgit</strong>.</p>
    <div class="opts">${o.map(x => optRow({ title: `${esc(x.j)} <span class="muted small">${GOOD_NAME[JAJAHAN[x.j].g]} · Tadbir +${JAJAHAN[x.j].t}${x.nonadj ? ' · by sea (naval unit)' : ''}</span>`, sub: breakdown(x.parts, 'Ringgit'), cost: `${x.cost} R`, ok: x.afford, why: 'Not enough Ringgit', data: `data-j="${esc(x.j)}"`, btn: 'Naung' })).join('') || '<p class="muted">No unowned Jajahan in reach. You reach Jajahan next to your home or your Jajahan, or anywhere with a ready Orang Laut / Kapal Perang.</p>'}</div>`;
  openModal('Naung — vassalize a Jajahan', body, [{ label: 'Cancel' }]);
  bindGo(b => doAct({ type: 'naung', j: b.dataset.j }));
}
function openKerah() {
  const p = g.current(); const o = g.kerahOptions(p);
  const body = `<p>${esc(MANDATS.Kerah)} Fielding your own Unique Laskar: +1 Daulat. Buildings: +2 Daulat; your first Unique Building (Wonder) +4, others +3 (they also need 2 Kain).</p><div class="opts">` +
    (o.map(x => {
      const ctrl = x.kind === 'build' && x.card.kind === 'B' && x.targets.length ? `<label class="small">Build in <select class="tgt">${x.targets.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>` : x.kind === 'laskar' && x.afford ? stationSelect(p, 'post') : '';
      return optRow({ title: `${esc(x.card.name)} <span class="muted small">${TYPE[x.card.kind][0]}${x.card.faction ? ' · ' + x.card.faction : ''}</span>`, sub: breakdown(x.parts, 'Ringgit') + (x.kain ? ' · + 2 Kain' : '') + `<br>${esc(g.cardText(x.card))}`, cost: `${x.cost} R`, ok: x.afford, why: x.why || 'Not enough Ringgit' + (x.kain ? ' or Kain' : ''), data: `data-uid="${x.uid}"`, btn: x.kind === 'laskar' ? 'Field' : 'Build', control: ctrl });
    }).join('') || '<p class="muted">No Laskar or Building cards in hand.</p>') + '</div>';
  openModal('Kerah — field a Laskar or build', body, [{ label: 'Cancel' }]);
  bindGo(b => { const t = b.closest('.opt').querySelector('.tgt'); doAct({ type: 'kerah', uid: +b.dataset.uid, target: t?.value, post: b.closest('.opt').querySelector('.post')?.value || null }); });
}
function openTaraf() {
  const p = g.current(); const t = g.tarafOptions(p);
  const lopts = p.laskar.filter(l => !l.equip).map(l => `<option value="${l.uid}">${esc(l.name)}</option>`).join('');
  let body = `<p>${esc(MANDATS.Taraf)}</p><div class="sect">Attach Equipment</div><div class="opts">` +
    (t.equip.map(x => optRow({ title: esc(x.card.name), sub: breakdown(x.parts, 'Ringgit') + `<br>${esc(g.equipStats(x.card.name).text || '')}`, cost: `${x.cost} R`, ok: x.afford, why: x.why || 'Not enough Ringgit', data: `data-e="${x.uid}"`, btn: 'Attach', control: x.afford ? `<label class="small">On <select class="lk">${lopts}</select></label>` : '' })).join('') || '<p class="muted">No Equipment cards in hand.</p>') +
    `</div><div class="sect">Build an improvement (+1 Daulat)</div><div class="opts">` +
    (t.improve.map(x => optRow({ title: `${esc(x.name)} in ${esc(x.j)}`, sub: breakdown(x.parts, 'Ringgit') + (x.goods ? ` · + ${x.goods} good` : '') + `<br>${esc(TARAF[x.name].text || '')}`, cost: `${x.cost} R`, ok: x.afford, why: 'Not enough Ringgit or goods', data: `data-n="${esc(x.name)}" data-j="${esc(x.j)}"`, btn: 'Build' })).join('') || '<p class="muted">None of your Jajahan can take an improvement (one per Jajahan; Istana Hinggap only on a Dahagi Jajahan).</p>') + '</div>';
  openModal('Taraf — equip or improve', body, [{ label: 'Cancel' }]);
  bindGo(b => { if (b.dataset.e) { const l = b.closest('.opt').querySelector('.lk'); doAct({ type: 'taraf', equip: +b.dataset.e, laskar: l ? +l.value : undefined }); } else doAct({ type: 'taraf', name: b.dataset.n, j: b.dataset.j }); });
}
function openDagang() {
  const p = g.current(); const o = g.dagangOptions(p);
  const gl = arr => arr.length ? arr.map(k => GOOD_NAME[k]).join(' + ') : 'nothing';
  const holders = n => [1, 2, 3].flatMap(t => g.nodes[n][t].map(i => `${g.players[i].faction} ${ROMAN[t - 1]}`)).join(', ') || 'nobody yet';
  const gets = (n, t) => {
    const d = NODES[n]; const give = ' and 1 good of your choice';
    if (t === 1) return 'A foothold: no income yet, but it counts towards the node majority (+1 Daulat at the end of each Zaman) and lets you upgrade later.';
    if (t === 2) return `<strong>+1 Daulat</strong> now; every Tadbir <strong>+1 Ringgit${give}</strong>.`;
    return `<strong>+${d.d3} Daulat</strong> now; every Tadbir <strong>+2 Ringgit${give}${n === 'China' ? ', plus 2 more Ringgit' : ''}</strong>; and the Emporium bonus below.`;
  };
  const body = `<p>Dagang places a Trade Presence in a node, or moves it up one tier. To do it you <strong>sell the node the goods it wants</strong>: those goods are the cost, shown after any discounts. You hold ${goodsChips(p.goods)}</p>
    <p class="small muted">Two players can share each tier. You can hold at most 2 Emporium (Tier III).</p><div class="opts">` + o.map(x => {
    const d = NODES[x.node]; const base = nodeCost(x.node, x.tier);
    const disc = x.parts.slice(1).map(q => `${esc(q[0])} (${esc(q[1])})`).join(', ');
    const sub = `<div><strong>You pay:</strong> ${gl(x.req)}${x.extra ? ` + ${x.extra} Ringgit` : ''}${disc ? ` <span class="minus">— base ${gl(base)}; ${disc}</span>` : ''}</div>
      <div><strong>You get:</strong> ${gets(x.node, x.tier)}</div>
      <div><strong>Emporium bonus:</strong> ${esc(d.ab)} <span class="muted">(+${d.d3} Daulat)</span></div>
      <div class="muted">Buys ${d.buys.map(k => GOOD_NAME[k]).join(', ')} · gives ${nodeGives(x.node).map(k => GOOD_NAME[k]).join(', ')} from Tier II · held by: ${esc(holders(x.node))}</div>`;
    const cur = p.tradeGood?.[x.node];
    const pick = x.tier >= 2 && x.afford ? `<label class="small" style="display:block;margin-top:6px"><strong>Receive each Tadbir:</strong> <select class="tg">${nodeGives(x.node).map(k => `<option value="${k}" ${k === (cur || 'Kain') ? 'selected' : ''}>${GOOD_NAME[k]}</option>`).join('')}</select></label>` : '';
    return optRow({ control: pick, title: `${esc(x.node)}: ${x.tier === 1 ? 'enter at Tier I' : `Tier ${ROMAN[x.tier - 2]} → Tier ${ROMAN[x.tier - 1]}`}`, sub, ok: x.afford, why: x.why, data: `data-n="${esc(x.node)}"`, btn: x.tier === 1 ? 'Enter' : 'Upgrade' });
  }).join('') + '</div>';
  openModal('Dagang — trade', body, [{ label: 'Cancel' }]);
  bindGo(b => doAct({ type: 'dagang', node: b.dataset.n, good: b.closest('.opt').querySelector('.tg')?.value }));
}
function openGempur(preJ) {
  const p = g.current(); const w = g.warOptions(p);
  if (w.noWar) return alertModal('No war this round', 'You accepted a British Resident at Pangkor, so you cannot declare war this round.');
  const ready = p.laskar.filter(l => l.ready && l.cur > 0 && !l.post);
  let body = `<p>${esc(MANDATS.Gempur)} Winning: +2 Daulat (defender −1). Losing: −1 Daulat. Every Laskar that fights is spent until next Tadbir.</p>`;
  if (!ready.length) body += `<p class="error">You have no ready Laskar in your war party${p.laskar.some(l => l.post) ? ' (garrisons can’t attack; redeploy them first)' : ''}.</p>`;
  body += `<div class="sect">Territorial War</div><div class="opts">` + (w.tw.map(x => optRow({ title: `${esc(x.j)} <span class="muted small">held by ${esc(g.players[x.owner].name)}${x.nonadj ? ' · by sea' : ''}</span>`, sub: `${breakdown(x.parts, 'Ringgit')} · up to ${x.max} Laskar`, cost: `${x.cost} R`, ok: x.afford, why: 'Not enough Ringgit', data: `data-k="tw" data-j="${esc(x.j)}"`, btn: 'Plan attack' })).join('') || '<p class="muted">No enemy Jajahan in reach (Territorial War only targets other players’ Jajahan).</p>') + '</div>';
  body += `<div class="sect">Commercial War</div><div class="opts">` + (w.cw.map(x => optRow({ title: `${esc(x.node)} Tier I <span class="muted small">held by ${esc(g.players[x.owner].name)}</span>`, sub: breakdown(x.parts, 'Ringgit'), cost: `${x.cost} R`, ok: x.afford, why: 'Not enough Ringgit', data: `data-k="cw" data-n="${esc(x.node)}" data-o="${x.owner}"`, btn: 'Plan attack' })).join('') || '<p class="muted">No rival Tier I presence to attack in a node you are not in.</p>') + '</div>';
  body += `<div class="sect">Pacify a Dahagi Jajahan</div><div class="opts">` + (w.pacify.map(x => optRow({ title: esc(x.j), sub: '2 Ringgit + 1 good, and spend 1 ready Laskar: remove all Dahagi tokens.', cost: '2 R', ok: true, data: `data-k="pacify" data-j="${esc(x.j)}"`, btn: 'Pacify' })).join('') || '<p class="muted">Nothing to pacify.</p>') + '</div>';
  openModal('Gempur — war', body, [{ label: 'Cancel' }]);
  bindGo(b => b.dataset.k === 'pacify' ? doAct({ type: 'gempur', kind: 'pacify', j: b.dataset.j }) : planBattle({ kind: b.dataset.k, j: b.dataset.j, node: b.dataset.n, owner: b.dataset.o !== undefined ? +b.dataset.o : undefined }));
  if (preJ) { const b = [...document.querySelectorAll('#modal-body .go')].find(x => x.dataset.j === preJ && x.dataset.k === 'tw'); if (b && !b.disabled) planBattle({ kind: 'tw', j: preJ }); }
}
function planBattle(t) {
  const p = g.current(); const ready = p.laskar.filter(l => l.ready && l.cur > 0 && !l.post);
  const max = t.kind === 'cw' ? 3 : JAJAHAN[t.j].max;
  const name = t.kind === 'cw' ? `${t.node} (Tier I of ${g.players[t.owner].name})` : t.j;
  const draw = () => {
    const party = [...document.querySelectorAll('#modal-body .pty:checked')].map(x => +x.value);
    const owner = t.kind === 'cw' ? g.players[t.owner] : g.ownerOf(t.j);
    const can = g.canAnswer(owner, t);
    const st = g.battleSetup(p, t, party, false), st2 = can ? g.battleSetup(p, t, party, true) : null;
    const pr = st.party.length ? Math.round(g.winProb(st, 1000) * 100) : 0, pr2 = st2 && st2.party.length ? Math.round(g.winProb(st2, 1000) * 100) : null;
    $('#bprev').innerHTML = `<p><strong>Attack:</strong> ${st.party.map(l => esc(l.name)).join(', ') || '—'} ${st.modsA.length ? '· modifiers ' + st.modsA.map(m => `${esc(m[0])} +${m[1]}`).join(', ') : ''}</p>
      <p><strong>Defence:</strong> ${st.defenders.length ? 'garrison of ' + st.defenders.map(l => esc(l.name)).join(', ') : 'no garrison'} · ${st.ddef} Defence Dice from the town · walls ${st.walls}${st.breached ? ` <strong>(${st.breached} broken this round)</strong>` : ''}${st.pre ? ` · terrain deals ${st.pre} damage first` : ''}${st.modsD.length ? ' · ' + st.modsD.map(m => `${esc(m[0])} +${m[1]}`).join(', ') : ''}</p>
      ${st2 ? `<p class="small">${esc(owner.name)} may answer with their war party: ${st2.defenders.map(l => esc(l.name)).join(', ')}.</p>` : ''}
      <p class="result ${pr >= 50 ? 'win' : 'lose'}">Chance to win: ${pr}%${pr2 !== null ? ` · ${pr2}% if they answer` : ''}</p>`;
    $('#go-auto').disabled = !st.party.length;
    $('#go-attack').disabled = !st.party.length;
  };
  const body = `<p>Choose up to <strong>${max}</strong> ready war-party Laskar to attack ${esc(name)}. Its garrison defends; with no garrison, the owner may send their war party. Up to 4 rounds: every die showing 5 or 6 is a hit, and both sides strike. Your hits break the walls first, then the defenders’ Morale. Take it by breaking every wall and defender. After Round 4 you may pay to fight on: Round 5 for 2 Ringgit, Round 6 for 2 Ringgit and 1 card.</p>
    <div class="opts">${ready.map((l, i) => `<div class="opt"><label><input type="checkbox" class="pty" value="${l.uid}" ${i < max ? 'checked' : ''}> ${esc(l.name)} <span class="muted small">A ${l.A + (l.equip?.dA || 0)} · D ${l.D + (l.equip?.dD || 0)} · M ${l.cur}${l.naval ? ' · naval' : ''}</span></label></div>`).join('')}</div>
    <div id="bprev" style="margin-top:10px"></div>`;
  openModal(`Attack ${name}`, body, [{ label: 'Back', onClick: () => openGempur() }, { label: 'Auto-resolve', id: 'go-auto', onClick: () => go(true) }, { label: 'Attack!', primary: true, id: 'go-attack', onClick: () => go(false) }]);
  function go(inst) { const party = [...document.querySelectorAll('#modal-body .pty:checked')].map(x => +x.value); autoNext = inst; doAct({ type: 'gempur', kind: t.kind, j: t.j, node: t.node, owner: t.owner, party }); autoNext = false; }
  document.querySelectorAll('#modal-body .pty').forEach(x => x.onchange = () => {
    if (document.querySelectorAll('#modal-body .pty:checked').length > max) x.checked = false; draw();
  });
  draw();
}
function openJelajah() {
  const p = g.current(); const o = g.jelajahOptions(p); const lim = g.event === 9 ? 3 : 2;
  const body = `<p>${esc(MANDATS.Jelajah)} ${lim === 3 ? '(Pirate Era: up to 3.)' : ''} Pick cards, then confirm. You have ${p.ring} Ringgit.</p><div class="opts">` +
    o.map(x => `<div class="opt ${x.afford ? '' : 'off'}"><label><input type="checkbox" class="jp" value="${x.uid}" ${x.afford ? '' : 'disabled'}> <span><span class="t">${esc(x.card.name)}</span> <span class="muted small">${TYPE[x.card.kind][0]}</span><br><span class="breakdown">${x.parts ? breakdown(x.parts, 'Ringgit') : ''}${x.kain ? ' · + 2 Kain' : ''}</span>${!x.afford && x.why ? `<br><span class="why">${esc(x.why)}</span>` : ''}</span></label>
      ${x.targets?.length > 1 && x.card.kind === 'B' ? `<label class="small">in <select class="jt" data-uid="${x.uid}">${x.targets.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>` : x.card.kind === 'L' && x.afford ? `${stationSelect(p, 'jpost', x.uid)}<span class="chip">${x.cost} R</span>` : `<span class="chip">${x.cost ?? '—'} R</span>`}</div>`).join('') + '</div>';
  openModal('Jelajah — take from the Alam', body, [{ label: 'Cancel' }, { label: 'Take selected', primary: true, onClick: () => {
    const picks = [...document.querySelectorAll('#modal-body .jp:checked')].slice(0, lim).map(x => ({ uid: +x.value, target: document.querySelector(`#modal-body .jt[data-uid="${x.value}"]`)?.value, post: document.querySelector(`#modal-body .jpost[data-uid="${x.value}"]`)?.value || null }));
    if (!picks.length) return; doAct({ type: 'jelajah', picks });
  } }]);
  document.querySelectorAll('#modal-body .jp').forEach(x => x.onchange = () => { if (document.querySelectorAll('#modal-body .jp:checked').length > lim) x.checked = false; });
}
function openRencana() {
  openModal('Rencana — draw and plan', `<p>${esc(MANDATS.Rencana)} You will see your new cards, then choose which to put into the Alam (the shared market).</p>`, [{ label: 'Cancel' }, { label: 'Draw', primary: true, onClick: () => doAct({ type: 'rencana' }) }]);
}
function openRencanaPlace() {
  const p = g.current(); const n = g.pending.n; const drawn = new Set(g.pending.drawn);
  const body = `<p>Choose <strong>${n}</strong> card${n > 1 ? 's' : ''} to put into the Alam. New cards are marked ★.</p><div class="cards">${p.hand.map(c => cardHTML(c, 'pick').replace('<span>' + esc(c.name), (drawn.has(c.uid) ? '<span>★ ' : '<span>') + esc(c.name))).join('')}</div>`;
  openModal('Rencana — place cards in the Alam', body, [{ label: 'Place', primary: true, id: 'rp', disabled: true, onClick: () => {
    const uids = [...document.querySelectorAll('#modal-body .card.on')].map(x => +x.dataset.uid); doAct({ type: 'rencanaPlace', uids });
  } }]);
  document.querySelectorAll('#modal-body .card.pick').forEach(c => {
    c.tabIndex = 0; c.setAttribute('role', 'checkbox');
    const toggle = () => { const on = document.querySelectorAll('#modal-body .card.on').length; if (!c.classList.contains('on') && on >= n) return; c.classList.toggle('on'); c.setAttribute('aria-checked', c.classList.contains('on')); $('#rp').disabled = document.querySelectorAll('#modal-body .card.on').length !== n; };
    c.onclick = toggle; c.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } };
  });
}
function openBarter() {
  const p = g.current(); const b = g.barterInfo(p);
  if (!b?.ok) return alertModal('Barter unavailable', esc(b?.why || 'Already used this round.'));
  const sel3 = i => `<select class="bb" aria-label="Buy ${i}"><option value="">—</option>${GOODS.map(k => `<option value="${k}">${GOOD_NAME[k]}</option>`).join('')}</select>`;
  const sw = i => `<div class="opt"><span>Swap ${i}: give <select class="sg1"><option value="">—</option>${GOODS.map(k => `<option value="${k}">${GOOD_NAME[k]}</option>`).join('')}</select> + <select class="sg2"><option value="">—</option>${GOODS.map(k => `<option value="${k}">${GOOD_NAME[k]}</option>`).join('')}</select> → get <select class="sg3"><option value="">—</option>${GOODS.map(k => `<option value="${k}">${GOOD_NAME[k]}</option>`).join('')}</select></span></div>`;
  const body = `<p>At your Entrepot: buy up to 3 goods for <strong>${b.cost} Ringgit</strong> each${b.firstFree ? ' (the first is free — Portuguese Cartaz)' : ''}, and/or swap 2 goods for 1 (up to twice). You have ${p.ring} Ringgit and ${goodsChips(p.goods)}</p>
    <p class="breakdown">${breakdown(b.parts, 'Ringgit')}</p><div class="opts"><div class="opt"><span>Buy: ${sel3(1)} ${sel3(2)} ${sel3(3)}</span></div>${sw(1)}${sw(2)}</div>`;
  openModal('Barter', body, [{ label: 'Cancel' }, { label: 'Barter', primary: true, onClick: () => {
    const buy = [...document.querySelectorAll('#modal-body .bb')].map(x => x.value).filter(Boolean);
    const swap = [...document.querySelectorAll('#modal-body .opt')].slice(1).map(o => ({ give: [o.querySelector('.sg1').value, o.querySelector('.sg2').value].filter(Boolean), get: o.querySelector('.sg3').value })).filter(s => s.give.length === 2 && s.get);
    doAct({ type: 'barter', buy, swap });
  } }]);
}
function openOrangLaut() {
  const p = g.current(); const from = Object.entries(p.trade).filter(([, t]) => t === 1).map(([n]) => n);
  const to = Object.keys(NODES).filter(n => !p.trade[n] && g.nodes[n][1].length < 2 && g.round >= NODES[n].open);
  openModal('Orang Laut', `<p>Pay 1 good to move one of your Tier I Trade Presences to another node. This doesn't use a Mandat.</p>
    <p>From <select id="ol-f">${from.map(n => `<option>${n}</option>`).join('')}</select> to <select id="ol-t">${to.map(n => `<option>${n}</option>`).join('')}</select></p>`,
  [{ label: 'Cancel' }, { label: 'Move', primary: true, onClick: () => doAct({ type: 'orangLaut', from: $('#ol-f').value, to: $('#ol-t').value }) }]);
}
function stationSelect(p, cls, uid) {
  const spots = p.jaj.filter(j => g.garrison(p, j).length < 2);
  if (!g.opts.posts || !spots.length) return '';
  return `<label class="small">Station <select class="${cls}"${uid !== undefined ? ` data-uid="${uid}"` : ''}><option value="">War party</option>${spots.map(j => `<option value="${esc(j)}">Garrison: ${esc(j)}</option>`).join('')}</select></label>`;
}
function openDeploy() {
  const p = g.current(); if (!p || p.bot) return;
  const opts = cur => `<option value="">War party</option>` + p.jaj.map(j => `<option value="${esc(j)}" ${cur === j ? 'selected' : ''}>Garrison: ${esc(j)}</option>`).join('');
  const body = `<p>Station each Laskar as a garrison (at most 2 per Jajahan) or in your war party. A garrison defends only its Jajahan and never attacks; the war party attacks, and can answer an attack on an ungarrisoned Jajahan. You can redeploy once per round; it does not use a Mandat.</p>
    <div class="opts">${p.laskar.map(l => `<div class="opt"><span><span class="t">${esc(l.name)}</span> <span class="muted small">A ${l.A + (l.equip?.dA || 0)} · D ${l.D + (l.equip?.dD || 0)} · M ${l.cur}${l.ready ? '' : ' · spent'}</span></span><select class="dp" data-uid="${l.uid}" aria-label="Station for ${esc(l.name)}">${opts(l.post)}</select></div>`).join('')}</div><p class="error" id="dp-err"></p>`;
  openModal('Garrisons and war party', body, [{ label: 'Cancel' }, { label: 'Redeploy', primary: true, onClick: () => {
    const moves = [...document.querySelectorAll('#modal-body .dp')].map(x => ({ uid: +x.dataset.uid, post: x.value || null }));
    const r = g.act({ type: 'deploy', moves }); if (!r.ok) { $('#dp-err').textContent = r.msg; return; } closeModal(); tick();
  } }]);
}
function showDecision(d) {
  const p = g.players[d.player];
  if (humans().length > 1) lastHuman = p.idx;
  const extra = d.odds ? `<p class="small">Attacker’s chance to win: <strong>${Math.round(d.odds.yes * 100)}%</strong> if you send the war party, <strong>${Math.round(d.odds.no * 100)}%</strong> if you don’t.</p>` : '';
  openModal(`${p.name}: a choice`, `<p>${esc(d.text)}</p>${extra}`, d.options.map(([v, l]) => ({ label: l, primary: true, onClick: () => { closeModal(); const mid = g.phase === 'mandat'; const next = () => (!mid && g.phase === 'mandat' ? afterRoundStart() : tick()); const r = g.resolveDecision(v); if (r?.battle) return showBattle(r.battle, next); next(); } })));
}
function showHandoff(p) {
  render();
  openModal(`Pass to ${p.name}`, `<p>It is <strong>${esc(p.name)}</strong>’s turn (${p.faction}). Hand the device over; the hand stays hidden until they continue.</p>`,
    [{ label: `I’m ${p.name} — continue`, primary: true, onClick: () => { revealed = p.idx; lastHuman = p.idx; closeModal(); tick(); } }]);
}
function showBattle(b, then, instant = autoPref()) {
  if (b.res.hits) return showBattleScene(g, b, { instant }, () => { render(); then(); });
  const a = g.players[b.attacker], d = g.players[b.defender]; const r = b.res;
  const dice = (arr, cls) => `<div class="dice">${arr.map(x => `<span class="die ${cls}">${x}</span>`).join('')}</div>`;
  const body = `<p><strong>${esc(a.name)}</strong> (${b.st.party.map(esc).join(', ')}) attacks <strong>${esc(b.target)}</strong>, defended by ${b.st.defenders.map(esc).join(', ') || 'the garrison only'} · ${b.st.ddef} garrison dice · walls ${b.st.walls}.</p>
    ${b.st.modsA.length ? `<p class="small">Attack modifiers: ${b.st.modsA.map(m => `${esc(m[0])} +${m[1]}`).join(', ')}</p>` : ''}${b.st.modsD.length ? `<p class="small">Defence modifiers: ${b.st.modsD.map(m => `${esc(m[0])} +${m[1]}`).join(', ')}</p>` : ''}
    ${b.st.pre ? `<p class="small">Terrain deals ${b.st.pre} damage to the attacker before the battle.</p>` : ''}
    <div class="brow"><strong>Round</strong><strong>Attacker</strong><strong>Defender</strong></div>
    ${r.rounds.map(x => `<div class="brow"><div>${x.r}<div class="small muted">${esc(x.out)}</div></div><div>${dice(x.ra, 'a')}<div class="small">Total ${x.ta} · left ${x.aLeft}</div></div><div>${dice(x.rd, 'd')}<div class="small">Total ${x.td} · left ${x.dLeft}</div></div></div>`).join('')}
    <p class="result ${r.win ? 'win' : 'lose'}">${r.win ? `${esc(a.name)} wins! +2 Daulat` : `${esc(d.name)} holds! ${esc(a.name)} −1 Daulat`}</p>
    <p class="small muted">Morale (and walls) left: attacker ${r.am}, defender ${r.dm}. Laskar with no Morale left are discarded.</p>`;
  openModal('Battle report', body, [{ label: 'Continue', primary: true, onClick: () => { closeModal(); then(); } }]);
}
function showIncome(p) {
  const inc = g.income(p), up = g.upkeep(p);
  const rows = inc.parts.map(([w, n, u]) => `<tr><td>${esc(w)}</td><td>+${n} ${u === 'R' ? 'Ringgit' : GOOD_NAME[u]}</td></tr>`).join('');
  const urows = up.parts.map(([w, n, u]) => `<tr><td>${esc(w)}</td><td>−${n} ${u === 'R' ? 'Ringgit' : 'good'}</td></tr>`).join('');
  openModal(`${p.name}: next Tadbir`, `<p>Tadbir happens at the start of every round: collect income from your mat’s tracks, refresh Laskar, then pay upkeep.</p>
    <table><tbody>${rows}</tbody></table>${urows ? `<div class="sect">Upkeep</div><table><tbody>${urows}</tbody></table>` : '<p class="muted">No upkeep due.</p>'}
    <p class="small muted">Goods above ${g.storageCap(p)} of a kind are lost after Tadbir.</p>`);
}
function showRoundStart() {
  render();
  const E = EVENTS[g.event]; const hs = humans();
  let t = '';
  if (tadbirReport && hs.length) {
    t = '<div class="sect">Tadbir</div>' + hs.map(p => {
      const r = tadbirReport[p.idx];
      return `<p><strong>${esc(p.name)}</strong>: +${r.inc.ring} Ringgit${GOODS.filter(k => r.inc.goods[k]).map(k => `, +${r.inc.goods[k]} ${GOOD_NAME[k]}`).join('')}${r.up.ring || r.up.goods ? `; upkeep −${r.up.ring} Ringgit${r.up.goods ? `, −${r.up.goods} good` : ''}` : ''}. <span class="muted small">Now ${p.ring} Ringgit.</span></p>`;
    }).join('');
  }
  const z = g.zaman(); const newZ = (g.round - 1) % 4 === 0;
  const body = `${newZ ? `<p><strong>Zaman ${ROMAN[z - 1]} begins.</strong> Market demand: ${g.demand[z].map(k => GOOD_NAME[k]).join(' and ')} — deliver sets of 3 at the end of Round ${z * 4}.</p>` : ''}
    <div class="sect">Event: ${esc(E.ms)}</div><p class="muted small">${esc(E.en)} · ${esc(E.yr)} · lasts: ${esc(E.lasts)}${E.star ? ' · ★ faction-specific' : ''}</p><p>${esc(E.text)}</p>${t}
    <p class="small muted">Then 3 Mandat passes, starting with ${esc(g.players[g.passOrder(0)[0]].name)}; the start shifts left each pass.</p>`;
  if (!hs.length) { later(tick, 300); return; }
  openModal(`Round ${g.round} of 12`, body, [{ label: 'Begin', primary: true, onClick: () => { closeModal(); tick(); } }]);
}
function showRoundEnd() {
  const r = g.round; const zEnd = r % 4 === 0;
  const lines = g.log.filter(l => l.round === r && (l.cls === 'zaman' || l.cls === 'good')).slice(-8);
  const body = `<p>Round ${r} is over. One card is added to the Alam and the first player moves left.</p>${zEnd ? `<div class="sect">End of Zaman ${ROMAN[g.zaman() - 1]}</div><p>Market demand is scored, node majorities award Daulat and Zaman events expire.</p>` : ''}
    <table><tbody>${[...g.players].sort((a, b) => b.daulat - a.daulat).map(p => `<tr><td>${esc(p.name)}</td><td><strong>${p.daulat}</strong> Daulat</td></tr>`).join('')}</tbody></table>
    ${lines.length ? `<div class="sect">Highlights</div><ul>${lines.map(l => `<li>${esc(l.text)}</li>`).join('')}</ul>` : ''}`;
  const go = () => { closeModal(); g.startRound(); afterRoundStart(); };
  if (!humans().length) { later(go, 300); return; }
  render();
  openModal(`End of round ${r}`, body, [{ label: `Start round ${r + 1}`, primary: true, onClick: go }]);
}
function showGameOver() {
  render();
  const cats = ['Naung', 'War', 'Building', 'Unique Building', 'Unique Laskar', 'Taraf', 'Trade', 'Market demand', 'Node majority', 'Emporium', 'Endgame', 'Treasury', 'Event', 'Starting seat', 'Lost battle', 'Dahagi loss'];
  const ps = [...g.players].sort((a, b) => b.daulat - a.daulat);
  const body = `<p class="result win">${g.winner.map(i => esc(g.players[i].name)).join(' & ')} win${g.winner.length > 1 ? '' : 's'}!</p>
    <table><thead><tr><th>Source</th>${ps.map(p => `<th>${esc(p.faction)}</th>`).join('')}</tr></thead><tbody>
    ${cats.filter(c => ps.some(p => p.src[c])).map(c => `<tr><td>${c}</td>${ps.map(p => `<td>${p.src[c] || ''}</td>`).join('')}</tr>`).join('')}
    <tr><td><strong>Total</strong></td>${ps.map(p => `<td><strong>${p.daulat}</strong></td>`).join('')}</tr></tbody></table>`;
  openModal('Game over', body, [{ label: 'Close' }, { label: 'New game', primary: true, onClick: () => location.reload() }]);
}

// ======================= RULES & TUTORIAL =======================
const RULES = `<div class="rules">
<p><strong>Goal.</strong> Have the most <strong>Daulat</strong> (prestige) after Round 12. The game has 3 Zaman (eras) of 4 rounds each.</p>
<h3>Each round</h3><ol>
<li><strong>Event</strong> — a historical event from the current Zaman takes effect. Round 1 is always the Fall of Melaka; Round 12 is always Pangkor.</li>
<li><strong>Tadbir</strong> (automatic) — collect Ringgit (every Tanah Air earns 4 at home) and goods from your income tracks (home, Jajahan, buildings, trade), refresh your Laskar, then pay upkeep: 1 Ringgit per Laskar beyond 3, Naung upkeep, and Dahagi costs. Goods over your storage limit (4 each; 6 with a Gudang Senjata) are lost.</li>
<li><strong>Three Mandat passes</strong> — in each pass every player chooses one Mandat (or skips). Each Mandat can be used once per round. The starting player shifts one seat left each pass.</li>
<li><strong>End</strong> — add a card to the Alam; the first player moves left. After Rounds 4, 8 and 12 the Zaman ends: deliver demanded goods (every 3 = 1 Daulat, most delivered +2), node majorities score +1.</li></ol>
<h3>The Mandats</h3><ul>${MANDAT_ORDER.map(m => `<li><strong>${m}</strong>: ${esc(MANDATS[m])}</li>`).join('')}</ul>
<h3>Jajahan</h3><p>Unowned Jajahan can only be taken by <strong>Naung</strong> (pay Ringgit, +1 Daulat). You reach a Jajahan next to your home or your Jajahan (solid lines are land borders, dashed lines are sea links), or anywhere if you have a ready Orang Laut or Kapal Perang. Another player’s Jajahan can only be taken by <strong>Territorial War</strong>; the defender always gets +1 garrison die plus the walls.</p>
<h3>Dahagi (unrest)</h3><p>A Jajahan with Dahagi tokens produces nothing. At Tadbir pay 2 Ringgit (and 1 good at 2 tokens) to remove one; if you can’t pay it gains one. At 3 tokens you lose it, 2 Daulat and 2 goods. Gempur can pacify it outright.</p>
<h3>Trade</h3><p>Dagang places or upgrades a Trade Presence in a node. Tier I costs nothing extra but gives nothing; Tier II gives +1 Daulat plus income and a good of your choice; Tier III (Emporium) gives more Daulat and a special bonus. An <strong>Entrepot</strong> (your Entry Port plus 1 other Jajahan; the Feringgi need 1 Jajahan) lets you Barter goods for Ringgit.</p>
<h3>Garrisons and the war party</h3><p>When you field a Laskar, station it as a <strong>garrison</strong> in one of your Jajahan (at most 2 each) or keep it in your <strong>war party</strong>. Only the war party attacks. A garrison defends only its own Jajahan. If an ungarrisoned Jajahan or Tier I Trade Presence is attacked, you may send ready war-party Laskar (up to the Max) to defend it; they are spent for the round. Once per round, on your turn, you may redeploy for free. A garrison is lost with its Jajahan.</p>
<h3>Battle</h3><p>Up to 4 rounds. Each round both sides roll: every die showing 5 or 6 is a hit, and both sides strike at once. The attacker’s hits break walls first, then take Morale from the defending Laskar (front unit first); the defender’s hits take Morale from the attackers. A Laskar at 0 Morale is discarded. The attacker wins only by breaking every wall and every defender. After Round 4 the attacker may pay to fight on: Round 5 costs 2 Ringgit, Round 6 costs 2 Ringgit and 1 card from hand. If the attacker breaks every wall but not the defenders, it is an honourable repulse: no Daulat lost. Broken walls stay down until the next Tadbir, but the defender may repair them at once for 1 Ringgit each. Modifiers are capped at ±2 dice, and no side rolls more than 8.</p><p class="small muted" style="margin-top:14px">© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved. Rules, text, art and code may not be copied, published or sold without permission.</p>
<h3>Scoring Daulat</h3><p>Naung +1 · building +2 · Wonder +4 (later Unique Buildings +3) · own Unique Laskar +1 · Taraf +1 · Trade Tier II +1, Emporium +2/+3 · win a war +2 (lose −1) · market demand · node majority · some Jajahan give endgame points · at the end, every 4 goods left = 1 Daulat, and 20 / 40 / 60 Ringgit left = 1 / 2 / 3 Daulat.</p>
<p class="muted small">This digital edition simplifies a few rules: unique card abilities are mostly converted to stat bonuses, upkeep is paid automatically, and an attacker can’t retreat in the middle of a battle (extending to Rounds 5 and 6 works as in the rulebook).</p></div>`;
const INTRO_STEPS = [
  ['#map', 'The map', 'This is the Golden Chersonese: the Malay Peninsula and Sumatra. Squares are the factions’ homes, circles are Jajahan (territories). Click any of them for details. The coloured dot shows its trade good.'],
  ['#tracker', 'Turn sequence', 'Every round runs Event → Tadbir (automatic income and upkeep) → three Mandat passes → end of round. The tracker shows where you are. 12 rounds in 3 Zaman.'],
  ['#player-panel', 'Your treasury', 'Ringgit is money, goods pay for trade, and Daulat is prestige — the most Daulat after Round 12 wins. “Breakdown” shows exactly where your next income comes from.'],
  ['#mandats', 'Mandats', 'On your turn pick one Mandat. Each can be used once per round, and you get three passes. Every option shows its cost and why it is discounted.'],
  ['#bonuses', 'Bonuses & reminders', 'Active events, your faction powers (and whether you’ve used them this round), discounts you haven’t used yet, Emporium bonuses, storage warnings and upkeep due.'],
  ['.map-tools', 'More information', 'These buttons on the map open your hand and army, the trade nodes, the Alam card market, the players, the current event and the full log. Press it again (or ×) to close.'],
  ['#hint', 'Your first move', 'A good opening: use Naung on a cheap Jajahan next to your home (outlined in green on the map), and Dagang to start trading. Tips appear here every turn. Turn tips off with “Tips” at the top.'],
];
let coachSteps = [], coachI = 0;
function startCoach(steps) { coachSteps = steps; coachI = 0; showCoach(); }
function showCoach() {
  document.querySelectorAll('.coach-target').forEach(e => e.classList.remove('coach-target'));
  if (coachI >= coachSteps.length) { $('#coach').classList.add('hidden'); return; }
  const [sel_, title, text] = coachSteps[coachI];
  document.querySelector(sel_)?.classList.add('coach-target');
  document.querySelector(sel_)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  $('#coach-step').textContent = `Tip ${coachI + 1} of ${coachSteps.length}`;
  $('#coach-title').textContent = title; $('#coach-text').textContent = text;
  $('#coach-next').textContent = coachI === coachSteps.length - 1 ? 'Got it' : 'Next';
  $('#coach').classList.remove('hidden');
}
$('#coach-next').onclick = () => { coachI++; showCoach(); };
$('#coach-skip').onclick = () => { coachI = coachSteps.length; showCoach(); tips = false; render(); };

// ======================= WIRING =======================
$('#num-players').onchange = renderSeats;
$('#btn-start').onclick = () => {
  const s = readSeats(); if (typeof s === 'string') { $('#setup-error').textContent = s; return; }
  tips = $('#opt-tutorial').checked; showStances = $('#opt-stances').checked; tutorialMode = false; startGame(s);
};
$('#btn-tutorial-game').onclick = () => { tips = true; tutorialMode = true; showStances = true; startGame([{ faction: 'Kedah', name: 'You', bot: false }, { faction: 'Feringgi', name: 'Feringgi (AI)', bot: true, ai: { diff: 'easy', stance: 'merchant' } }], 1511); };
$('#btn-rules').onclick = $('#btn-rules2').onclick = () => openModal('How to play', RULES);
$('#btn-new').onclick = () => openModal('Start a new game?', '<p>The current game will be lost.</p>', [{ label: 'Cancel' }, { label: 'New game', primary: true, onClick: () => location.reload() }]);
$('#btn-help').onclick = () => { tips = true; render(); startCoach(INTRO_STEPS); };
// Map buttons open the information drawer; pressing the open one again, the ×, or Escape closes it.
function setDrawer(open) { drawerOpen = open; $('#drawer').classList.toggle('hidden', !open); renderTab(); }
document.querySelectorAll('.map-tools button').forEach(b => b.onclick = () => { if (drawerOpen && tab === b.dataset.tab) return setDrawer(false); tab = b.dataset.tab; setDrawer(true); });
$('#drawer-close').onclick = () => setDrawer(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawerOpen && $('#modal').classList.contains('hidden')) setDrawer(false); });
$('#map').addEventListener('click', e => { const n = e.target.closest('.prov')?.dataset.n || e.target.closest('.rg')?.dataset.n; if (n) showInfo(n); });
$('#map').addEventListener('pointerover', e => { const g2 = e.target.closest('.prov'); if (g2 && g2.parentNode && g2.parentNode.lastChild !== g2) g2.parentNode.appendChild(g2); });
$('#map').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.prov')) { e.preventDefault(); showInfo(e.target.closest('.prov').dataset.n); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').classList.contains('hidden') && $('#modal-actions').textContent.match(/Cancel|Close/)) closeModal(); });
renderSeats();
mountIntro($('#intro'));
function soundLabel() {
  const on = sound.isOn();
  $('#btn-sound').textContent = on ? '♪ Sound on' : '♪ Sound off'; $('#btn-sound').setAttribute('aria-pressed', on);
  $('#btn-sound2').textContent = on ? '♪ On' : '♪ Off'; $('#btn-sound2').setAttribute('aria-pressed', on);
}
sound.setMode('menu');
$('#btn-sound').onclick = $('#btn-sound2').onclick = e => { e.stopPropagation(); sound.toggle(); soundLabel(); };
sound.armAutostart(soundLabel);
