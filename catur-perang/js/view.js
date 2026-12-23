// The 3D board: land, water, trees, village, miniatures and their animations.
import * as T from '../vendor/three.js';
import { W, H, X, Y, FACTIONS, UNITS, rng, near4 } from './engine.js';

const HT = { padang: 0, bukit: .56, hutan: .03, paya: -.10, sungai: -.24, jambatan: -.24, kampung: .05 };
const COL = { padang: [.40, .47, .20], bukit: [.52, .46, .22], hutan: [.17, .27, .10], paya: [.25, .27, .13], sungai: [.24, .22, .15], jambatan: [.27, .24, .16], kampung: [.55, .44, .27] };
const STAND = { padang: 0, bukit: .56, hutan: .03, paya: -.05, sungai: -.15, jambatan: .055, kampung: .05 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const px = i => X(i) - (W - 1) / 2, pz = i => Y(i) - (H - 1) / 2;

export let held = false; export const hold = v => { held = v; };
export const look = (p, t) => { cam.position.set(...p); ctl.target.set(...t); ctl.update(); renderer.render(scene, cam); };
let renderer, scene, cam, ctl, box, ground, water, gridTex, gridCtx, land = null, geos = {}, men = new Map(), tweens = [], map = null, spin = false, flag, treeData = [], treeMeshes = [], el, sun;
const clock = { t: performance.now() }; const time = { value: 0 };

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
    s.uniforms.grid = { value: gridTex }; s.uniforms.tm = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D grid;uniform float tm;').replace('#include <opaque_fragment>', `
      vec2 c=vW.xz+vec2(${W / 2}.0+.0,${H / 2}.0+.0); `.replace(`${W / 2}.0`, (W / 2).toFixed(1)).replace(`${H / 2}.0`, (H / 2).toFixed(1)) + `
      if(c.x>0.&&c.y>0.&&c.x<${W}.&&c.y<${H}.){ vec2 f=fract(c); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float w=fwidth(c.x)+fwidth(c.y);
        outgoingLight=mix(outgoingLight,vec3(.05,.035,.02),(1.-smoothstep(.008,.012+w,e))*.42);
        vec4 h=texture2D(grid,vec2((floor(c.x)+.5)/${W}.,1.-(floor(c.y)+.5)/${H}.)); float r=1.-smoothstep(.05,.075,abs(e-.075)); 
        outgoingLight=mix(outgoingLight,h.rgb*1.1,h.a*(e>.03?.24+.05*sin(tm*3.):.0)); outgoingLight=mix(outgoingLight,h.rgb*1.35,h.a*r*.85*step(.03,e)); }
      #include <opaque_fragment>`);
  }; return m;
}
const smooth = t => { t = Math.min(1, Math.max(0, (t - .22) / .56)); return t * t * (3 - 2 * t); };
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
  for (let k = 0; k < 230; k++) { const a = rr() * 6.283, t = Math.acos(1 - rr() * 1.55), lump = .86 + .26 * Math.sin(a * 3 + 1) * Math.sin(t * 2), R = (.20 + rr() * .05) * lump, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], o = [d[0] * R * 1.12, .47 + d[1] * R * .78, d[2] * R * 1.12], z = .034 + rr() * .03, g = .55 + .55 * rr() + .25 * d[1], w = rr() * .05;
    const q = () => [(rr() - .5) * 2 * z, (rr() - .5) * 1.3 * z, (rr() - .5) * 2 * z]; for (let j = 0; j < 3; j++) { const e = q(); v.push(o[0] + e[0], o[1] + e[1], o[2] + e[2]); n.push(d[0], d[1] + .35, d[2]); c.push((.070 + w) * g, .135 * g, .028 * g); } }
  const L = new T.BufferGeometry(); for (const [k, x] of [['position', v], ['normal', n], ['color', c]]) L.setAttribute(k, new T.BufferAttribute(new Float32Array(x), 3)); P.push(L); return T.mergeGeometries(P);
}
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
let G = null;

