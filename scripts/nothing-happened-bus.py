"""NOTHING HAPPENED DEV 0.0.5 - the bus stop, the 23 and the company's stop:
TEMPORARY art painted in code (also run by nothing-happened-assets.py).

    python3 scripts/nothing-happened-bus.py

Nothing from outside; the shops, the bus company and the company are made up.
Writes src/nothing-happened/assets/temp/...:
  backgrounds/busstop-2026/   apartments, across, road, stop, front
  backgrounds/citybus-2026/   room (the bus inside, its windows cut out), hills, city, shops, poles, near
  backgrounds/industrial-2026/ far, buildings, street
  objects/bus-17, -23, -41 (+ -open), car-blue, wallet
  characters/<the new people>  inspect/<the new close-ups>
The same winter morning as the street: lilac shadows, a warm low sun from the
left, cold blue air; the sky is the street's own (its pictures are reused).
"""
import importlib.util
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


A = _load('nh_assets', 'nothing-happened-assets.py')
ST = _load('nh_street', 'nothing-happened-street.py')
rgb, mix, save, ramp, smooth, box, LINE, canvas, paper, shadow = A.rgb, A.mix, A.save, A.ramp, A.smooth, A.box, A.LINE, A.canvas, A.paper, A.shadow
text, villas, glass, window, shade_rect, paste, tones, people_sheet = ST.text, ST.villas, ST.glass, ST.window, ST.shade_rect, ST.paste, ST.tones, ST.people_sheet
IW, IH = 240, 150
FLOOR = 446
PAVE = 412                      # where the pavement begins (the road is behind it)
ROUTE_TONE = {'17': ('#7fb8a4', '#a6d6c4', '#5a9482'), '23': ('#7f9fe0', '#a8c0f0', '#5f7cc0'), '41': ('#e89a7a', '#f6bca0', '#c47a5c')}


def recolor(im, fn):
    a = np.array(im.convert('RGBA')).astype(float)
    m = a[..., 3] > 0
    a[m, :3] = fn(a[m, :3])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


