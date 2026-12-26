// The table: printed tiles, painted figures, cards with their counters, and dice. One square of the board is one unit.
import * as T from '../vendor/three.js';
import { W, H, X, Y, FACTIONS, rng, baseLimit } from './engine.js';
import { TILES } from './petak.js';
import { typesOf, drawCard, boxAt, CW, CH } from './card.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = .05; // 20 mm to a square
const STAND = { padang: .183, bukit: .415, hutan: .19, paya: .15, sungai: .125, jambatan: .20, kampung: .225 };
const px = i => X(i) - (W - 1) / 2, pz = i => Y(i) - (H - 1) / 2; let map = null; const sy = i => STAND[map.g[i]];
let renderer, scene, cam, ctl, box, el, sun, geos = {}, tileGeo = {}, tiles = [], men = new Map(), tweens = [], cards = [], dice = [], tray, gridCtx, gridTex, spin = 0, pad = { l: 0, r: 0, t: 0, b: 0 }, seat = 0, dirty = 0; const time = { value: 0 }, dims = { value: new T.Vector2(20, 10) }, quick = { v: 1 };
export const hurry = v => { quick.v = v; }; export let held = false; export const hold = v => { held = v; }; export const shot = () => renderer.render(scene, cam);
const std = o => new T.MeshStandardMaterial({ roughness: .8, metalness: 0, ...o });
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

function woodTexture() { // planks of dark teak
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), r = rng(5);
  for (let p = 0; p < 6; p++) { const y = p * 1024 / 6, h = 1024 / 6, l = 17 + r() * 6; x.fillStyle = `hsl(${21 + r() * 5},${44 + r() * 8}%,${l}%)`; x.fillRect(0, y, 1024, h); const q = r() * 9;
    for (let k = 0; k < 150; k++) { const yy = y + r() * h, a = 1 + r() * 5, f = 1 + Math.floor(r() * 2), dk = r() < .62; x.strokeStyle = dk ? `rgba(18,7,2,${.05 + r() * .16})` : `rgba(214,140,80,${.02 + r() * .07})`; x.lineWidth = .6 + r() * 2; x.beginPath(); for (let i = 0; i <= 1024; i += 32) x.lineTo(i, Math.max(y, Math.min(y + h, yy + Math.sin(i / 1024 * 6.283 * f + q) * a))); x.stroke(); }
    x.fillStyle = 'rgba(6,2,0,.75)'; x.fillRect(0, y, 1024, 2.5); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function grain() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), r = rng(8); for (let i = 0; i < n * n; i++) { const v = 90 + r() * 165; im.data.set([v, v, v, 255], i * 4); } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }

// the tiles are painted in the shader from each square's kind of ground and the height of the print
const LOOK = `
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float kindAt(vec2 c){c=clamp(c,vec2(0.),vec2(9.));return floor(texture2D(kinds,(c+.5)/10.).r*255.+.5);}
vec4 look(vec3 q,float up){ // q in millimetres on the tile; gives colour and roughness
  vec2 g=vec2(q.x+100.,100.-q.y)/20.; vec2 c=clamp(floor(g),0.,9.); float k=kindAt(c),h=q.z,n=ns(q.xy*.35),f=ns(q.xy*1.7),m=ns(q.xy*.09);
  vec3 grass=mix(vec3(.17,.27,.06),vec3(.42,.41,.15),m*.75+f*.25)*(.72+.5*n); vec3 col=grass; float ro=.95;
  if(k<1.5&&k>.5){float t=smoothstep(4.2,7.5,h);col=mix(grass,vec3(.46,.34,.15)*(.7+.5*n),t*.68);col=mix(vec3(.30,.25,.19)*(.6+.7*f),col,smoothstep(.45,.85,up));}
  if(k>1.5&&k<2.5)col=mix(vec3(.10,.13,.04),vec3(.20,.17,.08),f);
  if(k>2.5&&k<3.5){col=mix(vec3(.13,.17,.10),vec3(.27,.28,.10),smoothstep(2.5,3.6,h+n*.4));ro=mix(.14,.95,smoothstep(2.5,3.0,h));}
  bool wet=(k>3.5&&k<5.5&&h<3.05)||(h<2.75&&up>.6&&h>1.); 
  if(wet&&!(k>2.5&&k<3.5)){col=mix(vec3(.030,.12,.14),vec3(.10,.24,.22),n*.7+f*.2);ro=.09;} else if(k>3.5&&k<4.5)col=mix(vec3(.42,.34,.20),grass,smoothstep(3.0,3.55,h+n*.2));
  if(k>4.5&&k<5.5&&h>3.4){float pl=hs(vec2(floor(q.x/2.05),floor(q.y/2.05)));col=vec3(.34,.20,.09)*(.7+.35*pl+.35*f);ro=.85;}
  vec2 lc=(g-c-.5)*20.; lc.y=-lc.y;
  if(k>5.5){ col=vec3(.50,.38,.22)*(.72+.45*n); if(h>4.75){ bool hut=abs(abs(lc.x)-7.8)<3.6&&abs(abs(lc.y)-7.8)<3.6; bool tree=lc.x>4.3&&lc.y<-4.3; if(tree)col=h<8.?vec3(.25,.16,.08):mix(vec3(.05,.10,.02),vec3(.16,.26,.06),f*.6+n*.4); else if(hut)col=h>7.55?vec3(.46,.34,.15)*(.6+.55*f):vec3(.27,.14,.065)*(.75+.5*f); else col=vec3(.23,.135,.07)*(.7+.6*f);} }
  if(k<4.5&&!(k>.5&&k<1.5)&&h>4.6||(k>1.5&&k<2.5&&h>4.3)){ bool nearHill=kindAt(floor(g+vec2(.09,0.)))==1.||kindAt(floor(g-vec2(.09,0.)))==1.||kindAt(floor(g+vec2(0.,.09)))==1.||kindAt(floor(g-vec2(0.,.09)))==1.;
    if(!nearHill||h>8.6||k>1.5)col=mix(mix(vec3(.13,.085,.04),vec3(.035,.075,.018),smoothstep(5.2,8.2,h+n)),vec3(.15,.235,.055),clamp(up*.55+f*.45,0.,1.)*smoothstep(7.,11.,h)); }
  if(up<.06&&h<3.55&&(abs(q.x)>99.5||abs(q.y)>99.5)){col=vec3(.20,.13,.075)*(.8+.3*n);ro=.7;}
  return vec4(col,ro); }`;
