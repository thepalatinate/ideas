// A game room over the internet: every guest is joined directly to the host's device (WebRTC). PeerJS's free public service only introduces them.
import { H, SMALL, BIG, W, setBoard, TERRAIN, UNITS, FACTIONS, LANDS } from './engine.js';
import { SCENARIOS, stage } from './scenarios.js';
import { LEVELS } from './bot.js';
import { cleanName, MOST } from './room.js';
const PRE = 'caturperang2-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const pick = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % ABC.length]).join('');
export const newCode = () => pick(6), newKey = () => pick(16), cleanCode = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : null; };
async function lib() {
  const { Peer } = await import('../vendor/peerjs.js'), local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('broker');
  return { Peer, opts: local ? { host: '127.0.0.1', port: +local, path: '/', secure: false } : {} };
}
const parse = d => { if (typeof d !== 'string' || d.length > 120000) return null; try { const m = JSON.parse(d); return m && typeof m === 'object' ? m : null; } catch { return null; } };
const shutConn = c => { try { c.close(); } catch {} };

// the host: `join(key, name)` gives the newcomer's number or null, then `data` and `away` report on them
export async function open({ code, join, data, away, onState }) {
  const { Peer, opts } = await lib(), at = new Map(); let peer = null, dead = false, retry = 0; const say = s => !dead && onState(s);
  const gone = c => { if (c.who !== undefined && at.get(c.who) === c) { at.delete(c.who); if (!dead) away(c.who); } shutConn(c); };
  const again = ms => { clearTimeout(retry); if (!dead) retry = setTimeout(() => { if (!peer || peer.destroyed) begin(); else if (peer.disconnected) { peer.reconnect(); again(4000); } }, ms); };
  const begin = () => {
    const p = peer = new Peer(PRE + code, opts); p.on('open', () => p === peer && say('open'));
    p.on('connection', c => { if (at.size > MOST + 4) return shutConn(c); c.on('open', () => { if (dead) return shutConn(c); const key = String(c.metadata?.key || '').slice(0, 40), id = key.length >= 8 ? join(key, c.metadata?.name) : null; if (id === null) { c.send('{"k":"full"}'); setTimeout(() => shutConn(c), 800); return; } const old = at.get(id); c.who = id; c.heard = Date.now(); at.set(id, c); if (old) { try { old.send('{"k":"moved"}'); } catch {} setTimeout(() => shutConn(old), 800); } });
      c.on('data', d => { c.heard = Date.now(); const m = parse(d); if (m && m.k !== 'ping' && c.who !== undefined && at.get(c.who) === c) data(c.who, m); }); c.on('close', () => gone(c)); c.on('error', () => gone(c)); });
    p.on('disconnected', () => p === peer && again(1500));
    p.on('error', e => { if (p !== peer || dead) return; if (e.type === 'unavailable-id') { say('busy'); try { p.destroy(); } catch {} peer = null; again(4000); } else if (e.type === 'browser-incompatible') say('unsupported'); else if (e.type !== 'peer-unavailable') { say('lost'); if (p.destroyed || p.disconnected) again(3000); } });
  };
  const beat = setInterval(() => { for (const c of at.values()) if (Date.now() - c.heard > 20000) gone(c); else if (c.open) c.send('{"k":"ping"}'); }, 5000); begin();
  return { send: (id, m) => { const c = at.get(id); if (c?.open) c.send(JSON.stringify(m)); }, cut: id => { const c = at.get(id); if (c) setTimeout(() => shutConn(c), 500); }, close: () => { dead = true; clearInterval(beat); clearTimeout(retry); setTimeout(() => { try { peer?.destroy(); } catch {} }, 300); } };
}
// a guest: keeps trying until close()
export async function enter({ code, key, name, onData, onState }) {
  const { Peer, opts } = await lib(); let peer = null, conn = null, dead = false, heard = 0, retry = 0; const say = s => !dead && onState(s), up = () => !!conn?.open;
  const drop = () => { const c = conn; conn = null; if (c) shutConn(c); if (!dead) { say('lost'); again(); } };
  const again = (ms = 2500) => { clearTimeout(retry); if (!dead) retry = setTimeout(() => { if (!peer || peer.destroyed) begin(); else if (peer.disconnected) { peer.reconnect(); again(4000); } else if (!up()) dial(); }, ms); };
  const dial = () => { const c = peer.connect(PRE + code, { reliable: true, serialization: 'raw', metadata: { key, name: name() } }); if (!c) return again(); conn = null; const t = setTimeout(() => { if (!c.open) { shutConn(c); again(500); } }, 9000);
    c.on('open', () => { clearTimeout(t); if (dead) return shutConn(c); conn = c; heard = Date.now(); say('on'); }); c.on('data', d => { heard = Date.now(); const m = parse(d); if (m && c === conn && m.k !== 'ping') onData(m); }); c.on('close', () => c === conn && drop()); c.on('error', () => c === conn && drop()); };
  const begin = () => {
    try { peer?.destroy(); } catch {} const p = peer = new Peer(opts); p.on('open', () => { if (p !== peer) return; if (!up()) { say('joining'); dial(); } }); p.on('disconnected', () => { if (p === peer) again(1500); });
    p.on('error', e => { if (p !== peer || dead) return; if (e.type === 'peer-unavailable') { say('absent'); again(4000); } else if (e.type === 'browser-incompatible') say('unsupported'); else { if (!up()) say('lost'); if (p.destroyed || p.disconnected) again(3000); } });
  };
  const beat = setInterval(() => { if (up()) { if (Date.now() - heard > 20000) drop(); else conn.send('{"k":"ping"}'); } }, 5000); begin();
  return { send: m => { if (up()) conn.send(JSON.stringify(m)); }, up, close: () => { dead = true; clearInterval(beat); clearTimeout(retry); setTimeout(() => { if (conn) shutConn(conn); try { peer?.destroy(); } catch {} }, 300); } };
}

