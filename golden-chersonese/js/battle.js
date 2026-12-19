// Battle scene: a map of the attack, a running narration, rolling dice and an auto-resolve.
import { FACTIONS, JAJAHAN, HOMES } from './data.js';
import { GEO, TRADE_GEO } from './geo.js';
import * as sound from './audio.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ADJ = { Acheh: 'Acehnese', Siak: 'Siak', Kedah: 'Kedahan', Feringgi: 'Feringgi', Johore: 'Johorean', Ligor: 'Ligorian' };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const s = n => (n === 1 ? '' : 's');
const list = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const pick = (arr, k) => arr[Math.abs(k) % arr.length];

function face(v, cls) { return `<span class="bd ${cls}" data-v="${v}">${[...Array(9)].map((_, i) => `<i${PIPS[v].includes(i) ? ' class="on"' : ''}></i>`).join('')}</span>`; }
function setFace(el, v) { el.dataset.v = v; [...el.children].forEach((c, i) => c.classList.toggle('on', PIPS[v].includes(i))); }

// ---------- the map ----------
function regionOwner(g, k) {
  if (HOMES[k]) return g.has(HOMES[k].faction) ? HOMES[k].faction : null;
  const o = g.ownerOf(k); return o ? o.faction : null;
}
function source(g, att, j) {
  const mine = [FACTIONS[att.faction].home, ...att.jaj].filter(k => k !== j && GEO.pos[k]);
  const adj = g.neighbours(j).find(n => n !== j && mine.includes(n));
  if (adj) return adj;
  const [tx, ty] = GEO.pos[j];
  return mine.sort((a, b) => Math.hypot(GEO.pos[a][0] - tx, GEO.pos[a][1] - ty) - Math.hypot(GEO.pos[b][0] - tx, GEO.pos[b][1] - ty))[0];
}
function box(points, W, H, pad) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  let x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const ar = 4 / 3; let w = x1 - x0, h = y1 - y0;
  if (w / h < ar) { const nw = h * ar; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y0 -= (nh - h) / 2; h = nh; }
  x0 = Math.max(0, Math.min(W - w, x0)); y0 = Math.max(0, Math.min(H - h, y0));
  return [x0, y0, Math.min(w, W), Math.min(h, H)];
}
function arrow(a, b, color, k) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, bend = Math.min(70, L * 0.22);
  const ex = b[0] - dx / L * 26, ey = b[1] - dy / L * 26;
  return `<path class="b-arrow" d="M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2 - dy / L * bend} ${(a[1] + b[1]) / 2 + dx / L * bend} ${ex} ${ey}" stroke="${color}" stroke-width="${7 * k}" fill="none" stroke-linecap="round" marker-end="url(#b-head)"/>`;
}
function landMap(g, b, att, def) {
  const j = b.j, from = source(g, att, j); const T = GEO.pos[j], F = GEO.pos[from] || T;
  const [x, y, w, h] = box([T, F], GEO.w, GEO.h, 150); const k = w / 460;
  const regs = Object.entries(GEO.regions).map(([n, d]) => {
    let f = regionOwner(g, n); if (n === j) f = def.faction;
    const col = f ? FACTIONS[f].color : JAJAHAN[n] && g.inPlay.has(n) ? '#F5EDD8' : '#D9CFBB';
    return `<path d="${d}" fill="${col}" fill-opacity="${f ? .55 : 1}" stroke="#6B4A2B" stroke-width="${1.1 * k}" ${n === j ? 'id="b-target"' : ''}/>`;
  }).join('');
  const em = (f, p, sz) => `<image href="img/emblems/${f}.png" x="${p[0] - sz / 2}" y="${p[1] - sz * .6}" width="${sz}" height="${sz * 1.2}"/>`;
  const label = (t, p, sz) => `<text x="${p[0]}" y="${p[1] + sz * 2.2}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="${sz}" fill="#2B1D12" paint-order="stroke" stroke="#F4ECDB" stroke-width="${sz / 3}">${esc(t)}</text>`;
  return `<svg viewBox="${x} ${y} ${w} ${h}" class="b-map" role="img" aria-label="Map: ${esc(att.faction)} attacks ${esc(j)} from ${esc(from)}">
    <defs><marker id="b-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="${FACTIONS[att.faction].color}"/></marker></defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#CFDCE0"/>
    <path d="${GEO.neutral}" fill="#E6DCC4" stroke="#8C7A5E" stroke-width="${k}"/>${regs}
    <circle class="b-ring" cx="${T[0]}" cy="${T[1]}" r="${34 * k}" fill="none" stroke="#8A2C22" stroke-width="${3 * k}"/>
    ${arrow(F, T, FACTIONS[att.faction].color, k)}
    ${em(att.faction, F, 34 * k)}<g id="b-tem">${em(def.faction, T, 40 * k)}</g>
    ${label(JAJAHAN[from] ? from : FACTIONS[att.faction].homeName, F, 13 * k)}${label(j, T, 15 * k)}
  </svg>`;
}
function tradeMap(b, att, def) {
  const P = TRADE_GEO.ports[b.node], H = TRADE_GEO.hub; const [x, y, w, h] = box([P, H], TRADE_GEO.w, TRADE_GEO.h, 120); const k = w / 460;
  return `<svg viewBox="${x} ${y} ${w} ${h}" class="b-map" role="img" aria-label="Map: ${esc(att.faction)} attacks ${esc(def.faction)}'s trading post at ${esc(b.node)}">
    <defs><marker id="b-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="${FACTIONS[att.faction].color}"/></marker></defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#CFDCE0"/><path d="${TRADE_GEO.land}" fill="#E6DCC4" stroke="#8C7A5E" stroke-width="${k}"/>
    <circle class="b-ring" cx="${P[0]}" cy="${P[1]}" r="${26 * k}" fill="none" stroke="#8A2C22" stroke-width="${3 * k}"/>
    ${arrow(H, P, FACTIONS[att.faction].color, k)}
    <image href="img/emblems/${att.faction}.png" x="${H[0] - 15 * k}" y="${H[1] - 20 * k}" width="${30 * k}" height="${36 * k}"/>
    <g id="b-tem"><image href="img/emblems/${def.faction}.png" x="${P[0] - 18 * k}" y="${P[1] - 24 * k}" width="${36 * k}" height="${43 * k}"/></g>
    <text x="${P[0]}" y="${P[1] + 34 * k}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="${15 * k}" fill="#2B1D12" paint-order="stroke" stroke="#F4ECDB" stroke-width="${5 * k}">${esc(b.node)}</text>
  </svg>`;
}

