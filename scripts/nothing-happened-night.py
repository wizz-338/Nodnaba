"""NOTHING HAPPENED DEV 0.0.8 - the same places at night (EPISODE 07): TEMPORARY art.

Run by scripts/nothing-happened-assets.py (all of it, last), or alone:
    python3 scripts/nothing-happened-night.py
Nothing is drawn from outside: the night pictures are made from the day pictures
of the same places (the code that draws them is run again here, and tells where
each pane of glass, lamp and lit shop front is), so every building, sign and
object stays where it was in the morning.

How night is made (not a black filter over the day):
- colours go to a night ramp by brightness: deep navy in the shadows, a quiet
  violet in between, moonlit lilac on what faced the light; a little of each
  thing's own colour is kept, so a red brick wall is still a red brick wall;
- each window is lit, or not, on its own: warm or a little cooler (a television),
  brighter or dimmer, curtains and blinds showing through as they did by day;
- light spills: a soft glow round lit panes, lamps with a pool on the pavement,
  the shop's front throwing light out on the street.
"""
import importlib.util
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


A = load('nh_assets', 'nothing-happened-assets.py')
ST = load('nh_street', 'nothing-happened-street.py')
rgb, save = A.rgb, A.save
TEMP = os.path.join(HERE, '..', 'src', 'nothing-happened', 'assets', 'temp')

# ------------------------------------------------------------------ colour
NIGHT = ['#080a20', '#0f1236', '#181b48', '#25285c', '#363773', '#4d4c88', '#6c699c']
CLOUD = ['#11143a', '#1a1e4c', '#262a5e', '#373a72', '#4f5088', '#6f6ea4']
WARM = ['#ffd38f', '#ffdfa8', '#ffc884', '#ffe9c2', '#ffd9a0', '#f7cfa0']
COOL = ['#c8d8ff', '#b4c8f4']  # a television, a cooler lamp


def stops(cols):
    return np.array([rgb(c) for c in cols], float)


def ramp(L, cols):
    """brightness 0..1 -> a colour along the stops (smoothly)"""
    st = stops(cols)
    n = len(st) - 1
    x = np.clip(L, 0, 1) * n
    i = np.minimum(np.floor(x).astype(int), n - 1)
    t = (x - i)[..., None]
    return st[i] * (1 - t) + st[i + 1] * t


def lum(a):
    return (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]) / 255


def grade(im, cols=NIGHT, keep=0.22, lift=0.0, gamma=1.15):
    """day -> night by brightness; `keep` of the thing's own hue stays (cooled)"""
    a = np.array(im.convert('RGBA')).astype(float)
    L = lum(a) ** gamma + lift
    base = ramp(L, cols)
    own = a[..., :3] * np.array([0.34, 0.36, 0.62])
    a[..., :3] = base * (1 - keep) + own * keep
    return a


