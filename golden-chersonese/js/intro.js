// Front-page backdrop in the manner of a Total War menu: dark silhouettes of a marching column
// (Malay, Siamese and Dutch troops and a Siamese war elephant) against a smoky maroon sky, with a vignette.
const W = 1600, H = 460;
const SPEED = 66;            // local units per second
const STEP = 1.2;            // seconds per stride cycle for people (matched to SPEED)

// a tapered limb from (x1,y1) to (x2,y2), widths w1 → w2, rounded ends
function limb(x1, y1, x2, y2, w1, w2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const p = (x, y, w, s) => `${(x + nx * w / 2 * s).toFixed(1)} ${(y + ny * w / 2 * s).toFixed(1)}`;
  return `<path d="M${p(x1, y1, w1, 1)} L${p(x2, y2, w2, 1)} L${p(x2, y2, w2, -1)} L${p(x1, y1, w1, -1)}Z"/><circle cx="${x1}" cy="${y1}" r="${w1 / 2}"/><circle cx="${x2}" cy="${y2}" r="${w2 / 2}"/>`;
}
const rot = (vals, cx, cy, dur, begin = 0, keyTimes) => `<animateTransform attributeName="transform" type="rotate" values="${vals.map(v => `${v} ${cx} ${cy}`).join(';')}" ${keyTimes ? `keyTimes="${keyTimes}"` : ''} dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`;
const KT = '0;.25;.5;.7;.85;1';
const THIGH = [-14, -3, 12, 2, -11, -14], KNEE = [3, 8, 16, 50, 18, 3];

// a walking leg with a bending knee and a foot
function leg(hx, hy, { l1 = 46, l2 = 44, wt = 15, wk = 10, wa = 6.5, shoe = 'plain', phase = 0, dur = STEP, thigh = THIGH, knee = KNEE, kt = KT } = {}) {
  const kx = hx, ky = hy + l1, ax = hx, ay = ky + l2; const begin = -phase * dur;
  const foot = shoe === 'bare'
    ? `<path d="M${ax - 5} ${ay - 4} L${ax + 9} ${ay - 1} Q${ax + 14} ${ay + 1} ${ax + 12} ${ay + 4} L${ax - 5} ${ay + 4}Z"/>`
    : shoe === 'none' ? ''
    : `<path d="M${ax - 6} ${ay - 5} L${ax + 10} ${ay - 2} Q${ax + 16} ${ay} ${ax + 14} ${ay + 4} L${ax - 7} ${ay + 4} L${ax - 7} ${ay + 1}Z"/>`;
  return `<g>${rot(thigh, hx, hy, dur, begin, kt)}${limb(hx, hy, kx, ky, wt, wk)}
    <g>${rot(knee, kx, ky, dur, begin, kt)}${limb(kx, ky, ax, ay, wk, wa)}${foot}</g></g>`;
}
// a free arm swinging opposite the legs
function arm(sx, sy, { l1 = 29, l2 = 27, phase = 0.5, dur = STEP, w = 9 } = {}) {
  const ex = sx, ey = sy + l1, hx = ex + 3, hy = ey + l2; const begin = -phase * dur;
  return `<g>${rot([-20, 0, 18, 0, -20], sx, sy, dur, begin, '0;.25;.5;.75;1')}${limb(sx, sy, ex, ey, w, w * 0.8)}
    <g>${rot([-6, -10, -18, -10, -6], ex, ey, dur, begin, '0;.25;.5;.75;1')}${limb(ex, ey, hx, hy, w * 0.8, w * 0.6)}<circle cx="${hx}" cy="${hy + 2}" r="4.2"/></g></g>`;
}
const bob = (inner, dur = STEP, amp = 2.6) => `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -${amp};0 0;0 -${amp};0 0" keyTimes="0;.25;.5;.75;1" dur="${dur}s" repeatCount="indefinite"/>${inner}</g>`;
// head in profile (nose to the right), neck
const head = (x = 3, y = -171) => `<ellipse cx="${x}" cy="${y}" rx="9.5" ry="11.5"/><path d="M${x + 8} ${y - 3} l5 5 l-5 2z"/><path d="M${x + 4} ${y + 8} q4 3 1 6 l-4 -2z"/>${limb(x - 1, y + 8, x - 2, y + 18, 9, 10)}`;
// the arm that carries a weapon upright in front
const hold = (hx, hy) => `${limb(9, -146, 13, -121, 9, 7.5)}${limb(13, -121, hx - 2, hy - 1, 7.5, 6)}<circle cx="${hx}" cy="${hy}" r="4.4"/>`;