const KIND = { '.': 0, '^': 1, T: 2, '~': 3, '#': 4, '=': 5, K: 6 };
function tileMaterial(n) {
  const c = document.createElement('canvas'); c.width = c.height = 10; const x = c.getContext('2d'), im = x.createImageData(10, 10); TILES[n].t.forEach((r, j) => [...r].forEach((q, i) => im.data.set([KIND[q], 0, 0, 255], ((9 - j) * 10 + i) * 4))); x.putImageData(im, 0, 0); const kt = new T.CanvasTexture(c); kt.flipY = false; kt.magFilter = kt.minFilter = 1003; kt.generateMipmaps = false;
  const m = std({ roughness: .9 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { kinds: { value: kt }, grid: { value: gridTex }, tm: time, bs: dims });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying vec3 vP;varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vUp=normal.z;vP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying vec3 vP;varying float vUp;uniform sampler2D kinds;uniform sampler2D grid;uniform float tm;uniform vec2 bs;' + LOOK.replace('texture2D(kinds,(c+.5)/10.)', 'texture2D(kinds,vec2(c.x+.5,9.5-c.y)/10.)'))
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 lk=look(vQ,vUp);diffuseColor.rgb=pow(lk.rgb,vec3(1.22))*.62;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=lk.a;')
      .replace('#include <opaque_fragment>', `vec2 c=vP.xz+bs*.5; if(c.x>0.&&c.y>0.&&c.x<bs.x&&c.y<bs.y&&vP.y<.52){ vec2 f=fract(c); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),w=fwidth(c.x)+fwidth(c.y);
        outgoingLight=mix(outgoingLight,vec3(.02,.012,.006),(1.-smoothstep(.008,.014+w,e))*.55*smoothstep(.5,.8,vUp));
        vec4 h=texture2D(grid,vec2((floor(c.x)+.5)/bs.x,1.-(floor(c.y)+.5)/bs.y)); float r=1.-smoothstep(.05,.075,abs(e-.075));
        outgoingLight=mix(outgoingLight,h.rgb*.95,h.a*step(.03,e)*(.34+.07*sin(tm*3.))); outgoingLight=mix(outgoingLight,h.rgb*1.35,h.a*r*.9*step(.03,e)); }
      #include <opaque_fragment>`);
  }; return m;
}
function crease(v, ix) { // sharp edges stay sharp, slopes stay smooth
  const nf = ix.length / 3, fn = new Float32Array(nf * 3), at = Array.from({ length: v.length / 3 }, () => []); for (let f = 0; f < nf; f++) { const [a, b, c] = [ix[f * 3] * 3, ix[f * 3 + 1] * 3, ix[f * 3 + 2] * 3], u = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]], w = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]]; fn[f * 3] = u[1] * w[2] - u[2] * w[1]; fn[f * 3 + 1] = u[2] * w[0] - u[0] * w[2]; fn[f * 3 + 2] = u[0] * w[1] - u[1] * w[0]; for (let k = 0; k < 3; k++) at[ix[f * 3 + k]].push(f); }
  const len = f => Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1e-9, P = new Float32Array(ix.length * 3), N = new Float32Array(ix.length * 3); for (let f = 0; f < nf; f++) { const l = len(f); for (let k = 0; k < 3; k++) { const i = ix[f * 3 + k], o = (f * 3 + k) * 3; let x = 0, y = 0, z = 0; for (const g of at[i]) { const d = (fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2]) / (l * len(g)); if (d > .72) { x += fn[g * 3]; y += fn[g * 3 + 1]; z += fn[g * 3 + 2]; } } const q = Math.hypot(x, y, z) || 1; P.set([v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], o); N.set([x / q, y / q, z / q], o); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g;
}
export async function init(root) {
  box = root; renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2)); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  el = renderer.domElement; root.appendChild(el); scene = new T.Scene(); scene.background = new T.Color('#140b07'); scene.fog = new T.Fog('#140b07', 34, 70); const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .30;
  sun = new T.DirectionalLight('#ffdcaa', 2.9); sun.position.set(-9, 17, 7); sun.castShadow = true; const q = innerWidth < 800 ? 2048 : 4096; sun.shadow.mapSize.set(q, q); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; scene.add(sun, sun.target, new T.HemisphereLight('#ffeacb', '#4a2c18', .42));
  cam = new T.PerspectiveCamera(34, 1, .3, 140); ctl = new T.OrbitControls(cam, el); ctl.enableDamping = !calm; ctl.dampingFactor = .12; ctl.minPolarAngle = .08; ctl.maxPolarAngle = 1.35; ctl.minDistance = 5; ctl.maxDistance = 60; ctl.zoomSpeed = .8; ctl.screenSpacePanning = false;
  const c = document.createElement('canvas'); c.width = 20; c.height = 10; gridCtx = c.getContext('2d'); gridTex = new T.CanvasTexture(c); gridTex.magFilter = gridTex.minFilter = 1003; gridTex.generateMipmaps = false; gridTex.colorSpace = T.SRGBColorSpace;
  const table = new T.Mesh(new T.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), std({ map: woodTexture(), bumpMap: grain(), bumpScale: .25, roughness: .66, envMapIntensity: .6 })); table.receiveShadow = true; scene.add(table);
  tray = new T.Group(); const felt = new T.Mesh(new T.BoxGeometry(4.4, .06, 7.4).translate(0, .06, 0), std({ color: '#15342a', roughness: 1 })), wood = std({ color: '#4a2713', roughness: .42 }); felt.receiveShadow = true; tray.add(felt); for (const [w, d, x, z] of [[.24, 7.88, -2.32, 0], [.24, 7.88, 2.32, 0], [4.4, .24, 0, -3.82], [4.4, .24, 0, 3.82]]) { const m = new T.Mesh(new T.BoxGeometry(w, .5, d).translate(x, .25, z), wood); m.castShadow = m.receiveShadow = true; tray.add(m); } scene.add(tray);
  const J = await (await fetch('img/jubin.json')).json(), get = async u => (await fetch(u)).arrayBuffer(), [tb, pb, PJ] = await Promise.all([get('img/jubin.bin'), get('img/pieces.bin'), fetch('img/pieces.json').then(r => r.json())]);
  for (const [n, [o, nv, ni]] of Object.entries(J.mesh || J)) { if (!nv) continue; const a = new Int16Array(tb.slice(o, o + nv * 6)), v = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { v[i * 3] = a[i * 3] / 300; v[i * 3 + 1] = a[i * 3 + 1] / 300; v[i * 3 + 2] = a[i * 3 + 2] / 1000; } tileGeo[n] = crease(v, new Uint16Array(tb.slice(o + nv * 6, o + nv * 6 + ni * 2))); }
  for (const [k, [o, nv, ni]] of Object.entries(PJ)) {
    const p = new Int16Array(pb.slice(o, o + nv * 6)), n = new Int8Array(pb.slice(o + nv * 6, o + nv * 10)), ii = new Uint16Array(pb.slice(o + nv * 10, o + nv * 10 + ni * 2)), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), part = new Uint8Array(nv), shiny = [], dull = [];
    for (let i = 0; i < nv; i++) { for (let j = 0; j < 3; j++) { pos[i * 3 + j] = p[i * 3 + j] / 32767 * 2; nor[i * 3 + j] = n[i * 4 + j] / 127; } part[i] = n[i * 4 + 3]; } for (let i = 0; i < ni; i += 3) (part[ii[i]] === 5 || part[ii[i]] === 8 ? shiny : dull).push(ii[i], ii[i + 1], ii[i + 2]); geos[k] = { pos, nor, part, ix: new Uint16Array([...dull, ...shiny]), n: dull.length };
  }
  makeDie(); new ResizeObserver(() => { size(); view(seat, false); }).observe(root); size(); requestAnimationFrame(loop);
}
let ow = 0, oh = 0; function size() { const w = box.clientWidth, h = box.clientHeight; if (!w || !h || (w === ow && h === oh)) return; ow = w; oh = h; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
let last = performance.now(); function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; time.value += dt; for (const w of [...tweens]) { w.t += dt * 1000 * quick.v; const k = Math.min(1, w.t / w.d); w.f(w.e ? k : k * k * (3 - 2 * k)); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.r(); } }
  if (spin) { const a = dt * .07, c = Math.cos(a), s = Math.sin(a), p = cam.position, t = ctl.target, x = p.x - t.x, z = p.z - t.z; p.x = t.x + x * c + z * s; p.z = t.z - x * s + z * c; } ctl.update(); const t = ctl.target, L = W / 2 + 6; const cx = Math.max(-L, Math.min(L, t.x)) - t.x, cz = Math.max(-11, Math.min(11, t.z)) - t.z; if (cx || cz) { t.x += cx; t.z += cz; cam.position.x += cx; cam.position.z += cz; } if (!held) renderer.render(scene, cam);
}
const tween = (d, f, e) => new Promise(r => tweens.push({ t: 0, d: calm ? Math.min(d, 80) : d, f, r, e })); export const wait = ms => tween(ms, () => {}, true);