def to_im(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def blur_map(m, r):
    """a light map (h, w, 3) blurred softly (r in pixels)"""
    out = np.zeros_like(m)
    for c in range(3):
        ch = Image.fromarray(np.clip(m[..., c], 0, 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))
        out[..., c] = np.array(ch, float)
    return out


def screen(a, light, k, mask=None):
    """screen-blend a light map over the picture (only where it is opaque, unless mask)"""
    L = np.clip(light * k, 0, 255) / 255
    rgbv = a[..., :3] / 255
    out = 1 - (1 - rgbv) * (1 - L)
    m = (a[..., 3:4] > 0) if mask is None else mask[..., None]
    a[..., :3] = np.where(m, out * 255, a[..., :3])
    return a


# ------------------------------------------------------------------ lights
def lit_pane(a, day, box_, col, k, keep=0.5):
    """a lit pane: the light, with the day's curtains, blinds and bars showing through"""
    x0, y0, x1, y1 = box_
    if x1 <= x0 or y1 <= y0:
        return
    d = day[y0:y1, x0:x1].astype(float)
    L = lum(d)[..., None]
    h = y1 - y0
    fall = (0.82 + 0.18 * (np.arange(h) / max(1, h - 1)))[:, None, None]   # a little brighter low down
    c = np.array(rgb(col), float)
    a[y0:y1, x0:x1, :3] = c * k * fall * ((1 - keep) + keep * (0.35 + 0.65 * L))
    a[y0:y1, x0:x1, 3] = np.maximum(a[y0:y1, x0:x1, 3], 255 * (d[..., 3] > 0))


def dark_pane(a, box_, seed):
    """an unlit pane: dark glass, the moon's sky faintly in it"""
    x0, y0, x1, y1 = box_
    if x1 <= x0 or y1 <= y0:
        return
    h, w = y1 - y0, x1 - x0
    yy, xx = np.mgrid[0:h, 0:w]
    t = np.clip(0.7 - yy / max(h, 1) * 0.6 + xx / max(w, 1) * 0.2, 0, 1)
    g = ramp(t * 0.55, ['#0a0c22', '#161a3c', '#2a2c5a', '#45437a'])
    a[y0:y1, x0:x1, :3] = a[y0:y1, x0:x1, :3] * 0.25 + g * 0.75


def lights(a, day, glass, seed, lit_share=0.62, light=None, small=False):
    """light some panes, leave others dark; returns the light map for the glow"""
    r = random.Random(seed)
    if light is None:
        light = np.zeros(a.shape[:2] + (3,))
    for g in glass:
        b = g['box']
        kind = g['kind']
        if kind == 'window':
            on = g.get('curtain') == 'warm' or r.random() < lit_share
            if not on:
                dark_pane(a, b, r.random())
                continue
            col = r.choice(COOL) if r.random() < 0.1 else r.choice(WARM)
            k = r.uniform(0.62, 1.0) * (0.85 if small else 1)
            lit_pane(a, day, b, col, k, keep=0.25 if small else 0.55)
            x0, y0, x1, y1 = b
            light[y0:y1, x0:x1] += np.array(rgb(col), float) * k * (0.7 if small else 1)
        elif kind == 'door':          # the hall light behind the villa's glass doors
            lit_pane(a, day, b, '#ffe2b0', 0.66, keep=0.45)
            x0, y0, x1, y1 = b
            light[y0:y1, x0:x1] += np.array(rgb('#ffe2b0'), float) * 0.55
        elif kind == 'store':         # the corner shop: still open, the lights still on
            x0, y0, x1, y1 = b
            d = day[y0:y1, x0:x1, :3].astype(float)
            a[y0:y1, x0:x1, :3] = d * np.array([1.0, 0.92, 0.78]) * 0.93   # its own colours, under warm light
            light[y0:y1, x0:x1] += np.array(rgb('#ffe0b4'), float) * 0.7
        elif kind == 'store-sign':    # its sign band, lit from inside
            x0, y0, x1, y1 = b
            d = day[y0:y1, x0:x1, :3].astype(float)
            a[y0:y1, x0:x1, :3] = d * 0.92
            light[y0:y1, x0:x1] += np.array(rgb('#f4fff8'), float) * 0.45
        elif kind == 'closed':        # the laundry: shut for the night, dark inside
            dark_pane(a, b, 0.3)
    return light


def lamp(a, light, head, ground, col='#ffe6b8', reach=60, k=1.0):
    """a street lamp: the bright head, a cone of light, a pool on the pavement"""
    x0, y0, x1, y1 = head
    hx, hy = (x0 + x1) // 2, y1
    d = ImageDraw.Draw(img := to_im(a))
    d.polygon([(x0 + 2, y1 - 1), (x1 - 2, y1 - 1), (x1 - 4, y1 + 1), (x0 + 4, y1 + 1)], fill=rgb('#fff6dc'))
    a[:] = np.array(img, float)
    c = np.array(rgb(col), float)
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    # the cone, widening to the ground, faint
    span = np.clip((yy - hy) / max(1, ground - hy), 0, 1)
    half = 6 + span * reach
    cone = np.where((yy > hy) & (yy < ground + 6) & (np.abs(xx - hx) < half), (1 - np.abs(xx - hx) / half) ** 1.6 * (0.24 * (1 - span) + 0.06), 0)
    light += c[None, None] * cone[..., None] * 255 / 255 * k
    # the pool where it lands
    pool = np.exp(-(((xx - hx) / (reach * 1.15)) ** 2 + ((yy - ground) / 10) ** 2))
    light += c[None, None] * (pool * 0.55 * k)[..., None]
    # the head's halo
    halo = np.exp(-(((xx - hx) / 18) ** 2 + ((yy - hy) / 14) ** 2))
    light += c[None, None] * (halo * 0.9 * k)[..., None]
    return light


def night_layer(day_im, glass, seed, cols=NIGHT, keep=0.22, lit_share=0.62, small=False, glow=(5, 16), lamps=(), ground=440):
    day = np.array(day_im.convert('RGBA'))
    a = grade(day_im, cols, keep)
    light = lights(a, day, glass, seed, lit_share, small=small)
    for head in lamps:
        light = lamp(a, light, head, ground)
    near = blur_map(light, glow[0])
    far = blur_map(light, glow[1])
    a = screen(a, near, 0.55)
    a = screen(a, far, 0.35)
    return to_im(a), light


# ------------------------------------------------------------------ sky
def night_sky(w=640, h=360, moon=(486, 74), seed=12, horizon_glow=0.5):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    t = yy / h
    a = ramp(t ** 0.9, ['#080b26', '#0e1336', '#161c48', '#222657', '#353166', '#4b3c72'])
    # the city's glow low on the sky
    a += np.array(rgb('#5a4470'), float) * (np.clip((t - 0.55) / 0.45, 0, 1) ** 2 * 0.35 * horizon_glow)[..., None]
    r = random.Random(seed)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    for _ in range(34):                       # a few stars only: a city's sky
        x, y = r.randrange(w), r.randrange(int(h * 0.55))
        v = r.randint(130, 205)
        d.point((x, y), fill=(v, v, min(255, v + 25)))
        if r.random() < 0.12:
            d.point((x + 1, y), fill=(v // 2, v // 2, v // 2 + 30))
    # the moon: a waning gibbous, soft halo
    mx, my = moon
    halo = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    for rr, al in ((54, 16), (38, 26), (26, 40), (18, 70)):
        hd.ellipse((mx - rr, my - rr, mx + rr, my + rr), fill=(200, 205, 255, al))
    halo = halo.filter(ImageFilter.GaussianBlur(8))
    im.alpha_composite(halo)
    d = ImageDraw.Draw(im)
    d.ellipse((mx - 10, my - 10, mx + 10, my + 10), fill=rgb('#efedfb'))
    d.ellipse((mx - 9, my - 10, mx + 10, my + 9), fill=rgb('#f8f6ff'))
    for cx, cy, rr in ((-4, -3, 3), (3, 3, 2), (-2, 5, 2), (4, -4, 1)):        # its seas, faint
        d.ellipse((mx + cx - rr, my + cy - rr, mx + cx + rr, my + cy + rr), fill=rgb('#dad6ee'))
    return im


def night_clouds(day_im, alpha=0.78):
    a = np.array(day_im.convert('RGBA')).astype(float)
    L = lum(a)
    a[..., :3] = ramp(L ** 1.3, CLOUD)
    a[..., 3] *= alpha
    return to_im(a)


# ------------------------------------------------------------------ the street (neighbourhood)
def street_night():
    B = 'backgrounds/neighborhood-2026/'
    N = 'backgrounds/neighborhood-2026-night/'
    out = {}
    out[N + 'sky'] = night_sky()
    out[N + 'clouds-far'] = night_clouds(Image.open(os.path.join(TEMP, B + 'clouds-far.png')), 0.55)
    out[N + 'clouds-near'] = night_clouds(Image.open(os.path.join(TEMP, B + 'clouds-near.png')), 0.62)
    m = grade(Image.open(os.path.join(TEMP, B + 'mountains.png')), ['#0c1030', '#141a40', '#1d234e', '#2a2f60'], 0.08)
    out[N + 'mountains'] = to_im(m)
    # the far rows and the villas: drawn again here so their panes are known
    ST.GLASS = []
    far = ST.villas(1300, 200, 9, ['#c9c0e6', '#d4cbee', '#bfb6e0'], ['#a9a0d4', '#b4a6d8'], ['#d8d0f0', '#c4bce8'], 0.45, (40, 110), (2, 10), False)
    g_far = ST.GLASS
    ST.GLASS = []
    vil = ST.villas(2000, 300, 5, ['#e6d6dc', '#d8d0e6', '#efe0d0', '#d6e0e6', '#ead2c8'], ['#8f9fc0', '#b07c7c', '#7da89a'], ['#c9d6f5', '#b9b2d8', '#e9ddf3'], 0.15)
    g_vil = ST.GLASS
    ST.GLASS = []
    st = ST.street()
    sd = ImageDraw.Draw(st)
    x, top = 606, 150
    sd.line((x, top + 36, x - 16, top + 30), fill=A.LINE, width=2)
    sd.polygon([(x - 24, top + 30), (x - 10, top + 28), (x - 12, top + 34), (x - 22, top + 35)], fill=rgb('#8e88a6'), outline=A.LINE)
    g_st = ST.GLASS
    ST.GLASS = None
    out[N + 'far'], _ = night_layer(far, g_far, 31, ['#0e1234', '#181c46', '#22275a', '#30346a'], 0.1, 0.5, small=True, glow=(2, 6))
    out[N + 'villas'], _ = night_layer(vil, g_vil, 37, keep=0.18, lit_share=0.58, small=True, glow=(3, 9))
    lamp_heads = [g['box'] for g in g_st if g['kind'] in ('lamp',)]
    lamp_heads.append((606 - 24, 150 + 28, 606 - 10, 150 + 35))   # the first pole gets its lamp lit too (night only)
    entrance = [g['box'] for g in g_st if g['kind'] == 'entrance-lamp']
    img, light = night_layer(st, g_st, 41, keep=0.24, lit_share=0.6, lamps=lamp_heads + entrance, ground=446)
    a = np.array(img, float)
    # the shop's light thrown out on the pavement and the road
    sx0, sy0, sx1, sy1 = next(g['box'] for g in g_st if g['kind'] == 'store')
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    spill = np.exp(-(((xx - (sx0 + sx1) / 2) / ((sx1 - sx0) * 0.62)) ** 6)) * np.clip(1 - (yy - 440) / 40, 0, 1) * (yy >= 438)
    a = screen(a, np.array(rgb('#ffdcae'), float)[None, None] * spill[..., None], 0.5)
    out[N + 'street'] = to_im(a)
    fg = grade(Image.open(os.path.join(TEMP, B + 'foreground.png')), NIGHT, 0.12, gamma=1.1)
    out[N + 'foreground'] = to_im(fg)
    return out


# ------------------------------------------------------------------ people at night
CHAR = ['#141634', '#24264f', '#383a6c', '#51528a', '#6e6ea6', '#9493c4', '#bebce0']


def characters_night():
    """the people seen out on the street at night: the same sheets, in night light
    (kept lighter than the street, so a person is always easy to see)"""
    out = {}
    for k in ('protagonist', 'grandma', 'worker', 'walker'):
        im = Image.open(os.path.join(TEMP, f'characters/{k}.png'))
        out[f'characters/{k}-night'] = to_im(grade(im, CHAR, keep=0.42, gamma=0.95))
    return out


# ------------------------------------------------------------------ the rooms' windows at night
def rooms_night():
    """the sky, clouds and town seen from the bedroom and the hallway, and the street
    seen from inside the shop: the rooms themselves are lit by the game as it runs
    (the lamps, the string lights, the moon), so their own pictures stay as they are"""
    B = 'backgrounds/bedroom-2026/'
    N = 'backgrounds/bedroom-2026-night/'
    out = {N + 'sky': night_sky(moon=(470, 62), seed=21, horizon_glow=0.7)}
    out[N + 'clouds-far'] = night_clouds(Image.open(os.path.join(TEMP, B + 'clouds-far.png')), 0.5)
    out[N + 'clouds-near'] = night_clouds(Image.open(os.path.join(TEMP, B + 'clouds-near.png')), 0.58)
    # the same town (same seed, same buildings), its windows lit for the evening
    out[N + 'city'] = A.city(900, 200, 2, ['#1a1d44', '#151838', '#20224c', '#191b40'], '#ffd9a0', 120, 0.34)
    # the street through the shop's front window
    S = 'backgrounds/store-2026/'
    o = Image.open(os.path.join(TEMP, S + 'outside.png'))
    out['backgrounds/store-2026-night/outside'] = to_im(grade(o, NIGHT, 0.2))
    return out


# ------------------------------------------------------------------ things in the room at night
def sprite(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def room_things():
    L = A.LINE
    out = {}
    # the coat over the chair's back (drawn over objects/chair, same place)
    im = sprite(50, 80)
    d = ImageDraw.Draw(im)
    d.polygon([(8, 4), (42, 4), (46, 40), (40, 46), (12, 46), (5, 38)], fill=rgb('#4d5a86'), outline=L)
    d.polygon([(10, 6), (24, 6), (22, 44), (12, 44)], fill=rgb('#5d6a98'))
    d.line((25, 6, 25, 44), fill=rgb('#3a4570'))
    for y in (16, 26, 36):
        d.point((28, y), fill=rgb('#d8d2e8'))
    d.rectangle((14, 2, 36, 7), fill=rgb('#c9b28e'), outline=L)          # the scarf
    d.polygon([(30, 6), (36, 6), (38, 30), (33, 30)], fill=rgb('#c9b28e'), outline=L)
    out['objects/coat-on-chair'] = im
    # the bag, put down by the desk
    im = sprite(34, 26)
    d = ImageDraw.Draw(im)
    d.arc((6, 0, 28, 20), 200, 340, fill=rgb('#6b5a4a'), width=2)        # the strap
    d.rounded_rectangle((2, 9, 32, 25), 3, fill=rgb('#8c7258'), outline=L)
    d.rectangle((4, 11, 30, 14), fill=rgb('#a2876a'))
    d.rectangle((14, 15, 20, 18), fill=rgb('#d8c08e'), outline=L)
    out['objects/bag-down'] = im
    # the light switch by the door
    im = sprite(10, 16)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 9, 15), fill=rgb('#f4eef4'), outline=L)
    d.rectangle((3, 4, 6, 11), fill=rgb('#d8d0de'), outline=rgb('#a59cb4'))
    out['objects/light-switch'] = im
    # the curtains drawn: the day's two curtains, stretched to meet
    left = Image.open(os.path.join(TEMP, 'objects/curtain-left.png')).convert('RGBA')
    right = Image.open(os.path.join(TEMP, 'objects/curtain-right.png')).convert('RGBA')
    im = sprite(452, 250)
    im.alpha_composite(left.resize((232, 250), Image.NEAREST), (0, 0))
    im.alpha_composite(right.resize((232, 250), Image.NEAREST), (220, 0))
    out['objects/curtains-closed'] = im
    # asleep: the bed, a head on the pillow, the blanket pulled up
    bed = Image.open(os.path.join(TEMP, 'objects/bed.png')).convert('RGBA')
    im = bed.copy()
    d = ImageDraw.Draw(im)
    blanket = tuple(np.array(bed)[62, 150][:3])
    d.ellipse((30, 37, 56, 58), fill=rgb('#3a3148'), outline=L)          # hair
    d.ellipse((40, 44, 56, 59), fill=rgb('#f3d3c4'))                      # a cheek, turned to the wall
    d.line((47, 52, 51, 52), fill=rgb('#8a6c7a'))                         # a closed eye
    d.polygon([(52, 46), (130, 40), (196, 52), (200, 82), (60, 86), (50, 70)], fill=blanket, outline=L)
    for x in range(70, 196, 22):
        d.line((x, 46, x - 6, 84), fill=tuple(max(0, c - 22) for c in blanket))
    for x, y in ((90, 58), (120, 66), (150, 56), (174, 70), (104, 76)):
        d.point((x, y), fill=rgb('#f4f0ff'))
    out['objects/bed-sleeping'] = im
    # the shop at closing: a mop in its bucket
    im = sprite(30, 58)
    d = ImageDraw.Draw(im)
    d.line((16, 0, 13, 40), fill=rgb('#b48c64'), width=2)
    d.polygon([(6, 38), (22, 38), (24, 46), (4, 46)], fill=rgb('#e8e4ec'), outline=L)
    d.rounded_rectangle((2, 42, 28, 57), 3, fill=rgb('#6fa0c8'), outline=L)
    d.rectangle((4, 44, 26, 46), fill=rgb('#9cc4e4'))
    out['objects/store-mop'] = im
    return out


# ------------------------------------------------------------------ pictures for the notebook
def pencil(src, size=(240, 150), seed=3):
    """a small pencil sketch of a picture (for the sketchbook's page)"""
    im = Image.open(os.path.join(TEMP, src + '.png')).convert('RGB').resize(size)
    g = np.array(im.convert('L'), float)
    e = np.array(im.convert('L').filter(ImageFilter.FIND_EDGES), float)
    shade = np.clip((200 - g) / 200, 0, 1) * 0.35
    ink = np.clip(e / 60, 0, 1) * 0.9
    r = np.random.default_rng(seed)
    hatch = ((np.add.outer(np.arange(size[1]), np.arange(size[0])) % 5) == 0) * (shade > 0.18) * 0.35
    k = np.clip(ink + hatch + r.random(g.shape) * 0.05, 0, 1)
    paper = np.array(rgb('#fbf5e8'), float)
    graphite = np.array(rgb('#4a4658'), float)
    a = paper[None, None] * (1 - k[..., None]) + graphite[None, None] * k[..., None]
    return Image.fromarray(a.astype(np.uint8)).convert('RGBA')


def doodle(kind):
    """the sketches with nothing to copy from: people met, nothing in particular"""
    im = Image.new('RGBA', (240, 150), rgb('#fbf5e8') + (255,))
    d = ImageDraw.Draw(im)
    g = rgb('#4a4658')
    if kind == 'people':
        for k, (x, h) in enumerate(((50, 70), (92, 62), (134, 74), (176, 58), (212, 66))):
            top = 120 - h
            d.ellipse((x - 9, top, x + 9, top + 18), outline=g)
            d.line((x, top + 18, x, top + 52), fill=g)
            d.line((x - 11, top + 30, x + 11, top + 30 + (k % 2) * 4), fill=g)
            d.line((x, top + 52, x - 8, 122), fill=g)
            d.line((x, top + 52, x + 8, 122), fill=g)
        d.line((20, 124, 226, 124), fill=g)
    else:  # a cup, a window, nothing much
        d.rectangle((40, 40, 110, 110), outline=g)
        d.line((75, 40, 75, 110), fill=g)
        d.line((40, 75, 110, 75), fill=g)
        d.arc((60, 52, 90, 70), 200, 340, fill=g)
        d.rounded_rectangle((150, 78, 186, 118), 4, outline=g)
        d.arc((180, 86, 198, 106), 270, 90, fill=g)
        for k in range(3):
            d.arc((154 + k * 9, 56, 166 + k * 9, 76), 180, 300, fill=g)
        d.line((20, 120, 226, 120), fill=g)
    return im


def notebook_pictures(street_imgs):
    out = {}
    # pencil sketches of what was seen today (only shown for what was really seen)
    for key, src in (('hill', 'ui/memory-hill'), ('river', 'ui/memory-river'), ('roof', 'ui/memory-office-roof'), ('street-sky', 'ui/photo-sky'), ('shops', 'ui/memory-shops')):
        out[f'ui/sketch-{key}'] = pencil(src)
    out['ui/sketch-people'] = doodle('people')
    out['ui/sketch-nothing'] = doodle('nothing')
    # the new memories' pictures, from the night pictures themselves
    st = street_imgs['backgrounds/neighborhood-2026-night/street']
    sky = street_imgs['backgrounds/neighborhood-2026-night/sky']

    def street_crop(x0, w=380, h=238, y0=200):
        bg = sky.resize((w, h)).copy()
        bg.alpha_composite(st.crop((x0, y0, x0 + w, y0 + h)))
        return bg.resize((240, 150))

    out['ui/memory-night-street'] = street_crop(120)
    out['ui/memory-night-store'] = street_crop(1000)
    out.update(room_pictures({**street_imgs, **out}))
    return out


def room_night(made, sleeping=False, phone_glow=False):
    """the bedroom at night, roughly as the game lights it (the moon, the string lights): for
    the memories' pictures only; the game draws the room itself as it runs"""
    B = 'backgrounds/bedroom-2026/'
    room = Image.open(os.path.join(TEMP, B + 'room.png')).convert('RGBA')
    W, H = room.size
    im = Image.new('RGBA', (W, H), rgb('#080b26') + (255,))
    sky = made['backgrounds/bedroom-2026-night/sky']
    for x in range(0, W, sky.size[0]):
        im.alpha_composite(sky, (x, 0))
    city = made['backgrounds/bedroom-2026-night/city']
    for x in range(0, W, city.size[0]):
        im.alpha_composite(city, (x, 90))
    im.alpha_composite(room)
    for key, x, y in (('bed-sleeping' if sleeping else 'bed', 24, 196), ('nightstand', 246, 240), ('phone', 262, 229), ('desk', 800, 214), ('chair', 822, 222), ('sketchbook', 876, 222)):
        im.alpha_composite(Image.open(os.path.join(TEMP, f'objects/{key}.png')).convert('RGBA'), (x, y))
    a = np.array(im).astype(float)
    tint = np.array([92, 96, 168], float) / 255
    win = np.zeros((H, W), bool)
    win[34:229, 330:711] = True
    a[..., :3] = np.where(win[..., None], a[..., :3] * (tint + (1 - tint) * 0.72), a[..., :3] * tint)
    light = np.zeros((H, W, 3))
    yy, xx = np.mgrid[0:H, 0:W]
    for i in range(12):                        # the string lights
        x = 22 + i * 24
        t = (x - 10) / 290
        y = 62 + 18 * 4 * t * (1 - t)
        light += np.array([255, 214, 150], float) * (np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / 60)) * 0.5)[..., None]
    for px in (330, 461, 587):                 # the moon through the panes, on the floor
        shaft = ((xx >= px) & (xx <= px + 120) & (yy > 236)) * np.clip((yy - 236) / 120, 0, 1) * 0.16
        light += np.array([178, 188, 255], float) * shaft[..., None]
    if phone_glow:
        light += np.array([214, 240, 255], float) * (np.exp(-(((xx - 272) ** 2 + (yy - 236) ** 2) / 500)) * 0.75)[..., None]
    a = screen(a, light, 1.0)
    return to_im(a)


