// 画面底层：一种材质画所有东西（笔触 / 砖 / 木纹 / 石子路 + 自动积雪），再加一道“油画”后期
import * as THREE from 'three';

export const MAT = { paint: 0, brick: 1, wood: 2, cobble: 3, woodV: 4 };
export const uni = {
  tDetail: { value: null }, uSnow: { value: 1 }, uSnowCol: { value: new THREE.Color('#dfe6f2') },
  uGlow: { value: 1 }, uRim: { value: new THREE.Color('#5d7fb0') }, uRimAmt: { value: 0.35 }, uTime: { value: 0 }, uSee: { value: new THREE.Vector4(0, 0, 0, 0) },
};

// 用固定种子的随机数，保证每次打开街道都一样
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- 细节贴图：R 笔触，G 砖缝，B 木纹，A 石子 ----------
export function makeDetail(S = 512) {
  const r = rng(7), layer = fn => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); fn(g); return g.getImageData(0, 0, S, S).data; };
  const wrap = (g, x, y, rad, draw) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -rad && x + dx < S + rad && y + dy > -rad && y + dy < S + rad) { g.save(); g.translate(x + dx, y + dy); draw(); g.restore(); } };
  const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const strokes = (g, n, len, wid, lo, hi, ang, al) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, l = len * (.5 + r()), w = wid * (.5 + r()), a = ang(r), v = lo + r() * (hi - lo); wrap(g, x, y, l, () => { g.rotate(a); g.globalAlpha = al; g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, l / 2, w / 2, 0, 0, 7); g.fill(); }); } g.globalAlpha = 1; };
  const R = layer(g => { g.fillStyle = grey(128); g.fillRect(0, 0, S, S); strokes(g, 420, 90, 26, 70, 190, q => q() * 3.1, .35); strokes(g, 1400, 44, 7, 60, 205, q => q() * 3.1, .3); });
  const G = layer(g => {
    g.fillStyle = grey(168); g.fillRect(0, 0, S, S); const rows = 10, cols = 4, h = S / rows, w = S / cols;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) for (const k of [0, 1]) { const half = (y * 2) % 2; const ox = (y % 2) * w / 2; g.fillStyle = grey(74 + r() * 78); const X = x * w + ox + 4, W = w - 8; if (k && X + W <= S) continue; g.beginPath(); g.roundRect(X - k * S, y * h + 4 + half, W, h - 8, 6); g.fill(); }
    strokes(g, 500, 34, 6, 60, 170, q => q() * .3, .2);
  });
  const B = layer(g => { g.fillStyle = grey(130); g.fillRect(0, 0, S, S); strokes(g, 900, 260, 5, 60, 190, () => 0, .3); for (let i = 0; i < 4; i++) { g.fillStyle = grey(22); g.fillRect(0, i * S / 4, S, 5); g.fillStyle = grey(190); g.globalAlpha = .4; g.fillRect(0, i * S / 4 + 5, S, 3); g.globalAlpha = 1; } });
  const A = layer(g => {
    g.fillStyle = grey(46); g.fillRect(0, 0, S, S); const n = 7, c = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + .5 + (y % 2) * .5 + (r() - .5) * .2) * c, Y = (y + .5 + (r() - .5) * .15) * c, v = 105 + r() * 75, a = r() - .5; wrap(g, X, Y, c, () => { g.rotate(a * .5); g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, c * .47, c * .41, 0, 0, 7); g.fill(); g.fillStyle = grey(v + 38); g.globalAlpha = .5; g.beginPath(); g.ellipse(-c * .08, -c * .1, c * .26, c * .18, 0, 0, 7); g.fill(); }); }
  });
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { d[i * 4] = R[i * 4]; d[i * 4 + 1] = G[i * 4]; d[i * 4 + 2] = B[i * 4]; d[i * 4 + 3] = A[i * 4]; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  uni.tDetail.value = t; return t;
}

