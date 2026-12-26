// The cards, drawn once and used both on the 3D table and in the card gallery.
import { FACTIONS, UNITS, nameOf, stats, baseLimit, COST } from './engine.js';
export const CW = 450, CH = 800; const art = {};
export const TYPES = ['raja', 'hulubalang', 'perajurit', 'pemanah', 'kerahan', 'berkuda', 'gajah', 'meriam'];
export const typesOf = f => TYPES.filter(t => baseLimit(f, t));
export function loadArt(f, t) { const k = `${f}-${t}`; return art[k] || (art[k] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `img/kad/${k}.webp`; })); }
const INK = '#2b1a10', SER = '"Source Serif 4", Georgia, serif', DIS = '"Cormorant Garamond", Georgia, serif';
function wrap(x, text, w) { const out = []; let l = ''; for (const p of text.split(' ')) { if (l && x.measureText(l + ' ' + p).width > w) { out.push(l); l = p; } else l = l ? l + ' ' + p : p; } out.push(l); return out; }
function para(x, text, y, h, w, big = 21) { // the largest size that fits the space
  for (let s = big; s >= 13; s -= .5) { x.font = `400 ${s}px ${SER}`; const L = wrap(x, text, w); if (L.length * s * 1.24 <= h || s === 13) { const top = y + (h - L.length * s * 1.24) / 2 + s * .95; L.forEach((l, i) => x.fillText(l, CW / 2, top + i * s * 1.24)); return; } }
}
const dark = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 140; };
// where the strength boxes lie, in card pixels: row = the unit's number (0 first), value = its strength
export function boxAt(f, t, row, value) { const hp = stats(f, t).hp, n = baseLimit(f, t), two = n > 3, rows = two ? Math.ceil(n / 2) : n, rh = Math.min(57, 172 / rows), top = 600 + (172 - rh * rows) / 2, col = two && row >= rows ? 1 : 0, w = two ? 207 : 410, x0 = 20 + col * 207, bw = 46, gap = 56, start = x0 + (w - (28 + gap * (hp + 1))) / 2; return { x: start + 28 + gap * (hp - value) + bw / 2, y: top + rh * (row - col * rows + .5), r: Math.min(23, rh * .42), nx: start + 12, cell: rh }; }
export async function drawCard(f, t, marks, k = 1) { // marks: { row: strength } draws the counters, for the flat view
  const c = document.createElement('canvas'); c.width = CW * k; c.height = CH * k; const x = c.getContext('2d'), F = FACTIONS[f], im = await loadArt(f, t), band = F.color, light = dark(band) ? '#f6ead0' : INK;
  x.scale(k, k); x.imageSmoothingQuality = 'high'; x.fillStyle = '#efe2c4'; x.fillRect(0, 0, CW, CH); const g = x.createRadialGradient(CW / 2, 560, 60, CW / 2, 560, 420); g.addColorStop(0, 'rgba(255,250,232,.7)'); g.addColorStop(1, 'rgba(180,146,92,.35)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
  if (im) x.drawImage(im, 0, 0, CW, CW * im.height / im.width);
  const y0 = 300; x.fillStyle = band; x.fillRect(0, y0, CW, 74); x.fillStyle = F.accent; x.fillRect(0, y0 - 4, CW, 4); x.fillRect(0, y0 + 74, CW, 4);
  x.textAlign = 'center'; x.fillStyle = light; const title = t === 'faksi' ? f : nameOf(f, t); let s = 43; do x.font = `700 ${s--}px ${DIS}`; while (x.measureText(title).width > CW - 40); x.fillText(title, CW / 2, y0 + 36);
  x.font = `600 19px ${SER}`; x.fillText(t === 'faksi' ? F.perk : nameOf(f, t) === UNITS[t].ms ? f : `${UNITS[t].ms} · ${f}`, CW / 2, y0 + 66); x.fillStyle = INK;
  if (t === 'faksi') { x.font = `700 34px ${DIS}`; x.fillText('Kelebihan', CW / 2, 440); para(x, F.text + (f === 'Feringgi' || f === 'Ligor' ? '' : ' Raja turut mendapat kelebihan askar berjalan kaki.'), 458, 260, 380, 29); x.font = `400 17px ${SER}`; x.fillText('Catur Perang', CW / 2, 772); }
  else {
    const S = stats(f, t), cells = [['Gerak', S.m], ['Serang', S.a], ['Tahan', S.d], ['Jarak', S.r ? (S.min ? `${S.min}–${S.r}` : S.r) : '–']]; if (COST[t]) cells.push(['Poin', COST[t]]);
    const w = CW / cells.length; cells.forEach(([k, v], i) => { x.font = `700 34px ${SER}`; x.fillText(v, w * (i + .5), 422); x.font = `600 17px ${SER}`; x.fillText(k, w * (i + .5), 446); if (i) { x.fillStyle = 'rgba(60,34,16,.25)'; x.fillRect(w * i, 392, 1.5, 54); x.fillStyle = INK; } });
    para(x, S.perk, 456, 108, 404, 21); x.fillStyle = band; x.fillRect(20, 572, 410, 24); x.fillStyle = light; x.font = `600 16px ${SER}`; x.fillText('Semangat', CW / 2, 590);
    for (let k = 0; k < baseLimit(f, t); k++) for (let v = S.hp; v >= 0; v--) { const b = boxAt(f, t, k, v); if (v === S.hp) { x.fillStyle = INK; x.font = `700 20px ${SER}`; x.fillText(baseLimit(f, t) > 1 ? k + 1 : '', b.nx, b.y + 7); } x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fillStyle = v ? '#fbf4df' : '#6d4a3a'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#6b4a28'; x.stroke(); x.fillStyle = v ? INK : '#fbf4df'; x.font = `700 ${b.r * 1.15}px ${SER}`; x.fillText(v, b.x, b.y + b.r * .4); }
    if (marks) for (const [k, v] of Object.entries(marks)) { const b = boxAt(f, t, +k, v); x.beginPath(); x.arc(b.x, b.y, b.r + 2, 0, 7); const m = x.createRadialGradient(b.x - 5, b.y - 6, 2, b.x, b.y, b.r + 3); m.addColorStop(0, '#ff8d6d'); m.addColorStop(1, '#a32318'); x.fillStyle = m; x.fill(); x.strokeStyle = '#5b0f0a'; x.stroke(); x.fillStyle = '#fff'; x.font = `700 ${b.r * 1.2}px ${SER}`; x.fillText(v, b.x, b.y + b.r * .42); }
  }
  x.strokeStyle = F.accent; x.lineWidth = 10; x.strokeRect(5, 5, CW - 10, CH - 10); x.strokeStyle = band; x.lineWidth = 4; x.strokeRect(11, 11, CW - 22, CH - 22); return c;
}