// ---------- the script ----------
function intro(b, A, D, att, def) {
  const st = b.st, r = b.res, aU = list(r.start.a.map(u => u.n)), dU = list(r.start.d.map(u => u.n));
  const out = [];
  if (b.kind === 'cw') out.push(`${A} ships carrying ${aU} fall upon ${D} trading post at ${esc(b.node)}.`);
  else out.push(`The ${A} war party — ${aU} — ${st.nonadj ? 'crosses the strait and lands near' : 'marches on'} ${esc(b.j)}.`);
  if (st.answered) out.push(def.name === 'You' ? `You rush your war party to the defence: ${dU} arrive before the assault.` : `${esc(def.name)} rushes its war party to the defence: ${dU} arrive before the assault.`);
  else if (r.start.d.length) out.push(`Behind ${st.walls} wall${s(st.walls)}, the garrison of ${dU} stands ready.`);
  else out.push(`There is no garrison. Only ${st.walls} wall${s(st.walls)} and the townsfolk (${st.ddef} Defence ${st.ddef === 1 ? 'Die' : 'Dice'}) stand in the way.`);
  if (st.pre) out.push(`The terrain bleeds the attackers on the way in: ${esc(st.party[0])} loses ${st.pre} Morale.`);
  const m = [...st.modsA.map(x => `${x[0]} (attacker +${x[1]})`), ...st.modsD.map(x => `${x[0]} (defender +${x[1]})`)];
  if (m.length) out.push(`<span class="b-mods">Advantages: ${esc(m.join(', '))}.</span>`);
  return out;
}
function changes(prev, cur) {
  const gone = prev.length - cur.length, out = [];
  prev.forEach((u, i) => { if (i < gone) out.push(`${esc(u.n)} is cut down`); else if (cur[i - gone].c < u.c) out.push(`${esc(u.n)} reels (${cur[i - gone].c} Morale left)`); });
  return out;
}
function roundLine(b, i) {
  const r = b.res, R = r.rounds[i], P = i ? r.rounds[i - 1] : { aU: r.start.a, dU: r.start.d, walls: r.start.walls };
  const seed = i * 7 + (b.target || '').length;
  const wl = P.walls - R.walls, dc = changes(P.dU, R.dU), ac = changes(P.aU, R.aU);
  let a;
  if (!R.ta) a = pick(['The assault breaks against the defences without a single hit.', 'Shot and arrows fly wide; the attackers land nothing.', 'The charge falters before it reaches the line.'], seed);
  else {
    const bits = []; if (wl) bits.push(R.walls ? `${wl} wall${s(wl)} come${wl === 1 ? 's' : ''} down` : `the last wall${wl > 1 ? 's give' : ' gives'} way`); bits.push(...dc);
    a = `${R.ta} hit${s(R.ta)}: ${list(bits) || 'they glance off'}.`;
  }
  let d;
  if (!R.td) d = pick(['The defenders’ answer goes astray.', 'The return fire misses its mark.', 'The defenders cannot find a target.'], seed + 3);
  else d = `The defenders answer with ${R.td} hit${s(R.td)}: ${list(ac) || 'no harm done'}.`;
  return `<strong>Round ${R.r}.</strong> ${a[0].toUpperCase() + a.slice(1)} ${d}`;
}
function ending(b, A, att) {
  const r = b.res, name = b.kind === 'cw' ? `the post at ${esc(b.node)}` : esc(b.j);
  if (r.win) return `<strong>${name[0].toUpperCase() + name.slice(1)} falls.</strong> ${esc(att.name)} raise${att.name === 'You' ? '' : 's'} the ${A} banner (+2 Daulat; defender −1).`;
  const alive = r.rounds.length ? r.rounds[r.rounds.length - 1].aU.length : r.start.a.length;
  const out = alive ? `${r.rounds.length} rounds pass and ${name} still stands.` : 'The attackers are broken.';
  const you = att.name === 'You';
  if (b.repulse) return `<strong>The walls are down, but the defenders hold ${name}.</strong> An honourable repulse: ${esc(att.name)} lose${you ? '' : 's'} no Daulat. The breach stays open until the next Tadbir unless it is repaired.`;
  const br = b.broke ? ` ${b.broke} broken wall${b.broke === 1 ? '' : 's'} stay down until the next Tadbir unless repaired.` : '';
  return `<strong>${out}</strong> ${esc(att.name)} withdraw${you ? '' : 's'} (−1 Daulat).${br}`;
}

