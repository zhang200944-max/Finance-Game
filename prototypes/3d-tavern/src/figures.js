// 人物：动画片里的样子（两档明暗、描边、大眼睛、一缕一缕的头发）。骨骼蒙皮，动作全部由代码摆
import * as THREE from 'three';
import { Builder, S, MAT, LOD, col } from './gfx.js';

export const B = { hip: 0, spine: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, legL: 7, shinL: 8, legR: 9, shinR: 10, brow: 11, eyes: 12, t0: 13, t1: 14, t2: 15, t3: 16, earL: 17, earR: 18, s0: 19, s1: 20, s2: 21 };
const SK = [ // 父骨骼, 位置
  [-1, 0, .8, 0], [0, 0, .12, 0], [1, 0, .47, 0], [1, .235, .36, 0], [3, 0, -.25, 0], [1, -.235, .36, 0], [5, 0, -.25, 0],
  [0, .1, -.04, 0], [7, 0, -.37, 0], [0, -.1, -.04, 0], [9, 0, -.37, 0], [2, 0, .25, .17], [2, 0, .2, .17],
  [0, 0, -.02, -.17], [13, 0, 0, -.17], [14, 0, 0, -.17], [15, 0, 0, -.17], [2, .13, .4, 0], [2, -.13, .4, 0], [1, .05, .4, -.13], [19, 0, 0, -.16], [20, 0, 0, -.16]];
const W = SK.map((b, i) => { let p = [b[1], b[2], b[3]], q = b[0]; while (q >= 0) { p = [p[0] + SK[q][1], p[1] + SK[q][2], p[2] + SK[q][3]]; q = SK[q][0]; } return p; });
const HY = W[B.head][1]; // 头的根部高度

