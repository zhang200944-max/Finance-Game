import * as THREE from 'three';
import { LOD, makeDetail, makeMaterial, makeLine, Post, uni, glow, glowTex, rng } from './gfx.js';
import { Figure } from './figures.js';
import { buildStreet, PRESET } from './street.js';
import { buildTavern, ROOM } from './tavern.js';
import { audio } from './audio.js';
import skyDusk from './sky/dusk.webp'; import skyNight from './sky/night.webp'; import skyDay from './sky/day.webp';

const $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const TEST = /[?&]test/.test(location.search), CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer:coarse)').matches; const low = coarse && Math.min(screen.width, screen.height) < 820;
const wait = ms => new Promise(r => G.timers.push({ t: G.clock + ms / 1000, r }));
const later = (s, f) => G.timers.push({ t: G.clock + s, r: f });
const G = { clock: 0, timers: [], mode: 'title', scene: null, lock: true, yaw: 0, pitch: .24, dist: 6.4, key: {}, joy: null, near: null, seen: new Set(), snow: true };
const SKY = { dusk: skyDusk, night: skyNight, day: skyDay };
async function loadSky(k) { const im = new Image(); im.src = SKY[k]; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
async function setTime(k) { const st = G.street; if (!st.skies[k]) st.skies[k] = await loadSky(k); st.apply(k); goto(G.where); }

async function boot() {
  try { await Promise.race([Promise.all(['400', '700', '900'].map(w => document.fonts.load(w + ' 30px NSC', '换作是你'))), new Promise(r => setTimeout(r, 2500))]); } catch { }
  const cv = $('#c'); let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#load').innerHTML = '<p>这台设备的浏览器打不开 3D 画面。<br>换 Chrome 或 Safari 再试一次。</p>'; return; }
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.info.autoReset = false;
  LOD.low = low; makeDetail(low ? 256 : 512); const mat = makeMaterial(); Figure.line = makeLine(); Figure.mat = makeMaterial(true); G.R = R; G.post = new Post(R); const cam = G.cam = new THREE.PerspectiveCamera(40, 1, .1, 320);
  await tick0(); G.street = buildStreet(mat, low); await tick0(); G.tavern = buildTavern(mat, low); G.street.skies = {}; G.street.skies.dusk = await loadSky('dusk'); G.street.apply('dusk');
  G.cat = new Figure({ cat: true, s: .9, rate: 9 }, mat); G.foot = footprints(G.street.scene); G.flakes = snowfall(G.street.scene); G.breath = breath(G.street.scene); marker(); G.street.mir.hide.push(G.flakes.m, G.foot.m, ...SPOTS.street.map(q => q.m)); G.street.scene.traverse(o => { if (o.isSkinnedMesh && o.material === Figure.line) G.street.mir.hide.push(o); });
  size(); addEventListener('resize', size); input(); ui();
  goto('street'); toTitle(true); await tick0(); try { R.compile(G.tavern.scene, cam); } catch { }
  $('#load').classList.add('gone'); G.ready = true; let last = performance.now(); const loop = n => { const dt = Math.min(.05, (n - last) / 1000), raw = n - last; last = n; if (!document.hidden) { step(dt); render(); perf(raw); } requestAnimationFrame(loop); };
  if (!TEST) requestAnimationFrame(loop); document.addEventListener('visibilitychange', () => { audio.hide(document.hidden); last = performance.now(); });
}
const tick0 = () => new Promise(r => setTimeout(r, 20));

// ---------- 画面大小和自动调清晰度 ----------
const PF = { dpr: Math.min(devicePixelRatio || 1, low ? 1.6 : 1.75), acc: 0, n: 0, fps: 0, cool: 0 };
function size() { const w = innerWidth, h = innerHeight; G.R.setPixelRatio(PF.dpr); G.R.setSize(w, h); G.post.size(w, h, PF.dpr); G.asp = w / h; G.cam.aspect = w / h; G.tall = w / h < .8; G.cam.updateProjectionMatrix(); }
function perf(ms) { if (ms > 250) return; PF.acc += ms; PF.n++; if (PF.acc > 1000) { PF.fps = Math.round(1000 * PF.n / PF.acc); PF.acc = PF.n = 0; if (G.clock > 3 && ++PF.cool > 1) { const lo = low ? .85 : .7; if (PF.fps < 40 && PF.dpr > lo) { PF.dpr = Math.max(lo, PF.dpr * .85); size(); PF.cool = -1; } else if (PF.fps < 30 && G.street.mir.on) { G.street.mir.on = false; PF.cool = -1; } } const e = $('#fps'); if (e) e.textContent = `每秒 ${PF.fps} 帧 · 清晰度 ${Math.round(PF.dpr / Math.min(devicePixelRatio || 1, low ? 1.6 : 1.75) * 100)}%`; } }

// ---------- 场景切换 ----------
function goto(w) { G.where = w; const S = G[w]; G.scene = S.scene; S.scene.add(G.cat.g); uni.uSnow.value = w === 'street' ? 1 : 0; const p = G.post.u; uni.uSkyOn.value = w === 'street' ? 1 : 0; G.cat.wind = w === 'street' ? 1 : .12;
  if (w === 'street') { const q = G.street.preset; uni.uGlow.value = q.glow; uni.uRim.value.set(q.rim); uni.uRimAmt.value = q.rimA; uni.uSunDir.value.copy(q.disc); uni.uFogA.value.set(q.fog[0]); uni.uFogS.value.set(q.fog[1]); uni.uFogD.value = q.fogD; p.expo.value = q.expo; p.warm.value.set(q.warm); p.vig.value = .22; p.sat.value = q.sat; p.bloom.value = .5; p.soft.value = .15; p.con.value = .22; p.lift.value.set(q.lift); p.sunC.value.set(q.discC); }
  else { uni.uGlow.value = 1; uni.uRim.value.set('#ffd6a0'); uni.uRimAmt.value = .55; uni.uSunDir.value.set(-.5, .6, -.6).normalize(); uni.uFogA.value.set('#4a2f4c'); uni.uFogS.value.set('#6b3f3a'); uni.uFogD.value = .012; p.expo.value = 1.06; p.warm.value.set('#ffffff'); p.vig.value = .42; p.sat.value = 1.1; p.bloom.value = .5; p.soft.value = .13; p.con.value = .2; p.lift.value.set('#0c0620'); p.sun.value.z = 0; } if (G.marks) G.marks(); }
const fade = async (v, ms = 700) => { G.fadeT = v; G.fadeR = 1000 / ms; await wait(ms); };

// ---------- 能走的地方 ----------
const AR = [{ x: [-20, 22], z: [.75, 5.55], y: () => 0 }, { x: [-13.15, -10.85], z: [5, 15], y: (x, z) => G.street.arch(z) }, { x: [-20, 22], z: [14.45, 17.4], y: () => 0 }, { x: [-2.15, -.65], z: [5.4, 8.6], y: (x, z) => clamp(-(z - 5.6) / 2.85, 0, 1) * -(-.88) }, { x: [-20, 22], z: [6.6, 13.4], y: () => -.88 }];
AR[3].y = (x, z) => -.88 * clamp((z - 5.62) / 2.8, 0, 1);
function ground(x, z, y) { let best = null; if (G.where === 'tavern') return Math.abs(x) < ROOM.x - .45 && z > -ROOM.z + .4 && z < ROOM.z - .5 ? 0 : null; for (const a of AR) if (x >= a.x[0] && x <= a.x[1] && z >= a.z[0] && z <= a.z[1]) { const h = a.y(x, z); if (Math.abs(h - y) < .32 && (best === null || h > best)) best = h; } return best; }
function blocked(x, z, y) { const r = .26; if (G.where === 'street' && y < -.6 && x > -2.4 && x < -.4 && z < 7.35) return true; for (const b of G[G.where].blocks) { if (b[4] === 'ice' && y > -.5) continue; if (y < -.5 && b[4] !== 'ice' && G.where === 'street') continue; if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) return true; } if (G.where === 'street' && y < -.5 && Math.abs(x + 12) < 1.95 && (z < 6.8 || z > 13.2)) return true; return false; }

