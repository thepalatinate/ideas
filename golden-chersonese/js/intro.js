// Front-page backdrop: a procession of Malay, Siamese and Dutch soldiers and a Siamese war elephant,
// walking left to right through drifting smoke. Drawn in The Palatine's vignette style:
// flat fills, fine ink outlines, cream and gold.
const INK = '#2a201b', CREAM = '#efe6cf', GOLD = '#c99a3a', RED = '#a3161b', SKIN = '#b07a52', SKIN2 = '#9a6844';
const W = 1600, H = 420, GROUND = 380;

// one leg: swings about the hip; phase 0 or 1 gives the opposite leg
function leg(hx, hy, len, w, fill, foot, phase, swing = 20, dur = 0.9) {
  const v = phase ? `${-swing};${swing};${-swing}` : `${swing};${-swing};${swing}`;
  const vals = v.split(';').map(a => `${a} ${hx} ${hy}`).join(';');
  return `<g><animateTransform attributeName="transform" type="rotate" values="${vals}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>
    <rect x="${hx - w / 2}" y="${hy}" width="${w}" height="${len}" rx="${w / 2.4}" fill="${fill}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M${hx - w / 2 - 1} ${hy + len - 2} h${w + 9} a3 3 0 0 1 0 6 h-${w + 9} z" fill="${foot}" stroke="${INK}" stroke-width="1.2"/></g>`;
}
const bob = (inner, dur = 0.45, amp = 2.5) => `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -${amp};0 0" dur="${dur}s" repeatCount="indefinite"/>${inner}</g>`;

