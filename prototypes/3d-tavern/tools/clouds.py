# 天空底图第一步：用体积渲染算出积雨云（光照、透光、远近），存成 npz，上色交给 paint.py
# 用法：python3 clouds.py <输出目录> [缩小倍数]
import sys, numpy as np
from math import *
from numba import njit, prange

W, H = 3072, 1024
KU, KV = 0.62, 7.0          # 画面往“西边”和“地平线”多分配一些像素
EL0 = -4.0                  # 最低画到地平线下 4 度
def az_of(u): return np.sinh((u * 2 - 1) * np.arcsinh(KU * pi)) / KU            # 0 = 正西，正 = 往南
def el_of(v): return np.radians(EL0) + (np.radians(90 - EL0)) * np.sinh(v * np.arcsinh(KV)) / KV   # v=0 在最下面
BASE, TOPH, HALF, VX = 1.25, 9.6, 46.0, 0.11   # 公里

rng = np.random.default_rng(1637)

def tile_noise(n=96):
    """可以无缝重复的“花椰菜”噪声：三层反相 Worley"""
    out = np.zeros((n, n, n), np.float32)
    for f, a in ((4, .58), (8, .28), (16, .14)): out += a * worley(n, f, rng.random((f, f, f, 3)).astype(np.float32))
    return ((out - out.min()) / (out.max() - out.min())).astype(np.float32)
@njit(parallel=True, fastmath=True)
def worley(n, f, pts):
    o = np.zeros((n, n, n), np.float32)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                x, y, z = i * f / n, j * f / n, k * f / n; a, b, c = int(x), int(y), int(z); m = 9.
                for p in range(-1, 2):
                    for q in range(-1, 2):
                        for r in range(-1, 2):
                            t = pts[(a + p) % f, (b + q) % f, (c + r) % f]
                            d = (a + p + t[0] - x) ** 2 + (b + q + t[1] - y) ** 2 + (c + r + t[2] - z) ** 2
                            if d < m: m = d
                o[i, j, k] = 1 - sqrt(m)
    return o

def towers():
    """一朵朵摆云：方位角（0=西，正=南）、距离、底部半径、高度"""
    T = [(-18, 18, 6.0, 6.9), (-27, 19, 5.0, 5.6), (-8, 30, 5.0, 4.4), (12, 27, 5.2, 5.6), (25, 18, 5.4, 6.3), (37, 20, 5.0, 4.4), (2, 41, 6, 2.8), (-44, 15, 3.8, 4.6), (52, 15, 3.6, 5.6),
         (68, 19, 4.6, 7.0), (88, 15, 4.0, 4.4), (108, 19, 5.4, 7.2), (132, 16, 4.4, 5.0), (156, 20, 5.0, 7.4), (-64, 19, 5.0, 7.2), (-88, 14, 4.0, 4.4), (-112, 19, 5.4, 7.4), (-138, 15, 4.2, 5.2), (-164, 21, 5.6, 6.4)]
    S = []
    def ball(c, r, lv):
        S.append((*c, r))
        if lv == 0: return
        for _ in range((9, 11)[lv - 1]):
            a, e = rng.random() * 2 * pi, asin(rng.uniform(-.1, 1)); q = r * rng.uniform(.34, .52); d = r * .84
            ball((c[0] + d * cos(e) * cos(a), c[1] + d * sin(e), c[2] + d * cos(e) * sin(a)), q, lv - 1)
    for az, di, R, h in T:
        a = radians(az); cx, cz = -cos(a) * di, sin(a) * di; n = 9
        for i in range(n):                       # 塔身：越往上越窄，微微歪
            u = i / (n - 1); r = R * .42 * (1 - .5 * u ** 1.5) * rng.uniform(.85, 1.15); sp = R * .8 * (1 - u) ** 1.1 + R * .1; t = rng.random() * 2 * pi
            ball((cx + cos(t) * sp + u * R * .18, BASE + .15 + u * max(.2, h - r * 1.1), cz + sin(t) * sp), r, 2)
        for i in range(5):                       # 周围的小云
            t = rng.random() * 2 * pi; q = R * rng.uniform(1.0, 1.7); ball((cx + cos(t) * q, BASE + .25, cz + sin(t) * q), R * rng.uniform(.10, .2), 2)
    for i in range(46):                          # 近处零散的小碎云
        t = rng.random() * 2 * pi; q = rng.uniform(7, 34); c = (-cos(t) * q, BASE + rng.uniform(.1, .5), sin(t) * q)
        for k in range(3): ball((c[0] + rng.normal() * .5, c[1] + rng.random() * .15, c[2] + rng.normal() * .5), rng.uniform(.16, .5), 1)
    return np.array(S, np.float32)

@njit(parallel=True, fastmath=True)
def voxel(S, nx, ny):
    g = np.full((nx, ny, nx), 4., np.float32)
    # 按 x 切片并行
    for i in prange(nx):
        x = -HALF + i * VX
        for s in range(len(S)):
            cx, cy, cz, r = S[s]; R = r + .9; dx = x - cx
            if abs(dx) > R: continue
            for j in range(max(0, int((cy - R - BASE + 1) / VX)), min(ny, int((cy + R - BASE + 1) / VX) + 2)):
                y = BASE - 1 + j * VX; dy = (y - cy) * 1.08
                for k in range(max(0, int((cz - R + HALF) / VX)), min(nx, int((cz + R + HALF) / VX) + 2)):
                    z = -HALF + k * VX; d = sqrt(dx * dx + dy * dy + (z - cz) ** 2) - r; o = g[i, j, k]
                    h = max(.14 - abs(d - o), 0.) / .14; g[i, j, k] = min(d, o) - h * h * .035
    return g

