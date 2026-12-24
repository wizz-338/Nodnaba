"""NOTHING HAPPENED DEV 0.0.4 - the corner shop: TEMPORARY art painted in code.

    python3 scripts/nothing-happened-store.py      (also run by nothing-happened-assets.py)

Everything is drawn here; no outside picture is used, no real brand appears
(the goods are made-up names). Writes src/nothing-happened/assets/temp/...:
  backgrounds/store-2026/room, outside, counter   the shop and what is seen through its window
  objects/radio, radio-on                         the radio on the counter
  inspect/radio-*, battery, store close-ups       the close-ups (240 x 150)
  items/<the new items>                           the bag's pictures (48 x 48)
A winter morning: warm ivory, old wood, soft orange, light purple shadows,
sky blue through the window. Light comes in from the window on the left.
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
text = ST.text
IW, IH = 240, 150

W, H, WALL = 960, 360, 262           # the room, and where the wall meets the floor
HOLE = (136, 46, 300, 196)           # the front window (see data/maps.js)
IVORY, IVORY2 = rgb('#fff3e0'), rgb('#f6dfc6')
WOOD, WOOD_L, WOOD_D = rgb('#b9825f'), rgb('#dba57a'), rgb('#8a5a4a')
SHADE = rgb('#a593c9')
ORANGE = rgb('#ffb27a')


def noisy(d, box_, base, k, seed, n=None):
    """old surfaces: a few specks, a little lighter and darker"""
    x0, y0, x1, y1 = box_
    r = random.Random(seed)
    for _ in range(n or int((x1 - x0) * (y1 - y0) / 60)):
        d.point((r.randint(x0, x1), r.randint(y0, y1)), fill=mix(base, LINE if r.random() < 0.5 else (255, 250, 240), k))


def grain(d, box_, base, seed, every=5):
    """wood: uneven lines along it"""
    x0, y0, x1, y1 = box_
    r = random.Random(seed)
    for yy in range(y0 + 2, y1, every):
        x = x0
        while x < x1:
            ln = r.randint(14, 60)
            d.line((x, yy + r.choice((0, 0, 1)), min(x1, x + ln), yy), fill=mix(base, LINE, 0.18 + r.random() * 0.1))
            x += ln + r.randint(4, 20)


# ------------------------------------------------------------------ the room
def room():
    y, x = np.mgrid[0:H, 0:W].astype(float)
    # warm round the window and the heater, lilac in the far corners and under the ceiling
    t = 0.75 * np.exp(-(((x - 220) / 360) ** 2 + ((y - 150) / 260) ** 2)) + 0.35 * np.exp(-(((x - 900) / 140) ** 2 + ((y - 240) / 120) ** 2))
    wall = ramp(np.clip(t, 0, 1), smooth(['#b9a6d6', '#d6bfdc', '#efd6d8', '#fde6d6', '#fff3e0'], 13), 0.8)
    ty = (y - WALL) / (H - WALL)
    fl = ramp(np.clip(0.75 * t + 0.25 * ty, 0, 1), smooth(['#b09ac4', '#cdb3c6', '#e9cdc6', '#f8e0cc', '#fff0dc'], 11), 0.8)
    a = np.where((y >= WALL)[..., None], fl, wall)
    im = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    px = im.load()
    # old floor tiles, worn paler where people walk (in front of the counter)
    for ty_, yy in enumerate((WALL + 10, WALL + 24, WALL + 42, WALL + 66, WALL + 96)):
        for bx in range(W):
            if yy < H:
                px[bx, yy] = mix(px[bx, yy][:3], LINE, 0.16) + (255,)
    for k in range(-12, 30):
        d.line((W / 2 + (k - 9) * 40, WALL, W / 2 + (k - 9) * 58, H), fill=mix(rgb('#e9cdc6'), LINE, 0.14))
    worn = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(worn).ellipse((420, 300, 820, 380), fill=(255, 248, 236, 46))
    im.alpha_composite(worn)
    d = ImageDraw.Draw(im)
    # skirting board
    d.rectangle((0, WALL - 8, W, WALL), fill=rgb('#e7cbbd'))
    d.line((0, WALL - 9, W, WALL - 9), fill=WOOD_D)
    d.line((0, WALL, W, WALL), fill=LINE)
    # ceiling, two long lamps (one flickers a little: drawn a shade dimmer)
    d.rectangle((0, 0, W, 16), fill=rgb('#c7b4dc'), outline=LINE)
    for cx, lit in ((420, '#fff8e8'), (760, '#f4ecdc')):
        d.rectangle((cx - 60, 16, cx + 60, 22), fill=rgb(lit), outline=LINE)
    # the glass door, on the left
    box(d, 30, 74, 128, WALL, WOOD, WOOD_L, WOOD_D)
    d.rectangle((40, 84, 118, WALL - 4), fill=rgb('#cfe0f2'), outline=LINE)
    for yy in range(90, WALL - 6, 7):
        d.line((42, yy, 116, yy - 22), fill=rgb('#e3eefa'))
    d.rectangle((40, 150, 118, 162), fill=rgb('#fff6e8'), outline=LINE)
    text(d, (79, 151), '어서 오세요', rgb('#b06a5a'), 11, 'ma')
    d.rectangle((108, 168, 114, 196), fill=rgb('#e8c58a'), outline=LINE)   # the handle
    d.ellipse((52, 42, 74, 60), fill=rgb('#f7d27a'), outline=LINE)          # the bell over it
    d.line((63, 28, 63, 42), fill=LINE)
    # the front window and its sill (the hole is cut out at the end)
    x0, y0, x1, y1 = HOLE
    for k, c in ((8, LINE), (7, WOOD_L), (3, WOOD)):
        d.rectangle((x0 - k, y0 - k, x1 + k, y1 + k), fill=c)
    d.rectangle((x0 - 10, y1 + 6, x1 + 10, y1 + 12), fill=WOOD_L, outline=LINE)
    # a little plant and a cat figurine on the sill
    A.plant(d, 160, y1 + 6, 31, 8, 14)
    d.ellipse((268, y1 - 4, 282, y1 + 6), fill=rgb('#fff6ec'), outline=LINE)
    d.polygon([(270, y1 - 2), (272, y1 - 8), (275, y1 - 3)], fill=rgb('#fff6ec'), outline=LINE)
    # under the window: a rack of newspapers and a crate of tangerines
    box(d, 150, 214, 296, WALL - 1, rgb('#e2c4a8'), rgb('#f6dcc0'), rgb('#b38e7a'))
    for k in range(5):
        d.rectangle((156 + k * 27, 206 - (k % 2) * 3, 178 + k * 27, 228), fill=rgb('#f8f2e6'), outline=LINE)
        d.line((159 + k * 27, 212, 175 + k * 27, 212), fill=rgb('#9a8fb8'))
    for k in range(9):
        d.ellipse((222 + (k % 5) * 13, 228 + (k // 5) * 9, 234 + (k % 5) * 13, 240 + (k // 5) * 9), fill=ORANGE, outline=LINE)
    # the wall clock
    d.ellipse((304, 40, 332, 68), fill=rgb('#fff8ec'), outline=LINE)
    d.ellipse((307, 43, 329, 65), outline=WOOD)
    d.line((318, 54, 318, 45), fill=LINE, width=2)
    d.line((318, 54, 324, 57), fill=LINE)
    # the snack shelves
    box(d, 336, 96, 446, WALL - 1, rgb('#d9b293'), rgb('#f2cfae'), WOOD_D)
    r = random.Random(12)
    goods = ['#f29fb8', '#ffd38a', '#8fc7dd', '#a9d6bd', '#c3a6e6', '#ffb27a', '#fff3c8', '#e98a8a']
    for row, yy in enumerate((104, 140, 176, 212)):
        d.rectangle((338, yy + 30, 444, yy + 33), fill=WOOD_L, outline=LINE)
        bx = 341
        while bx < 438:
            bw, bh = r.randint(8, 15), r.randint(16, 26)
            c = rgb(r.choice(goods))
            d.rectangle((bx, yy + 30 - bh, bx + bw, yy + 30), fill=c, outline=LINE)
            d.line((bx + 2, yy + 34 - bh, bx + bw - 2, yy + 34 - bh), fill=mix(c, (255, 255, 255), 0.5))
            bx += bw + r.randint(1, 3)
        for tx in (346, 380, 414):                     # handwritten price tags
            d.rectangle((tx, yy + 34, tx + 16, yy + 40), fill=rgb('#fffdf6'), outline=rgb('#c9a98f'))
            d.line((tx + 3, yy + 37, tx + 12 + r.randint(-2, 2), yy + 37), fill=rgb('#5a4377'))
    # the owner's father: a photo in a frame, above the shelves' end
    box(d, 432, 50, 460, 82, WOOD_D, WOOD_L, LINE)
    d.rectangle((436, 54, 456, 78), fill=rgb('#e9dcc6'))
    d.rectangle((438, 68, 454, 78), fill=rgb('#c9b39a'))
    d.ellipse((442, 58, 450, 66), fill=rgb('#b0907c'))
    # the battery and odds-and-ends rack (a pegboard)
    box(d, 468, 112, 522, 220, rgb('#efe0cf'), rgb('#fff6ea'), rgb('#c9b39a'))
    for yy in range(118, 216, 8):
        for xx in range(474, 518, 8):
            d.point((xx, yy), fill=rgb('#c9b39a'))
    for k, (xx, yy, c) in enumerate(((474, 122, '#ffd38a'), (494, 122, '#ffd38a'), (474, 150, '#8fc7dd'), (496, 150, '#f29fb8'), (476, 180, '#a9d6bd'), (498, 182, '#fff3c8'))):
        d.line((xx + 8, yy - 3, xx + 8, yy), fill=LINE)
        d.rectangle((xx, yy, xx + 16, yy + 22), fill=rgb(c), outline=LINE)
        d.rectangle((xx + 4, yy + 6, xx + 12, yy + 16), fill=rgb('#fffaf2'))
    # the broadcast schedule, taped up
    paper(im, 528, 70, 556, 116, '#fbf2dc', '#d6bfa2', 6, 9)
    d = ImageDraw.Draw(im)
    d.rectangle((538, 66, 546, 72), fill=rgb('#f4e6b8'))
    # behind the counter: a shelf with tea and cups, a small mirror
    d.rectangle((566, 126, 800, 130), fill=WOOD_L, outline=LINE)
    for k in range(10):
        c = rgb(goods[k % len(goods)])
        d.rectangle((572 + k * 22, 106 - (k % 3) * 2, 588 + k * 22, 126), fill=c, outline=LINE)
    d.rectangle((566, 168, 800, 172), fill=WOOD_L, outline=LINE)
    for k in range(7):
        d.rounded_rectangle((574 + k * 32, 150, 590 + k * 32, 168), 3, fill=rgb('#fffaf0'), outline=LINE)
    # on the counter (its top and front are their own picture, drawn in front
    # of the owner; what stands on it reaches down behind its near edge)
    # the old cash register
    box(d, 572, 200, 612, 234, rgb('#cfc6e6'), rgb('#efe9fb'), rgb('#9a8fc4'))
    d.rectangle((576, 188, 606, 202), fill=rgb('#a9a0cc'), outline=LINE)
    d.rectangle((580, 191, 602, 198), fill=rgb('#cfe8c8'))
    for k in range(4):
        for j in range(2):
            d.rectangle((578 + k * 8, 207 + j * 8, 583 + k * 8, 212 + j * 8), fill=rgb('#fffaf2'), outline=LINE)
    # the ledger, open, and receipts on a spike
    d.polygon([(716, 232), (758, 232), (762, 226), (712, 226)], fill=rgb('#fbf2dc'), outline=LINE)
    d.line((737, 226, 737, 232), fill=rgb('#c9a98f'))
    d.line((770, 232, 770, 206), fill=LINE)
    for k in range(3):
        d.rectangle((765, 210 + k * 5, 776, 214 + k * 5), fill=rgb('#fffdf6'), outline=rgb('#c9a98f'))
    # the drinks fridge: its own cooler light
    box(d, 804, 92, 860, WALL - 1, rgb('#dfe7f3'), rgb('#ffffff'), rgb('#9fb0cc'))
    d.rectangle((810, 100, 854, WALL - 12), fill=rgb('#c8f0f4'), outline=LINE)
    for row, yy in enumerate((122, 156, 190, 224)):
        d.line((810, yy, 854, yy), fill=rgb('#9fb0cc'))
        for k in range(5):
            c = rgb(['#ffffff', '#ffd38a', '#a9d6bd', '#f29fb8', '#8fc7dd'][(k + row) % 5])
            d.rounded_rectangle((813 + k * 8, yy - 18, 818 + k * 8, yy - 1), 2, fill=c, outline=LINE)
    d.line((850, 140, 850, 170), fill=LINE, width=2)
    # the calendar
    paper(im, 862, 66, 880, 100, '#fffdf6', '#d9b9a8', 0, 5)
    d = ImageDraw.Draw(im)
    d.rectangle((862, 66, 880, 72), fill=rgb('#e98a8a'))
    for k in range(12):
        d.point((865 + (k % 4) * 4, 77 + (k // 4) * 6), fill=LINE)
    d.ellipse((868, 82, 874, 88), outline=rgb('#e05a6a'))
    # the little heater, glowing, and the low table with cups and the thermos
    box(d, 880, 226, 904, WALL - 2, rgb('#efe4d8'), rgb('#ffffff'), rgb('#c9b39a'))
    for k in range(3):
        d.line((884, 232 + k * 7, 900, 232 + k * 7), fill=rgb('#ff8f5a'), width=2)
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for k in range(10):
        gd.ellipse((892 - 60 + k * 5, 244 - 30 + k * 3, 892 + 60 - k * 5, 244 + 30 - k * 3), fill=(255, 170, 110, 6 + k))
    im.alpha_composite(glow)
    d = ImageDraw.Draw(im)
    box(d, 906, 226, 950, 232, WOOD_L, None, WOOD_D)
    d.line((910, 232, 910, WALL), fill=WOOD_D, width=2)
    d.line((946, 232, 946, WALL), fill=WOOD_D, width=2)
    d.rounded_rectangle((912, 200, 924, 226), 3, fill=rgb('#e98a8a'), outline=LINE)
    for k in range(3):
        d.rectangle((928 + k * 1, 212 - k * 4, 936 + k * 1, 226 - k * 4), fill=rgb('#fffdf6'), outline=LINE)
    d.line((939, 196, 944, 200), fill=rgb('#e98a8a'), width=2)     # a cloth hung on the heater's side
    d.rectangle((900, 236, 906, 250), fill=rgb('#fffaf2'), outline=LINE)
    # a small wooden stool by the heater, where he sits when it is quiet
    d.rectangle((852, 270, 876, 274), fill=WOOD_L, outline=LINE)
    d.line((855, 274, 853, 296), fill=WOOD_D, width=2)
    d.line((873, 274, 875, 296), fill=WOOD_D, width=2)
    # the window: cut out, the street shows through (the map's window layers)
    a = np.array(im)
    a[y0:y1 + 1, x0:x1 + 1] = 0
    a[y0:y1 + 1, 216:221] = np.array(list(WOOD) + [255])     # the window's middle bar
    a[118:122, x0:x1 + 1] = np.array(list(WOOD) + [255])
    return Image.fromarray(a)


def outside():
    """through the window: the house across the lane, a bare branch, the road"""
    w, h = 300, 200
    im, d = canvas(w, h)
    d.rectangle((0, 40, w, 168), fill=rgb('#e9d6dc'), outline=None)
    for k in range(6):
        box(d, 12 + k * 48, 60, 46 + k * 48, 96, rgb('#c9d6f5'), rgb('#e6eefc'), rgb('#a8b2d8'))
    d.rectangle((0, 120, w, 130), fill=rgb('#d1bccb'))
    d.rectangle((0, 168, w, h), fill=rgb('#cfc4dc'))
    d.line((0, 168, w, 168), fill=rgb('#b3a6c6'))
    d.line((30, 40, 72, 0), fill=rgb('#8f7fa8'), width=3)
    d.line((52, 18, 86, 8), fill=rgb('#8f7fa8'), width=2)
    d.line((60, 12, 70, -2), fill=rgb('#8f7fa8'), width=1)
    d.rectangle((180, 132, 240, 166), fill=rgb('#f6e3d4'), outline=rgb('#b3a6c6'))
    return im


def counter():
    """the counter, 256 x 80: its worn top, then its front; the owner stands behind it"""
    im, d = canvas(256, 80)
    d.rectangle((0, 0, 255, 9), fill=WOOD_L, outline=LINE)                  # the top, seen a little from above
    grain(d, (1, 1, 254, 8), WOOD_L, 3, 3)
    d.line((1, 1, 254, 1), fill=mix(WOOD_L, (255, 250, 240), 0.5))
    d.rectangle((40, 3, 120, 6), fill=mix(WOOD_L, (255, 250, 240), 0.35))   # rubbed pale where things are slid
    box(d, 2, 10, 253, 78, WOOD, WOOD_L, WOOD_D)
    for k in range(5):
        x = 6 + k * 50
        box(d, x, 16, x + 44, 70, mix(WOOD, WOOD_L, 0.25), WOOD_L, WOOD_D)
        grain(d, (x + 2, 18, x + 42, 68), mix(WOOD, WOOD_L, 0.25), 20 + k, 6)
    # scuffs where knees and bags have knocked it for years
    noisy(d, (4, 50, 250, 76), WOOD, 0.35, 8, 140)
    # the right end: an open cubby, the toolbox inside
    d.rectangle((222, 40, 251, 74), fill=rgb('#5a3f48'), outline=LINE)
    box(d, 226, 56, 249, 72, rgb('#d96060'), rgb('#f29a8a'), rgb('#9a3a4a'))
    d.rectangle((233, 52, 242, 56), outline=LINE)
    # a hand-lettered sign taped to the front
    d.rectangle((70, 26, 126, 42), fill=rgb('#fffdf6'), outline=rgb('#c9a98f'))
    text(d, (98, 28), '외상 사절', rgb('#b06a5a'), 11, 'ma')
    return im


# ------------------------------------------------------------------ the radio
def radio_small(on):
    im, d = canvas(44, 34)
    box(d, 1, 6, 42, 33, rgb('#c98a5a'), rgb('#e9b07a'), rgb('#8a5a3a'))
    d.rectangle((4, 9, 20, 30), fill=rgb('#e8dcc6'), outline=LINE)          # the speaker
    for yy in range(11, 29, 3):
        d.line((6, yy, 18, yy), fill=rgb('#b8a48a'))
    d.rectangle((23, 10, 39, 17), fill=rgb('#ffd98a') if on else rgb('#5a4a52'), outline=LINE)
    d.ellipse((24, 21, 31, 28), fill=rgb('#e9e0d0'), outline=LINE)
    d.ellipse((33, 21, 40, 28), fill=rgb('#e9e0d0'), outline=LINE)
    d.line((8, 6, 14, 1), fill=LINE)                                           # the handle
    d.line((14, 1, 30, 1), fill=LINE)
    d.line((30, 1, 36, 6), fill=LINE)
    if on:
        d.point((31, 13), fill=rgb('#c96a3a'))
    return im


def radio_front(on):
    im = Image.new('RGBA', (IW, IH), rgb('#c9b3a6') + (255,))
    d = ImageDraw.Draw(im)
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    bg = ramp(np.clip(1 - np.hypot(x - 60, y - 20) / 260, 0, 1), smooth(['#b79ab8', '#dcbcc0', '#f6dcc8'], 9), 0.9)
    im = Image.fromarray(bg).convert('RGBA')
    d = ImageDraw.Draw(im)
    shadow(im, (14, 22, 226, 140), 5, 80)
    d = ImageDraw.Draw(im)
    box(d, 14, 22, 226, 140, rgb('#c98a5a'), rgb('#ecb888'), rgb('#8a5a3a'))
    grain(d, (16, 24, 224, 138), rgb('#c98a5a'), 41, 4)
    d.rectangle((20, 34, 120, 126), fill=rgb('#e8dcc6'), outline=LINE)
    for yy in range(38, 124, 4):
        d.line((24, yy, 116, yy), fill=rgb('#b8a48a'))
    noisy(d, (22, 36, 118, 124), rgb('#e8dcc6'), 0.25, 4, 60)
    d.rectangle((126, 30, 222, 62), fill=rgb('#3a2e3a') if not on else rgb('#5a3a2a'), outline=LINE)
    if on:
        d.rectangle((128, 32, 220, 60), fill=rgb('#ffcf7a'))
        for k in range(10):
            d.line((132 + k * 9, 52, 132 + k * 9, 58), fill=rgb('#c97a3a'))
    else:
        for k in range(10):
            d.line((132 + k * 9, 52, 132 + k * 9, 58), fill=rgb('#7a6a6a'))
    for k, mark in enumerate(('88', '98', '108')):
        text(d, (134 + k * 34, 34), mark, rgb('#8a5a3a') if on else rgb('#9a8a8a'), 8)
    # the dials (volume left, tuning right) and the power button
    for cx, cy, rr in ((150, 92, 16), (196, 92, 20)):
        d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=rgb('#e9e0d0'), outline=LINE)
        d.ellipse((cx - rr + 4, cy - rr + 4, cx + rr - 4, cy + rr - 4), outline=rgb('#b8a48a'))
        d.line((cx, cy, cx + rr * 0.6, cy - rr * 0.6), fill=LINE, width=2)
    d.rounded_rectangle((128, 114, 164, 130), 3, fill=rgb('#f29a8a') if on else rgb('#d9b0a0'), outline=LINE)
    text(d, (146, 116), '전원', rgb('#5a3a3a'), 8, 'ma')
    text(d, (196, 118), '주파수', rgb('#5a3a3a'), 8, 'ma')
    text(d, (68, 128), 'STARLIGHT SR-7', rgb('#ecd8b8'), 8, 'ma')
    return im


def radio_back(open_=False):
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    im = Image.fromarray(ramp(np.clip(1 - np.hypot(x - 60, y - 20) / 260, 0, 1), smooth(['#b79ab8', '#dcbcc0', '#f6dcc8'], 9), 0.9)).convert('RGBA')
    shadow(im, (14, 22, 226, 140), 5, 80)
    d = ImageDraw.Draw(im)
    box(d, 14, 22, 226, 140, rgb('#b47a52'), rgb('#d9a070'), rgb('#7a4a32'))
    for yy in range(30, 136, 6):
        d.line((20, yy, 56, yy), fill=rgb('#8a5a3a'))                         # vents
    # the old sticker
    d.rectangle((18, 28, 58, 72), fill=rgb('#f2e6c8'), outline=LINE)
    text(d, (38, 30), '별빛전자', rgb('#6a4a3a'), 8, 'ma')
    text(d, (38, 42), 'SR-7', rgb('#6a4a3a'), 8, 'ma')
    text(d, (38, 54), '1989', rgb('#6a4a3a'), 8, 'ma')
    # the battery cover with its screw
    box(d, 58, 38, 182, 122, rgb('#a86e48'), rgb('#cf9466'), rgb('#7a4a32'))
    d.ellipse((114, 42, 124, 52), fill=rgb('#d8d0c0'), outline=LINE)
    d.line((116, 47, 122, 47), fill=LINE)
    d.line((119, 44, 119, 50), fill=LINE)
    text(d, (120, 100), 'AA × 2', rgb('#ecd0a8'), 8, 'ma')
    # the memo, taped on (its words are written by the game, over it)
    paper(im, 184, 26, 234, 94, '#fff8e4', '#d6bfa2', 0, 17)
    d = ImageDraw.Draw(im)
    d.rectangle((200, 22, 218, 30), fill=rgb('#f4e6b8'))
    return im


def bay(open_):
    """the battery bay up close (the panel's picture), 240 x 150"""
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    im = Image.fromarray(ramp(np.clip(1 - np.hypot(x - 60, y - 20) / 260, 0, 1), smooth(['#b79ab8', '#dcbcc0', '#f6dcc8'], 9), 0.9)).convert('RGBA')
    d = ImageDraw.Draw(im)
    box(d, 30, 20, 210, 130, rgb('#b47a52'), rgb('#d9a070'), rgb('#7a4a32'))
    if not open_:
        box(d, 50, 30, 190, 120, rgb('#a86e48'), rgb('#cf9466'), rgb('#7a4a32'))
        d.ellipse((112, 36, 128, 52), fill=rgb('#d8d0c0'), outline=LINE)
        d.line((115, 44, 125, 44), fill=LINE, width=2)
        d.line((120, 39, 120, 49), fill=LINE, width=2)
        text(d, (120, 96), 'AA × 2', rgb('#ecd0a8'), 11, 'ma')
        return im
    d.rectangle((54, 34, 186, 116), fill=rgb('#3e2e36'), outline=LINE)
    for row, yy in enumerate((44, 77)):
        d.rectangle((60, yy, 180, yy + 26), fill=rgb('#2e2228'), outline=rgb('#5a4a52'))
        # the springs and plates: + is right on the top row, left on the bottom
        plus_right = row == 0
        for side, xx in ((0, 62), (1, 172)):
            plate = (side == 1) == plus_right
            if plate:
                d.rectangle((xx, yy + 6, xx + 5, yy + 20), fill=rgb('#d8d0c0'), outline=LINE)
            else:
                for k in range(4):
                    d.arc((xx - 1, yy + 5 + k * 4, xx + 6, yy + 11 + k * 4), 0, 360, fill=rgb('#d8d0c0'))
        mark_x = 168 if plus_right else 66
        text(d, (mark_x, yy - 9), '+', rgb('#ffd98a'), 11, 'ma')
        text(d, (240 - mark_x, yy - 9), '−', rgb('#ecd0a8'), 11, 'ma')
    return im


def battery(old=False):
    """one AA cell lying sideways, + end to the right; 96 x 26"""
    im, d = canvas(96, 26)
    body = rgb('#8a8a8a') if old else rgb('#5f7fd0')
    band = rgb('#a89a8a') if old else rgb('#ffd98a')
    d.rounded_rectangle((2, 3, 88, 23), 4, fill=body, outline=LINE)
    d.rectangle((60, 4, 87, 22), fill=band)
    d.rectangle((88, 9, 93, 17), fill=rgb('#d8d0c0'), outline=LINE)
    d.line((6, 6, 84, 6), fill=mix(body, (255, 255, 255), 0.4))
    text(d, (74, 6), '+', LINE, 11, 'ma')
    text(d, (14, 6), '−', (255, 250, 240), 11, 'ma')
    if old:
        d.point((30, 18), fill=rgb('#c9b08a'))
        d.point((42, 16), fill=rgb('#c9b08a'))
    return im


def old_pair():
    im, d = canvas(108, 64)
    a = battery(True).resize((100, 26))
    im.alpha_composite(a, (4, 4))
    im.alpha_composite(a.transpose(Image.FLIP_LEFT_RIGHT), (4, 34))
    return im


def radio_top():
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    im = Image.fromarray(ramp(np.clip(1 - np.hypot(x - 60, y - 20) / 260, 0, 1), smooth(['#b79ab8', '#dcbcc0', '#f6dcc8'], 9), 0.9)).convert('RGBA')
    shadow(im, (20, 70, 220, 130), 5, 80)
    d = ImageDraw.Draw(im)
    box(d, 20, 70, 220, 130, rgb('#c98a5a'), rgb('#ecb888'), rgb('#8a5a3a'))
    grain(d, (22, 72, 218, 128), rgb('#c98a5a'), 55, 4)
    # the leather handle, worn shiny in the middle
    d.rounded_rectangle((40, 56, 150, 76), 8, fill=rgb('#7a4a3a'), outline=LINE)
    d.rounded_rectangle((50, 60, 140, 70), 5, fill=rgb('#9a6a4a'))
    d.line((80, 62, 110, 62), fill=rgb('#d9a070'), width=2)
    # the folded antenna along the top
    d.rectangle((160, 66, 214, 72), fill=rgb('#d8d0c0'), outline=LINE)
    d.ellipse((156, 64, 166, 74), fill=rgb('#b8b0a0'), outline=LINE)
    return im


def antenna_up():
    im, d = canvas(120, 80)
    for k, wdt in enumerate((4, 3, 2)):
        x0, y0 = 10 + k * 30, 78 - k * 26
        d.line((x0, y0, x0 + 30, y0 - 26), fill=LINE, width=wdt + 2)
        d.line((x0, y0, x0 + 30, y0 - 26), fill=rgb('#e8e0d0'), width=wdt)
    d.ellipse((96, 0, 106, 10), fill=rgb('#d8d0c0'), outline=LINE)
    return im


# ------------------------------------------------------------------ the shop's close-ups
def bg_warm(cx=60, cy=20, tones=('#cbb2c8', '#e8cfc8', '#fbe8d4')):
    y, x = np.mgrid[0:IH, 0:IW].astype(float)
    return Image.fromarray(ramp(np.clip(1 - np.hypot(x - cx, y - cy) / 270, 0, 1), smooth(list(tones), 9), 0.9)).convert('RGBA')


def battery_rack():
    im = bg_warm(tones=('#d8c8b8', '#efe0cf', '#fff6ea'))
    d = ImageDraw.Draw(im)
    for yy in range(8, 150, 12):
        for xx in range(8, 240, 12):
            d.point((xx, yy), fill=rgb('#c9b39a'))
    for k, (xx, c) in enumerate(((30, '#ffd38a'), (62, '#ffd38a'), (98, '#8fc7dd'))):
        d.line((xx + 16, 34, xx + 16, 40), fill=LINE, width=2)
        d.rectangle((xx, 40, xx + 34, 96), fill=rgb(c), outline=LINE)
        d.rectangle((xx + 4, 74, xx + 30, 92), fill=rgb('#fffaf2'))
        text(d, (xx + 17, 76), '별표', rgb('#b06a5a'), 8, 'ma')
    d.line((190, 30, 190, 36), fill=LINE, width=2)
    d.rectangle((150, 36, 230, 120), fill=rgb('#f6efe6'), outline=LINE)                 # bulbs, tape, rubber bands
    d.ellipse((160, 46, 186, 72), fill=rgb('#fff8dc'), outline=LINE)
    d.ellipse((196, 52, 220, 76), fill=rgb('#3a3a4a'), outline=LINE)
    d.ellipse((204, 60, 212, 68), fill=rgb('#f6efe6'))
    for k in range(4):
        d.ellipse((162 + k * 14, 88, 174 + k * 14, 100), outline=rgb(['#e98a8a', '#ffd38a', '#a9d6bd', '#8fc7dd'][k]), width=2)
    return im


def aa_icon(n):
    im, d = canvas(48, 48)
    cell = battery(False).resize((40, 12))
    im.alpha_composite(cell.rotate(90 if n == 1 else 80, expand=True), (16, 4))
    return im


def battery_set_icon():
    im, d = canvas(48, 48)
    cell = battery(False).resize((40, 12)).rotate(90, expand=True)
    im.alpha_composite(cell, (10, 4))
    im.alpha_composite(cell, (24, 4))
    d = ImageDraw.Draw(im)
    d.rectangle((8, 26, 40, 30), fill=rgb('#f29fb8'), outline=LINE)       # held together with a rubber band
    return im


def cloth_icon():
    im, d = canvas(48, 48)
    d.polygon([(6, 12), (40, 8), (44, 38), (10, 42)], fill=rgb('#f6efe6'), outline=LINE)
    for k in range(4):
        d.line((10 + k * 8, 12, 14 + k * 8, 40), fill=rgb('#b8c8e8'))
    d.line((8, 22, 42, 18), fill=rgb('#b8c8e8'))
    return im


def swab_icon():
    im, d = canvas(48, 48)
    for k in range(3):
        d.line((8 + k * 5, 40, 34 + k * 5, 10), fill=rgb('#fffaf2'), width=2)
        d.ellipse((30 + k * 5, 4, 38 + k * 5, 14), fill=rgb('#ffffff'), outline=LINE)
        d.ellipse((4 + k * 5, 36, 12 + k * 5, 46), fill=rgb('#ffffff'), outline=LINE)
    return im


def kit_icon():
    im, d = canvas(48, 48)
    d.line((8, 42, 36, 12), fill=rgb('#fffaf2'), width=3)
    d.ellipse((28, 2, 44, 20), fill=rgb('#f6efe6'), outline=LINE)
    for k in range(3):
        d.arc((28, 4 + k * 4, 44, 14 + k * 4), 180, 360, fill=rgb('#b8c8e8'))
    return im


def screwdriver_icon():
    im, d = canvas(48, 48)
    d.rounded_rectangle((4, 30, 22, 42), 4, fill=rgb('#e98a8a'), outline=LINE)
    d.line((22, 36, 44, 14), fill=rgb('#d8d0c0'), width=3)
    d.line((22, 36, 44, 14), fill=LINE, width=1)
    return im


def toolbox(open_):
    im = bg_warm(cx=120, cy=0, tones=('#8a6a72', '#b89a96', '#d8bcae'))
    d = ImageDraw.Draw(im)
    if not open_:
        box(d, 50, 50, 190, 130, rgb('#d96060'), rgb('#f29a8a'), rgb('#9a3a4a'))
        d.rectangle((100, 34, 140, 50), outline=LINE, width=3)
        d.rectangle((108, 84, 132, 94), fill=rgb('#d8d0c0'), outline=LINE)
        return im
    box(d, 14, 40, 226, 140, rgb('#d96060'), rgb('#f29a8a'), rgb('#9a3a4a'))
    d.rectangle((20, 46, 220, 134), fill=rgb('#6a3a42'), outline=LINE)
    r = random.Random(8)
    for _ in range(18):                                               # screws, a roll of tape, rubber bands
        x, y = r.randint(26, 210), r.randint(104, 128)
        d.ellipse((x, y, x + 4, y + 4), fill=rgb('#d8d0c0'), outline=LINE)
    d.ellipse((190, 56, 214, 80), fill=rgb('#3a3a4a'), outline=LINE)
    d.ellipse((198, 64, 206, 72), fill=rgb('#6a3a42'))
    d.line((26, 100, 120, 96), fill=rgb('#f6e0a0'), width=2)          # a pencil
    return im


def coffee_corner():
    im = bg_warm(cx=200, cy=110, tones=('#c8a8b8', '#f0c8b0', '#ffe2c0'))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 120, IW, IH), fill=WOOD_L, outline=LINE)
    grain(d, (0, 122, IW, IH), WOOD_L, 61, 5)
    for k in range(6):                                                # the tower of paper cups
        d.polygon([(26, 116 - k * 10), (70, 116 - k * 10), (66, 106 - k * 10), (30, 106 - k * 10)], fill=rgb('#fffdf6'), outline=LINE)
    d.ellipse((40, 60, 56, 66), fill=rgb('#c99a7a'))
    d.rounded_rectangle((92, 30, 136, 120), 8, fill=rgb('#e98a8a'), outline=LINE)  # the thermos
    d.rectangle((100, 24, 128, 34), fill=rgb('#d8d0c0'), outline=LINE)
    for k in range(3):
        d.arc((104 + k * 6, 6, 118 + k * 6, 26), 200, 300, fill=rgb('#fffaf2'))
    d.line((160, 22, 236, 22), fill=rgb('#d8d0c0'), width=3)                         # the heater's rail
    for k in range(5):                                                # a box of coffee sticks
        d.rectangle((150 + k * 8, 96, 155 + k * 8, 120), fill=rgb('#ffd38a'), outline=LINE)
    return im


