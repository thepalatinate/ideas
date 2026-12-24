// The 3D board: land, water, trees, village, miniatures and their animations.
import * as T from '../vendor/three.js';
import { W, H, BIG, setBoard, X, Y, FACTIONS, UNITS, rng, near4 } from './engine.js';

const HT = { padang: 0, bukit: .56, hutan: .03, paya: -.10, sungai: -.24, jambatan: -.24, kampung: .05 };
const COL = { padang: [.40, .47, .20], bukit: [.52, .46, .22], hutan: [.17, .27, .10], paya: [.25, .27, .13], sungai: [.24, .22, .15], jambatan: [.27, .24, .16], kampung: [.55, .44, .27] };
const STAND = { padang: 0, bukit: .56, hutan: .03, paya: -.05, sungai: -.15, jambatan: .055, kampung: .05 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const px = i => X(i) - (W - 1) / 2, pz = i => Y(i) - (H - 1) / 2;

export let held = false; export const hold = v => { held = v; };
export const look = (p, t) => { cam.position.set(...p); ctl.target.set(...t); ctl.update(); renderer.render(scene, cam); };
let renderer, scene, cam, ctl, box, ground, water, gridTex, gridCtx, land = null, geos = {}, men = new Map(), tweens = [], map = null, spin = false, flags = {}, treeData = [], treeMeshes = [], el, sun;
const clock = { t: performance.now() }; const time = { value: 0 }, board = { value: new T.Vector2(W, H) };

function noiseTex(n, scale, normal) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), r = rng(9), L = [];
  for (const [f, a] of [[4, .5], [8, .28], [16, .16], [32, .1]].map(q => [q[0] * scale, q[1]])) { const g = Array.from({ length: f * f }, r); L.push([f, a, g]); }
  const s = t => t * t * (3 - 2 * t), v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let o = 0; for (const [f, a, g] of L) { const u = i / n * f, w = j / n * f, a0 = u | 0, b0 = w | 0, p = s(u - a0), q = s(w - b0), G = (e, h) => g[(h % f) * f + e % f]; o += a * ((G(a0, b0) * (1 - p) + G(a0 + 1, b0) * p) * (1 - q) + (G(a0, b0 + 1) * (1 - p) + G(a0 + 1, b0 + 1) * p) * q); } v[j * n + i] = o; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, o = v[j * n + i]; if (normal) { im.data[k] = 128 + (o - v[j * n + (i + 1) % n]) * 900; im.data[k + 1] = 128 + (o - v[((j + 1) % n) * n + i]) * 900; im.data[k + 2] = 255; } else im.data[k] = im.data[k + 1] = im.data[k + 2] = 120 + o * 190; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (!normal) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// squares, highlights and the grid are painted by the ground and water shaders, so they follow the land
function marked(m) {
  m.onBeforeCompile = s => {
    s.uniforms.grid = { value: gridTex }; s.uniforms.tm = time; s.uniforms.bs = board;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D grid;uniform float tm;uniform vec2 bs;').replace('#include <opaque_fragment>', `
      vec2 c=vW.xz+bs*.5;
      if(c.x>0.&&c.y>0.&&c.x<bs.x&&c.y<bs.y){ vec2 f=fract(c); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float w=fwidth(c.x)+fwidth(c.y);
        outgoingLight=mix(outgoingLight,vec3(.05,.035,.02),(1.-smoothstep(.006,.010+w,e))*.40);
        float ed=min(min(c.x,bs.x-c.x),min(c.y,bs.y-c.y)); outgoingLight=mix(outgoingLight,vec3(.95,.86,.62),(1.-smoothstep(.02,.03+w,ed))*.75);
        vec4 h=texture2D(grid,vec2((floor(c.x)+.5)/bs.x,1.-(floor(c.y)+.5)/bs.y)); float r=1.-smoothstep(.05,.075,abs(e-.075)); 
        outgoingLight=mix(outgoingLight,h.rgb*1.1,h.a*(e>.03?.24+.05*sin(tm*3.):.0)); outgoingLight=mix(outgoingLight,h.rgb*1.35,h.a*r*.85*step(.03,e)); }
      #include <opaque_fragment>`);
  }; return m;
}
const smooth = t => { t = Math.min(1, Math.max(0, (t - .20) / .60)); return t * t * (3 - 2 * t); };
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return (hash(a, b) * (1 - p) + hash(a + 1, b) * p) * (1 - q) + (hash(a, b + 1) * (1 - p) + hash(a + 1, b + 1) * p) * q; }
function sample(cx, cy) { // blend the four nearest squares
  const a = Math.floor(cx - .5), b = Math.floor(cy - .5), u = smooth(cx - .5 - a), v = smooth(cy - .5 - b), o = { h: 0, c: [0, 0, 0], m: 0 };
  for (const [i, j, w] of [[a, b, (1 - u) * (1 - v)], [a + 1, b, u * (1 - v)], [a, b + 1, (1 - u) * v], [a + 1, b + 1, u * v]]) {
    const x = Math.min(W - 1, Math.max(0, i)), y = Math.min(H - 1, Math.max(0, j)), t = map.g[y * W + x]; o.h += w * HT[t]; for (let k = 0; k < 3; k++) o.c[k] += w * COL[t][k]; if (t === 'paya') o.m += w;
  } return o;
}
const standY = i => STAND[map.g[i]];

