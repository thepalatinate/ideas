// Two players on two devices, joined directly to each other (WebRTC). PeerJS's free public service only introduces them.
import { H, SMALL, BIG, W, setBoard, TERRAIN, UNITS, FACTIONS, legal } from './engine.js';
const PRE = 'caturperang-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const pick = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % ABC.length]).join('');
export const newCode = () => pick(6), newKey = () => pick(16), cleanCode = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : null; };

// open a room (side 0) or join one (side 1); keeps trying until close()
export async function connect({ side, code, key, onOpen, onData, onState }) {
  const { Peer } = await import('../vendor/peerjs.js'), local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('broker');
  const opts = local ? { host: '127.0.0.1', port: +local, path: '/', secure: false } : {}; let peer = null, conn = null, dead = false, heard = 0, retry = 0, owner = key || null;
  const say = s => !dead && onState(s), up = () => !!conn?.open;
  const drop = () => { const c = conn; conn = null; if (c) { try { c.close(); } catch {} } if (!dead) { say('lost'); if (side) again(); } };
  const again = (ms = 2500) => { clearTimeout(retry); if (!dead) retry = setTimeout(() => { if (!peer || peer.destroyed) begin(); else if (peer.disconnected) { peer.reconnect(); again(4000); } else if (side && !up()) dial(); }, ms); };
  const adopt = c => {
    c.on('data', d => { heard = Date.now(); if (typeof d !== 'string' || d.length > 60000) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; if (c === conn && m.k !== 'ping') onData(m); });
    c.on('close', () => c === conn && drop()); c.on('error', () => c === conn && drop());
  };
  const dial = () => { const c = peer.connect(PRE + code, { reliable: true, serialization: 'raw', metadata: { key } }); conn = null; const t = setTimeout(() => { if (!c.open) { try { c.close(); } catch {} again(500); } }, 9000); c.on('open', () => { clearTimeout(t); if (dead) return c.close(); conn = c; heard = Date.now(); say('on'); onOpen(); }); adopt(c); };
  const begin = () => {
    try { peer?.destroy(); } catch {} const p = peer = side ? new Peer(opts) : new Peer(PRE + code, opts);
    p.on('open', () => { if (p !== peer) return; say(up() ? 'on' : side ? 'joining' : 'waiting'); if (side) dial(); });
    p.on('connection', c => { // host: the first guest keeps the seat; anyone else is turned away
      const k = String(c.metadata?.key || ''); c.on('open', () => { if (!k || (owner && owner !== k)) { c.send(JSON.stringify({ k: 'full' })); setTimeout(() => c.close(), 800); return; } owner = k; const old = conn; conn = c; if (old && old !== c) try { old.close(); } catch {} heard = Date.now(); say('on'); onOpen(k); }); adopt(c);
    });
    p.on('disconnected', () => { if (p === peer) again(1500); });
    p.on('error', e => { if (p !== peer || dead) return; if (e.type === 'peer-unavailable') { say('absent'); again(4000); } else if (e.type === 'unavailable-id') { say('busy'); peer = null; again(4000); } else if (e.type === 'browser-incompatible') say('unsupported'); else { say(up() ? 'on' : 'lost'); if (p.destroyed || p.disconnected) again(3000); } });
  };
  const beat = setInterval(() => { if (up()) { if (Date.now() - heard > 20000) drop(); else conn.send('{"k":"ping"}'); } }, 5000); begin();
  return { send: m => { if (up()) conn.send(JSON.stringify(m)); }, up, close: () => { dead = true; clearInterval(beat); clearTimeout(retry); try { conn?.close(); } catch {} try { peer?.destroy(); } catch {} } };
}