// figures face right, feet at y = 0
function malay(kind = 'spear') {
  const back = leg(-4, -78, 74, 12, '#3a2a24', SKIN2, 1, 13);
  const front = leg(4, -78, 74, 12, '#3a2a24', SKIN2, 0, 13);
  const weapon = kind === 'banner'
    ? `<line x1="20" y1="-232" x2="20" y2="-30" stroke="${INK}" stroke-width="3"/><path d="M21 -230 C50 -224 66 -212 92 -214 C70 -200 64 -190 92 -178 C64 -178 46 -186 21 -184 Z" fill="${RED}" stroke="${INK}" stroke-width="1.3"/><path d="M30 -214 C44 -210 54 -206 66 -206" fill="none" stroke="${GOLD}" stroke-width="1.6"/><circle cx="20" cy="-235" r="3.5" fill="${GOLD}" stroke="${INK}" stroke-width="1"/>`
    : `<line x1="22" y1="-226" x2="22" y2="-6" stroke="${INK}" stroke-width="2.6"/><path d="M22 -248 q6 10 0 22 q-6 -12 0 -22z" fill="${CREAM}" stroke="${INK}" stroke-width="1.2"/><rect x="18" y="-228" width="8" height="4" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>`;
  const body = `
    <path d="M-17 -150 L17 -150 L20 -92 L-20 -92 Z" fill="#2f5a46" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-22 -98 L22 -98 L24 -62 L-24 -62 Z" fill="${RED}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-22 -86 L24 -86 M-23 -74 L24 -74" stroke="${GOLD}" stroke-width="1.6"/>
    <path d="M14 -92 c6 -4 10 -14 6 -20" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="20" cy="-113" r="2.6" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>
    <path d="M10 -146 C22 -132 22 -118 20 -104" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M10 -146 C22 -132 22 -118 20 -104" fill="none" stroke="#2f5a46" stroke-width="4.6" stroke-linecap="round"/>
    <rect x="-4" y="-160" width="8" height="12" fill="${SKIN}" stroke="${INK}" stroke-width="1"/>
    <circle cx="2" cy="-172" r="13" fill="${SKIN}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-13 -176 C-12 -192 14 -194 16 -178 L20 -186 L12 -170 C4 -176 -6 -176 -13 -172 Z" fill="${RED}" stroke="${INK}" stroke-width="1.3"/>
    <path d="M-10 -184 C0 -190 10 -188 16 -180" fill="none" stroke="${GOLD}" stroke-width="1.4"/>`;
  return back + bob(body + weapon) + front;
}
function dutch() {
  const back = leg(-4, -66, 62, 11, CREAM, '#2a201b', 1, 14, 0.8);
  const front = leg(4, -66, 62, 11, CREAM, '#2a201b', 0, 14, 0.8);
  const body = `
    <line x1="18" y1="-112" x2="-48" y2="-212" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><line x1="18" y1="-112" x2="-48" y2="-212" stroke="#6b4a2b" stroke-width="2"/>
    <path d="M14 -112 l10 4 l-4 8 l-10 -4z" fill="#6b4a2b" stroke="${INK}" stroke-width="1"/>
    <path d="M-19 -150 L19 -150 L24 -60 L-24 -60 Z" fill="#2c4258" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-15 -150 L17 -66" stroke="${CREAM}" stroke-width="4"/><path d="M-15 -150 L17 -66" stroke="${INK}" stroke-width=".8" stroke-dasharray="2 5"/>
    <g fill="${GOLD}"><circle cx="2" cy="-134" r="1.8"/><circle cx="2" cy="-120" r="1.8"/><circle cx="2" cy="-106" r="1.8"/><circle cx="2" cy="-92" r="1.8"/></g>
    <path d="M10 -144 C22 -132 22 -120 18 -112" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M10 -144 C22 -132 22 -120 18 -112" fill="none" stroke="#2c4258" stroke-width="4.6" stroke-linecap="round"/>
    <rect x="-9" y="-156" width="18" height="7" rx="2" fill="${CREAM}" stroke="${INK}" stroke-width="1"/>
    <circle cx="2" cy="-168" r="12" fill="#e2b08c" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-24 -176 C-10 -182 16 -182 30 -176 C20 -172 -14 -172 -24 -176Z" fill="${INK}"/><path d="M-10 -178 C-10 -196 14 -198 14 -178 Z" fill="${INK}"/>
    <path d="M12 -192 C24 -200 30 -196 34 -188" fill="none" stroke="${CREAM}" stroke-width="2.4" stroke-linecap="round"/>`;
  return back + bob(body, 0.4, 2) + front;
}
function siamese() {
  const back = leg(-4, -76, 72, 12, SKIN, SKIN2, 1, 13);
  const front = leg(4, -76, 72, 12, SKIN, SKIN2, 0, 13);
  const body = `
    <line x1="24" y1="-236" x2="24" y2="-8" stroke="${INK}" stroke-width="2.6"/><path d="M24 -258 C34 -248 32 -236 24 -232 C18 -240 20 -250 24 -258Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.2"/>
    <path d="M-16 -146 L16 -146 L19 -96 L-19 -96 Z" fill="${SKIN}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-14 -146 L18 -100" stroke="${RED}" stroke-width="5"/>
    <path d="M-23 -100 L23 -100 L22 -70 L14 -58 L0 -70 L-14 -58 L-22 -70 Z" fill="#7a2230" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-23 -96 L23 -96" stroke="${GOLD}" stroke-width="2"/>
    <circle cx="-14" cy="-118" r="17" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/><circle cx="-14" cy="-118" r="10" fill="#8a2c22" stroke="${INK}" stroke-width="1"/><circle cx="-14" cy="-118" r="3" fill="${GOLD}"/>
    <path d="M10 -142 C24 -130 26 -118 24 -110" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M10 -142 C24 -130 26 -118 24 -110" fill="none" stroke="${SKIN}" stroke-width="4.6" stroke-linecap="round"/>
    <circle cx="2" cy="-168" r="12" fill="${SKIN}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-12 -172 C-12 -186 16 -186 16 -172 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.3"/><path d="M-4 -184 L2 -214 L8 -184 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.2"/><path d="M-1 -196 h6 M-2 -190 h8" stroke="${INK}" stroke-width=".9"/>`;
  return back + bob(body) + front;
}
function elephant() {
  const L = (x, ph) => leg(x, -96, 92, 24, '#8d8781', '#6f6a64', ph, 15, 1.6);
  const hind = L(-70, 1) + L(52, 0), fore = L(-48, 0) + L(76, 1);
  const body = `
    <path d="M-104 -110 C-112 -170 -60 -206 0 -206 C56 -206 96 -186 108 -150 C116 -124 106 -98 90 -90 L-90 -90 C-100 -94 -104 -100 -104 -110Z" fill="#9b958e" stroke="${INK}" stroke-width="1.6"/>
    <path d="M90 -170 C128 -186 150 -160 146 -122 C144 -96 150 -70 162 -48 C166 -40 156 -34 150 -42 C134 -66 126 -94 120 -116 C110 -110 100 -118 96 -130Z" fill="#9b958e" stroke="${INK}" stroke-width="1.6"/>
    <path d="M96 -170 C76 -168 64 -144 70 -120 C76 -100 98 -98 108 -112 C112 -136 110 -156 96 -170Z" fill="#8d8781" stroke="${INK}" stroke-width="1.4"/>
    <path d="M128 -108 C146 -104 158 -96 166 -84" fill="none" stroke="${CREAM}" stroke-width="5" stroke-linecap="round"/><path d="M128 -108 C146 -104 158 -96 166 -84" fill="none" stroke="${INK}" stroke-width="1" />
    <circle cx="124" cy="-148" r="2.6" fill="${INK}"/>
    <path d="M-96 -112 C-112 -104 -116 -88 -112 -76" fill="none" stroke="${INK}" stroke-width="2"/>
    <path d="M-70 -200 L60 -200 L66 -186 L-76 -186 Z" fill="${RED}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-76 -186 C-60 -150 46 -150 66 -186" fill="${RED}" stroke="${INK}" stroke-width="1.4"/><path d="M-66 -176 C-48 -158 38 -158 56 -176" fill="none" stroke="${GOLD}" stroke-width="2"/>
    <path d="M-56 -200 L-56 -236 L44 -236 L44 -200" fill="${CREAM}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-62 -236 L50 -236 L40 -248 L-52 -248 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.3"/>
    <path d="M-46 -230 v24 M-26 -230 v24 M-6 -230 v24 M14 -230 v24 M34 -230 v24" stroke="${INK}" stroke-width=".8" opacity=".55"/>
    <line x1="-6" y1="-248" x2="-6" y2="-310" stroke="${INK}" stroke-width="2.4"/>
    <path d="M-36 -296 L-6 -312 L24 -296 Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.3"/><path d="M-30 -284 L-6 -298 L18 -284 Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.3"/><path d="M-24 -272 L-6 -284 L12 -272 Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.3"/>
    <circle cx="-6" cy="-314" r="3" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="-30" cy="-252" r="10" fill="${SKIN}" stroke="${INK}" stroke-width="1.2"/><path d="M-40 -256 C-40 -268 -20 -268 -20 -256 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1"/><path d="M-33 -266 L-30 -282 L-27 -266Z" fill="${GOLD}" stroke="${INK}" stroke-width=".9"/>
    <path d="M78 -196 C86 -206 100 -206 104 -196 L100 -176 L82 -176 Z" fill="${SKIN}" stroke="${INK}" stroke-width="1.2"/>
    <circle cx="92" cy="-212" r="9" fill="${SKIN}" stroke="${INK}" stroke-width="1.2"/><path d="M82 -216 C84 -226 100 -226 102 -216 Z" fill="${RED}" stroke="${INK}" stroke-width="1"/>
    <path d="M100 -196 C112 -192 118 -180 116 -170" fill="none" stroke="${INK}" stroke-width="2"/><path d="M114 -172 q6 -2 4 6" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  return hind + bob(body, 0.8, 1.5) + fore;
}

// the order of march, as [figure, gap before it]
const COLUMN = [
  [malay('banner'), 0], [malay(), 70], [malay(), 62], [siamese(), 110], [siamese(), 60], [elephant(), 200], [siamese(), 210],
  [dutch(), 150], [dutch(), 56], [dutch(), 56], [malay(), 150], [siamese(), 70],
];

// an endless column: copies of the order of march one period apart, sliding right by one period per loop
const SPEED = 66; // local units per second, matched to the stride of the walk cycle
function procession(rowY, scale, offset, opacity) {
  let x = 0; const fig = [];
  for (const [f, gap] of COLUMN) { x -= gap; fig.push(`<g transform="translate(${x} 0)">${f}</g>`); }
  const P = -x + 260; const span = W / scale; const copies = Math.ceil(span / P) + 2;
  const col = fig.join('');
  const reps = Array.from({ length: copies }, (_, i) => `<g transform="translate(${span + 200 - i * P} 0)">${col}</g>`).join('');
  const dur = (P / SPEED).toFixed(1);
  return `<g opacity="${opacity}" transform="translate(0 ${rowY}) scale(${scale})"><g transform="translate(${-offset} 0)">
    <g><animateTransform attributeName="transform" type="translate" from="0 0" to="${P} 0" dur="${dur}s" repeatCount="indefinite"/>${reps}</g></g></g>`;
}

export function mountIntro(el) {
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = `
  <div class="smoke">${Array.from({ length: 9 }, (_, i) => `<span style="--i:${i}"></span>`).join('')}</div>
  <svg class="parade" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="1180" cy="150" r="96" fill="#f0d2b8" opacity=".55"/><circle cx="1180" cy="150" r="122" fill="none" stroke="${GOLD}" stroke-width="1" stroke-dasharray="2 7" opacity=".7"/>
    <path d="M0 300 C160 270 300 290 460 276 C640 260 760 300 940 282 C1120 264 1260 294 1600 270 V420 H0Z" fill="#8f3b44" opacity=".55"/>
    ${procession(338, 0.5, 700, 0.55)}
    <path d="M0 352 C220 340 420 360 640 350 C880 340 1100 362 1600 346 V420 H0Z" fill="#7c2f39"/>
    <path d="M0 352 C220 340 420 360 640 350 C880 340 1100 362 1600 346" fill="none" stroke="${GOLD}" stroke-width="1" opacity=".5"/>
    ${procession(GROUND + 18, 0.82, 0, 1)}
  </svg>`;
  if (reduce) el.querySelector('svg').pauseAnimations?.();
}
export function stopIntro(el) { el?.querySelector('svg')?.pauseAnimations?.(); }