function std(o) { return new T.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o }); }
function paint(g, c, jitter = 0) { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new T.Color(c); for (let i = 0; i < n; i++) { const j = 1 + (hash(i, 3) - .5) * jitter; a[i * 3] = k.r * j; a[i * 3 + 1] = k.g * j; a[i * 3 + 2] = k.b * j; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; }
function rainTree() {
  const P = [paint(new T.CylinderGeometry(.018, .036, .42, 5).translate(0, .21, 0), '#5b4630')];
  P[0].deleteAttribute('uv'); const v = [], c = [], n = [], rr = rng(4), core = paint(new T.IcosahedronGeometry(.17, 1).scale(1.05, .72, 1.05).translate(0, .47, 0), '#16260c'); core.deleteAttribute('uv'); P.push(core);
  for (let k = 0; k < 330; k++) { const a = rr() * 6.283, t = Math.acos(1 - rr() * 1.55), lump = .86 + .26 * Math.sin(a * 3 + 1) * Math.sin(t * 2), R = (.20 + rr() * .05) * lump, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], o = [d[0] * R * 1.12, .47 + d[1] * R * .78, d[2] * R * 1.12], z = .034 + rr() * .03, g = .55 + .55 * rr() + .25 * d[1], w = rr() * .05;
    const q = () => [(rr() - .5) * 2 * z, (rr() - .5) * 1.3 * z, (rr() - .5) * 2 * z]; for (let j = 0; j < 3; j++) { const e = q(); v.push(o[0] + e[0], o[1] + e[1], o[2] + e[2]); n.push(d[0], d[1] + .35, d[2]); c.push((.070 + w) * g, .135 * g, .028 * g); } }
  const L = new T.BufferGeometry(); for (const [k, x] of [['position', v], ['normal', n], ['color', c]]) L.setAttribute(k, new T.BufferAttribute(new Float32Array(x), 3)); P.push(L); return T.mergeGeometries(P);
}
function tallTree() { // a straight forest giant with a small, layered crown
  const tr = paint(new T.CylinderGeometry(.014, .030, .74, 5).translate(0, .37, 0), '#8a7a60'); tr.deleteAttribute('uv'); const v = [], c = [], n = [], q = rng(11);
  for (let k = 0; k < 260; k++) { const L = k % 4, cy = .52 + L * .09, R = [.15, .20, .17, .10][L], a = q() * 6.283, d = Math.sqrt(q()) * R, o = [Math.cos(a) * d + [.06, -.05, .03, 0][L], cy + (1 - d / R) * .05, Math.sin(a) * d + [-.04, .03, .05, 0][L]], z = .032 + q() * .03, g = .6 + .5 * q() + L * .08; for (let j = 0; j < 3; j++) { v.push(o[0] + (q() - .5) * 2 * z, o[1] + (q() - .5) * z, o[2] + (q() - .5) * 2 * z); n.push(Math.cos(a) * d / R * .6, 1, Math.sin(a) * d / R * .6); c.push(.062 * g, .120 * g, .030 * g); } }
  const L = new T.BufferGeometry(); for (const [k, x] of [['position', v], ['normal', n], ['color', c]]) L.setAttribute(k, new T.BufferAttribute(new Float32Array(x), 3)); return T.mergeGeometries([tr, L]);
}
function rock() { const g = new T.IcosahedronGeometry(.07, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .7 + .5 * hash(Math.round(p.getX(i) * 900), Math.round(p.getY(i) * 900) + Math.round(p.getZ(i) * 700)); p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * .75, p.getZ(i) * k); } g.deleteAttribute('uv'); const o = paint(g, '#7d776a', .3); o.computeVertexNormals(); return o; }
function grass() { const v = [], c = [], n = [], q = rng(6); for (let k = 0; k < 9; k++) { const a = q() * 6.283, d = q() * .05, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .05 + q() * .055, l = (q() - .5) * .05, m = (q() - .5) * .05; v.push(x - .006, 0, z, x + .006, 0, z, x + l, h, z + m); for (let j = 0; j < 3; j++) { n.push(0, 1, 0); const t = j === 2 ? 1.7 : 1; c.push(.27 * t, .30 * t, .09 * t); } } const g = new T.BufferGeometry(); for (const [k, x] of [['position', v], ['normal', n], ['color', c]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(x), 3)); return g; }
function palm() {
  const v = [], c = [], tri = (a, b, d, k) => { v.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(...k); };
  const top = [.07, .62, 0]; const tr = new T.CylinderGeometry(.014, .026, .64, 5).translate(0, .32, 0); const p = tr.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .07 * (p.getY(i) / .64) ** 2); tr.deleteAttribute('uv');
  for (let k = 0; k < 11; k++) { const a = k * 2.399, up = .10 + .10 * (k % 3), L = .27 + .05 * (k % 2); let q = top; const s = [-Math.sin(a), Math.cos(a)];
    for (let j = 1; j <= 4; j++) { const t = j / 4, n = [top[0] + Math.cos(a) * L * t, top[1] + up * t - .34 * t * t, top[2] + Math.sin(a) * L * t], w = .040 * Math.sin(Math.PI * Math.min(.95, t * .8 + .1)); const g = [.10 + .05 * t, .22 + .10 * t, .05];
      for (const d of [1, -1]) { const e = [q[0] + s[0] * w * d, q[1] - .035, q[2] + s[1] * w * d], f = [n[0] + s[0] * w * d * .8, n[1] - .035, n[2] + s[1] * w * d * .8]; tri(q, e, n, g); tri(e, f, n, g); } q = n; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); return T.mergeGeometries([paint(tr, '#7d6547'), g]);
}
function hut() {
  const P = [paint(new T.BoxGeometry(.26, .13, .19).translate(0, .16, 0), '#8a6239', .1), paint(new T.BoxGeometry(.30, .014, .23).translate(0, .095, 0), '#5d4024'), paint(new T.BoxGeometry(.05, .08, .01).translate(.03, .15, .097), '#1d120a')];
  for (const x of [-.11, 0, .11]) for (const z of [-.08, .08]) P.push(paint(new T.BoxGeometry(.014, .12, .014).translate(x, .04, z), '#4a331d'));
  const R = new T.BufferGeometry(), a = [-.19, .21, .15], b = [.19, .21, .15], c = [.19, .21, -.15], d = [-.19, .21, -.15], e = [-.15, .37, 0], f = [.15, .37, 0]; const q = [a, b, f, a, f, e, c, d, e, c, e, f, d, a, e, b, c, f]; R.setAttribute('position', new T.BufferAttribute(new Float32Array(q.flat()), 3)); R.computeVertexNormals(); P.push(paint(R, '#a08350', .15));
  for (const g of P) g.deleteAttribute('uv'); return T.mergeGeometries(P);
}
function reed() { const P = []; for (let k = 0; k < 7; k++) { const a = k * 2.4, r = .015 + .012 * k, g = new T.ConeGeometry(.006, .17 + .02 * (k % 4), 3).translate(0, .08, 0).rotateZ(.22 * Math.cos(a)).rotateX(.22 * Math.sin(a)).translate(Math.cos(a) * r, 0, Math.sin(a) * r); g.deleteAttribute('uv'); P.push(paint(g, k % 2 ? '#7c8a3a' : '#5e7030')); } return T.mergeGeometries(P); }
const HAZE = '#aebfc0'; let G = null;