// ---------- 每一帧 ----------
const vel = V(0, 0, 0), tmp = V(0, 0, 0), look = V(0, 1, 0), camP = V(0, 3, 9);
function step(dt) {
  G.clock += dt; uni.uTime.value = G.clock; G.post.u.time.value = G.clock; for (let i = G.timers.length - 1; i >= 0; i--) if (G.timers[i].t <= G.clock) G.timers.splice(i, 1)[0].r();
  const f = G.post.u.fade; if (G.fadeT !== undefined) { const d = G.fadeT - f.value; f.value += Math.sign(d) * Math.min(Math.abs(d), dt * (G.fadeR || 1.4)); }
  const c = G.cat, p = c.g.position; let ix = 0, iz = 0; if (!G.lock) { const k = G.key; ix = (k.d ? 1 : 0) - (k.a ? 1 : 0); iz = (k.s ? 1 : 0) - (k.w ? 1 : 0); if (G.joy) { ix = G.joy.x; iz = G.joy.y; } }
  let m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; m = 1; } const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw), max = G.key.shift ? 4.6 : 3.3; const ice = G.where === 'street' && p.y < -.7; const ac = 1 - Math.exp(-(ice ? 2.6 : 11) * dt);
  vel.x += ((ix * cy + iz * sy) * max - vel.x) * ac; vel.z += ((-ix * sy + iz * cy) * max - vel.z) * ac;
  if (!G.lock || vel.lengthSq() > .01) { if (G.lock) vel.multiplyScalar(.8); const nx = p.x + vel.x * dt, nz = p.z + vel.z * dt; let g; if ((g = ground(nx, p.z, p.y)) !== null && !blocked(nx, p.z, p.y)) { p.x = nx; p.y = g; } else vel.x = 0; if ((g = ground(p.x, nz, p.y)) !== null && !blocked(p.x, nz, p.y)) { p.z = nz; p.y = g; } else vel.z = 0; }
  const sp = Math.hypot(vel.x, vel.z); if (c.mode === 'stand') { c.speed = ice ? Math.min(sp, m * 2.4) : sp; if (sp > .2) { const a = Math.atan2(vel.x, vel.z); let d = a - c.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); c.g.rotation.y += d * (1 - Math.exp(-12 * dt)); } } else c.speed = 0;
  const h = Math.floor(c.phase / Math.PI); if (c.speed > .4 && h !== G.lastStep) { G.lastStep = h; audio.step(G.where === 'street'); if (G.where === 'street' && p.y > -.3 && !(p.z > 5 && p.z < 15 && p.x < -10.8)) G.foot.add(p.x, p.y, p.z, c.g.rotation.y, h % 2 ? 1 : -1); }
  c.update(dt); focus.set(p.x, p.y, p.z); G[G.where].tick(dt, G.clock, G.where === 'street' ? focus : G.cam);
  if (G.where === 'street') { G.flakes.tick(dt, focus); G.breath.tick(dt, c); } camera(dt, p); nearby(p);
}
const focus = V(0, 0, 0);
function camera(dt, p) {
  const cam = G.cam; let fov = G.tall ? 56 : 40; let s = G.shot; const t = G.clock, sway = CALM ? 0 : 1;
  if (s) { const pos = G.tall && s.pt ? s.pt : s.p, lk = G.tall && s.lt ? s.lt : s.l; if (s.push) { s.u = Math.min(1, (s.u || 0) + dt / s.push); } const u = s.u ? s.u * s.u * (3 - 2 * s.u) : 0, to = G.tall && s.pt2 ? s.pt2 : (s.p2 || pos); tmp.copy(pos).lerp(to, u); tmp.x += Math.sin(t * .31) * .06 * sway; tmp.y += Math.sin(t * .43) * .035 * sway; const k = s.cut ? 1 : 1 - Math.exp(-(s.k || 2.2) * dt); camP.lerp(tmp, k); look.lerp(s.l2 ? tmp2.copy(lk).lerp(s.l2, u) : lk, k); s.cut = false; fov = (G.tall && s.ft) || s.f || fov; }
  else {
    const inn = G.where === 'tavern', d = G.dist * (inn ? .86 : 1) * (G.tall ? 1.02 : 1), cp = Math.cos(G.pitch); const hy = p.y + 1.25; tmp.set(p.x + Math.sin(G.yaw) * cp * d, hy + .35 + Math.sin(G.pitch) * d, p.z + Math.cos(G.yaw) * cp * d);
    if (!inn) { let k = 1; for (let i = 1; i <= 24; i++) { const u = i / 24, z = lerp(p.z, tmp.z, u), y = lerp(hy, tmp.y, u), x = lerp(p.x, tmp.x, u); if (z < .55 || z > 17.75 || y < -.5 || (y < G.street.arch(z) + .3 && Math.abs(x + 12) < 1.7 && z > 5 && z < 15)) { k = (i - 1.4) / 24; break; } } if (k < 1) { k = Math.max(.12, k); tmp.set(lerp(p.x, tmp.x, k), lerp(hy, tmp.y, k) + (1 - k) * .9, lerp(p.z, tmp.z, k)); } } else tmp.y = Math.min(tmp.y, 4.1);
    const k = 1 - Math.exp(-(G.camK || 9) * dt); G.camK = Math.min(9, (G.camK || 9) + dt * 5); camP.lerp(tmp, k); tmp.set(p.x, hy + (G.tall ? .1 : .3), p.z); look.lerp(tmp, k);
  }
  cam.position.copy(camP); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .02) { cam.fov += (fov - cam.fov) * (G.snapFov ? 1 : 1 - Math.exp(-3 * dt)); cam.updateProjectionMatrix(); } G.snapFov = false;
  cam.updateMatrixWorld(); if (s || G.where !== 'street') uni.uSee.value.w = 0; else { tmp.set(p.x, p.y + .8, p.z).applyMatrix4(cam.matrixWorldInverse).negate(); uni.uSee.value.set(tmp.x, tmp.y, tmp.z, .95); }
}
const tmp2 = V(0, 0, 0);
const shot = (s, cut) => { G.shot = s ? { ...s, cut } : null; if (cut) G.snapFov = true; if (!s) G.camK = cut ? 9 : 1.2; };
const sv = V(0, 0, 0);
function render() {
  const st = G.where === 'street'; if (st) { const q = G.street.preset, u = G.post.u.sun.value; sv.copy(G.cam.position).addScaledVector(q.disc, 100).project(G.cam); const on = sv.z < 1 ? 1 : 0, off = Math.max(Math.abs(sv.x), Math.abs(sv.y)); u.set(sv.x * .5 + .5, sv.y * .5 + .5, on * q.flare * clamp(1 - (off - .98) / .12, 0, 1), 0); G.street.iceU.mirOn.value = G.street.mir.on ? 1 : 0; }
  G.R.info.reset(); G.post.render(G.scene, G.cam, st && G.cam.position.y > -.8 ? G.street.mir : null);
}