// ---------- the board ----------
export function setTiles(m) { // m.lay: [tile, quarter turns clockwise]
  map = m; dims.value.set(W, H); const same = (a, b) => a && b && a[0] === b[0]; const old = tiles; tiles = m.lay.map((l, i) => { const keep = old.findIndex(o => o && same(o.l, l)); let o; if (keep >= 0) { o = old[keep]; old[keep] = null; } else { o = { m: new T.Mesh(tileGeo[l[0]], tileMaterial(l[0])) }; o.m.rotation.x = -Math.PI / 2; o.m.scale.setScalar(S); o.m.castShadow = o.m.receiveShadow = true; o.g = new T.Group(); o.g.add(o.m); scene.add(o.g); o.g.position.set((i - (m.lay.length - 1) / 2) * 10, 2.5, 0); o.g.rotation.y = -l[1] * Math.PI / 2; } const a0 = o.g.rotation.y, p0 = o.g.position.clone(), x1 = (i - (m.lay.length - 1) / 2) * 10 + (i ? .012 : 0); let da = -l[1] * Math.PI / 2 - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); o.l = [...l];
    const id = o.id = (o.id || 0) + 1; tween(420, k => { if (o.id !== id) return; o.g.rotation.y = a0 + da * k; o.g.position.set(p0.x + (x1 - p0.x) * k, p0.y * (1 - k) + (Math.abs(da) > .01 || Math.abs(p0.x - x1) > .1 ? Math.sin(Math.PI * k) * .9 : 0), 0); }); return o; });
  for (const o of old) if (o) scene.remove(o.g); const c = gridCtx.canvas; if (c.width !== W) { c.width = W; gridTex.dispose(); gridTex.needsUpdate = true; } marks({}); tray.position.x = W / 2 + 3.4;
  const s = sun.shadow.camera, a = W / 2 + 6; s.left = -a; s.right = a; s.top = 13; s.bottom = -13; s.near = 1; s.far = 60; s.updateProjectionMatrix();
}
const HUE = { go: '#7fe06a', hit: '#ff5236', me: '#ffd96a', foe: '#ff9d4a', here: '#ffffff', bad: '#ff3020' };
export function marks(m) { gridCtx.clearRect(0, 0, W, H); for (const [k, l] of Object.entries(m)) { gridCtx.fillStyle = HUE[k]; for (const i of l) { gridCtx.clearRect(X(i), Y(i), 1, 1); gridCtx.fillRect(X(i), Y(i), 1, 1); } } gridTex.needsUpdate = true; }
export const cover = p => { pad = { l: 0, r: 0, t: 0, b: 0, ...p }; };
// seat: 0 the near long side, 1 the far one, 2 the short side by the dice, 'orbit' for the menu
export const upright = () => box.clientWidth / box.clientHeight < 1; const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
export function view(k = 0, move = true, at) {
  if (!cam || !W) return Promise.resolve(); seat = k; const w = box.clientWidth, h = box.clientHeight; spin = k === 'orbit' && !calm; cam.setViewOffset(w, h, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, w, h); const yaw = k === 'orbit' ? .5 : YAW[k], short = k === 2 || k === 3, tilt = k === 'orbit' ? 1.02 : short ? .50 : upright() ? .86 : .80, dir = new T.Vector3(Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt));
  const x1 = W / 2 + (k === 'orbit' ? 0 : 5.9), P = at ? at.flatMap(i => [[px(i) - 1, 0, pz(i) - 1], [px(i) + 1, .8, pz(i) + 1], [px(i) - 1, .8, pz(i) + 1], [px(i) + 1, 0, pz(i) - 1]]) : [[-W / 2, 0, -5.1], [x1, 0, -5.1], [-W / 2, 0, 5.1], [x1, 0, 5.1], [-W / 2, 1, -5]], ax = P.map(p => p[0]), az = P.map(p => p[2]), tg = new T.Vector3((Math.min(...ax) + Math.max(...ax)) / 2, 0, (Math.min(...az) + Math.max(...az)) / 2); if (k === 'orbit') tg.set(0, 0, 0);
  const uw = Math.max(.3, (w - pad.l - pad.r) / w), uh = Math.max(.3, (h - pad.t - pad.b) / h), c = cam.clone(); c.clearViewOffset(); let lo = 4, hi = 80; const fits = d => { c.position.copy(tg).addScaledVector(dir, d); c.lookAt(tg); c.updateMatrixWorld(); return P.map(p => new T.Vector3(...p).project(c)); };
  for (let n = 0; n < 3; n++) { lo = 4; hi = 80; for (let j = 0; j < 22; j++) { const d = (lo + hi) / 2, q = fits(d); if (Math.max(...q.map(p => p.x)) - Math.min(...q.map(p => p.x)) < 2 * uw * .97 && Math.max(...q.map(p => p.y)) - Math.min(...q.map(p => p.y)) < 2 * uh * .97) hi = d; else lo = d; } if (k === 'orbit') { hi = Math.max(hi * .9, upright() ? 30 : 22); break; } const q = fits(hi), my = (Math.max(...q.map(p => p.y)) + Math.min(...q.map(p => p.y))) / 2, mx = (Math.max(...q.map(p => p.x)) + Math.min(...q.map(p => p.x))) / 2, t = Math.tan(c.fov * Math.PI / 360) * hi; tg.x -= Math.sin(yaw) * my * t / Math.cos(tilt) - Math.cos(yaw) * mx * t * c.aspect; tg.z -= Math.cos(yaw) * my * t / Math.cos(tilt) + Math.sin(yaw) * mx * t * c.aspect; }
  const to = tg.clone().addScaledVector(dir, hi); ctl.maxDistance = Math.max(50, hi * 1.3); scene.fog.near = Math.max(34, hi * 1.35); scene.fog.far = scene.fog.near * 2; if (!move || calm) { cam.position.copy(to); ctl.target.copy(tg); ctl.update(); return Promise.resolve(); }
  const o0 = cam.position.clone().sub(ctl.target), t0 = ctl.target.clone(), a0 = Math.atan2(o0.x, o0.z), r0 = Math.hypot(o0.x, o0.z), y0 = o0.y, o1 = to.clone().sub(tg), r1 = Math.hypot(o1.x, o1.z), y1 = o1.y, da = Math.atan2(Math.sin(yaw - a0), Math.cos(yaw - a0));
  return tween(800, q => { const a = a0 + da * q, r = r0 + (r1 - r0) * q; ctl.target.lerpVectors(t0, tg, q); cam.position.set(ctl.target.x + Math.sin(a) * r, y0 + (y1 - y0) * q, ctl.target.z + Math.cos(a) * r); });
}
// a glance at the dice tray when it is out of sight, and back again
async function peek() {
  if (diceSeen()) return null; const p0 = cam.position.clone(), t0 = ctl.target.clone(), s0 = spin; spin = 0; const w = box.clientWidth, h = box.clientHeight, uw = (w - pad.l - pad.r) / w, uh = (h - pad.t - pad.b) / h, d = Math.max(5.6 / uw / cam.aspect, 7.4 / uh) / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.22, tg = new T.Vector3(tray.position.x, 0, 0), dir = p0.clone().sub(t0).setY(0).normalize().multiplyScalar(.5).setY(.86), p1 = tg.clone().addScaledVector(dir, d);
  const go = (a, b, c, e) => tween(550, k => { cam.position.lerpVectors(a, b, k); ctl.target.lerpVectors(c, e, k); }); await go(p0, p1, t0, tg); return async () => { spin = s0; await go(cam.position.clone(), p0, ctl.target.clone(), t0); };
}

