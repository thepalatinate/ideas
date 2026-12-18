// Builds real-geography map data for War of the Golden Chersonese.
// Coastlines: Natural Earth (public domain) via world-atlas. Output: ../game/js/geo.js
import fs from 'fs';
import { feature } from 'topojson-client';
import { geoMercator } from 'd3-geo';
import { Delaunay } from 'd3-delaunay';
import pc from 'polygon-clipping';

const read = f => JSON.parse(fs.readFileSync(new URL(`./node_modules/world-atlas/${f}`, import.meta.url)));

// ---------- province positions [lon, lat] (historical centres) ----------
const P = {
  ACHEH: [95.45, 5.45], Pidie: [96.1, 5.05], Pasai: [97.25, 5.0], Gayo: [96.95, 4.35], Aru: [98.75, 3.45],
  Rokan: [100.6, 1.75], SIAK: [101.95, 0.85], Pasaman: [99.95, 0.15], Pariaman: [100.25, -0.75], Kampar: [101.05, 0.25],
  Dharmasraya: [101.55, -1.05], Indragiri: [102.75, -0.4], Jambi: [103.45, -1.65], Palembang: [104.6, -2.95],
  Bengkulu: [102.4, -3.75], Lampung: [105.05, -5.0], 'Bangka-Belitung': [106.1, -2.25],
  LIGOR: [99.95, 8.4], 'Thrang-Setul': [99.75, 7.2], Singgora: [100.55, 7.05], Pattani: [101.35, 6.65],
  KEDAH: [100.45, 6.05], 'Pulau Pinang': [100.28, 5.36], Perak: [101.05, 4.75], Dinding: [100.7, 4.2],
  'Pantai Timur': [102.65, 5.35], 'Ulu Pahang': [102.05, 4.25], Selangor: [101.45, 3.25], Pahang: [103.05, 3.55],
  'Sungai Ujong': [102.0, 2.75], MELAKA: [102.25, 2.22], Muar: [102.75, 2.05], 'KOTA TINGGI': [103.75, 1.85],
  Temasek: [103.82, 1.33], 'Riau Islands': [104.35, 0.95],
};
// marker nudges in px where real places sit too close to read
const NUDGE = { Temasek: [-10, 14], 'KOTA TINGGI': [14, -14], 'Riau Islands': [18, 10], MELAKA: [-14, 6], Muar: [10, 6],
  'Pulau Pinang': [-16, 0], Dinding: [-8, 6], 'Sungai Ujong': [-8, -8], Pidie: [0, 8], ACHEH: [4, 4] };

// ---------- game map ----------
const BBOX = [94.6, -6.4, 108.6, 9.0];
const W = 1300;
const land10 = feature(read('land-10m.json'), read('land-10m.json').objects.land);
const rect = ([a, b, c, d]) => [[[a, b], [c, b], [c, d], [a, d], [a, b]]];
let landGeo = pc.intersection((land10.features ? land10.features[0] : land10).geometry.coordinates, rect(BBOX));
// cut the eastern shore of the Gulf of Thailand (Cambodia, Vietnam) and Borneo/Java edges
landGeo = pc.difference(landGeo, rect([102.6, 6.75, 110, 10]), rect([107.4, 0.5, 110, 5]), rect([105.2, -7, 110, -5.6]));

const proj = geoMercator().fitWidth(W, { type: 'MultiPoint', coordinates: [[BBOX[0], BBOX[1]], [BBOX[2], BBOX[3]]] });
const H = Math.round(proj([BBOX[0], BBOX[1]])[1]);
const pr = ([x, y]) => proj([x, y]).map(v => Math.round(v * 10) / 10);
const projPoly = poly => poly.map(ring => ring.map(pr));
let landPx = landGeo.map(projPoly);
// drop specks
const area = ring => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
landPx = landPx.filter(poly => area(poly[0]) > 6);

const inside = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const centroid = ring => { let x = 0, y = 0; ring.forEach(p => { x += p[0]; y += p[1]; }); return [x / ring.length, y / ring.length]; };

const names = Object.keys(P); const pts = names.map(n => pr(P[n]));
const regions = Object.fromEntries(names.map(n => [n, []]));
const neutral = [];
const OVERRIDE = { Belitung: { test: c => { const ll = proj.invert(c); return ll[0] > 107 && ll[1] < -2.3 && ll[1] > -3.5; }, to: 'Bangka-Belitung' } };
for (const poly of landPx) {
  const idx = pts.map((p, i) => inside(p, poly[0]) ? i : -1).filter(i => i >= 0);
  if (!idx.length) {
    const c = centroid(poly[0]);
    const ov = Object.values(OVERRIDE).find(o => o.test(c));
    if (ov) { regions[ov.to].push(poly); continue; }
    let best = -1, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < bd) { bd = d; best = i; } });
    if (bd < 55) regions[names[best]].push(poly); else neutral.push(poly);
    continue;
  }
  if (idx.length === 1) { regions[names[idx[0]]].push(poly); continue; }
  const vor = Delaunay.from(idx.map(i => pts[i])).voronoi([-50, -50, W + 50, H + 50]);
  idx.forEach((i, k) => {
    const cell = vor.cellPolygon(k); if (!cell) return;
    const cut = pc.intersection([poly], [[cell]]);
    regions[names[i]].push(...cut);
  });
}
// path strings, light simplification
const simplify = ring => { const out = [ring[0]]; for (const p of ring.slice(1)) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.6) out.push(p); } return out.length >= 3 ? out : ring; };
const toPath = polys => polys.map(poly => poly.map(r => 'M' + simplify(r).map(p => `${p[0]} ${p[1]}`).join('L') + 'Z').join('')).join('');
const regionPaths = Object.fromEntries(Object.entries(regions).map(([n, polys]) => [n, toPath(polys)]));
const pos = Object.fromEntries(names.map((n, i) => { const d = NUDGE[n] || [0, 0]; return [n, [Math.round(pts[i][0] + d[0]), Math.round(pts[i][1] + d[1])]]; }));

