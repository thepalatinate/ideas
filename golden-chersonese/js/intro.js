// Front-page backdrop in the manner of a Total War menu: dark silhouettes of a marching column of Malay,
// Siamese and Dutch troops with a Siamese war elephant, against a smoky maroon sky, with a vignette.
// Every figure is built from anatomical outlines (smoothed contours), not tubes.
const W = 1600, H = 540;
const SPEED = 66;   // walker speed, local units per second
const STEP = 1.2;   // seconds per stride cycle, matched to SPEED

// ---------- drawing helpers ----------
const f1 = v => +v.toFixed(1);
// closed Catmull-Rom curve through points → smooth outline
function smooth(pts) {
  const n = pts.length; let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + 'Z';
}
const shape = (pts, sx = 1, sy = 1, dx = 0, dy = 0) => `<path d="${smooth(pts.map(([x, y]) => [x * sx + dx, y * sy + dy]))}"/>`;
const rotAnim = (vals, dur, begin, kt) => `<animateTransform attributeName="transform" type="rotate" values="${vals.join(';')}" keyTimes="${kt}" dur="${dur}s" begin="${f1(begin)}s" repeatCount="indefinite"/>`;
// a limb segment drawn along a fixed line from p1 to p2 (shape is defined pointing down +y, length L)
function seg(x1, y1, x2, y2, S, k = 1) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); const deg = Math.atan2(dy, dx) * 180 / Math.PI - 90;
  return `<g transform="translate(${f1(x1)} ${f1(y1)}) rotate(${f1(deg)}) scale(${k} ${f1(L / S.L)})">${shape(S.p)}</g>`;
}

// ---------- anatomy (human scale: hip at y = -96, head top near -185) ----------
const THIGH = { L: 47, p: [[8, -3], [10, 9], [10.6, 22], [8.6, 36], [6.6, 47], [-7, 48.5], [-7.6, 38], [-9, 24], [-9.6, 10], [-9, -3]] };
const SHIN = { L: 45, p: [[6, 0], [5.6, 12], [4.6, 28], [3.4, 41], [3.2, 45], [-3.4, 45], [-4.2, 37], [-7.6, 18], [-8.1, 8], [-6.6, 0]] };
const FOOT = [[3.4, 41], [8, 46], [15, 49], [16.6, 51.5], [14, 52.6], [-4, 52.6], [-6.4, 50], [-5, 43]];
const UARM = { L: 30, p: [[6.4, -2], [7, 8], [5.6, 18], [4.2, 30], [-4, 30], [-5, 20], [-6.4, 9], [-7, -2]] };
const FARM = { L: 27, p: [[4.2, 0], [4.8, 6], [3.8, 17], [2.7, 27], [-2.6, 27], [-3.2, 17], [-4.5, 6], [-4.2, 0]] };
const FIST = [[-6, -3.6], [-2, -5.2], [1.5, -5.6], [3.4, -4.6], [5.2, -5.2], [7.2, -3.2], [7.6, -0.4], [7.4, 2.6], [5.6, 4.6], [1, 4.8], [-4, 4.2], [-6.6, 1.6]];
const KT = '0;.25;.5;.7;.85;1';
const THIGH_A = [-14, -3, 12, 2, -11, -14], KNEE_A = [3, 8, 16, 50, 18, 3];

// a walking leg; wt/ws widen the thigh and shin for clothing (baggy seluar, breeches, stockings)
function leg(hx, hy, { phase = 0, wt = 1, ws = 1, dur = STEP } = {}) {
  const b = -phase * dur;
  return `<g transform="translate(${hx} ${hy})"><g>${rotAnim(THIGH_A, dur, b, KT)}${shape(THIGH.p, wt)}<circle cx="0" cy="0" r="${9 * wt}"/>
    <g transform="translate(0 ${THIGH.L})"><g>${rotAnim(KNEE_A, dur, b, KT)}<circle cx="-0.4" cy="0" r="${f1(6.6 * Math.max(wt * 0.85, ws))}"/>${shape(SHIN.p, ws)}${shape(FOOT)}</g></g></g></g>`;
}
// the free arm, swinging opposite the legs
function swingArm(sx, sy, phase, dur = STEP, k = 1) {
  const b = -phase * dur;
  return `<g transform="translate(${sx} ${sy}) scale(${k})"><g>${rotAnim([-20, 0, 18, 0, -20], dur, b, '0;.25;.5;.75;1')}${shape(UARM.p)}
    <g transform="translate(0 ${UARM.L})"><g>${rotAnim([-8, -12, -22, -12, -8], dur, b, '0;.25;.5;.75;1')}${shape(FARM.p)}${shape(FIST, 1, 1, 0.5, FARM.L + 3)}</g></g></g></g>`;
}
// the arm that carries a weapon in front (static pose, shoulder → elbow → fist)
const holdArm = (sx, sy, ex, ey, hx, hy, k = 1) => `${seg(sx, sy, ex, ey, UARM, k)}${seg(ex, ey, hx, hy, FARM, k)}<g transform="translate(${hx} ${hy}) scale(${k})">${shape(FIST)}</g>`;
const bob = (inner, dur = STEP, amp = 2.4) => `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -${amp};0 0;0 -${amp};0 0" keyTimes="0;.25;.5;.75;1" dur="${dur}s" repeatCount="indefinite"/>${inner}</g>`;