def ledger():
    im = bg_warm(tones=('#c8b0a0', '#e8d0b8', '#f8e6cc'))
    d = paper(im, 10, 6, 230, 144, '#fbf2dc', '#c9a98f', 12, 21)
    d.line((120, 6, 120, 144), fill=rgb('#c9a98f'), width=2)
    d.line((14, 30, 116, 30), fill=rgb('#e05a6a'))
    return im


def receipts():
    im = bg_warm(tones=('#c8b0a0', '#e8d0b8', '#f8e6cc'))
    for k, x in enumerate((12, 86, 160)):
        d = paper(im, x, 14 + k * 3, x + 66, 132 - k * 2, '#fffdf6', '#d6c6b2', 0, 30 + k)
        d.line((x + 6, 30 + k * 3, x + 60, 30 + k * 3), fill=rgb('#b8a8c8'))
        for yy in range(86, 126 - k * 2, 6):
            d.line((x + 8, yy, x + 58, yy), fill=rgb('#d8cce0'))
        text(d, (x + 33, 18 + k * 3), '모퉁이', rgb('#6a5a7a'), 8, 'ma')
    return im


def shelf():
    im = bg_warm(tones=('#c8a890', '#e8c8a8', '#fbe2c4'))
    d = ImageDraw.Draw(im)
    for yy in (70, 140):
        d.rectangle((0, yy, IW, yy + 6), fill=WOOD_L, outline=LINE)
    goods = [('#fffdf6', 6, 52, 16), ('#e9c9a0', 70, 50, 20), ('#8a5a3a', 132, 46, 18), ('#f29fb8', 190, 46, 22)]
    for c, x, wdt, top in goods:                       # milk, bread, coffee, cookies (made-up packs)
        d.rectangle((x, top, x + wdt, 70), fill=rgb(c), outline=LINE)
    d.rectangle((14, 30, 46, 46), fill=rgb('#8fc7dd'))
    text(d, (30, 32), '목장', rgb('#fffdf6'), 8, 'ma')
    d.ellipse((78, 30, 112, 50), fill=rgb('#f6dcb0'), outline=LINE)
    text(d, (155, 34), '아침', rgb('#ffd38a'), 8, 'ma')
    for x in (190, 210):
        d.rectangle((x, 82, x + 16, 138), fill=rgb('#a9d6bd'), outline=LINE)
    for x in (14, 74, 134):                            # the tags themselves (their figures are written by the game)
        d.rectangle((x, 72, x + 48, 98), fill=rgb('#fffdf6'), outline=rgb('#c9a98f'))
    d.rectangle((190, 86, 236, 112), fill=rgb('#fffdf6'), outline=rgb('#c9a98f'))
    return im


