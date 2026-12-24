// 人物：像上了漆的木偶。每个人一次绘制（骨骼蒙皮），动作全部由代码摆
import * as THREE from 'three';
import { Builder, S, MAT, col } from './gfx.js';

export const B = { hip: 0, spine: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, legL: 7, shinL: 8, legR: 9, shinR: 10, brow: 11, eyes: 12, t0: 13, t1: 14, t2: 15, t3: 16, earL: 17, earR: 18 };
const SK = [ // 父骨骼, 位置
  [-1, 0, .8, 0], [0, 0, .12, 0], [1, 0, .47, 0], [1, .235, .36, 0], [3, 0, -.25, 0], [1, -.235, .36, 0], [5, 0, -.25, 0],
  [0, .1, -.04, 0], [7, 0, -.37, 0], [0, -.1, -.04, 0], [9, 0, -.37, 0], [2, 0, .25, .17], [2, 0, .2, .17],
  [0, 0, -.02, -.17], [13, 0, 0, -.17], [14, 0, 0, -.17], [15, 0, 0, -.17], [2, .13, .4, 0], [2, -.13, .4, 0]];
const W = SK.map((b, i) => { let p = [b[1], b[2], b[3]], q = b[0]; while (q >= 0) { p = [p[0] + SK[q][1], p[1] + SK[q][2], p[2] + SK[q][3]]; q = SK[q][0]; } return p; });
const HY = W[B.head][1]; // 头的根部高度