// ---------- never trust what arrives: rebuild it from known names and whole numbers ----------
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, sq = i => int(i, 0, W * H - 1) /* on the board now in play */, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const okFaction = f => has(FACTIONS, f);
export function readMap(m) { const w = m?.w === BIG ? BIG : SMALL, on = i => int(i, 0, w * H - 1); if (!m || !Array.isArray(m.g) || m.g.length !== w * H || !m.g.every(t => has(TERRAIN, t)) || !Array.isArray(m.vs) || !int(m.vs.length, 1, 12) || !m.vs.every(on) || !int(m.seed, 0, 2 ** 32)) return null; return { land: String(m.land).replace(/\W/g, '').slice(0, 12), seed: m.seed, g: [...m.g], vs: [...m.vs], w }; }
export function readState(s) {
  const map = readMap(s?.map); if (map && map.w !== W) setBoard(map.w); if (!map || !Array.isArray(s.f) || s.f.length !== 2 || !s.f.every(okFaction) || !Array.isArray(s.units) || s.units.length > 100 || !int(s.round, 1, 99) || !int(s.side, 0, 1) || !int(s.first ?? 0, 0, 1) || !['move', 'fight'].includes(s.phase) || !int(s.left, 0, 100) || !int(s.dice, 0, 2 ** 32)) return null;
  const units = [], seen = new Set(), at = new Set(); for (const u of s.units) { if (!u || !int(u.id, 0, 199) || seen.has(u.id) || !int(u.s, 0, 1) || !has(UNITS, u.t) || !sq(u.i) || at.has(u.i) || !sq(u.home) || !int(u.hp, 1, 9)) return null; seen.add(u.id); at.add(u.i); units.push({ id: u.id, s: u.s, t: u.t, i: u.i, home: u.home, hp: u.hp, done: !!u.done, moved: int(u.moved, 0, 20) ? u.moved : 0, hit: u.hit ? 1 : 0 }); }
  let over = null; if (s.over) { if (![0, 1, null].includes(s.over.winner) || !['raja', 'alone', 'time', 'exit'].includes(s.over.how)) return null; over = { winner: s.over.winner, how: s.over.how }; }
  const sc = s.sc ? SCENARIOS.find(x => x.id === s.sc.id) : null; if (s.sc && !sc) return null;
  return { map, f: [...s.f], units, round: s.round, side: s.side, first: s.first ?? 0, phase: s.phase, left: s.left, dice: s.dice, riding: seen.has(s.riding) ? s.riding : null, over, ...(sc ? { sc: stage(sc).sc.rules, raised: int(s.raised, 0, 50) ? s.raised : 0, nid: int(s.nid, 0, 199) ? s.nid : 199 } : {}) };
}
export function readFight(r) { const d = a => Array.isArray(a) && a.length <= 20 && a.every(x => int(x, 1, 6)), id = x => int(x, 0, 199); if (!r || !id(r.u) || !id(r.e) || !d(r.ra) || !d(r.rd) || !['melee', 'shoot'].includes(r.kind) || !int(r.needA, 1, 7) || !int(r.needD ?? 4, 1, 7) || !int(r.ha, 0, 20) || !int(r.hd, 0, 20) || !sq(r.from) || !sq(r.to)) return null; const o = { u: r.u, e: r.e, ra: [...r.ra], rd: [...r.rd], kind: r.kind, needA: r.needA, needD: r.needD ?? 4, ha: r.ha, hd: r.hd, from: r.from, to: r.to, eDead: !!r.eDead, uDead: !!r.uDead, trample: !!r.trample }; if (id(r.trapped)) o.trapped = r.trapped; if (r.back && id(r.back.id) && sq(r.back.to) && sq(r.back.from)) o.back = { id: r.back.id, from: r.back.from, to: r.back.to }; if (r.ride) o.ride = true; return o; }
export const readPath = p => Array.isArray(p) && int(p.length, 2, 20) && p.every(sq) ? [...p] : null;
export const readRolls = r => Array.isArray(r) && int(r.length, 0, 30) && r.every(q => Array.isArray(q) && int(q[0], 1, 6) && int(q[1], 1, 6)) ? r.map(q => [q[0], q[1]]) : null;
export function readView(v) { // who is in the room, and what the host has chosen
  const map = readMap(v?.map), c = v?.cfg; if (!map || !Array.isArray(v.people) || !int(v.people.length, 1, MOST) || !int(v.you, 1, 1e6) || !int(v.host, 1, 1e6) || !int(v.gid, 0, 1e6) || !['lobby', 'raise', 'arrange', 'play'].includes(v.phase) || !c || !['biasa', 'besar', 'sejarah'].includes(c.size) || !has(LANDS, c.land) || !['build', 'ready'].includes(c.army) || !has(LEVELS, c.level) || !SCENARIOS.some(x => x.id === c.sc) || !Array.isArray(c.f) || c.f.length !== 2 || !c.f.every(okFaction)) return null;
  const people = []; for (const p of v.people) { if (!int(p?.id, 1, 1e6) || !int(p.seat, 0, 2)) return null; people.push({ id: p.id, name: cleanName(p.name) || `Player ${p.id}`, seat: p.seat, on: !!p.on }); } const two = a => [!!a?.[0], !!a?.[1]], own = {}; for (const k in v.own || {}) if (int(+k, 0, 199) && int(v.own[k], 1, 1e6)) own[+k] = v.own[k]; if (!people.some(p => p.id === v.you)) return null;
  return { you: v.you, host: v.host, people, cfg: { size: c.size, land: c.land, army: c.army, level: c.level, sc: c.sc, f: [...c.f] }, map, phase: v.phase, gid: v.gid, own, cpu: two(v.cpu), armed: two(v.armed), placed: two(v.placed), ...readDone(v) };
}
export const readDone = m => ({ done: Array.isArray(m.done) ? m.done.filter(x => int(x, 1, 1e6)).slice(0, MOST) : [], undo: int(m.undo, 1, 1e6) ? m.undo : null });
