// The land tiles: 10 x 10 squares each, the same as the printed ones.
const G = { '.': 'padang', '^': 'bukit', T: 'hutan', '~': 'paya', '#': 'sungai', '=': 'jambatan', K: 'kampung' };
export const TILES = {
  1: { nama: 'Tanah Tinggi', t: ['..........', '..........', '.^^.......', '.^^^...T..', '..^...TT..', '..........', '......^...', '..K..^^^..', '..........', '..........'] },
  2: { nama: 'Sungai', t: ['....##....', '....#.....', '....=.....', '....##..K.', '.....#....', '.TT..#....', '.T..##....', '....=.....', '....#.....', '....##....'] },
  3: { nama: 'Bendang', t: ['....##....', '....#.....', '...~#~....', '..~~~~....', '...~~.....', '..........', '..........', '......K...', '.TT.......', '..........'] },
  4: { nama: 'Selekoh', t: ['....##....', '....#..K..', '....=.....', '....##....', '.....##=##', '.........#', '..^^......', '..^^...T..', '.......TT.', '..........'] },
  5: { nama: 'Cabang', t: ['....##....', '....#.....', '....=...T.', '....#...T.', '....##=###', '....#....#', '....=.....', '.K..#.....', '....#.....', '....##....'] },
  6: { nama: 'Padang', t: ['..........', '..T.......', '..TT......', '.......K..', '..........', '..........', '.^^.......', '.^^....T..', '...K......', '..........'] },
};
export const NUMS = Object.keys(TILES).map(Number);
export const rot = (t, k) => { let a = t.map(r => [...r]); k = ((k % 4) + 4) % 4; while (k--) a = a[0].map((_, x) => a.map(r => r[x]).reverse()); return a.map(r => r.join('')); };
// a layout is a list of [tile, quarter turns clockwise]. bad: the joins where a river meets dry land
export function build(lay) {
  const T = lay.map(([n, k]) => rot(TILES[n].t, k)), bad = []; for (let i = 0; i + 1 < T.length; i++) if ((T[i][4][9] === '#') !== (T[i + 1][4][0] === '#')) bad.push(i);
  return { bad, map: { w: 10 * T.length, lay, g: [...T[0].map((_, y) => T.map(t => t[y]).join('')).join('')].map(c => G[c]) } };
}
export const turnAll = lay => lay.map(([n, k]) => [n, (k + 2) % 4]).reverse(); // the whole board seen from the other long side
export function randomLay(n, r = Math.random) { for (;;) { const o = [...NUMS]; for (let i = 5; i; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } const l = o.slice(0, n).map(q => [q, Math.floor(r() * 4)]); if (!build(l).bad.length) return l; } }
