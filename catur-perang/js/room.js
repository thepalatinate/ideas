// A game room: the host's device keeps the one true battle. Everyone, the host included, sends orders and gets back what happened.
// No screen and no network in here, so the tests can run whole rooms.
import { Game, FACTIONS, LANDS, SMALL, BIG, setBoard, pickMap, rng, legal, standard, muster } from './engine.js';
import { choose, play, LEVELS } from './bot.js';
import { SCENARIOS, stage } from './scenarios.js';
export const MOST = 8, WATCH = 2;
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), seed = () => 1 + Math.floor(Math.random() * 2e9);
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
export const general = (v, s) => { const l = v.people.filter(p => p.seat === s); return l.find(p => p.on) || l[0] || null; }; // raises and places the army
// may this person order this unit? Their own always; a teammate's only while the teammate is away
export function commands(v, id, u) { const me = v.people.find(p => p.id === id); if (!me || me.seat !== u.s) return false; const o = v.people.find(p => p.id === v.own[u.id]); return o === me || !o || o.seat !== u.s || !o.on; }

export class Room {
  constructor({ code, send, keep = () => {}, later = (f, ms) => setTimeout(f, ms), saved = null, name = '', key = 'host', cfg = {} }) {
    Object.assign(this, { code, send, keep, later, undo: [], done: new Set(), thinking: 0 });
    if (saved) { Object.assign(this, saved); this.people = saved.people.map(p => ({ ...p, on: p.id === saved.host })); this.g = saved.g ? new Game({ state: saved.g }) : null; if (!this.g && this.map) setBoard(this.map.w); }
    else { this.host = 1; this.next = 2; this.people = [{ id: 1, key, name: cleanName(name) || 'Player 1', seat: 0, on: true }]; this.cfg = { size: 'biasa', land: 'rawak', army: 'build', level: 'sultan', sc: 'melaka', f: ['Kedah', 'Feringgi'], ...cfg }; this.phase = 'lobby'; this.gid = 0; this.n = 0; this.own = {}; this.cpu = [false, false]; this.armies = [undefined, undefined]; this.placed = [null, null]; this.barred = []; this.g = null; this.land(); }
  }
  save() { const { host, next, people, cfg, phase, gid, n, own, cpu, armies, placed, barred, map } = this; return { host, next, people, cfg, phase, gid, n, own, cpu, armies: armies.map(a => a === undefined ? null : a), armed: armies.map(a => a !== undefined), placed, barred, map, g: this.g?.save() || null }; }
  static restore(s) { return { ...s, armies: s.armies.map((a, k) => s.armed[k] ? a : undefined) }; }
  view(id) { return { you: id, host: this.host, code: this.code, people: this.people.map(({ id, name, seat, on }) => ({ id, name, seat, on })), cfg: this.cfg, map: this.map, phase: this.phase, gid: this.gid, own: this.own, cpu: this.cpu, armed: this.armies.map(a => a !== undefined), placed: this.placed.map(p => !!p), done: [...this.done], undo: this.undo.at(-1)?.by ?? null }; }
  tell(id) { this.send(id, { k: 'room', v: this.view(id) }); }
  all(m) { for (const p of this.people) if (p.on) this.send(p.id, m); }
  news() { for (const p of this.people) if (p.on) this.tell(p.id); this.keep(this); }
  person(id) { return this.people.find(p => p.id === id); }
  crew(s) { return this.people.filter(p => p.seat === s); }
  field(id) { const m = { k: 'set', gid: this.gid, n: this.n, phase: this.phase, state: this.g.save() }; id ? this.send(id, m) : this.all(m); }