// ---------- the troops (face right, feet at y = 0) ----------
function malay({ banner = false, phase = 0 } = {}) {
  const lg = { wt: 17, wk: 12, wa: 8, shoe: 'bare' };
  const legs = [leg(-3, -96, { ...lg, phase: phase + 0.5 }), leg(3, -96, { ...lg, phase })];
  const body = `
    <path d="M-14 -151 C-18 -139 -15 -119 -11 -103 L12 -103 C15 -118 20 -136 15 -151 Q0 -157 -14 -151Z"/>
    <path d="M-14 -108 L15 -108 C19 -94 22 -80 25 -68 C9 -63 -8 -63 -23 -68 C-21 -80 -18 -94 -14 -108Z"/><path d="M-12 -110 h26 v5 h-26z"/>
    <path d="M15 -104 c6 -3 10 -9 8 -17 l3 -1 c2 9 -2 16 -9 20z"/>
    ${head()}
    <path d="M-8 -180 C-6 -191 8 -193 13 -183 L23 -198 L18 -178 C14 -174 -4 -172 -10 -174 Z"/>
    <path d="M-9 -178 C-17 -176 -21 -168 -19 -158 L-13 -167Z"/>
    ${arm(-9, -146, { phase: phase + 0.5 })}`;
  const weapon = banner
    ? `<g transform="translate(6 0)"><g>${rot([-2, 2, -2], 27, -108, 2.4)}<rect x="25.6" y="-262" width="2.8" height="250"/><circle cx="27" cy="-265" r="4"/>
        <path d="M28 -258 C56 -252 74 -238 104 -242 C82 -226 78 -214 104 -200 C76 -202 54 -210 28 -208Z"><animate attributeName="d" dur="2.4s" repeatCount="indefinite" values="M28 -258 C56 -252 74 -238 104 -242 C82 -226 78 -214 104 -200 C76 -202 54 -210 28 -208Z;M28 -258 C56 -262 76 -246 104 -236 C84 -224 76 -210 104 -196 C76 -194 52 -204 28 -208Z;M28 -258 C56 -252 74 -238 104 -242 C82 -226 78 -214 104 -200 C76 -202 54 -210 28 -208Z"/></path></g></g>`
    : `<g transform="translate(6 0)"><rect x="25.8" y="-238" width="2.4" height="230"/><path d="M27 -262 C32 -252 32 -244 27 -236 C22 -244 22 -252 27 -262Z"/><path d="M24 -236 q-6 8 -2 16 q3 -8 6 -16z"/></g>`;
  return legs[0] + bob(body + hold(33, -112) + weapon) + legs[1];
}
function siamese({ glaive = false, phase = 0 } = {}) {
  const lg = { wt: 18, wk: 12, wa: 7, shoe: 'bare' };
  const legs = [leg(-3, -94, { ...lg, phase: phase + 0.5 }), leg(3, -94, { ...lg, phase })];
  const body = `
    <path d="M-14 -151 C-18 -139 -15 -119 -11 -103 L12 -103 C15 -118 20 -136 15 -151 Q0 -157 -14 -151Z"/>
    <path d="M-13 -108 L15 -108 L22 -72 C14 -66 5 -68 0 -74 C-5 -68 -14 -66 -21 -72Z"/><path d="M-12 -110 h26 v5 h-26z"/>
    ${head()}
    <path d="M-10 -176 C-12 -190 16 -192 15 -176 Z"/><path d="M-4 -188 C-2 -204 0 -214 3 -234 C6 -214 8 -204 10 -188Z"/><path d="M-7 -194 h18 l-2 4 h-14z"/><path d="M-5 -205 h14 l-1.5 3 h-11z"/>
    <path d="M-12 -170 c-4 4 -4 10 -1 14 l3 -10z"/>
    <circle cx="-16" cy="-120" r="17"/>`;
  const weapon = glaive
    ? `<g transform="translate(6 0)"><rect x="26.8" y="-236" width="2.6" height="226"/><path d="M28 -236 C40 -246 46 -262 40 -282 C36 -268 30 -258 26 -250Z"/></g>`
    : `<g transform="translate(6 0)"><rect x="26.8" y="-244" width="2.4" height="236"/><path d="M28 -268 C33 -258 33 -250 28 -242 C23 -250 23 -258 28 -268Z"/></g>`;
  return legs[0] + bob(body + hold(34, -112) + weapon) + legs[1];
}
function dutch({ pike = false, phase = 0 } = {}) {
  const lg = { l1: 46, l2: 47, wt: 14, wk: 9, wa: 5.5 };
  const legs = [leg(-3, -97, { ...lg, phase: phase + 0.5 }), leg(3, -97, { ...lg, phase })];
  const body = `
    <path d="M-15 -152 C-20 -136 -19 -112 -17 -98 L17 -98 C20 -116 20 -138 15 -152 Q0 -158 -15 -152Z"/>
    <path d="M-13 -108 C-20 -96 -24 -86 -25 -76 C-10 -72 12 -72 25 -76 C24 -88 20 -98 14 -108Z"/>
    <path d="M-20 -104 l-24 30 l3 3 l24 -29z"/>
    <path d="M-14 -100 h5 v9 h-5z M-6 -100 h5 v9 h-5z M2 -100 h5 v9 h-5z"/>
    ${head()}
    <path d="M-24 -178 C-14 -184 18 -184 30 -177 C24 -172 -16 -172 -24 -178Z"/><path d="M-9 -180 C-10 -196 13 -198 13 -180Z"/>
    <path d="M10 -192 C18 -206 32 -206 38 -196 C30 -198 22 -196 14 -188Z"/>
    <path d="M-12 -166 c-3 6 -2 12 1 15 l2 -12z"/>`;
  const weapon = pike
    ? `${hold(33, -114)}<g transform="translate(7 0)"><rect x="24.8" y="-330" width="2.6" height="322"/><path d="M26 -348 l4 18 h-8z"/></g>`
    : `${limb(9, -146, 16, -124, 9, 7.5)}${limb(16, -124, 26, -118, 7.5, 6)}<circle cx="27" cy="-117" r="4.4"/>
       <g transform="rotate(-34 27 -117)"><path d="M21 -122 h13 l3 10 h-13z"/><rect x="25" y="-240" width="4.2" height="120"/></g>${arm(-9, -146, { phase: phase + 0.5 })}`;
  return legs[0] + bob(body + weapon) + legs[1];
}
function elephant() {
  const T = 1.45, kt = '0;.25;.5;.75;1';
  const E = (x, ph, front) => leg(x, -104, { l1: 56, l2: 48, wt: 36, wk: 28, wa: 27, shoe: 'none', phase: ph, dur: T, kt,
    thigh: [-14, -4, 14, 4, -14], knee: front ? [0, 2, 6, -16, 0] : [0, 3, 8, 22, 0] }) + '';
  // gait: hind and fore of each side a quarter cycle apart
  const far = E(-96, 0.75, false) + E(84, 0.5, true), near = E(-122, 0.25, false) + E(108, 0, true);
  const body = `
    <path d="M-152 -118 C-154 -182 -96 -214 -22 -214 C40 -216 84 -206 108 -186 C122 -204 154 -208 172 -190 C186 -174 188 -150 182 -128
      C180 -108 184 -80 192 -54 C198 -36 202 -22 212 -16 C218 -12 220 -22 214 -27 C206 -34 200 -52 196 -72 C192 -92 184 -100 168 -104
      C156 -100 142 -100 134 -96 C122 -90 112 -86 102 -88 C70 -72 -60 -70 -112 -78 C-136 -82 -152 -96 -152 -118Z"/>
    <path d="M150 -102 C174 -96 190 -84 198 -70 l-4 2 C186 -80 170 -92 148 -96Z"/>
    <path d="M104 -178 C88 -166 86 -132 98 -98 C102 -92 108 -94 110 -100 C104 -126 106 -150 116 -172Z"/>
    <path d="M-150 -128 C-160 -110 -162 -84 -158 -62 l-5 -2 l6 -12 l5 12 l-3 0 C-154 -86 -152 -108 -146 -124Z"/>
    <path d="M-76 -212 L62 -212 L70 -196 L-84 -196Z"/>
    <path d="M-84 -196 C-76 -164 -72 -150 -66 -140 L-54 -150 L-42 -140 L-30 -150 L-18 -140 L-6 -150 L6 -140 L18 -150 L30 -140 L42 -150 L54 -140 C62 -152 66 -170 70 -196Z"/>
    <path d="M-64 -212 L-64 -254 L-56 -254 L-56 -222 L26 -222 L26 -254 L34 -254 L34 -212Z"/><path d="M-72 -254 L42 -254 L30 -266 L-60 -266Z"/>
    <rect x="-16" y="-338" width="3" height="76"/>
    <path d="M-48 -320 L-14 -340 L20 -320Z"/><path d="M-42 -304 L-14 -322 L14 -304Z"/><path d="M-36 -290 L-14 -306 L8 -290Z"/>
    <ellipse cx="-36" cy="-268" rx="8" ry="10"/><path d="M-42 -274 C-40 -288 -32 -298 -34 -308 C-28 -296 -26 -286 -28 -274Z"/>
    <path d="M84 -194 C86 -210 108 -212 112 -196 L110 -178 L86 -178Z"/><ellipse cx="99" cy="-218" rx="8" ry="10"/><path d="M91 -225 C93 -233 107 -233 109 -225Z"/>
    <path d="M106 -200 l32 14 l-2 3 l-32 -13z"/><path d="M136 -188 q9 -4 8 7 l-3 0 q0 -6 -5 -4z"/>`;
  return far + bob(body, T / 2, 1.6) + near;
}

