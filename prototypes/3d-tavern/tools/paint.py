# 天空底图第二步：给云和天上色，存成 webp。配色参考动画电影里的黄昏、夏日和夜空，云的形状来自 clouds.py
# 用法：python3 paint.py <npz 目录> <输出目录> [缩小倍数] [webp 质量]
import sys, numpy as np
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image
from clouds import *

def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return c ** 2.2
def ramp(x, stops):
    xs = [s[0] for s in stops]; cs = np.array([lin(s[1]) for s in stops]); return np.stack([np.interp(x, xs, cs[:, k]) for k in range(3)], -1)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * (t[..., None] if np.ndim(t) else t)

def fbm2(x, y, seed, oct=5):
    """平面噪声（天顶不会有接缝）"""
    r = np.random.default_rng(seed); g = r.random((256, 256)); v = 0; a = .5
    for o in range(oct):
        X, Y = x * 2 ** o + o * 17.3, y * 2 ** o + o * 9.1; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); u, w = X - i, Y - j; u, w = u * u * (3 - 2 * u), w * w * (3 - 2 * w); I, J = i & 255, j & 255
        v = v + a * ((g[I, J] * (1 - u) + g[(I + 1) & 255, J] * u) * (1 - w) + (g[I, (J + 1) & 255] * (1 - u) + g[(I + 1) & 255, (J + 1) & 255] * u) * w); a *= .5
    return v

P = {
  'dusk': dict(away=[(-4, '#c79ac0'), (0, '#d3a0c0'), (5, '#a98cc6'), (14, '#6f7fce'), (30, '#3d63bd'), (55, '#254393'), (90, '#1a2f70')],
               sun=[(-4, '#ffb676'), (0, '#ffbd8c'), (3, '#ffc69a'), (8, '#ffb096'), (15, '#f095a6'), (24, '#b283c4'), (38, '#5f73cb'), (60, '#2e4c9f'), (90, '#1a2f70')],
               shade=[(0, '#4c4a94'), (.45, '#6d63b0'), (1, '#8f86cc')], lit=[(0, '#b56fa4'), (.35, '#f08f92'), (.7, '#ffb98a'), (1, '#ffe6b4')], far='#f0a99c', faraway='#b391c4', cir=('#ff9f9d', '#a893dc'), k=.95),
  'day': dict(away=[(-4, '#bfe4f4'), (0, '#c2e7f6'), (6, '#93d2f3'), (18, '#4fa9ea'), (38, '#2079d2'), (65, '#1257b0'), (90, '#0d458f')],
              sun=[(-4, '#cfeaf5'), (0, '#d3edf6'), (6, '#a5dcf5'), (18, '#62b5ee'), (38, '#2b86da'), (65, '#1660bb'), (90, '#0d458f')],
              shade=[(0, '#6d93c9'), (.45, '#8db1dd'), (1, '#b3d0ee')], lit=[(0, '#b7cfe9'), (.35, '#e9eef5'), (.7, '#ffffff'), (1, '#ffffff')], far='#bfe2f2', faraway='#bfe2f2', cir=('#ffffff', '#ffffff'), k=.8),
  'night': dict(away=[(-4, '#33508f'), (0, '#35549a'), (7, '#28488f'), (20, '#17326f'), (45, '#0b1c4a'), (90, '#071233')],
                sun=[(-4, '#3f609f'), (0, '#4265a8'), (7, '#2f549f'), (20, '#1b3a7e'), (45, '#0d2050'), (90, '#071233')],
                shade=[(0, '#142552'), (.45, '#1f376f'), (1, '#2c4a88')], lit=[(0, '#2c4a86'), (.35, '#5c80bd'), (.7, '#9dbce8'), (1, '#dcebff')], far='#3b5b9d', faraway='#324f90', cir=('#7d9bd6', '#56709f'), k=.45),
}
def paint(name, d, k):
    z = np.load(f'{d}/{name}{k}.npz'); T, L, A, D = (z[q].astype(np.float64) for q in 'TLAD'); h, w = T.shape; p = P[name]; L = gaussian_filter(L, 2.2 / k ** .5) * .55 + L * .45
    az = az_of((np.arange(w) + .5) / w); el = el_of(1 - (np.arange(h) + .5) / h); AZ, EL = np.meshgrid(az, el); E = np.degrees(EL)
    a, e = np.radians(SUN[name]); V = np.stack([-np.cos(AZ) * np.cos(EL), np.sin(EL), np.sin(AZ) * np.cos(EL)], -1); S = np.array([-np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)]); mu = np.clip(V @ S, -1, 1)
    flat = np.cos(AZ - a); side = sm(-.35, .98, flat) ** 1.4
    sky = mix(ramp(E, p['away']), ramp(E, p['sun']), side)
    # 高空的卷云：顺着风拉长的丝
    y = np.maximum(V[..., 1], .02) + .05; X, Z = V[..., 0] / y, V[..., 2] / y; c, s = np.cos(.5), np.sin(.5); X, Z = X * c - Z * s + 40, X * s + Z * c + 40
    wx = fbm2(X * .35, Z * .35, 5) * 2.6; st = fbm2((X + wx) * .45, (Z + wx * .6) * 2.3, 9, 6); fine = fbm2((X + wx * 1.4) * 1.3, (Z + wx) * 9, 11, 5); m = sm(.32, .58, fbm2(X * .3 + 3, Z * .4, 21, 3))
    ci = np.clip(sm(.38, .68, st * .7 + fine * .3) * m * sm(2, 14, E) * 1.3, 0, 1) * (1 - sm(60, 88, E) * .5)
    # 棉絮一样排开的高积云
    ac = sm(.5, .66, fbm2((X + wx) * 2.6, (Z + wx * .5) * 3.4, 31, 4) * .75 + fbm2(X * .5, Z * .5, 33, 2) * .33) * sm(.36, .54, fbm2(X * .4 + 9, Z * .4, 41, 3)) * sm(10, 24, E) * .75
    cc = mix(np.broadcast_to(lin(p['cir'][1]), sky.shape), np.broadcast_to(lin(p['cir'][0]), sky.shape), side); sky = mix(sky, cc, np.clip(ci * .62 + ac * .6, 0, .85) * p['k'])
    # 积雨云
    den = 1 - T; l = np.clip(L * (1.15 if name != 'dusk' else 1.35), 0, 1)
    if name == 'day': l = np.clip(l * (.7 + .42 * A), 0, 1)
    if name == 'dusk': l = np.clip(l * (.8 + .16 * (1 - side)) * (.62 + .5 * A) + .04, 0, 1)
    q = .72 * l + .28 * (np.floor(l * 5) + sm(.35, .65, (l * 5) % 1)) / 5             # 轻轻分几个色阶，像手绘的
    col = mix(ramp(A, p['shade']), ramp(q, p['lit']), sm(.03, .42, q))
    rim = sm(.0, .5, T) * den * sm(.55, .99, mu) if name != 'day' else 0 * T; col = col + rim[..., None] * lin('#ffd9a0' if name == 'dusk' else '#a9c8ff') * 1.6
    far = mix(np.broadcast_to(lin(p['faraway']), sky.shape), np.broadcast_to(lin(p['far']), sky.shape), side); fg = 1 - np.exp(-np.maximum(D - 9, 0) / 30); fg = np.maximum(fg, (1 - sm(2, 10, E)) * .8); col = mix(col, far, np.clip(fg, 0, .92))
    out = sky * T[..., None] + col * den[..., None]
    return np.clip(out, 0, 1) ** (1 / 2.2), T