function arm(b, side, sleeve, cuff, skin, thick = 1, puff) {
  const a = side > 0 ? B.armL : B.armR, f = side > 0 ? B.foreL : B.foreR, [x, y] = W[a];
  b.add(S.ball(.098 * thick, 14, 10), { at: [x - side * .015, y - .005, 0], c: sleeve, bone: a });
  b.add(S.caps(.074 * thick, .2, 12), { at: [x, y - .125, 0], c: sleeve, bone: a });
  if (puff) b.add(S.ball(.115, 14, 10), { at: [x, y - .05, 0], sc: [1, 1.1, 1], c: puff, bone: a });
  b.add(S.caps(.066 * thick, .15, 12), { at: [x, y - .345, 0], c: sleeve, bone: f });
  if (cuff) b.add(S.lathe([[.06, .05], [.075, .03], [.098, -.03], [.09, -.035], [.05, -.02]], 14), { at: [x, y - .43, 0], c: cuff, bone: f });
  const hy = y - .5; b.add(S.ball(.052, 12, 9), { at: [x, hy, 0], sc: [.95, 1.05, .62], c: skin, bone: f });
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 1.5; b.add(S.caps(.0145, .05 - Math.abs(u) * .008, 6), { at: [x + u * .036, hy - .068 + Math.abs(u) * .007, 0], rot: [0, 0, u * .2], c: skin, bone: f }); }
  b.add(S.caps(.016, .035, 6), { at: [x - side * .058, hy - .012, .012], rot: [0, 0, -side * .75], c: skin, bone: f });
}
function legs(b, hose, shoe, breech) {
  for (const s of [1, -1]) { const L = s > 0 ? B.legL : B.legR, K = s > 0 ? B.shinL : B.shinR, [x, y] = W[L];
    b.add(S.caps(.082, .28, 12), { at: [x, y - .18, 0], c: breech || hose, bone: L }); if (breech) b.add(S.ball(.128, 14, 10), { at: [x + s * .012, y - .17, 0], sc: [1, 1.35, 1.05], c: breech, bone: L });
    b.add(S.caps(.062, .24, 12), { at: [x, y - .5, 0], c: hose, bone: K }); if (breech) b.add(S.torus(.066, .017, 6, 14), { at: [x, y - .39, 0], rot: [1.57, 0, 0], c: breech, bone: K });
    b.add(S.ball(.075, 14, 9), { at: [x, .055, .045], sc: [.95, .72, 1.7], c: shoe, bone: K }); b.add(S.rbox(.12, .035, .1, .01), { at: [x, .02, -.03], c: '#1c120c', bone: K }); }
}
function eyes(b, { x = .062, y = .2, z = .163, r = .021, iris, skin = '#caa', cat }) {
  for (const s of [1, -1]) {
    if (cat) { b.add(S.ball(.043, 14, 12), { at: [s * x, HY + y, z], sc: [.92, 1.12, .5], rot: [0, s * .3, 0], c: iris, e: .12, bone: B.eyes }); b.add(S.ball(.026, 12, 10), { at: [s * x * 1.03, HY + y, z + .013], sc: [.72, 1.25, .5], rot: [0, s * .3, 0], c: '#0b0a0c', bone: B.eyes }); b.add(S.ball(.0095, 8, 6), { at: [s * x + .012, HY + y + .019, z + .029], c: '#fff', e: 1.4, bone: B.eyes }); }
    else { b.add(S.ball(r, 10, 9), { at: [s * x, HY + y, z], sc: [.9, 1.25, .55], c: '#17100d', bone: B.eyes }); b.add(S.ball(r * .32, 6, 5), { at: [s * x + .007, HY + y + .01, z + .012], c: '#fff', e: .8, bone: B.eyes }); }
  }
}
function ruff(b, c = '#ece6d8', R = .235, y = 1.36) { // 拉夫领：一圈褶子
  const n = 72, g = new THREE.BufferGeometry(), P = [], I = []; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, w = Math.sin(a * 18); for (const [r, h] of [[.09, 0], [R * .75, .3], [R, 1]]) P.push(Math.cos(a) * r, (w * .022 + (k ? -.018 : .018)) * (.3 + h * .7) + h * .012, Math.sin(a) * r); }
  const row = 3, off = (n + 1) * 3; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = k * off + i * row + j, d = a + row; k ? I.push(a, a + 1, d, d, a + 1, d + 1) : I.push(a, d, a + 1, d, d + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, { at: [0, y, 0], rot: [.1, 0, 0], c, bone: B.spine, paint: (p, q) => { q.multiplyScalar(.72 + .28 * Math.min(1, Math.hypot(p.x, p.z) / R)); } });
}
const HATS = {
  tall: (b, c, band) => { b.add(S.lathe([[0, .25], [.115, .245], [.135, .22], [.155, .02], [.165, 0], [.3, -.01], [.305, .003], [.3, .018], [.17, .02]], 26), { at: [0, HY + .33, -.015], rot: [-.1, 0, .03], c, bone: B.head }); b.add(S.cyl(.152, .162, .045, 24, true), { at: [0, HY + .365, -.015], rot: [-.1, 0, .03], c: band || '#6d2a22', bone: B.head }); b.add(S.rbox(.05, .05, .015, .006), { at: [0, HY + .38, .143], c: '#c79a3c', bone: B.head }); },
  wide: (b, c, band) => { b.add(S.lathe([[0, .17], [.1, .165], [.15, .12], [.17, 0], [.26, -.015], [.36, .02], [.365, .032], [.26, .005], [.17, .02]], 28), { at: [0, HY + .33, -.01], rot: [-.08, 0, -.09], c, bone: B.head }); b.add(S.cyl(.166, .174, .04, 24, true), { at: [0, HY + .36, -.01], rot: [-.08, 0, -.09], c: band || '#8a6a2e', bone: B.head }); for (let i = 0; i < 9; i++) b.add(S.ball(.045, 8, 6), { at: [-.17 - Math.sin(i * .3) * .05, HY + .38 + Math.sin(i * .38) * .1, .06 - i * .045], sc: [.45, .8 - i * .03, .9], c: i % 2 ? '#d9d0bd' : '#efe7d6', bone: B.head }); },
  beret: (b, c) => { b.add(S.ball(.215, 22, 12), { at: [-.02, HY + .355, -.02], sc: [1.05, .42, 1.05], rot: [-.12, 0, .12], c, bone: B.head }); b.add(S.torus(.168, .022, 8, 24), { at: [0, HY + .315, -.005], rot: [1.45, 0, 0], c, bone: B.head }); },
  cap: (b, c) => { b.add(S.lathe([[0, .14], [.09, .125], [.155, .07], [.185, 0], [.195, -.03], [.185, -.045], [.165, -.03]], 22), { at: [0, HY + .31, -.01], rot: [-.12, 0, 0], c, bone: B.head }); b.add(S.torus(.178, .03, 8, 24), { at: [0, HY + .29, -.01], rot: [1.45, 0, 0], c, bone: B.head }); },
  coif: (b, c) => { b.add(S.ball(.203, 24, 16), { at: [0, HY + .195, -.035], sc: [1.02, 1.08, 1], c, bone: B.head, paint: (p, q) => { if (p.z > .11 && p.y < .12) q.multiplyScalar(.9); } }); for (const s of [1, -1]) b.add(S.ball(.07, 12, 8), { at: [s * .185, HY + .12, .03], sc: [.5, 1.35, 1.1], rot: [0, 0, s * .25], c, bone: B.head }); },
  none: () => { },
};