// ---------- the figures ----------
function dress(k, f, alt) {
  const g = geos[k], F = FACTIONS[f], fer = f === 'Feringgi', c1 = new T.Color(fer ? '#37323c' : alt ? F.accent : F.color), c2 = new T.Color(fer ? '#b3201c' : alt ? '#2a1512' : F.accent), C = [fer ? '#d9a27c' : '#9a6540', c1, c2, c2, '#6b4526', '#c9ced2', fer ? '#8b1f1a' : '#7a4a22', k.endsWith('gajah') ? '#6d645e' : '#5b3820', '#d9a640', '#eee3c4', '#1c1714'].map(x => new T.Color(x));
  if (k.endsWith('berkuda')) C[7] = new T.Color(fer ? '#8d857a' : '#6a3f22'); if (k.endsWith('meriam')) C[8] = new T.Color('#a8803c'); const a = new Float32Array(g.part.length * 3); g.part.forEach((p, i) => { const c = C[p] || C[1], s = p === 1 || p === 2 || p === 7 ? .92 + .16 * hash(i, p) : 1; a.set([c.r * s, c.g * s, c.b * s], i * 3); });
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(g.pos, 3)); o.setAttribute('normal', new T.BufferAttribute(g.nor, 3)); o.setAttribute('color', new T.BufferAttribute(a, 3)); o.setIndex(new T.BufferAttribute(g.ix, 1)); o.addGroup(0, g.n, 0); o.addGroup(g.n, g.ix.length - g.n, 1); return o;
}
const twins = f => { const a = new T.Color(FACTIONS[f[0]].color), b = new T.Color(FACTIONS[f[1]].color); return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < .05; }, cache = {}, TOP = { raja: 1.40, hulubalang: 1.18, perajurit: 1.28, pemanah: 1.06, kerahan: 1.02, berkuda: 1.26, gajah: 1.26, meriam: .88 };
function pips(m) {
  const { hp, max } = m, c = m.cv || (m.cv = document.createElement('canvas')); c.width = 224; c.height = 56; const x = c.getContext('2d'), w = max * 28 + 46; x.clearRect(0, 0, 224, 56); x.fillStyle = 'rgba(28,14,10,.82)'; x.strokeStyle = m.side ? '#c7cdd2' : '#e4b64e'; x.lineWidth = 4; x.beginPath(); x.roundRect(112 - w / 2, 9, w, 38, 19); x.fill(); x.stroke(); x.fillStyle = '#f3e3bd'; x.font = '700 25px "Source Serif 4", serif'; x.textAlign = 'center'; x.fillText(m.n, 112 - w / 2 + 20, 37);
  for (let i = 0; i < max; i++) { x.beginPath(); x.arc(112 - w / 2 + 46 + i * 28, 28, 9.5, 0, 7); x.fillStyle = i < hp ? (hp === 1 && max > 1 ? '#ff6a4a' : '#8fe07a') : 'rgba(255,255,255,.16)'; x.fill(); }
  if (!m.tag) { m.tex = new T.CanvasTexture(c); m.tex.colorSpace = T.SRGBColorSpace; m.tag = new T.Sprite(new T.SpriteMaterial({ map: m.tex, depthTest: false, transparent: true, toneMapped: false })); m.tag.scale.set(.84, .21, 1); m.tag.renderOrder = 5; m.g.add(m.tag); } m.tex.needsUpdate = true; m.tag.position.y = m.top + .12;
}
function make(g, u) {
  const f = g.f[u.s], k = (f === 'Feringgi' ? 'f_' : 'm_') + u.t, alt = u.s === 1 && twins(g.f), key = k + f + alt, geo = cache[key] || (cache[key] = dress(k, f, alt)), mats = [std({ vertexColors: true, roughness: .72 }), std({ vertexColors: true, roughness: .30, metalness: .92 })], big = ['gajah', 'berkuda', 'meriam'].includes(u.t);
  const o = { g: new T.Group(), side: u.s, hp: u.hp, max: g.maxHp(u.s, u.t), top: TOP[u.t], t: u.t, n: u.t === 'raja' ? 'R' : u.n }, b = new T.Mesh(geo, mats); b.castShadow = b.receiveShadow = true; b.position.y = .055; b.rotation.y = (u.s ? -Math.PI / 2 : Math.PI / 2) + .30; b.scale.setScalar(big ? .98 : 1.12);
  const R = big ? .40 : .34, base = new T.Mesh(new T.CylinderGeometry(R * .94, R, .07, 36).translate(0, .035, 0), std({ color: alt ? FACTIONS[f].accent : FACTIONS[f].color, roughness: .5 })), rim = new T.Mesh(new T.CylinderGeometry(R * 1.04, R * 1.06, .024, 36).translate(0, .012, 0), std({ color: u.s ? '#b9c0c6' : '#d9a640', metalness: 1, roughness: .3 })); base.castShadow = rim.castShadow = base.receiveShadow = true;
  o.mats = [...mats, base.material]; o.g.add(b, base, rim); o.g.traverse(q => { q.userData.unit = u.id; }); scene.add(o.g); men.set(u.id, o); pips(o); return o;
}
export function sync(g) {
  const live = new Set(g.units.map(u => u.id)); for (const [id, m] of men) if (!live.has(id) || m.owner !== g.tag) { scene.remove(m.g); men.delete(id); }
  for (const u of g.units) { const m = men.get(u.id) || make(g, u); m.owner = g.tag; m.g.position.set(px(u.i), sy(u.i), pz(u.i)); m.g.quaternion.identity(); if (m.hp !== u.hp) { m.hp = u.hp; pips(m); } } shade(g); counters(g);
}
export function clear() { for (const m of men.values()) scene.remove(m.g); men.clear(); for (const c of cards) scene.remove(c.g); cards = []; rest(); }
export function shade(g) { for (const u of g.units) { const m = men.get(u.id); if (!m) continue; const c = u.done && u.s === g.side ? .5 : 1; m.mats[0].color.setScalar(c); m.mats[1].color.setScalar(c); } }
export function lift(id) { for (const [k, m] of men) m.g.scale.setScalar(k === id ? 1.10 : 1); }
export const hide = (g, s) => { for (const u of g.units) { const m = men.get(u.id); if (m) m.g.visible = u.s !== s; } };
export async function walk(g, u, path) { const m = men.get(u.id); if (!m) return; for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], y0 = sy(a), y1 = sy(b); await tween(250, t => m.g.position.set(px(a) + (px(b) - px(a)) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * .30, pz(a) + (pz(b) - pz(a)) * t)); } }
export async function fight(g, res, impact) {
  const a = men.get(res.u), e = men.get(res.e); if (!a || !e) { impact(); return; } const p0 = a.g.position.clone(), p1 = e.g.position.clone(), dir = p1.clone().sub(p0).setY(0).normalize(), far = res.kind === 'shoot';
  if (far) { const s = p0.clone().setY(p0.y + .6), t = p1.clone().setY(p1.y + .4), ball = new T.Mesh(new T.IcosahedronGeometry(.055, 1), std({ color: '#e9c873', roughness: .3, emissive: '#6b4a10' })), L = s.distanceTo(t); scene.add(ball); await tween(180 + L * 90, q => { ball.position.lerpVectors(s, t, q); ball.position.y += Math.sin(Math.PI * q) * L * .18; }, true); scene.remove(ball); }
  else await tween(210, q => a.g.position.copy(p0).addScaledVector(dir, q * q * .42).setY(p0.y + Math.sin(Math.PI * q) * .16), true);
  impact(); if (res.ha) { e.hp = Math.max(0, e.hp - res.ha); pips(e); } if (res.hd) { a.hp = Math.max(0, a.hp - res.hd); pips(a); } counters(g, true); const shake = (m, p) => tween(300, q => { m.g.position.x = p.x + Math.sin(q * 28) * .05 * (1 - q); }, true), jobs = [];
  if (res.ha && !res.eDead) jobs.push(shake(e, p1)); if (!far && !res.uDead) jobs.push(tween(240, q => a.g.position.lerpVectors(p0.clone().addScaledVector(dir, .42), p0, q))); if (res.eDead) jobs.push(fall(res.e, dir)); if (res.uDead) jobs.push(fall(res.u, dir.clone().negate())); await Promise.all(jobs);
  const slide = async (m, i) => { const q0 = m.g.position.clone(), q1 = new T.Vector3(px(i), sy(i), pz(i)); await tween(420, q => { m.g.position.lerpVectors(q0, q1, q); m.g.position.y += Math.sin(Math.PI * q) * .25; }); }; if (res.back && men.get(res.back.id)) await slide(men.get(res.back.id), res.back.to); if (res.trample) await slide(a, res.to);
}
function fall(id, dir) { const m = men.get(id); if (!m) return; men.delete(id); m.tag.visible = false; const p = m.g.position.clone(), ax = new T.Vector3(dir.z, 0, -dir.x), q = new T.Quaternion(); return tween(460, k => { q.setFromAxisAngle(ax, Math.min(1, k * 1.3) * 1.45); m.g.quaternion.copy(q); m.g.position.y = p.y + .1 * k; }, true).then(() => tween(420, k => { m.g.position.y = p.y + .1 + k * 2.4; m.g.scale.setScalar(1 - k * .7); })).then(() => scene.remove(m.g)); }