def schedule():
    im = bg_warm(tones=('#d0b8c8', '#ecd6d0', '#fbeedc'))
    paper(im, 10, 6, 230, 144, '#f8ecd0', '#c9a98f', 0, 41)
    d = ImageDraw.Draw(im)
    d.rectangle((14, 10, 226, 34), fill=rgb('#f0d8b8'))
    for yy in (58, 76, 94, 112):
        d.line((16, yy, 224, yy), fill=rgb('#e0ccb0'))
    d.rectangle((100, 2, 140, 12), fill=rgb('#f4e6b8'))
    # yellowed corners
    for cx, cy in ((10, 144), (230, 144)):
        d.ellipse((cx - 18, cy - 18, cx + 18, cy + 18), fill=rgb('#ecd8a8'))
    return im


def store_photo():
    im = bg_warm(tones=('#9a7a72', '#c8a898', '#e8d0bc'))
    d = ImageDraw.Draw(im)
    box(d, 20, 6, 220, 144, WOOD_D, WOOD_L, LINE)
    y, x = np.mgrid[0:122, 0:184].astype(float)
    sepia = ramp(np.clip(1 - np.hypot(x - 40, y - 10) / 230, 0, 1), smooth(['#8a7060', '#c8ac90', '#f0dcc0'], 9), 1.0)
    p = Image.fromarray(sepia).convert('RGBA')
    pd = ImageDraw.Draw(p)
    pd.rectangle((0, 20, 184, 80), fill=rgb('#d8c4a8'))                    # the shop front then
    pd.rectangle((20, 34, 90, 80), fill=rgb('#b8a088'), outline=rgb('#6a5040'))
    pd.rectangle((110, 30, 170, 50), fill=rgb('#e8dcc4'), outline=rgb('#6a5040'))
    pd.rectangle((0, 80, 184, 122), fill=rgb('#c0a88c'))
    # a man standing in front, holding a radio, and a boy beside him
    pd.ellipse((84, 40, 100, 56), fill=rgb('#a08068'))
    pd.rectangle((80, 56, 104, 100), fill=rgb('#7a6050'))
    pd.rectangle((96, 66, 118, 80), fill=rgb('#5a4030'), outline=rgb('#3a2820'))
    pd.ellipse((122, 62, 132, 72), fill=rgb('#a08068'))
    pd.rectangle((120, 72, 134, 100), fill=rgb('#8a7060'))
    im.alpha_composite(p, (28, 12))
    d = ImageDraw.Draw(im)
    for _ in range(40):
        r = random.Random(_)
        d.point((r.randint(30, 210), r.randint(14, 132)), fill=rgb('#f8ecd8'))
    return im