const tube = (rows, n = 14) => S.lathe(rows, LOD.low ? 10 : n);
const joint = (a, f, y0, y1) => p => p.y > y0 ? a : (p.y < y1 ? f : [a, f, (y0 - p.y) / (y0 - y1)]); // 关节处平滑过渡，不再是木偶的断口
function arm(b, side, sleeve, cuff, skin, thick = 1, puff) {
  const a = side > 0 ? B.armL : B.armR, f = side > 0 ? B.foreL : B.foreR, [x, y] = W[a], k = thick;
  b.add(tube([[0, .075], [.05 * k, .062], [.079 * k, .03], [.088 * k, -.02], [.082 * k, -.1], [.076 * k, -.17], [.072 * k, -.22], [.07 * k, -.26], [.072 * k, -.3], [.079 * k, -.36], [.085 * k, -.42], [.07 * k, -.425], [.03, -.42]]), { at: [x - side * .012, y, 0], c: sleeve, bone: joint(a, f, -.19, -.3) });
  if (puff) b.add(S.ball(.115, 14, 10), { at: [x, y - .05, 0], sc: [1, 1.1, 1], c: puff, bone: a });
  if (cuff) b.add(S.lathe([[.06, .05], [.088, .035], [.1, -.02], [.092, -.03], [.05, -.02]], 14), { at: [x - side * .012, y - .425, 0], c: cuff, bone: f });
  const hy = y - .5; b.add(S.ball(.05, 12, 9), { at: [x, hy, 0], sc: [.92, 1.1, .6], c: skin, bone: f });
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 1.5; b.add(S.caps(.0135, .06 - Math.abs(u) * .012, 6), { at: [x + u * .034, hy - .072 + Math.abs(u) * .008, 0], rot: [0, 0, u * .16], c: skin, snow: .6, bone: f }); }
  b.add(S.caps(.0155, .038, 6), { at: [x - side * .056, hy - .012, .012], rot: [0, 0, -side * .75], c: skin, snow: .6, bone: f });
}
function legs(b, hose, shoe, breech) {
  for (const s of [1, -1]) { const L = s > 0 ? B.legL : B.legR, K = s > 0 ? B.shinL : B.shinR, [x, y] = W[L], j = joint(L, K, -.3, -.42);
    b.add(tube([[0, .04], [.08, .02], [.092, -.08], [.082, -.2], [.068, -.31], [.062, -.38], [.066, -.46], [.064, -.54], [.05, -.64], [.046, -.7], [0, -.7]]), { at: [x, y, 0], c: hose, bone: j });
    if (breech) b.add(tube([[0, .06], [.09, .05], [.115, -.04], [.13, -.15], [.126, -.25], [.098, -.33], [.076, -.36], [.06, -.355]]), { at: [x + s * .006, y, 0], c: breech, bone: joint(L, K, -.3, -.42) });
    b.add(S.ball(.075, 14, 9), { at: [x, .055, .045], sc: [.9, .72, 1.7], c: shoe, bone: K }); b.add(S.rbox(.11, .035, .09, .01), { at: [x, .02, -.03], c: '#2a1a20', bone: K }); }
}
// 一缕头发 / 一撮毛：两头尖的小片
const LK = [[0, 0], [.55, .07], [.95, .26], [1, .42], [.72, .68], [.3, .9], [0, 1]];
function lock(b, at, rot, len, w, c, bone, flat = .5) { b.add(S.lathe(LK, LOD.low ? 6 : 8), { at, rot, sc: [w, -len, w * flat], c, bone, snow: .75 }); }
// 贴着头皮弯下来的一缕：a 方位（0=正前），e0 从多高开始，len 长度
function hairLock(b, a, e0, len, w, c, sway = 0, R = .2) {
  const g = new THREE.LatheGeometry(LK.map(p => new THREE.Vector2(...p)), LOD.low ? 6 : 8), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getY(i), x = -P.getX(i) * w, z = P.getZ(i) * w * .42, q = a + sway * u, e = e0 - u * len / R, ce = Math.cos(Math.max(0, e)), se = Math.sin(Math.max(0, e)), y = e > 0 ? se * R : e * R, r = R * ce + z * ce; P.setXYZ(i, Math.sin(q) * r + Math.cos(q) * x, y + z * se, Math.cos(q) * r - Math.sin(q) * x); }
  g.computeVertexNormals(); b.add(g, { at: [0, HY + .2, -.014], sc: [.95, 1.03, .97], c, bone: B.head, snow: .75 });
}
function eyes(b, { x = .067, y = .178, iris = '#5a3a28', cat, tired }) {
  const E = B.eyes;
  for (const s of [1, -1]) {
    if (cat) { const X = s * .094, Y = HY + .208, r = [0, s * .36, 0], fx = (p, q) => { const u = (p.y + .056) / .112; q.copy(col('#f7c64a')).lerp(col('#a4500f'), Math.min(1, Math.max(0, u * 1.35 - .25))); };
      b.add(S.ball(.062, 20, 16), { at: [X, Y, .184], sc: [.98, 1.1, .42], rot: r, c: '#22141c', snow: 0, bone: E });
      b.add(S.ball(.056, 20, 16), { at: [X, Y - .004, .1885], sc: [.96, 1.06, .42], rot: r, c: iris, e: .25, snow: 0, paint: fx, bone: E });
      b.add(S.ball(.034, 16, 14), { at: [X + s * .001, Y + .004, .2025], sc: [.78, 1.12, .36], rot: r, c: '#180d14', snow: 0, bone: E });
      b.add(S.ball(.0155, 10, 8), { at: [X + .018, Y + .026, .2115], sc: [1, 1.15, .4], rot: r, c: '#fff', e: 1.1, snow: 0, bone: E }); b.add(S.ball(.008, 8, 6), { at: [X - .02, Y - .026, .211], sc: [1, 1, .4], rot: r, c: '#fff', e: .9, snow: 0, bone: E }); }
    else { const X = s * x, Y = HY + y, r = [-.04, s * .4, 0], h = tired ? .8 : 1;
      b.add(S.ball(.034, 14, 12), { at: [X, Y, .1475], sc: [1.02, .98 * h, .36], rot: r, c: '#fbf6f2', e: .08, snow: 0, bone: E });
      b.add(S.ball(.0255, 14, 12), { at: [X - s * .001, Y - .001, .1535], sc: [.86, 1.16 * h, .34], rot: r, c: iris, snow: 0, bone: E, paint: (p, q) => q.multiplyScalar(p.y > .004 ? .36 : 1) });
      b.add(S.ball(.013, 10, 8), { at: [X - s * .001, Y, .1595], sc: [.8, 1.25 * h, .3], rot: r, c: '#160d12', snow: 0, bone: E });
      b.add(S.ball(.0072, 8, 6), { at: [X + .009, Y + .013 * h, .1645], sc: [1, 1.1, .4], rot: r, c: '#fff', e: 1, snow: 0, bone: E }); b.add(S.ball(.0038, 6, 5), { at: [X - .009, Y - .013, .1635], sc: [1, 1, .4], rot: r, c: '#fff', e: .8, snow: 0, bone: E });
      for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; b.add(S.caps(.0055, .013, 5), { at: [X + u * .03, Y + (.034 - u * u * .013) * h, .1555 - Math.max(0, u * s) * .014], rot: [0, s * .4, 1.57 - u * .75], c: '#2a161a', snow: 0, bone: E }); } }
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
  coif: (b, c) => { b.add(S.ball(.203, 24, 16), { at: [0, HY + .2, -.05], sc: [1.03, 1.1, 1], c, bone: B.head, shape: p => { if (p.z > .07) p.z = .07 + (p.z - .07) * .12; }, paint: (p, q) => { if (p.z > .11 && p.y < .12) q.multiplyScalar(.9); } }); for (const s of [1, -1]) b.add(S.ball(.07, 12, 8), { at: [s * .19, HY + .1, -.01], sc: [.5, 1.35, 1.1], rot: [0, 0, s * .25], c, bone: B.head }); },
  none: () => { },
};