// ---------- cards on the table, with a counter for every unit ----------
const cs = 2.34 / CW, cardGeo = [new T.BoxGeometry(2.34, .03, 2.34 * CH / CW), new T.PlaneGeometry(2.34, 2.34 * CH / CW).rotateX(-Math.PI / 2).translate(0, .0165, 0)], tokGeo = new T.CylinderGeometry(.115, .125, .075, 24); let deal = 0;
export async function layCards(g) {
  const id = ++deal; for (const c of cards) scene.remove(c.g); cards = []; const L = []; for (const s of [0, 1]) for (const t of typesOf(g.f[s])) { const n = g.units.filter(u => u.s === s && u.t === t).reduce((a, u) => Math.max(a, u.n), 0), lim = t === 'raja' ? 1 : Math.max(1, baseLimit(g.f[s], t)); for (let k = 0; k * lim < n; k++) L.push({ s, t, k, lim, f: g.f[s] }); }
  for (const s of [0, 1]) { const l = L.filter(c => c.s === s), gap = Math.min(2.52, (W + 4) / l.length); l.forEach((c, i) => { c.x = (i - (l.length - 1) / 2) * gap; c.y = gap < 2.36 ? i * .02 : 0; }); }
  for (const c of L) { const cv = await drawCard(c.f, c.t); if (id !== deal) return; const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; c.g = new T.Group(); const b = new T.Mesh(cardGeo[0], std({ color: '#e9dcc0', roughness: .7 })), p = new T.Mesh(cardGeo[1], std({ map: tx, roughness: .85 })); b.castShadow = b.receiveShadow = p.receiveShadow = true; c.g.add(b, p); c.g.position.set(c.x * (c.s ? -1 : 1), .02 + c.y, (H / 2 + 2.75) * (c.s ? -1 : 1)); c.g.rotation.y = (c.s ? Math.PI : 0) + (hash(c.x, c.s) - .5) * .03; c.tok = {}; scene.add(c.g); cards.push(c); }
  counters(g);
}
export function counters(g, slide) { // one counter per unit, on its strength
  for (const c of cards) for (let r = 0; r < c.lim; r++) { const n = c.k * c.lim + r + 1, u = g.units.find(q => q.s === c.s && q.t === c.t && q.n === n); let t = c.tok[r]; if (!u && !t) continue; if (!t) { t = c.tok[r] = new T.Mesh(tokGeo, std({ color: '#b3281c', roughness: .28 })); t.castShadow = true; c.g.add(t); } const b = boxAt(c.f, c.t, r, u ? u.hp : 0), to = new T.Vector3((b.x - CW / 2) * cs, .055, (b.y - CH / 2) * cs); if (slide && t.position.distanceTo(to) > .01) { const a = t.position.clone(); tween(500, k => { t.position.lerpVectors(a, to, k); t.position.y += Math.sin(Math.PI * k) * .12; }); } else if (!slide) t.position.copy(to); }
}
export function lookCards(s) { // lean over one player's cards
  const z = (H / 2 + 2.75) * (s ? -1 : 1), tg = new T.Vector3(0, 0, z), w = upright() ? 13 : W / 2 + 3, d = Math.max(w / Math.tan(cam.fov * Math.PI / 360) / cam.aspect * (upright() ? .75 : 1), 9); spin = 0; const p0 = cam.position.clone(), t0 = ctl.target.clone(), p1 = tg.clone().add(new T.Vector3(0, d * .92, (s ? -1 : 1) * d * .38)); return tween(800, k => { cam.position.lerpVectors(p0, p1, k); ctl.target.lerpVectors(t0, tg, k); });
}