function human(o) {
  const b = new Builder(), sk = o.skin || '#d9a07c', coat = o.coat || '#2a2422', hair = o.hair || '#4a2d1c';
  if (o.dress) { b.add(S.lathe([[.0, .02], [.3, .02], [.31, .06], [.27, .4], [.2, .78], [.165, .92]], 26), { c: o.dress, bone: p => [B.hip, p.x > 0 ? B.legL : B.legR, Math.max(0, .5 - p.y) * .7], paint: (p, q) => q.multiplyScalar(.82 + .18 * Math.sin(Math.atan2(p.z, p.x) * 13) * Math.min(1, (1 - p.y))) }); if (o.apron) b.add(S.lathe([[.315, .1], [.28, .4], [.21, .78], [.175, .92]], 26), { c: o.apron, bone: B.hip, sc: [1.01, 1, 1.03], paint: (p, q) => { if (p.z < .1) q.copy(col(o.dress)); } }); for (const s of [1, -1]) b.add(S.ball(.07, 10, 8), { at: [s * .1, .05, .16], sc: [.9, .7, 1.4], c: '#2a1a12', bone: s > 0 ? B.legL : B.legR }); }
  else legs(b, o.hose || '#cfc6b2', o.shoe || '#241712', o.breech || coat);
  // 上衣
  b.add(S.lathe([[.16, .72], [.262, .725], [.25, .8], [.2, .92], [.225, 1.1], [.228, 1.2], [.18, 1.29], [.09, 1.34], [.05, 1.4]], 24), { sc: [1, 1, .8], c: coat, bone: p => p.y < .9 ? B.hip : B.spine });
  if (o.belly) b.add(S.ball(.22, 18, 12), { at: [0, .96, .05], sc: [1.05, .95, .95], c: coat, bone: B.spine });
  b.add(S.torus(.203, .02, 6, 22), { at: [0, .915, 0], rot: [1.57, 0, 0], sc: [1.02, .84, 1], c: o.belt || '#1a100b', bone: B.hip }); b.add(S.rbox(.06, .05, .02, .006), { at: [0, .915, .178], c: '#c79a3c', bone: B.hip });
  for (let i = 0; i < 5; i++) b.add(S.ball(.013, 7, 5), { at: [0, .985 + i * .066, .172 + Math.sin(i * .7) * .012 + (o.belly ? .06 - i * .012 : 0)], c: o.btn || '#c79a3c', bone: B.spine });
  if (o.sash) b.add(S.torus(.24, .035, 6, 24), { at: [0, 1.08, 0], rot: [1.57, .75, 0], sc: [1, .82, 1], c: o.sash, bone: B.spine });
  if (o.cloak) b.add(S.lathe([[.3, .5], [.31, .52], [.285, .8], [.27, 1.1], [.2, 1.3], [.1, 1.36]], 26), { sc: [1.06, 1, .98], c: o.cloak, bone: B.spine, paint: (p, q) => { q.multiplyScalar(.8 + .2 * Math.sin(Math.atan2(p.z, p.x) * 11)); } });
  if (o.ruff) ruff(b, '#efe9dc', o.ruff === 1 ? .235 : o.ruff); if (o.collar) b.add(S.lathe([[.07, 1.385], [.15, 1.345], [.235, 1.25], [.24, 1.235], [.12, 1.32]], 24), { sc: [1, 1, .86], c: '#ece5d6', bone: B.spine });
  arm(b, 1, o.sleeve || coat, o.cuff || '#e6dfce', sk, 1, o.puff); arm(b, -1, o.sleeve || coat, o.cuff || '#e6dfce', sk, 1, o.puff);
  // 头
  b.add(S.cyl(.07, .08, .14, 12), { at: [0, HY - .02, 0], c: sk, bone: B.head });
  b.add(S.ball(.185, 26, 20), { at: [0, HY + .19, 0], sc: [.95, 1.08, .97], c: sk, bone: B.head, paint: (p, q) => { const ch = Math.max(0, 1 - Math.hypot(Math.abs(p.x) - .095, p.y + .045, (p.z - .15)) / .085); if (!o.flat) q.lerp(col('#b9523c'), ch * .5); if (p.y < -.09) q.multiplyScalar(.9); if (o.stub && p.y < -.03 && p.z > -.02) q.lerp(col(hair), .3); } });
  b.add(S.ball(.034, 10, 8), { at: [0, HY + .165, .185], sc: [.85, 1.05 * (o.nose || 1), 1.05], c: sk, bone: B.head, paint: (p, q) => o.flat ? undefined : q.lerp(col('#c0583f'), .3) });
  for (const s of [1, -1]) { b.add(S.ball(.036, 8, 7), { at: [s * .175, HY + .175, -.005], sc: [.45, 1.1, .8], c: sk, bone: B.head }); b.add(S.caps(.0115, .045, 6), { at: [s * .063, HY + .252, .167], rot: [0, s * .3, 1.57 - s * (o.brow || .12)], c: o.hair2 || hair, bone: B.brow }); }
  if (!o.flat) eyes(b, {}); if (!o.flat) b.add(S.caps(.008, .045, 5), { at: [0, HY + .098, .168], rot: [0, 0, 1.57], c: '#7a3428', bone: B.head });
  if (o.hat !== 'coif') { b.add(S.ball(.198, 24, 16), { at: [0, HY + .205, -.026], sc: [.98, 1.05, .97], c: hair, bone: B.head, paint: p => { if (p.z > .075 && p.y < .12) { p.z *= .5; p.x *= .8; } } }); if (o.long) for (let i = 0; i < 9; i++) { const a = Math.PI * (.05 + i / 8 * .9); b.add(S.ball(.075, 10, 8), { at: [Math.cos(a) * .165, HY + .07 - .03 * (i % 2), -Math.sin(a) * .13 + .0], sc: [.8, 1.6, .8], c: hair, bone: B.head }); } }
  if (o.beard) { b.add(S.ball(.09, 14, 10), { at: [0, HY + .035, .12], sc: [.95, o.beard === 2 ? 1.7 : 1, .7], c: hair, bone: B.head }); }
  if (o.stache || o.beard) for (const s of [1, -1]) b.add(S.caps(.016, .05, 7), { at: [s * .037, HY + .122, .182], rot: [0, s * .35, 1.57 + s * .28], c: hair, bone: B.head });
  HATS[o.hat || 'none'](b, o.hatc || '#1b1716', o.band);
  if (o.scarf) b.add(S.torus(.12, .05, 8, 20), { at: [0, HY - .06, .01], rot: [1.5, 0, 0], c: o.scarf, bone: B.spine });
  return b;
}