function human(o) {
  const b = new Builder(); b.snow = 1; const sk = o.skin || '#f0bf9d', coat = o.coat || '#2a2422', hair = o.hair || '#4a2d1c';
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
  // 头：下巴收尖、大眼睛、小鼻子
  const jaw = p => { if (p.y < 0) { const t = -p.y / .2; p.x *= 1 - .36 * t * t; p.z *= 1 - .2 * t * t; p.z += .03 * t * t; } if (p.z > 0) p.z *= .95; };
  b.add(S.cyl(.058, .066, .16, 12), { at: [0, HY - .02, 0], c: sk, bone: B.head, paint: (p, q) => q.multiplyScalar(.86) });
  b.add(S.ball(.185, 28, 22), { at: [0, HY + .19, 0], sc: [.95, 1.08, .97], c: sk, bone: B.head, shape: jaw, paint: (p, q) => { if (o.flat) return; const ch = Math.max(0, 1 - Math.hypot((Math.abs(p.x) - .1) * .8, p.y + .062, p.z - .14) / .06); q.lerp(col('#e2705c'), ch * .42); if (o.stub && p.y < -.05 && p.z > -.02) q.lerp(col(hair), .22); } });
  b.add(S.ball(.0165 * (o.nose || (o.dress ? .8 : 1)), 10, 8), { at: [0, HY + .142, .1735], sc: [.72, 1.05, 1.15], c: sk, snow: 0, bone: B.head, paint: (p, q) => o.flat ? undefined : q.lerp(col('#d9705a'), .22) });
  for (const s of [1, -1]) { b.add(S.ball(.036, 8, 7), { at: [s * .172, HY + .165, -.005], sc: [.45, 1.1, .8], c: sk, bone: B.head }); for (let i = 0; i < 3; i++) b.add(S.caps(.0075 - i * .0012, .02, 5), { at: [s * (.04 + i * .021), HY + .243 + [.0, .006, .002][i] + (o.brow || 0) * i * .03, .1625 - i * .0085], rot: [0, s * .35, 1.57 + s * [.18, 0, -.3][i]], c: o.hair2 || hair, snow: 0, bone: B.brow }); }
  if (!o.flat) { eyes(b, { iris: o.eye || (o.hair && /^#[89ab]/.test(o.hair) ? '#3c74b4' : '#8a4c28'), tired: o.stub || o.beard === 2 }); b.add(S.caps(.0052, .034, 5), { at: [0, HY + .092, .1665], rot: [0, 0, 1.57], c: '#a8483e', snow: 0, bone: B.head }); }
  const shine = (p, q) => { if (!o.flat && p.y > .085 && p.y < .125) q.lerp(col('#fff'), .16); };
  const coif = o.hat === 'coif', L = o.long ? .24 : .07;
  if (!coif) b.add(S.ball(.198, 24, 16), { at: [0, HY + .208, -.03], sc: [.98, 1.05, .97], c: hair, bone: B.head, paint: shine });
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3 + .07; hairLock(b, u * 1.12, 1.02, .118 + Math.abs(u) * .06 + (i % 2) * .02, .05, hair, (i % 2 ? .16 : -.1) + u * .12); }   // 刘海
  for (const s of [1, -1]) hairLock(b, s * 1.42, .85, .2 + L, .05, hair, s * .05);                                                                                   // 鬓角
  if (!coif) for (let i = 0; i < 9; i++) hairLock(b, Math.PI + (i - 4) * .42, .8, .24 + L + (i % 2) * .035, .068, hair, (i % 2 ? .08 : -.08));                      // 后面
  if (o.beard) { const n = 7; for (let i = 0; i < n; i++) { const u = (i - 3) / 3, a = u * 1.25; lock(b, [Math.sin(a) * .115, HY + .1 - Math.abs(u) * -.035, Math.cos(a) * .115 + .035], [.12, a * .7, -u * .2], (o.beard === 2 ? .24 : .14) * (1 - Math.abs(u) * .3), .044, hair, B.head, .55); } }
  if (o.stache || o.beard) for (const s of [1, -1]) lock(b, [s * .006, HY + .118, .176], [0, s * .45, s * 1.35], .075, .016, hair, B.head, .7);
  HATS[o.hat || 'none'](b, o.hatc || '#1b1716', o.band);
  if (o.scarf) b.add(S.torus(.12, .05, 8, 20), { at: [0, HY - .06, .01], rot: [1.5, 0, 0], c: o.scarf, bone: B.spine });
  return b;
}

// 主角：三花猫。红贝雷帽、蓝外套，跟现在封面上的是同一只
function cat() {
  const b = new Builder(); b.snow = 1; const wh = '#fff4e4', or = '#ec9440', bk = '#40303a', coat = '#3a72b4', coat2 = '#2b5590', red = '#e04a3c';
  const calico = (p, q) => { const n = Math.sin(p.x * 23 + 1) * Math.sin(p.y * 19 + p.z * 13) * .025; q.copy(col(wh)); if (p.x > .035 + n && p.y > -.045 + n) q.copy(col(or)); if (p.x < -.055 + n && p.y > .0 + n) q.copy(col(bk)); if (p.z < -.1 + n) q.copy(col(p.x > 0 ? or : bk)); };
  legs(b, '#5a4650', '#5a3428', '#5a4650');
  b.add(S.lathe([[.15, .56], [.3, .565], [.305, .585], [.262, .75], [.225, .92], [.238, 1.08], [.225, 1.19], [.17, 1.28], [.09, 1.33]], 28), { sc: [1, 1, .86], c: coat, bone: p => p.y < .82 ? [B.hip, p.x > 0 ? B.legL : B.legR, Math.max(0, .8 - p.y) * .8] : B.spine, paint: (p, q) => { if (p.y < .6) q.copy(col(coat2)); } });
  b.add(S.torus(.231, .022, 6, 24), { at: [0, .9, 0], rot: [1.57, 0, 0], sc: [1, .87, 1], c: '#5a3520', bone: B.hip }); b.add(S.rbox(.07, .058, .02, .008), { at: [0, .9, .212], c: '#d9a944', bone: B.hip });
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.add(S.ball(.017, 8, 6), { at: [s * .06, .985 + i * .085, .197 - i * .003], c: '#d9a944', bone: B.spine });
  b.add(S.torus(.13, .056, 8, 22), { at: [0, HY - .035, .01], rot: [1.45, 0, 0], c: red, bone: B.spine }); b.add(S.rbox(.09, .26, .035, .015), { at: [.1, HY - .2, .19], rot: [-.1, 0, .12], c: red, bone: B.spine }); b.add(S.rbox(.085, .035, .037, .01), { at: [.114, HY - .315, .204], rot: [-.1, 0, .12], c: '#e2cfa2', bone: B.spine });
  arm(b, 1, coat, '#d9cdb4', or, 1.05); arm(b, -1, coat, '#d9cdb4', wh, 1.05);
  b.add(S.ball(.235, 84, 64), { at: [0, HY + .2, 0], sc: [1.06, .94, .94], c: wh, bone: B.head, paint: calico });
  for (const s of [1, -1]) { b.add(S.ball(.072, 16, 12), { at: [s * .15, HY + .13, .1], sc: [1, .85, .85], c: s > 0 ? wh : wh, bone: B.head, paint: (p, q) => { if (s > 0 && p.y > .045) q.copy(col(or)); } }); b.add(S.ball(.062, 14, 10), { at: [s * .04, HY + .125, .205], sc: [1, .78, .72], c: wh, snow: .6, bone: B.head });
    const ec = s > 0 ? or : bk; b.add(S.cone(.092, .19, 18), { at: [s * .145, HY + .43, -.01], rot: [-.1, 0, -s * .28], sc: [1, 1, .5], c: ec, bone: s > 0 ? B.earL : B.earR }); b.add(S.cone(.058, .13, 14), { at: [s * .143, HY + .415, .023], rot: [-.1, 0, -s * .28], sc: [1, 1, .4], c: '#f5a79a', snow: 0, bone: s > 0 ? B.earL : B.earR });
    for (let i = 0; i < 3; i++) b.add(S.cyl(.0025, .0012, .19, 4), { at: [s * .19, HY + .115 + i * .02, .2], rot: [0, s * .45, s * (1.57 - (i - 1) * .16)], c: '#fffaf0', snow: 0, bone: B.head }); }
  b.add(S.ball(.022, 10, 8), { at: [0, HY + .158, .252], sc: [1.2, .8, .7], c: '#e8786e', snow: 0, bone: B.head }); b.add(S.ball(.035, 10, 8), { at: [0, HY + .085, .2], sc: [1.1, .6, .7], c: wh, bone: B.head });
  eyes(b, { iris: '#e8a62a', cat: true });
  // 两颊和额头翘起来的毛；围巾尾巴在风里飘
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) lock(b, [s * .2, HY + .15 - i * .035, .06 - i * .02], [0, s * .9, s * (1.05 - i * .28)], .1 - i * .012, .034, s > 0 && i === 0 ? or : wh, B.head, .55);
  for (const k of [0, 1]) for (let i = 0; i < 9; i++) { const u = i / 8, m = Math.min(2, Math.floor(u * 3)), f = Math.min(1, u * 3 - m), Q = [B.s0, B.s1, B.s2]; b.add(S.rbox(.092 - .01 * k, .018, .075, .008), { at: [.05 + k * .045 - .02 + u * .02 * (k ? 1 : -1), W[B.s0][1] - k * .02, W[B.s0][2] - .02 - u * (.46 - k * .1)], c: i > 7 ? '#ffe9b8' : red, snow: .6, bone: [Q[Math.max(0, m - (f < .5 ? 1 : 0))], Q[m], .5 + f * .5] }); }
  b.add(S.ball(.2, 24, 14), { at: [-.035, HY + .405, -.03], sc: [1.02, .4, 1], rot: [-.1, 0, .16], c: red, bone: B.head }); b.add(S.torus(.158, .024, 8, 26), { at: [-.012, HY + .372, -.015], rot: [1.45, .12, 0], c: '#b23230', bone: B.head }); b.add(S.caps(.012, .03, 6), { at: [-.05, HY + .495, -.03], c: '#8f2f22', bone: B.head });
  const T = [B.t0, B.t1, B.t2, B.t3], z0 = W[B.t0][2]; for (let i = 0; i < 13; i++) { const u = i / 12, z = z0 - u * .66, k = Math.min(3, Math.floor(u * 4)), f = Math.min(1, u * 4 - k); b.add(S.ball(.068 - Math.abs(u - .5) * .02, 12, 9), { at: [0, W[B.t0][1], z], sc: [1, 1, 1.15], c: i > 10 ? wh : (Math.floor(i / 2) % 2 ? or : bk), bone: [T[Math.max(0, k - (f < .5 ? 1 : 0))], T[k], .5 + f * .5] }); }
  return b;
}

export class Figure {
  constructor(o, mat) {
    this.o = o; const bl = o.cat ? cat() : human(o), g = bl.geometry(true); this.tris = bl.i.length / 3;
    const bones = SK.map(b => { const x = new THREE.Bone(); x.position.set(b[1], b[2], b[3]); return x; }); SK.forEach((b, i) => b[0] >= 0 && bones[b[0]].add(bones[i]));
    this.mesh = new THREE.SkinnedMesh(g, Figure.mat || mat); this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.6);
    this.bones = bones; this.g = new THREE.Group(); this.g.add(this.mesh); const s = o.s || 1; this.mesh.scale.setScalar(s); this.s = s;
    if (Figure.line && !o.flat) { const l = this.line = new THREE.SkinnedMesh(g, Figure.line); l.bind(this.mesh.skeleton, this.mesh.bindMatrix); l.boundingSphere = this.mesh.boundingSphere; this.g.add(l); l.scale.setScalar(s); }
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
    if (this.o.cat) { const a = sp > .05 ? 1.6 : 1; b[13].rotation.set(.3 + sn(t * 1.3) * .06, sn(t * 1.6 * a) * .25, 0); b[14].rotation.set(.2, sn(t * 1.6 * a - .7) * .3, 0); b[15].rotation.set(.45, sn(t * 1.6 * a - 1.4) * .35, 0); b[16].rotation.set(.5, sn(t * 1.6 * a - 2.1) * .4, 0); const e = Math.max(0, sn(t * .9) - .93) * 5; b[17].rotation.z = e * .8 - this.worry * .35; b[18].rotation.z = this.worry * .35; const wd = this.wind === undefined ? .9 : this.wind, h = Math.min(1, sp / 3) * .5 + wd * .5; b[19].rotation.set(-1.15 + h * 1.25 + sn(t * 3.1) * .12 * wd, sn(t * 2.3) * .22 * wd - .1, 0); b[20].rotation.set(-.12 + sn(t * 3.1 - .9) * .3 * wd, sn(t * 2.3 - .8) * .25 * wd, 0); b[21].rotation.set(sn(t * 3.1 - 1.8) * .42 * wd, sn(t * 2.3 - 1.6) * .3 * wd, 0); }
  }
}