const FIG = {
  malay: p => malay({ phase: p }), banner: p => malay({ banner: true, phase: p }), siamese: p => siamese({ phase: p }),
  glaive: p => siamese({ glaive: true, phase: p }), musket: p => dutch({ phase: p }), pike: p => dutch({ pike: true, phase: p }), elephant: () => elephant(),
};
// order of march: [figure, gap ahead of it, stride phase], with small phase differences so ranks don't step in lockstep
const COLUMN = [['banner', 0, 0], ['malay', 64, .15], ['malay', 58, .35], ['malay', 60, .55], ['glaive', 120, .1], ['siamese', 58, .4],
  ['elephant', 240, 0], ['siamese', 250, .25], ['siamese', 58, .6], ['pike', 150, .05], ['musket', 60, .3], ['musket', 56, .55], ['musket', 56, .8],
  ['malay', 150, .2], ['malay', 58, .45]];

function procession(rowY, scale, offset, fill, opacity) {
  let x = 0; const parts = [];
  for (const [k, gap, ph] of COLUMN) { x -= gap; parts.push(`<g transform="translate(${x} 0)">${FIG[k](ph)}</g>`); }
  const P = -x + 300; const span = W / scale; const copies = Math.ceil(span / P) + 2; const col = parts.join('');
  const reps = Array.from({ length: copies }, (_, i) => `<g transform="translate(${span + 260 - i * P} 0)">${col}</g>`).join('');
  return `<g fill="${fill}" opacity="${opacity}" transform="translate(0 ${rowY}) scale(${scale})"><g transform="translate(${-offset} 0)">
    <g><animateTransform attributeName="transform" type="translate" from="0 0" to="${P} 0" dur="${(P / SPEED).toFixed(1)}s" repeatCount="indefinite"/>${reps}</g></g></g>`;
}