// ---------- never trust what arrives: rebuild it from known names and whole numbers ----------
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, sq = i => int(i, 0, W * H - 1) /* on the board now in play */, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const okFaction = f => has(FACTIONS, f);
export const okArmy = (f, a) => { if (a === null) return true; if (typeof a !== 'object') return false; const c = {}; for (const k of Object.keys(a)) c[k] = a[k]; return legal(f, c) && Object.values(c).reduce((x, y) => x + y, 0) >= 1; };
export function readMap(m) { const w = m?.w === BIG ? BIG : SMALL, on = i => int(i, 0, w * H - 1); if (!m || !Array.isArray(m.g) || m.g.length !== w * H || !m.g.every(t => has(TERRAIN, t)) || !Array.isArray(m.vs) || !int(m.vs.length, 1, 12) || !m.vs.every(on) || !int(m.seed, 0, 2 ** 32)) return null; return { land: String(m.land).replace(/\W/g, '').slice(0, 12), seed: m.seed, g: [...m.g], vs: [...m.vs], w }; }
export function readState(s) {
  const map = readMap(s?.map); if (map && map.w !== W) setBoard(map.w); if (!map || !Array.isArray(s.f) || s.f.length !== 2 || !s.f.every(okFaction) || !Array.isArray(s.units) || s.units.length > 100 || !int(s.round, 1, 99) || !int(s.side, 0, 1) || !int(s.first ?? 0, 0, 1) || !['move', 'fight'].includes(s.phase) || !int(s.left, 0, 100) || !int(s.dice, 0, 2 ** 32)) return null;
  const units = [], seen = new Set(), at = new Set(); for (const u of s.units) { if (!u || !int(u.id, 0, 199) || seen.has(u.id) || !int(u.s, 0, 1) || !has(UNITS, u.t) || !sq(u.i) || at.has(u.i) || !sq(u.home) || !int(u.hp, 1, 9)) return null; seen.add(u.id); at.add(u.i); units.push({ id: u.id, s: u.s, t: u.t, i: u.i, home: u.home, hp: u.hp, done: !!u.done, moved: int(u.moved, 0, 20) ? u.moved : 0, hit: u.hit ? 1 : 0 }); }
  let over = null; if (s.over) { if (![0, 1, null].includes(s.over.winner) || !['raja', 'alone', 'time'].includes(s.over.how)) return null; over = { winner: s.over.winner, how: s.over.how }; }
  return { map, f: [...s.f], units, round: s.round, side: s.side, first: s.first ?? 0, phase: s.phase, left: s.left, dice: s.dice, riding: seen.has(s.riding) ? s.riding : null, over };
}
export function readFight(r) { const d = a => Array.isArray(a) && a.length <= 20 && a.every(x => int(x, 1, 6)), id = x => int(x, 0, 199); if (!r || !id(r.u) || !id(r.e) || !d(r.ra) || !d(r.rd) || !['melee', 'shoot'].includes(r.kind) || !int(r.needA, 1, 7) || !int(r.needD ?? 4, 1, 7) || !int(r.ha, 0, 20) || !int(r.hd, 0, 20) || !sq(r.from) || !sq(r.to)) return null; const o = { u: r.u, e: r.e, ra: [...r.ra], rd: [...r.rd], kind: r.kind, needA: r.needA, needD: r.needD ?? 4, ha: r.ha, hd: r.hd, from: r.from, to: r.to, eDead: !!r.eDead, uDead: !!r.uDead, trample: !!r.trample }; if (id(r.trapped)) o.trapped = r.trapped; if (r.back && id(r.back.id) && sq(r.back.to) && sq(r.back.from)) o.back = { id: r.back.id, from: r.back.from, to: r.back.to }; if (r.ride) o.ride = true; return o; }
export const readPath = p => Array.isArray(p) && int(p.length, 2, 20) && p.every(sq) ? [...p] : null;
export const readPlaces = p => Array.isArray(p) && p.length <= 60 && p.every(q => Array.isArray(q) && int(q[0], 0, 199) && sq(q[1])) ? p.map(q => [q[0], q[1]]) : null;
export const readRolls = r => Array.isArray(r) && int(r.length, 1, 30) && r.every(q => Array.isArray(q) && int(q[0], 1, 6) && int(q[1], 1, 6)) ? r.map(q => [q[0], q[1]]) : null;