// ---------- the scene ----------
function units(list0, now, cls) {
  return list0.map((u, i) => {
    const gone = list0.length - now.length; const cur = i < gone ? 0 : now[i - gone].c;
    return `<li class="${cur ? '' : 'dead'}"><span class="un">${esc(u.n)}</span><span class="pips ${cls}">${[...Array(u.c)].map((_, k) => `<i${k < cur ? ' class="on"' : ''}></i>`).join('')}</span></li>`;
  }).join('');
}
function walls(n0, n) { return n0 ? `<li><span class="un">Walls</span><span class="pips w">${[...Array(n0)].map((_, k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('')}</span></li>` : ''; }

export function showBattleScene(g, b, opt = {}, then = () => {}) {
  const att = g.players[b.attacker], def = g.players[b.defender]; let r = b.res;
  const A = ADJ[att.faction];
  const odds = b.odds ?? opt.odds;
  let el = document.getElementById('battle'); if (!el) { el = document.createElement('div'); el.id = 'battle'; document.body.appendChild(el); }
  const title = b.kind === 'cw' ? `Battle for the post at ${esc(b.node)}` : `Battle for ${esc(b.j)}`;
  el.className = 'battle';
  el.innerHTML = `<div class="b-card" role="dialog" aria-modal="true" aria-labelledby="b-title">
    <div class="b-head"><h2 id="b-title">${title}</h2><div class="small">${b.kind === 'cw' ? 'Commercial War' : 'Territorial War'} · game round ${g.round}${odds != null ? ` · odds before battle: <strong>${Math.round(odds * 100)}%</strong> for ${esc(att.faction)}` : ''}</div></div>
    <div class="b-grid">
      <div class="b-mapbox">${b.kind === 'cw' ? tradeMap(b, att, def) : landMap(g, b, att, def)}</div>
      <div class="b-side">
        <div class="b-army att"><h3><img src="img/emblems/${att.faction}.png" alt="" width="22" height="26"> ${esc(att.name)} <span class="small">attacks · hits on ${r.rounds[0]?.aT ?? 5}+</span></h3><ul id="b-au"></ul><div class="b-dice" id="b-ad"></div></div>
        <div class="b-army def"><h3><img src="img/emblems/${def.faction}.png" alt="" width="22" height="26"> ${esc(def.name)} <span class="small">defends · hits on ${r.rounds[0]?.dT ?? 5}+</span></h3><ul id="b-du"></ul><div class="b-dice" id="b-dd"></div></div>
      </div>
    </div>
    <div class="b-script" id="b-script" aria-live="polite"></div>
    <div class="b-result hidden" id="b-res"></div>
    <div class="b-foot"><label class="small"><input type="checkbox" id="b-pref"> Always auto-resolve battles</label><div class="b-actions" id="b-act"></div></div>
  </div>`;
  const $ = id => el.querySelector('#' + id);
  const script = $('b-script');
  try { $('b-pref').checked = localStorage.getItem('wotgc-autobattle') === '1'; } catch {}
  $('b-pref').onchange = e => { try { localStorage.setItem('wotgc-autobattle', e.target.checked ? '1' : '0'); } catch {} };
  const say = (h, cls = '') => { const p = document.createElement('p'); p.className = cls; p.innerHTML = h; script.appendChild(p); script.scrollTop = script.scrollHeight; };
  const showUnits = (aU, dU, w) => { $('b-au').innerHTML = units(r.start.a, aU, 'a'); $('b-du').innerHTML = units(r.start.d, dU, 'd') + walls(r.start.walls, w) + (r.start.d.length || r.start.walls ? '' : '<li class="muted">No defenders</li>'); };
  showUnits(r.start.a, r.start.d, r.start.walls);
  intro(b, A, ADJ[def.faction], att, def).forEach(t => say(t, 'b-intro'));
  let i = 0, timer = null, done = false;
  const dice = (R, roll) => {
    $('b-ad').innerHTML = R.ra.map(v => face(v, 'a')).join('') || '<span class="muted small">no dice</span>';
    $('b-dd').innerHTML = R.rd.map(v => face(v, 'd')).join('');
    const all = [...el.querySelectorAll('.b-dice .bd')];
    const settle = () => { all.forEach(d => { d.classList.remove('roll'); const v = +d.dataset.final; setFace(d, v); const t = d.classList.contains('a') ? R.aT : R.dT; d.classList.toggle('hit', v >= t); }); };
    all.forEach(d => (d.dataset.final = d.dataset.v));
    if (!roll || reduce()) return Promise.resolve(settle());
    sound.sfx('dice', all.length);
    all.forEach(d => d.classList.add('roll'));
    return new Promise(res => { let n = 0; const t = setInterval(() => { all.forEach(d => setFace(d, 1 + Math.floor(Math.random() * 6))); if (++n > 9) { clearInterval(t); settle(); res(); } }, 65); });
  };
  const step = async (roll = true) => {
    if (i >= r.rounds.length) return finish();
    const R = r.rounds[i]; await dice(R, roll);
    if (roll && (R.ta || R.td)) sound.sfx('hit');
    showUnits(R.aU, R.dU, R.walls); say(roundLine(b, i)); i++;
    if (i >= r.rounds.length) end(); else buttons();
  };
  const end = () => (b.awaitExtend ? offer() : finish());
  // Past Round 4 the attacker may pay to fight on.
  const offer = () => {
    clearTimeout(timer); const x = b.ext; const last = r.rounds[r.rounds.length - 1];
    const left = (last?.walls || 0) + (last?.dU || []).reduce((s2, u) => s2 + u.c, 0);
    say(`<em>After Round ${x.next - 1} the defence still holds (${left} to break). Will you press on?</em>`);
    const pickCard = x.cards ? `<label class="small">Discard <select id="b-card">${x.hand.map(c => `<option value="${c.uid}">${esc(c.name)}</option>`).join('')}</select></label>` : '';
    $('b-act').innerHTML = `${pickCard}<button id="b-stop">Withdraw</button><button class="primary" id="b-ext">Fight Round ${x.next}: ${x.ring} Ringgit${x.cards ? ' + 1 card' : ''}</button>`;
    $('b-stop').onclick = () => { const out = g.extendBattle(false); b = out.battle; r = b.res; finish(); };
    $('b-ext').onclick = () => {
      const out = g.extendBattle(true, $('b-card') ? +$('b-card').value : undefined); b = out.battle; r = b.res;
      say(`${esc(att.name)} pay${att.name === 'You' ? '' : 's'} ${x.ring} Ringgit${x.cards ? ' and discard' + (att.name === 'You' ? '' : 's') + ' a card' : ''} to fight Round ${x.next}.`, 'b-intro');
      if (i >= r.rounds.length) end(); else buttons();
    };
    $('b-ext').focus();
  };
  const finish = () => {
    if (done) return; done = true; clearInterval(timer);
    const res = $('b-res'); res.className = 'b-result ' + (r.win ? 'win' : 'lose'); res.innerHTML = ending(b, A, att);
    if (r.win) { el.querySelector('#b-target')?.setAttribute('fill', FACTIONS[att.faction].color); const t = el.querySelector('#b-tem image'); if (t) t.setAttribute('href', `img/emblems/${att.faction}.png`); }
    el.querySelector('.b-ring')?.classList.add('done');
    sound.sfx((r.win && !att.bot) || (!r.win && !def.bot) ? 'win' : 'lose');
    $('b-act').innerHTML = '<button class="primary" id="b-go">Continue</button>'; $('b-go').onclick = close; $('b-go').focus();
    // Broken walls: a human defender who held can repair them right here; a computer defender's repair is reported.
    if (!r.win && b.kind === 'tw' && b.broke) {
      const d = g.decisions[0]; const open = (g.breach || {})[b.j] || 0;
      if (d && d.type === 'repair' && d.j === b.j && d.player === def.idx && !def.bot) {
        const max = Math.min(open, def.ring);
        const rep = document.createElement('div'); rep.className = 'b-repair';
        rep.innerHTML = `<strong>Repair the walls now?</strong> ${open} wall${s(open)} of ${esc(b.j)} ${open === 1 ? 'is' : 'are'} down until the next Tadbir. 1 Ringgit each; you have ${def.ring}.
          <span class="b-rep-ctl"><select id="b-rep-n">${Array.from({ length: max + 1 }, (_, k) => `<option value="${max - k}">${max - k ? `Repair ${max - k} (${max - k} Ringgit)` : 'Leave them'}</option>`).join('')}</select><button class="primary" id="b-rep-go">Confirm</button></span>`;
        res.after(rep);
        $('b-go').disabled = true;
        $('b-rep-go').onclick = () => { const n = +$('b-rep-n').value; g.resolveDecision(String(n)); rep.innerHTML = n ? `You repair ${n} wall${s(n)} of ${esc(b.j)} for ${n} Ringgit.${open - n ? ` ${open - n} stay${open - n === 1 ? 's' : ''} down until the next Tadbir.` : ''}` : `The walls of ${esc(b.j)} stay down until the next Tadbir.`; $('b-go').disabled = false; $('b-go').focus(); };
        $('b-rep-go').focus();
      } else if (def.bot) {
        const fixed = b.broke - open;
        const note = document.createElement('p'); note.className = 'small b-repnote';
        note.textContent = fixed > 0 ? `${def.name} repairs ${fixed} wall${s(fixed)} at once${open ? `; ${open} stay${open === 1 ? 's' : ''} down until the next Tadbir` : ''}.` : `${def.name} leaves the broken walls of ${b.j} down until the next Tadbir.`;
        res.after(note);
      }
    }
  };
  const skip = () => { clearTimeout(timer); while (i < r.rounds.length) { const R = r.rounds[i]; say(roundLine(b, i)); i++; if (i === r.rounds.length) { dice(R, false); showUnits(R.aU, R.dU, R.walls); } } end(); };
  const playAll = () => { $('b-act').innerHTML = '<button id="b-skip">Skip to result</button>'; $('b-skip').onclick = skip; const go = async () => { if (done) return; await step(true); if (!done && i < r.rounds.length) timer = setTimeout(go, 1100); }; go(); };
  const buttons = () => {
    $('b-act').innerHTML = `<button id="b-skip">Auto-resolve</button><button id="b-all">Play all rounds</button><button class="primary" id="b-next">${i ? 'Next round' : 'Roll the dice'}</button>`;
    $('b-next').onclick = () => { $('b-act').querySelectorAll('button').forEach(x => (x.disabled = true)); step(true); };
    $('b-all').onclick = playAll; $('b-skip').onclick = skip; $('b-next').focus();
  };
  const close = () => { clearTimeout(timer); el.className = 'battle hidden'; el.innerHTML = ''; then(); };
  if (!r.rounds.length) { end(); return; }
  if (opt.instant) skip(); else buttons();
}