  // ---------- people ----------
  join(key, name) { // returns a person's number, or null when they can't come in
    if (this.barred.includes(key)) return null; let p = this.people.find(p => p.key === key);
    if (!p) { if (this.people.length >= MOST) { const gone = this.people.findIndex(q => !q.on && q.seat === WATCH && q.id !== this.host); if (gone < 0) return null; this.people.splice(gone, 1); }
      p = { id: this.next++, key, name: '', seat: this.phase === 'lobby' && !this.crew(1).length ? 1 : WATCH, on: true }; p.name = cleanName(name) || `Player ${p.id}`; this.people.push(p); }
    p.on = true; this.later(() => { this.news(); if (this.g && (this.phase === 'arrange' || this.phase === 'play')) this.field(p.id); }, 0); return p.id;
  }
  away(id) { const p = this.person(id); if (!p?.on) return; p.on = false; this.news(); this.settle(); }
  drop(id) { const p = this.person(id); if (!p || id === this.host) return; this.people = this.people.filter(q => q !== p); this.empty(p.seat); }
  empty(s) { // when a side has nobody left, the computer takes over
    if (s !== WATCH && this.phase !== 'lobby') { if (!this.crew(s).length) { this.cpu[s] = true; if (this.phase === 'raise' && this.armies[s] === undefined) this.armies[s] = this.robot(s); if (this.phase === 'arrange') this.placed[s] ||= this.spots(s); } else if (this.g) this.share(s); }
    this.news(); this.onward(); this.settle(); this.think();
  }
  sit(p, s) {
    if (![0, 1, WATCH].includes(s) || p.seat === s) return; const live = this.phase !== 'lobby' && !this.g?.over, was = p.seat;
    if (live && s !== WATCH && (was !== WATCH || this.crew(s).some(q => q.on))) return; // no changing sides in the middle of a battle, and no pushing in
    p.seat = s; if (live && s !== WATCH) { this.cpu[s] = false; this.thinking++; if (this.g) this.share(s); this.done.clear(); return this.news(); } this.people = [...this.people.filter(q => q !== p), p]; live ? this.empty(was) : this.news();
  }