export function mountIntro(el) {
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = `
  <div class="smoke back">${Array.from({ length: 8 }, (_, i) => `<span style="--i:${i}"></span>`).join('')}</div>
  <svg class="parade" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><radialGradient id="sunglow"><stop offset="0" stop-color="#f6dcc6" stop-opacity=".85"/><stop offset=".45" stop-color="#f0c8b0" stop-opacity=".35"/><stop offset="1" stop-color="#f0c8b0" stop-opacity="0"/></radialGradient></defs>
    <circle cx="1120" cy="250" r="260" fill="url(#sunglow)"/>
    <path d="M0 330 C180 300 320 318 480 306 C660 292 780 326 960 312 C1140 298 1290 322 1600 300 V460 H0Z" fill="#7d3540" opacity=".55"/>
    ${procession(372, 0.52, 820, '#5a2129', 0.75)}
    <path d="M0 386 C240 374 460 392 700 384 C940 376 1160 396 1600 380 V460 H0Z" fill="#6e2b35"/>
    ${procession(442, 0.86, 0, '#1f070b', 1)}
    <path d="M0 438 C300 434 700 442 1000 437 C1250 433 1450 440 1600 436 V460 H0Z" fill="#26090e"/>
  </svg>
  <div class="smoke front">${Array.from({ length: 5 }, (_, i) => `<span style="--i:${i + 3}"></span>`).join('')}</div>
  <div class="vignette"></div>`;
  if (reduce) el.querySelector('svg').pauseAnimations?.();
}
export function stopIntro(el) { el?.querySelector('svg')?.pauseAnimations?.(); }