// ---------- 雪、脚印、哈气 ----------
function snowfall(scene) { const n = low ? 900 : 1500, r = rng(5), P = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = r() * 30; P[i * 3 + 1] = r() * 14; P[i * 3 + 2] = r() * 30; s[i] = r(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); const u = { c: { value: V(0, 0, 0) }, t: uni.uTime, h: { value: 800 }, m: { value: glowTex() }, col: { value: new THREE.Color('#eef3fb') } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float s;uniform vec3 c;uniform float t,h;varying float a;void main(){vec3 p=position;p.y=p.y-t*(.55+s*.6);p.x+=sin(t*.6+s*40.)*.5+t*.35;p.z+=cos(t*.5+s*30.)*.4;vec3 b=vec3(30.,14.,30.);vec3 o=c-vec3(15.,2.,15.);p=o+mod(p-o,b);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float d=-v.z;a=smoothstep(.8,2.6,d)*(1.-smoothstep(14.,22.,d));gl_PointSize=min(h*(.045+s*.05)/d,h*.028);}', fragmentShader: 'uniform sampler2D m;uniform vec3 col;varying float a;void main(){float k=smoothstep(.06,.3,texture2D(m,gl_PointCoord).a);gl_FragColor=vec4(col,k*a*.85);}' })); m.frustumCulled = false; scene.add(m); return { m, tick(dt, f) { u.c.value.copy(f); u.h.value = G.post.rt.height; m.visible = G.snow; u.col.value.set(G.street.preset.snow); } }; }
function footprints(scene) { const N = 140, g = new THREE.CircleGeometry(.075, 10); g.scale(.8, 1.35, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#46566f', transparent: true, opacity: .4, depthWrite: false }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), up = V(0, 1, 0); M.makeScale(0, 0, 0); for (let i = 0; i < N; i++) m.setMatrixAt(i, M); m.frustumCulled = false; scene.add(m); let k = 0; return { m, add(x, y, z, a, sd) { M.compose(V(x + Math.cos(a) * .1 * sd, y + .012, z - Math.sin(a) * .1 * sd), q.setFromAxisAngle(up, a), s); m.setMatrixAt(k++ % N, M); m.instanceMatrix.needsUpdate = true; } }; }
function breath(scene) { const a = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#dfe8f5', transparent: true, opacity: 0, depthWrite: false })); scene.add(s); a.push({ s, t: 9 }); } let q = 1, k = 0; return { tick(dt, c) { q -= dt; if (q < 0) { q = 2.1; const b = a[k++ % 4]; b.t = 0; const r = c.g.rotation.y + c.look[0], p = c.g.position; b.s.position.set(p.x + Math.sin(r) * .34, p.y + 1.33, p.z + Math.cos(r) * .34); b.v = [Math.sin(r) * .3, .16, Math.cos(r) * .3]; } for (const b of a) { b.t += dt; if (b.t < 1.5 && b.v) { b.s.position.addScaledVector(tmp.set(...b.v), dt * (1 - b.t / 1.7)); b.s.scale.setScalar(.14 + b.t * .36); b.s.material.opacity = .4 * Math.min(1, b.t * 5) * (1 - b.t / 1.5); } else b.s.material.opacity = 0; } } }; }

// ---------- 能碰的东西 ----------
const SPOTS = {
  street: [
    { id: 'door', x: 11.5, z: 1.1, y: 1.9, r: 1.5, verb: '推门进去', main: 1, go: enter },
    { id: 'bill', x: 14.1, z: 1.5, y: 1.4, r: 1.4, verb: '看看价目单', go: () => talk([['', '12 月 31 日，一磅 125 盾。2 月 1 日，1500 盾。'], ['', '手艺人干一年活，挣三百盾上下。']]) },
    { id: 'loom', x: -5.6, z: 2.3, y: 1.2, r: 1.5, verb: '看看织布机', go: () => talk([['', '一台织布机，还绷着没织完的线。'], ['', '木牌上写着：已售。']]) },
    { id: 'kid', x: 1.6, z: 8.3, y: .2, r: 1.5, verb: '和孩子说话', go: () => { face(G.street.kid); return talk([['冰上的孩子', '你说花埋在哪儿？'], ['冰上的孩子', '我把这边的雪都扒开看过了，没有。']]); } },
    { id: 'snowman', x: 8.4, z: 15.6, y: 1.2, r: 1.7, verb: '看看雪人', go: () => talk([['', '雪人戴着一顶很好的帽子，帽带还是新的。'], ['', '里子上绣着一个人的名字，被拆掉了一半。']]) },
  ],
  tavern: [
    { id: 'seat', x: -1.0, z: .75, y: 1.0, r: 1.1, verb: '坐下', main: 1, go: auction, if: () => !G.done },
    { id: 'peter', x: 1.1, z: 1.6, y: 1.4, r: 1.05, verb: '和织布匠说话', go: async () => { face(G.tavern.peter, .9); if (G.done) return talk([['织布匠彼得', '天亮以后，我得去问问那台机器还在不在。']]); return talk([['织布匠彼得', '机器卖了。开春交了货，我买两台新的。']]); } },
    { id: 'abr', x: -3.5, z: -1.7, y: 1.4, r: 1.2, verb: '和花商说话', go: () => { face(G.tavern.abr, .8); return talk([['花商亚伯拉罕', '花长什么样？'], ['花商亚伯拉罕', '……我见过合同。']]); }, if: () => !G.done },
    { id: 'slate', x: 0, z: -3.4, y: 2.2, r: 1.2, verb: '看石板', go: () => talk([['', G.done ? '粉笔还搁在架子上。没有人去擦。' : '“Switsers，一磅，开春交货。”粉笔字擦了又写，底下还留着昨天的数。']]) },
    { id: 'paint', x: -3.7, z: -4.6, y: 2.2, r: 1.5, verb: '看画', go: () => talk([['', '画上那朵花，全荷兰只有十来个球根。'], ['', '它的主人一个也不肯卖。']]) },
    { id: 'out', x: 0, z: 4.9, y: 1.4, r: 1, verb: '出门', go: leave },
  ],
};
function face(f, k = 1) { const c = G.cat.g.position, p = f.g.position; let a = Math.atan2(c.x - p.x, c.z - p.z) - f.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); f.lookT[0] = clamp(a, -1.25, 1.25) * k; G.cat.g.rotation.y = Math.atan2(p.x - c.x, p.z - c.z); setTimeout(() => { if (G.mode === 'walk') f.lookT[0] = 0; }, 6000); }
let mk; function marker() { const mkS = () => { const g = new THREE.Group(), s = glow('#ffd27a', .5, .9), o = new THREE.Mesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, .6), fog: false })); g.add(s, o); return g; }; mk = { street: [], tavern: [] }; for (const w of ['street', 'tavern']) for (const s of SPOTS[w]) { const m = mkS(); m.position.set(s.x, s.y, s.z); G[w].scene.add(m); s.m = m; } G.marks = () => { }; }
function nearby(p) { let best = null, bd = 9; for (const s of SPOTS[G.where]) { const ok = (!s.if || s.if()) && G.mode === 'walk'; const y0 = s.id === 'kid' ? -.88 : 0, d = Math.hypot(p.x - s.x, p.z - s.z) + (Math.abs(p.y - y0) > .6 ? 5 : 0); s.m.visible = ok && (s.main || !G.seen.has(s.id)) && s.id !== 'out'; s.m.position.y = s.y + .45 + Math.sin(G.clock * 2 + s.x) * .06; s.m.children[1].rotation.y = G.clock * 1.5; const near = clamp((14 - d) / 6, .25, 1); s.m.children[0].material.opacity = .9 * near; if (ok && d < s.r && d < bd) { bd = d; best = s; } } if (best !== G.near) { G.near = best; const b = $('#act'); b.classList.toggle('on', !!best); if (best) b.querySelector('span').textContent = best.verb; } }
async function act() { if (G.mode !== 'walk' || !G.near) return; const s = G.near; G.seen.add(s.id); G.mode = 'busy'; G.lock = true; $('#act').classList.remove('on'); G.near = null; await s.go(); if (G.mode === 'busy') { G.mode = 'walk'; G.lock = false; } }