// ---------- upper bodies, drawn at full size (hips at y = 0, head top near -441) ----------
const HEAD = `M-44 -372 C-50 -420 -16 -446 14 -441 C50 -437 67 -411 65 -385 L69 -369 C72 -361 80 -352 85 -344 L73 -339 C75 -332 73 -327 69 -323 C71 -317 69 -311 61 -307 C49 -300 35 -302 27 -300 C25 -290 27 -280 31 -268`;
const TRUNK = `C61 -254 92 -232 101 -202 C107 -160 99 -108 93 -50 L91 20 L-86 20 C-90 -60 -98 -140 -94 -190 C-88 -228 -72 -250 -42 -262 C-31 -280 -35 -300 -41 -320 C-47 -340 -45 -360 -44 -372Z`;
const BODY = `<path d="${HEAD} ${TRUNK}"/><path d="M-60 -262 C-30 -282 40 -282 76 -256 C70 -244 56 -240 40 -242 C10 -246 -30 -246 -60 -262Z"/>`;
const GEAR = {
  dutch: `<path d="M-70 -276 C-40 -298 40 -300 80 -276 C62 -256 30 -248 8 -250 C-20 -248 -50 -256 -70 -276Z"/>
    <path d="M-124 -398 C-60 -416 92 -418 154 -400 C122 -384 -82 -382 -124 -398Z"/><path d="M-42 -404 C-46 -458 -14 -482 22 -480 C58 -478 74 -452 70 -404Z"/>
    <path d="M44 -470 C88 -524 152 -524 180 -488 C144 -502 96 -494 54 -456Z"/>`,
  malay: `<path d="M-52 -390 C-58 -420 -50 -446 -20 -462 C10 -474 46 -468 66 -446 C76 -430 74 -412 70 -396 C40 -402 -14 -402 -52 -390Z"/>
    <path d="M30 -468 C44 -486 60 -496 80 -502 C74 -484 68 -466 60 -452Z"/>
    <path d="M-54 -398 C-30 -408 30 -410 72 -402 L72 -392 C30 -400 -30 -398 -54 -388Z"/>`,
  siamese: `<path d="M-50 -378 C-60 -428 -24 -456 16 -454 C56 -452 76 -426 70 -380 C72 -400 44 -410 14 -410 C-16 -410 -42 -400 -50 -378Z"/>
    <path d="M-30 -446 L-46 -460 L-20 -476 L-34 -496 L-8 -510 L-20 -532 L2 -548 L-6 -574 L14 -700 L34 -574 L26 -548 L48 -532 L36 -510 L62 -496 L48 -476 L74 -460 L58 -446Z"/>
    <path d="M-48 -384 C-70 -366 -74 -334 -66 -306 C-56 -330 -50 -350 -40 -366Z"/>`,
};
const SHIELD = `<circle cx="-112" cy="-190" r="112"/>`;
const upper = (inner, s = 0.2) => `<g transform="translate(0 -96) scale(${s})">${inner}</g>`;

