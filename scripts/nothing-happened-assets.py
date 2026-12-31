"""NOTHING HAPPENED - paints the TEMPORARY pixel art (all original, no outside images).

    python3 scripts/nothing-happened-assets.py

Writes src/nothing-happened/assets/temp/**.png. Final art never goes there: a file
with the same path in assets/ itself (e.g. assets/objects/bed.png) replaces the
temporary one. See src/nothing-happened/README.md. Needs numpy and Pillow.
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'nothing-happened', 'assets', 'temp')
VW, VH = 640, 360          # the logical screen (x3 = 1920x1080)
ROOM_W = 1200              # the bedroom's width
HOLE = (330, 34, 710, 228)  # the window's opening in the bedroom wall
LINE = (74, 55, 102)       # outlines: a dark violet, never black
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def save(im, key, colors=None):
    path = os.path.join(OUT, key + '.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)
    print(f'{key:34s} {im.size[0]}x{im.size[1]}  {os.path.getsize(path) // 1024} KB')


def bayer(w, h):
    return np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]


def ramp(t, stops, dither=1.0):
    """t (h, w) in 0..1 -> the palette's colours, ordered dither between neighbours."""
    cols = np.array([rgb(s) if isinstance(s, str) else s for s in stops], dtype=np.uint8)
    n = len(cols) - 1
    v = np.clip(t, 0, 1) * n
    i = np.floor(v + (bayer(t.shape[1], t.shape[0]) - 0.5) * dither + 0.5).astype(int)
    return cols[np.clip(i, 0, n)]


def smooth(stops, steps):
    """a longer palette, `steps` colours between the given ones"""
    cs = [rgb(s) for s in stops]
    out = []
    for k in range(steps):
        p = k / (steps - 1) * (len(cs) - 1)
        i = min(int(p), len(cs) - 2)
        out.append(mix(cs[i], cs[i + 1], p - i))
    return out


# ------------------------------------------------------------- sky and clouds
def sky(stops, w=VW, h=VH, sun=None):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    t = y / (h - 1)
    if sun:
        sx, sy, r = sun
        t = np.clip(t + 0.34 * np.exp(-(((x - sx) / (r * 2.2)) ** 2 + ((y - sy) / r) ** 2)), 0, 1)
    return Image.fromarray(ramp(t, smooth(stops, 26)))


def clouds(w, h, seed, banks, tones, light=(0.72, -0.5), flat=0.0):
    """Cumulus out of many balls, tileable in x. banks: (cx, base y, width, height)."""
    rnd = random.Random(seed)
    top = np.full((h, w), -1e9)
    lit = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    for cx, base, bw, bh in banks:
        balls = []
        for _ in range(int(26 + bw / 5)):
            u = rnd.uniform(-1, 1)
            dome = (1 - abs(u) ** 1.7)
            v = rnd.random() ** 0.7 * dome
            r = (0.10 + 0.17 * rnd.random()) * bh * (0.55 + 0.6 * dome)
            bx, by, r = cx + u * bw / 2, base - v * bh * 0.86, max(4, r)
            balls.append((bx, by, r, rnd.random()))
            for _ in range(7):                      # little puffs on its upper edge
                a = rnd.uniform(-math.pi * 1.05, 0.05)
                q = r * rnd.uniform(0.2, 0.42)
                balls.append((bx + math.cos(a) * r * 0.86, by + math.sin(a) * r * 0.86, max(3, q), rnd.random() * 1.6))
        for bx, by, r, z in balls:
            dx = (xx - bx + w / 2) % w - w / 2
            dy = yy - by
            d2 = dx * dx + dy * dy
            inside = (d2 < r * r) & (yy < base + 3 + 2 * np.sin(xx / 9.0 + seed))
            nz = np.sqrt(np.clip(r * r - d2, 0, None))
            z3 = nz + z * r * 0.5
            hit = inside & (z3 > top)
            top[hit] = z3[hit]
            ln = (dx * light[0] + dy * light[1]) / r * 0.30 + 0.32 + 0.10 * nz / r
            height = np.clip((base - yy) / max(bh, 1), 0, 1)
            lit[hit] = (ln + 0.46 * height)[hit]
    mask = top > -1e8
    im = ramp(np.clip(lit * (1 - flat) + flat * 0.6, 0, 1), tones, 0.9)
    out = np.dstack([im, np.where(mask, 255, 0).astype(np.uint8)])
    out[~mask] = 0
    return Image.fromarray(out, 'RGBA')