def room_pictures(made):
    out = {}
    view = Image.new('RGBA', (640, 360), rgb('#080b26') + (255,))
    for key, y in (('sky', 0), ('clouds-far', 30), ('clouds-near', -6), ('mountains', 178), ('far', 236), ('villas', 214)):
        im = made[f'backgrounds/neighborhood-2026-night/{key}']
        view.alpha_composite(im.crop((180, 0, 180 + 640, min(im.size[1], 360 - max(0, y)))) if im.size[0] > 640 else im, (0, max(0, y)))
    out['ui/memory-night-window'] = view.crop((60, 116, 60 + 384, 116 + 240)).resize((240, 150))
    out['ui/memory-night-room'] = room_night(made, sleeping=True).crop((0, 110, 400, 360)).resize((240, 150))
    out['ui/memory-night-call'] = room_night(made, phone_glow=True).crop((150, 160, 390, 310)).resize((240, 150))
    # the sketchbook, open: a few of today's small sketches on its page
    page = Image.new('RGBA', (240, 150), rgb('#fbf5e8') + (255,))
    d = ImageDraw.Draw(page)
    d.line((120, 6, 120, 144), fill=rgb('#d9c9b8'))
    for k, (key, x, y) in enumerate((('ui/sketch-street-sky', 12, 14), ('ui/sketch-shops', 130, 20), ('ui/sketch-hill', 18, 82), ('ui/sketch-people', 134, 86))):
        sk = made[key].resize((92, 56))
        page.alpha_composite(sk.rotate((k % 2) * 4 - 2, expand=True, fillcolor=(0, 0, 0, 0)), (x, y))
    out['ui/memory-night-fragments'] = page
    return out