  // ---------- from the lobby to the battle ----------
  land() { const c = this.cfg; if (c.size === 'sejarah') { const st = stage(SCENARIOS.find(x => x.id === c.sc)); this.map = st.map; } else { setBoard(c.size === 'besar' ? BIG : SMALL); this.map = pickMap(c.land, rng(seed())); } }
  set(p, m) {
    if (this.phase !== 'lobby') return; const c = this.cfg, boss = p.id === this.host;
    if (Array.isArray(m.f) && [0, 1].includes(m.f[0]) && has(FACTIONS, m.f[1]) && c.f[1 - m.f[0]] !== m.f[1]) { const s = m.f[0]; if (general(this, s) ? general(this, s) === p : boss) c.f[s] = m.f[1]; }
    if (boss) { let land = !!m.shuffle; if (['biasa', 'besar', 'sejarah'].includes(m.size)) { land ||= c.size !== m.size; c.size = m.size; } if (has(LANDS, m.land)) { c.land = m.land; land = true; } if (SCENARIOS.some(x => x.id === m.sc)) { c.sc = m.sc; land = true; } if (['build', 'ready'].includes(m.army)) c.army = m.army; if (has(LEVELS, m.level)) c.level = m.level; if (land) this.land(); }
    this.news();
  }
  names() { return this.cfg.size === 'sejarah' ? SCENARIOS.find(x => x.id === this.cfg.sc).f : this.cfg.f; }
  robot(s) { const f = this.names()[s]; return this.cfg.level === 'muda' ? standard(f) : muster(f, this.map, rng(seed())); }
  start(again) {
    if (this.phase !== 'lobby' && !this.g?.over) return; if (!this.crew(0).length && !this.crew(1).length) return; if (again && this.cfg.size !== 'sejarah') this.land(); setBoard(this.map.w);
    this.gid++; this.n = 0; this.g = null; this.own = {}; this.undo = []; this.done.clear(); this.thinking++; this.cpu = [0, 1].map(s => !this.crew(s).length); this.placed = [null, null]; this.armies = [undefined, undefined];
    if (this.cfg.size === 'sejarah') { this.g = new Game({ ...stage(SCENARIOS.find(x => x.id === this.cfg.sc)), seed: seed() }); this.armies = [null, null]; return this.line(); }
    if (this.cfg.army === 'ready') { this.armies = [null, null]; return this.muster(); }
    this.phase = 'raise'; for (const s of [0, 1]) if (this.cpu[s]) this.armies[s] = this.robot(s); this.news();
  }
  onward() { if (this.phase === 'raise' && this.armies.every(a => a !== undefined)) this.muster(); else if (this.phase === 'arrange' && this.placed.every(Boolean)) this.go(); }
  muster() { this.g = new Game({ map: this.map, seed: seed(), factions: [...this.cfg.f], armies: this.armies }); this.line(); }
  spots(s) { return this.g.army(s).map(u => [u.id, u.i]); }
  line() { this.phase = 'arrange'; for (const s of [0, 1]) this.placed[s] = this.cpu[s] ? this.spots(s) : null; this.news(); this.field(); this.onward(); }
  army(p, a) { const s = p.seat; if (this.phase !== 'raise' || s === WATCH || general(this, s) !== p || this.armies[s] !== undefined || !legal(this.cfg.f[s], a) || Object.values(a).reduce((x, y) => x + y, 0) < 4) return; this.armies[s] = { ...a }; this.news(); this.onward(); }
  places(p, l) {
    const s = p.seat; if (this.phase !== 'arrange' || s === WATCH || general(this, s) !== p || this.placed[s] || !Array.isArray(l)) return; const mine = this.g.army(s), camp = this.g.camp(s), at = new Map(l.filter(Array.isArray).map(q => [q[0], q[1]]));
    this.placed[s] = mine.every(u => camp.includes(at.get(u.id))) && new Set(mine.map(u => at.get(u.id))).size === mine.length ? mine.map(u => [u.id, at.get(u.id)]) : this.spots(s); this.news(); this.onward();
  }
  go() {
    const g = this.g, at = new Map(this.placed.flat()), d = () => 1 + Math.floor(Math.random() * 6), rolls = []; for (const u of g.units) u.i = u.home = at.get(u.id);
    if (g.sc) g.begin(SCENARIOS.find(x => x.id === g.sc.id).first); else { do rolls.push([d(), d()]); while (rolls.at(-1)[0] === rolls.at(-1)[1]); g.begin(rolls.at(-1)[0] > rolls.at(-1)[1] ? 0 : 1); }
    this.phase = 'play'; this.n = 1; this.share(0); this.share(1); this.news(); this.all({ k: 'go', gid: this.gid, n: 1, rolls, state: g.save() }); this.think();
  }
  // teammates split the army from left to right; the general keeps the Raja
  share(s) { const c = this.crew(s).filter(p => p.on), team = c.length ? c : this.crew(s); if (!team.length) return; const x = u => (s ? -1 : 1) * (u.i % this.map.w), l = this.g.army(s).filter(u => u.t !== 'raja').sort((a, b) => x(a) - x(b)); l.forEach((u, k) => { this.own[u.id] = team[Math.floor(k * team.length / l.length)].id; }); const r = this.g.army(s).find(u => u.t === 'raja'); if (r) this.own[r.id] = general(this, s).id; }
  fresh() { const s = this.g.side, team = this.crew(s); let n = 0; if (team.length) for (const u of this.g.army(s)) if (!(u.id in this.own)) { const c = p => this.g.units.filter(k => this.own[k.id] === p.id).length; this.own[u.id] = [...team].sort((a, b) => c(a) - c(b))[0].id; n++; } if (n) this.news(); }