// 主角：三花猫。红贝雷帽、蓝外套，跟现在封面上的是同一只
function cat() {
  const b = new Builder(), wh = '#efe3cf', or = '#c9762c', bk = '#2b2220', coat = '#2f557d', coat2 = '#24425f';
  const calico = (p, q) => { const n = Math.sin(p.x * 23 + 1) * Math.sin(p.y * 19 + p.z * 13) * .025; q.copy(col(wh)); if (p.x > .035 + n && p.y > -.045 + n) q.copy(col(or)); if (p.x < -.055 + n && p.y > .0 + n) q.copy(col(bk)); if (p.z < -.1 + n) q.copy(col(p.x > 0 ? or : bk)); };
  legs(b, '#4a3a30', '#3a2417', '#4a3a30');
  b.add(S.lathe([[.15, .56], [.3, .565], [.305, .585], [.262, .75], [.225, .92], [.238, 1.08], [.225, 1.19], [.17, 1.28], [.09, 1.33]], 28), { sc: [1, 1, .86], c: coat, bone: p => p.y < .82 ? [B.hip, p.x > 0 ? B.legL : B.legR, Math.max(0, .8 - p.y) * .8] : B.spine, paint: (p, q) => { if (p.y < .6) q.copy(col(coat2)); } });
  b.add(S.torus(.231, .022, 6, 24), { at: [0, .9, 0], rot: [1.57, 0, 0], sc: [1, .87, 1], c: '#5a3520', bone: B.hip }); b.add(S.rbox(.07, .058, .02, .008), { at: [0, .9, .212], c: '#d9a944', bone: B.hip });
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.add(S.ball(.017, 8, 6), { at: [s * .06, .985 + i * .085, .197 - i * .003], c: '#d9a944', bone: B.spine });
  b.add(S.torus(.13, .056, 8, 22), { at: [0, HY - .035, .01], rot: [1.45, 0, 0], c: '#b5402f', bone: B.spine }); b.add(S.rbox(.09, .26, .035, .015), { at: [.1, HY - .2, .19], rot: [-.1, 0, .12], c: '#b5402f', bone: B.spine }); b.add(S.rbox(.085, .035, .037, .01), { at: [.114, HY - .315, .204], rot: [-.1, 0, .12], c: '#e2cfa2', bone: B.spine });
  arm(b, 1, coat, '#d9cdb4', or, 1.05); arm(b, -1, coat, '#d9cdb4', wh, 1.05);
  b.add(S.ball(.235, 44, 34), { at: [0, HY + .2, 0], sc: [1.06, .94, .94], c: wh, bone: B.head, paint: calico });
  for (const s of [1, -1]) { b.add(S.ball(.072, 16, 12), { at: [s * .15, HY + .13, .1], sc: [1, .85, .85], c: s > 0 ? wh : wh, bone: B.head, paint: (p, q) => { if (s > 0 && p.y > .045) q.copy(col(or)); } }); b.add(S.ball(.062, 14, 10), { at: [s * .04, HY + .125, .205], sc: [1, .78, .72], c: '#f7efe0', bone: B.head });
    const ec = s > 0 ? or : bk; b.add(S.cone(.092, .19, 18), { at: [s * .145, HY + .43, -.01], rot: [-.1, 0, -s * .28], sc: [1, 1, .5], c: ec, bone: s > 0 ? B.earL : B.earR }); b.add(S.cone(.058, .13, 14), { at: [s * .143, HY + .415, .023], rot: [-.1, 0, -s * .28], sc: [1, 1, .4], c: '#d98f80', bone: s > 0 ? B.earL : B.earR });
    for (let i = 0; i < 3; i++) b.add(S.cyl(.0025, .0012, .19, 4), { at: [s * .19, HY + .115 + i * .02, .2], rot: [0, s * .45, s * (1.57 - (i - 1) * .16)], c: '#fff6e4', bone: B.head }); }
  b.add(S.ball(.022, 10, 8), { at: [0, HY + .158, .252], sc: [1.2, .8, .7], c: '#c96a62', bone: B.head }); b.add(S.ball(.035, 10, 8), { at: [0, HY + .085, .2], sc: [1.1, .6, .7], c: '#f3e9d8', bone: B.head });
  eyes(b, { x: .092, y: .215, z: .194, iris: '#d8a02a', cat: true });
  b.add(S.ball(.2, 24, 14), { at: [-.035, HY + .405, -.03], sc: [1.02, .4, 1], rot: [-.1, 0, .16], c: '#b5402f', bone: B.head }); b.add(S.torus(.158, .024, 8, 26), { at: [-.012, HY + .372, -.015], rot: [1.45, .12, 0], c: '#8f2f22', bone: B.head }); b.add(S.caps(.012, .03, 6), { at: [-.05, HY + .495, -.03], c: '#8f2f22', bone: B.head });
  const T = [B.t0, B.t1, B.t2, B.t3], z0 = W[B.t0][2]; for (let i = 0; i < 13; i++) { const u = i / 12, z = z0 - u * .66, k = Math.min(3, Math.floor(u * 4)), f = Math.min(1, u * 4 - k); b.add(S.ball(.068 - Math.abs(u - .5) * .02, 12, 9), { at: [0, W[B.t0][1], z], sc: [1, 1, 1.15], c: i > 10 ? wh : (Math.floor(i / 2) % 2 ? or : bk), bone: [T[Math.max(0, k - (f < .5 ? 1 : 0))], T[k], .5 + f * .5] }); }
  return b;
}