def main():
    B = 'backgrounds/store-2026/'
    save(room(), B + 'room')
    save(outside(), B + 'outside')
    save(counter(), B + 'counter')
    save(radio_small(False), 'objects/radio')
    save(radio_small(True), 'objects/radio-on')
    I = 'inspect/'
    save(radio_front(False), I + 'radio-front')
    save(radio_front(True), I + 'radio-front-on')
    disp, dd = canvas(92, 28)
    dd.rectangle((0, 0, 91, 27), fill=rgb('#ffcf7a'))
    save(disp, I + 'radio-display-on')
    save(radio_back(), I + 'radio-back')
    open_bay = bay(True).crop((50, 30, 190, 120)).resize((124, 84), Image.NEAREST)
    save(open_bay, I + 'radio-bay')
    save(bay(True), I + 'radio-bay-open')
    save(bay(False), I + 'radio-bay-closed')
    save(old_pair(), I + 'radio-old-batteries')
    save(battery(False), I + 'battery')
    save(radio_top(), I + 'radio-top')
    save(antenna_up(), I + 'radio-antenna-up')
    for k, f in (('battery-rack', battery_rack), ('coffee-corner', coffee_corner), ('ledger', ledger), ('receipts', receipts), ('store-shelf', shelf), ('schedule', schedule), ('store-photo', store_photo)):
        save(f(), I + k)
    save(toolbox(False), I + 'toolbox-closed')
    save(toolbox(True), I + 'toolbox-open')
    for k, im in (('aa-battery-1', aa_icon(1)), ('aa-battery-2', aa_icon(2)), ('battery-set', battery_set_icon()), ('dry-cloth', cloth_icon()), ('cotton-swab', swab_icon()), ('cleaning-kit', kit_icon()), ('screwdriver', screwdriver_icon())):
        save(im, 'items/' + k)


if __name__ == '__main__':
    main()
