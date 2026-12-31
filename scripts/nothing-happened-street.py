"""NOTHING HAPPENED DEV 0.0.3 - the neighbourhood: TEMPORARY art painted in code.

Run by scripts/nothing-happened-assets.py (all of it), or alone:
    python3 scripts/nothing-happened-street.py
Everything is drawn here; no outside picture is used. Sign lettering uses the
site's own pixel font (src/visitor/fonts/Galmuri11.woff2, OFL).
Light comes from the upper left (a low winter sun in the south-east):
lit faces are on the left, shadows fall to the right.
"""
import importlib.util
import io
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('nh_assets', os.path.join(HERE, 'nothing-happened-assets.py'))
A = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(A)
rgb, mix, save, ramp, smooth, bayer, LINE, plant, box = A.rgb, A.mix, A.save, A.ramp, A.smooth, A.bayer, A.LINE, A.plant, A.box

ROOT = os.path.join(HERE, '..')
W, H, GROUND = 2400, 480, 440   # the street: world size, where feet stand
SUN = (-0.62, -0.78)            # light direction (towards the light)

# DEV 0.0.8: where the panes, lamps and lit fronts are, for the night pictures
# (scripts/nothing-happened-night.py sets this to a list; left None, nothing is kept
# and the day pictures come out exactly as before)
GLASS = None


def note(kind, box_, **kw):
    if GLASS is not None:
        GLASS.append(dict(kind=kind, box=tuple(int(v) for v in box_), **kw))


def font(size=11):
    from fontTools.ttLib import TTFont
    f = TTFont(os.path.join(ROOT, 'src', 'visitor', 'fonts', 'Galmuri11.woff2'))
    f.flavor = None
    buf = io.BytesIO()
    f.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, size)


FONT = None


def text(d, xy, s, fill, size=11, anchor='la'):
    global FONT
    FONT = FONT or {}
    if size not in FONT:
        FONT[size] = font(size)
    d.text(xy, s, fill=fill, font=FONT[size], anchor=anchor)


# ------------------------------------------------------------------ noise
def vnoise(w, h, cell, seed, wrap=True):
    """smooth value noise, tileable sideways when wrap"""
    r = np.random.default_rng(seed)
    gw, gh = max(2, int(math.ceil(w / cell))), int(math.ceil(h / cell)) + 2
    g = r.random((gh, gw + (0 if wrap else 1)))
    y, x = np.mgrid[0:h, 0:w].astype(float)
    fx, fy = x / cell, y / cell
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    tx, ty = fx - x0, fy - y0
    sx, sy = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    xi = (lambda v: v % gw) if wrap else (lambda v: np.minimum(v, gw))
    a, b = g[y0, xi(x0)], g[y0, xi(x0 + 1)]
    c, d = g[y0 + 1, xi(x0)], g[y0 + 1, xi(x0 + 1)]
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy


def fbm(w, h, cell, seed, octaves=5, wrap=True):
    out, amp, tot = np.zeros((h, w)), 1.0, 0.0
    for o in range(octaves):
        c = max(2, cell / 2 ** o)
        # keep tiling exact: a cell count that divides the width
        if wrap:
            c = w / max(1, round(w / c))
        out += amp * vnoise(w, h, c, seed + o * 31, wrap)
        tot += amp
        amp *= 0.5
    return out / tot


def blur(a, r):
    """box blur, a few passes (cheap and good enough for shading)"""
    for _ in range(3):
        k = 2 * r + 1
        c = np.cumsum(np.pad(a, ((0, 0), (r + 1, r)), mode='wrap'), axis=1)
        a = (c[:, k:] - c[:, :-k]) / k
        c = np.cumsum(np.pad(a, ((r + 1, r), (0, 0)), mode='edge'), axis=0)
        a = (c[k:] - c[:-k]) / k
    return a


# ------------------------------------------------------------------ clouds, v2
def cumulus(w, h, seed, banks, tones, light=(-0.52, -0.6, 0.6), soft=0.0, puff=1.0, flat=True):
    """Cumulus: round puffs seen as balls in space (the nearest one shows), each
    lit from the upper left, with soft creases where they meet and edges
    roughened by noise. Not flat discs: every puff has its own curved light.
    Tileable sideways. banks: (centre x, base y, width, height). tones: dark -> light."""
    rnd = random.Random(seed)
    L = np.array(light) / np.linalg.norm(light)
    wx = 5 * (fbm(w, h, 24, seed, 3) - 0.5) * 2
    wy = 4 * (fbm(w, h, 20, seed + 5, 3) - 0.5) * 2
    Z = np.full((h, w), -1e9)       # how near the nearest surface is
    NX, NY, NZ = np.zeros((h, w)), np.zeros((h, w)), np.ones((h, w))
    HT = np.zeros((h, w))           # how high in its bank (for the warm top)
    BASE = np.zeros((h, w))         # the flat underside of the puff's own bank
    for cx, base, bw, bh in banks:
        n = int(40 + bw / 5)
        puffs = []
        for _ in range(n):
            u = rnd.uniform(-1, 1)
            reach = 1 - abs(u) ** 1.5
            v = rnd.random() ** 0.85 * reach
            r = bh * (0.05 + 0.13 * rnd.random() ** 1.6) * (0.5 + 0.7 * reach) * puff
            by = base - r * 0.2 - v * (bh - 1.1 * r)
            puffs.append((cx + u * bw / 2, by, r, (1 - v) * bh * 0.5 + rnd.random() * r * 0.4, v, base - bh * 0.06))
        for bx, by, r, zoff, v, flatb in puffs:
            x0, x1 = int(bx - r - 6), int(bx + r + 7)
            y0, y1 = max(0, int(by - r - 6)), min(h, int(by + r + 7))
            if y1 <= y0:
                continue
            cols = np.arange(x0, x1) % w
            ys = np.arange(y0, y1)
            gx = np.arange(x0, x1)[None, :] + wx[y0:y1][:, cols]
            gy = ys[:, None] + wy[y0:y1][:, cols]
            dx, dy = (gx - bx) / r, (gy - by) / r
            q = 1 - dx * dx - dy * dy
            ok = q > 0
            z = np.sqrt(np.clip(q, 0, 1))
            zz = z * r + zoff
            sub = (slice(y0, y1), cols)
            win = ok & (zz > Z[sub])
            for arr, val in ((Z, zz), (NX, dx), (NY, dy), (NZ, z), (HT, np.full_like(z, v)), (BASE, np.full_like(z, flatb))):
                blk = arr[sub]
                blk[win] = val[win]
                arr[sub] = blk
    y = np.mgrid[0:h, 0:w][0].astype(float)
    inside = Z > -1e8
    if flat:
        inside &= y < BASE + 2 * (fbm(w, h, 16, seed + 9, 2) - 0.5) * 2
    # melt the balls together: the light follows a smoothed surface, with
    # small bumps of its own
    m = inside.astype(float)
    sm = lambda a, rr: blur(a * m, rr) / np.maximum(blur(m, rr), 1e-3)
    bx_, by_ = np.gradient(blur(fbm(w, h, 10, seed + 21, 2), 1))
    NX, NY, NZ = sm(NX, 4) + bx_ * 3, sm(NY, 4) + by_ * 3, sm(NZ, 4)
    ln = np.sqrt(NX ** 2 + NY ** 2 + NZ ** 2) + 1e-6
    NX, NY, NZ = NX / ln, NY / ln, NZ / ln
    lam = np.clip(NX * L[0] + NY * L[1] + NZ * L[2], -1, 1)
    # creases: a puff's own edge, where the one behind takes over
    crease = np.clip(1 - NZ * 1.6, 0, 1) * 0.5
    under = np.clip((y - (BASE - 30)) / 30, 0, 1) ** 1.3
    fine = fbm(w, h, 12, seed + 13, 2) - 0.5
    # DEV 0.0.9: deeper undersides: each puff's lower part is shaded by the puffs over it, the
    # flat base is a darker band, and the light is spread over the whole palette (bright tops
    # stay bright; the bellies now reach the palette's shadow end)
    occl_up = np.roll(blur(m, 5), 6, axis=0)
    lit = 0.34 + 0.54 * lam - 0.16 * crease + 0.12 * HT - 0.38 * under + 0.06 * fine
    lit = lit - 0.12 * np.clip(occl_up - 0.55, 0, 1)
    edge = inside & (blur(inside.astype(float), 1) < 0.8)
    lit = np.where(edge, lit + np.where(lam > 0.1, 0.2, 0.08), lit)
    v = lit[inside]
    if v.size:
        lo_, hi_ = np.percentile(v, 3), np.percentile(v, 98)
        lit = (lit - lo_) / max(1e-3, hi_ - lo_)
        lit = np.clip(lit, 0, 1) ** 1.05
    lit = lit * (1 - soft) + soft * 0.62
    im = ramp(np.clip(lit, 0, 1), tones, 0.8)
    out = np.dstack([im, np.where(inside, 255, 0).astype(np.uint8)])
    out[~inside] = 0
    return Image.fromarray(out, 'RGBA')