export class Figure {
  constructor(o, mat) {
    this.o = o; const bl = o.cat ? cat() : human(o), g = bl.geometry(true); this.tris = bl.i.length / 3;
    const bones = SK.map(b => { const x = new THREE.Bone(); x.position.set(b[1], b[2], b[3]); return x; }); SK.forEach((b, i) => b[0] >= 0 && bones[b[0]].add(bones[i]));
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.6);
    this.bones = bones; this.g = new THREE.Group(); this.g.add(this.mesh); const s = o.s || 1; this.mesh.scale.setScalar(s); this.s = s;
    this.t = Math.random() * 20; this.cur = {}; this.tgt = {}; this.blink = 2 + Math.random() * 3; this.phase = 0; this.speed = 0; this.mode = 'stand'; this.raise = 0; this.raiseT = 0; this.look = [0, 0]; this.lookT = [0, 0]; this.worry = 0; this.rate = o.rate || 6;
  }
  set(k, v) { this.tgt[k] = v; }
  update(dt) {
    const b = this.bones, t = (this.t += dt), k = 1 - Math.exp(-this.rate * dt), sn = Math.sin, sp = this.speed;
    const R = { hipY: 0, spX: 0, spY: 0, spZ: 0, aLx: 0, aLz: .1, aRx: 0, aRz: -.1, fL: -.15, fR: -.15, lL: 0, lR: 0, sL: 0, sR: 0 };
    if (this.mode === 'sit') { R.hipY = -.34; R.lL = -1.5; R.lR = -1.5; R.sL = 1.45; R.sR = 1.45; R.aLx = -.62; R.aRx = -.62; R.fL = -.95; R.fR = -.95; R.aLz = .12; R.aRz = -.12; R.spX = .06; }
    else if (this.mode === 'skate') { this.phase += dt * 3.2; const p = this.phase; R.spX = .32; R.spZ = sn(p) * .1; R.lL = sn(p) * .5 - .15; R.lR = -sn(p) * .5 - .15; R.sL = .3 + Math.max(0, sn(p)) * -.1 + Math.max(0, -sn(p)) * .5; R.sR = .3 + Math.max(0, sn(p)) * .5; R.aLx = .5 + sn(p) * .5; R.aRx = .5 - sn(p) * .5; R.aLz = .5; R.aRz = -.5; }
    else if (sp > .05) { this.phase += dt * (3.4 + sp * 2.1); const p = this.phase, a = Math.min(1, sp / 2.6); R.lL = -sn(p) * .72 * a; R.lR = sn(p) * .72 * a; R.sL = Math.max(0, -Math.cos(p)) * 1.05 * a + .08; R.sR = Math.max(0, Math.cos(p)) * 1.05 * a + .08; R.aLx = sn(p) * .62 * a; R.aRx = -sn(p) * .62 * a; R.fL = R.fR = -.45 * a - .1; R.hipY = Math.abs(sn(p)) * .045 * a - .02; R.spX = .07 * a; R.spY = -sn(p) * .1 * a; R.spZ = sn(p) * .03; }
    else { R.spX = sn(t * 1.4) * .012; R.aLx = sn(t * .9) * .03; R.aRx = -sn(t * .9) * .03; }
    Object.assign(R, this.tgt); const c = this.cur; const kk = sp > .05 || this.mode === 'skate' ? 1 - Math.exp(-18 * dt) : k; for (const q in R) c[q] = c[q] === undefined ? R[q] : c[q] + (R[q] - c[q]) * kk;
    this.raise += (this.raiseT - this.raise) * (1 - Math.exp(-(this.raiseT > this.raise ? 7 : 3.2) * dt)); const r = this.raise, w = r * sn(t * 5 + this.phase) * .07;
    b[0].position.y = .8 + c.hipY; b[1].rotation.set(c.spX - r * .05, c.spY, c.spZ + r * .07); b[3].rotation.set(c.aLx, 0, c.aLz); b[4].rotation.set(c.fL, 0, 0);
    b[5].rotation.set(c.aRx * (1 - r) - .06 * r, 0, c.aRz * (1 - r) + (-2.68 + w) * r); b[6].rotation.set(c.fR * (1 - r) - .1 * r, 0, -.1 * r); b[5].scale.y = 1 + .3 * r; b[5].position.y = SK[5][2] + .04 * r;
    b[7].rotation.x = c.lL; b[9].rotation.x = c.lR; b[8].rotation.x = c.sL; b[10].rotation.x = c.sR;
    this.look[0] += (this.lookT[0] - this.look[0]) * (1 - Math.exp(-4 * dt)); this.look[1] += (this.lookT[1] - this.look[1]) * (1 - Math.exp(-4 * dt));
    b[2].rotation.set(this.look[1] + sn(t * 1.1) * .02, this.look[0] + sn(t * .47) * .04, sn(t * .8) * .02 + (sp > .05 ? sn(this.phase) * .03 : 0));
    b[1].rotation.y += this.look[0] * .18;
    this.blink -= dt; if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.5; b[12].scale.y = this.blink < .1 ? .12 : 1 + this.worry * .15; b[11].position.y = SK[11][2] + this.worry * .03;
    if (this.o.cat) { const a = sp > .05 ? 1.6 : 1; b[13].rotation.set(.3 + sn(t * 1.3) * .06, sn(t * 1.6 * a) * .25, 0); b[14].rotation.set(.2, sn(t * 1.6 * a - .7) * .3, 0); b[15].rotation.set(.45, sn(t * 1.6 * a - 1.4) * .35, 0); b[16].rotation.set(.5, sn(t * 1.6 * a - 2.1) * .4, 0); const e = Math.max(0, sn(t * .9) - .93) * 5; b[17].rotation.z = e * .8 - this.worry * .35; b[18].rotation.z = this.worry * .35; }
  }
}