export async function init(root) {
  box = root; renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2)); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  el = renderer.domElement; root.appendChild(el); scene = new T.Scene(); scene.background = new T.Color(HAZE); scene.fog = new T.Fog(HAZE, 24, 46);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .34;
  sun = new T.DirectionalLight('#ffe2b4', 3.0); sun.position.set(-7, 10, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = -10; s.right = 10; s.top = 10; s.bottom = -10; s.far = 30; sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; scene.add(sun, new T.HemisphereLight('#cfe0ee', '#5d5a34', .95));
  cam = new T.PerspectiveCamera(36, 1, .1, 90); ctl = new T.OrbitControls(cam, el); ctl.enableDamping = !calm; ctl.dampingFactor = .12; ctl.minPolarAngle = .12; ctl.maxPolarAngle = 1.28; ctl.minDistance = 5; ctl.maxDistance = 30; ctl.enablePan = true; ctl.screenSpacePanning = false; ctl.zoomSpeed = .8;
  const c = document.createElement('canvas'); c.width = W; c.height = H; gridCtx = c.getContext('2d'); gridTex = new T.CanvasTexture(c); gridTex.magFilter = gridTex.minFilter = 1003; gridTex.generateMipmaps = false; gridTex.colorSpace = T.SRGBColorSpace;
  G = { tree: rainTree(), tall: tallTree(), rock: rock(), grass: grass(), palm: palm(), hut: hut(), reed: reed(), detail: noiseTex(512, 3), waves: noiseTex(256, 1, true) };
  const idx = await (await fetch('img/pieces.json')).json(), bin = await (await fetch('img/pieces.bin')).arrayBuffer();
  for (const [k, [o, nv, ni]] of Object.entries(idx)) {
    const p = new Int16Array(bin.slice(o, o + nv * 6)), q = new Int8Array(bin.slice(o + nv * 6, o + nv * 10)), ii = new Uint16Array(bin.slice(o + nv * 10, o + nv * 10 + ni * 2)); const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), part = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) { for (let j = 0; j < 3; j++) { pos[i * 3 + j] = p[i * 3 + j] / 32767 * 2; nor[i * 3 + j] = q[i * 4 + j] / 127; } part[i] = q[i * 4 + 3]; }
    const shiny = [], dull = []; for (let i = 0; i < ni; i += 3) (part[ii[i]] === 5 || part[ii[i]] === 8 ? shiny : dull).push(ii[i], ii[i + 1], ii[i + 2]);
    geos[k] = { pos, nor, part, ix: new Uint16Array([...dull, ...shiny]), n: dull.length };
  }
  new ResizeObserver(size).observe(root); size(); requestAnimationFrame(loop);
}
let first = true, pad = { l: 0, r: 0, t: 0, b: 0 }, seen = 0;
function size() { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h); cam.aspect = w / h; frame(seen, false); }
// the part of the canvas that isn't covered by a panel, in pixels
export function cover(p) { pad = { l: 0, r: 0, t: 0, b: 0, ...p }; }
function fit(tilt, z, tg, round) { // the shortest distance that keeps the board inside the free area
  const w = box.clientWidth, h = box.clientHeight, uw = (w - pad.l - pad.r) / w, uh = (h - pad.t - pad.b) / h, c = cam.clone(); c.clearViewOffset(); const a = Math.min(W / 2, cam.aspect < 1.6 && W === BIG ? 6.4 : 99) + .06, b = H / 2 + .15, R = Math.hypot(a, b) * .93, P = round ? [...Array(12)].map((_, k) => [Math.cos(k * .5236) * R, 0, Math.sin(k * .5236) * R]) : [[-a, 0, -b], [a, 0, -b], [-a, 0, b], [a, 0, b], [-a + .8, 1.4, z * -(b - .8)], [a - .8, 1.4, z * -(b - .8)]];
  let lo = 4, hi = 60; for (let k = 0; k < 24; k++) { const d = (lo + hi) / 2; c.position.set(0, d * Math.cos(tilt), z * d * Math.sin(tilt)).add(tg); c.lookAt(tg); c.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const q = new T.Vector3(...p).project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } if (Math.max(-x0, x1) < uw && Math.max(-y0, y1) < uh) hi = d; else lo = d; } return hi;
}
// put the whole board in view, seen from a side
export function frame(side = 0, move = true, round = false) {
  seen = side; const w = box.clientWidth, h = box.clientHeight; cam.setViewOffset(w, h, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, w, h); cam.updateProjectionMatrix();
  const z = side ? -1 : 1, tilt = round ? .95 : cam.aspect < .8 ? .52 : .80, tg = new T.Vector3(0, 0, round ? 0 : z * (cam.aspect < .8 ? .35 : .55)), need = fit(tilt, z, tg, round), to = new T.Vector3(0, need * Math.cos(tilt), z * need * Math.sin(tilt)).add(tg);
  ctl.maxDistance = W === BIG ? Math.max(48, need * 1.3) : Math.max(24, need * 1.2); scene.fog.near = ctl.maxDistance * 1.05; scene.fog.far = ctl.maxDistance * 2.4; if (!move || calm) { cam.position.copy(to); ctl.target.copy(tg); ctl.update(); return Promise.resolve(); }
  const a0 = Math.atan2(cam.position.x, cam.position.z), a1 = side ? Math.PI : 0, da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) || 0, r0 = Math.hypot(cam.position.x, cam.position.z), y0 = cam.position.y, t0 = ctl.target.clone(), r1 = Math.hypot(to.x, to.z);
  return tween(900, k => { const a = a0 + da * k, r = r0 + (r1 - r0) * k; cam.position.set(Math.sin(a) * r, y0 + (to.y - y0) * k, Math.cos(a) * r); ctl.target.lerpVectors(t0, tg, k); });
}
export const turning = on => { spin = on && !calm; };
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) return; const dt = Math.min(.05, (now - clock.t) / 1000); clock.t = now; time.value += dt; if (G) { G.waves.offset.x = time.value * .012; G.waves.offset.y = time.value * .019; }
  for (const w of [...tweens]) { w.t += dt * 1000; const k = Math.min(1, w.t / w.d); w.f(w.e ? k : k * k * (3 - 2 * k)); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.r(); } }
  if (W === BIG && !spin) { const t = ctl.target, l = W / 2 - 2, x = Math.max(-l, Math.min(l, t.x)), z = Math.max(-4, Math.min(4, t.z)); cam.position.x += x - t.x; cam.position.z += z - t.z; t.x = x; t.z = z; }
  if (spin) { const a = dt * .10, c = Math.cos(a), s = Math.sin(a), p = cam.position; p.set(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
  for (const v in flags) flags[v].rotation.y = .3 * Math.sin(time.value * 1.3 + +v); ctl.update(); if (!held) renderer.render(scene, cam);
}
function tween(d, f, e) { return new Promise(r => tweens.push({ t: 0, d, f, r, e })); }

// ---------- the land ----------
const lerp3 = (a, b, t) => { for (let k = 0; k < 3; k++) a[k] += (b[k] - a[k]) * t; }, clamp = t => Math.min(1, Math.max(0, t));
// dirt tracks: village to village, and out to both ends, by dry ground. Only for looks.
function tracks(m) {
  const S = 24, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  const walk = (from, end) => { const p = { [from]: -1 }, q = [from]; while (q.length) { const i = q.shift(); if (end(i)) { const o = []; for (let k = i; k !== -1; k = p[k]) o.push(k); return o; } const N = near4(i); if (hash(i, m.seed % 97) < .5) N.reverse(); for (const n of N) if (p[n] === undefined && !['hutan', 'paya', 'sungai', 'bukit'].includes(m.g[n])) { p[n] = i; q.push(n); } } return null; };
  const P = m.vs.slice(1).map((v, k) => walk(v, i => i === m.vs[k])); P.push(walk(m.vs[0], i => Y(i) === 0), walk(m.vs[m.vs.length - 1], i => Y(i) === H - 1));
  x.lineCap = x.lineJoin = 'round'; for (const [w, a] of [[8, .35], [5, .5], [3, .6]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; for (const p of P) { if (!p || p.length < 2) continue; const at = i => { const b = m.g[i] === 'jambatan' ? 0 : .34; return [(X(i) + .5 + (hash(i, 1) - .5) * b) * S, (Y(i) + .5 + (hash(i, 2) - .5) * b) * S]; }; x.beginPath(); let l = at(p[0]); x.moveTo(...l); for (let k = 1; k < p.length; k++) { const n = at(p[k]); x.quadraticCurveTo(...l, (l[0] + n[0]) / 2, (l[1] + n[1]) / 2); l = n; } const e = Y(p[0]) === 0 || Y(p[0]) === H - 1 ? p[0] : null; x.lineTo(...l); if (e !== null) { x.moveTo(...at(e)); x.lineTo(at(e)[0], Y(e) ? H * S : 0); } x.stroke(); } }
  const d = x.getImageData(0, 0, c.width, c.height).data; return (cx, cy) => { const i = Math.floor(cx * S), j = Math.floor(cy * S); return i < 0 || j < 0 || i >= W * S || j >= H * S ? 0 : d[(j * W * S + i) * 4] / 255; };
}
let relief = () => 0; // height of the drawn ground at a point, for standing plants and stones on it
function resize() { // an ordinary board or a grand one
  board.value.set(W, H); const big = W === BIG, c = gridCtx.canvas; if (c.width !== W) { c.width = W; gridTex.dispose(); gridTex.needsUpdate = true; }
  const s = sun.shadow.camera, a = W / 2 + 4; if (s.right !== a) { s.left = -a; s.right = a; s.updateProjectionMatrix(); const q = big && innerWidth >= 800 ? 4096 : 2048; sun.shadow.mapSize.set(q, 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  ctl.touches.ONE = big ? 1 : 0; let m = document.getElementById('mini'); if (big && !m) { m = document.createElement('canvas'); m.id = 'mini'; m.setAttribute('aria-label', 'The whole battlefield. Tap to look there.'); m.addEventListener('pointerdown', e => { const b = m.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width; if (seen) x = 1 - x; glide((x - .5) * W); }); box.appendChild(m); } if (m) m.hidden = !big;
}
// slide the view sideways, for a board that is wider than the screen
function glide(x, d = 350) { const lim = Math.max(0, W / 2 - 4), x1 = Math.max(-lim, Math.min(lim, x)), a = ctl.target.x, dx = x1 - a, c = cam.position.x; if (Math.abs(dx) < .2) return Promise.resolve(); if (calm) d = 1; return tween(d, k => { ctl.target.x = a + dx * k; cam.position.x = c + dx * k; }); }
export const focus = i => W === BIG && cam.aspect < 1.6 && Math.abs(px(i) - ctl.target.x) > 3 ? glide(px(i)) : Promise.resolve();
const TINT = { padang: '#7d8a45', bukit: '#a08a55', hutan: '#2f4a1f', paya: '#5a6040', sungai: '#3b6a78', jambatan: '#b08a55', kampung: '#d9b066' };
function mini(g) { const m = document.getElementById('mini'); if (!m || m.hidden || !map) return; const S = 10, x = m.getContext('2d'); m.width = W * S; m.height = H * S; if (seen) { x.translate(W * S, H * S); x.rotate(Math.PI); } map.g.forEach((t, i) => { x.fillStyle = TINT[t]; x.fillRect(X(i) * S, Y(i) * S, S, S); }); for (const u of g?.units || []) { x.beginPath(); x.arc((X(u.i) + .5) * S, (Y(u.i) + .5) * S, u.t === 'raja' ? 5 : 3.6, 0, 7); x.fillStyle = FACTIONS[g.f[u.s]].color; x.fill(); x.lineWidth = u.t === 'raja' ? 2.4 : 1.4; x.strokeStyle = u.s ? '#e8edf0' : '#ffcf5a'; x.stroke(); } }
export function setMap(m) {
  setBoard(m.w); map = m; resize(); if (land) { scene.remove(land); land.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); ground.geometry.dispose(); water.geometry.dispose(); } land = new T.Group(); scene.add(land); treeData = []; treeMeshes = [];
  const phone = innerWidth < 800, big = W === BIG, Q = big ? (phone ? 7 : 10) : phone ? 11 : 14, FAR = 34, axis = n => { const out = []; for (let d = 0, st = .12; d < FAR;) { d += st; st *= 1.17; out.push(d); } const r = out.slice().reverse().map(d => -d); for (let i = 0; i <= n * Q; i++) r.push(i / Q); for (const d of out) r.push(n + d); return r; };
  const xs = axis(W), ys = axis(H), nx = xs.length, ny = ys.length, P = new Float32Array(nx * ny * 3), C = new Float32Array(nx * ny * 3), U = new Float32Array(nx * ny * 2), I = [], track = tracks(m), seed = m.seed % 1000;
  const high = (cx, cy) => { // height, colour weights
    const wx = (vnoise(cx * 1.7 + seed, cy * 1.7) - .5) * .42, wy = (vnoise(cx * 1.7, cy * 1.7 + seed + 50) - .5) * .42, s = sample(cx + wx, cy + wy), n = vnoise(cx * 2.3 + 7, cy * 2.3), f = vnoise(cx * 7, cy * 7 + 40), out = Math.max(0, -cx, cx - W, -cy, cy - H); let h = s.h + (n - .5) * .045 + s.m * (f - .5) * .15;
    if (s.h > .08) h += ((f - .5) * .09 + (n - .5) * .08) * (1 - Math.abs(s.h - .28) / .6); if (out > 0) { const dry = clamp((s.h + .16) / .12); h += dry * (clamp(out / 5) * vnoise(cx * .33 + seed, cy * .33 + 9) * 1.1 + clamp((out - 6) / 14) * vnoise(cx * .12 + 3, cy * .12 + seed) * 4.2); } return [h, s, n, f, out];
  };
  relief = (wx, wz) => high(wx + W / 2, wz + H / 2)[0]; const sand = [.56, .47, .31], mud = [.30, .25, .15], dry = [.56, .52, .26], dirt = [.52, .40, .25], stone = [.44, .40, .33], deep = [.12, .16, .13];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, cx = xs[i], cy = ys[j], [h, s, n, f, out] = high(cx, cy), c = [...s.c], e = .04, gx = high(cx + e, cy)[0] - h, gy = high(cx, cy + e)[0] - h, slope = Math.hypot(gx, gy) / e, big = vnoise(cx * .9 + 20, cy * .9 + seed);
    if (h > -.08) { lerp3(c, dry, clamp((big - .45) * 1.7) * .55); lerp3(c, dirt, clamp((f - .62) * 3) * .30); } if (h > .06) lerp3(c, stone, clamp((slope - .55) * 1.5) * (.55 + .45 * f)); if (out > 1) lerp3(c, COL.hutan, clamp((out - 1) / 4) * .55);
    const bank = s.m > .3 ? mud : sand; lerp3(c, bank, clamp(1 - Math.abs(h + .075) / .065) * .85); if (h < -.13) lerp3(c, deep, clamp((-.13 - h) / .08)); const t = track(cx + (f - .5) * .1, cy + (n - .5) * .1); if (h > -.09) lerp3(c, dirt, t * .85);
    P.set([cx - W / 2, h - t * .012, cy - H / 2], k * 3); U.set([cx / 3, cy / 3], k * 2); const g = .74 + n * .30 + f * .28; for (let q = 0; q < 3; q++) C[k * 3 + q] = Math.pow(c[q], 1.6) * g * .74;
    if (i < nx - 1 && j < ny - 1) I.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  ground = new T.Mesh(g, ground?.material || marked(std({ vertexColors: true, map: G.detail, bumpMap: G.detail, bumpScale: 1.6, roughness: .96 }))); ground.receiveShadow = true; ground.castShadow = true; land.add(ground);
  const wg = new T.PlaneGeometry(W + FAR * 2, H + FAR * 2).rotateX(-Math.PI / 2); G.waves.repeat.set((W + FAR * 2) / 3, (H + FAR * 2) / 3); water = new T.Mesh(wg, water?.material || marked(std({ color: '#3b6a66', roughness: .10, metalness: .30, normalMap: G.waves, transparent: true, opacity: .76 }))); water.position.y = -.115; water.receiveShadow = true; land.add(water);
  const r = rng(m.seed + 5), bag = { tree: [], tall: [], palm: [], reed: [], hut: [], rock: [], grass: [], far: [], farPalm: [] }, add = (k, i, x, z, s, a) => bag[k].push({ i, x: px(i) + x, z: pz(i) + z, s, a, y: k === 'hut' ? HT[m.g[i]] - .02 : k === 'reed' ? -.11 : relief(px(i) + x, pz(i) + z) - .015 });
  m.g.forEach((t, i) => {
    if (t === 'hutan') { const n = 7, o = r() * 6.28; for (let k = 0; k < n; k++) { const a = o + k * 6.283 / n + (r() - .5) * .4, d = .30 + r() * .13; add(r() < .16 ? 'palm' : r() < .42 ? 'tall' : 'tree', i, Math.cos(a) * d, Math.sin(a) * d, .78 + r() * .5, r() * 6.28); } for (let k = 0; k < 5; k++) add('grass', i, (r() - .5) * .9, (r() - .5) * .9, 1.3, r() * 6); }
    if (t === 'bukit') for (let k = 0; k < 4; k++) { const a = r() * 6.28; add('rock', i, Math.cos(a) * .42, Math.sin(a) * .42, .5 + r() * .9, r() * 6); }
    if (t === 'padang' || t === 'bukit') for (let k = 0; k < (big ? (phone ? 3 : 7) : phone ? 7 : 14); k++) { const x = (r() - .5) * .96, z = (r() - .5) * .96; if (track(X(i) + .5 + x, Y(i) + .5 + z) < .2) add('grass', i, x, z, .7 + r() * .8, r() * 6); }
    if (t === 'paya') for (let k = 0; k < 8; k++) { const a = r() * 6.28, d = .24 + r() * .22; add('reed', i, Math.cos(a) * d, Math.sin(a) * d, .8 + r() * .7, r() * 6); }
    if (t === 'padang' && Y(i) > 1 && Y(i) < H - 2 && r() < .12) add('palm', i, (r() < .5 ? -1 : 1) * .40, -.38, .8 + r() * .3, r() * 6);
    if (t === 'sungai') { for (const n of near4(i)) if (m.g[n] !== 'sungai' && m.g[n] !== 'jambatan' && r() < .45) add('reed', i, (X(n) - X(i)) * .40 + (r() - .5) * .3 * (X(n) === X(i)), (Y(n) - Y(i)) * .40 + (r() - .5) * .3 * (Y(n) === Y(i)), .8 + r() * .5, r() * 6); if (r() < .5) add('rock', i, (r() - .5) * .8, (r() < .5 ? -1 : 1) * .42, .4 + r() * .5, r() * 6); }
    if (t === 'kampung') { add('hut', i, -.31, -.31, .95, .25); add('hut', i, .31, .31, .95, Math.PI + .25); add('hut', i, .33, -.30, .75, 1.3); add('palm', i, -.40, .36, .95, 1); }
    if (t === 'jambatan') { const b = new T.Group(), w = std({ color: '#7a5732', roughness: .8 }); for (let k = 0; k < 13; k++) { const p = new T.Mesh(new T.BoxGeometry(.62, .03, .078), w); p.position.set((hash(k, i) - .5) * .02, .03, -.54 + k * .09); p.castShadow = p.receiveShadow = true; b.add(p); } for (const x of [-.31, .31]) { const p = new T.Mesh(new T.BoxGeometry(.03, .03, 1.16), w); p.position.set(x, .20, 0); p.castShadow = true; b.add(p); for (const z of [-.54, -.18, .18, .54]) { const q = new T.Mesh(new T.BoxGeometry(.04, .55, .04), w); q.position.set(x, -.06, z); q.castShadow = true; b.add(q); } } b.position.set(px(i), 0, pz(i)); const wet = n => m.g[n] === 'sungai'; if (Y(i) > 0 && Y(i) < H - 1 && (wet(i - W) || wet(i + W)) && !(X(i) > 0 && wet(i - 1)) && !(X(i) < W - 1 && wet(i + 1))) b.rotation.y = Math.PI / 2; land.add(b); }
  });
  // the country around the battlefield: jungle that thickens with distance, kept low where it could hide the front row
  for (let k = 0, want = phone ? 900 : 1700; k < want; k++) { const a = r() * 6.283, d = Math.pow(r(), 1.5) * 24, cx = r() < .5 ? r() * (W + 2 * d) - d : r() < .5 ? -d - .5 : W + d + .5, cy = cx < -.4 || cx > W + .4 ? r() * (H + 20) - 10 : r() < .5 ? -d - .5 : H + d + .5, x = cx - W / 2, z = cy - H / 2, h = relief(x, z); if (h < -.03) continue; const near = Math.max(-cx, cx - W, -cy, cy - H); if (near < 2.2 && r() < .72) continue; if (near < 9 && vnoise(cx * .55 + seed, cy * .55) < .46) continue; bag[r() < .14 ? 'farPalm' : 'far'].push({ i: -1, x, z, y: h - .03, s: (near < 2 ? .8 : 1.1) + r() * .7 + near * .02, a }); }
  G.far = G.tree; G.farPalm = G.palm; const tone = new T.Color();
  for (const k in bag) { if (!bag[k].length) continue; const im = new T.InstancedMesh(G[k], std({ vertexColors: true, side: T.DoubleSide, roughness: .9 }), bag[k].length); if (k !== 'hut') bag[k].forEach((d, n) => im.setColorAt(n, tone.setRGB(.82 + .36 * hash(d.x, d.z), .86 + .28 * hash(d.z, d.x), .8 + .3 * hash(d.x, 5)))); im.castShadow = k !== 'grass' && k !== 'farPalm' && !(phone && k.startsWith('far')); im.receiveShadow = true; im.frustumCulled = false; land.add(im); treeMeshes.push(im); treeData.push(bag[k]); }
  // each village flies the holder's colour
  flags = {}; for (const v of m.vs) { const pole = new T.Mesh(new T.CylinderGeometry(.012, .016, 1.1, 6), std({ color: '#5a3d22' })); pole.position.set(px(v) - .38, .55, pz(v) + .02); pole.castShadow = true; const f = new T.Mesh(new T.PlaneGeometry(.36, .22).translate(.19, 0, 0), std({ color: '#d8cdb4', side: T.DoubleSide })); f.position.set(px(v) - .38, .98, pz(v) + .02); f.castShadow = true; land.add(pole, f); flags[v] = f; } plants(new Set()); marks({});
}
function plants(busy) { // trees shrink aside where a unit stands so it can be seen
  const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  treeMeshes.forEach((im, k) => { treeData[k].forEach((d, n) => { const s = d.s * (busy.has(d.i) && im.geometry !== G.hut && im.geometry !== G.reed && im.geometry !== G.rock ? .62 : 1); M.compose(new T.Vector3(d.x, d.y, d.z), q.setFromAxisAngle(up, d.a), new T.Vector3(s, s, s)); im.setMatrixAt(n, M); }); im.instanceMatrix.needsUpdate = true; });
}
const HUE = { go: '#7fd06a', hit: '#ff5a3c', far: '#ffa53c', me: '#ffe08a', foe: '#e8a05a', from: '#ffffff' };
export function marks(m) { gridCtx.clearRect(0, 0, W, H); for (const [k, list] of Object.entries(m)) { gridCtx.fillStyle = HUE[k]; for (const i of list) { gridCtx.clearRect(X(i), Y(i), 1, 1); gridCtx.fillRect(X(i), Y(i), 1, 1); } } gridTex.needsUpdate = true; }

// ---------- the miniatures ----------
function dress(k, f, alt) {
  const g = geos[k], F = FACTIONS[f], fer = f === 'Feringgi', c1 = new T.Color(fer ? '#37323c' : alt ? F.accent : F.color), c2 = new T.Color(fer ? '#b3201c' : alt ? '#2a1512' : F.accent), C = [fer ? '#d9a27c' : '#9a6540', c1, c2, c2, '#6b4526', '#c9ced2', fer ? '#8b1f1a' : '#7a4a22', k.endsWith('gajah') ? '#6d645e' : '#5b3820', '#d9a640', '#eee3c4', '#1c1714'].map(x => new T.Color(x));
  if (k.endsWith('berkuda')) C[7] = new T.Color(fer ? '#8d857a' : '#6a3f22'); if (k.endsWith('meriam')) C[8] = new T.Color('#a8803c');
  const a = new Float32Array(g.part.length * 3); g.part.forEach((p, i) => { const c = C[p] || C[1], s = p === 1 || p === 2 || p === 7 ? .92 + .16 * hash(i, p) : 1; a.set([c.r * s, c.g * s, c.b * s], i * 3); });
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(g.pos, 3)); o.setAttribute('normal', new T.BufferAttribute(g.nor, 3)); o.setAttribute('color', new T.BufferAttribute(a, 3)); o.setIndex(new T.BufferAttribute(g.ix, 1)); o.addGroup(0, g.n, 0); o.addGroup(g.n, g.ix.length - g.n, 1); return o;
}
const twins = f => { const a = new T.Color(FACTIONS[f[0]].color), b = new T.Color(FACTIONS[f[1]].color); return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < .3; };
const cache = {}; const TOP = { raja: 1.40, hulubalang: 1.18, perajurit: 1.28, pemanah: 1.06, kerahan: 1.02, berkuda: 1.26, gajah: 1.26, meriam: .88 };
function pips(m) {
  const { hp, max } = m, c = m.cv || (m.cv = document.createElement('canvas')); c.width = 192; c.height = 56; const x = c.getContext('2d'), w = max * 30 + 18; x.clearRect(0, 0, 192, 56); x.fillStyle = 'rgba(28,14,10,.80)'; x.strokeStyle = m.side ? '#c7cdd2' : '#e4b64e'; x.lineWidth = 4; x.beginPath(); x.roundRect(96 - w / 2, 9, w, 38, 19); x.fill(); x.stroke();
  for (let i = 0; i < max; i++) { x.beginPath(); x.arc(96 - w / 2 + 24 + i * 30, 28, 10, 0, 7); x.fillStyle = i < hp ? (hp === 1 && max > 1 ? '#ff6a4a' : '#8fe07a') : 'rgba(255,255,255,.16)'; x.fill(); }
  if (!m.tag) { m.tex = new T.CanvasTexture(c); m.tex.colorSpace = T.SRGBColorSpace; m.tag = new T.Sprite(new T.SpriteMaterial({ map: m.tex, depthTest: false, transparent: true, toneMapped: false })); m.tag.scale.set(.72, .21, 1); m.tag.renderOrder = 5; m.g.add(m.tag); } m.tex.needsUpdate = true; m.tag.position.y = m.top + .12;
}
function make(g, u) {
  const f = g.f[u.s], k = (f === 'Feringgi' ? 'f_' : 'm_') + u.t, alt = u.s === 1 && twins(g.f), key = k + f + alt; if (!geos[k]) return null; const geo = cache[key] || (cache[key] = dress(k, f, alt)); const mats = [std({ vertexColors: true, roughness: .72 }), std({ vertexColors: true, roughness: .30, metalness: .92 })];
  const o = { g: new T.Group(), side: u.s, hp: u.hp, max: g.maxHp(u.s, u.t), top: TOP[u.t], t: u.t }; const b = new T.Mesh(geo, mats); b.castShadow = true; b.receiveShadow = true; b.position.y = .055; b.rotation.y = u.s ? -Math.PI / 2 : Math.PI / 2; b.rotation.y += u.s ? .30 : .30; o.body = b; b.scale.setScalar(u.t === 'gajah' || u.t === 'berkuda' || u.t === 'meriam' ? 1.02 : 1.16);
  const R = u.t === 'gajah' ? .43 : u.t === 'berkuda' || u.t === 'meriam' ? .40 : .31, base = new T.Mesh(new T.CylinderGeometry(R * .94, R, .055, 36).translate(0, .0275, 0), std({ color: alt ? FACTIONS[f].accent : FACTIONS[f].color, roughness: .5 })), rim = new T.Mesh(new T.CylinderGeometry(R * 1.05, R * 1.07, .026, 36).translate(0, .013, 0), std({ color: u.s ? '#b9c0c6' : '#d9a640', metalness: 1, roughness: .3 })); const soil = new T.Mesh(new T.CylinderGeometry(R * .76, R * .76, .008, 32).translate(0, .057, 0), std({ color: '#5a5a2c', roughness: 1 })); soil.receiveShadow = true; base.castShadow = rim.castShadow = true; base.receiveShadow = true;
  o.mats = [...mats, base.material]; o.g.add(b, base, rim, soil); o.g.traverse(q => { q.userData.unit = u.id; }); scene.add(o.g); men.set(u.id, o); pips(o); return o;
}
export function sync(g) { // make the board match the game
  const live = new Set(g.units.map(u => u.id)); for (const [id, m] of men) if (!live.has(id) || m.owner !== g.tag) { scene.remove(m.g); men.delete(id); }
  for (const u of g.units) { const m = men.get(u.id) || make(g, u); m.owner = g.tag; m.g.position.set(px(u.i), standY(u.i), pz(u.i)); m.g.rotation.set(0, 0, 0); if (m.hp !== u.hp) { m.hp = u.hp; pips(m); } }
  shade(g); plants(new Set(g.units.map(u => u.i)));
}
export function clear() { for (const m of men.values()) scene.remove(m.g); men.clear(); }
export function shade(g) { mini(g); for (const u of g.units) { const m = men.get(u.id); if (!m) continue; const c = u.done && u.s === g.side ? .42 : 1; m.mats[0].color.setScalar(c); m.mats[1].color.setScalar(c); } for (const v in flags) { const k = g.unitAt(+v); flags[v].material.color.set(k ? FACTIONS[g.f[k.s]].color : '#d8cdb4'); } }
export function lift(id) { for (const [k, m] of men) { m.up = k === id; m.g.scale.setScalar(k === id ? 1.10 : 1); } }

export async function walk(g, u, path) {
  const m = men.get(u.id); if (!m) return; const d = calm ? 60 : 230; for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], y0 = standY(a), y1 = standY(b); await tween(d, t => m.g.position.set(px(a) + (px(b) - px(a)) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * .14, pz(a) + (pz(b) - pz(a)) * t), true); } plants(new Set(g.units.map(q => q.i)));
}
let puffTex; function puff(p, n, col, size, up = .5) {
  if (!puffTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.5, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); puffTex = new T.CanvasTexture(c); }
  for (let i = 0; i < n; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puffTex, color: col, transparent: true, depthWrite: false })), v = new T.Vector3((Math.random() - .5) * .6, Math.random() * up, (Math.random() - .5) * .6); s.position.copy(p); scene.add(s); tween(650 + Math.random() * 450, t => { s.position.copy(p).addScaledVector(v, t); s.scale.setScalar(size * (.4 + t)); s.material.opacity = (1 - t) * .8; }, true).then(() => { scene.remove(s); s.material.dispose(); }); }
}
// res is what engine.attack returned; `land` is called at the moment of impact
export async function fight(g, res, impact) {
  const a = men.get(res.u), e = men.get(res.e); if (!a || !e) { impact(); return; } const p0 = a.g.position.clone(), p1 = e.g.position.clone(), dir = p1.clone().sub(p0).setY(0).normalize(), k = calm ? .3 : 1;
  if (res.kind === 'shoot') {
    const s = p0.clone().add(new T.Vector3(0, .55, 0)).addScaledVector(dir, .35), t = p1.clone().add(new T.Vector3(0, .35, 0)), gun = a.t === 'meriam' || (g.f[a.side] === 'Feringgi' && a.t !== 'kerahan'); if (gun) { puff(s, 3, '#ffb347', .35, .1); puff(s, a.t === 'meriam' ? 10 : 5, '#d8d2c8', a.t === 'meriam' ? .75 : .4); tween(220, q => a.g.position.copy(p0).addScaledVector(dir, -Math.sin(Math.PI * q) * .12), true); }
    const shot = new T.Mesh(a.t === 'meriam' ? new T.IcosahedronGeometry(.07, 1) : new T.CylinderGeometry(.012, .012, .34, 5).rotateX(Math.PI / 2), std({ color: a.t === 'meriam' ? '#15110f' : '#c9a066', roughness: .5 })); scene.add(shot); const L = s.distanceTo(t), arc = a.t === 'meriam' ? L * .16 : gun ? .02 : L * .20; let last = s.clone();
    await tween((160 + L * 85) * k, q => { const c = s.clone().lerp(t, q); c.y += Math.sin(Math.PI * q) * arc; shot.position.copy(c); if (a.t !== 'meriam') shot.lookAt(c.clone().add(c.clone().sub(last).lengthSq() ? c.clone().sub(last) : dir)); last = c; }, true); scene.remove(shot); if (a.t === 'meriam') puff(p1, 9, '#7a5a3a', .6, .9);
  } else await tween(190 * k, q => a.g.position.copy(p0).addScaledVector(dir, q * q * .46).setY(p0.y + Math.sin(Math.PI * q) * .1), true);
  impact(); const mid = p1.clone().lerp(p0, res.kind === 'shoot' ? 0 : .4).setY(p1.y + .45); if (res.ha || res.hd) puff(mid, 4, '#ffd98a', .30, .4);
  if (res.ha) { e.hp -= res.ha; e.hp = Math.max(0, e.hp); pips(e); } if (res.hd) { a.hp = Math.max(0, a.hp - res.hd); pips(a); }
  const shake = (m, p) => tween(300, q => { m.g.position.x = p.x + Math.sin(q * 28) * .05 * (1 - q); }, true); const jobs = [];
  if (res.ha && !res.eDead) jobs.push(shake(e, p1)); if (res.kind !== 'shoot' && !res.uDead) jobs.push(tween(240 * k, q => a.g.position.lerpVectors(p0.clone().addScaledVector(dir, .46), p0, q)));
  if (res.eDead) jobs.push(fall(res.e, dir)); if (res.uDead) jobs.push(fall(res.u, dir.clone().negate())); await Promise.all(jobs);
  if (res.back) { const m = men.get(res.back.id), a0 = m?.g.position.clone(), a1 = new T.Vector3(px(res.back.to), standY(res.back.to), pz(res.back.to)); if (m) { puff(a0.clone().setY(a0.y + .1), 3, '#b79a6a', .3, .2); await tween(380 * k, q => m.g.position.lerpVectors(a0, a1, q)); } }
  if (res.trample) { const to = new T.Vector3(px(res.to), standY(res.to), pz(res.to)); await tween(420 * k, q => a.g.position.lerpVectors(p0, to, q)); }
  plants(new Set(g.units.map(q => q.i)));
}
function fall(id, dir) { const m = men.get(id); if (!m) return; men.delete(id); m.tag.visible = false; const y = m.g.position.y, ax = new T.Vector3(dir.z, 0, -dir.x), q = new T.Quaternion(); return tween(620, k => { q.setFromAxisAngle(ax, Math.min(1, k * 1.7) * 1.45); m.g.quaternion.copy(q); m.g.position.y = y + .08 - Math.max(0, k - .6) * 1.6; }, true).then(() => scene.remove(m.g)); }

// ---------- tapping ----------
export function onTap(cb) {
  let d = null; const ray = new T.Raycaster(), v = new T.Vector2();
  el.addEventListener('pointerdown', e => { d = d ? { bad: true } : { x: e.clientX, y: e.clientY, id: e.pointerId }; }); addEventListener('pointercancel', () => { d = null; });
  addEventListener('pointerup', e => {
    if (!d) return; const q = d; d = null; if (q.bad || e.target !== el || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9) return; const r = el.getBoundingClientRect(); v.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v, cam);
    const man = ray.intersectObjects([...men.values()].flatMap(m => m.g.children.filter(c => c.isMesh)), false)[0], gd = ray.intersectObjects([ground, water], false)[0]; let i = null; if (gd) { const x = Math.floor(gd.point.x + W / 2), y = Math.floor(gd.point.z + H / 2); if (x >= 0 && y >= 0 && x < W && y < H) i = y * W + x; }
    cb({ unit: man ? man.object.userData.unit : null, square: i });
  });
}
export const spot = i => { const p = new T.Vector3(px(i), standY(i) + .3, pz(i)).project(cam), r = el.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; };