def view(img, az0, el0, fov, W0=1100, H0=690):
    """按游戏里的镜头看一眼"""
    h, w, _ = img.shape; f = H0 / 2 / np.tan(np.radians(fov / 2)); x, y = np.meshgrid(np.arange(W0) - W0 / 2 + .5, H0 / 2 - np.arange(H0) - .5); a, e = np.radians(az0), np.radians(el0)
    F = np.array([-np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)]); R = np.cross(F, [0, 1, 0]); R /= np.linalg.norm(R); U = np.cross(R, F); v = F * f + x[..., None] * R + y[..., None] * U; v /= np.linalg.norm(v, axis=-1, keepdims=True)
    A = np.arctan2(v[..., 2], -v[..., 0]); E = np.arcsin(v[..., 1]); u = .5 + .5 * np.arcsinh(KU * A) / np.arcsinh(KU * pi); q = np.arcsinh((E - np.radians(EL0)) / np.radians(90 - EL0) * KV) / np.arcsinh(KV); u = np.clip(u * w - .5, 0, w - 1.01); q = np.clip((1 - q) * h - .5, 0, h - 1.01)
    i, j = u.astype(int), q.astype(int); a, b = (u - i)[..., None], (q - j)[..., None]; return (img[j, i] * (1 - a) + img[j, i + 1] * a) * (1 - b) + (img[j + 1, i] * (1 - a) + img[j + 1, i + 1] * a) * b
if __name__ == '__main__':
    d, o = sys.argv[1:3]; k = int(sys.argv[3]) if len(sys.argv) > 3 else 1; Q = int(sys.argv[4]) if len(sys.argv) > 4 else 82
    for n in P:
        im, T = paint(n, d, k); al = (.25 + .75 * T)[..., None]  # 透明度里存“天有没有被云挡住”，给星星和太阳用
        Image.fromarray((np.clip(np.concatenate([im, al], -1), 0, 1) * 255).astype('uint8'), 'RGBA').save(f'{o}/{n}.webp', quality=Q, alpha_quality=40, method=6, exact=True)
        Image.fromarray((np.concatenate([view(im, a, 12, 42) for a in ((-6, 60, 178) if len(sys.argv) > 5 else (-6,))], 1) * 255).astype('uint8')).save(f'{o}/view-{n}.jpg', quality=90)