  // ---------- orders ----------
  event(e) { this.n++; this.all({ k: 'ev', gid: this.gid, n: this.n, e, done: [...this.done], undo: this.undo.at(-1)?.by ?? null, state: this.g.save() }); this.keep(this); }
  order(p, m) {
    const g = this.g, no = () => { if (g && (this.phase === 'arrange' || this.phase === 'play')) this.field(p.id); }; if (this.phase !== 'play' || g.over || p.seat !== g.side) return no();
    const u = g.units.find(k => k.id === m.u), ok = u && u.s === g.side && commands(this, p.id, u);
    if (g.riding != null) { if (m.k !== 'ride' || !ok) return no(); const r = g.ride(u, m.to); return r ? this.event({ k: 'ride', u: u.id, path: r.path }) : no(); }
    if (m.k === 'move') { if (!ok) return no(); const was = g.save(), r = g.move(u, m.to); if (!r) return no(); this.undo.push({ by: p.id, was }); this.done.delete(p.id); return this.event({ k: 'move', u: u.id, path: r.path }); }
    if (m.k === 'hit') { const e = g.units.find(k => k.id === m.e), r = ok && e && g.attack(u, e); if (!r) return no(); this.undo = []; return this.event({ k: 'hit', res: r }); }
    if (m.k === 'back') { const l = this.undo.at(-1); if (l?.by !== p.id) return no(); this.undo.pop(); this.g = new Game({ state: l.was }); this.done.clear(); return this.event({ k: 'back' }); }
    if (m.k === 'done') { if (m.phase !== g.phase || m.round !== g.round) return no(); m.on === false ? this.done.delete(p.id) : this.done.add(p.id); if (!this.settle()) this.news(); return; }
    no();
  }
  // a phase ends when every teammate who is here, and still has something to do, says so
  settle() {
    const g = this.g; if (this.phase !== 'play' || !g || g.over || !this.done.size || g.riding != null) return false; const here = this.crew(g.side).filter(p => p.on), busy = p => g.army(g.side).some(u => commands(this, p.id, u) && (g.phase === 'move' || !u.done));
    if (!here.length || here.some(p => !this.done.has(p.id) && busy(p))) return false; const by = here[0].id, was = g.save(); this.done.clear();
    if (g.phase === 'move') { g.toArms(); if (g.left) { if (here.length === 1) this.undo.push({ by, was }); else this.undo = []; this.event({ k: 'arms' }); return true; } }
    this.end(); return true;
  }
  end() { this.undo = []; this.done.clear(); this.g.endTurn(); if (!this.g.over) this.fresh(); this.event({ k: 'end' }); this.think(); }
  think() { // the computer's side, one step at a time
    const g = this.g, here = ++this.thinking; if (this.phase !== 'play' || !g || g.over || !this.cpu[g.side]) return; const step = () => {
      if (here !== this.thinking || g !== this.g || g.over || !this.cpu[g.side]) return; const o = choose(g, this.cfg.level, this.gid * 31 + 7); let ms = 220;
      if (!o) { if (g.riding != null) g.riding = null; if (g.phase === 'move') { g.toArms(); if (g.left) { this.event({ k: 'arms' }); return this.later(step, 300); } } return this.end(); }
      const ev = play(g, o), u = o.u.id; if (o.e) { if (ev.fight) this.event({ k: 'hit', res: ev.fight }); ms = 1500; } else if (ev.move) this.event({ k: o.ride ? 'ride' : 'move', u, path: ev.move.path }); this.later(step, ms); };
    this.later(step, 500);
  }
  // ---------- everything that people send ----------
  hear(id, m) {
    const p = this.person(id); if (!p || !m || typeof m !== 'object') return; const boss = id === this.host;
    if (m.k === 'name') { const n = cleanName(m.name); if (n) { p.name = n; this.news(); } } else if (m.k === 'sit') this.sit(p, m.seat); else if (m.k === 'set') this.set(p, m); else if (m.k === 'army') this.army(p, m.a); else if (m.k === 'places') this.places(p, m.l);
    else if (m.k === 'order') this.order(p, m.o && typeof m.o === 'object' ? m.o : {}); else if (m.k === 'ask') { this.tell(id); if (this.g && this.phase !== 'lobby' && this.phase !== 'raise') this.field(id); } else if (m.k === 'bye') this.drop(id);
    else if (boss && m.k === 'start') this.start(!!m.again); else if (boss && m.k === 'lobby') { this.phase = 'lobby'; this.thinking++; this.g = null; this.cfg.size === 'sejarah' || this.land(); this.news(); }
    else if (boss && m.k === 'remove' && m.id !== id) { const q = this.person(m.id); if (q) { this.barred.push(q.key); this.send(q.id, { k: 'out' }); this.drop(q.id); } }
    else if (boss && m.k === 'cpu' && [0, 1].includes(m.side) && this.phase !== 'lobby' && !this.crew(m.side).some(q => q.on)) { for (const q of this.crew(m.side)) q.seat = WATCH; this.empty(m.side); }
  }
}