// ---------- trade map ----------
const TB = [-22, -40, 140, 52]; const TW = 1400;
const land50 = feature(read('land-50m.json'), read('land-50m.json').objects.land);
let tLand = pc.intersection((land50.features ? land50.features[0] : land50).geometry.coordinates, rect(TB));
const tproj = geoMercator().fitWidth(TW, { type: 'MultiPoint', coordinates: [[TB[0], TB[1]], [TB[2], TB[3]]] });
const TH = Math.round(tproj([TB[0], TB[1]])[1]);
const tpr = p => tproj(p).map(v => Math.round(v * 10) / 10);
const tLandPx = tLand.map(poly => poly.map(r => r.map(tpr))).filter(poly => area(poly[0]) > 4);
const tsimp = ring => { const out = [ring[0]]; for (const p of ring.slice(1)) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.2) out.push(p); } return out.length >= 3 ? out : ring; };
const tPath = tLandPx.map(poly => poly.map(r => 'M' + tsimp(r).map(p => `${p[0]} ${p[1]}`).join('L') + 'Z').join('')).join('');
// coastline stroke without the seam segments the clip leaves along straight lines
const tCoast = tLandPx.map(poly => poly.map(r => { const q = tsimp(r); let d = `M${q[0][0]} ${q[0][1]}`; for (let i = 1; i <= q.length; i++) { const a = q[i - 1], b = q[i % q.length]; const seam = (Math.abs(a[1] - b[1]) < 2.5 && Math.abs(a[0] - b[0]) > 60) || (Math.abs(a[0] - b[0]) < 2.5 && Math.abs(a[1] - b[1]) > 60); d += (seam ? 'M' : 'L') + `${b[0]} ${b[1]}`; } return d; }).join('')).join('');
const PORTS = { Europe: [-9.14, 38.72], Hadramaut: [49.12, 14.54], Gujarat: [72.62, 22.3], Goa: [73.83, 15.49], Bengal: [88.2, 22.6],
  Pasai: [97.25, 5.1], China: [113.26, 23.13], Makassar: [119.42, -5.14], Maluku: [127.38, 0.79] };
const PORT_NAME = { Europe: 'Lisbon', Hadramaut: 'Mukalla', Gujarat: 'Cambay', Goa: 'Goa', Bengal: 'Hooghly', Pasai: 'Pasai', China: 'Canton', Makassar: 'Makassar', Maluku: 'Ternate' };
const HUB = [102.25, 2.2];
const WEST = [[100.0, 4.2], [94.5, 5.8], [86, 5.6], [80.8, 5.2]];
const LANES = {
  Pasai: [HUB, [100.5, 3.6], [98.5, 4.8], PORTS.Pasai],
  Bengal: [HUB, [100.0, 4.2], [96.0, 7.5], [92.5, 13.5], [90.0, 19.5], PORTS.Bengal],
  Goa: [HUB, ...WEST, [76.5, 8.0], [74.5, 12.5], PORTS.Goa],
  Gujarat: [HUB, ...WEST, [76.5, 8.0], [72.5, 14.5], [70.5, 20.0], PORTS.Gujarat],
  Hadramaut: [HUB, ...WEST, [72.0, 9.0], [60.0, 12.5], PORTS.Hadramaut],
  Europe: [HUB, ...WEST, [70.0, -2.0], [50.0, -20.0], [33.0, -36.0], [18.0, -37.5], [8.0, -20.0], [-6.0, 0.0], [-19.5, 15.0], [-16.5, 30.0], PORTS.Europe],
  China: [HUB, [104.3, 1.4], [107.5, 6.0], [110.0, 11.5], [111.5, 17.5], PORTS.China],
  Makassar: [HUB, [104.3, 1.0], [107.0, -3.0], [113.0, -5.5], PORTS.Makassar],
  Maluku: [HUB, [104.3, 1.0], [107.0, -3.0], [113.0, -5.5], [119.0, -6.5], [123.5, -4.0], [126.0, -1.0], PORTS.Maluku],
};
// Catmull-Rom → cubic Bézier
const smooth = ptsLL => { const p = ptsLL.map(tpr); let d = `M${p[0][0]} ${p[0][1]}`; for (let i = 0; i < p.length - 1; i++) { const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2; const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]; d += `C${c1.map(v => v.toFixed(1)).join(' ')} ${c2.map(v => v.toFixed(1)).join(' ')} ${p2[0]} ${p2[1]}`; } return d; };
const lanes = Object.fromEntries(Object.entries(LANES).map(([n, l]) => [n, smooth(l)]));
const ports = Object.fromEntries(Object.entries(PORTS).map(([n, p]) => [n, tpr(p)]));

const out = `// Generated by geo/build.mjs from Natural Earth (public domain). Do not edit by hand.
export const GEO = ${JSON.stringify({ w: W, h: H, regions: regionPaths, neutral: toPath(neutral), pos })};
export const TRADE_GEO = ${JSON.stringify({ w: TW, h: TH, land: tPath, coast: tCoast, ports, portName: PORT_NAME, hub: tpr(HUB), lanes })};
`;
fs.writeFileSync(new URL('../game/js/geo.js', import.meta.url), out);
console.log('game map', W, 'x', H, ' trade map', TW, 'x', TH, ' size', (out.length / 1024).toFixed(0), 'KB');
console.log('empty regions:', Object.entries(regionPaths).filter(([, v]) => !v).map(([k]) => k));