// ---------- 对话 ----------
let nextTap = null;
async function say(who, txt, o = {}) { const d = $('#say'); d.querySelector('b').textContent = who; d.querySelector('p').textContent = txt; d.classList.toggle('nar', !who); d.classList.add('on'); d.classList.toggle('auto', !!o.auto); if (o.auto) { await wait(o.auto); } else { await new Promise(r => { nextTap = r; }); nextTap = null; } if (!o.keep) d.classList.remove('on'); }
async function talk(a) { for (let i = 0; i < a.length; i++) await say(a[i][0], a[i][1], { keep: i < a.length - 1 }); }
const goal = t => { $('#goal').textContent = t; $('#goal').classList.toggle('on', !!t); };

// ---------- 剧情 ----------
function toTitle(cut) { G.mode = 'title'; G.lock = true; const c = G.cat; c.mode = 'stand'; c.g.position.set(G.tall ? 12.4 : 9.6, 0, G.tall ? 5 : 4.7); c.g.rotation.y = -1.95; c.lookT = [0, -.08]; vel.set(0, 0, 0); shot({ p: V(16, 1.0, 8.3), l: V(3.4, 3.1, 5.1), f: 44, pt: V(21.4, .8, 8.9), lt: V(9.5, 4.15, 4.0), ft: 58, k: 1.6 }, cut); document.body.dataset.m = 'title'; goal(''); if (cut) { camP.copy(G.tall ? G.shot.pt : G.shot.p); } }
async function begin() { audio.start(); audio.to('wind', .16); audio.to('mur', .02); audio.tune([57, 64, 69, 72, 71, 64, 68, 71], .3); document.body.dataset.m = 'play'; G.yaw = 1.32; G.pitch = .1; G.cat.lookT = [0, 0]; shot(null); await wait(900); G.mode = 'walk'; G.lock = false; goal('去亮着灯的“金葡萄”。路上也可以随便走走。'); hint(); }
function hint() { const h = $('#hint'); h.textContent = coarse ? '左边拖动走路 · 右边拖动转镜头' : 'WASD 走路 · 按住鼠标拖动转镜头 · E 互动 · Shift 快走'; h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 6500); }
async function enter() { G.mode = 'busy'; audio.knock(); await fade(1, 600); goto('tavern'); const c = G.cat; c.g.position.set(0, 0, 4.2); c.g.rotation.y = Math.PI; G.yaw = 0; G.pitch = .27; vel.set(0, 0, 0); audio.to('wind', .03); audio.to('fire', .5); if (!G.done) { audio.to('mur', .22); G.tavern.empty(false); G.tavern.slate([], '1500'); goal('左边长凳上还空着一个位子。'); chatter(true); } else goal('');
  shot({ p: V(1.7, 2.6, 6.6), l: V(-.4, 1.2, -2.5), f: 46, pt: V(.3, 2.9, 6.9), lt: V(0, 1.25, -2), ft: 62, p2: V(.8, 2.3, 6.1), push: 4 }, true); await fade(0, 900); await wait(1300); shot(null); G.mode = 'walk'; G.lock = false; }