def city(w, h, seed, tones, window, horizon, warm=0.18):
    """Far apartment blocks and hills (tileable enough: the far left and right are hills)."""
    rnd = random.Random(seed)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for k, (amp, y0) in enumerate(((26, horizon - 18), (15, horizon + 4))):
        for x in range(w):
            a = 2 * math.pi * x / w
            y = y0 - amp * (0.5 + 0.3 * math.sin(a * 2 + seed + k) + 0.2 * math.sin(a * 5 + k * 2) + 0.05 * math.sin(a * 23))
            d.line((x, y, x, h), fill=rgb(tones[k]))
    for layer in range(2):
        x = 8 + layer * 14
        body = rgb(tones[2 + layer])
        while x < w - 34:
            bw = rnd.choice((16, 20, 24, 30))
            bh = rnd.randint(26, 62) - layer * 16
            top = horizon + 14 + layer * 12 - bh
            if rnd.random() < 0.8:
                d.rectangle((x, top, x + bw, h), fill=body)
                d.line((x + bw, top, x + bw, h), fill=mix(body, rgb(window), 0.55))
                d.rectangle((x + bw // 2 - 3, top - 3, x + bw // 2 + 2, top), fill=body)
                for wy in range(top + 5, h, 5):
                    for wx in range(x + 3, x + bw - 2, 4):
                        if rnd.random() < warm:
                            d.rectangle((wx, wy, wx + 1, wy + 1), fill=rgb(window))
                        else:
                            d.point((wx, wy), fill=mix(body, LINE, 0.18))
            x += bw + rnd.randint(1, 16)
    return im


# ------------------------------------------------------------- the bedroom
def box(d, x0, y0, x1, y1, fill, hi=None, lo=None, line=LINE):
    d.rectangle((x0, y0, x1, y1), fill=fill, outline=line)
    if hi:
        d.line((x0 + 1, y0 + 1, x1 - 1, y0 + 1), fill=hi)
        d.line((x1 - 1, y0 + 1, x1 - 1, y1 - 1), fill=hi)
    if lo:
        d.line((x0 + 1, y1 - 1, x1 - 1, y1 - 1), fill=lo)
        d.line((x0 + 1, y0 + 1, x0 + 1, y1 - 1), fill=lo)


def window_frame(d, hole, bars, rail, wood='#fbeef4', shade='#c9a9d6'):
    x0, y0, x1, y1 = hole
    w, s = rgb(wood), rgb(shade)
    for k, c in ((9, LINE), (8, w)):
        d.rectangle((x0 - k, y0 - k, x1 + k, y0 - 1), fill=c)
        d.rectangle((x0 - k, y0 - k, x0 - 1, y1 + k), fill=c)
        d.rectangle((x1 + 1, y0 - k, x1 + k, y1 + k), fill=c)
        d.rectangle((x0 - k, y1 + 1, x1 + k, y1 + k), fill=c)
    d.rectangle((x0 - 8, y0 - 8, x0 - 6, y1 + 8), fill=s)
    d.rectangle((x0 - 8, y0 - 8, x1 + 8, y0 - 6), fill=mix(w, s, 0.5))
    for bx in bars:
        d.rectangle((bx - 3, y0, bx + 3, y1), fill=w)
        d.line((bx - 3, y0, bx - 3, y1), fill=s)
        d.line((bx + 3, y0, bx + 3, y1), fill=LINE)
    d.rectangle((x0, rail - 2, x1, rail + 2), fill=w)
    d.line((x0, rail + 2, x1, rail + 2), fill=s)
    d.rectangle((x0 - 18, y1 + 8, x1 + 18, y1 + 15), fill=w, outline=LINE)
    d.line((x0 - 17, y1 + 14, x1 + 17, y1 + 14), fill=s)


def plant(d, x, y, seed, n=9, size=16, tones=('#5f8f9c', '#83b9a8', '#b7e0c0')):
    r = random.Random(seed)
    d.polygon([(x - 7, y - 10), (x + 7, y - 10), (x + 5, y), (x - 5, y)], fill=rgb('#e8a7b4'), outline=LINE)
    for _ in range(n):
        a = r.uniform(-1.25, 1.25)
        L = r.uniform(0.6, 1) * size
        tx, ty = x + math.sin(a) * L, y - 10 - math.cos(a) * L
        c = rgb(r.choice(tones))
        d.line((x, y - 10, tx, ty), fill=mix(c, LINE, 0.3))
        d.ellipse((tx - 3, ty - 4, tx + 3, ty + 3), fill=c)


def bedroom_wall():
    w, h, floor = ROOM_W, VH, 286
    y, x = np.mgrid[0:h, 0:w].astype(float)
    # lighter and pinker round the window, violet in the far corners
    cx, cy = (HOLE[0] + HOLE[2]) / 2, 170
    t = np.exp(-(((x - cx) / 420) ** 2 + ((y - cy) / 230) ** 2))
    wall = ramp(t, smooth(['#9c86c6', '#b59ad3', '#d0aedb', '#e8c2dd', '#f6d5df'], 13), 0.8)
    stripe = ((x.astype(int) // 12) % 2 == 0) & (y < floor)
    wall = np.where(stripe[..., None], (wall * 0.975).astype(np.uint8), wall)
    ty = (y - floor) / (h - floor)
    fl = ramp(np.clip(0.75 * t + 0.35 * ty, 0, 1), smooth(['#8d6a9c', '#b07fa4', '#d198a9', '#ecb9b4', '#f8d3c2'], 11), 0.8)
    a = np.where((y >= floor)[..., None], fl, wall)
    im = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    px = im.load()

    # floor boards
    rows = [floor + 8, floor + 18, floor + 31, floor + 47, floor + 65]
    prev = floor
    rnd = random.Random(4)
    for r in rows:
        for bx in range(w):
            if r < h:
                px[bx, r] = mix(px[bx, r][:3], LINE, 0.22) + (255,)
        for _ in range(9):
            jx = rnd.randrange(w)
            for jy in range(prev + 1, min(r, h)):
                px[jx, jy] = mix(px[jx, jy][:3], LINE, 0.22) + (255,)
        prev = r
    # skirting board
    d.rectangle((0, floor - 11, w, floor), fill=rgb('#f3dcec'))
    d.line((0, floor - 12, w, floor - 12), fill=rgb('#a288bf'))
    d.line((0, floor - 3, w, floor - 3), fill=rgb('#d3b3d8'))
    d.line((0, floor, w, floor), fill=LINE)

    # a rug under the window
    for k, c in enumerate(('#8a78bd', '#f7d9e6', '#b9a4e0', '#f7d9e6', '#c6b4ea')):
        d.ellipse((390 + k * 9, 300 + k * 3, 660 - k * 9, 350 - k * 3), fill=rgb(c))

    # over the bed: a shelf with books, a string of little lamps
    d.rectangle((60, 128, 236, 133), fill=rgb('#e9c5d6'), outline=LINE)
    bx = 68
    cols = ['#7f8fd8', '#f29fb8', '#a98ad4', '#ffd3b0', '#8fc7dd', '#d984b4', '#fbeef4']
    while bx < 172:
        bw, bh = rnd.randint(5, 10), rnd.randint(20, 32)
        d.rectangle((bx, 128 - bh, bx + bw, 128), fill=rgb(rnd.choice(cols)), outline=LINE)
        d.line((bx + 2, 128 - bh + 5, bx + bw - 2, 128 - bh + 5), fill=rgb('#fbeef4'))
        bx += bw + 1
    plant(d, 212, 127, 3, 11, 18)
    for k in range(0, 300, 2):
        yy = 52 + 26 * (1 - ((k % 100) / 50 - 1) ** 2)
        d.point((8 + k, yy), fill=rgb('#7a62a6'))
        if k % 20 == 10:
            d.ellipse((6 + k, yy, 10 + k, yy + 5), fill=rgb('#fff0c9'), outline=rgb('#f3b3a6'))

    # over the desk: pinned drawings
    for (sx, sy, sw, sh, tilt) in ((806, 128, 34, 42, 0), (846, 118, 44, 32, 1), (848, 156, 26, 30, 0), (896, 134, 30, 38, 1)):
        d.rectangle((sx, sy, sx + sw, sy + sh), fill=rgb('#fdf4ee'), outline=rgb('#a288bf'))
        d.rectangle((sx + sw // 2 - 3, sy - 2, sx + sw // 2 + 3, sy + 2), fill=rgb('#ffc2cf' if tilt else '#a9c9f2'))
        for k in range(5):
            y0 = sy + sh - 8 - k * 4
            d.arc((sx + 4 + k * 2, y0 - 6, sx + sw - 4 - k, y0 + 8), 200, 340, fill=rgb(('#8f83c4', '#d99ac2')[k % 2]))

    # kitchen corner by the fridge: a high cupboard
    box(d, 966, 86, 1064, 132, rgb('#f3dcec'), rgb('#ffffff'), rgb('#c9a9d6'))
    d.line((1015, 88, 1015, 130), fill=LINE)
    d.rectangle((1009, 118, 1011, 124), fill=rgb('#a288bf'))
    d.rectangle((1019, 118, 1021, 124), fill=rgb('#a288bf'))

    window_frame(d, HOLE, (457, 583), 96)
    # curtain rail
    d.rectangle((292, 18, 748, 20), fill=rgb('#e3b4c9'), outline=LINE)
    d.ellipse((286, 15, 294, 23), fill=rgb('#ffd9c2'), outline=LINE)
    d.ellipse((746, 15, 754, 23), fill=rgb('#ffd9c2'), outline=LINE)

    a = np.array(im)
    x0, y0, x1, y1 = HOLE
    hole = np.zeros((h, w), bool)
    hole[y0:y1 + 1, x0:x1 + 1] = True
    for b in (457, 583):
        hole[y0:y1 + 1, b - 3:b + 4] = False
    hole[94:99, x0:x1 + 1] = False
    a[hole] = 0
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    plant(d, 414, 236, 7, 10, 17)
    plant(d, 438, 236, 9, 7, 11, ('#7ab0b0', '#a5d6bd', '#d2efcf'))
    d.rectangle((636, 226, 648, 236), fill=rgb('#a9c9f2'), outline=LINE)
    return im


def curtain(w, h, seed, flip=False, tones=('#c79ad3', '#e3b2d6', '#f5cddd', '#fde6ea', '#fff6f4'), alpha=222):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    spread = 0.62 + 0.38 * (y / h) ** 0.8           # gathered at the top
    u = x / (w * spread)
    fold = 0.5 + 0.5 * np.sin(u * 2 * math.pi * 5 + 0.5 * np.sin(y / 46 + seed))
    im = ramp(0.15 + 0.62 * fold + 0.22 * u, list(tones), 0.9)
    mask = (u <= 1) & (y < h - 2 - 3 * fold)
    a = np.dstack([im, np.where(mask, alpha, 0).astype(np.uint8)])
    a[~mask] = 0
    im = Image.fromarray(a, 'RGBA')
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im


# ------------------------------------------------------------- furniture
def canvas(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def bed():
    im, d = canvas(212, 104)
    wood, lite, dark = rgb('#c98fae'), rgb('#ecb9c4'), rgb('#9b6f9e')
    box(d, 0, 12, 14, 100, wood, lite, dark)                       # headboard
    d.rectangle((2, 8, 12, 14), fill=lite, outline=LINE)
    box(d, 10, 76, 206, 92, wood, lite, dark)                      # frame
    box(d, 196, 62, 208, 100, wood, lite, dark)
    for lx in (18, 186):
        d.rectangle((lx, 92, lx + 7, 101), fill=dark, outline=LINE)
    d.rectangle((14, 58, 197, 77), fill=rgb('#fbeef4'), outline=LINE)   # mattress
    d.line((15, 74, 196, 74), fill=rgb('#d3b3d8'))
    d.rounded_rectangle((16, 38, 62, 60), 9, fill=rgb('#fff6f4'), outline=LINE)  # pillow
    d.arc((22, 44, 58, 66), 180, 320, fill=rgb('#dcbfe2'))
    # duvet, thrown back
    pts = [(54, 60), (62, 42), (84, 36), (112, 41), (140, 37), (172, 42), (195, 50), (199, 84), (184, 88), (160, 83), (132, 89), (104, 83), (78, 88), (60, 80)]
    d.polygon(pts, fill=rgb('#a9b4ee'), outline=LINE)
    d.polygon([(54, 60), (62, 42), (84, 36), (98, 39), (86, 62), (74, 84), (60, 80)], fill=rgb('#e9ddfb'), outline=LINE)
    for k, fx in enumerate((112, 136, 160, 182)):
        d.line((fx, 46, fx - 8 + k * 2, 82), fill=rgb('#8391d8'))
        d.line((fx + 2, 46, fx - 6 + k * 2, 80), fill=rgb('#c8d0fb'))
    for sx, sy in ((106, 56), (124, 70), (148, 52), (150, 74), (172, 62), (188, 72), (96, 74)):
        d.rectangle((sx, sy, sx + 2, sy + 2), fill=rgb('#fff0f5'))
    return im


def nightstand():
    im, d = canvas(48, 58)
    wood, lite, dark = rgb('#d79ab0'), rgb('#f6c9cd'), rgb('#a5769f')
    box(d, 2, 8, 45, 52, wood, lite, dark)
    d.rectangle((0, 4, 47, 9), fill=lite, outline=LINE)
    for y0 in (14, 33):
        box(d, 7, y0, 40, y0 + 14, mix(wood, lite, 0.45), lite, dark)
        d.rectangle((21, y0 + 6, 26, y0 + 8), fill=LINE)
    for lx in (4, 39):
        d.rectangle((lx, 52, lx + 4, 57), fill=dark, outline=LINE)
    return im


def phone_object():
    im, d = canvas(20, 16)
    d.polygon([(4, 14), (15, 14), (18, 2), (7, 2)], fill=rgb('#52407a'), outline=LINE)
    d.polygon([(6, 12), (14, 12), (16, 4), (8, 4)], fill=rgb('#bfe3ff'))
    d.line((8, 10, 13, 10), fill=rgb('#ffffff'))
    return im


def desk():
    im, d = canvas(158, 84)
    wood, lite, dark = rgb('#d79ab0'), rgb('#f9d3cf'), rgb('#a5769f')
    d.rectangle((0, 24, 157, 31), fill=lite, outline=LINE)
    d.line((1, 30, 156, 30), fill=dark)
    box(d, 106, 32, 152, 78, wood, lite, dark)
    for y0 in (36, 57):
        box(d, 110, y0, 148, y0 + 17, mix(wood, lite, 0.45), lite, dark)
        d.rectangle((126, y0 + 7, 132, y0 + 9), fill=LINE)
    for lx in (6, 145):
        d.rectangle((lx, 32 if lx < 50 else 78, lx + 6, 83), fill=dark, outline=LINE)
    # a lamp, a mug of pencils
    d.rectangle((132, 21, 148, 24), fill=rgb('#7f8fd8'), outline=LINE)
    d.line((140, 21, 145, 11, 136, 5), fill=LINE, width=2)
    d.polygon([(131, 1), (138, 5), (132, 16), (120, 10)], fill=rgb('#93a4e8'), outline=LINE)
    d.line((121, 11, 131, 16), fill=rgb('#fff0c9'), width=2)
    d.rectangle((14, 13, 24, 24), fill=rgb('#a9c9f2'), outline=LINE)
    for k, c in enumerate(('#f29fb8', '#ffd3b0', '#8f83c4')):
        d.line((16 + k * 3, 13, 14 + k * 4, 3 + k), fill=rgb(c), width=2)
    return im


def chair():
    im, d = canvas(50, 80)
    a, b, c = rgb('#8f83c4'), rgb('#b9aee6'), rgb('#6d5ca3')
    d.rounded_rectangle((6, 2, 42, 40), 6, fill=a, outline=LINE)
    d.rounded_rectangle((10, 6, 38, 34), 4, fill=b)
    d.line((12, 32, 37, 32), fill=a)
    d.rectangle((22, 40, 27, 48), fill=c, outline=LINE)
    d.rounded_rectangle((2, 46, 47, 56), 4, fill=b, outline=LINE)
    d.line((5, 54, 44, 54), fill=a)
    d.rectangle((22, 56, 27, 70), fill=c, outline=LINE)
    d.line((6, 76, 24, 70), fill=LINE, width=3)
    d.line((43, 76, 25, 70), fill=LINE, width=3)
    for wx in (4, 22, 41):
        d.ellipse((wx, 74, wx + 5, 79), fill=c, outline=LINE)
    return im


def sketchbook():
    im, d = canvas(44, 18)
    d.polygon([(2, 15), (8, 3), (22, 5), (21, 16)], fill=rgb('#fffaf4'), outline=LINE)
    d.polygon([(21, 16), (22, 5), (36, 3), (42, 15)], fill=rgb('#fdeef0'), outline=LINE)
    d.line((8, 12, 12, 7, 15, 11, 18, 8), fill=rgb('#8f83c4'))
    d.arc((25, 6, 35, 16), 190, 350, fill=rgb('#d99ac2'))
    d.line((30, 15, 41, 9), fill=rgb('#ff9f95'), width=2)
    return im


def clock():
    im, d = canvas(36, 36)      # the hands are drawn by the game
    d.ellipse((0, 0, 35, 35), fill=rgb('#e3b4c9'), outline=LINE)
    d.ellipse((3, 3, 32, 32), fill=rgb('#fffaf4'), outline=LINE)
    for k in range(12):
        a = k * math.pi / 6
        r = 12
        x, y = 17.5 + math.sin(a) * r, 17.5 - math.cos(a) * r
        d.point((round(x), round(y)), fill=LINE if k % 3 == 0 else rgb('#a288bf'))
    return im


def fridge():
    im, d = canvas(74, 142)
    body, lite, dark = rgb('#d9ecf7'), rgb('#ffffff'), rgb('#a9b4de')
    d.rounded_rectangle((1, 0, 72, 136), 6, fill=body, outline=LINE)
    d.rectangle((64, 5, 69, 132), fill=lite)
    d.rectangle((3, 6, 7, 132), fill=dark)
    d.line((1, 48, 72, 48), fill=LINE)
    d.line((2, 49, 71, 49), fill=dark)
    for y0, y1 in ((24, 42), (56, 84)):
        d.rectangle((10, y0, 13, y1), fill=rgb('#f3b9c8'), outline=LINE)
    for lx in (8, 58):
        d.rectangle((lx, 136, lx + 7, 141), fill=LINE)
    # mother's note, magnets, a photo
    d.rectangle((28, 60, 54, 84), fill=rgb('#fff0a8'), outline=rgb('#d9a978'))
    for k, ln in enumerate((18, 14, 17)):
        d.line((32, 67 + k * 5, 32 + ln, 67 + k * 5), fill=rgb('#a86f9a'))
    d.ellipse((38, 57, 43, 62), fill=rgb('#ff8fa8'), outline=LINE)
    d.rectangle((26, 14, 46, 30), fill=rgb('#fbeef4'), outline=LINE)
    d.rectangle((28, 16, 44, 26), fill=rgb('#a9c9f2'))
    d.polygon([(28, 26), (34, 20), (40, 26)], fill=rgb('#8fb9b4'))
    d.ellipse((52, 20, 57, 25), fill=rgb('#ffd3b0'), outline=LINE)
    return im


def door():
    im, d = canvas(92, 152)
    fr, wood, lite, dark = rgb('#f3dcec'), rgb('#b08fd0'), rgb('#cdb2e6'), rgb('#8468ad')
    box(d, 0, 0, 91, 146, fr, rgb('#ffffff'), rgb('#c9a9d6'))
    box(d, 9, 9, 82, 146, wood, lite, dark)
    for y0, y1 in ((18, 66), (76, 132)):
        box(d, 18, y0, 73, y1, mix(wood, dark, 0.25), dark, lite)
    d.rectangle((13, 76, 19, 92), fill=rgb('#fff0c9'), outline=LINE)
    d.rectangle((14, 82, 24, 85), fill=rgb('#ffd9a8'), outline=LINE)
    d.ellipse((43, 34, 48, 39), fill=rgb('#fff0c9'), outline=LINE)
    d.rectangle((0, 145, 91, 151), fill=rgb('#a5769f'), outline=LINE)
    return im


def foreground():
    """Layer 7: out-of-focus things close to the eye (moves faster than the room)."""
    w = 1400
    im = Image.new('RGBA', (w, VH), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for bx, seed, up in ((14, 1, 1), (1372, 6, 1)):
        r = random.Random(seed)
        for k in range(15):
            a = r.uniform(-1.1, 1.1)
            L = r.uniform(50, 130)
            tx, ty = bx + math.sin(a) * L * 0.8, VH + 6 - math.cos(a) * L
            c = rgb(r.choice(('#5b4a8c', '#6a57a0', '#7a66b2')))
            mx, my = (bx + tx) / 2 + 10 * math.cos(a), (VH + ty) / 2
            d.polygon([(bx, VH + 8), (mx - 7, my), (tx, ty), (mx + 7, my + 4)], fill=c + (255,))
            d.line((bx, VH + 8, mx, my, tx, ty), fill=mix(c, rgb('#d99ac2'), 0.4) + (255,))
    return im


# ------------------------------------------------------------- hair
# Hair for every person in this game, drawn around the face rather than as a
# ball the face sits in. All of it is in units of the face: F is the face's
# centre and R its height radius, the person faces right (the back of the head
# is on the left). hair_back() goes before the face, hair_front() after it.
# Parts: 'hair' (the mass), 'hairb' (strands, a shade darker), 'hairl' (a
# little shine). STYLES says what each style has; nothing here moves the face,
# the ears or the head.
HAIR_STYLES = ('part', 'messy', 'swept', 'crop', 'medium', 'fringe', 'soft', 'bun', 'ponytail', 'bob', 'long')


def _arc(F, R, a0, a1, r, n=10, ox=0.0, oy=0.0, ry=None):
    ry = r if ry is None else ry
    return [(F[0] + (ox + r * math.cos(math.radians(a0 + (a1 - a0) * i / n))) * R,
             F[1] + (oy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) * R) for i in range(n + 1)]


def _pts(F, R, pts):
    return [(F[0] + x * R, F[1] + y * R) for x, y in pts]


# the line where the hair meets the forehead, front (right) to back, per style:
# tips hang, valleys go up; the eye sits at about (0.53, 0)
FRINGE = {
    'part':     [(0.88, -0.46), (0.84, -0.5), (0.7, -0.3), (0.52, -0.56), (0.34, -0.4), (0.16, -0.66), (-0.1, -0.6), (-0.4, -0.5), (-0.62, -0.3), (-0.7, 0.0), (-0.84, -0.12)],
    'messy':    [(0.88, -0.46), (0.9, -0.46), (0.78, -0.22), (0.62, -0.48), (0.46, -0.26), (0.3, -0.52), (0.14, -0.34), (-0.04, -0.6), (-0.32, -0.5), (-0.6, -0.28), (-0.68, 0.04), (-0.84, -0.1)],
    'swept':    [(0.88, -0.46), (0.86, -0.42), (0.7, -0.2), (0.52, -0.42), (0.34, -0.24), (0.16, -0.46), (-0.06, -0.34), (-0.34, -0.48), (-0.6, -0.26), (-0.7, 0.04), (-0.84, -0.1)],
    'crop':     [(0.88, -0.46), (0.8, -0.58), (0.62, -0.46), (0.42, -0.62), (0.2, -0.54), (-0.06, -0.68), (-0.36, -0.56), (-0.6, -0.36), (-0.66, -0.14), (-0.82, -0.2)],
    'medium':   [(0.88, -0.46), (0.88, -0.4), (0.72, -0.16), (0.54, -0.44), (0.36, -0.22), (0.18, -0.46), (-0.04, -0.3), (-0.28, -0.44), (-0.5, -0.1), (-0.56, 0.42), (-0.78, 0.36)],
    'fringe':   [(0.88, -0.46), (0.82, -0.36), (0.7, -0.3), (0.54, -0.37), (0.38, -0.31), (0.2, -0.37), (0.02, -0.32), (-0.2, -0.38), (-0.5, -0.3), (-0.62, 0.02), (-0.82, -0.02)],
    'soft':     [(0.88, -0.46), (0.84, -0.6), (0.68, -0.44), (0.5, -0.62), (0.3, -0.5), (0.1, -0.68), (-0.16, -0.6), (-0.42, -0.5), (-0.62, -0.26), (-0.66, 0.02), (-0.82, -0.08)],
    'bun':      [(0.88, -0.46), (0.76, -0.64), (0.54, -0.6), (0.3, -0.7), (0.04, -0.68), (-0.26, -0.62), (-0.52, -0.46), (-0.64, -0.2), (-0.82, -0.24)],
    'ponytail': [(0.88, -0.46), (0.8, -0.6), (0.6, -0.48), (0.4, -0.64), (0.16, -0.58), (-0.1, -0.68), (-0.4, -0.56), (-0.62, -0.3), (-0.68, -0.06), (-0.84, -0.14)],
    'bob':      [(0.88, -0.46), (0.88, -0.42), (0.72, -0.2), (0.54, -0.46), (0.34, -0.26), (0.14, -0.5), (-0.1, -0.36), (-0.34, -0.3), (-0.42, 0.3), (-0.3, 0.74), (-0.6, 0.86), (-0.9, 0.7)],
    'long':     [(0.88, -0.46), (0.88, -0.44), (0.7, -0.22), (0.5, -0.48), (0.3, -0.3), (0.1, -0.52), (-0.12, -0.38), (-0.36, -0.3), (-0.44, 0.34), (-0.36, 0.9), (-0.6, 1.0), (-0.9, 0.8)],
}
# how far the hair stands off the skull (the volume) and how far down the back it goes
BACK = {'part': (1.07, 0.62), 'messy': (1.1, 0.66), 'swept': (1.08, 0.6), 'crop': (1.03, 0.5), 'medium': (1.09, 0.86),
        'fringe': (1.06, 0.6), 'soft': (1.07, 0.52), 'bun': (1.04, 0.5), 'ponytail': (1.04, 0.5), 'bob': (1.08, 0.92), 'long': (1.08, 0.96)}
HIDES_EAR = ('bob', 'long')


def hair_back(style, F, R, ell, poly, line=None):
    vol, down = BACK[style]
    # the crown: a little flatter than round, standing a little off the skull
    ell(F[0] - 0.32 * R, F[1] - 0.2 * R, vol * R, (vol - 0.03) * R, 'hair')
    # the back of the head down to the nape, in a few locks, not one curve
    if style in ('crop', 'part', 'swept', 'messy', 'fringe', 'soft', 'bun', 'ponytail'):
        tips = {'crop': [(-1.3, 0.1), (-1.22, 0.32), (-1.04, 0.5), (-0.86, 0.46)],
                'soft': [(-1.36, 0.04), (-1.3, 0.3), (-1.12, 0.52), (-0.88, 0.5)],
                'fringe': [(-1.38, 0.12), (-1.3, 0.42), (-1.1, 0.62), (-0.84, 0.56)],
                'messy': [(-1.42, 0.08), (-1.5, 0.36), (-1.24, 0.42), (-1.18, 0.66), (-0.84, 0.6)]}.get(style, [(-1.36, 0.1), (-1.32, 0.38), (-1.12, 0.6), (-0.86, 0.56)])
        poly(_pts(F, R, [(-1.32, -0.42)] + tips + [(-0.62, 0.3), (-0.62, -0.3)]), 'hair')
    elif style == 'medium':
        poly(_pts(F, R, [(-1.36, -0.4), (-1.44, 0.2), (-1.38, 0.62), (-1.22, 0.86), (-1.06, 0.74), (-0.92, 0.92), (-0.7, 0.76), (-0.56, 0.4), (-0.6, -0.3)]), 'hair')
    elif style in ('bob', 'long'):
        end = 0.98 if style == 'bob' else 2.3
        poly(_pts(F, R, [(-1.36, -0.46), (-1.46, 0.2), (-1.44, end - 0.2), (-1.3, end), (-1.08, end - 0.08), (-0.86, end + 0.02), (-0.64, end - 0.14), (-0.5, 0.4), (-0.6, -0.3)]), 'hair')
    if style == 'bun':                                       # a low bun at the back
        ell(F[0] - 1.3 * R, F[1] + 0.2 * R, 0.38 * R, 0.36 * R, 'hair')
    if style == 'ponytail':                                  # tied at the back, the tail down to the shoulder
        poly(_pts(F, R, [(-1.2, -0.1), (-1.5, 0.3), (-1.62, 0.9), (-1.5, 1.5), (-1.32, 1.2), (-1.3, 0.7), (-1.0, 0.2)]), 'hair')
    # the top, broken into a few locks so the outline is not a perfect dome
    for a, rr, sz in ((-150, 1.02, 0.32), (-118, 1.06, 0.3), (-84, 1.04 if style != 'messy' else 1.12, 0.28)):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        ell(F[0] + (-0.32 + ca * (vol - 0.24) * rr) * R, F[1] + (-0.2 + sa * (vol - 0.27) * rr) * R, sz * R, sz * 0.9 * R, 'hair')


def hair_front(style, F, R, ell, poly, line, grey=False, side=False):
    vol = BACK[style][0]
    if side:                                                 # hair over the side of the face down to the jaw (the ear shows through)
        poly(_pts(F, R, [(-0.44, -0.66), (-0.3, -0.16), (-0.36, 0.3), (-0.5, 0.16), (-0.58, 0.62), (-0.74, 0.4), (-0.96, 0.52), (-1.04, -0.3)]), 'hair')
    top = _arc(F, R, -178, -22, vol + 0.02, 14, ox=-0.32, oy=-0.2, ry=vol - 0.01)   # back to front, over the head
    poly(top + _pts(F, R, FRINGE[style]), 'hair')
    if style == 'ponytail':                                  # the tie
        ell(F[0] - 1.14 * R, F[1] - 0.04 * R, 0.13 * R, 0.13 * R, 'hairb')
    if not line:
        return
    # strands: a few strokes from the parting down to the tips; a little shine on the crown
    strokes = {
        'part':   [[(-0.1, -1.18), (0.3, -0.92), (0.56, -0.62)], [(-0.3, -1.1), (-0.72, -0.74), (-0.98, -0.3)], [(0.2, -1.1), (0.78, -0.82)]],
        'messy':  [[(-0.06, -1.2), (0.28, -0.88), (0.42, -0.6)], [(-0.36, -1.12), (-0.78, -0.78), (-1.04, -0.32)], [(0.24, -1.12), (0.74, -0.78)], [(-1.06, 0.0), (-1.18, 0.4)]],
        'swept':  [[(-0.2, -1.16), (0.24, -0.86), (0.4, -0.56)], [(0.14, -1.12), (0.66, -0.8), (0.8, -0.56)], [(-0.4, -1.08), (-0.86, -0.66)]],
        'crop':   [[(-0.2, -1.1), (0.2, -0.84)], [(-0.5, -1.0), (-0.96, -0.5)], [(0.2, -1.04), (0.62, -0.74)]],
        'medium': [[(-0.1, -1.16), (0.3, -0.84), (0.5, -0.5)], [(-0.4, -1.1), (-0.9, -0.66), (-1.14, -0.1)], [(-1.02, 0.1), (-1.08, 0.66)], [(0.22, -1.1), (0.76, -0.7)]],
        'fringe': [[(0.0, -1.12), (0.18, -0.6)], [(0.34, -1.04), (0.58, -0.56)], [(-0.34, -1.08), (-0.84, -0.6)]],
        'soft':   [[(-0.2, -1.08), (0.16, -0.82)], [(-0.56, -0.98), (-0.98, -0.6)], [(0.26, -1.0), (0.64, -0.76)], [(-1.06, -0.12), (-1.14, 0.3)]],
        'bun':    [[(-0.06, -1.06), (-0.6, -0.86), (-1.04, -0.5)], [(0.3, -0.98), (-0.2, -0.86)], [(-1.26, 0.12), (-1.36, 0.3)]],
        'ponytail': [[(0.04, -1.08), (-0.5, -0.9), (-1.0, -0.5)], [(0.4, -0.98), (-0.1, -0.84)], [(-1.4, 0.5), (-1.48, 1.1)]],
        'bob':    [[(-0.1, -1.16), (0.3, -0.86), (0.5, -0.52)], [(-0.5, -1.06), (-1.0, -0.6), (-1.16, 0.1)], [(-1.1, 0.3), (-1.0, 0.8)], [(0.24, -1.1), (0.76, -0.7)]],
        'long':   [[(-0.1, -1.16), (0.3, -0.86), (0.5, -0.52)], [(-0.5, -1.06), (-1.0, -0.6), (-1.18, 0.2)], [(-1.14, 0.5), (-1.1, 1.6)], [(-0.84, 0.6), (-0.86, 1.7)]],
    }[style]
    if grey:                                                 # black with grey through it: more, finer strands
        strokes = strokes + [[(-0.7, -0.96), (-1.12, -0.36)], [(0.0, -1.14), (0.44, -0.76)], [(-1.2, 0.0), (-1.1, 0.36)]]
    for st in strokes:
        line(_pts(F, R, st), 'hairb')
    shine = {'crop': [(-0.46, -1.08), (-0.14, -1.14)], 'bun': [(-0.5, -1.04), (-0.2, -1.1)], 'ponytail': [(-0.5, -1.04), (-0.2, -1.1)]}.get(style, [(-0.52, -1.14), (-0.2, -1.2)])
    line(_pts(F, R, shine), 'hairl')


# ------------------------------------------------------------- the person
SK = {'skin': ('#f3c3b4', '#ffe0d0', '#cf97a4'), 'hair': ('#43365c', '#6a5a88', '#2f2544'),
      'top': ('#f4dfe4', '#fff8f4', '#c9a6cb'), 'pants': ('#7382c6', '#98a8e6', '#5762a4'),
      'arm': ('#ead0da', '#fff8f4', '#c9a6cb'), 'topb': ('#d6b7d2', '#ecd2e0', '#ad8cbb'), 'pantsb': ('#5a66a8', '#6f7dc2', '#474f8a'),
      'sock': ('#fff3ee', '#ffffff', '#cbb2d4'), 'skinb': ('#d9a0a6', '#efb9b2', '#b98099'),
      'hairb': ('#2f2544', '#2f2544', '#241c36'), 'hairl': ('#7a6a98', '#7a6a98', '#6a5a88')}
KEYS = list(SK)
S = 8
FW, FH = 48, 96


def limb(d, x0, y0, x1, y1, w0, w1, k):
    a = math.atan2(y1 - y0, x1 - x0) + math.pi / 2
    c, s = math.cos(a), math.sin(a)
    p = [(x0 + c * w0, y0 + s * w0), (x1 + c * w1, y1 + s * w1), (x1 - c * w1, y1 - s * w1), (x0 - c * w0, y0 - s * w0)]
    d.polygon([(a_ * S, b * S) for a_, b in p], fill=k)
    for x, y, r in ((x0, y0, w0), (x1, y1, w1)):
        d.ellipse(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), fill=k)


def person(pose, p):
    """One frame, facing right. pose: idle (p = breath), walk (p = the step), sit."""
    ids = Image.new('L', (FW * S, FH * S), 0)
    d = ImageDraw.Draw(ids)
    K = {k: i + 1 for i, k in enumerate(KEYS)}

    def ell(cx, cy, rx, ry, k):
        d.ellipse(((cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S), fill=K[k])

    def poly(pts, k):
        d.polygon([(x * S, y * S) for x, y in pts], fill=K[k])

    walk = pose == 'walk'
    sit = pose == 'sit'
    bob = abs(math.sin(p)) * -1.6 + 0.8 if walk else 0
    br = 0.7 * (0.5 - 0.5 * math.cos(p)) if not walk else 0
    hx, hy = 23, 58 + bob + (8 if sit else 0)
    lean = 1.4 if walk else 0

    def leg(ph, back):
        k, sk = ('pantsb', 'sock') if back else ('pants', 'sock')
        ox = -1.5 if back else 1.5
        if sit:
            knee = (hx + 15 + ox, hy + 2)
            foot = (hx + 16 + ox, 91)
        elif walk:
            th = math.sin(ph) * 0.47
            kn = max(0.0, math.cos(ph)) * 0.85 + 0.08
            knee = (hx + ox * 0.5 + math.sin(th) * 17, hy + math.cos(th) * 17)
            foot = (knee[0] + math.sin(th - kn) * 17, min(91.5, knee[1] + math.cos(th - kn) * 17))
        else:
            knee = (hx + ox * 1.6 + 0.6, hy + 17)
            foot = (hx + ox * 1.9, 91.5)
        limb(d, hx + ox * 0.7, hy, *knee, 5.0, 4.3, K[k])
        limb(d, *knee, foot[0], foot[1] - 3, 4.3, 3.6, K[k])
        poly([(foot[0] - 3.4, foot[1] - 2.5), (foot[0] + 2.5, foot[1] - 2.5), (foot[0] + 6.6, foot[1] + 0.6), (foot[0] + 6.4, foot[1] + 2.6), (foot[0] - 3.6, foot[1] + 2.6)], sk)

    sx, sy = hx + lean, hy - 25 - br

    def arm(ph, back):
        k, sk = ('topb', 'skinb') if back else ('arm', 'skin')
        ox = 3 if back else -2.5
        if sit:
            el = (sx + ox + 3, sy + 14)
            ha = (sx + 12 + ox, sy + 22)
        else:
            sw = math.sin(ph) * 0.5 if walk else 0.05
            el = (sx + ox + math.sin(sw) * 12, sy + 2 + math.cos(sw) * 12)
            ha = (el[0] + math.sin(sw + 0.28) * 11, el[1] + math.cos(sw + 0.28) * 11)
        ell(ha[0] + 0.4, ha[1] + 1.4, 2.5, 2.8, sk)
        limb(d, sx + ox, sy + 3, *el, 4.0, 3.9, K[k])
        limb(d, *el, *ha, 3.9, 3.4, K[k])

    arm(p, True)
    leg(p + math.pi, True)
    leg(p, False)
    # loose jumper
    poly([(sx - 7, sy + 1), (sx - 3, sy - 3), (sx + 5, sy - 3), (sx + 8, sy + 2), (hx + 9.5, hy + 1), (hx + 8.5, hy + 4), (hx - 8.5, hy + 4), (hx - 9.5, hy)], 'top')
    # neck, head, and her own hair: black, parted, a little untidy at the front
    nx, ny = sx + 1.5, sy - 15 - br * 0.3 + (1.5 if sit else 0)
    limb(d, sx + 1, sy - 1, nx, ny + 6, 3, 3, K['skinb'])
    F, R = (nx + 1.6, ny + 1.8), 9.4

    def line(pts, k):
        d.line([(x * S, y * S) for x, y in pts], fill=K[k], width=S)
    hair_back('messy', F, R, ell, poly)
    ell(nx + 1.6, ny + 1.8, 9.2, 9.4, 'skin')
    hair_front('messy', F, R, ell, poly, line, side=True)
    ell(nx - 2.2, ny + 3.4, 1.8, 2.6, 'skinb')
    arm(p + math.pi, False)

    a = np.array(ids)[S // 2::S, S // 2::S]
    pal = np.array([[rgb(c) for c in SK[k]] for k in KEYS], dtype=np.uint8)
    out = np.zeros((FH, FW, 4), np.uint8)
    pad = np.pad(a, 3)

    def at(dx, dy):
        return pad[3 + dy:3 + dy + FH, 3 + dx:3 + dx + FW]

    tone = np.zeros_like(a)
    tone[(at(-1, 0) != a) | (at(-2, 1) == 0)] = 2
    tone[(a == K['arm']) & (at(1, 0) == K['top'])] = 2
    tone[(at(1, 0) == 0) | (at(1, -1) == 0) | (at(0, -1) == 0)] = 1
    m = a > 0
    out[m, :3] = pal[a[m] - 1, tone[m]]
    out[m, 3] = 255
    edge = ~m & ((at(1, 0) > 0) | (at(-1, 0) > 0) | (at(0, 1) > 0) | (at(0, -1) > 0))
    out[edge] = LINE + (255,)
    im = Image.fromarray(out, 'RGBA')
    q = ImageDraw.Draw(im)
    ex, ey = int(round(nx + 7)), int(round(ny + 3))
    if pose == 'idle-blink':
        q.line((ex - 1, ey + 1, ex + 1, ey + 1), fill=rgb('#3b2d57'))
    else:
        q.rectangle((ex, ey - 1, ex + 1, ey + 1), fill=rgb('#3b2d57'))
        q.point((ex, ey - 1), fill=rgb('#8f83c4'))
    q.line((ex - 2, ey + 4, ex - 1, ey + 4), fill=rgb('#ff9fae'))
    q.line((ex + 1, ey + 5, ex + 2, ey + 5), fill=rgb('#b5708a'))
    return im


def person_sheet():
    """8 columns x 3 rows: idle (6 frames), walk (8), sitting on the bed (2)."""
    sheet = Image.new('RGBA', (FW * 8, FH * 3), (0, 0, 0, 0))
    for i in range(6):
        sheet.paste(person('idle-blink' if i == 5 else 'idle', i / 6 * 2 * math.pi), (FW * i, 0))
    for i in range(8):
        sheet.paste(person('walk', i / 8 * 2 * math.pi), (FW * i, FH))
    for i in range(2):
        sheet.paste(person('sit', i * math.pi), (FW * i, FH * 2))
    return sheet


# ------------------------------------------------------------- the title
T_HOLE = (262, 30, 604, 268)


def title_room():
    y, x = np.mgrid[0:VH, 0:VW].astype(float)
    cx, cy = 433, 160
    t = np.exp(-(((x - cx) / 250) ** 2 + ((y - cy) / 200) ** 2))
    wall = ramp(t, smooth(['#3f3470', '#574587', '#7c5a9f', '#a873ae', '#cf8fb4'], 13), 0.8)
    fl = ramp(np.clip(t * 1.3 - (y - 300) / 160, 0, 1), smooth(['#3a2f66', '#5d4585', '#8f5f9b', '#c98aa6'], 9), 0.8)
    im = Image.fromarray(np.where((y > 312)[..., None], fl, wall).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 302, VW, 312), fill=rgb('#7d5f9f'))
    d.line((0, 302, VW, 302), fill=rgb('#b98bb8'))
    d.line((0, 312, VW, 312), fill=rgb('#3b2d57'))
    window_frame(d, T_HOLE, (376, 490), 104, '#e9c0d2', '#9c6fae')
    a = np.array(im)
    hole = np.zeros((VH, VW), bool)
    x0, y0, x1, y1 = T_HOLE
    hole[y0:y1 + 1, x0:x1 + 1] = True
    for b in (376, 490):
        hole[y0:y1 + 1, b - 3:b + 4] = False
    hole[102:107, x0:x1 + 1] = False
    a[hole] = 0
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    plant(d, 526, 276, 5, 12, 20, ('#4f5f92', '#6b7fae', '#8f8fc4'))
    d.rectangle((404, 268, 424, 276), fill=rgb('#8f83c4'), outline=LINE)
    d.rectangle((406, 263, 421, 268), fill=rgb('#f29fb8'), outline=LINE)
    return im


# ------------------------------------------------------------- DEV 0.0.2: things seen close up (240x150)
IW, IH = 240, 150


def cloth(a='#cfa9cf', b='#f0cdd8', lx=170):
    """the soft table everything is laid on"""
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    t = np.exp(-(((x - lx) / 150) ** 2 + ((y - 40) / 110) ** 2))
    return Image.fromarray(ramp(t, smooth([a, b, '#fbe3dc'], 9), 0.9)).convert('RGBA')


def shadow(im, box_, r=3, a=70):
    s = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(s).rectangle([box_[0] + r, box_[1] + r, box_[2] + r, box_[3] + r], fill=LINE + (a,))
    im.alpha_composite(s)


def paper(im, x0, y0, x1, y1, tone='#fff8ea', edge='#d9b9a8', lines=0, seed=1):
    shadow(im, (x0, y0, x1, y1))
    d = ImageDraw.Draw(im)
    d.rectangle((x0, y0, x1, y1), fill=rgb(tone), outline=rgb(edge))
    r = random.Random(seed)
    for _ in range(int((x1 - x0) * (y1 - y0) / 130)):
        d.point((r.randint(x0 + 1, x1 - 1), r.randint(y0 + 1, y1 - 1)), fill=mix(rgb(tone), rgb(edge), 0.35))
    if lines:
        for y in range(y0 + 16, y1 - 6, lines):
            d.line((x0 + 8, y, x1 - 8, y), fill=mix(rgb(tone), rgb('#a99ad8'), 0.35))
    return d


def key_icon(teeth, body, lite, dark, big=False):
    im, d = canvas(48, 48)
    c, l, k = rgb(body), rgb(lite), rgb(dark)
    d.ellipse((5, 14, 23, 32), fill=c, outline=LINE)
    d.ellipse((10, 19, 18, 27), fill=(0, 0, 0, 0), outline=LINE)
    d.arc((7, 16, 21, 30), 200, 320, fill=l)
    d.rectangle((23, 21, 43, 25), fill=c, outline=LINE)
    d.line((24, 22, 42, 22), fill=l)
    for x, h in teeth:
        d.rectangle((x, 25, x + 3, 25 + h), fill=c, outline=LINE)
    if big:
        d.line((14, 32, 14, 41), fill=rgb('#f29fb8'), width=2)
        d.ellipse((9, 38, 19, 46), fill=rgb('#a9b4ee'), outline=LINE)
    return im


def family(w, h):
    """a parent and a small child on a hill at evening, seen from behind"""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    im = Image.fromarray(ramp(y / h, smooth(['#b9a4e0', '#f2b8cf', '#ffd9b8'], 12), 0.9)).convert('RGBA')
    d = ImageDraw.Draw(im)
    d.ellipse((w * 0.62, h * 0.34, w * 0.62 + h * 0.2, h * 0.54), fill=rgb('#fff3c9'))
    for i in range(w):
        yy = h * 0.72 - math.sin(i / w * 2.6) * h * 0.1
        d.line((i, yy, i, h), fill=rgb('#8f9fc0'))
        d.line((i, yy, i, yy + 1), fill=rgb('#c3cfe0'))

    def body(cx, base, s, top, hair):
        d.rectangle((cx - 4 * s, base - 11 * s, cx + 4 * s, base), fill=rgb('#5b6ba8'))
        d.line((cx, base - 7 * s, cx, base), fill=rgb('#474f8a'))
        d.rounded_rectangle((cx - 6 * s, base - 27 * s, cx + 6 * s, base - 10 * s), 3, fill=rgb(top), outline=LINE)
        d.ellipse((cx - 6 * s, base - 40 * s, cx + 6 * s, base - 27 * s), fill=rgb(hair), outline=LINE)
    b = h * 0.88
    body(w * 0.36, b, h / 62, '#fbe3dc', '#6b4a70')
    body(w * 0.54, b + 1, h / 110, '#a9b4ee', '#51406f')
    d.line((w * 0.36 + 6 * h / 62, b - 20 * h / 62, w * 0.54 - 5 * h / 110, b - 18 * h / 110), fill=rgb('#f3c3b4'), width=2)
    return im


def crayon(w, h, seed=5):
    """a child's drawing: a house, a hill, two people, a too-big sun"""
    im = Image.new('RGBA', (w, h), rgb('#fffaf0') + (255,))
    d = ImageDraw.Draw(im)
    r = random.Random(seed)

    def scribble(x0, y0, x1, y1, col, step=2):
        for yy in np.arange(y0, y1, step):
            d.line((x0 + r.randint(-1, 2), yy + r.randint(-1, 1), x1 + r.randint(-2, 1), yy + r.randint(-1, 1)), fill=rgb(col))
    scribble(3, 4, w - 4, h * 0.34, '#bcd6f7', 3)
    d.ellipse((w - 36, 6, w - 12, 30), outline=rgb('#ff9f95'), fill=rgb('#ffd98a'))
    for a in range(0, 360, 40):
        c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
        d.line((w - 24 + c * 15, 18 + s_ * 15, w - 24 + c * 20, 18 + s_ * 20), fill=rgb('#ffb36b'), width=2)
    scribble(3, h * 0.74, w - 4, h - 4, '#9fd0a4', 2)
    x, y = w * 0.13, h * 0.42
    d.rectangle((x, y, x + w * 0.25, h * 0.78), outline=rgb('#d984b4'), width=2)
    d.polygon([(x - 4, y), (x + w * 0.125, y - h * 0.18), (x + w * 0.25 + 4, y)], outline=rgb('#e2687f'), fill=rgb('#ffc2cf'))
    d.rectangle((x + w * 0.09, h * 0.6, x + w * 0.16, h * 0.78), outline=rgb('#8f7fd0'), width=2)
    for cx, s, col in ((w * 0.55, 1.0, '#e2687f'), (w * 0.67, 0.66, '#6d82d6')):
        by = h * 0.86
        d.ellipse((cx - 6 * s, by - 34 * s, cx + 6 * s, by - 22 * s), outline=LINE, width=1)
        d.polygon([(cx, by - 22 * s), (cx - 8 * s, by - 6 * s), (cx + 8 * s, by - 6 * s)], outline=rgb(col), fill=mix(rgb(col), (255, 255, 255), 0.45))
        d.line((cx - 3 * s, by - 6 * s, cx - 3 * s, by), fill=LINE)
        d.line((cx + 3 * s, by - 6 * s, cx + 3 * s, by), fill=LINE)
        d.arc((cx - 3 * s, by - 31 * s, cx + 3 * s, by - 25 * s), 20, 160, fill=rgb('#e2687f'))
    d.line((w * 0.55 + 7, h * 0.86 - 14, w * 0.67 - 5, h * 0.86 - 10), fill=LINE)
    return im


def closeups(thumbs):
    I = 'inspect/'
    wood, lite, dark = rgb('#d79ab0'), rgb('#f9d3cf'), rgb('#a5769f')
    # the desk: its top, and the drawer's front below
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    im = Image.fromarray(ramp(np.clip(1.05 - np.hypot(x - 175, y - 10) / 230, 0, 1), smooth(['#b98099', '#e0a5b2', '#f9d3cf'], 9), 0.9)).convert('RGBA')
    d = ImageDraw.Draw(im)
    r = random.Random(3)
    for _ in range(26):
        yy, x0 = r.randint(3, 92), r.randint(0, 200)
        d.line((x0, yy, x0 + r.randint(14, 50), yy), fill=rgb('#cf92a8'))
    d.rectangle((0, 97, IW, 103), fill=lite, outline=LINE)
    d.rectangle((0, 104, IW, IH), fill=dark)
    box(d, 24, 108, 215, 146, mix(wood, lite, 0.35), lite, dark)
    d.rounded_rectangle((104, 124, 136, 132), 3, fill=rgb('#ffd9a8'), outline=LINE)
    d.ellipse((114, 111, 125, 122), fill=rgb('#ffd9a8'), outline=LINE)
    d.rectangle((118, 114, 121, 119), fill=LINE)
    d.rectangle((196, 12, 222, 46), fill=rgb('#a9c9f2'), outline=LINE)      # the pencil cup
    d.line((199, 14, 199, 44), fill=rgb('#d9ecf7'), width=2)
    for k, c in enumerate(('#f29fb8', '#ffd3b0', '#8f83c4', '#9fd0a4')):
        d.line((201 + k * 5, 12, 198 + k * 8, -4 + k), fill=rgb(c), width=3)
    save(im, I + 'desk')
    im, d = canvas(96, 70)                                                  # the book lying on it
    d.polygon([(4, 12), (80, 4), (92, 56), (14, 66)], fill=rgb('#5762a4'), outline=LINE)
    d.polygon([(4, 9), (80, 1), (91, 51), (13, 61)], fill=rgb('#8391d8'), outline=LINE)
    d.line((14, 10, 23, 59), fill=rgb('#6d7cc4'), width=2)
    d.polygon([(34, 18), (70, 14), (73, 26), (36, 30)], fill=rgb('#e9ddfb'))
    d.line((40, 22, 66, 19), fill=rgb('#8f83c4'))
    save(im, I + 'book')
    # inside the drawer
    im = Image.new('RGBA', (IW, IH), dark + (255,))
    d = ImageDraw.Draw(im)
    box(d, 10, 6, 229, 132, rgb('#c98fae'), lite, dark)
    d.rectangle((18, 14, 221, 124), fill=rgb('#e9c5d6'), outline=LINE)
    for yy in range(22, 122, 9):
        d.line((20, yy, 219, yy), fill=rgb('#e0b6cd'))
    d.rectangle((10, 132, 229, 150), fill=mix(wood, lite, 0.4), outline=LINE)
    d.rounded_rectangle((104, 137, 136, 145), 3, fill=rgb('#ffd9a8'), outline=LINE)
    d.rectangle((28, 98, 58, 106), fill=rgb('#a9b4ee'), outline=LINE)       # an eraser, clips
    for cx in (72, 84, 91):
        d.ellipse((cx, 106, cx + 5, 116), outline=rgb('#8f83c4'))
    save(im, I + 'drawer')
    # the photo, front and back
    im = cloth()
    d = paper(im, 44, 10, 195, 139, '#fffaf2', '#d9b9c4')
    im.alpha_composite(family(135, 100), (52, 18))
    d.rectangle((52, 18, 186, 117), outline=rgb('#b98099'))
    save(im, I + 'photo-front')
    im = cloth()
    d = paper(im, 44, 10, 195, 139, '#f6ead8', '#c9a58f', seed=4)
    for cx, cy in ((48, 14), (184, 14), (48, 128), (184, 128)):
        d.rectangle((cx, cy, cx + 7, cy + 7), fill=rgb('#e6cdb4'))
    save(im, I + 'photo-back')
    # notes
    im = cloth()
    paper(im, 58, 18, 182, 132, '#fff8ea', '#d9b9a8', 14)
    save(im, I + 'note')
    im = cloth('#a9bfe0', '#d9ecf7')
    d = paper(im, 62, 16, 178, 134, '#fff0a8', '#d9a978')
    d.ellipse((112, 9, 128, 25), fill=rgb('#ff8fa8'), outline=LINE)
    d.arc((115, 12, 124, 21), 190, 280, fill=rgb('#ffd6de'))
    save(im, I + 'fridge-note')
    im = cloth('#a9bfe0', '#d9ecf7')
    paper(im, 62, 16, 178, 134, '#fbe79a', '#d9a978', 13, 6)
    save(im, I + 'fridge-note-back')
    im = cloth()
    d = paper(im, 36, 8, 203, 141, '#fff4e2', '#cfa58f', 15, 9)
    for yy in (52, 97):
        d.line((37, yy, 202, yy), fill=rgb('#e8cbb4'))
        d.line((37, yy + 1, 202, yy + 1), fill=rgb('#fffdf6'))
    save(im, I + 'letter')
    # the sketchbook: cover, a drawing, the last page
    im = cloth()
    shadow(im, (52, 8, 188, 142), 4)
    d = ImageDraw.Draw(im)
    d.rectangle((52, 8, 188, 142), fill=rgb('#8f7fd0'), outline=LINE)
    d.rectangle((62, 20, 178, 60), fill=rgb('#e9ddfb'), outline=rgb('#6d5cb0'))
    d.rectangle((52, 8, 60, 142), fill=rgb('#6d5cb0'))
    for yy in range(14, 140, 9):
        d.ellipse((49, yy, 57, yy + 4), outline=rgb('#fbeef4'))
    save(im, I + 'sketch-cover')

    def page(key, art):
        im = cloth()
        d = paper(im, 24, 10, 216, 140, '#fffaf4', '#cdb2c9', seed=11)
        if art:
            art(im, d)
        for yy in range(16, 138, 9):
            d.ellipse((20, yy, 29, yy + 4), outline=rgb('#8f83c4'))
        save(im, key)

    def hill(im, d):
        c = [rgb(k) for k in ('#8f83c4', '#d99ac2', '#ff9f95', '#a9b4ee')]
        rr = random.Random(8)
        for k in range(5):
            pts = [(40 + i * 8, 62 + k * 5 - 20 * math.sin(i / 20 * math.pi) + rr.randint(-1, 1)) for i in range(21)]
            d.line(pts, fill=c[0 if k == 0 else 3], width=2 if k == 0 else 1)
        for cx, cy, rad in ((74, 38, 9), (88, 32, 12), (104, 38, 9), (150, 30, 8), (162, 26, 10), (174, 31, 7)):
            d.arc((cx - rad, cy - rad, cx + rad, cy + rad), 180, 360, fill=c[1], width=2)
        d.ellipse((176, 40, 192, 56), outline=c[2], width=2)
        d.line((62, 92, 178, 92), fill=c[0])
        for i in range(12):
            d.line((66 + i * 9, 92, 62 + i * 9, 100 + rr.randint(0, 7)), fill=c[3])
    page(I + 'sketch-page', hill)
    page(I + 'sketch-last', None)
    # the old box
    def chest(open_):
        im = cloth('#a88fc4', '#e0b9d3')
        d = ImageDraw.Draw(im)
        if open_:
            d.polygon([(36, 34), (204, 34), (214, 6), (26, 6)], fill=rgb('#9b6f9e'), outline=LINE)
            d.polygon([(44, 31), (196, 31), (204, 10), (36, 10)], fill=rgb('#c493b4'))
            d.rectangle((26, 36, 214, 142), fill=rgb('#b07fa4'), outline=LINE)
            d.rectangle((36, 44, 204, 122), fill=rgb('#6b4f86'), outline=LINE)
            d.rectangle((42, 50, 198, 122), fill=rgb('#8468a5'))
            d.rectangle((26, 122, 214, 142), fill=rgb('#c98fae'), outline=LINE)
            for cx in (26, 200):
                d.rectangle((cx, 122, cx + 14, 142), fill=rgb('#ffd9a8'), outline=LINE)
        else:
            d.rounded_rectangle((26, 18, 214, 66), 12, fill=rgb('#c98fae'), outline=LINE)
            d.rectangle((26, 58, 214, 142), fill=rgb('#b07fa4'), outline=LINE)
            for yy in (32, 46, 84, 104, 124):
                d.line((28, yy, 212, yy), fill=rgb('#9b6f9e'))
            d.line((34, 21, 206, 21), fill=rgb('#ecb9c4'))
            for cx in (40, 184):
                d.rectangle((cx, 19, cx + 14, 141), fill=rgb('#9b84b8'), outline=LINE)
                for yy in (28, 64, 98, 130):
                    d.ellipse((cx + 5, yy, cx + 9, yy + 4), fill=rgb('#ffd9a8'))
            d.rounded_rectangle((84, 58, 156, 98), 4, fill=rgb('#ffd9a8'), outline=LINE)
            for k in range(4):
                d.rectangle((91 + k * 15, 66, 103 + k * 15, 88), fill=rgb('#fffaf2'), outline=LINE)
                d.line((92 + k * 15, 77, 102 + k * 15, 77), fill=rgb('#e6cdb4'))
        return im
    save(chest(False), I + 'box-closed')
    save(chest(True), I + 'box-open')
    # ordinary things: the clock, the shelf
    im = cloth('#a68acb', '#dcb8dd')
    d = ImageDraw.Draw(im)
    d.ellipse((62, 17, 182, 137), fill=mix(LINE, rgb('#a68acb'), 0.6))
    d.ellipse((60, 14, 178, 132), fill=rgb('#e3b4c9'), outline=LINE)
    d.ellipse((68, 22, 170, 124), fill=rgb('#fffaf4'), outline=LINE)
    for k in range(60):
        a = k * math.pi / 30
        r0 = 40 if k % 5 == 0 else 45
        d.line((119 + math.sin(a) * r0, 73 - math.cos(a) * r0, 119 + math.sin(a) * 47, 73 - math.cos(a) * 47), fill=LINE if k % 5 == 0 else rgb('#cbb2d4'), width=2 if k % 15 == 0 else 1)
    for turn, ln, wd in ((430 / 720, 24, 5), (10 / 60, 38, 3)):
        a = turn * 2 * math.pi
        d.line((119, 73, 119 + math.sin(a) * ln, 73 - math.cos(a) * ln), fill=LINE, width=wd)
    d.ellipse((115, 69, 123, 77), fill=rgb('#ff7f98'), outline=LINE)
    save(im, I + 'clock')
    im = cloth('#9c86c6', '#d0aedb')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 122, IW, 134), fill=rgb('#e9c5d6'), outline=LINE)
    r, bx = random.Random(12), 8
    cols = ['#7f8fd8', '#f29fb8', '#a98ad4', '#ffd3b0', '#8fc7dd', '#d984b4', '#fbeef4']
    while bx < 150:
        bw, bh = r.randint(13, 22), r.randint(66, 100)
        c = rgb(r.choice(cols))
        box(d, bx, 122 - bh, bx + bw, 122, c, mix(c, (255, 255, 255), 0.4), mix(c, LINE, 0.25))
        d.rectangle((bx + 3, 122 - bh + 10, bx + bw - 3, 122 - bh + 18), fill=rgb('#fbeef4'))
        bx += bw + 1
    big = Image.new('RGBA', (40, 44), (0, 0, 0, 0))
    plant(ImageDraw.Draw(big), 20, 43, 3, 11, 24)
    im.alpha_composite(big.resize((80, 88), Image.NEAREST), (162, 34))
    save(im, I + 'shelf')
    # the pocket notebook with photos stuck in it, the child's drawing
    im = cloth()
    paper(im, 22, 14, 119, 136, '#fff8ea', '#d9b9a8', 12, 2)
    d = paper(im, 120, 14, 217, 136, '#fff8ea', '#d9b9a8', 12, 3)
    d.line((119, 14, 119, 136), fill=rgb('#c9a58f'))
    for t, px, py, tape in ((thumbs[0], 32, 22, '#ffc2cf'), (thumbs[1], 134, 76, '#a9c9f2')):
        d.rectangle((px - 3, py - 3, px + 50, py + 50), fill=rgb('#ffffff'), outline=rgb('#d9b9c4'))
        im.alpha_composite(t.convert('RGBA').resize((48, 48), Image.NEAREST), (px, py))
        d.rectangle((px + 14, py - 6, px + 34, py), fill=rgb(tape))
    save(im, I + 'pocket-notebook')
    im = cloth()
    shadow(im, (30, 12, 210, 138))
    im.alpha_composite(crayon(181, 127), (30, 12))
    ImageDraw.Draw(im).rectangle((30, 12, 210, 138), outline=rgb('#d9b9a8'))
    save(im, I + 'drawing')
    save(cloth(), I + 'table')

    # what can be carried (48x48)
    T = 'items/'
    save(key_icon(((35, 5), (40, 7)), '#e8b45e', '#fff0a8', '#b98042'), T + 'brass-key')
    save(key_icon(((31, 7), (36, 4), (40, 8)), '#c3cbe8', '#ffffff', '#8f9bc4', True), T + 'door-key')

    def icon(key, w, h, draw):
        im, d = canvas(48, 48)
        x0, y0 = (48 - w) // 2, (48 - h) // 2
        d.rectangle((x0 + 2, y0 + 2, x0 + w + 1, y0 + h + 1), fill=LINE + (90,))
        draw(im, d, x0, y0, x0 + w - 1, y0 + h - 1)
        save(im, T + key)

    def sheet(tone, edge):
        return lambda im, d, a, b, c, e: d.rectangle((a, b, c, e), fill=rgb(tone), outline=rgb(edge))

    def photo_i(im, d, a, b, c, e):
        sheet('#fffaf2', '#b98099')(im, d, a, b, c, e)
        im.alpha_composite(family(135, 100).resize((c - a - 5, e - b - 7), Image.BOX), (a + 3, b + 3))
    icon('family-photo', 40, 34, photo_i)

    def note_i(im, d, a, b, c, e):
        sheet('#fff8ea', '#b98099')(im, d, a, b, c, e)
        for k in range(5):
            d.line((a + 4, b + 7 + k * 5, c - 4 - (k % 3) * 5, b + 7 + k * 5), fill=rgb('#a86f9a'))
    icon('hand-note', 30, 36, note_i)

    def book_i(im, d, a, b, c, e):
        d.rectangle((a, b, c, e), fill=rgb('#d984b4'), outline=LINE)
        d.rectangle((a, b, a + 5, e), fill=rgb('#a8628f'), outline=LINE)
        im.alpha_composite(thumbs[0].convert('RGBA').resize((16, 16), Image.NEAREST), (a + 10, b + 8))
        d.rectangle((a + 9, b + 7, a + 26, b + 24), outline=rgb('#fbeef4'))
    icon('pocket-notebook', 32, 38, book_i)
    icon('childhood-drawing', 42, 32, lambda im, d, a, b, c, e: (im.alpha_composite(crayon(84, 64).resize((42, 32), Image.NEAREST), (a, b)), d.rectangle((a, b, c, e), outline=rgb('#b98099'))))

    def letter_i(im, d, a, b, c, e):
        sheet('#fff4e2', '#b98099')(im, d, a, b, c, e)
        d.line((a, b, (a + c) // 2, b + 15, c, b), fill=rgb('#b98099'))
        d.ellipse(((a + c) // 2 - 4, b + 11, (a + c) // 2 + 4, b + 19), fill=rgb('#f29fb8'), outline=LINE)
    icon('mother-letter', 40, 28, letter_i)


# ------------------------------------------------------------- DEV 0.0.2: the room's new things and the hallway
def box_object(open_):
    im, d = canvas(56, 62)
    a, b, c = rgb('#c98fae'), rgb('#ecb9c4'), rgb('#9b6f9e')
    d.rectangle((4, 46, 51, 50), fill=b, outline=LINE)                       # a low stool under it
    for lx in (7, 44):
        d.rectangle((lx, 50, lx + 4, 60), fill=c, outline=LINE)
    if open_:
        d.polygon([(6, 24), (49, 24), (52, 9), (3, 9)], fill=c, outline=LINE)
        d.rectangle((5, 24, 50, 46), fill=rgb('#6b4f86'), outline=LINE)
        d.rectangle((5, 30, 50, 46), fill=a, outline=LINE)
    else:
        d.rounded_rectangle((5, 14, 50, 32), 5, fill=a, outline=LINE)
        d.rectangle((5, 27, 50, 46), fill=rgb('#b07fa4'), outline=LINE)
        d.line((9, 16, 46, 16), fill=b)
        d.rectangle((21, 27, 34, 37), fill=rgb('#ffd9a8'), outline=LINE)
        for k in range(4):
            d.line((23 + k * 3, 31, 23 + k * 3, 33), fill=LINE)
    for lx in (9, 42):
        d.rectangle((lx, 31 if open_ else 15, lx + 4, 46), fill=rgb('#9b84b8'), outline=LINE)
    return im


def desk_open():
    im = desk()
    d = ImageDraw.Draw(im)
    box(d, 104, 40, 146, 58, mix(rgb('#d79ab0'), rgb('#f9d3cf'), 0.6), rgb('#ffffff'), rgb('#a5769f'))
    d.rectangle((107, 37, 149, 40), fill=rgb('#6b4f86'), outline=LINE)
    d.rectangle((122, 48, 128, 50), fill=LINE)
    return im


def desk_book():
    im, d = canvas(30, 10)
    d.rectangle((0, 4, 29, 9), fill=rgb('#8391d8'), outline=LINE)
    d.rectangle((2, 6, 28, 8), fill=rgb('#fbeef4'))
    d.rectangle((3, 0, 26, 4), fill=rgb('#d984b4'), outline=LINE)
    return im


def door_open():
    im = door()
    y, x = np.mgrid[0:138, 0:74].astype(float)
    g = ramp(np.clip(1 - np.hypot(x - 37, y - 66) / 110, 0, 1), smooth(['#ffd9c2', '#ffeed6', '#fffaf0'], 9), 0.9)
    im.paste(Image.fromarray(g), (9, 9))
    d = ImageDraw.Draw(im)
    d.rectangle((9, 9, 82, 146), outline=LINE)
    d.polygon([(9, 9), (25, 15), (25, 146), (9, 146)], fill=rgb('#8468ad'), outline=LINE)
    d.rectangle((0, 145, 91, 151), fill=rgb('#ffe0c4'), outline=LINE)
    return im


def neighbour_door():
    im, d = canvas(92, 152)
    box(d, 0, 0, 91, 146, rgb('#f3dcec'), rgb('#ffffff'), rgb('#c9a9d6'))
    box(d, 9, 9, 82, 146, rgb('#8fb0dc'), rgb('#bcd6f7'), rgb('#6d86bd'))
    d.rectangle((20, 24, 71, 27), fill=rgb('#6d86bd'))
    d.rectangle((13, 76, 19, 92), fill=rgb('#fff0c9'), outline=LINE)
    d.rectangle((14, 82, 24, 85), fill=rgb('#ffd9a8'), outline=LINE)
    d.ellipse((43, 38, 48, 43), fill=rgb('#fff0c9'), outline=LINE)
    d.rectangle((32, 92, 58, 116), fill=rgb('#fbeef4'), outline=LINE)          # a milk bag on the handle
    d.arc((38, 84, 52, 98), 180, 360, fill=LINE)
    d.rectangle((38, 100, 52, 108), fill=rgb('#a9c9f2'))
    d.rectangle((0, 145, 91, 151), fill=rgb('#a5769f'), outline=LINE)
    return im


H_HOLE = (452, 52, 632, 214)


def hallway():
    w, h, floor = 960, VH, 286
    y, x = np.mgrid[0:h, 0:w].astype(float)
    t = np.exp(-(((x - 542) / 330) ** 2 + ((y - 150) / 230) ** 2))
    wall = ramp(t, smooth(['#a48fc9', '#c3a6d6', '#e3bfd9', '#f8d9d8', '#ffe9d8'], 13), 0.8)
    low = ramp(t, smooth(['#7f78b8', '#998fca', '#b9a4d6', '#d6b6da'], 10), 0.8)
    ty = (y - floor) / (h - floor)
    fl = ramp(np.clip(0.8 * t + 0.3 * ty, 0, 1), smooth(['#8f7fb0', '#b698bd', '#dcb4c3', '#f8d3c8', '#ffe6d2'], 11), 0.8)
    a = np.where((y >= 206)[..., None], low, wall)
    a = np.where((y >= floor)[..., None], fl, a)
    im = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 203, w, 207), fill=rgb('#f3dcec'), outline=rgb('#8f7fb0'))
    d.rectangle((0, floor - 8, w, floor), fill=rgb('#8f7fb0'), outline=LINE)
    for k, yy in enumerate((floor + 14, floor + 34, floor + 60)):
        d.line((0, yy, w, yy), fill=mix(rgb('#dcb4c3'), LINE, 0.25))
    for k in range(-6, 26):
        d.line((w / 2 + (k - 10) * 52, floor, w / 2 + (k - 10) * 74, h), fill=mix(rgb('#dcb4c3'), LINE, 0.2))
    # ceiling lamps, pipes
    d.rectangle((0, 0, w, 14), fill=rgb('#b39ccf'), outline=LINE)
    d.rectangle((0, 20, w, 24), fill=rgb('#cdb6de'), outline=rgb('#8f7fb0'))
    for cx in (210, 690):
        d.rectangle((cx - 34, 14, cx + 34, 21), fill=rgb('#fff6e0'), outline=LINE)
    # numbers by the doors, a meter box, a fire extinguisher, an umbrella
    for cx in (152, 392):
        d.rectangle((cx, 156, cx + 22, 170), fill=rgb('#fffaf4'), outline=LINE)
        d.line((cx + 5, 163, cx + 16, 163), fill=rgb('#8f83c4'), width=2)
    box(d, 206, 118, 246, 170, rgb('#d9d3ee'), rgb('#ffffff'), rgb('#a99ad8'))
    d.ellipse((216, 126, 236, 146), fill=rgb('#fffaf4'), outline=LINE)
    d.line((226, 136, 231, 131), fill=rgb('#ff7f98'))
    d.rounded_rectangle((664, 248, 680, 285), 5, fill=rgb('#ee8fa6'), outline=LINE)
    d.rectangle((669, 241, 675, 248), fill=LINE)
    d.line((675, 243, 684, 252), fill=LINE, width=2)
    d.line((262, 284, 270, 232), fill=rgb('#6d5cb0'), width=4)
    d.arc((264, 222, 276, 236), 180, 20, fill=LINE, width=2)
    # the stairs going down, on the right
    d.rectangle((770, 120, 960, 286), fill=rgb('#cdb0dc'), outline=LINE)
    d.rectangle((776, 126, 960, 286), fill=rgb('#e9c9dd'))
    for k in range(9):
        x0, y0 = 790 + k * 20, 286 + k * 9
        d.rectangle((x0, y0, 960, y0 + 9), fill=mix(rgb('#f0c9d3'), rgb('#8f7fb0'), k * 0.09), outline=LINE)
    d.line((782, 214, 960, 300), fill=LINE, width=6)
    d.line((782, 213, 960, 299), fill=rgb('#a98ad4'), width=3)
    for k in range(9):
        d.line((788 + k * 20, 217 + k * 9.7, 788 + k * 20, 286 + k * 9), fill=rgb('#8f7fd0'), width=2)
    d.rectangle((806, 142, 842, 166), fill=rgb('#a9d6bd'), outline=LINE)      # the exit sign
    d.polygon([(835, 154), (825, 147), (825, 161)], fill=rgb('#fffaf4'))
    d.rectangle((813, 152, 825, 156), fill=rgb('#fffaf4'))
    window_frame(d, H_HOLE, (542,), 104)
    a = np.array(im)
    x0, y0, x1, y1 = H_HOLE
    hole = np.zeros((h, w), bool)
    hole[y0:y1 + 1, x0:x1 + 1] = True
    hole[y0:y1 + 1, 539:546] = False
    hole[102:107, x0:x1 + 1] = False
    a[hole] = 0
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    plant(d, 480, 222, 14, 12, 20)
    return im


def main():
    dawn = ['#6d82d6', '#87a3ea', '#adbdf4', '#d3c3f0', '#f2c4e0', '#ffcbd4', '#ffdcc6', '#ffeed6']
    dusk = ['#4a4296', '#6e54ad', '#a266b6', '#dc7fb0', '#fb9aa2', '#ffbf96', '#ffe2ab']
    c_far = ['#a9a6e4', '#bfb0ea', '#d8bdec', '#efc9e4', '#fcd9dd', '#ffe9df']
    c_near = ['#9a94dc', '#b7a2e2', '#d9b0e2', '#f3bfd8', '#ffd5d8', '#ffe9e0', '#fffaf2']
    k_far = ['#7d5cb0', '#9a68b8', '#c077b8', '#e58cb0', '#fba8a6', '#ffc7a4']
    k_near = ['#5f4a9c', '#7f57aa', '#ab66b2', '#d97aae', '#f893a4', '#ffb39c', '#ffdcae']

    B, T = 'backgrounds/bedroom-2026/', 'backgrounds/title/'
    save(sky(dawn, sun=(430, 235, 90)), B + 'sky')
    far = clouds(960, 260, 5, [(120, 215, 260, 80), (420, 225, 330, 105), (740, 210, 280, 74), (900, 225, 160, 50)], c_far, flat=0.25)
    save(far, B + 'clouds-far')
    near = clouds(1280, 300, 11, [(210, 235, 420, 170), (640, 262, 330, 110), (1000, 240, 460, 190)], c_near)
    save(near, B + 'clouds-near')
    town = city(900, 200, 2, ['#b3a3e0', '#a08fd2', '#9285c8', '#7f73b8'], '#ffe3bf', 120)
    save(town, B + 'city')
    save(bedroom_wall(), B + 'room')
    save(foreground(), B + 'foreground')

    tsky = sky(dusk, sun=(470, 210, 70))
    d = ImageDraw.Draw(tsky)
    d.ellipse((452, 182, 496, 226), fill=rgb('#fff3c9'))
    save(tsky, T + 'sky')
    tfar = clouds(960, 260, 21, [(150, 220, 320, 84), (500, 228, 300, 70), (820, 215, 300, 90)], k_far, (0.2, 0.6), 0.2)
    save(tfar, T + 'clouds-far')
    tnear = clouds(1280, 300, 34, [(260, 250, 460, 150), (720, 272, 300, 90), (1080, 250, 440, 175)], k_near, (0.25, 0.35))
    save(tnear, T + 'clouds-near')
    tcity = city(900, 200, 8, ['#8a62b0', '#6e4f9f', '#5f4794', '#4d3c80'], '#ffcf9a', 120, 0.3)
    save(tcity, T + 'city')
    troom = title_room()
    save(troom, T + 'room')

    save(curtain(92, 250, 1), 'objects/curtain-left')
    save(curtain(92, 250, 2, True), 'objects/curtain-right')
    dk = ('#5b4590', '#7d579f', '#a86cac', '#d68db0', '#f3b3b4')
    cl, cr = curtain(100, 282, 3, False, dk, 236), curtain(100, 282, 4, True, dk, 236)
    save(cl, 'objects/title-curtain-left')
    save(cr, 'objects/title-curtain-right')
    for name, fn in (('bed', bed), ('nightstand', nightstand), ('phone', phone_object), ('desk', desk), ('chair', chair),
                     ('sketchbook', sketchbook), ('clock', clock), ('fridge', fridge), ('door', door)):
        save(fn(), 'objects/' + name)
    save(person_sheet(), 'characters/protagonist')

    # the card's picture on the Tizzzz page: the title window, with the person in front
    cov = tsky.convert('RGBA')
    cov.alpha_composite(tfar.crop((60, 0, 700, 260)), (0, 20))
    cov.alpha_composite(tnear.crop((180, 0, 820, 300)), (0, 0))
    cov.alpha_composite(tcity.crop((120, 0, 760, 200)), (0, 160))
    cov.alpha_composite(troom)
    cov.alpha_composite(cl, (226, 12))
    cov.alpha_composite(cr, (540, 12))
    who = person('idle', 0)
    shade = np.array(who).astype(float)
    shade[..., :3] *= (0.62, 0.52, 0.78)
    cov.alpha_composite(Image.fromarray(shade.astype(np.uint8), 'RGBA').resize((96, 192), Image.NEAREST), (330, 152))
    save(cov.crop((190, 0, 640, 300)).convert('RGB'), 'ui/cover')

    # the photo app's pictures
    def thumb(im, c, key):
        save(im.convert('RGB').crop(c).resize((96, 96), Image.NEAREST), key)
    day = sky(dawn).convert('RGBA')
    day.alpha_composite(near.crop((40, 0, 680, 300)), (0, 20))
    thumb(day, (60, 40, 252, 232), 'ui/photo-sky')
    eve = tsky.convert('RGBA')
    eve.alpha_composite(tnear.crop((0, 0, 640, 300)), (0, 0))
    eve.alpha_composite(tcity.crop((100, 0, 740, 200)), (0, 140))
    thumb(eve, (380, 140, 572, 332), 'ui/photo-evening')
    book = Image.new('RGBA', (96, 96), rgb('#d198a9') + (255,))
    book.alpha_composite(sketchbook().resize((88, 36), Image.NEAREST), (4, 32))
    thumb(book, (0, 0, 96, 96), 'ui/photo-sketchbook')
    sill = day.copy()
    sd = ImageDraw.Draw(sill)
    sd.rectangle((0, 300, 640, 360), fill=rgb('#fbeef4'))
    plant(sd, 330, 302, 7, 11, 22)
    plant(sd, 366, 302, 9, 8, 15)
    thumb(sill, (300, 232, 396, 328), 'ui/photo-window')

    # DEV 0.0.2
    closeups([Image.open(os.path.join(OUT, 'ui', n + '.png')) for n in ('photo-sky', 'photo-evening')])
    for name, im in (('box', box_object(False)), ('box-open', box_object(True)), ('desk-open', desk_open()), ('desk-book', desk_book()),
                     ('door-open', door_open()), ('door-neighbour', neighbour_door())):
        save(im, 'objects/' + name)
    save(hallway(), 'backgrounds/hallway-2026/room')


if __name__ == '__main__':
    main()
    # DEV 0.0.3: the neighbourhood, the people, and the clouds redrawn everywhere
    import importlib.util
    _s = importlib.util.spec_from_file_location('nh_street', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-street.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
    # DEV 0.0.4: the corner shop
    _s = importlib.util.spec_from_file_location('nh_store', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-store.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
    # DEV 0.0.5: the bus stop, the 23 and the industrial estate
    _s = importlib.util.spec_from_file_location('nh_bus', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-bus.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
    # DEV 0.0.7: the evening after work: the shopping street, the crossing, the river, the hill
    _s = importlib.util.spec_from_file_location('nh_evening', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-evening.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
    # EPISODE 05 (after DEV 0.0.7): the office
    _s = importlib.util.spec_from_file_location('nh_office', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-office.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
    # DEV 0.0.8: EPISODE 07, the night (made from the day pictures above; they are not changed)
    _s = importlib.util.spec_from_file_location('nh_night', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nothing-happened-night.py'))
    _m = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(_m)
    _m.main()