// ---------- the walking troops (face right, feet at y = 0) ----------
function malay({ banner = false, phase = 0 } = {}) {
  const legs = [leg(-3, -96, { phase: phase + 0.5, wt: 1.2, ws: 1.25 }), leg(3, -96, { phase, wt: 1.2, ws: 1.25 })];
  const hips = `<path d="M-18 -106 L19 -106 C23 -94 26 -82 29 -70 C11 -64 -9 -64 -26 -70 C-24 -82 -21 -94 -18 -106Z"/><path d="M-17 -108 h35 v6 h-35z"/>`;
  const weapon = banner
    ? `<g>${rotAnim(['-2 33 -114', '2 33 -114', '-2 33 -114'], 2.4, 0, '0;.5;1')}<rect x="31.6" y="-262" width="2.8" height="250"/><circle cx="33" cy="-265" r="4"/>
        <path d="M34 -258 C62 -252 80 -238 110 -242 C88 -226 84 -214 110 -200 C82 -202 60 -210 34 -208Z"><animate attributeName="d" dur="2.4s" repeatCount="indefinite" values="M34 -258 C62 -252 80 -238 110 -242 C88 -226 84 -214 110 -200 C82 -202 60 -210 34 -208Z;M34 -258 C62 -262 82 -246 110 -236 C90 -224 82 -210 110 -196 C82 -194 58 -204 34 -208Z;M34 -258 C62 -252 80 -238 110 -242 C88 -226 84 -214 110 -200 C82 -202 60 -210 34 -208Z"/></path></g>`
    : `<rect x="31.8" y="-238" width="2.4" height="230"/><path d="M33 -264 C38.5 -253 38.5 -244 33 -236 C27.5 -244 27.5 -253 33 -264Z"/><path d="M30 -236 q-6 8 -2 16 q3 -8 6 -16z"/>`;
  return `<g>${swingArm(-4, -142, phase + 0.5, STEP, 1.12)}</g>` + legs[0] + bob(upper(BODY + GEAR.malay) + `<path d="M18 -108 c4 -3 6 -8 4 -13 l2.4 -0.6 c2 6 -0.4 12 -5 15z"/>` + hips + holdArm(6, -142, 12, -118, 33, -114, 1.12) + weapon) + legs[1];
}
function siamese({ glaive = false, phase = 0 } = {}) {
  const legs = [leg(-3, -96, { phase: phase + 0.5, wt: 1.12 }), leg(3, -96, { phase, wt: 1.12 })];
  const hips = `<path d="M-18 -106 L19 -106 L23 -80 C15 -74 6 -76 2 -82 C-4 -76 -13 -74 -21 -80Z"/><path d="M-17 -108 h35 v6 h-35z"/>`;
  const weapon = glaive
    ? `<rect x="32.8" y="-236" width="2.6" height="226"/><path d="M34 -236 C46 -246 52 -262 46 -284 C42 -270 36 -258 32 -250Z"/>`
    : `<rect x="32.8" y="-244" width="2.4" height="236"/><path d="M34 -270 C39 -260 39 -251 34 -242 C29 -251 29 -260 34 -270Z"/>`;
  return legs[0] + bob(upper(SHIELD + BODY + GEAR.siamese) + hips + holdArm(6, -142, 12, -118, 34, -114) + weapon) + legs[1];
}
function dutch({ pike = false, phase = 0 } = {}) {
  const legs = [leg(-3, -96, { phase: phase + 0.5, wt: 1.08, ws: 0.88 }), leg(3, -96, { phase, wt: 1.08, ws: 0.88 })];
  const hips = `<path d="M-17 -108 C-23 -96 -27 -86 -28 -74 C-10 -69 12 -69 28 -74 C26 -86 23 -96 18 -108Z"/>
    <path d="M-20 -102 l-26 32 l3.5 3 l26 -31z"/><path d="M-14 -102 h5 v9 h-5z M-6 -102 h5 v9 h-5z M2 -102 h5 v9 h-5z"/>`;
  const weapon = pike
    ? `${holdArm(6, -142, 12, -118, 33, -116)}<rect x="31.8" y="-330" width="2.6" height="322"/><path d="M33 -350 l4 20 h-8z"/>`
    : `${holdArm(6, -142, 14, -122, 26, -118)}<g transform="rotate(-34 27 -117)"><path d="M20 -123 h14 l3 11 h-14z"/><rect x="25" y="-242" width="4.2" height="122"/></g>`;
  return (pike ? '' : `<g>${swingArm(-4, -142, phase + 0.5)}</g>`) + legs[0] + bob(upper(BODY + GEAR.dutch) + hips + weapon) + legs[1];
}