export async function init(root) {
  box = root; renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2)); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  el = renderer.domElement; root.appendChild(el); scene = new T.Scene(); scene.background = new T.Color('#2a0f12'); scene.fog = new T.Fog('#2a0f12', 24, 46);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
  sun = new T.DirectionalLight('#ffe2b4', 3.0); sun.position.set(-7, 10, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = -8; s.right = 8; s.top = 8; s.bottom = -8; s.far = 30; sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; scene.add(sun, new T.HemisphereLight('#c8d6e6', '#6a5134', .75));
  cam = new T.PerspectiveCamera(36, 1, .1, 90); ctl = new T.OrbitControls(cam, el); ctl.enableDamping = !calm; ctl.dampingFactor = .12; ctl.minPolarAngle = .12; ctl.maxPolarAngle = 1.28; ctl.minDistance = 5; ctl.maxDistance = 30; ctl.enablePan = true; ctl.screenSpacePanning = false; ctl.zoomSpeed = .8;
  const c = document.createElement('canvas'); c.width = W; c.height = H; gridCtx = c.getContext('2d'); gridTex = new T.CanvasTexture(c); gridTex.magFilter = gridTex.minFilter = 1003; gridTex.generateMipmaps = false; gridTex.colorSpace = T.SRGBColorSpace;
  // table and frame
  const wood = noiseTex(256, 1); wood.repeat.set(1.2, 14); const tb = new T.Mesh(new T.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), std({ color: '#3a2014', map: wood, roughness: .55 })); tb.position.y = -.62; tb.receiveShadow = true; scene.add(tb);
  const fm = std({ color: '#5b2f1a', map: wood, roughness: .42 }), gold = std({ color: '#c09040', metalness: 1, roughness: .32 }); const F = .34, a = W / 2, b = H / 2;
  for (const [w, d, x, z] of [[W + F * 2, F, 0, b + F / 2], [W + F * 2, F, 0, -b - F / 2], [F, H, a + F / 2, 0], [F, H, -a - F / 2, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .72, d), fm); m.position.set(x, -.27, z); m.castShadow = m.receiveShadow = true; scene.add(m); }
  for (const [w, d, x, z] of [[W + .06, .035, 0, b + .02], [W + .06, .035, 0, -b - .02], [.035, H, a + .02, 0], [.035, H, -a - .02, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .02, d), gold); m.position.set(x, .095, z); scene.add(m); }
  G = { tree: rainTree(), palm: palm(), hut: hut(), reed: reed(), detail: noiseTex(256, 2), waves: noiseTex(256, 1, true) };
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
  const w = box.clientWidth, h = box.clientHeight, uw = (w - pad.l - pad.r) / w, uh = (h - pad.t - pad.b) / h, c = cam.clone(); c.clearViewOffset(); const a = W / 2 + .3, b = H / 2 + .3, R = Math.hypot(a, b) * .93, P = round ? [...Array(12)].map((_, k) => [Math.cos(k * .5236) * R, 0, Math.sin(k * .5236) * R]) : [[-a, 0, -b], [a, 0, -b], [-a, 0, b], [a, 0, b], [-a + .8, 1.4, z * -(b - .8)], [a - .8, 1.4, z * -(b - .8)]];
  let lo = 4, hi = 60; for (let k = 0; k < 24; k++) { const d = (lo + hi) / 2; c.position.set(0, d * Math.cos(tilt), z * d * Math.sin(tilt)).add(tg); c.lookAt(tg); c.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const q = new T.Vector3(...p).project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } if (Math.max(-x0, x1) < uw && Math.max(-y0, y1) < uh) hi = d; else lo = d; } return hi;
}
// put the whole board in view, seen from a side
export function frame(side = 0, move = true, round = false) {
  seen = side; const w = box.clientWidth, h = box.clientHeight; cam.setViewOffset(w, h, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, w, h); cam.updateProjectionMatrix();
  const z = side ? -1 : 1, tilt = round ? .95 : cam.aspect < .8 ? .52 : .80, tg = new T.Vector3(0, 0, round ? 0 : z * (cam.aspect < .8 ? .35 : .55)), need = fit(tilt, z, tg, round), to = new T.Vector3(0, need * Math.cos(tilt), z * need * Math.sin(tilt)).add(tg);
  ctl.maxDistance = Math.max(24, need * 1.2); scene.fog.near = need * 1.5; scene.fog.far = need * 3.4; if (!move || calm) { cam.position.copy(to); ctl.target.copy(tg); ctl.update(); return Promise.resolve(); }
  const a0 = Math.atan2(cam.position.x, cam.position.z), a1 = side ? Math.PI : 0, da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) || 0, r0 = Math.hypot(cam.position.x, cam.position.z), y0 = cam.position.y, t0 = ctl.target.clone(), r1 = Math.hypot(to.x, to.z);
  return tween(900, k => { const a = a0 + da * k, r = r0 + (r1 - r0) * k; cam.position.set(Math.sin(a) * r, y0 + (to.y - y0) * k, Math.cos(a) * r); ctl.target.lerpVectors(t0, tg, k); });
}
export const turning = on => { spin = on && !calm; };
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) return; const dt = Math.min(.05, (now - clock.t) / 1000); clock.t = now; time.value += dt; if (G) { G.waves.offset.x = time.value * .012; G.waves.offset.y = time.value * .019; }
  for (const w of [...tweens]) { w.t += dt * 1000; const k = Math.min(1, w.t / w.d); w.f(w.e ? k : k * k * (3 - 2 * k)); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.r(); } }
  if (spin) { const a = dt * .10, c = Math.cos(a), s = Math.sin(a), p = cam.position; p.set(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
  if (flag) flag.rotation.y = .3 * Math.sin(time.value * 1.3); ctl.update(); if (!held) renderer.render(scene, cam);
}
function tween(d, f, e) { return new Promise(r => tweens.push({ t: 0, d, f, r, e })); }

// ---------- the land ----------
export function setMap(m) {
  const CENTRE = m.v;   map = m; if (land) { scene.remove(land); land.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); ground.geometry.dispose(); } land = new T.Group(); scene.add(land); treeData = []; treeMeshes = [];
  const Q = 10, nx = W * Q + 1, ny = H * Q + 1, P = new Float32Array(nx * ny * 3), C = new Float32Array(nx * ny * 3), U = new Float32Array(nx * ny * 2), I = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, cx = i / Q, cy = j / Q, s = sample(cx, cy), n = vnoise(cx * 2.3 + 7, cy * 2.3), f = vnoise(cx * 7, cy * 7 + 40); let h = s.h + (n - .5) * .035 + s.m * (f - .5) * .15; if (s.h > .1) h += (f - .5) * .05 * (1 - Math.abs(s.h - .28) / .5);
    P.set([cx - W / 2, h, cy - H / 2], k * 3); U.set([cx / 3, cy / 3], k * 2); const g = .72 + n * .4 + f * .22, wet = s.h < -.06 ? .8 : 1, rock = s.h > .08 && s.h < .50 ? .75 * Math.min(1, (s.h - .08) * 8) : 0; for (let q = 0; q < 3; q++) C[k * 3 + q] = Math.pow(s.c[q] * (1 - rock) + [.40, .34, .25][q] * rock, 1.5) * g * wet * .66;
    if (i < nx - 1 && j < ny - 1) I.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  ground = new T.Mesh(g, ground?.material || marked(std({ vertexColors: true, map: G.detail, roughness: .95 }))); ground.receiveShadow = true; ground.castShadow = true; land.add(ground);
  G.waves.repeat.set(3, 3.6); water = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), water?.material || marked(std({ color: '#2c5458', roughness: .12, metalness: .25, normalMap: G.waves, transparent: true, opacity: .84 }))); water.position.y = -.115; water.receiveShadow = true; land.add(water);
  const r = rng(m.seed + 5), bag = { tree: [], palm: [], reed: [], hut: [] }, add = (k, i, x, z, s, a) => bag[k].push({ i, x: px(i) + x, z: pz(i) + z, s, a, y: k === 'reed' ? -.10 : HT[m.g[i]] - .02 });
  m.g.forEach((t, i) => {
    if (t === 'hutan') { const n = 7, o = r() * 6.28; for (let k = 0; k < n; k++) { const a = o + k * 6.283 / n + (r() - .5) * .4, d = .30 + r() * .13; add(r() < .2 ? 'palm' : 'tree', i, Math.cos(a) * d, Math.sin(a) * d, .72 + r() * .5, r() * 6.28); } }
    if (t === 'paya') for (let k = 0; k < 8; k++) { const a = r() * 6.28, d = .24 + r() * .22; add('reed', i, Math.cos(a) * d, Math.sin(a) * d, .8 + r() * .7, r() * 6); }
    if (t === 'padang' && Y(i) > 1 && Y(i) < H - 2 && r() < .12) add('palm', i, (r() < .5 ? -1 : 1) * .40, -.38, .8 + r() * .3, r() * 6);
    if (t === 'sungai') { for (const n of near4(i)) if (m.g[n] !== 'sungai' && m.g[n] !== 'jambatan' && r() < .45) add('reed', i, (X(n) - X(i)) * .40 + (r() - .5) * .3 * (X(n) === X(i)), (Y(n) - Y(i)) * .40 + (r() - .5) * .3 * (Y(n) === Y(i)), .8 + r() * .5, r() * 6); }
    if (t === 'kampung') { add('hut', i, -.31, -.31, .95, .25); add('hut', i, .31, .31, .95, Math.PI + .25); add('hut', i, .33, -.30, .75, 1.3); add('palm', i, -.40, .36, .95, 1); }
    if (t === 'jambatan') { const b = new T.Group(), w = std({ color: '#7a5732', roughness: .8 }); for (let k = 0; k < 13; k++) { const p = new T.Mesh(new T.BoxGeometry(.62, .03, .078), w); p.position.set((hash(k, i) - .5) * .02, .03, -.54 + k * .09); p.castShadow = p.receiveShadow = true; b.add(p); } for (const x of [-.31, .31]) { const p = new T.Mesh(new T.BoxGeometry(.03, .03, 1.16), w); p.position.set(x, .20, 0); p.castShadow = true; b.add(p); for (const z of [-.54, -.18, .18, .54]) { const q = new T.Mesh(new T.BoxGeometry(.04, .55, .04), w); q.position.set(x, -.06, z); q.castShadow = true; b.add(q); } } b.position.set(px(i), 0, pz(i)); const wet = n => m.g[n] === 'sungai'; if (Y(i) > 0 && Y(i) < H - 1 && (wet(i - W) || wet(i + W)) && !(X(i) > 0 && wet(i - 1)) && !(X(i) < W - 1 && wet(i + 1))) b.rotation.y = Math.PI / 2; land.add(b); }
  });
  for (const k in bag) { if (!bag[k].length) continue; const im = new T.InstancedMesh(G[k], std({ vertexColors: true, side: T.DoubleSide, roughness: .9 }), bag[k].length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; land.add(im); treeMeshes.push(im); treeData.push(bag[k]); }
  // the village banner takes the holder's colour
  const pole = new T.Mesh(new T.CylinderGeometry(.012, .016, 1.1, 6), std({ color: '#5a3d22' })); pole.position.set(px(CENTRE) - .38, .55, pz(CENTRE) + .02); pole.castShadow = true; flag = new T.Mesh(new T.PlaneGeometry(.36, .22).translate(.19, 0, 0), std({ color: '#d8cdb4', side: T.DoubleSide })); flag.position.set(px(CENTRE) - .38, .98, pz(CENTRE) + .02); flag.castShadow = true; land.add(pole, flag); plants(new Set()); marks({});
}
export function banner(f) { flag?.material.color.set(f ? FACTIONS[f].color : '#d8cdb4'); }
function plants(busy) { // trees shrink aside where a unit stands so it can be seen
  const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  treeMeshes.forEach((im, k) => { treeData[k].forEach((d, n) => { const s = d.s * (busy.has(d.i) && im.geometry !== G.hut && im.geometry !== G.reed ? .62 : 1); M.compose(new T.Vector3(d.x, d.y, d.z), q.setFromAxisAngle(up, d.a), new T.Vector3(s, s, s)); im.setMatrixAt(n, M); }); im.instanceMatrix.needsUpdate = true; });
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
const cache = {}; const TOP = { raja: 1.40, hulubalang: 1.18, perajurit: 1.28, pemanah: 1.06, berkuda: 1.26, gajah: 1.26, meriam: .88 };
function pips(m) {
  const { hp, max } = m, c = m.cv || (m.cv = document.createElement('canvas')); c.width = 192; c.height = 56; const x = c.getContext('2d'), w = max * 30 + 18; x.clearRect(0, 0, 192, 56); x.fillStyle = 'rgba(28,14,10,.80)'; x.strokeStyle = m.side ? '#c7cdd2' : '#e4b64e'; x.lineWidth = 4; x.beginPath(); x.roundRect(96 - w / 2, 9, w, 38, 19); x.fill(); x.stroke();
  for (let i = 0; i < max; i++) { x.beginPath(); x.arc(96 - w / 2 + 24 + i * 30, 28, 10, 0, 7); x.fillStyle = i < hp ? (hp === 1 && max > 1 ? '#ff6a4a' : '#8fe07a') : 'rgba(255,255,255,.16)'; x.fill(); }
  if (!m.tag) { m.tex = new T.CanvasTexture(c); m.tex.colorSpace = T.SRGBColorSpace; m.tag = new T.Sprite(new T.SpriteMaterial({ map: m.tex, depthTest: false, transparent: true, toneMapped: false })); m.tag.scale.set(.72, .21, 1); m.tag.renderOrder = 5; m.g.add(m.tag); } m.tex.needsUpdate = true; m.tag.position.y = m.top + .12;
}
function make(g, u) {
  const f = g.f[u.s], k = (f === 'Feringgi' ? 'f_' : 'm_') + u.t, alt = u.s === 1 && twins(g.f), key = k + f + alt; if (!geos[k]) return null; const geo = cache[key] || (cache[key] = dress(k, f, alt)); const mats = [std({ vertexColors: true, roughness: .72 }), std({ vertexColors: true, roughness: .30, metalness: .92 })];
  const o = { g: new T.Group(), side: u.s, hp: u.hp, max: g.maxHp(u.s, u.t), top: TOP[u.t], t: u.t }; const b = new T.Mesh(geo, mats); b.castShadow = true; b.receiveShadow = true; b.position.y = .055; b.rotation.y = u.s ? -Math.PI / 2 : Math.PI / 2; b.rotation.y += u.s ? .30 : .30; o.body = b; b.scale.setScalar(u.t === 'gajah' || u.t === 'berkuda' || u.t === 'meriam' ? 1.02 : 1.16);
  const R = u.t === 'gajah' ? .43 : u.t === 'berkuda' || u.t === 'meriam' ? .40 : .31, base = new T.Mesh(new T.CylinderGeometry(R * .94, R, .055, 36).translate(0, .0275, 0), std({ color: alt ? FACTIONS[f].accent : FACTIONS[f].color, roughness: .5 })), rim = new T.Mesh(new T.CylinderGeometry(R * 1.05, R * 1.07, .026, 36).translate(0, .013, 0), std({ color: u.s ? '#b9c0c6' : '#d9a640', metalness: 1, roughness: .3 })); base.castShadow = rim.castShadow = true; base.receiveShadow = true;
  o.mats = [...mats, base.material]; o.g.add(b, base, rim); o.g.traverse(q => { q.userData.unit = u.id; }); scene.add(o.g); men.set(u.id, o); pips(o); return o;
}
export function sync(g) { // make the board match the game
  const live = new Set(g.units.map(u => u.id)); for (const [id, m] of men) if (!live.has(id) || m.owner !== g.tag) { scene.remove(m.g); men.delete(id); }
  for (const u of g.units) { const m = men.get(u.id) || make(g, u); m.owner = g.tag; m.g.position.set(px(u.i), standY(u.i), pz(u.i)); m.g.rotation.set(0, 0, 0); if (m.hp !== u.hp) { m.hp = u.hp; pips(m); } }
  shade(g); plants(new Set(g.units.map(u => u.i)));
}
export function clear() { for (const m of men.values()) scene.remove(m.g); men.clear(); }
export function shade(g) { for (const u of g.units) { const m = men.get(u.id); if (!m) continue; const c = u.done && u.s === g.side ? .42 : 1; m.mats[0].color.setScalar(c); m.mats[1].color.setScalar(c); } const k = g.unitAt(g.map.v); banner(k ? g.f[k.s] : null); }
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
    const s = p0.clone().add(new T.Vector3(0, .55, 0)).addScaledVector(dir, .35), t = p1.clone().add(new T.Vector3(0, .35, 0)), gun = a.t === 'meriam' || g.f[a.side] === 'Feringgi'; if (gun) { puff(s, 3, '#ffb347', .35, .1); puff(s, a.t === 'meriam' ? 10 : 5, '#d8d2c8', a.t === 'meriam' ? .75 : .4); tween(220, q => a.g.position.copy(p0).addScaledVector(dir, -Math.sin(Math.PI * q) * .12), true); }
    const shot = new T.Mesh(a.t === 'meriam' ? new T.IcosahedronGeometry(.07, 1) : new T.CylinderGeometry(.012, .012, .34, 5).rotateX(Math.PI / 2), std({ color: a.t === 'meriam' ? '#15110f' : '#c9a066', roughness: .5 })); scene.add(shot); const L = s.distanceTo(t), arc = a.t === 'meriam' ? L * .16 : gun ? .02 : L * .20; let last = s.clone();
    await tween((160 + L * 85) * k, q => { const c = s.clone().lerp(t, q); c.y += Math.sin(Math.PI * q) * arc; shot.position.copy(c); if (a.t !== 'meriam') shot.lookAt(c.clone().add(c.clone().sub(last).lengthSq() ? c.clone().sub(last) : dir)); last = c; }, true); scene.remove(shot); if (a.t === 'meriam') puff(p1, 9, '#7a5a3a', .6, .9);
  } else await tween(190 * k, q => a.g.position.copy(p0).addScaledVector(dir, q * q * .46).setY(p0.y + Math.sin(Math.PI * q) * .1), true);
  impact(); const mid = p1.clone().lerp(p0, res.kind === 'shoot' ? 0 : .4).setY(p1.y + .45); if (res.ha || res.hd) puff(mid, 4, '#ffd98a', .30, .4);
  if (res.ha) { e.hp -= res.ha; e.hp = Math.max(0, e.hp); pips(e); } if (res.hd) { a.hp = Math.max(0, a.hp - res.hd); pips(a); }
  const shake = (m, p) => tween(300, q => { m.g.position.x = p.x + Math.sin(q * 28) * .05 * (1 - q); }, true); const jobs = [];
  if (res.ha && !res.eDead) jobs.push(shake(e, p1)); if (res.kind !== 'shoot' && !res.uDead) jobs.push(tween(240 * k, q => a.g.position.lerpVectors(p0.clone().addScaledVector(dir, .46), p0, q)));
  if (res.eDead) jobs.push(fall(res.e, dir)); if (res.uDead) jobs.push(fall(res.u, dir.clone().negate())); await Promise.all(jobs);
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