async function leave() { audio.knock(); await fade(1, 500); goto('street'); G.street.hands = !G.done; const c = G.cat; c.g.position.set(11.5, 0, 1.9); c.g.rotation.y = 0; G.yaw = .5; vel.set(0, 0, 0); audio.to('wind', .16); audio.to('fire', 0); audio.to('mur', G.done ? 0 : .02); shot(null, true); snapCam(); goal(G.done ? '' : '去亮着灯的“金葡萄”。路上也可以随便走走。'); await fade(0, 700); G.mode = 'walk'; G.lock = false; }
function snapCam() { const k = G.camK; G.camK = 1e4; camera(.1, G.cat.g.position); G.camK = 9; }
let chat = 0; function chatter(on) { const id = ++chat; if (!on) return; (async () => { while (id === chat && !G.done) { const c = G.tavern.crowd; const f = c[Math.random() * c.length | 0]; if (!f.busy) { f.lookT = [(Math.random() - .5) * 1.5, (Math.random() - .3) * .2]; if (Math.random() < .3) f.set('aRx', -1.15); else delete f.tgt.aRx; } await wait(420); } })(); }

const toAuct = f => { const p = f.g.position; let a = Math.atan2(0 - p.x, -4.7 - p.z) - f.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); f.lookT = [clamp(a, -1.2, 1.2), -.05]; };
const toCat = (f, k = 1) => { const p = f.g.position, c = G.cat.g.position; let a = Math.atan2(c.x - p.x, c.z - p.z) - f.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); f.lookT = [clamp(a, -1.3, 1.3) * k, .04]; };
async function auction() {
  const T = G.tavern, c = G.cat, cr = T.crowd, A = T.auct; G.mode = 'show'; goal(''); chatter(false); document.body.dataset.m = 'show'; await fade(1, 350);
  c.mode = 'sit'; c.g.position.set(T.seat.x, .06, T.seat.z); c.g.rotation.y = T.seat.ry; toAuct(c); cr.forEach(f => { delete f.tgt.aRx; toAuct(f); }); vel.set(0, 0, 0);
  const S1 = { p: V(-.35, 1.8, 3.6), l: V(-.05, 1.55, -4.5), f: 42, pt: V(-.45, 1.95, 4.2), lt: V(-.1, 1.5, -4.5), ft: 54 }, S2 = { p: V(1.25, 2.5, -5.35), l: V(-.2, .75, .3), f: 47, pt: V(-1.35, 2.45, -5.3), lt: V(-2.0, .45, .6), ft: 60, p2: V(.95, 2.3, -5.0), pt2: V(-1.45, 2.25, -4.8), push: 9 };
  const S3 = { p: V(.15, 1.5, -1.35), l: V(-1.25, .98, .8), f: 40, pt: V(.75, 1.6, -1.9), lt: V(-1.2, .85, .75), ft: 50, p2: V(.05, 1.42, -.75), pt2: V(.35, 1.5, -1.1), push: 16 };
  shot(S1, true); await fade(0, 500); A.set('aRx', -.9); A.set('fR', -.8); audio.knock(); audio.to('mur', .08);
  await say('拍卖人', '各位，一磅 Switsers，开春交货。1500 盾，有人要吗？'); shot(S2, true); cr.forEach((f, i) => { if (!f.never) later(i * .07, () => { f.raiseT = 1; }); }); audio.to('mur', .5, .4); await wait(500); await say('', '话还没说完，手就全举起来了。', { auto: 3600 });
  shot(S1, true); audio.knock(); A.set('aRx', -1.5); await say('拍卖人', '成交！'); cr.forEach(f => { f.raiseT = 0; }); audio.to('mur', .2); A.set('aRx', -.9);
  await say('拍卖人', '再来一磅，一样的花，一样的价。1500 盾，有人要吗？'); audio.to('mur', 0, 1.6); audio.to('fire', .75, 2); shot(S2, true); G.bid = 0; const btn = $('#raise'); btn.classList.add('on'); G.canBid = true;
  const steps = [1500, 1300, 1100, 900, 700, 500, 350, 250], cost = $('#cost'), done = []; const views = [S2, S2, S1, S3, S2, S1, S3, S2];
  for (let i = 0; i < steps.length && !G.bid; i++) {
    const p = steps[i]; if (i) { T.slate(done.map(String).slice(-5), String(p)); audio.click(2600, .12, .05); audio.pluck([0, 69, 68, 65, 64, 60, 57, 52][i], 0, .1); if (views[i] !== views[i - 1]) shot(views[i], true); } cost.textContent = `ƒ${p}`; cost.classList.add('on'); G.price = p; done.push(p);
    A.worry = i / 7; A.lookT = [Math.sin(i * 2.1) * .6, .02]; const line = [null, '1300。', '1100……有人要吗？', '900。', '七百。各位，七百。', '五百……', '350。', '……250 盾，也没有人？'][i]; if (line) saySoft('拍卖人', line); cr.forEach((f, k) => { if (i === 0) toAuct(f); else if ((k + i) % 3 === 0) { f.lookT = [f.lookT[0] * -.6 + (Math.random() - .5) * .5, .05]; } else if ((k + i) % 3 === 1) toAuct(f); else f.lookT = [f.lookT[0] * .4, .28]; f.worry = i / 7; }); if (i === 2) c.worry = .5;
    for (let q = 0; q < (i === 7 ? 34 : 26) && !G.bid; q++) await wait(100);
  }
  G.canBid = false; btn.classList.remove('on'); $('#say').classList.remove('on');
  if (G.bid) { c.raiseT = 1; audio.to('fire', .4); c.lookT = [.3, 0]; shot({ p: V(-2.7, 1.95, 1.75), l: V(-.75, 1.15, .4), f: 48, pt: V(-2.8, 1.95, 1.85), lt: V(-.95, 1.0, .45), ft: 66, p2: V(-3.1, 2.1, 2.05), pt2: V(-3.2, 2.1, 2.1), push: 7 }, true); cr.forEach((f, k) => later(.5 + k * .09, () => toCat(f))); await wait(2300); await say('拍卖人', `……${G.bid} 盾。成交。`); A.lookT = [0, 0]; toCat(A); toAuct(c); shot(S2, true); await say('', '所有人都在看你。没有第二只手。'); c.raiseT = 0; }
  else { shot(S3, true); await wait(700); await say('', '没有一只手举起来。屋里静得听得见木头裂开。'); }
  cost.classList.remove('on'); await wait(300); await fade(1, 1400); G.done = true; G.street.hands = false; T.empty(true); T.slate([], String(G.bid || 250)); for (const f of cr) { f.lookT = [0, .2]; f.raiseT = 0; f.worry = 0; } T.peter.lookT = [0, .35]; c.worry = 0; c.lookT = [0, .1]; A.worry = 0; await wait(900); shot({ p: V(.6, 1.7, -2.4), l: V(-.3, 1.05, .9), f: 52, pt: V(.6, 1.9, -2.9), lt: V(0, 1.05, .9), ft: 66, p2: V(.6, 3, -4.9), push: 12 }, true); await fade(0, 1600); audio.tune([57, 60, 64, 63, 57], .7); await wait(1500);
  await say('', '人走得很快。蜡烛是谁吹的，没有人记得。'); await wait(600); document.body.dataset.m = 'end'; $('#endcard h2').textContent = G.bid ? `你在 ${G.bid} 盾举了手。` : '你没有举手。'; }
