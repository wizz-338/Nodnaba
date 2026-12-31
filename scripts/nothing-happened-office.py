"""NOTHING HAPPENED EPISODE 05 (오늘도 출근) - the office: TEMPORARY art painted in code.

    python3 scripts/nothing-happened-office.py      (also run by nothing-happened-assets.py)

Everything is drawn here; no outside picture is used, the company (온결테크) is made up.
Writes src/nothing-happened/assets/temp/...:
  backgrounds/office-2026/lobby, office, meeting, break, roof-*, outside   the five places
  inspect/pc-desktop, pc-window, printer-*, coffee-machine                  close-ups (240 x 150)
  characters/jihoon, team-lead, yuna, seojun (+ -sit)                       the team
  ui/memory-office-*                                                        the memories' pictures
An ordinary winter weekday indoors: pale lilac walls, grey-blue carpet, warm desk lamps,
light from the windows on the right. The hair follows the shared helper (DEV 0.0.7 standard).
"""
import importlib.util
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
text = ST.text
O = 'backgrounds/office-2026/'
H, WALL = 360, 262            # rooms are 360 tall; the wall meets the floor at 262 (people stand at 322)
IW, IH = 240, 150

WALL_T = ['#b8acd6', '#cfc2e2', '#e2d6ec', '#efe6f2', '#f8f2f6']
CARPET = ['#8f93b8', '#a2a6c8', '#b4b8d6', '#c6c8e0']
DESK, DESK_L, DESK_D = rgb('#e8dccc'), rgb('#f8efe2'), rgb('#b3a08e')
METAL, METAL_L, METAL_D = rgb('#c8cad8'), rgb('#e6e8f2'), rgb('#8e90aa')
SCREEN = rgb('#cfe2f0')