// ---------- Asian war elephant (feet at y = 0, back near -322) ----------
const E_UP = { L: 80, p: [[23, -6], [25, 28], [20, 60], [17, 80], [-17, 80], [-21, 56], [-25, 26], [-23, -6]] };
const E_LOW = { L: 90, p: [[17, 0], [16, 38], [17, 72], [22, 86], [24, 90], [-22, 90], [-21, 82], [-16, 52], [-17, 14], [-17, 0]] };
const H_UP = { L: 82, p: [[26, -8], [29, 26], [23, 62], [18, 82], [-17, 82], [-23, 64], [-30, 30], [-28, -8]] };
const H_LOW = { L: 88, p: [[18, 0], [15, 30], [17, 70], [22, 84], [24, 88], [-22, 88], [-20, 76], [-21, 50], [-14, 26], [-17, 0]] };
function eLeg(x, phase, hind, T) {
  const b = -phase * T, kt = '0;.25;.5;.75;1';
  const U = hind ? H_UP : E_UP, Lo = hind ? H_LOW : E_LOW;
  return `<g transform="translate(${x} -170)"><g>${rotAnim([-9, -3, 9, 3, -9], T, b, kt)}${shape(U.p)}
    <g transform="translate(0 ${U.L})"><g>${rotAnim(hind ? [0, 2, 5, 16, 0] : [0, 1, 3, -12, 0], T, b, kt)}<circle cx="0" cy="0" r="18"/>${shape(Lo.p)}</g></g></g></g>`;
}
function elephant() {
  const T = 1.8;
  const far = eLeg(-92, 0.75, true, T) + eLeg(96, 0.5, false, T), near = eLeg(-118, 0.25, true, T) + eLeg(72, 0, false, T);
  const body = `
    <path d="M-150 -250 C-150 -292 -112 -318 -60 -322 C-20 -326 20 -318 50 -306 C74 -300 92 -300 108 -306 C124 -330 152 -344 176 -334
      C196 -326 206 -304 203 -284 C200 -262 206 -244 210 -226 C216 -190 220 -140 222 -100 C224 -60 226 -30 236 -14 C242 -6 251 -8 251 -17
      C251 -25 243 -25 240 -31 C232 -46 230 -80 228 -110 C226 -150 222 -184 214 -206 C206 -214 196 -214 188 -208 C176 -200 168 -196 158 -200
      C146 -190 136 -176 128 -168 C120 -150 112 -142 100 -138 C60 -120 -40 -118 -100 -134 C-128 -142 -146 -162 -152 -192 C-156 -214 -154 -234 -150 -250Z"/>
    <path d="M152 -312 C130 -306 118 -278 122 -250 C126 -226 140 -208 158 -212 C168 -236 168 -278 160 -302Z"/>
    <path d="M192 -210 C216 -206 236 -192 248 -168 l-6 3 C230 -186 212 -198 190 -202Z"/>
    <path d="M-148 -246 C-158 -214 -160 -176 -156 -138 l-7 -2 l9 -22 l8 22 l-4 1 C-151 -178 -150 -214 -143 -244Z"/>
    <path d="M-104 -318 C-60 -330 40 -326 66 -306 L72 -290 L-110 -296Z"/>
    <path d="M-112 -296 C-104 -262 -98 -246 -90 -232 L-76 -244 L-62 -232 L-48 -244 L-34 -232 L-20 -244 L-6 -232 L8 -244 L22 -232 L36 -244 L50 -232 C58 -246 64 -270 70 -292Z"/>
    <path d="M-88 -318 L-88 -366 L-80 -366 L-80 -330 L10 -330 L10 -366 L18 -366 L18 -318Z"/><path d="M-98 -366 L28 -366 L14 -380 L-84 -380Z"/>
    <g transform="translate(-58 -330) scale(0.1)">${BODY}${GEAR.siamese}</g>
    <rect x="-37" y="-468" width="3" height="90"/>
    <path d="M-74 -448 L-36 -470 L2 -448Z"/><path d="M-66 -430 L-36 -450 L-6 -430Z"/><path d="M-58 -414 L-36 -432 L-14 -414Z"/><circle cx="-36" cy="-472" r="3"/>
    <g transform="translate(120 -300) scale(0.1)">${BODY}<path d="M-50 -392 C-60 -432 -20 -458 20 -454 C56 -450 74 -426 70 -398 C40 -402 -14 -402 -50 -392Z"/></g>
    <path d="M118 -306 C112 -290 112 -276 118 -262 l8 0 C122 -276 122 -290 126 -304Z"/>
    <path d="M128 -322 l34 8 l-1 4 l-34 -8z"/><path d="M160 -316 q10 -2 9 9 l-3 0 q0 -6 -6 -5z"/>`;
  return far + bob(body, T / 2, 1.8) + near;
}