function saySoft(w, t) { const d = $('#say'); d.querySelector('b').textContent = w; d.querySelector('p').textContent = t; d.classList.remove('nar'); d.classList.add('on', 'auto'); }
function raise() { if (!G.canBid || G.bid) return; G.bid = G.price; }
function stand() { const c = G.cat; c.mode = 'stand'; c.g.position.set(-.4, 0, 1.1); c.g.rotation.y = .6; G.yaw = .2; document.body.dataset.m = 'play'; shot(null); G.mode = 'walk'; G.lock = false; goal('外面的雪还没停。'); }
async function again() { await fade(1, 500); G.done = false; G.bid = 0; G.seen.clear(); G.street.hands = true; G.tavern.empty(false); goto('street'); audio.to('fire', 0); audio.to('wind', .16); toTitle(true); snapTitle(); await fade(0, 700); }
function snapTitle() { camera(.016, G.cat.g.position); }

// ---------- 操作 ----------
function input() {
  const map = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift' };
  addEventListener('keydown', e => { if (map[e.code]) { G.key[map[e.code]] = 1; e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { if (e.target.tagName === 'BUTTON' && e.code !== 'KeyE') return; e.preventDefault(); if (nextTap) nextTap(); else if (G.canBid) raise(); else act(); } }); addEventListener('keyup', e => { if (map[e.code]) G.key[map[e.code]] = 0; }); addEventListener('blur', () => { G.key = {}; });
  const cv = $('#c'), J = $('#joy'), K = J.firstElementChild, P = new Map();
  cv.addEventListener('pointerdown', e => { if (nextTap) { nextTap(); return; } try { cv.setPointerCapture(e.pointerId); } catch { } const left = e.pointerType !== 'mouse' && e.clientX < innerWidth * .5 && !G.joyId; if (left && G.mode === 'walk') { G.joyId = e.pointerId; G.j0 = [e.clientX, e.clientY]; J.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; J.classList.add('on'); G.joy = { x: 0, y: 0 }; } else P.set(e.pointerId, [e.clientX, e.clientY]); });
  cv.addEventListener('pointermove', e => { if (e.pointerId === G.joyId) { let x = (e.clientX - G.j0[0]) / 46, y = (e.clientY - G.j0[1]) / 46, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } K.style.transform = `translate(${x * 38}px,${y * 38}px)`; G.joy = l < .15 ? { x: 0, y: 0 } : { x, y }; return; } const q = P.get(e.pointerId); if (!q) return; const s = e.pointerType === 'mouse' ? .0045 : .0065; G.yaw -= (e.clientX - q[0]) * s; G.pitch = clamp(G.pitch + (e.clientY - q[1]) * s * .7, -.05, .85); P.set(e.pointerId, [e.clientX, e.clientY]); });
  const up = e => { if (e.pointerId === G.joyId) { G.joyId = null; G.joy = null; J.classList.remove('on'); K.style.transform = ''; } P.delete(e.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { G.dist = clamp(G.dist * (1 + Math.sign(e.deltaY) * .08), 3, 10); e.preventDefault(); }, { passive: false });
}
function ui() {
  $('#start').onclick = begin; $('#act').onclick = act; $('#raise').onclick = raise; $('#say').onclick = () => nextTap && nextTap(); $('#walk').onclick = stand; $('#again').onclick = again;
  const pn = $('#panel'), mb = $('#more'); mb.onclick = () => { const o = pn.classList.toggle('on'); mb.setAttribute('aria-expanded', o); }; const tg = (id, f) => { const b = $(id); b.onclick = () => { b.setAttribute('aria-pressed', f()); }; };
  tg('#snow', () => (G.snow = !G.snow)); tg('#snd', () => { audio.start(); return audio.toggle(); });
  document.querySelectorAll('#time button').forEach(b => { b.onclick = () => { document.querySelectorAll('#time button').forEach(x => x.setAttribute('aria-pressed', x === b)); setTime(b.dataset.k); }; });
}
window.__T = { G, setTime, uni, step, render, shot, V, goto, begin, enter, act, raise, stand, auction, tap: () => nextTap && nextTap(), snapCam, run(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) step(dt); }, toTitle, PF };
boot();