def wisps(w, h, seed, tone, alpha=150, y0=0.2, y1=0.7):
    """thin high streaks (cirrus)"""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    n = fbm(w, h, 60, seed, 4)
    band = np.exp(-((y / h - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 2)
    s = fbm(w, h, 9, seed + 3, 2)
    v = np.clip((n - 0.52) * 4 * band, 0, 1) * (0.6 + 0.4 * s)
    m = v > (bayer(w, h) * 0.9 + 0.08)
    out = np.zeros((h, w, 4), np.uint8)
    out[m] = rgb(tone) + (alpha,)
    return Image.fromarray(out, 'RGBA')


# ------------------------------------------------------------------ painting helpers
def canvas(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    return im, d


def tex(w, h, stops, seed, cell=7, amount=0.45, base=0.5, grad=None):
    """a dithered surface: plaster, asphalt, concrete"""
    n = fbm(w, h, cell, seed, 3, wrap=False)
    t = base + (n - 0.5) * amount
    if grad is not None:
        t = t + grad
    return Image.fromarray(ramp(np.clip(t, 0, 1), [rgb(c) for c in stops], 0.9)).convert('RGBA')


def paste(im, part, x, y):
    im.alpha_composite(part, (int(x), int(y)))


def shade_rect(im, box_, color, alpha):
    o = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(o).rectangle(box_, fill=rgb(color) + (alpha,))
    im.alpha_composite(o)


def light_wash(im, x0, y0, x1, y1, warm='#fff0d8', a0=70):
    """the low sun on a wall: warm upper left, cooler lower right"""
    w, h = x1 - x0, y1 - y0
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    t = np.clip(1 - (xx / max(w, 1) * 0.55 + yy / max(h, 1) * 0.75), 0, 1) ** 1.6
    a = (t * a0 * (bayer(w, h) * 0.5 + 0.75)).astype(np.uint8)
    o = np.zeros((h, w, 4), np.uint8)
    o[..., :3] = rgb(warm)
    o[..., 3] = a
    reg = im.crop((x0, y0, x1, y1))
    mask = np.array(reg)[..., 3] > 0
    o[..., 3] = np.where(mask, o[..., 3], 0)
    reg.alpha_composite(Image.fromarray(o, 'RGBA'))
    im.paste(reg, (x0, y0))


def bricks(w, h, seed, tones=('#9a5a5e', '#b06a66', '#c47c70', '#d49482'), mortar='#e8c8bc'):
    r = random.Random(seed)
    im = Image.new('RGBA', (w, h), rgb(mortar) + (255,))
    d = ImageDraw.Draw(im)
    for row, y in enumerate(range(0, h, 4)):
        off = (row % 2) * 4
        for x in range(-off, w, 8):
            c = rgb(r.choice(tones))
            if r.random() < 0.08 + 0.25 * (y / h) ** 3:
                c = mix(c, rgb('#6e4a5a'), 0.3)
            elif r.random() < 0.05:
                c = mix(c, rgb('#f0c8b8'), 0.35)
            d.rectangle((x, y, x + 6, y + 2), fill=c)
    return im


def glass(w, h, seed, inner='#5d5a8a', sky_=('#c9d6f5', '#e9ddf3')):
    """a window pane: the sky's reflection, dark inside"""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    t = np.clip(0.75 - yy / max(h, 1) * 0.9 + (xx / max(w, 1)) * 0.15, 0, 1)
    a = ramp(t, smooth([inner, '#8e8cc0', sky_[0], sky_[1]], 9), 0.8)
    im = Image.fromarray(a).convert('RGBA')
    d = ImageDraw.Draw(im)
    for k in range(2):                        # a diagonal glint
        x = int(w * (0.25 + 0.35 * k))
        d.line((x, 0, x - h // 2, h), fill=rgb('#f6f2ff'))
    return im


def window(im, x, y, w, h, curtain='half', seed=0, frame='#f0e6ea', bars=False, sill=True, plant_=False):
    d = ImageDraw.Draw(im)
    # its shadow on the wall (light from the upper left)
    shade_rect(im, (x + 2, y + 2, x + w + 2, y + h + 3), '#3c2c4c', 60)
    d.rectangle((x - 1, y - 1, x + w, y + h), fill=rgb(frame), outline=LINE)
    paste(im, glass(w - 3, h - 3, seed), x + 1, y + 1)
    note('window', (x + 1, y + 1, x + w - 2, y + h - 2), curtain=curtain, seed=seed, bars=bars)
    r = random.Random(seed)
    cw = w - 3
    if curtain == 'half':          # two curtains drawn aside
        c = rgb(r.choice(['#f2b4c6', '#f7d6a4', '#c7b8ee', '#b9dcd0']))
        for side in (0, 1):
            cx = x + 1 if side == 0 else x + w - 2 - cw // 4
            d.rectangle((cx, y + 1, cx + cw // 4, y + h - 2), fill=c)
            for k in range(0, cw // 4, 2):
                d.line((cx + k, y + 1, cx + k, y + h - 2), fill=mix(c, LINE, 0.15))
    elif curtain == 'closed':
        c = rgb(r.choice(['#9fb3e6', '#e7a6bf', '#d8c3a5']))
        d.rectangle((x + 1, y + 1, x + w - 2, y + h - 2), fill=c)
        for k in range(0, cw, 3):
            d.line((x + 1 + k, y + 1, x + 1 + k, y + h - 2), fill=mix(c, LINE, 0.18))
        d.line((x + w // 2, y + 1, x + w // 2, y + h - 2), fill=mix(c, LINE, 0.35))
    elif curtain == 'blind':
        n = r.randint(h // 3, h - 4)
        for k in range(1, n, 2):
            d.line((x + 1, y + k, x + w - 2, y + k), fill=rgb('#efe6dc'))
            d.line((x + 1, y + k + 1, x + w - 2, y + k + 1), fill=rgb('#cfc2bf'))
    elif curtain == 'lace':
        o = Image.new('RGBA', (cw, h - 3), rgb('#fffaf4') + (150,))
        paste(im, o, x + 1, y + 1)
        for k in range(0, cw, 4):
            d.arc((x + k, y + h - 8, x + k + 4, y + h - 3), 0, 180, fill=rgb('#e8dcd8'))
    elif curtain == 'warm':        # a lamp still on inside
        o = Image.new('RGBA', (cw, h - 3), rgb('#ffd99a') + (150,))
        paste(im, o, x + 1, y + 1)
    if bars:                       # burglar bars, common on low floors
        for k in range(x + 3, x + w - 1, 5):
            d.line((k, y - 2, k, y + h + 1), fill=rgb('#6c6a82'))
        d.line((x - 2, y + h // 2, x + w + 1, y + h // 2), fill=rgb('#6c6a82'))
    d.line((x + w // 2, y, x + w // 2, y + h - 1), fill=rgb(frame))
    if sill:
        d.rectangle((x - 3, y + h + 1, x + w + 2, y + h + 3), fill=rgb('#e9dfe3'), outline=LINE)
    if plant_:
        plant(d, x + w - 8, y + h, seed, 6, 9, ('#6f8f6a', '#8fae7c', '#b8cf9a'))


def pole(im, x, top, bottom, seed, notice=None, lamp=False, transformer=False):
    d = ImageDraw.Draw(im)
    shade_rect(im, (x + 5, bottom - 2, x + 34, bottom + 1), '#3c2c4c', 40)   # its shadow on the pavement
    d.rectangle((x - 4, top, x + 4, bottom), fill=rgb('#b8b2c4'), outline=LINE)
    d.line((x - 3, top + 1, x - 3, bottom - 1), fill=rgb('#e6e0ec'))
    d.line((x + 3, top + 1, x + 3, bottom - 1), fill=rgb('#8e88a6'))
    for yy in range(top + 20, bottom - 40, 26):                             # climbing steps
        d.rectangle((x + 4, yy, x + 9, yy + 1), fill=rgb('#7d7892'))
    d.rectangle((x - 22, top + 8, x + 22, top + 11), fill=rgb('#8e88a6'), outline=LINE)  # the cross arm
    for k in (-18, -6, 6, 18):
        d.rectangle((k + x - 1, top + 4, k + x + 1, top + 8), fill=rgb('#f4f0f8'), outline=LINE)
    if transformer:
        d.rounded_rectangle((x + 4, top + 26, x + 20, top + 52), 3, fill=rgb('#a6aab8'), outline=LINE)
        d.line((x + 6, top + 28, x + 6, top + 50), fill=rgb('#d0d4de'))
    if lamp:
        note('lamp', (x - 24, top + 28, x - 10, top + 35))
        d.line((x, top + 36, x - 16, top + 30), fill=LINE, width=2)
        d.polygon([(x - 24, top + 30), (x - 10, top + 28), (x - 12, top + 34), (x - 22, top + 35)], fill=rgb('#8e88a6'), outline=LINE)
    if notice:                      # paper taped on, a little crooked
        nx, ny, nw, nh = x - 9, bottom - 118, 22, 30
        poly = [(nx, ny + 1), (nx + nw, ny), (nx + nw + 1, ny + nh), (nx + 1, ny + nh + 1)]
        d.polygon([(p[0] + 1, p[1] + 1) for p in poly], fill=mix(rgb('#b8b2c4'), LINE, 0.4))
        d.polygon(poly, fill=rgb('#fbf6e6'), outline=rgb('#cbbfa8'))
        d.rectangle((nx + 3, ny + 3, nx + nw - 3, ny + 8), fill=rgb(notice))
        for k in range(4):
            d.line((nx + 3, ny + 12 + k * 4, nx + nw - 4 - (k % 2) * 4, ny + 12 + k * 4), fill=rgb('#9c94a8'))
        for tx in (nx + 2, nx + nw - 4):
            d.rectangle((tx, ny - 1, tx + 3, ny + 1), fill=rgb('#e8e0c8'))


def wires(im, poles, ys, sag=14):
    """cables from pole to pole, sagging"""
    d = ImageDraw.Draw(im)
    for (x0, x1) in zip(poles, poles[1:]):
        for k, y0 in enumerate(ys):
            pts = []
            for i in range(41):
                t = i / 40
                pts.append((x0 + (x1 - x0) * t, y0 + sag * (1 + k * 0.3) * 4 * t * (1 - t)))
            d.line(pts, fill=rgb('#4a3d62'))


# ------------------------------------------------------------------ the street itself (layer 07)
def street():
    im, d = canvas(W, H)
    G = GROUND
    # pavement, kerb, road
    paste(im, tex(W, 12, ['#b9b0c4', '#cdc4d2', '#ddd4dc', '#ebe2e4'], 3, 5, 0.5, 0.55), 0, G)
    for x in range(0, W, 24):
        d.line((x, G, x - 3, G + 11), fill=rgb('#a69cb4'))
    d.line((0, G + 5, W, G + 5), fill=rgb('#b0a6bc'))
    d.rectangle((0, G + 12, W, G + 15), fill=rgb('#e6dee6'), outline=rgb('#8c829e'))
    paste(im, tex(W, H - G - 16, ['#5f5a78', '#6c6686', '#7a7392', '#888098'], 8, 9, 0.6, 0.5), 0, G + 16)
    for x in range(30, W, 70):                                   # a faded line on the road
        d.rectangle((x, H - 10, x + 34, H - 9), fill=rgb('#b9b2c6'))
    for x in range(0, W, 3):                                     # the low sun across the road
        if (x // 3) % 2 == 0:
            d.point((x, G + 17), fill=rgb('#9a93ae'))

    # ---- A. the protagonist's building (a red brick villa), x 110-520
    x0, x1, top = 110, 520, 160
    paste(im, bricks(x1 - x0, G - top, 1), x0, top)
    d.rectangle((x0, top, x1, G), outline=LINE)
    for y in (G - 120, G - 210):                                 # floor slabs
        d.rectangle((x0 - 2, y, x1 + 2, y + 4), fill=rgb('#e9d7d0'), outline=LINE)
        shade_rect(im, (x0, y + 5, x1, y + 7), '#3c2c4c', 50)
    d.rectangle((x0 - 6, top - 10, x1 + 6, top), fill=rgb('#7da89a'), outline=LINE)   # the roof edge
    d.line((x0 - 5, top - 9, x1 + 5, top - 9), fill=rgb('#a9d0c0'))
    d.rectangle((x0 + 30, top - 34, x0 + 72, top - 10), fill=rgb('#e7e2ea'), outline=LINE)   # water tank
    d.ellipse((x0 + 30, top - 40, x0 + 72, top - 28), fill=rgb('#f4f0f6'), outline=LINE)
    for k in range(5):                                           # laundry on the roof
        cx = x0 + 300 + k * 16
        d.line((x0 + 290, top - 26, x0 + 380, top - 22), fill=LINE)
        d.rectangle((cx, top - 25 + k // 3, cx + 10, top - 12 + (k % 2) * 3), fill=rgb(['#f2b4c6', '#ffffff', '#b9c8f0', '#f7d6a4', '#d9d0ec'][k]), outline=LINE)
    curt = ['half', 'closed', 'blind', 'lace', 'warm', 'half']
    for fl, y in enumerate((G - 196, G - 106)):
        for k, x in enumerate((x0 + 26, x0 + 136, x0 + 250, x0 + 350)):
            if fl == 1 and k == 1:
                continue
            window(im, x, y + 18 if fl else y + 14, 44 if k != 3 else 34, 46, curt[(k + fl * 2) % 6], seed=fl * 10 + k, bars=fl == 1, plant_=(fl, k) in ((0, 2), (1, 3)))
    # an air conditioner hanging out, a gas pipe climbing up
    box(d, x0 + 196, G - 156, x0 + 230, G - 134, rgb('#eceaf2'), rgb('#ffffff'), rgb('#b9b6c8'))
    for k in range(5):
        d.line((x0 + 200 + k * 6, G - 152, x0 + 200 + k * 6, G - 138), fill=rgb('#a9a6ba'))
    shade_rect(im, (x0 + 231, G - 152, x0 + 234, G - 132), '#3c2c4c', 60)
    d.rectangle((x1 - 18, top + 4, x1 - 15, G - 4), fill=rgb('#f2c94c'), outline=LINE)
    d.rectangle((x1 - 24, G - 64, x1 - 9, G - 54), fill=rgb('#e6d28c'), outline=LINE)   # the gas meter
    # the entrance: steps, glass doors, a light, the name
    ex = 262
    d.rectangle((ex - 14, G - 104, ex + 84, G - 98), fill=rgb('#d9cbd0'), outline=LINE)   # canopy
    shade_rect(im, (ex - 12, G - 97, ex + 84, G - 92), '#3c2c4c', 70)
    d.rectangle((ex, G - 92, ex + 70, G - 6), fill=rgb('#8c8aa4'), outline=LINE)
    for k in (0, 1):
        gx = ex + 3 + k * 33
        d.rectangle((gx, G - 89, gx + 31, G - 7), fill=rgb('#cfc9dc'), outline=LINE)
        paste(im, glass(28, 78, 30 + k, '#4c4870'), gx + 2, G - 87)
        note('door', (gx + 2, G - 87, gx + 30, G - 9))
        d.rectangle((gx + (25 if k == 0 else 3), G - 52, gx + (27 if k == 0 else 5), G - 40), fill=rgb('#f4f0f8'), outline=LINE)
    for k in range(3):
        d.rectangle((ex - 8 - k * 3, G - 6 + k * 2, ex + 78 + k * 3, G - 4 + k * 2), fill=rgb(['#e4dbe0', '#d4cad3', '#c4b9c6'][k]), outline=LINE)
    d.rectangle((ex + 24, G - 116, ex + 46, G - 109), fill=rgb('#fff6d8'), outline=LINE)   # the lamp
    note('entrance-lamp', (ex + 24, G - 116, ex + 46, G - 109))
    d.rectangle((ex - 4, G - 124, ex + 74, G - 110), fill=rgb('#f4ead8'), outline=rgb('#a98f7c'))
    text(d, (ex + 35, G - 123), '꽃 잎 빌 라', rgb('#6b4f62'), 11, 'ma')
    # mailboxes by the door
    mx = ex + 92
    d.rectangle((mx, G - 72, mx + 40, G - 34), fill=rgb('#b9c0d8'), outline=LINE)
    for r_ in range(3):
        for c_ in range(3):
            bx, by = mx + 3 + c_ * 12, G - 69 + r_ * 11
            d.rectangle((bx, by, bx + 10, by + 9), fill=rgb('#d8dcec'), outline=rgb('#6f7392'))
            d.line((bx + 2, by + 3, bx + 8, by + 3), fill=LINE)
    d.rectangle((mx + 16, G - 49, mx + 24, G - 44), fill=rgb('#fffaf2'))   # a letter sticking out
    shade_rect(im, (mx + 41, G - 70, mx + 44, G - 33), '#3c2c4c', 60)
    light_wash(im, x0, top, x1, G, a0=60)

    # ---- B. the way into the inner alley, x 520-592
    d.rectangle((520, 250, 592, G), fill=rgb('#7c6f9a'))
    for k in range(9):                                           # steps going up and away
        y = G - 6 - k * 9
        d.rectangle((530 + k * 2, y, 582 - k * 2, y + 6), fill=mix(rgb('#b4a8c8'), rgb('#7c6f9a'), k / 10), outline=mix(LINE, rgb('#7c6f9a'), k / 10))
    d.rectangle((544, 268, 568, 290), fill=rgb('#ffe3b0'), outline=LINE)   # a warm window far inside
    note('window', (545, 269, 567, 289), curtain='warm', seed=544)
    d.line((520, 250, 520, G), fill=LINE)
    plant(d, 586, G, 41, 9, 15, ('#4f6f62', '#6f8f6a', '#a0b888'))

    # ---- C. the old villa with the laundry, x 592-1000
    x0, x1, top = 592, 1000, 252
    paste(im, tex(x1 - x0, G - top, ['#d8c4b6', '#e4d2c2', '#efe0d0', '#f6ecde'], 21, 6, 0.55, 0.55), x0, top)
    r = random.Random(22)
    for _ in range(14):                                          # rain stains under the sills
        sx, sy = r.randint(x0 + 10, x1 - 10), r.randint(top + 30, G - 60)
        for k in range(r.randint(8, 22)):
            d.point((sx + r.randint(-1, 1), sy + k), fill=rgb('#c9b2a8'))
    d.rectangle((x0, top, x1, G), outline=LINE)
    # a tiled roof lip
    for k in range(x0 - 8, x1 + 8, 6):
        d.rounded_rectangle((k, top - 14, k + 6, top - 2), 2, fill=rgb('#6f9ab0'), outline=LINE)
    d.line((x0 - 8, top - 14, x1 + 8, top - 14), fill=rgb('#a9cbe0'))
    shade_rect(im, (x0, top, x1, top + 5), '#3c2c4c', 55)
    for k, x in enumerate((x0 + 30, x0 + 120, x0 + 230, x0 + 330)):
        window(im, x, top + 26, 46, 44, ['closed', 'lace', 'half', 'blind'][k], seed=60 + k, frame='#e6eef2', plant_=k == 2)
    # laundry on a line between two windows
    d.line((x0 + 80, top + 80, x0 + 226, top + 82), fill=LINE)
    for k, c in enumerate(['#f7d6a4', '#ffffff', '#9fb3e6', '#f2b4c6', '#ffffff', '#c7b8ee']):
        cx = x0 + 90 + k * 22
        d.rectangle((cx, top + 81, cx + 14, top + 96 + (k % 3) * 3), fill=rgb(c), outline=LINE)
    # an outside staircase to the first floor, with flowerpots on it
    sx = x1 - 70
    for k in range(10):
        y = G - 8 - k * 10
        d.rectangle((sx + k * 6, y, sx + k * 6 + 16, y + 4), fill=rgb('#d0c0c0'), outline=LINE)
    d.line((sx, G - 30, sx + 60, G - 128), fill=rgb('#8e7f9c'), width=2)
    for k, c in ((2, '#e8a7b4'), (5, '#a9c9f2'), (7, '#f7d6a4')):
        plant(d, sx + k * 6 + 8, G - 8 - k * 10, 70 + k, 7, 10, ('#6f8f6a', '#8fae7c', '#b8cf9a'))
    # the laundry shop: shutter half up, window, an old tilted sign
    lx = x0 + 40
    d.rectangle((lx, G - 104, lx + 200, G - 2), fill=rgb('#c9bfc8'), outline=LINE)
    for y in range(G - 104, G - 62, 3):                          # the shutter, half up
        d.line((lx + 1, y, lx + 199, y), fill=rgb('#aaa2b4'))
    d.rectangle((lx + 4, G - 62, lx + 120, G - 4), fill=rgb('#e4dcd6'), outline=LINE)
    paste(im, glass(112, 54, 71, '#6f6a8c', ('#d9e2f7', '#f2e8f4')), lx + 6, G - 60)
    note('closed', (lx + 6, G - 60, lx + 118, G - 6))
    for k in range(5):                                           # shirts hanging inside
        cx = lx + 14 + k * 20
        d.line((lx + 8, G - 52, lx + 116, G - 52), fill=rgb('#5a5478'))
        d.polygon([(cx, G - 50), (cx + 14, G - 50), (cx + 16, G - 30), (cx - 2, G - 30)], fill=rgb(['#ffffff', '#f2d4dc', '#cfe0f4', '#ffffff', '#efe2c4'][k]), outline=rgb('#8a84a0'))
    d.rectangle((lx + 128, G - 62, lx + 194, G - 4), fill=rgb('#9a8fb0'), outline=LINE)
    d.rectangle((lx + 132, G - 58, lx + 190, G - 8), fill=rgb('#b5aac8'))
    d.rectangle((lx + 184, G - 36, lx + 187, G - 30), fill=rgb('#f4f0f8'))
    sign = Image.new('RGBA', (124, 22), rgb('#2f6e8c') + (255,))
    sd = ImageDraw.Draw(sign)
    sd.fontmode = '1'
    sd.rectangle((0, 0, 123, 21), outline=rgb('#f4f0f8'))
    text(sd, (62, 4), '행 복 세 탁', rgb('#fff6d8'), 12, 'ma')
    sign = sign.rotate(-3, resample=Image.NEAREST, expand=True)
    paste(im, sign, lx + 36, G - 132)
    shade_rect(im, (lx + 40, G - 106, lx + 164, G - 104), '#3c2c4c', 60)
    light_wash(im, x0, top, x1, G, a0=50)

    # ---- D. a pole with a notice in front of the villa
    pole(im, 606, 150, G, 1, notice='#e2687f', transformer=True)

    # ---- E. the corner shop, x 1010-1400
    x0, x1, top = 1010, 1400, 290
    paste(im, tex(x1 - x0, G - top, ['#cfcbd8', '#dcd8e2', '#e8e4ec', '#f4f0f6'], 31, 8, 0.35, 0.55), x0, top)
    d.rectangle((x0, top, x1, G), outline=LINE)
    for k, x in enumerate((x0 + 40, x0 + 300)):
        window(im, x, top + 14, 40, 30, ['blind', 'closed'][k], seed=90 + k, frame='#f4f0f6', sill=False)
    # the sign band
    d.rectangle((x0 + 6, G - 140, x1 - 6, G - 112), fill=rgb('#fffaf2'), outline=LINE)
    d.rectangle((x0 + 6, G - 140, x0 + 40, G - 112), fill=rgb('#6fb3a2'))
    d.ellipse((x0 + 14, G - 134, x0 + 32, G - 118), fill=rgb('#fffaf2'))
    text(d, ((x0 + x1) // 2 + 14, G - 133), '모 퉁 이  편 의 점', rgb('#3f6f66'), 12, 'ma')
    text(d, (x1 - 24, G - 133), '24', rgb('#e2687f'), 12, 'ma')
    shade_rect(im, (x0 + 8, G - 111, x1 - 4, G - 108), '#3c2c4c', 60)
    # glass front with shelves inside, warm light
    gx0, gx1 = x0 + 12, x1 - 12
    d.rectangle((gx0, G - 106, gx1, G - 2), fill=rgb('#e6e2ec'), outline=LINE)
    inside = Image.new('RGBA', (gx1 - gx0 - 4, 100), rgb('#fff2dc') + (255,))
    idr = ImageDraw.Draw(inside)
    r = random.Random(33)
    for sy in (14, 40, 66):
        idr.rectangle((0, sy + 18, inside.width, sy + 20), fill=rgb('#b9b0c8'))
        x = 4
        while x < inside.width - 8:
            w_ = r.randint(4, 9)
            h_ = r.randint(8, 17)
            idr.rectangle((x, sy + 18 - h_, x + w_, sy + 18), fill=rgb(r.choice(['#f29fb8', '#9fd0a4', '#ffd36b', '#8fb3e8', '#f7a26b', '#c7b8ee', '#ffffff', '#e2687f'])))
            x += w_ + 1
    for k in range(0, inside.width, 2):
        idr.point((k, 2), fill=rgb('#ffffff'))
    paste(im, inside, gx0 + 2, G - 104)
    note('store', (gx0 + 2, G - 104, gx0 + 2 + inside.width, G - 4))
    note('store-sign', (x0 + 6, G - 140, x1 - 6, G - 112))
    o = Image.new('RGBA', inside.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(o)
    for k in range(0, inside.width + 100, 46):                   # reflections on the glass
        od.polygon([(k, 0), (k + 14, 0), (k - 30, 100), (k - 44, 100)], fill=rgb('#ffffff') + (60,))
    paste(im, o, gx0 + 2, G - 104)
    for x in range(gx0 + 90, gx1, 90):                           # the window frames
        d.rectangle((x, G - 106, x + 3, G - 2), fill=rgb('#a9a6b8'), outline=LINE)
    dx_ = x0 + 200                                               # the door
    d.rectangle((dx_, G - 104, dx_ + 46, G - 2), fill=rgb('#c9c4d6'), outline=LINE)
    d.rectangle((dx_ + 4, G - 100, dx_ + 42, G - 6), outline=rgb('#8c88a6'))
    d.rectangle((dx_ + 36, G - 60, dx_ + 39, G - 44), fill=rgb('#f4f0f8'), outline=LINE)
    d.rectangle((dx_ + 8, G - 74, dx_ + 30, G - 68), fill=rgb('#e2687f'))
    # boxes by the door, a bin, folded chairs
    for (bx, by, bw, bh) in ((x0 + 262, G - 22, 30, 22), (x0 + 290, G - 18, 26, 18), (x0 + 268, G - 40, 24, 18)):
        d.rectangle((bx, by, bx + bw, by + bh), fill=rgb('#d9b48c'), outline=LINE)
        d.line((bx + bw // 2, by, bx + bw // 2, by + bh), fill=rgb('#f0dcb0'))
        d.line((bx + 1, by + 1, bx + bw - 1, by + 1), fill=rgb('#ecd0a8'))
        shade_rect(im, (bx + bw + 1, by + 3, bx + bw + 4, by + bh), '#3c2c4c', 55)
    d.rectangle((x0 + 330, G - 40, x0 + 352, G - 2), fill=rgb('#6fb3a2'), outline=LINE)
    d.rectangle((x0 + 328, G - 44, x0 + 354, G - 38), fill=rgb('#5a9a8a'), outline=LINE)
    for k in range(2):
        cx = x0 + 120 + k * 22
        d.line((cx, G - 2, cx + 8, G - 36), fill=rgb('#e2687f'), width=2)
        d.line((cx + 16, G - 2, cx + 8, G - 36), fill=rgb('#e2687f'), width=2)
    light_wash(im, x0, top, x1, G, a0=40)

    # ---- F. a low wall, a bicycle leaning on it, x 1400-1480
    paste(im, tex(80, 64, ['#b9a9c4', '#c9b9d0', '#d8cadc', '#e6d8e4'], 41, 4, 0.5, 0.55), 1400, G - 64)
    d.rectangle((1400, G - 64, 1480, G), outline=LINE)
    d.rectangle((1398, G - 68, 1482, G - 64), fill=rgb('#e6d8e4'), outline=LINE)

    # ---- G. the small playground behind a fence, x 1480-1980
    px0, px1 = 1480, 1980
    d.rectangle((px0, G - 4, px1, G), fill=rgb('#d8c8b0'))
    for x in range(px0, px1, 6):                                 # the green mesh fence
        d.line((x, G - 46, x, G - 4), fill=rgb('#7fa88e'))
    for y in range(G - 46, G - 4, 6):
        d.line((px0, y, px1, y), fill=rgb('#7fa88e'))
    d.rectangle((px0, G - 50, px1, G - 46), fill=rgb('#5f8f74'), outline=LINE)
    for x in range(px0, px1 + 1, 100):
        d.rectangle((x - 2, G - 54, x + 2, G), fill=rgb('#5f8f74'), outline=LINE)
    # a bare winter tree
    tx = 1560

    def branch(x, y, ang, ln, wdt, depth, rr):
        if depth == 0 or ln < 4:
            return
        x2, y2 = x + math.cos(ang) * ln, y - math.sin(ang) * ln
        d.line((x, y, x2, y2), fill=rgb('#6f5a78') if depth > 2 else rgb('#8f7a98'), width=max(1, int(wdt)))
        for k in (-1, 1):
            branch(x2, y2, ang + k * rr.uniform(0.25, 0.6), ln * rr.uniform(0.62, 0.8), wdt * 0.65, depth - 1, rr)
    branch(tx, G - 46, math.pi / 2, 70, 7, 7, random.Random(5))
    rr = random.Random(9)
    for k in range(14):                                          # a few dry leaves left
        lx_, ly_ = tx - 70 + rr.randint(0, 140), G - 150 + rr.randint(0, 70)
        d.rectangle((lx_, ly_, lx_ + 1, ly_ + 1), fill=rgb(rr.choice(['#d99a6c', '#c98a7c', '#e8b48c'])))
    # the slide, striped
    sx = 1690
    d.rectangle((sx, G - 92, sx + 4, G - 4), fill=rgb('#e2687f'), outline=LINE)
    d.rectangle((sx + 26, G - 92, sx + 30, G - 4), fill=rgb('#e2687f'), outline=LINE)
    d.rectangle((sx - 2, G - 96, sx + 32, G - 90), fill=rgb('#ffd36b'), outline=LINE)
    for k in range(7):
        d.line((sx + 4, G - 84 + k * 11, sx + 26, G - 84 + k * 11), fill=rgb('#e2687f'), width=2)
    slide = [(sx + 30, G - 92), (sx + 40, G - 92), (sx + 110, G - 14), (sx + 122, G - 8), (sx + 122, G - 2), (sx + 104, G - 2), (sx + 30, G - 82)]
    d.polygon(slide, fill=rgb('#8fb3e8'), outline=LINE)
    for k in range(0, 70, 8):                                    # its stripes
        d.line((sx + 34 + k, G - 88 + k * 1.1, sx + 30 + k, G - 82 + k * 1.1), fill=rgb('#fffaf2'), width=2)
    # the swings
    wx = 1820
    d.line((wx, G - 4, wx + 14, G - 110), fill=rgb('#8f7fd0'), width=3)
    d.line((wx + 28, G - 4, wx + 14, G - 110), fill=rgb('#8f7fd0'), width=3)
    d.line((wx + 110, G - 4, wx + 124, G - 110), fill=rgb('#8f7fd0'), width=3)
    d.line((wx + 138, G - 4, wx + 124, G - 110), fill=rgb('#8f7fd0'), width=3)
    d.rectangle((wx + 10, G - 114, wx + 130, G - 108), fill=rgb('#a99ad8'), outline=LINE)
    for cx in (wx + 48, wx + 88):
        d.line((cx, G - 108, cx, G - 40), fill=rgb('#6c6a82'))
        d.line((cx + 18, G - 108, cx + 18, G - 40), fill=rgb('#6c6a82'))
        d.rectangle((cx - 2, G - 40, cx + 20, G - 36), fill=rgb('#ffd36b'), outline=LINE)
    # the sandbox edge
    d.rectangle((1760, G - 12, 1810, G - 4), fill=rgb('#e8d4b0'), outline=LINE)

    # ---- H. a second pole, a house wall behind the parked car, x 1980-2200
    paste(im, tex(220, 150, ['#c8b8c8', '#d6c6d4', '#e2d4de', '#eee2e8'], 51, 7, 0.45, 0.55), 1980, G - 150)
    d.rectangle((1980, G - 150, 2200, G), outline=LINE)
    for k in range(1980, 2200, 8):
        d.rounded_rectangle((k, G - 162, k + 8, G - 150), 2, fill=rgb('#b0785e'), outline=LINE)
    window(im, 2040, G - 120, 40, 36, 'half', seed=111, frame='#f4f0f6', bars=True)
    window(im, 2130, G - 120, 40, 36, 'warm', seed=112, frame='#f4f0f6', bars=True)
    pole(im, 1990, 150, G, 2, lamp=True)

    # ---- I. the way to the bus stop: the road opens up, x 2200-2400
    paste(im, tex(200, 40, ['#d8cadc', '#e6d8e4', '#f0e6ee', '#faf4f6'], 61, 6, 0.4, 0.6), 2200, G - 40)
    d.rectangle((2200, G - 40, 2400, G), outline=LINE)
    for k in range(6):                                           # the zebra crossing on the main road
        d.rectangle((2240 + k * 26, H - 16, 2256 + k * 26, H - 4), fill=rgb('#efe8f0'))
    bx = 2300                                                    # the direction sign
    d.rectangle((bx - 2, G - 150, bx + 2, G), fill=rgb('#a9a6ba'), outline=LINE)
    d.rectangle((bx - 52, G - 150, bx + 52, G - 126), fill=rgb('#3f6fb0'), outline=LINE)
    d.rectangle((bx - 50, G - 148, bx + 50, G - 128), outline=rgb('#f4f0f8'))
    text(d, (bx - 12, G - 145), '버스정류장', rgb('#ffffff'), 12, 'ma')
    d.polygon([(bx + 44, G - 138), (bx + 37, G - 145), (bx + 37, G - 131)], fill=rgb('#ffffff'))
    d.rectangle((bx + 28, G - 140, bx + 37, G - 136), fill=rgb('#ffffff'))
    shade_rect(im, (bx + 53, G - 146, bx + 56, G - 124), '#3c2c4c', 50)

    a = np.array(im)
    foot = a[G - 1, :, 3] > 0
    for k, al in enumerate((70, 45, 25)):                        # contact shadow at every wall's foot
        o = np.zeros((1, W, 4), np.uint8)
        o[0, :, :3] = rgb('#3c2c4c')
        o[0, :, 3] = np.where(foot, al, 0)
        im.alpha_composite(Image.fromarray(o, 'RGBA'), (0, G + k))
    wires(im, [-200, 606, 1990, 2600], [168, 176, 186], 18)
    return im


# ------------------------------------------------------------------ behind the street
def villas(w, h, seed, tones, roofs, windows, haze=0.0, tall=(120, 230), gap=(4, 26), extras=True):
    """a row of houses and villas, each a little different (layers 05 and 06)"""
    r = random.Random(seed)
    im, d = canvas(w, h)
    x = -10
    while x < w:
        bw = r.choice((70, 90, 110, 140, 170))
        bh = r.randint(*tall)
        top = h - bh
        wall = rgb(r.choice(tones))
        d.rectangle((x, top, x + bw, h), fill=wall, outline=mix(wall, LINE, 0.55))
        d.line((x + 1, top + 1, x + 1, h), fill=mix(wall, (255, 246, 230), 0.35))     # lit left edge
        d.rectangle((x + bw - 3, top + 2, x + bw - 1, h), fill=mix(wall, LINE, 0.25))   # shade right
        kind = r.random()
        if kind < 0.45:                                  # a flat roof, a tank, an aerial
            d.rectangle((x - 2, top - 4, x + bw + 2, top), fill=mix(wall, (255, 255, 255), 0.3), outline=mix(wall, LINE, 0.55))
            if extras and r.random() < 0.6:
                tx = x + r.randint(6, bw - 26)
                d.rectangle((tx, top - 18, tx + 18, top - 4), fill=rgb('#e7e2ea'), outline=mix(rgb('#e7e2ea'), LINE, 0.5))
            if extras and r.random() < 0.5:
                ax = x + r.randint(10, bw - 10)
                d.line((ax, top - 4, ax, top - 22), fill=mix(wall, LINE, 0.6))
                d.line((ax - 6, top - 18, ax + 6, top - 18), fill=mix(wall, LINE, 0.6))
        elif kind < 0.8:                                 # a pitched tile roof
            rc = rgb(r.choice(roofs))
            d.polygon([(x - 6, top), (x + bw // 2, top - bw // 5), (x + bw + 6, top)], fill=rc, outline=mix(rc, LINE, 0.5))
            d.line((x - 4, top - 1, x + bw // 2, top - bw // 5 + 1), fill=mix(rc, (255, 255, 255), 0.3))
        else:                                            # a green waterproofed roof
            d.rectangle((x - 2, top - 5, x + bw + 2, top), fill=rgb('#7da89a'), outline=mix(rgb('#7da89a'), LINE, 0.5))
        rows = max(1, (bh - 30) // 34)
        cols = max(1, bw // 34)
        for ry in range(rows):
            for cx_ in range(cols):
                if r.random() < 0.12:
                    continue
                wx_ = x + 10 + cx_ * (bw - 16) // cols
                wy_ = top + 14 + ry * 34
                c = rgb(r.choice(windows))
                note('window', (wx_ + 1, wy_ + 1, wx_ + 13, wy_ + 15), curtain='villa', seed=wx_ * 7 + wy_)
                d.rectangle((wx_, wy_, wx_ + 14, wy_ + 16), fill=c, outline=mix(wall, LINE, 0.5))
                d.line((wx_ + 1, wy_ + 1, wx_ + 13, wy_ + 1), fill=mix(c, (255, 255, 255), 0.4))
                if r.random() < 0.3:
                    d.rectangle((wx_, wy_, wx_ + 6, wy_ + 16), fill=rgb(r.choice(['#f2b4c6', '#f7d6a4', '#c7b8ee', '#b9dcd0'])))
                if r.random() < 0.2:                     # a plant on the sill
                    d.rectangle((wx_ + 2, wy_ + 16, wx_ + 12, wy_ + 18), fill=rgb('#8fae7c'))
        x += bw + r.randint(*gap)
    if haze:
        a = np.array(im).astype(float)
        hz = np.array(rgb('#d8cdf0'), float)
        m = a[..., 3] > 0
        a[m, :3] = a[m, :3] * (1 - haze) + hz * haze
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    return im


def mountains(w, h, seed):
    """layer 04: a granite ridge far away, and towers at its foot. Tileable."""
    im, d = canvas(w, h)
    n = fbm(w, 1, 90, seed, 5)[0]
    n2 = fbm(w, 1, 30, seed + 1, 3)[0]
    n3 = fbm(w, 1, 50, seed + 2, 3)[0]
    tops = []
    for x in range(w):
        a = 2 * math.pi * x / w
        top = h * 0.45 - h * 0.32 * (0.5 + 0.5 * math.sin(a * 2 + 1)) * n[x] - 10 * n2[x]
        tops.append(top)
        d.line((x, top, x, h), fill=rgb('#aaa4da'))
    for x in range(1, w):                                # the sun side of each slope is lighter
        if tops[x] < tops[x - 1]:
            d.line((x, tops[x], x, tops[x] + 14), fill=rgb('#c4bce8'))
        d.point((x, tops[x]), fill=rgb('#dcd6f2'))
    for x in range(w):
        a = 2 * math.pi * x / w
        top = h * 0.7 - 22 * (0.5 + 0.5 * math.sin(a * 3 + 2)) - 12 * n3[x]
        d.line((x, top, x, h), fill=rgb('#b9b1e2'))
        d.point((x, top), fill=rgb('#d4ccf0'))
    r = random.Random(seed)
    x = 20
    while x < w - 30:                                    # towers far off
        bw, bh = r.choice((10, 14, 18)), r.randint(30, 70)
        if r.random() < 0.55:
            d.rectangle((x, h - bh, x + bw, h), fill=rgb('#c6bfea'))
            d.line((x, h - bh, x, h), fill=rgb('#ddd6f4'))
            for wy in range(h - bh + 4, h, 5):
                d.line((x + 2, wy, x + bw - 2, wy), fill=rgb('#d2cbee'))
        x += bw + r.randint(4, 30)
    return im


def foreground():
    """layer 09: things right in front of the lens (moves faster than the street)"""
    w, h = 2700, 160
    im, d = canvas(w, h)
    r = random.Random(77)
    for cx in (40, 760, 1330, 2010, 2560):              # low shrubs, out of focus
        for k in range(26):
            a = r.uniform(-1.3, 1.3)
            L = r.uniform(20, 60)
            tx, ty = cx + math.sin(a) * L * 1.2, h + 4 - math.cos(a) * L
            c = rgb(r.choice(('#4b3f74', '#5a4a84', '#66549a')))
            d.polygon([(cx, h + 6), (cx + math.sin(a) * L * 0.5 - 6, (h + ty) / 2), (tx, ty), (cx + math.sin(a) * L * 0.5 + 6, (h + ty) / 2 + 4)], fill=c + (255,))
    return im


# ------------------------------------------------------------------ objects on the street (layer 08)
def bench():
    im, d = canvas(64, 34)
    wood, lite = rgb('#c98f6c'), rgb('#e8b48c')
    for y in (4, 11):
        d.rectangle((2, y, 61, y + 4), fill=wood, outline=LINE)
        d.line((3, y + 1, 60, y + 1), fill=lite)
    d.rectangle((0, 18, 63, 22), fill=wood, outline=LINE)
    d.line((1, 19, 62, 19), fill=lite)
    for lx in (6, 54):
        d.rectangle((lx, 2, lx + 3, 33), fill=rgb('#6c6a82'), outline=LINE)
    d.rectangle((4, 22, 9, 33), fill=rgb('#6c6a82'), outline=LINE)
    d.rectangle((54, 22, 59, 33), fill=rgb('#6c6a82'), outline=LINE)
    return im


def bicycle():
    im, d = canvas(64, 46)
    for cx in (12, 52):
        d.ellipse((cx - 11, 23, cx + 11, 45), outline=rgb('#4a4466'), width=2)
        d.ellipse((cx - 2, 32, cx + 2, 36), fill=rgb('#8e88a6'))
    fr = rgb('#e2687f')
    d.line((12, 34, 28, 34, 44, 19, 22, 19, 12, 34), fill=fr, width=2)
    d.line((28, 34, 22, 15), fill=fr, width=2)
    d.line((44, 19, 52, 34), fill=fr, width=2)
    d.line((44, 19, 42, 11), fill=LINE, width=2)
    d.line((38, 10, 47, 10), fill=LINE, width=2)
    d.rectangle((18, 13, 27, 15), fill=rgb('#4a4466'))
    d.rectangle((46, 11, 50, 14), fill=rgb('#fffaf2'), outline=LINE)
    d.line((40, 11, 40, 17), fill=LINE)                  # a little charm hanging
    d.ellipse((37, 17, 43, 23), fill=rgb('#ffd36b'), outline=LINE)
    d.rectangle((46, 15, 58, 23), fill=rgb('#c9c4d6'), outline=LINE)
    for k in range(48, 58, 3):
        d.line((k, 15, k, 23), fill=rgb('#8e88a6'))
    return im


def pots():
    im, d = canvas(70, 40)
    for x, c, n, sz, ts in ((8, '#d98a6c', 11, 14, ('#5f8f74', '#7fa88e', '#a9c9a0')), (30, '#c9bfd8', 8, 10, ('#6f8f6a', '#8fae7c')),
                            (48, '#e8a7b4', 9, 12, ('#5f8f74', '#7fa88e')), (62, '#a98f7c', 6, 7, ('#8fae7c', '#b8cf9a'))):
        plant(d, x, 40, x, n, sz, ts)
        d.polygon([(x - 7, 30), (x + 7, 30), (x + 5, 40), (x - 5, 40)], fill=rgb(c), outline=LINE)
    return im


def umbrella():
    """a clear vinyl umbrella someone left leaning on the bench"""
    im, d = canvas(20, 46)
    d.polygon([(4, 6), (16, 6), (13, 36), (7, 36)], fill=rgb('#e9eef8') + (200,), outline=rgb('#8e9ab8'))
    for k in (8, 12):
        d.line((k, 6, 10, 36), fill=rgb('#b9c2d8'))
    d.line((10, 2, 10, 44), fill=rgb('#4a4466'))
    d.arc((7, 40, 14, 46), 0, 180, fill=rgb('#4a4466'), width=2)
    return im


def car():
    im, d = canvas(150, 62)
    body, lite, dark = rgb('#a9c4e6'), rgb('#d6e6f6'), rgb('#7f98c0')
    d.rounded_rectangle((2, 26, 148, 52), 8, fill=body, outline=LINE)
    d.polygon([(26, 28), (44, 6), (104, 6), (124, 28)], fill=body, outline=LINE)
    d.polygon([(32, 26), (48, 10), (72, 10), (72, 26)], fill=rgb('#e4ecf8'), outline=LINE)
    d.polygon([(78, 26), (78, 10), (100, 10), (116, 26)], fill=rgb('#e4ecf8'), outline=LINE)
    for k in range(48, 70, 5):                           # frost still on the glass
        d.point((k, 14), fill=(255, 255, 255))
        d.point((k + 2, 19), fill=(255, 255, 255))
    d.line((4, 30, 146, 30), fill=lite)
    d.line((4, 46, 146, 46), fill=dark)
    d.line((74, 28, 74, 50), fill=dark)
    for cx in (34, 118):
        d.ellipse((cx - 13, 38, cx + 13, 62), fill=rgb('#3f3a58'), outline=LINE)
        d.ellipse((cx - 6, 45, cx + 6, 57), fill=rgb('#c9c4d6'))
    d.rectangle((140, 32, 147, 38), fill=rgb('#ffe9a8'), outline=LINE)
    d.rectangle((2, 32, 7, 38), fill=rgb('#ff9fae'), outline=LINE)
    return im




# ------------------------------------------------------------------ people (NPC sprite sheets)
# One sheet per person: 8 columns x 5 rows of 48x96, facing right, at the same
# pixel size as the protagonist. Rows: idle (4), walk (8), look up (2), talk (2),
# their own act (4: a phone, stacking boxes, checking a watch...).
FW, FH, S = 48, 96, 8
GND = 91.5


def figure(sp, pose, p):
    parts = ['skin', 'hair', 'coat', 'sleeve', 'pants', 'shoes', 'scarf', 'hat', 'extra', 'skinb', 'coatb', 'pantsb', 'shoesb', 'hairb', 'hairl']
    K = {k: i + 1 for i, k in enumerate(parts)}
    ids = Image.new('L', (FW * S, FH * S), 0)
    d = ImageDraw.Draw(ids)
    h, g = sp['h'], sp.get('girth', 1.0)
    hunch = sp.get('hunch', 0.0)

    def ell(cx, cy, rx, ry, k):
        d.ellipse(((cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S), fill=K[k])

    def poly(pts, k):
        d.polygon([(x * S, y * S) for x, y in pts], fill=K[k])

    def limb(x0, y0, x1, y1, w0, w1, k):
        A.limb(d, x0, y0, x1, y1, w0, w1, K[k])

    walk = pose == 'walk'
    gait = sp.get('gait', 1.0)
    bob = (abs(math.sin(p)) * -1.4 + 0.7) * gait if walk else 0
    br = 0.6 * (0.5 - 0.5 * math.cos(p)) if pose in ('idle', 'act', 'look', 'talk') else 0
    sits = sp.get('sits') and pose != 'walk'               # DEV 0.0.5: on a bench or a bus seat
    hip = GND - (20.5 if sits else 33.5) * h
    hx, hy = 23, hip + bob
    legL = 16.8 * h
    if pose == 'act' and sp['act'] == 'work':                # bending down to the boxes
        hunch = 0.55 + 0.1 * math.sin(p)
    lean = (1.2 if walk else 0) * gait + hunch * 9
    sx, sy = hx + lean, hy - 25 * h - br + hunch * 5

    def leg(ph, back):
        k, sk = ('pantsb', 'shoesb') if back else ('pants', 'shoes')
        ox = (-1.5 if back else 1.5) * g
        if walk:
            sw = sp.get('stride', 0.47) * gait
            th = math.sin(ph) * sw
            kn = max(0.0, math.cos(ph)) * 0.8 + 0.08
            knee = (hx + ox * 0.5 + math.sin(th) * legL, hy + math.cos(th) * legL)
            foot = (knee[0] + math.sin(th - kn) * legL, min(GND, knee[1] + math.cos(th - kn) * legL))
        elif sits:
            knee = (hx + legL * 0.92 + ox * 0.3, hy + 0.8)
            foot = (knee[0] + 1.2, GND)
        else:
            bend = 2.5 * hunch
            knee = (hx + ox * 1.6 + 0.6 + bend, hy + legL)
            foot = (hx + ox * 1.9, GND)
        w = 4.4 * g * (0.85 + 0.15 * h)
        limb(hx + ox * 0.7, hy, *knee, w, w * 0.88, K[k] and k)
        limb(*knee, foot[0], foot[1] - 3, w * 0.88, w * 0.75, k)
        fl = 5.5 * (0.7 + 0.3 * h)
        poly([(foot[0] - 3.2, foot[1] - 2.6), (foot[0] + fl - 3, foot[1] - 2.6), (foot[0] + fl, foot[1] + 0.4), (foot[0] + fl, foot[1] + 2.4), (foot[0] - 3.4, foot[1] + 2.4)], sk)

    def arm(ph, back):
        k, sk = ('coatb', 'skinb') if back else ('sleeve', 'skin')
        ox = (3 if back else -2.5) * g
        ua = 11.5 * h
        act = sp['act'] if pose == 'act' else None
        if (act == 'phone' or (pose == 'idle' and sp.get('holds') == 'phone')) and not back:
            el = (sx + ox + 4, sy + ua * 0.85)
            ha = (sx + 10 * h + 2, sy + ua * 0.55 - (1 if pose == 'act' and p > 3 else 0))
        elif act == 'watch' and not back:
            el = (sx + ox + 5, sy + ua * 0.8)
            ha = (sx + 9, sy + ua * 0.45)
        elif act == 'work':
            el = (sx + ox + 4 + 2 * math.sin(p), sy + ua * 0.9)
            ha = (el[0] + 4, el[1] + ua * 0.85)
        elif pose == 'talk' and not back:
            up = 0.5 + 0.5 * math.sin(p)
            el = (sx + ox + 5, sy + ua * 0.85)
            ha = (sx + 12, sy + ua * (0.6 - 0.25 * up))
        elif sp.get('hands') == 'behind' and pose in ('walk', 'idle', 'look'):
            el = (sx + ox - 4, sy + ua * 0.85)
            ha = (sx - 6, sy + ua * 1.35)
        else:
            sw = math.sin(ph) * 0.45 * gait if walk else 0.05
            el = (sx + ox + math.sin(sw) * ua, sy + 2 + math.cos(sw) * ua)
            ha = (el[0] + math.sin(sw + 0.28) * ua * 0.92, el[1] + math.cos(sw + 0.28) * ua * 0.92)
        ell(ha[0] + 0.4, ha[1] + 1.2, 2.3, 2.6, sk)
        aw = 3.8 * g * (0.8 + 0.2 * h)
        limb(sx + ox, sy + 3, *el, aw, aw * 0.95, k)
        limb(*el, *ha, aw * 0.95, aw * 0.85, k)
        return ha

    arm(p, True)
    leg(p + math.pi, True)
    leg(p, False)
    # the coat or jacket
    tw = 7.5 * g
    coat = sp.get('coat', 'short')
    hem = hy + {'short': 4, 'padded': 6, 'long': 15, 'vest': 3, 'apron': 13}[coat] * h
    swing = math.sin(p) * 1.6 if walk else 0
    poly([(sx - tw, sy + 1), (sx - tw * 0.5, sy - 3), (sx + tw * 0.6, sy - 3), (sx + tw + 0.5, sy + 2),
          (hx + tw + 2 + (2 if coat in ('long', 'padded') else 0) + swing, hem), (hx + tw + 1 + swing, hem + 2.5), (hx - tw - 1 + swing * 0.5, hem + 2.5), (hx - tw - 2, hem)], 'coat')
    if coat == 'padded':                                     # quilted seams
        for k_ in range(1, 4):
            yy = sy + (hem - sy) * k_ / 4
            d.line(((sx - tw + 1) * S, yy * S, (sx + tw) * S, yy * S), fill=K['coatb'], width=S)
    if coat == 'apron':
        poly([(sx - 2, sy + 4), (sx + tw - 0.5, sy + 4), (hx + tw + 1, hem + 1), (hx - 2, hem + 1)], 'extra')
    if sp.get('bag'):                                        # a shoulder bag
        poly([(hx - tw - 3, hy - 4), (hx - tw + 5, hy - 4), (hx - tw + 5, hy + 6), (hx - tw - 3, hy + 6)], 'extra')
        d.line(((hx - tw) * S, (hy - 4) * S, (sx + 3) * S, (sy - 1) * S), fill=K['extra'], width=S)
    if sp.get('backpack'):                                   # DEV 0.0.5: a school bag, a small keyring on it
        poly([(sx - tw - 4, sy + 1), (sx - tw + 2, sy - 1), (hx - tw + 2, hy + 1), (hx - tw - 5, hy + 2)], 'extra')
    # neck, scarf, head
    up = 3.5 if pose == 'look' else (-2.5 if (pose == 'act' and sp['act'] in ('phone', 'watch')) else 0)
    if pose == 'act' and sp['act'] == 'doze':                # nodding off, a little at a time
        up = -2.5 - 1.8 * (0.5 - 0.5 * math.cos(p))
    hr = sp.get('head', 9.6) * (0.92 + 0.08 * h)
    nx, ny = sx + 1.5 + hunch * 5, sy - hr * 1.45 - br * 0.3 + hunch * 3
    limb(sx + 1, sy - 1, nx, ny + hr * 0.6, 2.8, 2.8, 'skinb')
    if sp.get('scarf'):
        poly([(sx - 5, sy - 4), (sx + 6, sy - 4), (sx + 7, sy + 1), (sx - 6, sy + 1)], 'scarf')
        poly([(sx - 4, sy), (sx - 1, sy), (sx - 2, sy + 10 * h), (sx - 6, sy + 10 * h)], 'scarf')
    hair = sp.get('hair', 'crop')
    fx = nx + 1.8 + (0.8 if up > 0 else 0)
    F, R = (fx, ny + 1.6 - up * 0.4), hr * 0.94                  # the face; the hair is drawn around it
    hat = sp.get('hat')

    def line(pts, k):
        if not hat:                                          # under a hat the strands would only be noise
            d.line([(x * S, y * S) for x, y in pts], fill=K[k], width=S)
    A.hair_back(hair, F, R, ell, poly)
    ell(fx, ny + 1.6 - up * 0.4, hr * 0.92, hr * 0.94, 'skin')
    A.hair_front(hair, F, R, ell, poly, line, grey=sp.get('salt', False))
    if sp.get('hat') == 'beanie':
        poly([(nx - hr * 1.15, ny - hr * 0.25), (nx - hr * 0.9, ny - hr * 1.05), (nx + 1, ny - hr * 1.35), (nx + hr * 1.0, ny - hr * 0.9), (nx + hr * 1.18, ny - hr * 0.2)], 'hat')
        if sp.get('pompom'):
            ell(nx, ny - hr * 1.45, hr * 0.32, hr * 0.32, 'extra')
    elif sp.get('hat') == 'cap':
        poly([(nx - hr, ny - hr * 0.3), (nx - hr * 0.8, ny - hr * 1.1), (nx + hr * 0.9, ny - hr * 1.05), (nx + hr * 1.05, ny - hr * 0.35), (nx + hr * 1.9, ny - hr * 0.2), (nx + hr * 1.85, ny + 0.4 - hr * 0.1), (nx - hr, ny + 0.4 - hr * 0.1)], 'hat')
    if hair not in A.HIDES_EAR:
        ell(nx - 2, ny + 3, 1.6, 2.4, 'skinb')               # the ear
    ha = arm(p + math.pi, False)

    a = np.array(ids)[S // 2::S, S // 2::S]
    tn = dict(sp['tones'])
    hm, hl, hd = tn['hair']
    tn.setdefault('hairb', (hd, hd, '#%02x%02x%02x' % A.mix(rgb(hd), (30, 22, 44), 0.35)))
    tn.setdefault('hairl', (hl, hl, hm))
    pal = np.array([[rgb(c) for c in tn.get(k, tn.get(k[:-1], ('#ff00ff',) * 3))] for k in parts], dtype=np.uint8)
    out = np.zeros((FH, FW, 4), np.uint8)
    pad = np.pad(a, 3)

    def at(dx, dy):
        return pad[3 + dy:3 + dy + FH, 3 + dx:3 + dx + FW]
    tone = np.zeros_like(a)
    tone[(at(1, 0) != a) | (at(1, 1) == 0)] = 2
    tone[(at(-1, 0) == 0) | (at(-1, -1) == 0) | (at(0, -1) == 0)] = 1
    m = a > 0
    out[m, :3] = pal[a[m] - 1, tone[m]]
    out[m, 3] = 255
    edge = ~m & ((at(1, 0) > 0) | (at(-1, 0) > 0) | (at(0, 1) > 0) | (at(0, -1) > 0))
    out[edge] = LINE + (255,)
    im = Image.fromarray(out, 'RGBA')
    q = ImageDraw.Draw(im)
    ex, ey = int(round(fx + hr * 0.5)), int(round(ny + 1.5 - up * 0.5))
    if sp.get('glasses'):
        q.rectangle((ex - 2, ey - 2, ex + 2, ey + 1), outline=rgb('#4a3d62'))
    if pose == 'idle' and p > 4.7:                           # a blink now and then
        q.line((ex - 1, ey, ex, ey), fill=rgb('#3b2d57'))
    else:
        q.rectangle((ex, ey - 1, ex, ey), fill=rgb('#3b2d57'))
    mouth = (ex - 1, ey + 3 + (1 if hr > 9 else 0))
    if pose == 'talk' and int(p * 2) % 2 == 0:
        q.rectangle((mouth[0] - 1, mouth[1], mouth[0], mouth[1] + 1), fill=rgb('#a8506a'))
    else:
        q.point(mouth, fill=rgb('#b5708a'))
    if sp.get('earphones'):                                  # DEV 0.0.5
        q.point((int(round(nx - 2)), int(round(ny + 2))), fill=rgb('#ffffff'))
        q.line((int(round(nx - 2)), int(round(ny + 3)), int(round(sx)), int(round(sy + 6))), fill=rgb('#f0f0f8'))
    if sp.get('backpack'):
        kx, ky = int(round(hx - tw - 3)), int(round(hy + 3))
        q.line((kx, ky, kx, ky + 2), fill=rgb('#d8d0c0'))
        q.rectangle((kx - 1, ky + 3, kx + 1, ky + 5), fill=rgb('#ffd36b'), outline=LINE)  # a little star charm
    if sp.get('blush'):
        q.point((ex - 2, ey + 2), fill=rgb('#ff9fae'))
    act = sp['act']
    hx_, hy_ = int(round(ha[0])), int(round(ha[1]))
    if (pose == 'act' and act == 'phone') or (pose == 'idle' and sp.get('holds') == 'phone'):
        q.rectangle((hx_ - 1, hy_ - 5, hx_ + 2, hy_ + 1), fill=rgb('#3b3558'), outline=LINE)
        q.point((hx_, hy_ - 3), fill=rgb('#bfe3ff'))
        q.point((hx_ + 1, hy_ - 3), fill=rgb('#bfe3ff'))
    if pose == 'act' and act == 'work':
        bx_, by_ = hx_ - 2, int(GND - 9)
        q.rectangle((bx_, by_, bx_ + 11, by_ + 8), fill=rgb('#d9b48c'), outline=LINE)
        q.line((bx_ + 5, by_, bx_ + 5, by_ + 8), fill=rgb('#f0dcb0'))
    return im


def people_sheet(sp):
    sheet = Image.new('RGBA', (FW * 8, FH * 5), (0, 0, 0, 0))
    for i in range(4):
        sheet.paste(figure(sp, 'idle', i / 4 * 2 * math.pi + (0.01 if i < 3 else 4.8)), (FW * i, 0))
    for i in range(8):
        sheet.paste(figure(sp, 'walk', i / 8 * 2 * math.pi), (FW * i, FH))
    for i in range(2):
        sheet.paste(figure(sp, 'look', i * math.pi), (FW * i, FH * 2))
        sheet.paste(figure(sp, 'talk', i * math.pi + 0.2), (FW * i, FH * 3))
    for i in range(4):
        sheet.paste(figure(sp, 'act', i / 4 * 2 * math.pi), (FW * i, FH * 4))
    return sheet


def tones(**kw):
    base = {'skin': ('#f3c3b4', '#ffe0d0', '#cf97a4'), 'skinb': ('#d9a0a6', '#efb9b2', '#b98099'), 'shoes': ('#5a5070', '#7a7090', '#3f3758')}
    for k, v in kw.items():
        base[k] = v
    for k in ('coat', 'pants', 'shoes'):
        if k + 'b' not in base:
            base[k + 'b'] = tuple(A.mix if False else '#%02x%02x%02x' % mix(rgb(c), LINE, 0.22) for c in base[k])
    base.setdefault('sleeve', base['coat'])
    return base


PEOPLE = {
    # NPC 01: short, a little bent, a tight grey perm, a quilted purple vest; slow
    'grandma': dict(h=0.84, girth=1.12, hunch=0.18, hair='soft', coat='padded', act='phone', holds='phone', gait=0.65, stride=0.32, head=9.2, glasses=True,
                    tones=tones(hair=('#b9b2c8', '#dcd6e6', '#958ca8'), coat=('#9a7cc4', '#b9a0dc', '#7a5ca4'), sleeve=('#e6c8b8', '#f6dccc', '#c9a898'), pants=('#5a5878', '#706e90', '#46445e'), shoes=('#4a4060', '#6a6080', '#352d48'))),
    # NPC 02: broad, short hair, a green shop apron over a grey sweater
    'owner': dict(h=0.98, girth=1.25, hair='crop', salt=True, coat='apron', act='work', gait=0.9, head=10.2,
                  tones=tones(skin=('#e9b49c', '#f6cdb4', '#c28a7c'), hair=('#3f3448', '#5a4c64', '#2c2436'), hairb=('#9a94a6', '#b2acbc', '#7e778c'), coat=('#a8a4b8', '#c6c2d4', '#8a86a0'), extra=('#5f9a86', '#7fb8a4', '#4a7c6c'), pants=('#4e5470', '#62688a', '#3c4058'))),
    # NPC 03: tall and slim, a long camel coat, a bag; quick steps
    'worker': dict(h=1.07, girth=0.86, hair='swept', coat='long', act='watch', bag=True, gait=1.25, stride=0.55, head=9.4, scarf=True,
                   tones=tones(hair=('#2c2436', '#4a3d5a', '#1e1828'), coat=('#c9a07c', '#e0bc98', '#a8805e'), scarf=('#5a6aa8', '#7a8ac4', '#465490'), extra=('#3f3a58', '#5a5478', '#2c2840'), pants=('#3f3a58', '#55507a', '#2c2840'), shoes=('#2c2436', '#4a4058', '#1e1828'))),
    # NPC 04: an older man walking slowly, hands behind his back, a beanie
    'walker': dict(h=0.93, girth=1.05, hunch=0.08, hair='crop', hat='beanie', coat='padded', act='look', hands='behind', gait=0.7, stride=0.34, head=9.6,
                   tones=tones(skin=('#e6b8a4', '#f6d2bc', '#c28e84'), hair=('#cfc8d8', '#ece6f0', '#a8a0b8'), hat=('#7a8a5c', '#98a87a', '#5f6e46'), coat=('#8a6a5a', '#a8887a', '#6c5044'), pants=('#5a5470', '#706a8a', '#46405a'))),
    # NPC 05: a small child: pom-pom hat, a puffy yellow jacket, looks at the sky
    'child': dict(h=0.58, girth=1.15, hair='fringe', hat='beanie', pompom=True, coat='padded', act='look', gait=1.1, stride=0.5, head=8.6, blush=True,
                  tones=tones(hair=('#4a3858', '#644e72', '#36284a'), hat=('#f29fb8', '#ffc2cf', '#d4809a'), extra=('#fffaf2', '#ffffff', '#e0d8e4'), coat=('#ffd36b', '#ffe6a0', '#e0b04c'), pants=('#7f8fd8', '#a0aeea', '#6170b8'), shoes=('#e2687f', '#f28fa2', '#b8506a'))),
    # NPC 05: the child's guardian: a long padded coat, long hair, a scarf
    'guardian': dict(h=1.0, girth=1.0, hair='long', coat='long', act='talk', scarf=True, gait=0.9, head=9.6,
                     tones=tones(hair=('#3b2d4a', '#56466a', '#281e36'), coat=('#5a5a82', '#74749c', '#46466a'), scarf=('#f2b4c6', '#ffd0dc', '#d48ea4'), pants=('#3f3a58', '#55507a', '#2c2840'))),
}
# ------------------------------------------------------------------ close-ups outside (240x150)
IW, IH = 240, 150


def sky_bg(top='#8fa8ea', bot='#f6d8e0', w=IW, h=IH):
    return A.sky([top, '#b8c4f2', '#dccff0', bot], w, h).convert('RGBA')


def concrete(w, h, seed, tones_=('#b8b2c4', '#c8c2d2', '#d6d0de', '#e4def0')):
    return tex(w, h, list(tones_), seed, 5, 0.5, 0.55)


def closeups_outside():
    I = 'inspect/'
    out = {}
    # 1. the notices on the pole
    im = concrete(IW, IH, 1)
    d = ImageDraw.Draw(im)
    d.rectangle((70, 0, 170, IH), fill=rgb('#c9c3d4'), outline=LINE)
    d.line((72, 0, 72, IH), fill=rgb('#e6e0ec'))
    d.line((168, 0, 168, IH), fill=rgb('#9c96ae'))
    for y in range(8, IH, 34):
        d.rectangle((166, y, 178, y + 3), fill=rgb('#7d7892'), outline=LINE)
    for (x, y, w, h, c, ang) in ((78, 14, 70, 82, '#fbf6e6', -2), (96, 92, 64, 50, '#fff3a8', 3)):
        p_ = Image.new('RGBA', (w, h), rgb(c) + (255,))
        pd = ImageDraw.Draw(p_)
        pd.rectangle((0, 0, w - 1, h - 1), outline=rgb('#cbbfa8'))
        if c == '#fbf6e6':
            pd.rectangle((4, 4, w - 5, 14), fill=rgb('#6fb3a2'))
        p_ = p_.rotate(ang, resample=Image.NEAREST, expand=True)
        A.shadow(im, (x, y, x + w, y + h), 2, 50)
        im.alpha_composite(p_, (x, y))
        d.rectangle((x + 4, y - 2, x + 14, y + 3), fill=rgb('#efe6c8'))
        d.rectangle((x + w - 14, y - 2, x + w - 4, y + 3), fill=rgb('#efe6c8'))
    out[I + 'pole-notice'] = im
    # 2. the laundry's old sign, close
    im = sky_bg()
    d = ImageDraw.Draw(im)
    d.rectangle((0, 96, IW, IH), fill=rgb('#e4d2c2'))
    paste(im, tex(IW, 54, ['#d8c4b6', '#e4d2c2', '#efe0d0'], 4, 5, 0.5, 0.55), 0, 96)
    sg = Image.new('RGBA', (190, 64), rgb('#2f6e8c') + (255,))
    sd = ImageDraw.Draw(sg)
    sd.fontmode = '1'
    sd.rectangle((0, 0, 189, 63), outline=rgb('#f4f0f8'))
    sd.rectangle((3, 3, 186, 60), outline=rgb('#1f4e66'))
    for k in range(0, 190, 7):                       # weathered paint
        sd.point((k, (k * 7) % 60 + 2), fill=rgb('#4b88a6'))
    big = Image.new('RGBA', (95, 16), (0, 0, 0, 0))
    bd = ImageDraw.Draw(big)
    bd.fontmode = '1'
    text(bd, (47, 1), '행 복 세 탁', rgb('#fff6d8'), 12, 'ma')
    sg.alpha_composite(big.resize((190, 32), Image.NEAREST), (0, 8))
    small = Image.new('RGBA', (95, 12), (0, 0, 0, 0))
    sdd = ImageDraw.Draw(small)
    sdd.fontmode = '1'
    text(sdd, (47, 0), '수선 · 드라이', rgb('#cfe4ee'), 11, 'ma')
    sg.alpha_composite(small, (48, 44))
    sd.ellipse((6, 6, 10, 10), fill=rgb('#c9c3d4'), outline=LINE)
    sd.ellipse((179, 53, 183, 57), outline=rgb('#1f4e66'))   # a screw missing
    sg = sg.rotate(-6, resample=Image.NEAREST, expand=True)
    A.shadow(im, (32, 34, 214, 98), 3, 60)
    im.alpha_composite(sg, (24, 22))
    out[I + 'laundry-sign'] = im
    # 3. boxes by the shop door
    im = tex(IW, IH, ['#cfcbd8', '#dcd8e2', '#e8e4ec', '#f4f0f6'], 9, 7, 0.35, 0.55)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 120, IW, IH), fill=rgb('#c9c0d0'))
    for (x, y, w, h) in ((30, 64, 92, 58), (118, 76, 82, 46), (50, 18, 78, 46)):
        A.shadow(im, (x, y, x + w, y + h), 4, 55)
        d.rectangle((x, y, x + w, y + h), fill=rgb('#d9b48c'), outline=LINE)
        d.rectangle((x + w // 2 - 6, y, x + w // 2 + 6, y + h), fill=rgb('#e8d2a8'))
        d.line((x + 1, y + 1, x + w - 1, y + 1), fill=rgb('#ecd0a8'))
        d.rectangle((x + 8, y + h - 18, x + 30, y + h - 8), fill=rgb('#fffaf2'), outline=rgb('#b9967a'))
    out[I + 'boxes'] = im
    # 4. the bicycle's handlebar, with a little charm
    im = tex(IW, IH, ['#b9a9c4', '#c9b9d0', '#d8cadc', '#e6d8e4'], 41, 6, 0.5, 0.55)
    d = ImageDraw.Draw(im)
    d.line((10, 60, 230, 50), fill=LINE, width=9)
    d.line((10, 58, 230, 48), fill=rgb('#8e88a6'), width=5)
    d.line((120, 54, 132, 150), fill=rgb('#e2687f'), width=12)
    d.line((118, 52, 128, 150), fill=rgb('#f28fa2'), width=3)
    for gx in (14, 196):
        d.rounded_rectangle((gx, 50, gx + 34, 66), 6, fill=rgb('#3f3a58'), outline=LINE)
    d.ellipse((150, 30, 178, 58), fill=rgb('#e6e0ec'), outline=LINE)   # the bell
    d.ellipse((156, 34, 166, 44), fill=rgb('#ffffff'))
    d.line((92, 56, 92, 86), fill=LINE, width=2)                          # the charm: a little chick
    d.ellipse((78, 84, 106, 112), fill=rgb('#ffd36b'), outline=LINE)
    d.ellipse((84, 92, 88, 96), fill=LINE)
    d.polygon([(100, 96), (108, 99), (100, 102)], fill=rgb('#f7a26b'), outline=LINE)
    d.arc((82, 96, 104, 112), 200, 330, fill=rgb('#e0b04c'))
    out[I + 'bicycle'] = im
    # 5. the bench, from close
    im = sky_bg()
    d = ImageDraw.Draw(im)
    paste(im, tex(IW, 50, ['#d8c8b0', '#e2d4bc', '#ece0cc'], 5, 5, 0.4, 0.5), 0, 100)
    for y in (34, 58):
        d.rectangle((14, y, 226, y + 16), fill=rgb('#c98f6c'), outline=LINE)
        d.line((16, y + 2, 224, y + 2), fill=rgb('#e8b48c'))
        for k in range(30, 220, 37):
            d.line((k, y + 6, k + 14, y + 7), fill=rgb('#b07a5c'))
    d.rectangle((6, 86, 234, 102), fill=rgb('#c98f6c'), outline=LINE)
    d.line((8, 88, 232, 88), fill=rgb('#e8b48c'))
    for lx in (26, 202):
        d.rectangle((lx, 28, lx + 10, 140), fill=rgb('#6c6a82'), outline=LINE)
    out[I + 'bench'] = im
    # 6. the flowerpots by the playground gate
    im = tex(IW, IH, ['#b9a9c4', '#c9b9d0', '#d8cadc', '#e6d8e4'], 6, 6, 0.4, 0.55)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 124, IW, IH), fill=rgb('#d8c8b0'))
    for x, c, n, sz in ((50, '#d98a6c', 14, 40), (122, '#e8a7b4', 12, 34), (190, '#a98f7c', 10, 26)):
        big = Image.new('RGBA', (60, 70), (0, 0, 0, 0))
        plant(ImageDraw.Draw(big), 30, 69, x, n, sz * 0.6, ('#5f8f74', '#7fa88e', '#a9c9a0'))
        im.alpha_composite(big.resize((120, 140), Image.NEAREST), (x - 60, -12))
        d.polygon([(x - 28, 90), (x + 28, 90), (x + 22, 128), (x - 22, 128)], fill=rgb(c), outline=LINE)
        d.line((x - 26, 94, x + 26, 94), fill=mix(rgb(c), (255, 255, 255), 0.35))
    d.rectangle((108, 104, 140, 116), fill=rgb('#fffaf2'), outline=rgb('#b9967a'))   # a little name tag
    out[I + 'pots'] = im
    # 7. a swing
    im = sky_bg('#9fb4ee')
    d = ImageDraw.Draw(im)
    paste(im, tex(IW, 30, ['#d8c8b0', '#e2d4bc', '#ece0cc'], 7, 5, 0.4, 0.5), 0, 120)
    d.rectangle((0, 8, IW, 20), fill=rgb('#a99ad8'), outline=LINE)
    for cx in (96, 150):
        d.line((cx, 20, cx - 6, 104), fill=rgb('#6c6a82'), width=2)
    d.rectangle((84, 102, 158, 112), fill=rgb('#ffd36b'), outline=LINE)
    d.line((86, 104, 156, 104), fill=rgb('#ffe6a0'))
    out[I + 'swing'] = im
    # 8. the bus stop sign
    im = sky_bg('#7f98e0', '#f8e4dc')
    d = ImageDraw.Draw(im)
    d.rectangle((116, 60, 124, IH), fill=rgb('#a9a6ba'), outline=LINE)
    A.shadow(im, (24, 20, 216, 76), 3, 60)
    d.rectangle((24, 20, 216, 76), fill=rgb('#3f6fb0'), outline=LINE)
    d.rectangle((28, 24, 212, 72), outline=rgb('#f4f0f8'))
    out[I + 'bus-sign'] = im
    # 9. the mailboxes of the protagonist's building
    im = bricks(IW, IH, 3)
    d = ImageDraw.Draw(im)
    A.shadow(im, (34, 14, 206, 140), 4, 70)
    d.rectangle((34, 14, 206, 140), fill=rgb('#b9c0d8'), outline=LINE)
    for r_ in range(3):
        for c_ in range(3):
            bx, by = 42 + c_ * 54, 22 + r_ * 39
            d.rectangle((bx, by, bx + 50, by + 34), fill=rgb('#d8dcec'), outline=rgb('#6f7392'))
            d.rectangle((bx + 8, by + 8, bx + 42, by + 12), fill=LINE)
            d.rectangle((bx + 14, by + 22, bx + 36, by + 30), fill=rgb('#fffaf2'), outline=rgb('#a9b0c8'))
    d.rectangle((110, 52, 132, 70), fill=rgb('#fff6ea'), outline=rgb('#cbbfa8'))   # a letter sticking out
    out[I + 'mailbox'] = im
    # 10. a clear umbrella left on the bench
    im = tex(IW, IH, ['#d8c8b0', '#e2d4bc', '#ece0cc', '#f4ead8'], 12, 6, 0.4, 0.5)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, IW, 46), fill=rgb('#c98f6c'), outline=LINE)
    d.line((0, 2, IW, 2), fill=rgb('#e8b48c'))
    um = Image.new('RGBA', (IW, IH), (0, 0, 0, 0))
    ud = ImageDraw.Draw(um)
    ud.polygon([(60, 30), (180, 30), (150, 134), (90, 134)], fill=rgb('#eef2fa') + (170,), outline=rgb('#8e9ab8'))
    for k in (90, 120, 150):
        ud.line((k, 30, 120, 134), fill=rgb('#b9c2d8') + (220,))
    for k in range(5):                                       # old raindrops dried on it
        ud.ellipse((80 + k * 16, 60 + (k * 13) % 40, 84 + k * 16, 64 + (k * 13) % 40), outline=rgb('#ffffff') + (230,))
    im.alpha_composite(um)
    d.line((120, 10, 120, 146), fill=rgb('#4a4466'), width=3)
    out[I + 'umbrella'] = im
    return out


# ------------------------------------------------------------------ grandma's photos (120x90)
PW, PH = 120, 90


def photo(where, weather, kid=None, open_=True, seed=1, blur_=False):
    sky_c = ('#8fb4ee', '#d8e8fa') if weather == 'sun' else ('#9a9cb8', '#c9c8d8')
    im = A.sky(list(sky_c), PW, PH).convert('RGBA')
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    if weather == 'sun':
        d.ellipse((90, 8, 106, 24), fill=rgb('#fff3c9'))
    G_ = 70
    if where == 'playground':
        d.rectangle((0, G_, PW, PH), fill=rgb('#d8c8b0' if weather == 'sun' else '#a8a0a8'))
        for x in range(0, PW, 4):
            d.line((x, G_ - 16, x, G_), fill=rgb('#7fa88e'))
        d.line((0, G_ - 16, PW, G_ - 16), fill=rgb('#5f8f74'))
        d.rectangle((14, G_ - 34, 16, G_), fill=rgb('#e2687f'))           # the striped slide
        d.rectangle((26, G_ - 34, 28, G_), fill=rgb('#e2687f'))
        d.rectangle((12, G_ - 36, 30, G_ - 34), fill=rgb('#ffd36b'))
        d.polygon([(28, G_ - 34), (32, G_ - 34), (54, G_ - 4), (50, G_)], fill=rgb('#8fb3e8'))
        for k in range(4):
            d.line((32 + k * 5, G_ - 30 + k * 7, 30 + k * 5, G_ - 27 + k * 7), fill=rgb('#fffaf2'))
        d.line((78, G_, 86, G_ - 40), fill=rgb('#8f7fd0'), width=2)           # the swing frame
        d.line((94, G_, 86, G_ - 40), fill=rgb('#8f7fd0'), width=2)
    elif where == 'alley':
        d.rectangle((0, 20, 40, PH), fill=rgb('#b06a66'))
        d.rectangle((84, 26, PW, PH), fill=rgb('#d8c4b6'))
        d.polygon([(40, PH), (84, PH), (66, 40), (58, 40)], fill=rgb('#8a8298'))
        d.rectangle((0, G_ + 8, PW, PH), fill=rgb('#8a8298'))
        d.line((48, 40, 48, 20), fill=rgb('#6c6a82'), width=2)
    elif where == 'store':
        d.rectangle((0, 18, PW, G_), fill=rgb('#dcd8e2'))
        d.rectangle((4, 22, PW - 4, 30), fill=rgb('#fffaf2'))
        d.rectangle((4, 22, 18, 30), fill=rgb('#6fb3a2'))
        d.rectangle((6, 34, PW - 6, G_), fill=rgb('#fff2dc'))
        r = random.Random(seed)
        for y in (40, 52):
            for x in range(8, PW - 8, 5):
                d.rectangle((x, y, x + 3, y + 6), fill=rgb(r.choice(['#f29fb8', '#9fd0a4', '#ffd36b', '#8fb3e8'])))
        d.rectangle((0, G_, PW, PH), fill=rgb('#a8a0a8' if weather == 'rain' else '#cdc4d2'))
    if kid:
        kx, ky = 64 if where != 'store' else 44, G_ + 6
        d.rectangle((kx - 5, ky - 20, kx + 5, ky - 6), fill=rgb('#f2b4c6' if kid != 'red' else '#9fb3e6'))   # coat
        d.rectangle((kx - 4, ky - 6, kx - 1, ky), fill=rgb('#5a5878'))
        d.rectangle((kx + 1, ky - 6, kx + 4, ky), fill=rgb('#5a5878'))
        d.ellipse((kx - 5, ky - 30, kx + 5, ky - 20), fill=rgb('#f3c3b4'))
        d.pieslice((kx - 6, ky - 31, kx + 6, ky - 21), 180, 360, fill=rgb('#4a3858'))
        uc = rgb('#ffd36b' if kid in ('yellow', 'yellow-closed') else '#e2687f')
        if open_:
            d.line((kx + 7, ky - 14, kx + 7, ky - 36), fill=LINE)
            d.pieslice((kx - 10, ky - 48, kx + 24, ky - 24), 180, 360, fill=uc, outline=LINE)
            for k in (-2, 7, 16):
                d.line((kx + 7, ky - 46, kx + k, ky - 36), fill=mix(uc, LINE, 0.25))
        else:
            d.line((kx + 8, ky - 2, kx + 12, ky - 30), fill=uc, width=3)
    if weather == 'rain':
        r = random.Random(seed + 50)
        for _ in range(70):
            x, y = r.randint(0, PW), r.randint(0, PH)
            d.line((x, y, x - 2, y + 6), fill=rgb('#e6eaf6'))
        for x in range(6, PW, 28):
            d.ellipse((x, G_ + 10, x + 14, G_ + 13), outline=rgb('#d0d4e8'))
    if blur_:
        im = im.resize((20, 15), Image.BILINEAR).resize((PW, PH), Image.NEAREST)
    return im


def photos():
    P = 'album/'
    out = {
        P + 'sunny-playground': photo('playground', 'sun', None, seed=1),
        P + 'rainy-alley': photo('alley', 'rain', None, seed=2),
        P + 'red-umbrella': photo('playground', 'rain', 'red', seed=3),
        P + 'yellow-umbrella': photo('playground', 'rain', 'yellow', seed=4),
        P + 'yellow-store': photo('store', 'rain', 'yellow', seed=5),
        P + 'yellow-sunny': photo('playground', 'sun', 'yellow-closed', open_=False, seed=6),
        P + 'blurry': photo('alley', 'sun', None, seed=7, blur_=True),
    }
    # a family dinner
    im = Image.new('RGBA', (PW, PH), rgb('#f6e2c8') + (255,))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, PW, 30), fill=rgb('#e8cdb0'))
    d.ellipse((10, 50, 110, 90), fill=rgb('#c98f6c'), outline=LINE)
    for x, c in ((24, '#e2687f'), (46, '#f7d6a4'), (70, '#9fd0a4'), (92, '#fffaf2')):
        d.ellipse((x - 8, 58, x + 8, 70), fill=rgb('#ffffff'), outline=LINE)
        d.ellipse((x - 5, 60, x + 5, 67), fill=rgb(c))
    for x, h_, c in ((22, 28, '#9a7cc4'), (52, 34, '#5a5a82'), (84, 30, '#6fb3a2'), (104, 20, '#ffd36b')):
        d.ellipse((x - 7, 42 - h_, x + 7, 56 - h_), fill=rgb('#f3c3b4'), outline=LINE)
        d.rectangle((x - 9, 54 - h_, x + 9, 56), fill=rgb(c), outline=LINE)
    out[P + 'dinner'] = im
    # the granddaughter's drawing of her grandma
    im = Image.new('RGBA', (PW, PH), rgb('#fffaf0') + (255,))
    d = ImageDraw.Draw(im)
    d.ellipse((90, 6, 110, 26), outline=rgb('#ffb36b'), width=2)
    d.ellipse((24, 22, 50, 48), outline=rgb('#9a7cc4'), width=2)
    for a in range(0, 360, 45):
        d.ellipse((37 + 13 * math.cos(math.radians(a)) - 4, 30 + 12 * math.sin(math.radians(a)) - 4, 37 + 13 * math.cos(math.radians(a)) + 4, 30 + 12 * math.sin(math.radians(a)) + 4), outline=rgb('#b9b2c8'))
    d.polygon([(37, 48), (20, 80), (54, 80)], outline=rgb('#9a7cc4'), fill=rgb('#e9ddfb'))
    d.ellipse((66, 44, 82, 60), outline=LINE)
    d.polygon([(74, 60), (64, 82), (84, 82)], outline=rgb('#ffd36b'), fill=rgb('#fff3c9'))
    d.line((54, 66, 66, 68), fill=LINE)
    d.arc((30, 34, 44, 44), 20, 160, fill=rgb('#e2687f'))
    d.arc((68, 50, 80, 58), 20, 160, fill=rgb('#e2687f'))
    out[P + 'drawing'] = im
    return out


def main():
    B = 'backgrounds/neighborhood-2026/'
    dawn = ['#5f78d0', '#7b97e4', '#a3b6f2', '#cbc6f0', '#ecc8e2', '#ffd6d4', '#ffe8d4']
    sky_ = A.sky(dawn, 640, 360, sun=(120, 120, 110)).convert('RGBA')
    sky_.alpha_composite(wisps(640, 360, 4, '#f4ecff', 110, 0.06, 0.32))
    save(sky_, B + 'sky')
    c_far = ['#a9a6e4', '#bfb0ea', '#d8bdec', '#efc9e4', '#fcd9dd', '#ffe9df']
    c_near = ['#9a94dc', '#b7a2e2', '#d9b0e2', '#f3bfd8', '#ffd5d8', '#ffe9e0', '#fffaf2']
    save(cumulus(1100, 220, 15, [(140, 190, 300, 90), (520, 200, 360, 120), (900, 186, 260, 80)], c_far, puff=0.9), B + 'clouds-far')
    save(cumulus(1400, 320, 23, [(240, 280, 520, 230), (760, 296, 380, 140), (1160, 286, 420, 200)], c_near), B + 'clouds-near')
    save(mountains(1000, 200, 3), B + 'mountains')
    save(villas(1300, 200, 9, ['#c9c0e6', '#d4cbee', '#bfb6e0'], ['#a9a0d4', '#b4a6d8'], ['#d8d0f0', '#c4bce8'], 0.45, (40, 110), (2, 10), False), B + 'far')
    save(villas(2000, 300, 5, ['#e6d6dc', '#d8d0e6', '#efe0d0', '#d6e0e6', '#ead2c8'], ['#8f9fc0', '#b07c7c', '#7da89a'], ['#c9d6f5', '#b9b2d8', '#e9ddf3'], 0.15), B + 'villas')
    save(street(), B + 'street')
    save(foreground(), B + 'foreground')
    for k, f in (('bench', bench), ('bicycle', bicycle), ('pots', pots), ('umbrella', umbrella), ('car', car)):
        save(f(), 'objects/' + k)
    for k, sp in PEOPLE.items():
        save(people_sheet(sp), 'characters/' + k)
    for k, im in closeups_outside().items():
        save(im, k)
    for k, im in photos().items():
        save(im, k)
    # the rooms' and the title's clouds, redrawn the same way (same sizes)
    save(cumulus(960, 260, 5, [(120, 215, 260, 80), (420, 225, 330, 105), (740, 210, 280, 74), (900, 225, 160, 50)], c_far, puff=0.9), 'backgrounds/bedroom-2026/clouds-far')
    save(cumulus(1280, 300, 11, [(210, 250, 420, 170), (640, 270, 330, 110), (1000, 255, 460, 190)], c_near), 'backgrounds/bedroom-2026/clouds-near')
    k_far = ['#7d5cb0', '#9a68b8', '#c077b8', '#e58cb0', '#fba8a6', '#ffc7a4']
    k_near = ['#5f4a9c', '#7f57aa', '#ab66b2', '#d97aae', '#f893a4', '#ffb39c', '#ffdcae']
    save(cumulus(960, 260, 21, [(150, 220, 320, 84), (500, 228, 300, 70), (820, 215, 300, 90)], k_far, (0.35, -0.6, 0.6), puff=0.9), 'backgrounds/title/clouds-far')
    save(cumulus(1280, 300, 34, [(260, 250, 460, 150), (720, 272, 300, 90), (1080, 250, 440, 175)], k_near, (0.4, -0.55, 0.6)), 'backgrounds/title/clouds-near')


if __name__ == '__main__':
    main()