def room(w, light_x, seed, carpet=True):
    """a wall with its light from the windows, and the floor"""
    y, x = np.mgrid[0:H, 0:w].astype(float)
    t = 0.85 * np.exp(-(((x - light_x) / (w * 0.45)) ** 2 + ((y - 140) / 260) ** 2)) + 0.18
    wall = ramp(np.clip(t, 0, 1), smooth(WALL_T, 13), 0.8)
    ty = (y - WALL) / (H - WALL)
    fl = ramp(np.clip(0.6 * t + 0.35 * ty, 0, 1), smooth(CARPET if carpet else ['#b3aac8', '#cbc2d8', '#ddd6e6', '#ebe6f0'], 11), 0.8)
    a = np.where((y >= WALL)[..., None], fl, wall)
    im = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    r = random.Random(seed)
    if carpet:                                            # carpet tiles, a little uneven
        for yy in (WALL + 14, WALL + 34, WALL + 62):
            d.line((0, yy, w, yy), fill=mix(rgb(CARPET[1]), LINE, 0.12))
        for k in range(-10, w // 46 + 10):
            d.line((k * 46, WALL, k * 46 - 40, H), fill=mix(rgb(CARPET[1]), LINE, 0.1))
        for _ in range(w * 2):
            px, py = r.randint(0, w - 1), r.randint(WALL + 1, H - 1)
            d.point((px, py), fill=mix(im.getpixel((px, py))[:3], LINE if r.random() < 0.5 else (255, 255, 255), 0.12))
    else:                                                 # big pale tiles
        for k in range(0, w, 64):
            d.line((k, WALL, k - 30, H), fill=mix(rgb('#cbc2d8'), LINE, 0.12))
        for yy in (WALL + 20, WALL + 50):
            d.line((0, yy, w, yy), fill=mix(rgb('#cbc2d8'), LINE, 0.12))
    d.rectangle((0, WALL - 7, w, WALL), fill=rgb('#d9cfe4'))     # skirting
    d.line((0, WALL - 8, w, WALL - 8), fill=mix(rgb('#d9cfe4'), LINE, 0.4))
    d.line((0, WALL, w, WALL), fill=LINE)
    d.rectangle((0, 0, w, 14), fill=rgb('#d7cfe6'))              # ceiling and its lamps
    d.line((0, 14, w, 14), fill=mix(rgb('#d7cfe6'), LINE, 0.5))
    for cx in range(90, w, 180):
        d.rectangle((cx - 44, 14, cx + 44, 19), fill=rgb('#fffaf0'), outline=LINE)
    glow = Image.new('RGBA', (w, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for cx in range(90, w, 180):
        for k in range(8):
            gd.ellipse((cx - 90 + k * 8, 10 - 20 + k * 2, cx + 90 - k * 8, 60 - k * 4), fill=(255, 250, 235, 5 + k))
    im.alpha_composite(glow)
    return im


def cut(im, hole):
    x0, y0, x1, y1 = hole
    a = np.array(im)
    a[y0:y1 + 1, x0:x1 + 1] = 0
    return Image.fromarray(a)


def window(d, hole, bars):
    x0, y0, x1, y1 = hole
    for k, c in ((7, LINE), (6, METAL_L), (2, METAL)):
        d.rectangle((x0 - k, y0 - k, x1 + k, y1 + k), fill=c)
    d.rectangle((x0 - 9, y1 + 5, x1 + 9, y1 + 11), fill=METAL_L, outline=LINE)
    return [(bx - 2, y0, bx + 2, y1) for bx in bars]


def bars_in(im, bars, col=METAL_L):
    a = np.array(im)
    for x0, y0, x1, y1 in bars:
        a[y0:y1 + 1, x0:x1 + 1] = np.array(list(col) + [255])
        a[y0:y1 + 1, x1] = np.array(list(LINE) + [255])
    return Image.fromarray(a)


def door(d, x, label=None, glass=False, tone='#d9c7b6'):
    box(d, x - 26, 120, x + 26, WALL, rgb(tone), mix(rgb(tone), (255, 255, 255), 0.4), mix(rgb(tone), LINE, 0.3))
    d.rectangle((x - 30, 116, x + 30, 120), fill=METAL_L, outline=LINE)
    if glass:
        d.rectangle((x - 16, 134, x + 16, 186), fill=rgb('#dbe8f4'), outline=LINE)
        d.line((x - 12, 180, x + 4, 140), fill=rgb('#f0f6fc'))
    d.rectangle((x + 16, 188, x + 20, 200), fill=METAL_D, outline=LINE)
    if label:
        d.rectangle((x - 30, 96, x + 30, 110), fill=rgb('#fffaf2'), outline=LINE)
        text(d, (x, 97), label, rgb('#5a4a78'), 10, 'ma')


def monitor(d, x, y, w=34, h=24, on=True):
    box(d, x - w // 2, y - h, x + w // 2, y, METAL_D, METAL, LINE)
    d.rectangle((x - w // 2 + 3, y - h + 3, x + w // 2 - 3, y - 3), fill=SCREEN if on else rgb('#6f7290'))
    if on:
        for k in range(3):
            d.line((x - w // 2 + 6, y - h + 7 + k * 5, x + w // 2 - 8 - (k * 5) % 9, y - h + 7 + k * 5), fill=rgb('#9fb8d6'))
    d.rectangle((x - 3, y, x + 3, y + 6), fill=METAL_D, outline=LINE)
    d.rectangle((x - 10, y + 6, x + 10, y + 8), fill=METAL_D, outline=LINE)


def desk(d, x0, x1, top=238, things=(), seed=1, lamp=False):
    """a desk against the wall with what is on it; the chair in front of it"""
    r = random.Random(seed)
    box(d, x0, top, x1, top + 6, DESK, DESK_L, DESK_D)
    d.rectangle((x0 + 4, top + 6, x0 + 30, WALL + 22), fill=mix(DESK, LINE, 0.12), outline=LINE)     # drawers
    for k in range(3):
        d.line((x0 + 8, top + 18 + k * 14, x0 + 26, top + 18 + k * 14), fill=DESK_D)
    d.line((x1 - 6, top + 6, x1 - 6, WALL + 24), fill=DESK_D, width=3)
    # partition behind
    d.rectangle((x0 - 4, top - 54, x1 + 4, top - 44), fill=rgb('#c8c6e0'), outline=LINE)
    for th in things:
        kind, tx = th[0], th[1]
        if kind == 'monitor':
            monitor(d, tx, top - 8, on=th[2] if len(th) > 2 else True)
            d.rectangle((tx - 14, top - 3, tx + 12, top), fill=rgb('#e6e6f0'), outline=LINE)     # keyboard
        elif kind == 'mug':
            d.rounded_rectangle((tx, top - 12, tx + 8, top), 2, fill=rgb(r.choice(['#f29fb8', '#8fc7dd', '#fff3c8'])), outline=LINE)
        elif kind == 'papers':
            for k in range(3):
                d.rectangle((tx + k, top - 4 - k * 2, tx + 22 + k, top - k * 2), fill=rgb('#fffdf6'), outline=rgb('#c9b9cf'))
        elif kind == 'cactus':
            d.rectangle((tx, top - 8, tx + 10, top), fill=rgb('#e2a07a'), outline=LINE)
            d.rounded_rectangle((tx + 2, top - 22, tx + 8, top - 8), 3, fill=rgb('#83b9a8'), outline=LINE)
            d.rounded_rectangle((tx - 2, top - 18, tx + 2, top - 12), 2, fill=rgb('#83b9a8'), outline=LINE)
        elif kind == 'photo':
            d.rectangle((tx, top - 16, tx + 12, top), fill=rgb('#fffaf2'), outline=LINE)
            d.rectangle((tx + 2, top - 14, tx + 10, top - 6), fill=rgb('#a9d6bd'))
        elif kind == 'note':
            d.rectangle((tx, top - 44, tx + 10, top - 34), fill=rgb('#fff09a'), outline=LINE)
        elif kind == 'books':
            for k in range(4):
                d.rectangle((tx + k * 5, top - 18 + (k % 2) * 3, tx + 4 + k * 5, top), fill=rgb(['#8fc7dd', '#c3a6e6', '#f29fb8', '#a9d6bd'][k]), outline=LINE)
    if lamp:
        d.line((x1 - 26, top, x1 - 26, top - 30), fill=METAL_D, width=2)
        d.polygon([(x1 - 36, top - 30), (x1 - 16, top - 30), (x1 - 22, top - 40), (x1 - 30, top - 40)], fill=rgb('#ffd38a'), outline=LINE)


def chair(d, x, facing=1):
    """an office chair seen from the side (its back away from the desk)"""
    bx = x - facing * 12
    d.rectangle((x - 12, 288, x + 12, 294), fill=rgb('#6f7298'), outline=LINE)                     # seat
    d.rectangle((bx - 3, 256, bx + 3, 290), fill=rgb('#6f7298'), outline=LINE)                     # back
    d.line((x, 294, x, 312), fill=METAL_D, width=3)
    d.line((x - 12, 314, x + 12, 314), fill=METAL_D, width=2)
    for k in (-12, 0, 12):
        d.ellipse((x + k - 2, 313, x + k + 2, 317), fill=LINE)


def outside(w, h, bright=1.0):
    """through the windows: a pale winter sky, factory roofs, a chimney"""
    im, d = canvas(w, h)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    sky = ramp(np.clip(y / h, 0, 1), smooth(['#9fb8e8', '#bccdf0', '#dbe2f4', '#f2e6ee'], 10), 0.8)
    im = Image.fromarray(sky.astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    r = random.Random(3)
    for k in range(6):                                     # clouds
        cx, cy = r.randint(0, w), r.randint(10, h // 3)
        for j in range(5):
            d.ellipse((cx + j * 14 - 30, cy - 8 + (j % 2) * 4, cx + j * 14, cy + 10), fill=rgb('#f8f4fa'))
    base = int(h * 0.62)
    x = 0
    while x < w:                                           # roofs
        bw, bh = r.randint(50, 120), r.randint(20, 60)
        c = rgb(r.choice(['#c6bedc', '#b9b2d2', '#d2cbe4']))
        d.rectangle((x, base - bh, x + bw, h), fill=c, outline=mix(c, LINE, 0.4))
        if r.random() < 0.5:
            for k in range(x + 4, x + bw - 8, 14):
                d.polygon([(k, base - bh), (k + 7, base - bh - 8), (k + 14, base - bh)], fill=mix(c, (255, 255, 255), 0.25), outline=mix(c, LINE, 0.4))
        for k in range(x + 6, x + bw - 10, 16):
            d.rectangle((k, base - bh + 14, k + 8, base - bh + 20), fill=mix(c, (255, 255, 255), 0.45))
        x += bw + r.randint(2, 12)
    cx = int(w * 0.7)
    d.rectangle((cx, base - 110, cx + 12, base), fill=rgb('#d8cfe2'), outline=mix(rgb('#d8cfe2'), LINE, 0.4))
    for k in range(4):
        d.ellipse((cx - 10 + k * 14, base - 128 - k * 6, cx + 16 + k * 14, base - 112 - k * 6), fill=rgb('#f4f0f6'))
    return im


# ------------------------------------------------------------------ 1. the lobby (1100)
LOBBY_W = 1100
LOBBY_HOLE = (40, 40, 300, 250)


def lobby():
    im = room(LOBBY_W, 170, 11, carpet=False)
    d = ImageDraw.Draw(im)
    bars = window(d, LOBBY_HOLE, (126, 214))
    # the reception desk and the company's name on the wall
    d.rectangle((380, 70, 620, 110), fill=rgb('#f8f4fa'), outline=LINE)
    text(d, (500, 74), 'ONGYEOL TECH', rgb('#6a5a90'), 11, 'ma')
    text(d, (500, 90), '온결테크', rgb('#8a78b0'), 11, 'ma')
    box(d, 400, 210, 600, 262, rgb('#e8dcef'), rgb('#f8f2fa'), rgb('#b8a8cc'))
    d.rectangle((396, 204, 604, 212), fill=DESK_L, outline=LINE)
    d.rectangle((420, 222, 580, 226), fill=rgb('#c6b6dc'))
    d.rounded_rectangle((540, 192, 560, 204), 4, fill=rgb('#f29fb8'), outline=LINE)              # the sweets basket
    for k in range(4):
        d.ellipse((542 + k * 4, 188, 547 + k * 4, 193), fill=rgb(['#ffd38a', '#8fc7dd', '#a9d6bd', '#fff3c8'][k]), outline=LINE)
    paper(im, 440, 196, 476, 205, '#fffdf6', '#c9b9cf')
    d = ImageDraw.Draw(im)
    # the floor guide
    box(d, 650, 110, 700, 190, rgb('#fffaf2'), None, rgb('#c9b9cf'))
    for k, s in enumerate(['5F', '4F', '3F', '2F', '1F']):
        text(d, (656, 116 + k * 14), s, rgb('#6a5a90'), 9)
        d.line((674, 122 + k * 14, 694, 122 + k * 14), fill=rgb('#a99ad8'))
    # the gates
    for gx in (760, 820):
        box(d, gx - 8, 226, gx + 8, 286, METAL, METAL_L, METAL_D)
        d.rectangle((gx - 6, 230, gx + 6, 236), fill=rgb('#a9d6bd'), outline=LINE)
    d.line((768, 258, 812, 258), fill=rgb('#dbe8f4'), width=3)
    d.line((828, 258, 860, 258), fill=rgb('#dbe8f4'), width=3)
    # the lifts
    for ex in (950, 1040):
        box(d, ex - 34, 110, ex + 34, WALL, METAL, METAL_L, METAL_D)
        d.line((ex, 112, ex, WALL), fill=LINE)
        d.rectangle((ex - 12, 94, ex + 12, 106), fill=rgb('#3c3858'), outline=LINE)
        text(d, (ex, 95), '1', rgb('#ffd38a'), 9, 'ma')
    d.rectangle((993, 176, 999, 190), fill=METAL_L, outline=LINE)
    d.ellipse((994, 178, 998, 182), fill=rgb('#ffd38a'))
    # a sofa and a big plant by the window
    box(d, 320, 240, 380, 262, rgb('#a6b8d8'), rgb('#c6d4ec'), rgb('#7e90b6'))
    d.rectangle((316, 226, 384, 242), fill=rgb('#a6b8d8'), outline=LINE)
    d.rectangle((326, 262, 330, 270), fill=LINE)
    d.rectangle((370, 262, 374, 270), fill=LINE)
    d.rectangle((640, 236, 676, 262), fill=rgb('#d9a07a'), outline=LINE)
    A.plant(d, 658, 236, 5, 14, 24)
    im = cut(im, LOBBY_HOLE)
    return bars_in(im, bars)


# ------------------------------------------------------------------ 2. the office (1400)
OFFICE_W = 1400
OFFICE_HOLE = (1060, 44, 1340, 196)
MY_DESK = 470


def office():
    im = room(OFFICE_W, 1200, 21)
    d = ImageDraw.Draw(im)
    bars = window(d, OFFICE_HOLE, (1130, 1200, 1270))
    # left: the lift's doors, the stairs to the roof, the water, the whiteboard
    box(d, 40, 110, 100, WALL, METAL, METAL_L, METAL_D)
    d.line((70, 112, 70, WALL), fill=LINE)
    d.rectangle((58, 94, 82, 106), fill=rgb('#3c3858'), outline=LINE)
    text(d, (70, 95), '3', rgb('#ffd38a'), 9, 'ma')
    door(d, 150, '계단 · 옥상', tone='#c9d1e4')
    d.rectangle((134, 200, 166, 206), fill=rgb('#6cc28a'), outline=LINE)                    # exit sign light
    box(d, 200, 186, 222, WALL - 2, rgb('#f4f6fa'), rgb('#ffffff'), METAL)                   # water purifier
    d.rectangle((204, 170, 218, 186), fill=rgb('#cfe8f4'), outline=LINE)
    box(d, 250, 92, 350, 168, rgb('#fdfdfb'), None, METAL)                                   # whiteboard
    d.rectangle((254, 96, 346, 164), outline=rgb('#dcdce6'))
    for k in range(4):
        d.line((262, 108 + k * 12, 300 + (k * 13) % 30, 108 + k * 12), fill=rgb('#8fa8d8'))
    d.rectangle((310, 120, 340, 150), outline=rgb('#e98a8a'))
    d.ellipse((318, 152, 330, 162), outline=rgb('#a99ad8'))                                  # the cat
    d.polygon([(319, 154), (320, 149), (323, 153)], outline=rgb('#a99ad8'))
    door(d, 400, '휴게실', glass=True)
    # the desks
    desk(d, 430, 540, things=(('monitor', 486), ('mug', 520), ('note', 470), ('papers', 440)), seed=2, lamp=False)
    desk(d, 556, 666, things=(('monitor', 606), ('cactus', 640), ('papers', 566)), seed=3)
    desk(d, 720, 830, things=(('monitor', 770), ('photo', 806), ('mug', 734)), seed=4, lamp=True)
    desk(d, 846, 956, things=(('monitor', 896), ('books', 920)), seed=5)
    # the printer on its cabinet
    box(d, 980, 230, 1040, WALL, rgb('#dcd8e8'), rgb('#f2eef8'), rgb('#a8a2c2'))
    box(d, 984, 194, 1036, 230, rgb('#eceaf2'), rgb('#ffffff'), rgb('#a8a2c2'))
    d.rectangle((990, 188, 1030, 196), fill=rgb('#fffdf6'), outline=LINE)
    d.rectangle((1010, 200, 1030, 210), fill=rgb('#3c3858'), outline=LINE)
    d.rectangle((990, 216, 1030, 222), fill=rgb('#c8c4da'), outline=LINE)
    # the lead's desk by the window, and a tall plant
    desk(d, 1150, 1270, things=(('monitor', 1200), ('monitor', 1236), ('papers', 1160)), seed=6, lamp=True)
    d.rectangle((1290, 232, 1316, 262), fill=rgb('#e2a07a'), outline=LINE)
    A.plant(d, 1303, 232, 9, 12, 22)
    # the clock, and the meeting room's door at the end
    d.ellipse((690, 52, 714, 76), fill=rgb('#fff8ec'), outline=LINE)
    d.line((702, 64, 702, 56), fill=LINE, width=2)
    d.line((702, 64, 708, 66), fill=LINE)
    door(d, 1372, '회의실', glass=True)
    im = cut(im, OFFICE_HOLE)
    im = bars_in(im, bars)
    # the chairs (in front of the desks: a picture of their own, drawn over the people's legs)
    return im


def office_front():
    """the office chairs, drawn in front of whoever sits in them (1400 x 360)"""
    im, d = canvas(OFFICE_W, H)
    for x, f in ((MY_DESK + 46, -1), (626, -1), (796, -1), (922, -1), (1222, -1)):
        chair(d, x, f)
    return im


# ------------------------------------------------------------------ 3. the meeting room (800)
MEET_W = 800
MEET_HOLE = (560, 50, 760, 200)


def meeting():
    im = room(MEET_W, 660, 31)
    d = ImageDraw.Draw(im)
    bars = window(d, MEET_HOLE, (660,))
    door(d, 50, None, glass=True)
    # the screen with the report on it, the whiteboard
    box(d, 120, 60, 300, 176, rgb('#3c3858'), None, LINE)
    d.rectangle((126, 66, 294, 170), fill=rgb('#f4f6fa'))
    text(d, (134, 72), '시험 보고서 — 표 3', rgb('#4a4070'), 10)
    for k in range(6):
        d.line((134, 94 + k * 11, 260, 94 + k * 11), fill=rgb('#c6cce0'))
    box(d, 330, 80, 500, 170, rgb('#fdfdfb'), None, METAL)
    for k in range(3):
        d.line((344, 100 + k * 16, 420 + k * 20, 100 + k * 16), fill=rgb('#8fa8d8'))
    # the long table (side on) and its chairs
    box(d, 160, 248, 640, 256, DESK, DESK_L, DESK_D)
    for lx in (190, 610):
        d.rectangle((lx - 4, 256, lx + 4, 318), fill=DESK_D, outline=LINE)
    for k in range(5):
        paper(im, 210 + k * 88, 242, 240 + k * 88, 248, '#fffdf6', '#c9b9cf')
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((470, 236, 478, 248), 2, fill=rgb('#8fc7dd'), outline=LINE)
    im = cut(im, MEET_HOLE)
    return bars_in(im, bars)


def meeting_front():
    im, d = canvas(MEET_W, H)
    for x in (230, 330, 430, 530):
        chair(d, x, -1 if x < 400 else 1)
    return im


# ------------------------------------------------------------------ 4. the break room (800)
BREAK_W = 800
BREAK_HOLE = (470, 50, 650, 190)


def break_room():
    im = room(BREAK_W, 560, 41, carpet=False)
    d = ImageDraw.Draw(im)
    bars = window(d, BREAK_HOLE, (560,))
    door(d, 50, None, glass=True)
    # the counter: the coffee machine, the kettle, cups
    box(d, 110, 214, 330, WALL, rgb('#e8dcef'), rgb('#f8f2fa'), rgb('#b8a8cc'))
    d.rectangle((106, 208, 334, 216), fill=DESK_L, outline=LINE)
    box(d, 150, 150, 200, 208, rgb('#4a4466'), rgb('#6a6488'), LINE)            # coffee machine
    d.rectangle((158, 158, 192, 172), fill=rgb('#cfe8c8'), outline=LINE)
    for k in range(3):
        d.ellipse((160 + k * 11, 178, 166 + k * 11, 184), fill=rgb(['#ffd38a', '#f29fb8', '#fffaf2'][k]), outline=LINE)
    d.rectangle((166, 190, 184, 206), fill=rgb('#2e2a44'))
    d.rounded_rectangle((220, 184, 246, 208), 4, fill=rgb('#f4f6fa'), outline=LINE)   # kettle
    for k in range(4):
        d.rounded_rectangle((262 + k * 14, 196, 272 + k * 14, 208), 2, fill=rgb('#fffaf2'), outline=LINE)
    # cupboards over it, the board
    box(d, 110, 60, 330, 120, DESK, DESK_L, DESK_D)
    d.line((220, 60, 220, 120), fill=DESK_D)
    box(d, 350, 80, 430, 150, rgb('#e2c4a8'), None, rgb('#b38e7a'))
    for k, (px, py) in enumerate(((356, 86), (392, 90), (360, 118))):
        paper(im, px, py, px + 30, py + 26, ['#fffdf6', '#fff09a', '#dbe8f4'][k], '#c9b9cf')
    d = ImageDraw.Draw(im)
    # a small round table and two chairs, the fridge, the vending machine
    d.ellipse((480, 244, 600, 256), fill=DESK, outline=LINE)
    d.rectangle((536, 256, 544, 316), fill=DESK_D, outline=LINE)
    d.ellipse((510, 312, 570, 320), fill=DESK_D, outline=LINE)
    box(d, 670, 110, 730, WALL, rgb('#f4f6fa'), rgb('#ffffff'), METAL)              # fridge
    d.line((670, 170, 730, 170), fill=LINE)
    d.rectangle((720, 128, 724, 160), fill=METAL_D)
    paper(im, 680, 120, 706, 136, '#fffdf6', '#c9b9cf')
    d = ImageDraw.Draw(im)
    box(d, 744, 100, 796, WALL, rgb('#e98a8a'), rgb('#f6aaaa'), rgb('#b8606a'))     # vending
    d.rectangle((750, 110, 790, 190), fill=rgb('#dbe8f4'), outline=LINE)
    for row in range(4):
        for k in range(4):
            d.rectangle((752 + k * 10, 114 + row * 19, 758 + k * 10, 128 + row * 19), fill=rgb(['#ffd38a', '#a9d6bd', '#8fc7dd', '#fffaf2'][(k + row) % 4]), outline=LINE)
    im = cut(im, BREAK_HOLE)
    return bars_in(im, bars)


def break_front():
    im, d = canvas(BREAK_W, H)
    for x, f in ((486, 1), (594, -1)):
        chair(d, x, f)
    return im


# ------------------------------------------------------------------ 5. the roof (1000 x 480, outdoors)
ROOF_W, ROOF_H, ROOF_FLOOR = 1000, 480, 446


def roof():
    """the roof's own things over the sky and the far town (map layers): the stairhouse,
    the parapet and its rail, units, the water tank, a chair, planters"""
    im, d = canvas(ROOF_W, ROOF_H)
    # the floor (concrete)
    y0 = ROOF_FLOOR - 70
    y, x = np.mgrid[0:ROOF_H - y0, 0:ROOF_W].astype(float)
    fl = ramp(np.clip(0.3 + 0.7 * y / (ROOF_H - y0), 0, 1), smooth(['#c9c0d8', '#d7cfe2', '#e2dcea', '#d0c8de'], 10), 0.8)
    a = np.array(im)
    a[y0:, :, :3] = fl
    a[y0:, :, 3] = 255
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    r = random.Random(51)
    for k in range(0, ROOF_W, 80):
        d.line((k, y0, k - 26, ROOF_H), fill=mix(rgb('#d7cfe2'), LINE, 0.14))
    for _ in range(1600):
        px, py = r.randint(0, ROOF_W - 1), r.randint(y0, ROOF_H - 1)
        d.point((px, py), fill=mix(im.getpixel((px, py))[:3], LINE, 0.12))
    # the parapet (a low wall) with a rail on it
    d.rectangle((0, y0 - 34, ROOF_W, y0), fill=rgb('#d8d0e4'), outline=LINE)
    d.line((0, y0 - 30, ROOF_W, y0 - 30), fill=rgb('#ece6f2'))
    d.line((0, y0 - 74, ROOF_W, y0 - 74), fill=METAL_D, width=3)
    for k in range(0, ROOF_W, 46):
        d.line((k, y0 - 74, k, y0 - 34), fill=METAL_D, width=2)
    # the stairhouse with its door (left)
    box(d, 0, y0 - 190, 150, y0, rgb('#e2dcea'), rgb('#f2eef6'), rgb('#b8b0cc'))
    d.rectangle((0, y0 - 198, 158, y0 - 190), fill=rgb('#c9c0d8'), outline=LINE)
    box(d, 60, y0 - 140, 110, y0, METAL, METAL_L, METAL_D)
    d.rectangle((98, y0 - 76, 104, y0 - 64), fill=METAL_D, outline=LINE)
    d.rectangle((62, y0 - 160, 108, y0 - 148), fill=rgb('#fffaf2'), outline=LINE)
    text(d, (85, y0 - 161), '옥상', rgb('#5a4a78'), 9, 'ma')
    # units (two), the water tank on its stand
    for ux in (300, 380):
        box(d, ux, y0 - 50, ux + 64, y0 + 4, rgb('#eceaf2'), rgb('#ffffff'), rgb('#a8a2c2'))
        d.ellipse((ux + 8, y0 - 42, ux + 46, y0 - 4), fill=rgb('#c8c4da'), outline=LINE)
        for k in range(4):
            d.line((ux + 27, y0 - 23, ux + 27 + (14 if k % 2 else -14), y0 - 23 + (10 if k < 2 else -10)), fill=METAL_D)
    box(d, 820, y0 - 150, 960, y0 - 60, rgb('#a9c6dc'), rgb('#c9dcec'), rgb('#7e9ab6'))
    for k in range(3):
        d.line((820, y0 - 120 + k * 22, 960, y0 - 120 + k * 22), fill=rgb('#8eaac4'))
    for lx in (830, 950):
        d.line((lx, y0 - 60, lx, y0), fill=METAL_D, width=4)
    # an old chair, the planters of spring onions
    d.rectangle((560, y0 - 24, 596, y0 - 20), fill=DESK, outline=LINE)
    d.rectangle((590, y0 - 54, 596, y0 - 22), fill=DESK, outline=LINE)
    d.line((564, y0 - 20, 562, y0 + 6), fill=DESK_D, width=2)
    d.line((592, y0 - 20, 594, y0 + 6), fill=DESK_D, width=2)
    for k in range(3):
        bx = 660 + k * 44
        box(d, bx, y0 - 18, bx + 38, y0 + 4, rgb('#fbfbff'), None, rgb('#c8c4da'))
        for j in range(6):
            d.line((bx + 5 + j * 6, y0 - 18, bx + 3 + j * 6 + (j % 2) * 3, y0 - 40 - (j * 7) % 10), fill=rgb('#83b9a8'), width=2)
    return im


def roof_far():
    """the far side of the estate seen from up here (1000 x 200, scrolls a little)"""
    im = outside(1000, 200)
    a = np.array(im)
    a[:118, :, 3] = 0                     # only the roofs and chimney: the sky is the map's
    return Image.fromarray(a)


# ------------------------------------------------------------------ the close-ups (240 x 150)
def bg(tones=('#d8d0e8', '#e8e0f0', '#f6f0f6')):
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    t = np.clip(0.5 + 0.5 * np.cos((x - 120) / 160) * np.cos((y - 70) / 120), 0, 1)
    return Image.fromarray(ramp(t, smooth(list(tones), 8), 0.8).astype(np.uint8)).convert('RGBA')


def pc(icons):
    """the screen of the work PC: a bezel round a pale desktop (and its icons, or a window)"""
    im = bg(('#4a4466', '#5a5478', '#6a6488'))
    d = ImageDraw.Draw(im)
    d.rectangle((4, 4, IW - 5, IH - 5), fill=rgb('#2e2a44'), outline=LINE)
    d.rectangle((8, 8, IW - 9, IH - 9), fill=rgb('#dfe9f4'))
    if icons:
        y, x = np.mgrid[0:IH - 16, 0:IW - 16].astype(float)
        wp = ramp(np.clip(y / (IH - 16), 0, 1), smooth(['#bcd0ec', '#d2e0f2', '#e6eef8'], 8), 0.6)
        im.paste(Image.fromarray(wp.astype(np.uint8)).convert('RGBA'), (8, 8))
        d = ImageDraw.Draw(im)
        names = ['메일', '시험 데이터', '보고서', '문서 비교', '파일 정보', '오후 할 일']
        cols = ['#f29fb8', '#ffd38a', '#8fc7dd', '#a9d6bd', '#c3a6e6', '#e98a8a']
        for i, (n, c) in enumerate(zip(names, cols)):
            cx, cy = 36 + (i % 3) * 52, 26 + (i // 3) * 48
            d.rounded_rectangle((cx - 12, cy - 10, cx + 12, cy + 10), 4, fill=rgb(c), outline=LINE)
            d.rectangle((cx - 6, cy - 4, cx + 6, cy + 4), fill=rgb('#fffaf2'))
            text(d, (cx, cy + 13), n, rgb('#3c3858'), 8, 'ma')
        d.rectangle((8, IH - 22, IW - 9, IH - 9), fill=rgb('#c6d2e6'))
        text(d, (IW - 14, IH - 21), '09:14', rgb('#3c3858'), 8, 'ra')
    else:
        d.rectangle((10, 10, IW - 11, 20), fill=rgb('#9fb8d6'))
        for k in range(3):
            d.ellipse((IW - 34 + k * 8, 12, IW - 28 + k * 8, 18), fill=rgb(['#ffd38a', '#a9d6bd', '#e98a8a'][k]))
        d.rectangle((10, 20, IW - 11, IH - 11), fill=rgb('#fbfcff'))
    return im


def printer_front():
    im = bg()
    d = ImageDraw.Draw(im)
    box(d, 30, 10, 210, 146, rgb('#eceaf2'), rgb('#ffffff'), rgb('#a8a2c2'))
    d.rectangle((84, 14, 160, 48), fill=rgb('#3c3858'), outline=LINE)
    d.rectangle((88, 18, 156, 44), fill=rgb('#cfe8c8'))
    for k in range(3):
        d.ellipse((168 + k * 12, 24, 176 + k * 12, 32), fill=rgb(['#a9d6bd', '#ffd38a', '#e98a8a'][k]), outline=LINE)
    d.rectangle((40, 60, 200, 110), fill=rgb('#dcd8e8'), outline=LINE)
    d.rectangle((110, 98, 130, 104), fill=rgb('#a8a2c2'), outline=LINE)
    d.rectangle((50, 116, 190, 140), fill=rgb('#d0cce0'), outline=LINE)
    d.line((100, 128, 140, 128), fill=LINE, width=2)
    text(d, (44, 62), '앞 덮개', rgb('#8a84a8'), 8)
    return im


def printer_open():
    im = bg()
    d = ImageDraw.Draw(im)
    box(d, 30, 10, 210, 146, rgb('#eceaf2'), rgb('#ffffff'), rgb('#a8a2c2'))
    d.rectangle((40, 40, 200, 110), fill=rgb('#4a4466'), outline=LINE)          # the inside
    for k in range(4):
        d.rectangle((48, 48 + k * 14, 192, 52 + k * 14), fill=rgb('#6a6488'))
    d.rectangle((60, 92, 180, 104), fill=rgb('#2e2a44'), outline=LINE)          # the roller
    d.polygon([(30, 110), (210, 110), (220, 146), (20, 146)], fill=rgb('#dcd8e8'), outline=LINE)   # the cover, down
    return im


def printer_paper():
    im, d = canvas(100, 40)
    d.polygon([(4, 30), (20, 6), (46, 14), (62, 2), (96, 12), (92, 36), (60, 30), (34, 38)], fill=rgb('#fffdf6'), outline=LINE)
    d.line((22, 10, 40, 30), fill=rgb('#d9d2e6'))
    d.line((60, 6, 70, 30), fill=rgb('#d9d2e6'))
    d.line((30, 20, 80, 22), fill=rgb('#c6cce0'))
    return im


def coffee_machine():
    im = bg(('#d8c8d8', '#e8dce6', '#f6eef2'))
    d = ImageDraw.Draw(im)
    box(d, 50, 6, 190, 146, rgb('#4a4466'), rgb('#6a6488'), LINE)
    d.rectangle((64, 16, 176, 48), fill=rgb('#cfe8c8'), outline=LINE)
    text(d, (120, 26), '원하는 커피를 고르세요', rgb('#3c3858'), 8, 'ma')
    d.rounded_rectangle((70, 60, 116, 90), 4, fill=rgb('#fffaf2'), outline=LINE)
    text(d, (93, 70), '한 잔', rgb('#3c3858'), 9, 'ma')
    d.rounded_rectangle((124, 60, 170, 90), 4, fill=rgb('#ffd38a'), outline=LINE)
    text(d, (147, 70), '진하게', rgb('#3c3858'), 9, 'ma')
    d.rectangle((96, 100, 144, 140), fill=rgb('#2e2a44'), outline=LINE)
    d.rounded_rectangle((108, 116, 132, 140), 3, fill=rgb('#fffaf2'), outline=LINE)
    return im


# ------------------------------------------------------------------ the team (DEV 0.0.7 hair standard)
tones = ST.tones
TEAM = {
    # 지훈: my age, the desk next to mine; a cardigan, untidy parted hair
    'jihoon': dict(h=1.02, girth=1.06, hair='part', coat='short', act='work', gait=0.95, head=9.8,
                   tones=tones(skin=('#efbea8', '#fcd6c0', '#cc9486'), hair=('#3a2e3e', '#56475a', '#281f2c'), coat=('#8a9a70', '#a8b88e', '#6e7c58'), extra=('#f4eee6', '#ffffff', '#cfc6bc'), pants=('#4e4c66', '#646280', '#3a3850'))),
    # 팀장님: forties, short neat hair with some grey, glasses, a long grey cardigan
    'team-lead': dict(h=0.98, girth=1.0, hair='swept', salt=True, coat='long', act='work', glasses=True, gait=0.9, head=9.6,
                      tones=tones(hair=('#3f3448', '#5a4c64', '#2c2436'), hairb=('#9a94a6', '#b2acbc', '#7e778c'), coat=('#8c8aa4', '#aaa8c2', '#6e6c88'), extra=('#f6e6ea', '#ffffff', '#d6c4ca'), pants=('#3f3a58', '#55507a', '#2c2840'))),
    # 유나: the test data is hers; a bob, a soft pink sweater
    'yuna': dict(h=0.96, girth=0.94, hair='bob', coat='short', act='work', gait=1.0, head=9.4,
                 tones=tones(hair=('#4a3442', '#664a5c', '#34242e'), coat=('#e8a8b8', '#f6c4d0', '#c8889a'), pants=('#5a5878', '#706e90', '#46445e'))),
    # 서준: the newest; a fringe, a navy hoodie under an open shirt
    'seojun': dict(h=1.04, girth=0.92, hair='fringe', coat='short', act='look', gait=1.15, stride=0.52, head=9.4,
                   tones=tones(hair=('#2c2436', '#4a3d5a', '#1e1828'), coat=('#5a6aa8', '#7a8ac4', '#465490'), pants=('#3f3a58', '#55507a', '#2c2840'), shoes=('#e8e4ec', '#ffffff', '#bab4c6'))),
}


def memory_images():
    def crop(key, box_, under=None):
        im = Image.open(os.path.join(A.OUT, key + '.png')).convert('RGBA')
        out = Image.new('RGBA', im.size, rgb('#dfe6f4') + (255,))
        if under is not None:
            out.alpha_composite(under.resize(im.size))
        out.alpha_composite(im)
        return out.crop(box_).resize((240, 150), Image.NEAREST)
    view = outside(1400, 360)
    save(crop(O + 'office', (420, 172, 660, 322), view), 'ui/memory-office-desk')
    save(pc(True).resize((240, 150)), 'ui/memory-office-pc')
    save(crop(O + 'office', (930, 160, 1090, 260), view), 'ui/memory-office-printer')
    save(crop(O + 'break', (120, 130, 360, 280), outside(800, 360)), 'ui/memory-office-coffee')
    save(crop(O + 'break', (440, 150, 680, 300), outside(800, 360)), 'ui/memory-office-lunch')
    sky = outside(1000, 480)
    rf = Image.open(os.path.join(A.OUT, O + 'roof.png')).convert('RGBA')
    sky.alpha_composite(Image.open(os.path.join(A.OUT, O + 'roof-far.png')).convert('RGBA'), (0, 70))
    sky.alpha_composite(rf)
    save(sky.crop((520, 220, 900, 457)).resize((240, 150), Image.NEAREST), 'ui/memory-office-roof')
    eve = view.copy()
    tint = Image.new('RGBA', eve.size, (255, 170, 120, 90))
    eve.alpha_composite(tint)
    save(crop(O + 'office', (1060, 120, 1300, 270), eve), 'ui/memory-office-evening')


# ---------------------------------------------------------------- DEV 0.0.9: light and depth

def _blur(a, r):
    if r <= 0:
        return a
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)); k /= k.sum()
    pad = 3 * r
    b = np.pad(a, ((pad, pad), (0, 0)), mode='edge')
    b = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, b)
    b = np.pad(b, ((0, 0), (pad, pad)), mode='edge')
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, b)

def finish(im, wall_y, light_xs, glossy=False, seed=0):
    """DEV 0.0.9: the offices' light and depth, put over a finished room picture (shapes, ids and
    holes untouched): the ceiling's edge and the upper wall a little in shade, the light pooled
    under the lamps and near the windows, the wall's foot shaded where it meets the floor, the
    floor darker away from the light, on glossy floors a soft reflection of the wall, and a fine
    texture so the big pale planes are not flat."""
    a = np.asarray(im.convert('RGBA')).astype(float)
    rgb_, al = a[..., :3], a[..., 3:4]
    h, w = rgb_.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(float)
    pools = np.zeros((h, w))
    for lx, k in light_xs:
        pools += k * np.exp(-(((x - lx) / 260) ** 2 + ((y - wall_y * 0.55) / 230) ** 2))
    pools = np.clip(pools, 0, 1)
    shade = np.zeros((h, w))
    shade += 0.24 * np.clip(1 - y / (wall_y * 0.62), 0, 1) ** 1.4                        # under the ceiling
    shade += 0.2 * np.exp(-((y - wall_y) / 9) ** 2) * (y < wall_y)                       # the wall's foot
    fy = np.clip((y - wall_y) / max(1, h - wall_y), 0, 1)
    shade += (y >= wall_y) * (0.08 + 0.2 * fy) * (1 - 0.6 * pools) + (y >= wall_y) * 0.12 * np.exp(-((y - wall_y) / 7) ** 2)                       # the floor
    shade += (y < wall_y) * 0.12 * (1 - pools)                                            # wall away from light
    lift = 0.14 * pools                                                                    # warm light in the pools
    warm = np.array([255, 244, 226], float)
    cool = np.array([92, 86, 140], float)
    out = rgb_ * (1 - shade[..., None]) + cool * (shade[..., None] * 0.25)
    out = out * (1 - lift[..., None]) + warm * lift[..., None]
    if glossy:                                                                             # a soft, faint mirror
        band = rgb_[max(0, 2 * wall_y - h):wall_y][::-1]
        refl = np.zeros_like(rgb_)
        refl[wall_y:wall_y + band.shape[0]] = band[: h - wall_y]
        rb = np.dstack([_blur(refl[..., c], 2) for c in range(3)])
        k = (y >= wall_y) * np.clip(1 - (y - wall_y) / 56, 0, 1) * 0.28
        out = out * (1 - k[..., None]) + rb * k[..., None]
    rnd = np.random.default_rng(seed)
    grain = (rnd.random((h, w)) - 0.5) * 5                                                 # fine texture
    out = out + grain[..., None]
    out = np.clip(out, 0, 255)
    res = np.concatenate([out, al], axis=2).astype(np.uint8)
    res[al[..., 0] == 0] = 0
    return Image.fromarray(res, 'RGBA')


LAMPS = lambda w, k: [(cx, k) for cx in range(90, w, 180)]


def main():
    save(finish(lobby(), WALL, [(150, 0.8)] + LAMPS(1100, 0.12), glossy=True, seed=1), O + 'lobby')
    save(outside(300, 240), O + 'lobby-outside')
    save(finish(office(), WALL, LAMPS(OFFICE_W, 0.1) + [(1200, 0.6)], seed=2), O + 'office')
    save(office_front(), O + 'office-front')
    save(outside(320, 200), O + 'office-outside')
    save(finish(meeting(), WALL, LAMPS(800, 0.1) + [(650, 0.6)], seed=3), O + 'meeting')
    save(meeting_front(), O + 'meeting-front')
    save(outside(240, 200), O + 'meeting-outside')
    save(finish(break_room(), WALL, LAMPS(800, 0.1) + [(330, 0.7)], glossy=True, seed=4), O + 'break')
    save(break_front(), O + 'break-front')
    save(outside(220, 200), O + 'break-outside')
    save(roof(), O + 'roof')
    save(roof_far(), O + 'roof-far')
    save(pc(True), 'inspect/pc-desktop')
    save(pc(False), 'inspect/pc-window')
    save(printer_front(), 'inspect/printer-front')
    save(printer_open(), 'inspect/printer-open')
    save(printer_paper(), 'inspect/printer-paper')
    save(coffee_machine(), 'inspect/coffee-machine')
    for k, sp in TEAM.items():
        save(ST.people_sheet(sp), 'characters/' + k)
        save(ST.people_sheet(dict(sp, sits=True)), 'characters/' + k + '-sit')
    memory_images()


if __name__ == '__main__':
    main()
