#!/usr/bin/env python3
"""Astra's S01 art (assets/hojo/s01, never changed) → the game's sprites.

    python3 scripts/hojo-art.py

Reads regions.json, cuts each pose out of its sheet as it is, scales it to
the background's pixels (호조 0.78, 왕·원령 0.69, README_KO.md) and finds
where it stands: the sole (lowest solid row) and the body's centre (the
middle of the solid pixels between the chest and the hips).

The pictures are never changed: no pixel's colour, alpha or edge is touched
(the warm bands along the outlines are the art's own light and shade, not
leftovers). Only cutting and one uniform scale.

Out: games/san-gun-hojo/art/s01/*.png and sprites.json (anchors in sprite
pixels, scale already applied). The background is copied as it is.
"""
import json, os, shutil, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/hojo/s01')
OUT = os.path.join(ROOT, 'games/san-gun-hojo/art/s01')
SCALE = {'hojo.png': 0.78, 'royals.png': 0.69}
NAME = {('hojo.png', 'idle'): 'hojo_idle', ('hojo.png', 'walk_key'): 'hojo_walk_key', ('hojo.png', 'dash_key'): 'hojo_dash_key',
        ('royals.png', 'king'): 'king', ('royals.png', 'wonryeong'): 'wonryeong'}


def anchors(im):
    al = np.array(im)[..., 3]
    ys, xs = np.nonzero(al > 128)
    top, bottom, left, right = ys.min(), ys.max(), xs.min(), xs.max()
    hgt = bottom - top
    band = (ys > top + 0.30 * hgt) & (ys < top + 0.55 * hgt)
    cx = float(xs[band].mean()) if band.any() else float(xs.mean())
    # the sole: the lowest row with a real run of solid pixels (not a stray)
    for y in range(bottom, top, -1):
        if (al[y] > 128).sum() >= 6:
            sole = y
            break
    return {'sole': int(sole), 'cx': round(cx, 1), 'top': int(top), 'left': int(left), 'right': int(right)}


def main():
    os.makedirs(OUT, exist_ok=True)
    regions = json.load(open(os.path.join(SRC, 'regions.json')))
    meta = {'source': 'assets/hojo/s01 (Astra, S01 미술 인계 01)', 'background': {'file': 'corridor.png', 'w': 1672, 'h': 941, 'floor': 829}, 'sprites': {}}
    for sheet, parts in regions.items():
        img = Image.open(os.path.join(SRC, sheet)).convert('RGBA')
        k = SCALE[sheet]
        for part, (x, y, w, h) in parts.items():
            name = NAME[(sheet, part)]
            c = img.crop((x, y, x + w, y + h))
            bb = c.getbbox()
            pad = 4
            c = c.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(c.width, bb[2] + pad), min(c.height, bb[3] + pad)))
            c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
            c.save(os.path.join(OUT, name + '.png'), optimize=True)
            an = anchors(c)
            meta['sprites'][name] = {'file': name + '.png', 'w': c.width, 'h': c.height, 'scale': k, **an}
            print(f'{name:16s} {c.width}x{c.height}  sole {an["sole"]}  cx {an["cx"]}')
    shutil.copyfile(os.path.join(SRC, 'corridor.png'), os.path.join(OUT, 'corridor.png'))
    json.dump(meta, open(os.path.join(OUT, 'sprites.json'), 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    sys.exit(main())
