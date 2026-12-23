"""Packs a bake for the app: python art/room/pack.py DIR  (needs numpy and Pillow)"""
import gzip
import json
import os
import sys

import numpy as np
from PIL import Image

src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'lib', 'scene', 'room')
os.makedirs(out, exist_ok=True)
info = json.load(open(os.path.join(src, 'parts.json')))
geo = np.load(os.path.join(src, 'geometry.npz'))
times = info['times']
LIMIT = 9.0  # brightest light we store
COLOR_SIZE = {'a': 3072, 'b': 2048, 'c': 2048}


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def byte(a):
    return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)


def squeeze(light):
    """Square root coding keeps the dark end smooth in 8 bits. The app squares it again."""
    return byte(np.sqrt(np.clip(light, 0, LIMIT) / LIMIT))


for atlas in 'abc':
    for what in ['color', *times]:
        a = np.load(os.path.join(src, f'{atlas}-{what}.npy')).astype(np.float32)
        im = Image.fromarray(byte(srgb(a)) if what == 'color' else squeeze(a))
        if what == 'color' and im.width > COLOR_SIZE[atlas]:
            im = im.resize((COLOR_SIZE[atlas],) * 2, Image.LANCZOS)
        im.save(os.path.join(out, f'{atlas}-{what}.webp'), quality=90 if what == 'color' else 94, method=6)

positions = [geo[p['key'] + '.position'] for p in info['parts']]
lo = np.min([p.min(0) for p in positions], 0)
span = float(np.max([p.max(0) for p in positions]) - lo.min())
blobs, offset, parts = [], 0, []


def put(a):
    global offset
    raw = a.tobytes()
    raw += b'\0' * (-len(raw) % 4)
    blobs.append(raw)
    start = offset
    offset += len(raw)
    return start


for p in info['parts']:
    k = p['key']
    n = len(geo[k + '.position'])
    part = {'group': p['group'], 'tint': p['tint'], 'atlas': p['atlas'], 'vertices': n}
    part['position'] = put(np.column_stack([((geo[k + '.position'] - lo) / span * 65535).round(), np.zeros(n)]).astype(np.uint16))
    if p['atlas']:
        uv = geo[k + '.uv'].copy()
        uv[:, 1] = 1 - uv[:, 1]
        part['uv'] = put((np.clip(uv, 0, 1) * 65535).round().astype(np.uint16))
    else:
        four = lambda a: put(np.column_stack([a, np.zeros(n, np.uint8)]))
        part['colors'] = [four(byte(srgb(geo[f'{k}.{w}'])) if w == 'color' else squeeze(geo[f'{k}.{w}'])) for w in ['color', *times]]
        coats = [f[len(k) + 7:] for f in geo.files if f.startswith(k + '.color-')]
        if coats:
            part['coats'] = {c: four(byte(srgb(geo[f'{k}.color-{c}']))) for c in coats}
    index = geo[k + '.index']
    part['count'] = len(index)
    part['wide'] = n > 65535
    part['index'] = put(index.astype(np.uint32 if n > 65535 else np.uint16))
    parts.append(part)

# soft shadows, side by side; fading at the edges so no square shows
shadows = np.load(os.path.join(src, 'shadows.npz'))
COLUMNS = 6
n = next(iter(shadows.values())).shape[0]
sheet = np.zeros((-(-len(info['pieces']) // COLUMNS) * n, COLUMNS * n), np.float32)
edge = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * .12), 0, 1)
fade = np.outer(edge, edge) ** .5
pieces = {}
for i, (g, p) in enumerate(info['pieces'].items()):
    r, c = divmod(i, COLUMNS)
    sheet[r * n:(r + 1) * n, c * n:(c + 1) * n] = np.clip(1 - shadows[g], 0, 1) * fade
    pieces[g] = {'at': p['at'], 'width': round(p['shadow'], 1), 'cell': [c, r]}
Image.fromarray(byte(sheet)).convert('RGB').save(os.path.join(out, 'shadows.webp'), quality=88, method=6)
grid = [COLUMNS, sheet.shape[0] // n]

header = json.dumps({'pieces': pieces, 'grid': grid, 'origin': lo.tolist(), 'span': span, 'limit': LIMIT, 'parts': parts}).encode()
header += b' ' * (-len(header) % 4)
with open(os.path.join(out, 'room.bin'), 'wb') as fh:
    fh.write(gzip.compress(len(header).to_bytes(4, 'little') + header + b''.join(blobs), 9, mtime=0))

# small pictures of the pieces for the basket, side by side
small = os.path.join(src, 'thumbs')
if os.path.isdir(small):
    ids = sorted(f[:-4] for f in os.listdir(small) if f.endswith('.png'))
    CELL, COLUMNS = 120, 8
    rows = -(-len(ids) // COLUMNS)
    sheet = Image.new('RGBA', (CELL * COLUMNS, CELL * rows))
    for i, name in enumerate(ids):
        im = Image.open(os.path.join(small, name + '.png')).convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())
        im.thumbnail((CELL - 6, CELL - 6), Image.LANCZOS)
        sheet.paste(im, (i % COLUMNS * CELL + (CELL - im.width) // 2, i // COLUMNS * CELL + (CELL - im.height) // 2))
    sheet.save(os.path.join(out, 'thumbs.webp'), quality=82, method=6)
    with open(os.path.join(out, 'thumbs.json'), 'w', newline='\n') as fh:
        json.dump({'columns': COLUMNS, 'rows': rows, 'ids': ['plant' if n == 'plant-leafy' else n for n in ids]}, fh)
        fh.write('\n')

total = 0
for name in sorted(os.listdir(out)):
    if name.endswith(('.webp', '.bin')):
        size = os.path.getsize(os.path.join(out, name))
        total += size
        print(f'{size / 1024:8.0f} KB  {name}')
print(f'{total / 1024:8.0f} KB  total')