const FIG = {
  malay: p => malay({ phase: p }), banner: p => malay({ banner: true, phase: p }), siamese: p => siamese({ phase: p }),
  glaive: p => siamese({ glaive: true, phase: p }), musket: p => dutch({ phase: p }), pike: p => dutch({ pike: true, phase: p }), elephant: () => elephant(),
};
// order of march: [figure, gap ahead of it, stride phase] — small phase differences so ranks don't step in lockstep
const COLUMN = [['banner', 0, 0], ['malay', 64, .15], ['malay', 58, .35], ['malay', 60, .55], ['glaive', 120, .1], ['siamese', 58, .4],
  ['elephant', 280, 0], ['siamese', 300, .25], ['siamese', 58, .6], ['pike', 150, .05], ['musket', 60, .3], ['musket', 56, .55], ['musket', 56, .8],
  ['malay', 150, .2], ['malay', 58, .45]];

function procession(rowY, scale, offset, fill, opacity, spread = 1) {
  let x = 0; const parts = [];
  for (const [k, gap, ph] of COLUMN) { x -= gap * spread; parts.push(`<g transform="translate(${f1(x)} 0)">${FIG[k](ph)}</g>`); }
  const P = -x + 320; const span = W / scale; const copies = Math.ceil(span / P) + 2; const col = parts.join('');
  const reps = Array.from({ length: copies }, (_, i) => `<g transform="translate(${f1(span + 280 - i * P)} 0)">${col}</g>`).join('');
  return `<g fill="${fill}" opacity="${opacity}" transform="translate(0 ${rowY}) scale(${scale})"><g transform="translate(${-offset} 0)">
    <g><animateTransform attributeName="transform" type="translate" from="0 0" to="${f1(P)} 0" dur="${(P / SPEED).toFixed(1)}s" repeatCount="indefinite"/>${reps}</g></g></g>`;
}

// ---------- foreground rank: upper bodies at full size, cut off at the hips ----------
const breathe = inner => `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -7;0 0;0 -7;0 0" keyTimes="0;.25;.5;.75;1" dur="${STEP}s" repeatCount="indefinite"/>
  <g><animateTransform attributeName="transform" type="rotate" values="-0.8 0 0;0.8 0 0;-0.8 0 0" dur="${STEP * 2}s" repeatCount="indefinite"/>${inner}</g></g>`;
