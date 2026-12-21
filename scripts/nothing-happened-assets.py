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


# ------------------------------------------------------------- the person
SK = {'skin': ('#f3c3b4', '#ffe0d0', '#cf97a4'), 'hair': ('#51406f', '#80689f', '#3b2d57'),
      'top': ('#f4dfe4', '#fff8f4', '#c9a6cb'), 'pants': ('#7382c6', '#98a8e6', '#5762a4'),
      'arm': ('#ead0da', '#fff8f4', '#c9a6cb'), 'topb': ('#d6b7d2', '#ecd2e0', '#ad8cbb'), 'pantsb': ('#5a66a8', '#6f7dc2', '#474f8a'),
      'sock': ('#fff3ee', '#ffffff', '#cbb2d4'), 'skinb': ('#d9a0a6', '#efb9b2', '#b98099')}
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
    # neck, head, untidy hair
    nx, ny = sx + 1.5, sy - 15 - br * 0.3 + (1.5 if sit else 0)
    limb(d, sx + 1, sy - 1, nx, ny + 6, 3, 3, K['skinb'])
    ell(nx - 1.5, ny - 1, 11.4, 11.6, 'hair')
    ell(nx + 1.6, ny + 1.8, 9.2, 9.4, 'skin')
    ell(nx - 5.5, ny + 1.2, 5.5, 8.2, 'hair')
    poly([(nx - 8, ny - 7), (nx + 1, ny - 12.6), (nx + 9.5, ny - 7), (nx + 11.4, ny - 0.5), (nx + 8.2, ny - 2.6), (nx + 7.2, ny + 0.6), (nx + 4.4, ny - 3), (nx + 2.2, ny + 0.2), (nx, ny - 2.6), (nx - 3, ny + 2)], 'hair')
    poly([(nx - 12, ny + 1), (nx - 15.5, ny + 7), (nx - 9, ny + 6)], 'hair')
    poly([(nx - 4, ny - 11), (nx - 5, ny - 15.5), (nx + 1, ny - 11)], 'hair')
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


if __name__ == '__main__':
    main()