// ---------- dice ----------
let dieGeo, dieTex; const UPS = { 1: [0, 0, 0], 2: [-Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 5: [Math.PI / 2, 0, 0], 6: [Math.PI, 0, 0] };
function makeDie() { // a cube with rounded corners; the pips are drawn on a texture strip of six faces
  const c = document.createElement('canvas'); c.width = 768; c.height = 128; const x = c.getContext('2d'), D = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }; x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 128); for (const [v, l] of Object.entries(D)) for (const [a, b] of l) { x.beginPath(); x.arc((v - 1) * 128 + 64 + a * 31, 64 + b * 31, v === '1' ? 17 : 12.5, 0, 7); x.fillStyle = v === '1' ? '#c2261b' : '#1a1210'; x.fill(); } dieTex = new T.CanvasTexture(c); dieTex.colorSpace = T.SRGBColorSpace; dieTex.anisotropy = 8;
  // faces: up 1, down 6, front(+z) 2, back 5, right(+x) 3, left 4
  const n = 8, P = [], N = [], U = [], I = [], h = .26, r = .07, F = [[1, [0, 1, 0], [1, 0, 0]], [6, [0, -1, 0], [1, 0, 0]], [2, [0, 0, 1], [1, 0, 0]], [5, [0, 0, -1], [1, 0, 0]], [3, [1, 0, 0], [0, 0, 1]], [4, [-1, 0, 0], [0, 0, 1]]];
  for (const [v, nn, u] of F) { const N0 = new T.Vector3(...nn), U0 = new T.Vector3(...u), V0 = new T.Vector3().crossVectors(N0, U0), o = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1, b = j / n * 2 - 1, p = N0.clone().addScaledVector(U0, a).addScaledVector(V0, b).multiplyScalar(h), q = p.clone().clamp(new T.Vector3(-h + r, -h + r, -h + r), new T.Vector3(h - r, h - r, h - r)), d = p.clone().sub(q).normalize(); q.addScaledVector(d, r); P.push(q.x, q.y, q.z); N.push(d.x, d.y, d.z); U.push((v - 1 + (a * .5 + .5) * .98 + .01) / 6, b * .5 + .5); if (i < n && j < n) { const k = o + j * (n + 1) + i; I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } } }
  dieGeo = new T.BufferGeometry(); dieGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); dieGeo.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); dieGeo.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2)); dieGeo.setIndex(I); rest();
}
function die(red) { const m = new T.Mesh(dieGeo, std({ map: dieTex, color: red ? '#e2604f' : '#f7ecd2', roughness: .28 })); m.castShadow = m.receiveShadow = true; return m; }
function rest() { if (!dieGeo) return; for (const d of dice) tray.remove(d.m); dice = []; for (let k = 0; k < 14; k++) { const m = die(k > 6); m.position.set(k < 7 ? -.5 : .5, .35, ((k % 7) - 3) * .78); m.rotation.set(...UPS[k % 6 + 1]); m.position.x += (hash(k, 1) - .5) * .3; tray.add(m); dice.push({ m }); } }
export async function roll(ra, rd, na = 9, nd = 9) { // the attacker's ivory dice and the defender's red ones
  const back = await peek();
  for (const d of dice) tray.remove(d.m); dice = []; const Q = new T.Quaternion(), all = [...ra.map((v, i) => [v, 0, i, ra.length, v >= na]), ...rd.map((v, i) => [v, 1, i, rd.length, v >= nd])];
  const jobs = all.map(([v, red, i, n, hit], k) => { const m = die(red), per = Math.min(n, 6), row = (i / 6) | 0, wide = Math.min(1.12, 6.4 / per), end = new T.Vector3((red ? -1.15 : 1.15) + (row ? (red ? -.7 : .7) : 0) * .9 + (hash(k, 2) - .5) * .2, .35, ((i % 6) - (Math.min(n - row * 6, 6) - 1) / 2) * wide + (hash(k, 3) - .5) * .16), start = new T.Vector3(3 + hash(k, 4) * 1.5, 3.2 + hash(k, 5), end.z * .3 + (hash(k, 6) - .5) * 2), spinY = (hash(k, 7) - .5) * .9, qe = new T.Quaternion().setFromEuler(new T.Euler(0, spinY, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(...UPS[v]))), ax = new T.Vector3(hash(k, 8) - .5, hash(k, 9) - .5, 1).normalize(), turns = 9 + hash(k, 10) * 7; tray.add(m); dice.push({ m });
    return tween(1050 + hash(k, 11) * 350, q => { const s = 1 - (1 - q) ** 2; m.position.lerpVectors(start, end, s); m.position.y = q < .5 ? start.y + (.35 - start.y) * (q / .5) ** 2 : .35 + Math.abs(Math.sin((q - .5) * 12.57)) * .55 * (1 - q); Q.setFromAxisAngle(ax, turns * (1 - q) ** 2); m.quaternion.copy(Q).multiply(qe); }, true).then(() => tween(220, t => { m.position.y = .35 + (hit ? .16 * t : 0); m.material.color.set(red ? '#e2604f' : '#f7ecd2').multiplyScalar(hit ? 1 : 1 - .62 * t); if (hit) m.material.emissive.set(red ? '#5a1008' : '#6b4a00').multiplyScalar(t); })); });
  await Promise.all(jobs); await wait(back ? 700 : 250); if (back) await back();
}
export const diceSeen = () => { const p = new T.Vector3(tray.position.x, .3, 0).project(cam); const w = box.clientWidth, h = box.clientHeight, x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h; return x > pad.l + 30 && x < w - pad.r - 30 && y > pad.t + 20 && y < h - pad.b - 20; };

