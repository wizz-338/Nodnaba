#!/usr/bin/env python3
"""《차별 종족의 불법 무기창고》: the game's pictures, made from the two pictures
the game was published with (assets/warehouse/source: bg.webp the hall,
atlas.webp 서진아's 15 drawings; both exactly as embedded in the page of
commit 1d26d74).

서진아: her drawings are never redrawn. The atlas is the 15 frames as drawn
(with the colour setting the page already gave them, saturate 1.45,
brightness 1.12, baked in because Safari has no canvas filter), set on one
anchor: the middle of her soles. The carrying frames are put together from
her own drawings (standing body, walking legs, the arm bent forward), and the
gloves over the box are her own gloves. The only new pixels are the closed
eyes: her own lashes moved down over her own skin.

The hall: cut out of bg.webp (wall, pillar, shelf, lamp and dock as painted);
the floor's grain is the painting's own floor with its large shades taken out
and its edges joined, so nothing repeats visibly.

  python3 scripts/warehouse-art.py
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets/warehouse/source')
OUT = os.path.join(ROOT, 'public/games/warehouse/assets')
for d in ('characters', 'environment', 'items'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
rng = np.random.default_rng(32)

def blur(a, s):
    """gaussian, edges held; a: h×w or h×w×c floats"""
    a = np.asarray(a, float); r = int(s * 3 + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1):
        n = a.shape[ax]; pad = [(0, 0)] * a.ndim; pad[ax] = (r, r)
        p = np.pad(a, pad, 'edge'); L = n + 2 * r; m = L + len(k) - 1
        sh = [1] * a.ndim; sh[ax] = -1
        f = np.fft.irfft(np.fft.rfft(p, m, axis=ax) * np.fft.rfft(k, m).reshape(sh), m, axis=ax)
        a = np.take(f, np.arange(2 * r, 2 * r + n), axis=ax)
    return a

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def save(arr, path, lossless=True, q=92):
    im = Image.fromarray(np.clip(np.round(arr), 0, 255).astype(np.uint8))
    im.save(os.path.join(OUT, path), 'WEBP', lossless=lossless, quality=q, method=6, exact=False)
    print(path, im.size, os.path.getsize(os.path.join(OUT, path)) // 1024, 'KB')

# ---- 서진아 -----------------------------------------------------------------
def look(rgb):
    """CSS saturate(1.45) brightness(1.12), as the page drew her"""
    s = 1.45
    M = np.array([[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]])
    return np.clip(np.clip(rgb @ M.T, 0, 255) * 1.12, 0, 255)

FR = [[(130, 9, 183), (317, 9, 185), (499, 9, 181), (681, 9, 185), (869, 10, 183)],
      [(130, 209, 381), (315, 209, 381), (498, 209, 379), (680, 209, 381), (867, 209, 379)],
      [(128, 405, 582), (313, 405, 582), (494, 405, 582), (679, 405, 582), (867, 405, 582)]]
CW, CH, AX, AY = 128, 192, 64, 184           # one cell, and her soles' middle in it
HEAD = [[-1.5, 0, -1.5, -.5, -.5], [0, 2, 0, 1, 1], [-1.5, -1.5, -.5, -2, 0]]   # the head's middle, measured
SOLE = [[0, 3, 0, 3, 0], [0, 2, -1, 2, -1], [0, 0, 0, 0, 0]]   # a foot put forward (to us) lands lower on the screen

def jina():
    a = np.array(Image.open(os.path.join(SRC, 'atlas.webp')).convert('RGBA')).astype(float)
    a[:, :, :3] = look(a[:, :, :3])
    cell = {}
    for r, row in enumerate(FR):
        for i, (u, t, b) in enumerate(row):
            c = np.zeros((CH, CW, 4)); al = a[t:b, u - 60:u + 60]
            solid = np.where((al[:, :, 3] > 100).any(1))[0]; foot = solid.max() + 1
            y0 = AY + SOLE[r][i] - foot; x0 = AX - 60 - int(round(HEAD[r][i]))
            c[y0:y0 + al.shape[0], x0:x0 + 120] = al
            cell[r, i] = c
    # carrying: standing body + walking legs (joined at the belt, under the box)
    BELT = {0: 121, 1: 119, 2: 118}
    X = np.arange(CW)[None, :] - AX; Y = np.arange(CH)[:, None]
    def part(c, m): d = c.copy(); d[:, :, 3] *= m; return d
    def over(a, b):
        A, B = a[:, :, 3:] / 255, b[:, :, 3:] / 255; o = A + B * (1 - A)
        rgb = np.where(o > 0, (a[:, :, :3] * A + b[:, :, :3] * B * (1 - A)) / np.maximum(o, 1e-6), 0)
        return np.concatenate([rgb, o * 255], 2)
    top0 = part(cell[0, 0], Y < BELT[0] + 1)
    arms0 = part(cell[0, 0], ((np.abs(X - 1) >= 20) & (Y >= 106) & (Y < 146)) | ((np.abs(X - 1) >= 14) & (Y >= 96) & (Y < 106)))
    # from behind: the arm drawn bent forward (frame 1, right), and its mirror
    half = part(cell[1, 1], (X >= 1) & (Y >= 93) & (Y < BELT[1] + 1))
    left = np.roll(half[:, ::-1], 2 * AX - CW + 2, 1)
    top1 = over(part(cell[1, 0], (Y < 93) | ((np.abs(X - 1) < 14) & (Y < 100))), over(half, left))
    # from the side: the body whose near arm is drawn bent forward (frame 4),
    # down to the hips, so no hanging hand is left
    arm2 = part(cell[2, 4], (X >= 6) & (X <= 34) & (Y >= 104) & (Y < 128))
    HIPS = [142, 121, 141, 121, 118]
    BACK = [(-18, 20), (-18, 21), (-19, 21), (-18, 24), (-14, 24)]
    for i in range(5):
        cell[3, i] = over(top0, part(cell[0, i], (Y >= BELT[0]) & ((Y >= 146) | ((X >= -20) & (X <= 22)))))
        lo, hi = BACK[i]
        cell[4, i] = over(top1, part(cell[1, i], (Y >= BELT[1]) & ((Y >= 146) | ((X >= lo) & (X <= hi)))))
        hip = part(cell[2, 4], (Y < HIPS[i] + 1) & ((Y < 128) | ((X >= -14) & (X <= 23))))
        cell[5, i] = over(hip, part(cell[2, i], (Y >= HIPS[i]) & ~((Y < (150 if i in (0, 2) else 144)) & (X <= -13)) & ~((Y < 128) & (X >= 17))))
    # the gloves' own layer, over the box: front, (behind: none), side
    cell[6, 0] = arms0; cell[6, 1] = arm2
    far = part(cell[2, 1], (X >= 20) & (Y >= 98) & (Y < 120)); cell[6, 2] = far   # the far hand, under the box
    # eyes closed: her lashes moved down, her own skin above them
    def close(c, eyes, at):
        d = c.copy(); skin = c[at[1] - 1:at[1] + 2, at[0] - 1:at[0] + 2, :3].mean((0, 1)); lash = np.array([44., 22., 26.])
        for (x0, x1, top, low) in eyes:
            m, hw = (x0 + x1) / 2, (x1 - x0) / 2
            for x in range(x0, x1 + 1):
                t = (x - m) / (hw + .5); lid = low - 4.5 + 2.4 * (1 - t * t)      # the lid's line, a soft bow
                for y in range(top, low + 1):
                    if abs(t) > .93 and y > top + 2: continue
                    v = (y - top) / (low - top); d[y, x, :3] = np.minimum(255, skin * np.array([1.02, .955 + .045 * v, .93 + .07 * v]))
                    k = max(0, 1 - abs(y - lid) / 1.35)
                    d[y, x, :3] = d[y, x, :3] * (1 - k) + lash * k
        return d
    cell[6, 3] = close(cell[0, 0], [(53, 66, 62, 72), (79, 91, 62, 72)], (72, 71))
    cell[6, 4] = close(cell[2, 0], [(80, 92, 59, 70)], (93, 72))
    # the hair's outer ends on a layer of their own: they swing a pixel behind her
    for r in range(3):
        for i in range(5):
            c = cell[r, i]; R, G_, B_ = c[:, :, 0], c[:, :, 1], c[:, :, 2]
            hair = (G_ > R * 1.02) & (G_ > B_ * 1.0) & (Y > 44) & (Y < 96)
            q = c.copy(); out = smooth(np.abs(X) * 1.0, 20, 32) if r != 1 else smooth(Y * 1.0, 58, 84) * np.ones(CW)
            if r == 2: out = smooth(-X * 1.0, 4, 22) * np.ones((CH, 1))
            q[:, :, 3] *= blur(hair.astype(float), .8) * out; cell[r + 7, i] = q
    A = np.zeros((10 * CH, 5 * CW, 4))
    for (r, i), c in cell.items(): A[r * CH:(r + 1) * CH, i * CW:(i + 1) * CW] = c
    save(A, 'characters/jina.webp')
    json.dump({'cell': [CW, CH], 'anchor': [AX, AY], 'rows': {'front': 0, 'back': 1, 'side': 2, 'carryFront': 3, 'carryBack': 4, 'carrySide': 5, 'hair': 7},
               'parts': {'glovesFront': [6, 0], 'gloveSide': [6, 1], 'gloveFar': [6, 2], 'blinkFront': [6, 3], 'blinkSide': [6, 4]},
               'belt': [121, 119, 118], 'scale': 0.75}, open(os.path.join(OUT, 'characters/jina.json'), 'w'), indent=1)
    return A

# ---- the hall ------------------------------------------------------------------
BASE = np.array([18., 60., 94.])

def hall():
    bg = np.array(Image.open(os.path.join(SRC, 'bg.webp')).convert('RGB')).astype(float)
    h, w = bg.shape[:2]; Y, X = np.mgrid[0:h, 0:w].astype(float)
    # -- the floor's grain, joined at its edges ------------------------------
    src = bg[560:930, 130:1540]
    res = src - blur(src, 14); g = res.mean(2)
    marks = blur((np.abs(g) > 9).astype(float), 5) > .02     # the small scratches: taken out, put back singly
    g = np.where(marks, 0, g); fill = np.roll(g, 217, 1); g = np.where(marks, fill, g)
    def join(a, n, ax):
        a = np.moveaxis(a, ax, 0); L = a.shape[0] - n; o = a[:L].copy(); t = (np.arange(n) + .5) / n
        o[:n] = a[:n] * np.sqrt(t)[:, None] + a[L:] * np.sqrt(1 - t)[:, None]
        return np.moveaxis(o, 0, ax)
    g = join(join(g, 50, 0), 130, 1); g = np.clip(g * 1.15, -14, 14)
    G = np.zeros(g.shape + (4,)); G[:, :, :3] = np.where(g[:, :, None] > 0, [120, 190, 225], [0, 8, 24]); G[:, :, 3] = np.abs(g) * np.where(g > 0, 2.0, 3.2)
    save(G, 'environment/grain.webp', False, 86)
    # the scratches themselves, as marks to scatter
    M = []
    for (x, y) in ((447, 506), (958, 470), (876, 588), (1408, 520), (184, 420), (240, 844), (1310, 862), (1160, 820), (540, 742), (1520, 662), (95, 612)):
        p = bg[y:y + 20, x:x + 40]; d = (p - blur(p, 9)).mean(2); d = np.clip(d - 3, 0, 60)
        q = np.zeros((20, 40, 4)); q[:, :, :3] = [150, 190, 205]; q[:, :, 3] = d * 5; M.append(q)
    save(np.concatenate(M, 1), 'environment/marks.webp')
    # -- the dock shut: the beam of daylight taken off the floor --------------
    low = blur(bg, 5)
    poly = Image.new('L', (w, h)); ImageDraw.Draw(poly).polygon([(236, 262), (474, 262), (560, 300), (720, 420), (800, 560), (790, 700), (260, 700), (190, 480), (205, 300)], fill=255)
    m = np.array(poly) > 0
    m &= ~((X > 470) & (Y < 276))
    # what the floor is without it: the shade left of the beam, row by row, and the
    # lamp's glow, taken from the lamp's other side
    row = low[:, 140:170].mean(1); sm = np.stack([np.interp(np.arange(h), [262, 300, 540, 600, 700, h - 1], [row[a - 8:a + 8, c].mean() for a in (285, 300, 540, 600, 700, h - 8)]) for c in range(3)], 1)
    row = np.where(np.arange(h)[:, None] > 262, sm, row)      # (the pillar's own shadow crosses there: not the beam's floor)
    amb = np.repeat(row[:, None], w, 1) + np.array([4., 5., 5.]) * smooth(X, 200, 640)[:, :, None]
    lamp = np.zeros_like(low); xm = np.clip(2 * 816 - X, 0, 1000).astype(int); lamp = np.maximum(low[Y.astype(int), xm] - amb, 0)
    lamp *= smooth(X, 470, 700)[:, :, None]
    T = np.minimum(amb + lamp, low)
    f = np.minimum(blur(m.astype(float), 16) * 1.25, 1)[:, :, None]
    fine = (bg - low); fine = np.clip(fine, -5, 5) * .6
    dark = (T + fine) * f + bg * (1 - f); dark = np.where((Y[:, :, None] < 262), bg, dark)
    dark = np.minimum(dark, bg); 
    light = bg - dark
    # -- the bay as a plate that melts into the floor ---------------------------
    a = 1 - smooth(Y, 560, 925)
    edge = np.minimum(smooth(X, 12, 250), 1 - smooth(X, 1430, 1660))
    a = np.where(Y > 470, a * edge, a)
    side = np.minimum(smooth(X, 0, 150), 1 - smooth(X, 1510, 1672))
    a = np.where((Y > 200) & (Y <= 470), np.maximum(side, 0) * (1 - 0) , a)
    k = smooth(Y, 380, 470); a = np.where((Y > 200) & (Y <= 470), side * (1 - k) + np.minimum(side, edge) * k, a)
    # the two pillars' own outlines stay whole
    pl = Image.new('L', (w, h)); d = ImageDraw.Draw(pl)
    d.polygon([(19, 0), (94, 0), (94, 346), (112, 348), (113, 440), (103, 477), (10, 477), (10, 400), (19, 345)], fill=255)
    d.polygon([(1653, 0), (1578, 0), (1578, 345), (1560, 348), (1560, 438), (1570, 474), (1661, 474), (1661, 400), (1653, 345)], fill=255)
    P = np.array(pl) / 255.
    wall = ((X >= 19) & (X < 1653)).astype(float)
    a = np.where(Y <= 200, wall, a); a = np.maximum(a, P)
    save(np.dstack([dark, a * 255]), 'environment/bay.webp', False, 95)
    x0, y0, x1, y1 = 180, 256, 820, 720
    L = light[y0:y1, x0:x1]; save(L, 'environment/daylight.webp', False, 90)
    # -- things that stand on the floor, cut out along their outline -----------
    def cut(x0, y0, x1, y1, polyg=None, keep=None):
        c = bg[y0:y1, x0:x1]; mk = np.zeros(c.shape[:2])
        if polyg:
            i = Image.new('L', (x1 - x0, y1 - y0)); ImageDraw.Draw(i).polygon([(px - x0, py - y0) for px, py in polyg], fill=255); mk = np.array(i) / 255.
        else:
            pink = (c[:, :, 0] > c[:, :, 2] * .92) & (c[:, :, 0] > 52); mk = pink.astype(float)
            z = np.pad(mk, 2)
            mk = np.max([np.roll(np.roll(z, i, 0), j, 1) for i in range(-2, 3) for j in range(-2, 3)], 0)[2:-2, 2:-2]
        return np.dstack([c, mk * 255])
    save(cut(1252, 232, 1392, 388), 'environment/shelf2.webp')
    save(cut(1034, 142, 1187, 310), 'environment/shelf1.webp')
    # a free pillar: the painted one, taller (its own shaft again), going up into the dark
    base = [(20, 0), (78, 0), (78, 352), (112, 349), (113, 440), (103, 477), (10, 477), (10, 402), (20, 350)]
    c1 = cut(8, 0, 116, 478, base)
    base2 = [(1652, 0), (1593, 0), (1593, 352), (1560, 348), (1560, 438), (1570, 474), (1662, 474), (1662, 400), (1652, 350)]
    c2 = cut(1556, 0, 1664, 478, base2)
    for n, c in ((1, c1), (2, c2)):
        up = 96; H2 = c.shape[0] + up
        o = np.zeros((H2, c.shape[1], 4)); o[up:] = c
        o[:up] = c[136:136 + up]                              # the plain shaft between two plates
        yy = np.arange(H2)[:, None, None]
        shade = smooth(yy, 0, 250); dk = np.array([7., 24., 44.])
        o[:, :, :3] = o[:, :, :3] * (.12 + .88 * shade) + dk * (.88 * (1 - shade))
        o[:, :, 3] *= smooth(yy[:, :, 0], 0, 120)
        save(o, f'environment/pillar{n}.webp')
    # -- the back wall: the painted wall's bays between two posts --------------
    H = 212
    post = bg[:H, 1315:1337].copy()
    # the wall alone: the lamp's red glow and the girder's plate are not its own
    wl = bg[:H].copy(); wl[:, 880:1040, 0] = np.minimum(wl[:, 880:1040, 0], wl[:, 880:1040, 1] * .30 + 1)
    ref = np.median(wl[:, 1240:1310], 1)
    k = (smooth(Y[:H], 150, 168) * (1 - smooth(X[:H], 960, 1036)))[:, :, None]; k[:, :880] = 0; k[:, 1040:] = 0
    wl = np.where(k > 0, np.minimum(wl, wl * (1 - k) + ref[:, None] * k + 2), wl)
    wl[44:66, 1446:1478] = wl[44:66, 1404:1436]
    A = wl[:, 886:1037].copy(); D = wl[:, 1315:1476].copy(); C = np.concatenate([post, bg[:H, 1183:1315]], 1)
    # an empty bay: the plain dark of the painting, with its rail
    E = A.copy(); E[88:158, 22:103] = np.concatenate([wl[88:158, 988:1036], wl[88:158, 990:1023]], 1)[:, :81]
    W = np.concatenate([A, D, E, C], 1)
    fade = (1 - smooth(np.arange(H), 178, H - 2))[:, None] * np.ones(W.shape[1])
    save(np.dstack([W, fade * 255]), 'environment/wall.webp', False, 95)
    tr = bg[:47, 927:1177].copy(); save(np.dstack([tr, np.full(tr.shape[:2], 255.)]), 'environment/truss.webp')
    widths = [A.shape[1], D.shape[1], E.shape[1], C.shape[1]]
    # -- the ground's shades over the whole hall (1/8 size): no line, no number --
    LX, RX, B, S = -3344, 5016, 5720, 8
    gw, gh = (RX - LX) // S, B // S; gy, gx = np.mgrid[0:gh, 0:gw].astype(float); wx = gx * S + LX + 4; wy = gy * S + 4
    def fbm(cells):
        out = np.zeros((gh, gw)); amp = 1
        for c in cells:
            n = rng.normal(size=(int(gh * S / c) + 4, int(gw * S / c) + 4))
            im = Image.fromarray(n.astype(np.float32)).resize((int(n.shape[1] * c / S), int(n.shape[0] * c / S)), Image.BICUBIC)
            oy, ox = int(c / S), int(c / S); out += np.array(im)[oy:oy + gh, ox:ox + gw] * amp; amp *= .62
        return out / out.std()
    n1, n2 = fbm([1500, 700, 330]), fbm([420, 190, 90])
    far = smooth(np.hypot((wx - 836) / 1.5, (wy - 500)), 500, 3000)
    lum = 1 - .30 * far + .035 * n1 + .018 * n2
    lum *= 1 - .20 * (1 - smooth(wy, 150, 420)) * (1 - np.exp(-((wx - 836) / 1000) ** 4))          # under the wall
    for e in (wx - LX, RX - wx, B - wy): lum *= .62 + .38 * smooth(e, 10, 330)
    for ax in (-1, 0, 1, 2):
        u = ax * 1672 + (60 if ax <= 0 else -60)
        for j in range(5):
            if j == 0 and ax in (0, 1): continue
            v = 460 + j * 1110
            lum *= 1 - .18 * np.exp(-(((wx - u - 14) / 130) ** 2 + ((wy - v + 8) / 62) ** 2))
            # the shadow it throws, long and soft, down to the right as painted
            t = ((wx - u) * .74 + (wy - v) * .67); s = -(wx - u) * .67 + (wy - v) * .74
            lum *= 1 - .20 * smooth(t, -10, 30) * (1 - smooth(t, 60, 330)) * np.exp(-(s / (40 + np.maximum(t, 0) * .12)) ** 2)
    hue = n2 * .8
    col = BASE[None, None] * lum[:, :, None] + np.dstack([hue * -.6, hue * .5, hue * 1.0])
    save(blur(col, 1), 'environment/ground.webp')
    json.dump({'wall': widths, 'daylight': [x0, y0], 'groundScale': S, 'pillar': {'1': [52, 96 + 470], '2': [56, 96 + 468]}, 'shelf1': [1034, 142], 'shelf2': [1252, 232]},
              open(os.path.join(OUT, 'environment/hall.json'), 'w'), indent=1)

# ---- the parcels: the page's own coral and teal boxes, with a top and sizes --
def parcels():
    INK = (16, 21, 38, 255)
    P = {'A': dict(front='#ec787e', side='#c95a72', top='#ffac8f', lite='#ffd0b4', tape='#fff0d6', tape2='#e8c9ae', mark='#854559'),
         'B': dict(front='#51b4c1', side='#36899f', top='#9ce5d6', lite='#d0fff0', tape='#fff0d6', tape2='#d9d8c0', mark='#1d5a70')}
    sizes = {'S': (17, 11, 4), 'M': (21, 13, 5), 'L': (28, 15, 6)}   # half pixels: width, front, top
    W, H = 72, 56; sheet = Image.new('RGBA', (W * 3, H * 2), (0, 0, 0, 0)); meta = {}
    for r, (c, p) in enumerate(P.items()):
        for i, (s, (w, f, t)) in enumerate(sizes.items()):
            im = Image.new('RGBA', (W // 2, H // 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            x0 = (W // 2 - w) // 2; y1 = H // 2 - 1; yf = y1 - f; yt = yf - t
            d.rectangle((x0, yt, x0 + w - 1, y1), fill=INK)
            d.rectangle((x0 + 1, yt + 1, x0 + w - 2, yf - 1), fill=p['top']); d.line((x0 + 1, yt + 1, x0 + w - 2, yt + 1), fill=p['lite'])
            d.rectangle((x0 + 1, yf, x0 + w - 2, y1 - 1), fill=p['front']); d.line((x0 + 1, yf, x0 + w - 2, yf), fill=p['lite'])
            d.line((x0 + w - 2, yf + 1, x0 + w - 2, y1 - 1), fill=p['side']); d.line((x0 + w - 3, yf + 1, x0 + w - 3, y1 - 1), fill=p['side'])
            d.line((x0 + 1, y1 - 1, x0 + w - 2, y1 - 1), fill=p['side'])
            m = x0 + w // 2 - 2
            d.rectangle((m, yt + 1, m + 3, yf - 1), fill=p['tape']); d.rectangle((m, yf, m + 3, yf + 4), fill=p['tape']); d.line((m, yf, m + 3, yf), fill=p['tape2']); d.point((m + 1, yf + 5), fill=p['tape']); d.point((m + 3, yf + 5), fill=p['tape'])
            # the label, with the mark its shelf carries too (a square / a triangle)
            lx, ly = x0 + 3, y1 - 7; d.rectangle((lx, ly, lx + 5, ly + 4), fill='#fff3d9')
            if c == 'A': d.rectangle((lx + 1, ly + 1, lx + 2, ly + 2), fill=p['mark'])
            else: d.line((lx + 1, ly + 2, lx + 3, ly + 2), fill=p['mark']); d.point((lx + 2, ly + 1), fill=p['mark'])
            d.line((lx + 4, ly + 1, lx + 4, ly + 3), fill='#b08f86'); d.line((lx + 1, ly + 4, lx + 3, ly + 4), fill='#cbb4a4')
            d.line((x0 + w - 7, y1 - 4, x0 + w - 5, y1 - 4), fill=p['mark'])
            im = im.resize((W, H), Image.NEAREST); sheet.paste(im, (i * W, r * H)); meta[c + s] = [i * W, r * H, w * 2, (f + t) * 2]
    save(np.array(sheet).astype(float), 'items/parcels.webp')
    json.dump({'cell': [W, H], 'box': meta}, open(os.path.join(OUT, 'items/parcels.json'), 'w'), indent=1)

if __name__ == '__main__':
    jina(); hall(); parcels()