@njit(fastmath=True, inline='always')
def tri(g, x, y, z):
    i, j, k = int(x), int(y), int(z)
    if i < 0 or j < 0 or k < 0 or i >= g.shape[0] - 1 or j >= g.shape[1] - 1 or k >= g.shape[2] - 1: return 4.
    a, b, c = x - i, y - j, z - k
    return ((g[i, j, k] * (1 - a) + g[i + 1, j, k] * a) * (1 - b) + (g[i, j + 1, k] * (1 - a) + g[i + 1, j + 1, k] * a) * b) * (1 - c) + ((g[i, j, k + 1] * (1 - a) + g[i + 1, j, k + 1] * a) * (1 - b) + (g[i, j + 1, k + 1] * (1 - a) + g[i + 1, j + 1, k + 1] * a) * b) * c
@njit(fastmath=True, inline='always')
def ntri(N, x, y, z):
    n = N.shape[0]; x = (x % 1.) * n; y = (y % 1.) * n; z = (z % 1.) * n; i, j, k = int(x) % n, int(y) % n, int(z) % n; a, b, c = x - int(x), y - int(y), z - int(z); I, J, K = (i + 1) % n, (j + 1) % n, (k + 1) % n
    return ((N[i, j, k] * (1 - a) + N[I, j, k] * a) * (1 - b) + (N[i, J, k] * (1 - a) + N[I, J, k] * a) * b) * (1 - c) + ((N[i, j, K] * (1 - a) + N[I, j, K] * a) * (1 - b) + (N[i, J, K] * (1 - a) + N[I, J, K] * a) * b) * c
@njit(fastmath=True, inline='always')
def sdf(g, x, y, z): return max(tri(g, (x + HALF) / VX, (y - BASE + 1) / VX, (z + HALF) / VX), (BASE + .12 * sin(x * .9) * sin(z * 1.1 + x * .4) - y))
@njit(fastmath=True, inline='always')
def dens(g, N, x, y, z, fine):
    d = sdf(g, x, y, z)
    if d > .45: return 0., d
    n = ntri(N, x * .55, y * .6, z * .55) - .55
    d -= n * .62 * min(1., max(.4, (y - BASE) * 2.))
    if fine: d -= (ntri(N, x * 2.1 + .3, y * 2.1, z * 2.1) - .5) * .17
    return min(1., max(0., -d / .1)), d

@njit(parallel=True, fastmath=True)
def render(g, N, az, el, sx, sy, sz):
    h, w = len(el), len(az); T = np.ones((h, w), np.float32); L = np.zeros((h, w), np.float32); A = np.zeros((h, w), np.float32); D = np.zeros((h, w), np.float32)
    for j in prange(h):
        if el[j] < .002: continue
        ce, se = cos(el[j]), sin(el[j])
        for i in range(w):
            dx, dy, dz = -cos(az[i]) * ce, se, sin(az[i]) * ce
            t = (BASE - .05) / dy; t1 = min(TOPH / dy, 58.); tr = 1.; l = 0.; a = 0.; dd = 0.; first = 0.; n = 0
            while t < t1 and tr > .01 and n < 1500:
                n += 1; x, y, z = dx * t, dy * t, dz * t; q, d = dens(g, N, x, y, z, True)
                if q <= 0:
                    t += max(.028 + t * .0004, (d - .1) * .45); continue
                st = .05; s = 0.                                       # 往太阳方向看还隔着多厚的云
                p = .05
                for k in range(7):
                    q2, d2 = dens(g, N, x + sx * p, y + sy * p, z + sz * p, k < 3)
                    s += q2 * st * 1.5; p += st * 1.5; st *= 1.55
                li = .72 * exp(-s * 5.2) + .28 * exp(-s * 1.1)
                up = sdf(g, x, y + .55, z); am = min(1., max(0., .5 + up * .8)) * .65 + .35 * min(1., (y - BASE) / 3.)
                e = 1 - exp(-q * .05 * 13); l += tr * e * li; a += tr * e * am; dd += tr * e * t; tr *= 1 - e; t += .05
            T[j, i] = tr; k = 1 - tr
            if k > 1e-3: L[j, i] = l / k; A[j, i] = a / k; D[j, i] = dd / k
    return T, L, A, D

SUN = {'dusk': (-3, 7.5), 'day': (52, 38), 'night': (30, 40)}
if __name__ == '__main__':
    out = sys.argv[1]; k = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    N = tile_noise(); S = towers(); g = voxel(S, int(2 * HALF / VX) + 1, int((TOPH + 1) / VX) + 2); print('球', len(S), '体素', g.shape, flush=True)
    az = az_of((np.arange(W // k) + .5) / (W // k)); el = el_of(1 - (np.arange(H // k) + .5) / (H // k))
    for name, (a, e) in SUN.items():
        a, e = radians(a), radians(e); T, L, A, D = render(g, N, az, el, -cos(a) * cos(e), sin(e), sin(a) * cos(e)); np.savez_compressed(f'{out}/{name}{k}.npz', T=T, L=L, A=A, D=D); print(name, 'ok', flush=True)