def city_wide(w=1200, h=170, seed=61):
    """DEV 0.0.9: the town beyond the villas, for the chapter's end: rows of apartment blocks far
    off, thousands of small windows, a few of them lit. Tiled in x; hazier lower down."""
    rnd = random.Random(seed)
    a = np.zeros((h, w, 4), float)
    dark = []                                  # unlit windows of the nearer rows (some light up)
    bodies = [rgb(c) for c in ('#141841', '#181d4a', '#1c2152', '#20265a')]
    warm = [rgb(c) for c in ('#ffd9a0', '#ffe4bc', '#ffcf90', '#f6c98e')]
    cool = rgb('#a9c0ff')
    for row in range(3):                       # three rows, the farthest first (shorter, bluer)
        x = rnd.randint(0, 20)
        base = h - 18 + row * 6
        while x < w:
            bw = rnd.choice((14, 18, 22, 26, 30, 38))
            bh = rnd.randint(34, 92) - (2 - row) * 14 + (18 if rnd.random() < 0.08 else 0)
            top = base - bh
            body = np.array(bodies[min(3, row + rnd.randint(0, 1))], float)
            x0, x1 = x, min(w, x + bw)
            a[top:h, x0:x1, :3] = body
            a[top:h, x0:x1, 3] = 255
            a[top:h, max(x0, x1 - 1):x1, :3] = body * 1.18               # a lit edge
            lit = 0.2 + 0.11 * row + rnd.uniform(-0.08, 0.08)
            for wy in range(top + 4, h - 2, 4):
                for wx in range(x0 + 2, x1 - 2, 3 if row == 0 else 4):
                    r = rnd.random()
                    if r < lit:
                        c = np.array(cool if rnd.random() < 0.09 else rnd.choice(warm), float)
                        k = 0.78 + 0.22 * rnd.random() - (2 - row) * 0.14
                        a[wy, wx, :3] = body * (1 - k) + c * k
                        if row == 2 and rnd.random() < 0.5:
                            a[wy, min(w - 1, wx + 1), :3] = body * (1 - k * 0.7) + c * k * 0.7
                    elif r < lit + 0.3:
                        a[wy, wx, :3] = body * 1.12
                        if row >= 1:
                            dark.append((wx, wy, row))
            if bh > 70 and rnd.random() < 0.35:                         # a red light on the tallest
                a[max(0, top - 1), x0 + bw // 2, :] = (255, 92, 92, 255)
            x += bw + rnd.randint(0, 6)
    # haze: lower down, the town's light in the air
    yy = np.arange(h)[:, None]
    haze = np.clip((yy - h * 0.55) / (h * 0.45), 0, 1) ** 1.8 * 0.3
    a[..., :3] = a[..., :3] * (1 - haze[..., None]) + np.array(rgb('#2e2f68'), float) * haze[..., None]
    # the windows that come on and go off while one watches (the game draws them): kept only where
    # nothing nearer covers them (the top half of the towers)
    pick = random.Random(seed + 1)
    dark = [d for d in dark if d[1] < h * 0.62]
    pick.shuffle(dark)
    js = '// made by scripts/nothing-happened-night.py (city_wide): windows of the far town that light\n'
    js += '// up and go dark in the night view. [x, y] in the city-wide picture.\n'
    js += 'export const CITY_WINDOWS = ' + str([[x, y] for x, y, _ in sorted(dark[:56])]) + '\n'
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'nothing-happened', 'data', 'cityWindows.js'), 'w') as f:
        f.write(js)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def main(only=None):
    made = {}
    made['backgrounds/neighborhood-2026-night/city-wide'] = city_wide()
    made.update(street_night())
    made.update(characters_night())
    made.update(rooms_night())
    made.update(room_things())
    made.update(notebook_pictures(made))
    for k, im in made.items():
        save(im, k)
    return made


if __name__ == '__main__':
    main()