// ---------- tapping ----------
export function onTap(cb) {
  let d = null; const ray = new T.Raycaster(), v = new T.Vector2(); el.addEventListener('pointerdown', e => { d = d ? { bad: true } : { x: e.clientX, y: e.clientY }; }); addEventListener('pointercancel', () => { d = null; });
  addEventListener('pointerup', e => { if (!d) return; const q = d; d = null; if (q.bad || e.target !== el || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9) return; const r = el.getBoundingClientRect(); v.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v, cam);
    const man = ray.intersectObjects([...men.values()].filter(m => m.g.visible).flatMap(m => m.g.children.filter(c => c.isMesh)), false)[0], gd = ray.intersectObjects(tiles.map(t => t.m), false)[0], cd = ray.intersectObjects(cards.map(c => c.g.children[1]), false)[0]; let i = null; if (gd) { const x = Math.floor(gd.point.x + W / 2), y = Math.floor(gd.point.z + H / 2); if (x >= 0 && y >= 0 && x < W && y < H) i = y * W + x; }
    cb({ unit: man ? man.object.userData.unit : null, square: i, card: !gd && !man && cd ? cards.find(c => c.g === cd.object.parent) : null, tile: gd ? tiles.findIndex(t => t.m === gd.object) : null }); });
}
export const spot = i => { const p = new T.Vector3(px(i), sy(i) + .3, pz(i)).project(cam), r = el.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; };