# ------------------------------------------------------------------ the bus stop
def apartments():
    """far off, behind the buildings across the road: tall blocks in the haze. Tileable."""
    w, h = 1000, 170
    im, d = canvas(w, h)
    r = random.Random(41)
    x = 6
    while x < w - 60:
        bw, bh = r.choice((44, 56, 64)), r.randint(80, 150)
        top = h - bh
        c = rgb(r.choice(('#c9c2ea', '#d2cbee', '#c1b9e4')))
        d.rectangle((x, top, x + bw, h), fill=c)
        d.line((x, top, x, h), fill=rgb('#e2dcf6'))
        d.rectangle((x + bw - 3, top, x + bw, h), fill=mix(c, rgb('#9a90c8'), 0.4))
        for yy in range(top + 6, h - 4, 7):
            for xx in range(x + 5, x + bw - 6, 8):
                if r.random() < 0.85:
                    d.rectangle((xx, yy, xx + 4, yy + 2), fill=mix(c, rgb('#f6f2ff'), 0.45))
        d.rectangle((x + 4, top - 6, x + 14, top), fill=c)                        # the roof's water tank
        text(d, (x + bw // 2, top + 10), str(r.randint(101, 112)), mix(c, LINE, 0.45), 8, 'ma')
        x += bw + r.randint(10, 40)
    return im


def shop(d, im, x, y0, w, h, sign, tone, awning, seed):
    """a low shop front across the road"""
    c = rgb(tone)
    d.rectangle((x, y0, x + w, y0 + h), fill=c, outline=mix(c, LINE, 0.5))
    d.rectangle((x + 4, y0 + 4, x + w - 4, y0 + 18), fill=rgb('#fffaf2'), outline=mix(c, LINE, 0.5))
    text(d, (x + w // 2, y0 + 5), sign, rgb('#6a4a6a'), 11, 'ma')
    a = rgb(awning)
    for k in range(0, w - 6, 10):
        d.polygon([(x + 3 + k, y0 + 20), (x + 13 + k, y0 + 20), (x + 13 + k, y0 + 28), (x + 8 + k, y0 + 31), (x + 3 + k, y0 + 28)], fill=a if (k // 10) % 2 == 0 else rgb('#fffaf2'), outline=mix(a, LINE, 0.4))
    paste(im, glass(w - 16, h - 40, seed), x + 8, y0 + 34)


def across():
    """the buildings across the road (scroll 0.7): shops below, offices and flats above"""
    w, h = 1420, 230
    im, d = canvas(w, h)
    r = random.Random(52)
    shops = [('아침빵집', '#f6dcc0', '#e98a8a'), ('꽃잎 문구', '#d6e0f6', '#7f9fe0'), ('세탁소', '#e6f0e8', '#7fb8a4'),
             ('구름 카페', '#f2e2f0', '#c3a6e6'), ('동네 철물', '#efe6d6', '#e8b07a'), ('작은 안경', '#e0eef4', '#8fc7dd'), ('꽃집', '#f8e6e6', '#f29fb8')]
    x = 0
    k = 0
    while x < w:
        bw = r.choice((150, 180, 210))
        floors = r.randint(2, 4)
        top = h - 70 - floors * 36
        wall = rgb(r.choice(('#e6d6dc', '#d8d0e6', '#efe0d0', '#d6e0e6', '#ead2c8', '#e4dcef')))
        d.rectangle((x, top, x + bw, h), fill=wall, outline=mix(wall, LINE, 0.5))
        d.line((x + 1, top, x + 1, h), fill=mix(wall, (255, 246, 230), 0.4))
        for f in range(floors):
            for c_ in range(bw // 44):
                wx = x + 12 + c_ * 44
                window(im, wx, top + 10 + f * 36, 26, 22, r.choice(('half', 'blind', 'lace', 'closed', 'warm')), seed=r.randint(0, 999), sill=r.random() < 0.6)
        d = ImageDraw.Draw(im)
        name, tone, aw = shops[k % len(shops)]
        shop(d, im, x + 8, h - 70, bw - 16, 70, name, tone, aw, k)
        d = ImageDraw.Draw(im)
        x += bw + r.randint(6, 18)
        k += 1
    # a haze over it: it is across a wide road
    a = np.array(im).astype(float)
    m = a[..., 3] > 0
    a[m, :3] = a[m, :3] * 0.86 + np.array(rgb('#dcd2f2'), float) * 0.14
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def road():
    """the road the buses use: the far lane, the stop's lane, the crosswalk"""
    w, h = 1600, 480
    im, d = canvas(w, h)
    y0, y1 = 360, PAVE
    yy, xx = np.mgrid[y0:y1, 0:w].astype(float)
    t = np.clip((yy - y0) / (y1 - y0) * 0.6 + 0.25 * np.exp(-((xx - 260) / 700) ** 2), 0, 1)
    asphalt = ramp(t, smooth(['#8a84a8', '#9a92b4', '#aaa2c0', '#b6aec8'], 9), 0.8)
    a = np.array(im)
    a[y0:y1, :, :3] = asphalt
    a[y0:y1, :, 3] = 255
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    r = random.Random(7)
    for _ in range(1800):                                                    # grit
        px, py = r.randint(0, w - 1), r.randint(y0, y1 - 1)
        d.point((px, py), fill=mix(im.getpixel((px, py))[:3], (255, 255, 255) if r.random() < 0.5 else LINE, 0.15))
    d.rectangle((0, y0 - 4, w, y0), fill=rgb('#c9c2d8'), outline=None)        # the far kerb
    d.line((0, y0 - 4, w, y0 - 4), fill=rgb('#e4def0'))
    for k in range(0, w, 60):                                                # the centre line
        d.rectangle((k, 383, k + 34, 385), fill=rgb('#f6e8b0'))
    d.rectangle((560, 404, 1060, 406), fill=rgb('#f2d27a'))                  # the bus bay
    text(d, (810, 391), '버스 정차', rgb('#f2d27a'), 11, 'ma')
    for k in range(9):                                                       # the crosswalk
        x = 1316 + k * 16
        d.polygon([(x, y0 + 1), (x + 9, y0 + 1), (x + 12, y1 - 1), (x + 3, y1 - 1)], fill=rgb('#f4f0f8'))
    return im


def stop():
    """the pavement, the shelter, the bench, the pole, the tree, the lamp (drawn after the buses)"""
    w, h = 1600, 480
    im, d = canvas(w, h)
    # the pavement: square tiles, a kerb, sun on the left
    yy, xx = np.mgrid[PAVE:h, 0:w].astype(float)
    t = np.clip(0.55 + 0.35 * np.exp(-((xx - 200) / 900) ** 2) - (yy - PAVE) / 400, 0, 1)
    tiles = ramp(t, smooth(['#b9b0cc', '#cbc2da', '#dcd4e6', '#ece6f2'], 9), 0.8)
    a = np.array(im)
    a[PAVE:h, :, :3] = tiles
    a[PAVE:h, :, 3] = 255
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    d.rectangle((0, PAVE, w, PAVE + 5), fill=rgb('#e8e2f0'), outline=LINE)
    for k in range(0, w, 28):
        d.line((k, PAVE + 6, k - 14, h), fill=rgb('#c2b9d2'))
    for yy_ in (424, 440, 462):
        d.line((0, yy_, w, yy_), fill=rgb('#c2b9d2'))
    for x in range(1330, 1470, 8):                                           # bumps by the crosswalk
        for y in range(PAVE + 8, PAVE + 22, 6):
            d.ellipse((x, y, x + 3, y + 3), fill=rgb('#f2d27a'))
    # the street tree (bare), its shadow
    shade_rect(im, (300, FLOOR - 4, 420, FLOOR + 2), '#3c2c4c', 40)
    d = ImageDraw.Draw(im)
    d.rectangle((292, 250, 306, FLOOR - 2), fill=rgb('#8a6a7a'), outline=LINE)
    d.line((294, 252, 294, FLOOR - 4), fill=rgb('#b08ea0'))
    r = random.Random(3)

    def branch(x, y, a, L, wdt):
        if L < 8:
            return
        x2, y2 = x + math.sin(a) * L, y - math.cos(a) * L
        d.line((x, y, x2, y2), fill=rgb('#8a6a7a'), width=max(1, wdt))
        for s in (-1, 1):
            branch(x2, y2, a + s * r.uniform(0.25, 0.6), L * r.uniform(0.6, 0.75), wdt - 1)
    for a0 in (-0.5, -0.1, 0.35):
        branch(299, 254, a0, 46, 4)
    d.rectangle((280, FLOOR - 6, 320, FLOOR), fill=rgb('#9a8a9a'), outline=LINE)   # its grate
    # the ad board, lit from inside
    box(d, 478, 300, 562, 410, rgb('#d8d0e6'), rgb('#f6f2fa'), rgb('#9a90b8'))
    d.rectangle((484, 306, 556, 398), fill=rgb('#cfe6f6'), outline=LINE)
    d.ellipse((498, 340, 540, 382), fill=rgb('#8fc7dd'))
    d.ellipse((508, 330, 528, 350), fill=rgb('#ffe0d0'), outline=LINE)
    text(d, (520, 309), '시민 수영장', rgb('#3f5a8a'), 11, 'ma')
    d.line((490, 410, 490, FLOOR), fill=LINE, width=3)
    d.line((550, 410, 550, FLOOR), fill=LINE, width=3)
    # the shelter: posts, a glass roof, glass walls (the road shows through them)
    sx0, sx1, roof = 640, 960, 266
    for x in (sx0, sx1):
        d.rectangle((x - 3, roof, x + 3, FLOOR), fill=rgb('#8e88a6'), outline=LINE)
    d.rectangle((sx0 - 14, roof - 12, sx1 + 14, roof), fill=rgb('#b8c8e8') + (190,), outline=LINE)
    d.line((sx0 - 12, roof - 10, sx1 + 12, roof - 10), fill=(255, 255, 255, 220))
    d.rectangle((sx0 - 14, roof, sx1 + 14, roof + 4), fill=rgb('#8e88a6'), outline=LINE)
    glass_w = Image.new('RGBA', (sx1 - sx0 - 6, FLOOR - roof - 60), rgb('#dfe8fa') + (70,))
    gd = ImageDraw.Draw(glass_w)
    for k in range(0, glass_w.width, 46):                                    # faint reflections
        gd.line((k + 10, 0, k - 30, glass_w.height), fill=(255, 255, 255, 90), width=2)
        gd.line((k + 18, 0, k - 22, glass_w.height), fill=(255, 255, 255, 50))
    im.alpha_composite(glass_w, (sx0 + 3, roof + 4))
    d = ImageDraw.Draw(im)
    d.rectangle((sx0 + 3, FLOOR - 56, sx1 - 3, FLOOR - 52), fill=rgb('#8e88a6'))
    # the route map (left) and the timetable (right), on the glass
    box(d, 646, 300, 682, 386, rgb('#f6f2fa'), rgb('#ffffff'), rgb('#b8b2c4'))
    for k, c in enumerate(('17', '23', '41')):
        y = 312 + k * 22
        d.line((652, y, 676, y + (4 if c == '23' else -3 if c == '41' else 0)), fill=rgb(ROUTE_TONE[c][2]), width=2)
        text(d, (649, y - 9), c, LINE, 8)
    paper(im, 866, 304, 896, 360, '#fbf6e6', '#cbbfa8', 0, 31)
    d = ImageDraw.Draw(im)
    for k in range(6):
        d.line((870, 314 + k * 7, 892, 314 + k * 7), fill=rgb('#9c94a8'))
    # the broken arrival board under the roof
    d.rectangle((806, roof + 6, 898, roof + 24), fill=rgb('#3a3450'), outline=LINE)
    for k in range(0, 80, 6):
        d.point((812 + k, roof + 15), fill=rgb('#ff9f6a'))
    # the old bench
    d.rectangle((700, 410, 832, 416), fill=rgb('#c98a5a'), outline=LINE)
    d.rectangle((700, 396, 832, 402), fill=rgb('#c98a5a'), outline=LINE)
    for x in (706, 826):
        d.rectangle((x - 2, 402, x + 2, FLOOR - 2), fill=rgb('#8e88a6'), outline=LINE)
    d.line((704, 411, 830, 411), fill=rgb('#e9b07a'))
    # the pole with its round sign
    d.rectangle((1009, 262, 1015, FLOOR), fill=rgb('#b8b2c4'), outline=LINE)
    d.ellipse((996, 246, 1028, 278), fill=rgb('#5f7cc0'), outline=LINE)
    d.ellipse((1000, 250, 1024, 274), outline=(255, 255, 255))
    text(d, (1012, 255), '버스', (255, 255, 255), 9, 'ma')
    d.rectangle((1016, 284, 1048, 304), fill=rgb('#fffaf2'), outline=LINE)
    text(d, (1032, 287), '17 23 41', LINE, 7, 'ma')
    # the bin
    box(d, 1036, 406, 1058, FLOOR - 1, rgb('#7f98c0'), rgb('#a8c0f0'), rgb('#5f7cc0'))
    d.rectangle((1046, 400, 1054, 406), fill=rgb('#fffaf2'), outline=LINE)   # a paper cup on it
    # the street lamp
    d.rectangle((1497, 220, 1503, FLOOR), fill=rgb('#8e88a6'), outline=LINE)
    d.line((1500, 222, 1478, 214), fill=LINE, width=3)
    d.rectangle((1462, 210, 1484, 218), fill=rgb('#ffe9a8'), outline=LINE)
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((1440, 196, 1508, 236), fill=(255, 236, 190, 40))
    im.alpha_composite(glow)
    return im


def front():
    """right in front of the lens: a low railing by the road's edge, a tuft or two"""
    w, h = 1900, 80
    im, d = canvas(w, h)
    r = random.Random(88)
    for cx in (120, 1650):
        # thin winter grass, blade by blade (a filled fan read as a dark blot)
        for k in range(16):
            a = r.uniform(-0.55, 0.55)
            L = r.uniform(8, 18)
            x0 = cx + r.uniform(-14, 14)
            d.line([(x0, h), (x0 + math.sin(a) * L * 0.5, h - L * 0.55), (x0 + math.sin(a) * L, h - math.cos(a) * L)], fill=rgb(r.choice(('#8f86b8', '#a59ac6', '#7d74a8'))), width=2)
    return im


def bus(route, open_):
    """330 x 120, its front on the right: the number in the front sign and on the side"""
    w, h = 330, 120
    im, d = canvas(w, h)
    c, lite, dark = (rgb(x) for x in ROUTE_TONE[route])
    d.rounded_rectangle((2, 10, w - 3, h - 14), 10, fill=c, outline=LINE)
    d.rectangle((4, h - 34, w - 5, h - 18), fill=mix(c, rgb('#ffffff'), 0.65))   # a pale band low down
    d.line((6, 14, w - 8, 14), fill=lite)
    # windows: the sky's reflection, a few heads inside
    r = random.Random(int(route))
    for x in range(14, w - 70, 44):
        if 150 <= x <= 190:
            continue
        paste(im, glass(38, 36, r.randint(0, 99)), x, 22)
        if r.random() < 0.5:
            ImageDraw.Draw(im).ellipse((x + 12, 40, x + 24, 54), fill=rgb('#5d5a8a'))
    d = ImageDraw.Draw(im)
    # the windscreen, the front sign
    d.polygon([(w - 64, 22), (w - 10, 22), (w - 4, 70), (w - 64, 70)], fill=rgb('#c9d6f5'), outline=LINE)
    d.line((w - 50, 24, w - 60, 68), fill=(255, 255, 255))
    d.rectangle((w - 70, 12, w - 8, 20), fill=rgb('#2c2840'), outline=LINE)
    text(d, (w - 39, 11), f'{route}  {ROUTES_TO[route]}', rgb('#ffb86a'), 7, 'ma')
    # doors: the back one in the middle, the front one by the driver
    for dx in (156, w - 104):
        if open_:
            d.rectangle((dx, 22, dx + 34, h - 16), fill=rgb('#4a3d62'), outline=LINE)
            d.rectangle((dx + 2, h - 26, dx + 32, h - 18), fill=rgb('#e8d8b0'))     # warm light on the step
        else:
            d.rectangle((dx, 22, dx + 34, h - 16), fill=rgb('#c9d6f5'), outline=LINE)
            d.line((dx + 17, 22, dx + 17, h - 16), fill=LINE)
    # the big number on the side
    box(d, 60, h - 58, 110, h - 36, rgb('#fffaf2'), None, dark)
    text(d, (85, h - 57), route, dark, 14, 'ma')
    text(d, (124, h - 52), '꽃잎시내버스', mix(c, LINE, 0.6), 8)
    for cx in (60, w - 70):                                                  # the wheels
        d.ellipse((cx - 18, h - 34, cx + 18, h - 2), fill=rgb('#3f3a58'), outline=LINE)
        d.ellipse((cx - 8, h - 24, cx + 8, h - 12), fill=rgb('#c9c4d6'))
    d.rectangle((w - 8, h - 46, w - 3, h - 38), fill=rgb('#ffe9a8'), outline=LINE)
    d.rectangle((2, h - 46, 7, h - 38), fill=rgb('#ff9fae'), outline=LINE)
    return im


ROUTES_TO = {'17': '시청', '23': '한빛산업단지', '41': '중앙역'}


def car_blue():
    return recolor(ST.car(), lambda c: c[:, [2, 0, 1]] * 0.9 + 20)


def wallet_icon():
    im, d = canvas(48, 48)
    d.rounded_rectangle((6, 12, 42, 38), 5, fill=rgb('#9a6a4a'), outline=LINE)
    d.rounded_rectangle((9, 15, 39, 35), 4, outline=rgb('#c08a60'))
    d.line((37, 13, 41, 18), fill=rgb('#d9b08a'), width=2)
    return im


def wallet_small():
    im, d = canvas(16, 9)
    d.rectangle((0, 1, 15, 8), fill=rgb('#9a6a4a'), outline=LINE)
    d.line((1, 2, 14, 2), fill=rgb('#c08a60'))
    d.point((14, 7), fill=rgb('#d9b08a'))
    return im


# ------------------------------------------------------------------ inside the 23
def bus_room():
    w, h = 760, 360
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    t = np.clip(0.55 + 0.3 * np.exp(-((xx - 400) / 400) ** 2) - np.abs(yy - 150) / 500, 0, 1)
    wall = ramp(t, smooth(['#9a90b8', '#b8acd0', '#d6cce2', '#efe6f2'], 11), 0.8)
    fl = ramp(np.clip(0.6 - (yy - 300) / 120, 0, 1), smooth(['#6a6088', '#857aa0', '#9e92b4'], 9), 0.8)
    im = Image.fromarray(np.where((yy > 300)[..., None], fl, wall).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    # the ceiling, its lights, the strap rail
    d.rectangle((0, 0, w, 30), fill=rgb('#d8d0e6'), outline=LINE)
    for x in range(60, w - 60, 130):
        d.rectangle((x, 8, x + 70, 14), fill=rgb('#fff8e8'), outline=LINE)
    d.line((0, 40, w, 40), fill=rgb('#b8b2c4'), width=3)
    for x in range(70, 680, 46):                                             # straps
        d.line((x, 40, x, 52), fill=rgb('#c9c4d6'))
        d.ellipse((x - 5, 52, x + 5, 62), outline=rgb('#f2d27a'), width=2)
    # the route board, above the windows by the door
    d.rectangle((500, 34 - 18, 580, 34), fill=rgb('#2c2840'), outline=LINE)
    for k in range(0, 70, 5):
        d.point((505 + k, 25), fill=rgb('#ffb86a'))
    # the window band: frames between the panes (the panes are cut out below)
    d.rectangle((30, 56, 690, 196), fill=rgb('#8e88a6'), outline=LINE)
    # seats along the side: blue seat backs, a pale grab bar on each
    for x in list(range(110, 300, 50)) + list(range(390, 470, 50)):
        d.rounded_rectangle((x - 16, 236, x + 16, 296), 5, fill=rgb('#5f7cc0'), outline=LINE)
        d.rounded_rectangle((x - 13, 239, x + 13, 266), 4, fill=rgb('#7f9fe0'))
        d.rectangle((x - 18, 294, x + 18, 304), fill=rgb('#4a5f9a'), outline=LINE)
        d.line((x + 18, 228, x + 18, 236), fill=rgb('#f2d27a'), width=2)
    # the empty one by the window (440) stands out a little, lit by the sun
    sun = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sun).polygon([(400, 196), (480, 196), (520, 304), (380, 304)], fill=(255, 238, 210, 34))
    im.alpha_composite(sun)
    d = ImageDraw.Draw(im)
    # poles, the stop bell on one (red button)
    for x in (300, 360, 560, 620):
        d.rectangle((x - 2, 40, x + 2, 300), fill=rgb('#f2d27a'), outline=LINE)
    d.rounded_rectangle((354, 176, 366, 190), 3, fill=rgb('#e05a6a'), outline=LINE)
    d.point((360, 182), fill=(255, 255, 255))
    # the back door (middle), the front door and the driver (right)
    for dx in (290, 650):
        d.rectangle((dx, 60, dx + 34, 300), fill=rgb('#c9d6f5'), outline=LINE)
        d.line((dx + 17, 60, dx + 17, 300), fill=LINE)
        d.rectangle((dx - 2, 296, dx + 36, 302), fill=rgb('#f2d27a'))
    text(d, (307, 64), '내리는 문', LINE, 7, 'ma')
    d.rectangle((636, 230, 652, 260), fill=rgb('#3f3a58'), outline=LINE)      # the card reader
    d.rectangle((639, 234, 649, 244), fill=rgb('#a6e0c8'))
    d.rectangle((690, 200, 760, 300), fill=rgb('#4a4060'), outline=LINE)      # the driver's place
    d.ellipse((706, 214, 740, 232), outline=LINE, width=3)                    # the wheel, edge-on
    d.rectangle((692, 180, 760, 200), fill=rgb('#3a3450'), outline=LINE)      # the dashboard
    for k in range(4):
        d.point((700 + k * 12, 188), fill=rgb('#ffb86a'))
    # cut the windows out: four panes between the door frames
    a = np.array(im)
    for x0, x1 in ((40, 284), (330, 482), (488, 640), (668, 686)):
        a[64:192, x0:x1] = 0
    for x in (160, 400, 560):
        a[64:192, x - 3:x + 3] = np.array(list(rgb('#8e88a6')) + [255])     # pillars
    a[64:192, 700:758] = 0                                                   # the windscreen
    return Image.fromarray(a)


def layer_hills():
    """the slowest land: hills and far blocks. Tileable."""
    im = ST.mountains(900, 100, 61)
    return im


def layer_city():
    return villas(1300, 140, 71, ['#d6cce8', '#cfc8e6', '#e0d4ea', '#c8d4ea'], ['#a9a0d4', '#b4a6d8'], ['#e6eefc', '#d8d0f0'], 0.3, (60, 136), (4, 18), True)


def layer_shops():
    """shops and street trees going by (fast)"""
    w, h = 1700, 120
    im, d = canvas(w, h)
    r = random.Random(81)
    names = ['과일', '분식', '꽃집', '빵', '약국', '문구', '카페', '서점', '반찬', '세탁', '사진관', '안경']
    x = 0
    while x < w - 20:
        bw = r.choice((70, 90, 110))
        if r.random() < 0.3:                                                 # a street tree in between
            d.rectangle((x + 20, 50, x + 26, h), fill=rgb('#8a6a7a'))
            for k in range(14):
                a = r.uniform(-1.4, 1.4)
                L = r.uniform(14, 34)
                d.line((x + 23, 56, x + 23 + math.sin(a) * L, 56 - math.cos(a) * L), fill=rgb('#8a6a7a'))
            x += 50
            continue
        tone = r.choice(('#f6dcc0', '#d6e0f6', '#e6f0e8', '#f2e2f0', '#efe6d6', '#f8e6e6'))
        shop(d, im, x, 30, bw, h - 30, r.choice(names), tone, r.choice(('#e98a8a', '#7f9fe0', '#7fb8a4', '#c3a6e6', '#e8b07a')), r.randint(0, 99))
        d = ImageDraw.Draw(im)
        x += bw + r.randint(2, 8)
    return im


def layer_poles():
    """lamp posts and telegraph poles, far apart (faster still)"""
    w, h = 1150, 160
    im, d = canvas(w, h)
    for x in (120, 520, 860):
        d.rectangle((x - 3, 4, x + 3, h), fill=rgb('#8e88a6'), outline=LINE)
        d.line((x, 10, x - 22, 4), fill=LINE, width=2)
        d.rectangle((x - 30, 0, x - 18, 6), fill=rgb('#ffe9a8'), outline=LINE)
    d.rectangle((300, 20, 306, h), fill=rgb('#b8b2c4'), outline=LINE)
    d.rectangle((284, 26, 322, 29), fill=rgb('#8e88a6'), outline=LINE)
    return im


def layer_near():
    """right by the bus: kerb, a guard rail, a bollard (fastest)"""
    w, h = 1500, 40
    im, d = canvas(w, h)
    d.rectangle((0, 22, w, 40), fill=rgb('#cbc2da'))
    d.line((0, 22, w, 22), fill=rgb('#ece6f2'))
    for x in range(0, w, 180):
        d.rectangle((x, 4, x + 120, 8), fill=rgb('#e8e2f0'), outline=LINE)
        d.rectangle((x + 4, 8, x + 7, 22), fill=rgb('#b8b2c4'))
        d.rectangle((x + 112, 8, x + 115, 22), fill=rgb('#b8b2c4'))
    d.rectangle((640, 0, 650, 22), fill=rgb('#f2d27a'), outline=LINE)
    return im


# ------------------------------------------------------------------ the company's stop
def ind_far():
    """the industrial estate far off: low long buildings, a tower or two. Tileable."""
    w, h = 1000, 170
    im, d = canvas(w, h)
    r = random.Random(91)
    x = 0
    while x < w - 40:
        bw, bh = r.choice((90, 130, 170)), r.randint(40, 110)
        c = rgb(r.choice(('#cfd6ee', '#d8d2ee', '#c8ccea')))
        d.rectangle((x, h - bh, x + bw, h), fill=c)
        d.line((x, h - bh, x, h), fill=rgb('#eceaf8'))
        for yy in range(h - bh + 8, h - 6, 10):
            d.line((x + 6, yy, x + bw - 6, yy), fill=mix(c, rgb('#f6f2ff'), 0.5))
        x += bw + r.randint(10, 40)
    return im


def ind_buildings():
    """the estate across and beside: the company's glass block on the right"""
    w, h = 1400, 480
    im, d = canvas(w, h)
    r = random.Random(93)
    for x0, x1, top, c in ((0, 300, 250, '#dcd6ec'), (300, 600, 300, '#e6e0f0'), (600, 860, 270, '#d6e0ee')):
        d.rectangle((x0, top, x1, 380), fill=rgb(c), outline=mix(rgb(c), LINE, 0.4))
        for yy in range(top + 14, 370, 22):
            for xx in range(x0 + 12, x1 - 20, 30):
                paste(im, glass(18, 12, r.randint(0, 99)), xx, yy)
        d = ImageDraw.Draw(im)
    # the company: tall, glass, its name over the door
    x0, x1, top = 900, 1260, 150
    d.rectangle((x0, top, x1, 380), fill=rgb('#cfe0f4'), outline=LINE)
    for yy in range(top + 10, 370, 20):
        for xx in range(x0 + 10, x1 - 10, 26):
            paste(im, glass(22, 14, r.randint(0, 99), sky_=('#d6e4fa', '#f2e6f6')), xx, yy)
    d = ImageDraw.Draw(im)
    d.rectangle((x0 - 6, top - 8, x1 + 6, top), fill=rgb('#a8b8d8'), outline=LINE)
    d.rectangle((1000, 312, 1120, 336), fill=rgb('#fffaf2'), outline=LINE)
    text(d, (1060, 316), '온결테크 본관', rgb('#3f5a8a'), 12, 'ma')
    # the road in front
    a = np.array(im)
    yy, xx = np.mgrid[380:PAVE, 0:w].astype(float)
    a[380:PAVE, :, :3] = ramp(np.clip((yy - 380) / 40 + 0.2, 0, 1), smooth(['#8a84a8', '#a29ab8', '#b6aec8'], 7), 0.8)
    a[380:PAVE, :, 3] = 255
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    for k in range(0, w, 60):
        d.rectangle((k, 394, k + 34, 396), fill=rgb('#f6e8b0'))
    return im


def ind_street():
    w, h = 1400, 480
    im, d = canvas(w, h)
    yy, xx = np.mgrid[PAVE:h, 0:w].astype(float)
    t = np.clip(0.6 + 0.3 * np.exp(-((xx - 300) / 900) ** 2) - (yy - PAVE) / 400, 0, 1)
    a = np.array(im)
    a[PAVE:h, :, :3] = ramp(t, smooth(['#b9b0cc', '#cbc2da', '#dcd4e6', '#ece6f2'], 9), 0.8)
    a[PAVE:h, :, 3] = 255
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    d.rectangle((0, PAVE, w, PAVE + 5), fill=rgb('#e8e2f0'), outline=LINE)
    for k in range(0, w, 28):
        d.line((k, PAVE + 6, k - 14, h), fill=rgb('#c2b9d2'))
    # a small shelter and the pole
    d.rectangle((180, 300, 330, 306), fill=rgb('#b8c8e8'), outline=LINE)
    for x in (186, 324):
        d.rectangle((x - 2, 306, x + 2, FLOOR), fill=rgb('#8e88a6'), outline=LINE)
    d.rectangle((337, 280, 343, FLOOR), fill=rgb('#b8b2c4'), outline=LINE)
    d.ellipse((326, 264, 354, 292), fill=rgb('#5f7cc0'), outline=LINE)
    text(d, (340, 272), '버스', (255, 255, 255), 9, 'ma')
    # trees along the pavement, the estate map board, the company's door steps
    for x in (520, 820, 1300):
        d.rectangle((x - 5, 300, x + 5, FLOOR - 2), fill=rgb('#8a6a7a'), outline=LINE)
        r = random.Random(x)
        for k in range(18):
            a_ = r.uniform(-1.3, 1.3)
            L = r.uniform(18, 44)
            d.line((x, 304, x + math.sin(a_) * L, 304 - math.cos(a_) * L), fill=rgb('#8a6a7a'))
    box(d, 744, 330, 778, 400, rgb('#f6f2fa'), rgb('#ffffff'), rgb('#b8b2c4'))
    d.line((752, 400, 752, FLOOR), fill=LINE, width=2)
    d.line((770, 400, 770, FLOOR), fill=LINE, width=2)
    d.rectangle((1020, 360, 1100, FLOOR - 2), fill=rgb('#c9d6f5'), outline=LINE)   # the glass doors
    d.line((1060, 360, 1060, FLOOR - 2), fill=LINE)
    d.rectangle((1010, FLOOR - 4, 1110, FLOOR), fill=rgb('#e8e2f0'), outline=LINE)
    return im


# ------------------------------------------------------------------ close-ups (240 x 150)
def bg(tones_=('#cbb2c8', '#e8cfc8', '#fbe8d4'), cx=60, cy=20):
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    return Image.fromarray(ramp(np.clip(1 - np.hypot(x - cx, y - cy) / 270, 0, 1), smooth(list(tones_), 9), 0.9)).convert('RGBA')


def route_map():
    im = bg(('#c8c8e0', '#e6e6f4', '#ffffff'))
    d = ImageDraw.Draw(im)
    d.rectangle((4, 4, IW - 5, IH - 5), fill=rgb('#fbfbff'), outline=LINE)
    d.rectangle((4, 4, IW - 5, 20), fill=rgb('#5f7cc0'))
    text(d, (120, 6), '꽃잎빌라 앞  노선 안내', (255, 255, 255), 9, 'ma')
    # each route its own line and its own pattern (solid, dashed, dotted), number at the start
    for k, (c, pat) in enumerate((('17', 'solid'), ('23', 'dash'), ('41', 'dot'))):
        y = 48 + k * 32
        col = rgb(ROUTE_TONE[c][2])
        for x in range(12, 228, 2):
            on = pat == 'solid' or (pat == 'dash' and (x // 8) % 2 == 0) or (pat == 'dot' and (x // 4) % 2 == 0)
            if on:
                d.rectangle((x, y + 2, x + 1, y + 4), fill=col)
    d.ellipse((10, 124, 18, 132), fill=rgb('#e05a6a'), outline=LINE)
    return im


def timetable():
    im = bg(('#c8b8a8', '#e8d8c0', '#f8eedc'))
    paper(im, 8, 6, 232, 144, '#fbf6e6', '#cbbfa8', 0, 51)
    d = ImageDraw.Draw(im)
    d.rectangle((12, 10, 228, 30), fill=rgb('#e8dcc0'))
    for y in (60, 76, 92):
        d.line((14, y, 226, y), fill=rgb('#e0d4bc'))
    d.rectangle((150, 4, 190, 12), fill=rgb('#f4e6b8'))
    return im


def stop_display():
    im = bg(('#8a84a8', '#aaa2c0', '#c8c2d8'))
    d = ImageDraw.Draw(im)
    d.rectangle((14, 34, 226, 110), fill=rgb('#2c2840'), outline=LINE)
    d.rectangle((20, 40, 220, 104), fill=rgb('#1e1a2c'))
    for k in range(0, 190, 7):
        d.point((26 + k, 50), fill=rgb('#5a4a3a'))
    return im


def stop_ad():
    im = bg(('#a8c8e0', '#d0e6f4', '#f0faff'))
    d = ImageDraw.Draw(im)
    d.rectangle((10, 10, 230, 140), fill=rgb('#cfe6f6'), outline=LINE)
    d.ellipse((120, 50, 210, 140), fill=rgb('#8fc7dd'))
    d.ellipse((148, 62, 180, 94), fill=rgb('#ffe0d0'), outline=LINE)
    d.arc((156, 74, 172, 88), 20, 160, fill=LINE)
    for k in range(5):
        d.arc((130 + k * 14, 110, 146 + k * 14, 124), 180, 360, fill=(255, 255, 255))
    d.ellipse((206, 14, 222, 30), fill=(255, 255, 255), outline=LINE)          # the snowman sticker
    d.ellipse((209, 6, 219, 16), fill=(255, 255, 255), outline=LINE)
    return im


def stop_sign():
    im = bg(('#a8b4d8', '#ccd4ee', '#eef0fa'))
    d = ImageDraw.Draw(im)
    d.rectangle((116, 90, 124, 150), fill=rgb('#b8b2c4'), outline=LINE)
    d.rounded_rectangle((40, 14, 200, 92), 10, fill=rgb('#5f7cc0'), outline=LINE)
    d.rounded_rectangle((46, 20, 194, 86), 8, outline=(255, 255, 255))
    return im


def wallet_out():
    im = bg(('#b8a090', '#dcc4b0', '#f4e4d4'))
    d = ImageDraw.Draw(im)
    shadow(im, (36, 24, 212, 128), 4, 70)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((36, 24, 212, 126), 8, fill=rgb('#9a6a4a'), outline=LINE)
    d.rounded_rectangle((42, 30, 206, 120), 6, outline=rgb('#c08a60'))
    for k in range(0, 160, 6):                                               # stitching
        d.point((44 + k, 33), fill=rgb('#e0c09a'))
    d.line((198, 26, 210, 40), fill=rgb('#d9b08a'), width=3)                  # the scratch on the right corner
    d.line((202, 28, 210, 34), fill=rgb('#e8c8a0'))
    return im


def wallet_in():
    im = bg(('#b8a090', '#dcc4b0', '#f4e4d4'))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 16, 232, 134), 8, fill=rgb('#8a5a3a'), outline=LINE)
    d.line((120, 16, 120, 134), fill=LINE)
    d.rounded_rectangle((20, 30, 100, 80), 4, fill=rgb('#f6dcb0'), outline=LINE)     # the bakery card
    text(d, (60, 34), '아침빵집', rgb('#8a5a3a'), 9, 'ma')
    for k in range(10):
        d.ellipse((26 + (k % 5) * 14, 52 + (k // 5) * 12, 34 + (k % 5) * 14, 60 + (k // 5) * 12), outline=rgb('#e98a8a'), fill=rgb('#e98a8a') if k < 9 else None)
    d.rectangle((124, 26, 180, 96), fill=rgb('#fffaf2'), outline=LINE)       # the cat photo
    d.rectangle((128, 30, 176, 84), fill=rgb('#c9d6f5'))
    d.ellipse((140, 50, 170, 78), fill=rgb('#f2b46a'), outline=LINE)
    d.polygon([(144, 54), (146, 44), (152, 52)], fill=rgb('#f2b46a'), outline=LINE)
    d.polygon([(160, 52), (166, 44), (168, 54)], fill=rgb('#f2b46a'), outline=LINE)
    d.line((148, 62, 154, 62), fill=LINE)
    d.line((158, 62, 164, 62), fill=LINE)
    paper(im, 192, 36, 228, 112, '#fffdf6', '#d6c6b2', 3, 61)                # the folded receipt
    return im


def bus_board():
    im = bg(('#8a84a8', '#aaa2c0', '#c8c2d8'))
    d = ImageDraw.Draw(im)
    d.rectangle((6, 20, 234, 96), fill=rgb('#2c2840'), outline=LINE)
    for k, x in enumerate((30, 90, 150, 210)):
        d.ellipse((x - 5, 70, x + 5, 80), fill=rgb('#ffb86a') if k < 2 else rgb('#6a6088'), outline=LINE)
        if k < 3:
            d.line((x + 6, 75, x + 54, 75), fill=rgb('#ffb86a') if k < 1 else rgb('#6a6088'), width=2)
    d.rounded_rectangle((140, 102, 232, 138), 6, fill=rgb('#fffaf2'), outline=LINE)
    text(d, (186, 112), '목적지까지 이동', rgb('#3f5a8a'), 9, 'ma')
    return im


def estate_map():
    im = bg(('#c8d0e8', '#e2e8f6', '#ffffff'))
    d = ImageDraw.Draw(im)
    d.rectangle((6, 6, 234, 144), fill=rgb('#fbfbff'), outline=LINE)
    for x0, y0, x1, y1 in ((20, 70, 80, 120), (90, 80, 140, 130), (160, 60, 220, 130)):
        d.rectangle((x0, y0, x1, y1), fill=rgb('#d6e0ee'), outline=LINE)
    d.rectangle((160, 60, 220, 130), fill=rgb('#a8c0f0'), outline=LINE)
    d.ellipse((24, 126, 32, 134), fill=rgb('#e05a6a'), outline=LINE)
    return im


def from_scene(path, box_, size=(IW, IH)):
    """a memory picture: a part of a background, enlarged"""
    im = Image.open(path).convert('RGBA').crop(box_)
    out = Image.new('RGBA', im.size, rgb('#efe6f2') + (255,))
    out.alpha_composite(im)
    return out.resize(size, Image.NEAREST)


# ------------------------------------------------------------------ people
P = {
    # NPC 01: an old man on the bench, a cap and a padded coat, hands on his knees
    'grandpa': dict(h=0.9, girth=1.08, hunch=0.14, hair='crop', hat='cap', coat='padded', act='look', sits=True, gait=0.6, head=9.4, glasses=True,
                    tones=tones(skin=('#e6b8a4', '#f6d2bc', '#c28e84'), hair=('#d8d2e0', '#f0ecf4', '#b0a8bc'), hat=('#5a6a8a', '#7a8aa8', '#46546e'), coat=('#7a6a5a', '#9a8a7a', '#5e4e40'), pants=('#5a5470', '#706a8a', '#46405a'))),
    # NPC 02: a tall, thin student, earphones, a hoodie under a long padded coat
    'uni-student': dict(h=1.05, girth=0.9, hair='medium', coat='long', act='phone', holds='phone', earphones=True, gait=1.1, stride=0.5, head=9.4,
                        tones=tones(hair=('#3b2d4a', '#56466a', '#281e36'), coat=('#3f4a6a', '#56628a', '#2c3450'), pants=('#5a6488', '#727ea4', '#46506e'), shoes=('#f0f0f8', '#ffffff', '#c8c8d8'))),
    # NPC 03: a woman on her way to work: a short beige coat, a scarf, a shoulder bag; brisk
    'commuter-woman': dict(h=1.0, girth=0.92, hair='ponytail', coat='short', act='watch', bag=True, scarf=True, gait=1.2, stride=0.52, head=9.4,
                           tones=tones(hair=('#4a3858', '#644e72', '#36284a'), coat=('#e0c8a8', '#f0dcc0', '#c0a888'), scarf=('#e98a8a', '#f6aaaa', '#c46a6a'), extra=('#7a5a4a', '#9a7a6a', '#5e4436'), pants=('#3f3a58', '#55507a', '#2c2840'))),
    # NPC 04: a broad man in his fifties, a grey jacket, a small bag; looks through it again and again
    'commuter-man': dict(h=0.96, girth=1.18, hair='part', coat='short', act='work', bag=True, gait=0.85, head=10.0,
                         tones=tones(skin=('#e9b49c', '#f6cdb4', '#c28a7c'), hair=('#5a5064', '#786c84', '#40384a'), coat=('#8a8a9a', '#a8a8b8', '#6c6c7c'), extra=('#5a4a3a', '#7a6a5a', '#40342a'), pants=('#46485e', '#5c5e78', '#34364a'))),
    # NPC 05: a school pupil with a backpack and its little charm; watches everyone
    'schoolkid': dict(h=0.78, girth=0.95, hair='fringe', coat='padded', act='look', backpack=True, gait=1.05, stride=0.48, head=9.0, blush=True,
                      tones=tones(hair=('#2c2436', '#4a3d5a', '#1e1828'), coat=('#5f9a86', '#7fb8a4', '#4a7c6c'), extra=('#e98a8a', '#f6aaaa', '#c46a6a'), pants=('#3f4a6a', '#56628a', '#2c3450'))),
    # inside the 23
    'driver': dict(h=0.98, girth=1.05, hair='crop', hat='cap', coat='vest', act='watch', sits=True, gait=0.8, head=9.6,
                   tones=tones(hair=('#3b2d4a', '#56466a', '#281e36'), hat=('#3f4a6a', '#56628a', '#2c3450'), coat=('#5f7cc0', '#7f9fe0', '#4a5f9a'), sleeve=('#e6eefc', '#ffffff', '#c8d0e6'), pants=('#3f4a6a', '#56628a', '#2c3450'))),
    'sleeper': dict(h=1.0, girth=1.0, hair='crop', coat='long', act='doze', sits=True, scarf=True, gait=0.8, head=9.6,
                    tones=tones(hair=('#2c2436', '#4a3d5a', '#1e1828'), coat=('#6a5a7a', '#8a7a9a', '#4e4260'), scarf=('#c9a07c', '#e0bc98', '#a8805e'), pants=('#3f3a58', '#55507a', '#2c2840'))),
    'phone-rider': dict(h=0.98, girth=0.95, hair='bob', coat='padded', act='phone', holds='phone', earphones=True, sits=True, gait=0.9, head=9.4,
                        tones=tones(hair=('#6a4a3a', '#8a6a5a', '#4e3428'), coat=('#f0f0f8', '#ffffff', '#c8c8d8'), pants=('#5a6488', '#727ea4', '#46506e'))),
    'window-rider': dict(h=1.03, girth=0.95, hair='crop', coat='long', act='look', bag=True, gait=0.9, head=9.4,
                         tones=tones(hair=('#3b2d4a', '#56466a', '#281e36'), coat=('#8a6a5a', '#a8887a', '#6c5044'), extra=('#3f3a58', '#5a5478', '#2c2840'), pants=('#3f3a58', '#55507a', '#2c2840'))),
    'seat-lady': dict(h=0.84, girth=1.12, hunch=0.16, hair='bun', coat='padded', act='look', bag=True, gait=0.6, stride=0.3, head=9.2,
                      tones=tones(hair=('#3b2d4a', '#56466a', '#281e36'), coat=('#c46a8a', '#e08aa6', '#a04e6c'), extra=('#7fb8a4', '#a6d6c4', '#5a9482'), pants=('#5a5878', '#706e90', '#46445e'))),
}


def main():
    Bs, Cs, Ds = 'backgrounds/busstop-2026/', 'backgrounds/citybus-2026/', 'backgrounds/industrial-2026/'
    save(apartments(), Bs + 'apartments')
    save(across(), Bs + 'across')
    save(road(), Bs + 'road')
    st = stop()
    save(st, Bs + 'stop')
    save(front(), Bs + 'front')
    for route in ROUTE_TONE:
        save(bus(route, False), f'objects/bus-{route}')
        save(bus(route, True), f'objects/bus-{route}-open')
    save(car_blue(), 'objects/car-blue')
    save(wallet_small(), 'objects/wallet')
    save(wallet_icon(), 'items/wallet')
    save(bus_room(), Cs + 'room')
    save(layer_hills(), Cs + 'hills')
    save(layer_city(), Cs + 'city')
    save(layer_shops(), Cs + 'shops')
    save(layer_poles(), Cs + 'poles')
    save(layer_near(), Cs + 'near')
    save(ind_far(), Ds + 'far')
    save(ind_buildings(), Ds + 'buildings')
    save(ind_street(), Ds + 'street')
    I = 'inspect/'
    for k, f in (('route-map', route_map), ('timetable', timetable), ('stop-display', stop_display), ('stop-ad', stop_ad), ('stop-sign', stop_sign),
                 ('wallet', wallet_out), ('wallet-inside', wallet_in), ('bus-route-board', bus_board), ('estate-map', estate_map)):
        save(f(), I + k)
    # pictures for the notebook's memories, taken from the places themselves
    T = os.path.join(HERE, '..', 'src', 'nothing-happened', 'assets', 'temp')
    save(from_scene(os.path.join(T, Bs + 'stop.png'), (680, 330, 880, 455)), 'ui/memory-stop-bench')
    save(from_scene(os.path.join(T, Cs + 'room.png'), (360, 200, 520, 300)), 'ui/memory-bus-seat')
    win = Image.new('RGBA', (300, 188), rgb('#efe6f2') + (255,))
    for f, y in ((layer_city, 10), (layer_shops, 60), (layer_poles, 20), (layer_near, 148)):
        win.alpha_composite(f().crop((0, 0, 300, f().height)), (0, y))
    save(win.resize((IW, IH), Image.NEAREST), 'ui/memory-bus-window')
    for k, sp in P.items():
        save(people_sheet(sp), 'characters/' + k)
    sit = dict(P['seat-lady'], sits=True)
    save(people_sheet(sit), 'characters/seat-lady-sit')


if __name__ == '__main__':
    main()