export function makeMaterial(extra = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aux; varying vec3 vAux; varying vec3 vOP; varying vec3 vON; varying vec3 vWN;`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      vAux=aux; vOP=position; vON=normal; vWN=normalize(inverseTransformDirection(transformedNormal,viewMatrix));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAux; varying vec3 vOP; varying vec3 vON; varying vec3 vWN;
      uniform sampler2D tDetail; uniform float uSnow,uGlow,uRimAmt; uniform vec4 uSee; uniform vec3 uSnowCol,uRim;
      vec2 swp(vec2 a){return vAux.x>3.5?a.yx:a;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(uSee.w>.01){ float dz=vViewPosition.z, k=dz/uSee.z; if(k<.86){ float q=length(vViewPosition.xy-uSee.xy*k)/(uSee.w*mix(.35,1.,k)); float dith=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); if(q<.55+.6*dith) discard; } }
      vec3 bw=pow(abs(vON),vec3(6.)); bw/=(bw.x+bw.y+bw.z+1e-4);
      vec3 pp=vOP*.62;
      vec4 dt=texture2D(tDetail,swp(pp.zy))*bw.x+texture2D(tDetail,swp(pp.xz))*bw.y+texture2D(tDetail,swp(pp.xy))*bw.z;
      vec3 bp=vOP*.17; float big=texture2D(tDetail,bp.zy+.3).r*bw.x+texture2D(tDetail,bp.xz).r*bw.y+texture2D(tDetail,bp.xy+.6).r*bw.z;
      float id=vAux.x; float d=id<.5?dt.r:(id<1.5?dt.g:((id<2.5||id>3.5)?dt.b:dt.a));
      float st=id<.5?.55:(id<1.5?1.1:1.);
      diffuseColor.rgb*=(1.+(d-.5)*st)*(.78+.44*big);
      diffuseColor.rgb*=vec3(1.+.16*(big-.5),1.,1.-.2*(big-.5));
      float up=normalize(vWN).y; float snw=smoothstep(.42,.62,up+(big-.5)*.5+(dt.r-.5)*.3)*vAux.z*uSnow;
      snw=vAux.z<.95?smoothstep(.45,.6,vAux.z+(big-.5)*1.3+(dt.r-.5)*.5-(dt.a-.5)*.25)*step(.01,vAux.z)*step(.4,up)*uSnow:snw;
      diffuseColor.rgb=mix(diffuseColor.rgb,uSnowCol*(.9+.2*dt.r),snw);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor.rgb*vAux.y*uGlow;`)
      .replace('#include <opaque_fragment>', `
      float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=uRim*rim*uRimAmt*(diffuseColor.rgb+.12);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'painted';
  return m;
}

// ---------- 把很多小零件拼成一个网格 ----------
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color(), _w = new THREE.Vector3();
const cache = new Map();
export const col = c => (c && c.isColor) ? c : (cache.get(c) || (cache.set(c, new THREE.Color(c)), cache.get(c)));
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.b = []; this.stack = [new THREE.Matrix4()]; }
  push(x = 0, y = 0, z = 0, ry = 0, sx = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sx, sx)); this.stack.push(this.top().clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  top() { return this.stack[this.stack.length - 1]; }
  add(g, o = {}) {
    const [x, y, z] = o.at || [0, 0, 0], [rx, ry, rz] = o.rot || [0, 0, 0], sc = o.sc === undefined ? [1, 1, 1] : (Array.isArray(o.sc) ? o.sc : [o.sc, o.sc, o.sc]);
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(...sc)); _m.premultiply(this.top()); _n.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3, c = col(o.c || '#888'), mat = o.m || 0, emi = o.e || 0, snow = o.snow === undefined ? (this.snow || 0) : o.snow;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); _w.copy(_v); _c.copy(c); let bone = o.bone || 0; const ex = o.paint && o.paint(_w, _c); _v.applyMatrix4(_m);
      if (o.ao) { const [y0, y1, k] = o.ao, t = Math.min(1, Math.max(0, (_v.y - y0) / (y1 - y0))); _c.multiplyScalar(k + (1 - k) * t); }
      this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b); this.a.push(mat, emi, typeof ex === 'number' ? ex : snow); this.b.push(typeof bone === 'function' ? bone(_w) : bone);
    }
    const flip = _m.determinant() < 0; const I = g.index; const cnt = I ? I.count : P.count;
    for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; flip ? this.i.push(base + a, base + d, base + b) : this.i.push(base + a, base + b, base + d); }
    return this;
  }
  geometry(skin) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 3));
    if (skin) { const k = this.b.length, si = new Uint16Array(k * 4), sw = new Float32Array(k * 4); for (let i = 0; i < k; i++) { const b = this.b[i]; if (Array.isArray(b)) { si[i * 4] = b[0]; si[i * 4 + 1] = b[1]; sw[i * 4] = 1 - b[2]; sw[i * 4 + 1] = b[2]; } else { si[i * 4] = b; sw[i * 4] = 1; } } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
  mesh(mat, { cast = true, receive = true } = {}) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; return m; }
}

// ---------- 常用形状（缓存） ----------
export const LOD = { low: false };
const G = {}; const memo = (k, f) => G[k] || (G[k] = f());
export const S = {
  box: (w, h, d) => memo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  // 倒了角的方块，边缘能接住光
  rbox: (w, h, d, r = .03) => (LOD.low && (r < .025 || Math.min(w, h, d) < .06)) ? S.box(w, h, d) : memo(`r${w},${h},${d},${r}`, () => {
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, a = [w / 2, h / 2, d / 2];
    const q = Math.min(r, w * .45, h * .45, d * .45);
    for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], inn = v.map((c, k) => { const lim = a[k] - q; return Math.abs(Math.abs(c) - a[k]) < 1e-4 ? Math.sign(c) * lim : Math.sign(c) * lim; }), out = v.map((c, k) => Math.abs(Math.abs(c) - a[k]) < 1e-4 ? Math.sign(c) : 0); const l = Math.hypot(...out) || 1; P.setXYZ(i, ...inn.map((c, k) => c + out[k] / l * q)); N.setXYZ(i, ...out.map(c => c / l)); }
    return g;
  }),
  cyl: (a, b, h, n = 12, open = false) => memo(`c${a},${b},${h},${n},${open}`, () => new THREE.CylinderGeometry(a, b, h, n, 1, open)),
  cone: (r, h, n = 12) => memo(`k${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n)),
  ball: (r = 1, a = 16, b = 12) => memo(`s${r},${a},${b}`, () => new THREE.SphereGeometry(r, LOD.low ? Math.max(5, Math.round(a * .72)) : a, LOD.low ? Math.max(4, Math.round(b * .72)) : b)),
  caps: (r, l, n = 10) => memo(`p${r},${l},${n}`, () => new THREE.CapsuleGeometry(r, l, LOD.low ? 2 : 3, LOD.low ? Math.max(5, Math.round(n * .75)) : n)),
  torus: (r, t, a = 6, b = 18) => memo(`t${r},${t},${a},${b}`, () => new THREE.TorusGeometry(r, t, a, b)),
  plane: (w, h, a = 1, b = 1) => memo(`q${w},${h},${a},${b}`, () => new THREE.PlaneGeometry(w, h, a, b)),
  lathe: (pts, n = 20) => memo(`l${pts.join()},${n}`, () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n)),
  prism: (w, h, d) => memo(`i${w},${h},${d}`, () => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); return g; }),
};

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { g, w, h }; return t; }
let glowT; export function glowTex() { return glowT || (glowT = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(255,255,255,.42)'); q.addColorStop(.5, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })); }
export function glow(color, size, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; }

// ---------- 后期：一趟画完 油画笔触 + 泛光 + 调色 + 暗角 + 画布纹 ----------
export class Post {
  constructor(renderer) {
    this.r = renderer; const gl = renderer.getContext(); this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.u = { t: { value: this.rt.texture }, px: { value: new THREE.Vector2() }, oil: { value: 1 }, k: { value: 1 }, time: { value: 0 }, bloom: { value: .55 }, expo: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) }, warm: { value: new THREE.Color(1, 1, 1) }, vig: { value: .5 }, sat: { value: 1.08 }, fade: { value: 0 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
      varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float oil,k,time,bloom,expo,vig,sat,fade; uniform vec3 lift,warm;
      vec3 S(vec2 o){vec3 c=min(textureLod(t,v+o*px,0.).rgb,vec3(24.));return c/(1.+dot(c,vec3(.3,.59,.11)));}
      void Q(vec2 s,vec3 c0,inout vec3 acc,inout float w){vec3 a=S(s*vec2(1.,0.35)*k),b=S(s*vec2(.35,1.)*k),c=S(s*k),d=S(s*vec2(2.1,.9)*k),e=S(s*vec2(.9,2.1)*k);
        vec3 m=(c0+a+b+c+d+e)/6.; vec3 vr=abs(c0-m)+abs(a-m)+abs(b-m)+abs(c-m)+abs(d-m)+abs(e-m); float q=dot(vr,vec3(1.)); float ww=1./(1e-4+pow(q*3.,4.)); acc+=m*ww; w+=ww;}
      vec3 blur(float l,float r){vec2 o=px*exp2(l)*r;return (textureLod(t,v+o*vec2(1.,.4),l).rgb+textureLod(t,v+o*vec2(-.4,1.),l).rgb+textureLod(t,v+o*vec2(-1.,-.4),l).rgb+textureLod(t,v+o*vec2(.4,-1.),l).rgb)*.25;}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec3 c0=S(vec2(0.)); vec3 c=c0;
        if(oil>.01){vec3 acc=vec3(0.);float w=0.;Q(vec2(1.,1.),c0,acc,w);Q(vec2(-1.,1.),c0,acc,w);Q(vec2(1.,-1.),c0,acc,w);Q(vec2(-1.,-1.),c0,acc,w);c=mix(c0,acc/w,oil);}
        c=c/max(1e-3,1.-dot(c,vec3(.3,.59,.11)));
        vec3 b=blur(2.,.7)*.35+blur(4.,.8)*.35+blur(5.,.8)*.3; c+=max(b-.55,0.)*bloom+b*.05*bloom;
        c=c*expo*warm+lift; c=mat3(.86,.07,.07, .09,.84,.07, .1,.1,.8)*c; c=aces(c*.92);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat);
        vec2 q=v-.5; c*=1.-vig*smoothstep(.25,.95,length(q*vec2(1.05,1.15)));
        c=pow(c,vec3(1./2.2));
        vec2 f=gl_FragCoord.xy; float cv=(sin(f.x*2.1)*sin(f.y*2.1))*.012*oil+(h(f+fract(time)*61.)-.5)*.022; c+=cv;
        gl_FragColor=vec4(c*(1.-fade),1.);
      }` });
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); this.cam = new THREE.Camera(); this.scene.children[0].frustumCulled = false;
  }
  size(w, h, dpr) { this.rt.setSize(Math.round(w * dpr), Math.round(h * dpr)); this.u.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.u.k.value = Math.max(.9, Math.min(w, h) * dpr / 620); }
  render(scene, cam) { this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.calls = this.r.info.render.calls; this.tris = this.r.info.render.triangles; this.r.setRenderTarget(null); this.r.render(this.scene, this.cam); }
}