const bigArm = (hx, hy, k = 5.4) => holdArm(46, -226, 92, -112, hx - 24, hy + 8, k * 1.05).replace(/scale\((\d+\.?\d*)\)">(<path[^>]*>)$/, (m, a, p) => `scale(${(a * 0.82).toFixed(2)})">${p}`);
const BUST = {
  musket: () => breathe(`${BODY}${GEAR.dutch}<g transform="rotate(-58 104 -196)"><path d="M70 -212 L152 -208 L158 -186 L74 -180Z"/><rect x="150" y="-206" width="760" height="15" rx="5"/></g>${bigArm(104, -196)}`),
  pike: () => breathe(`${BODY}${GEAR.dutch}<rect x="152" y="-980" width="13" height="1000"/><path d="M158 -1040 l12 58 h-24z"/>${bigArm(158, -170)}`),
  malay: (banner = false) => breathe(`${BODY}${GEAR.malay}
    ${banner
      ? `<g>${rotAnim(['-1.5 160 -170', '1.5 160 -170', '-1.5 160 -170'], 2.6, 0, '0;.5;1')}<rect x="153" y="-940" width="14" height="960"/><circle cx="160" cy="-948" r="14"/>
         <path d="M166 -924 C266 -904 336 -856 450 -868 C370 -810 352 -770 450 -716 C344 -726 262 -756 166 -748Z"><animate attributeName="d" dur="2.6s" repeatCount="indefinite" values="M166 -924 C266 -904 336 -856 450 -868 C370 -810 352 -770 450 -716 C344 -726 262 -756 166 -748Z;M166 -924 C266 -936 340 -880 450 -846 C374 -800 350 -760 450 -700 C344 -700 256 -736 166 -748Z;M166 -924 C266 -904 336 -856 450 -868 C370 -810 352 -770 450 -716 C344 -726 262 -756 166 -748Z"/></path></g>`
      : `<rect x="154" y="-900" width="12" height="920"/><path d="M160 -1010 C182 -968 182 -930 160 -896 C138 -930 138 -968 160 -1010Z"/><path d="M152 -896 q-26 32 -10 66 q12 -34 26 -66z"/>`}
    ${bigArm(160, -170, 6.2)}`),
  siamese: (glaive = false) => breathe(`${SHIELD}${BODY}${GEAR.siamese}
    ${glaive
      ? `<rect x="154" y="-880" width="12" height="900"/><path d="M160 -880 C212 -914 238 -980 212 -1060 C196 -1000 170 -960 148 -930Z"/>`
      : `<rect x="154" y="-900" width="12" height="920"/><path d="M160 -1000 C180 -962 180 -930 160 -900 C140 -930 140 -962 160 -1000Z"/>`}
    ${bigArm(160, -170)}`),
};
const NEAR = [['musket', 0], ['malay', 640], ['glaive', 700], ['banner', 760], ['siamese', 660], ['pike', 720], ['malay', 700], ['musket', 680]];
const NEAR_H = 900, NEAR_S = 1.18;
function nearRank() {
  let x = 0; const parts = [];
  for (const [k, gap] of NEAR) { x -= gap; const f = k === 'banner' ? BUST.malay(true) : k === 'glaive' ? BUST.siamese(true) : k === 'siamese' ? BUST.siamese(false) : k === 'malay' ? BUST.malay(false) : BUST[k](); parts.push(`<g transform="translate(${x} 0)">${f}</g>`); }
  const P = -x + 700; const copies = Math.ceil(W / NEAR_S / P) + 2; const col = parts.join('');
  const reps = Array.from({ length: copies }, (_, i) => `<g transform="translate(${f1(W / NEAR_S + 300 - i * P)} 0)">${col}</g>`).join('');
  return `<svg class="giants" viewBox="0 0 ${W} ${NEAR_H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="#14050a" transform="translate(0 ${NEAR_H + 30}) scale(${NEAR_S})"><g><animateTransform attributeName="transform" type="translate" from="0 0" to="${P} 0" dur="${(P / 95).toFixed(1)}s" repeatCount="indefinite"/>${reps}</g></g></svg>`;
}

export function mountIntro(el) {
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = `
  <div class="smoke back">${Array.from({ length: 8 }, (_, i) => `<span style="--i:${i}"></span>`).join('')}</div>
  <svg class="parade" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g transform="translate(0 80)">
    <defs><radialGradient id="sunglow"><stop offset="0" stop-color="#f6dcc6" stop-opacity=".85"/><stop offset=".45" stop-color="#f0c8b0" stop-opacity=".35"/><stop offset="1" stop-color="#f0c8b0" stop-opacity="0"/></radialGradient></defs>
    <circle cx="1120" cy="250" r="260" fill="url(#sunglow)"/>
    <path d="M0 330 C180 300 320 318 480 306 C660 292 780 326 960 312 C1140 298 1290 322 1600 300 V460 H0Z" fill="#7d3540" opacity=".55"/>
    ${procession(378, 0.7, 900, '#5a2129', 0.65, 1.1)}
    <path d="M0 386 C240 374 460 392 700 384 C940 376 1160 396 1600 380 V460 H0Z" fill="#6e2b35"/>
    ${procession(452, 1.25, 0, '#2a0b11', 0.95, 1.5)}
    <path d="M0 438 C300 434 700 442 1000 437 C1250 433 1450 440 1600 436 V460 H0Z" fill="#26090e"/></g>
  </svg>
  ${nearRank()}
  <div class="smoke front">${Array.from({ length: 5 }, (_, i) => `<span style="--i:${i + 3}"></span>`).join('')}</div>
  <div class="vignette"></div>`;
  if (reduce) el.querySelectorAll('svg').forEach(s => s.pauseAnimations?.());
}
export function stopIntro(el) { el?.querySelectorAll('svg').forEach(s => s.pauseAnimations?.()); }
