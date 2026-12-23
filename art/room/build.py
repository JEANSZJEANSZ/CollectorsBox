"""Builds the studio room and renders a still picture of it.

blender -b --factory-startup -P art/room/build.py -- --bake --out DIR      (then art/room/pack.py DIR)
blender -b --factory-startup -P art/room/build.py -- --thumbs --out DIR    (a small picture of each piece for the basket; before pack.py)
blender -b --factory-startup -P art/room/build.py -- --close globe,guitar --out DIR    (one picture of each piece)
blender -b --factory-startup -P art/room/build.py -- --out look.png [--more] [--coat grey] [--samples 128] [--width 1080] [--height 1350] [--view room|desk|cat] [--time day|gold|night]
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name, default):
    return type(default)(argv[argv.index('--' + name) + 1]) if '--' + name in argv else default


bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *  # noqa: E402,F403  (after the scene is emptied)

scene = bpy.context.scene

OAK = mat('oak', '#d9b07c', .5, 'wood', 1, '#b98650', vary=.06)
FLOORW = mat('floorwood', '#c99a66', .42, 'wood', .8, '#9c6b3e', vary=.17)
DARKW = mat('darkwood', '#8a5a36', .55, 'wood', 1, '#65402a', vary=.08)
WALL = mat('wall', '#efe4cf', .95, 'plaster', 1, '#e3d3b8')
WALL2 = mat('wall2', '#c4cda8', .95, 'plaster', 1, '#b3be96')
BRICK = mat('brick', '#d9a184', .95, 'plaster', 1, '#bd7d62', vary=.16)
WHITE = mat('paint', '#f7efdf', .55, 'plaster', 1, '#efe4cf')
LINEN = mat('linen', '#f3e8d2', .95, 'fabric', 1, '#e6d6b8', translucent=.45)
RATTAN = mat('rattan', '#d2a062', .6, 'wood', 3, '#a87238')
TERRA = mat('terra', '#cf7a52', .85, 'plaster', 1, '#b8623e')
CREAM = mat('creampot', '#efe2c6', .4, 'glaze', 1, '#cdb58d')
BLUE = mat('bluepot', '#5f8d94', .3, 'glaze', 1, '#3f6a73')
RUST = mat('rustglaze', '#cf6f52', .35, 'glaze', 1, '#b9583e')
ENAMEL = mat('enamel', '#8aa58a', .35, 'plaster', 1, '#76937a')
SOIL = mat('soil', '#4a3222', 1, 'plaster', 1, '#33221a')
STEM = mat('stem', '#6b7d3c', .7)
LEAF1 = mat('leaf1', '#4f8a45', .45, 'leaf', 1, '#2f6636', translucent=.3)
LEAF2 = mat('leaf2', '#7fae52', .5, 'leaf', 1, '#5a8c40', translucent=.35)
LEAF3 = mat('leaf3', '#3b7050', .4, 'leaf', 1, '#24523c', translucent=.25)
BRASS = mat('brass', '#d3a044', .28, metal=.9)
MUSTARD = mat('mustard', '#e0a63c', .95, 'fabric', 1, '#cc8f2a')
ROSE = mat('rose', '#d9856f', .95, 'fabric', 1, '#c56e5a')
SAGE = mat('sagefelt', '#8f9f78', .95, 'fabric', 1, '#7c8c66')
JUTE = mat('jute', '#d8b983', 1, 'fabric', .5, '#bf9a60')
IVORY = mat('ivory', '#f5ead3', .95, 'fabric', .6, '#e8d9ba')
PAPER = mat('paper', '#f8f0dc', .9)
WAX = mat('wax', '#f7e6c2', .5, emit=.15)
SHADE = mat('shade', '#f3d9a4', .9, emit=1.1, translucent=.4)

CACTUS = mat('cactus', '#6d9a72', .8, 'leaf', 1, '#4f7d5e')
CORAL = mat('coral', '#e07a68', .7, 'leaf', 1, '#d0604f')
BUTTER = mat('butter', '#f0c26a', .7, 'leaf', 1, '#e4ad4c')
PINK = mat('pink', '#e9a0ae', .7, 'leaf', 1, '#dc8497')
TEA = mat('tea', '#8a4f2a', .3)
FUR = mat('fur', '#e9ad69', .95)
TABBY = mat('tabby', '#e9ad69', .95, 'fur', 1, '#c47c3c')
DARKFUR = mat('darkfur', '#c47c3c', .95)
CHEST = mat('chest', '#fbeed6', .95)
INK = mat('ink', '#4a2f22', .9)
NOSE = mat('nose', '#b86a58', .7)


def coat(name, fur, stripe, marks, chest, ink, nose, spots=()):
    """Another colour for every part of the cat, by the ginger material it takes the place of."""
    main = mat('fur-' + name, fur, .95, 'patches' if spots else 'plain', spots=spots)
    return {FUR: main, TABBY: main if spots else mat('tabby-' + name, fur, .95, 'fur', 1, stripe), DARKFUR: main if spots else mat('darkfur-' + name, marks, .95),
            CHEST: mat('chest-' + name, chest, .95), INK: mat('ink-' + name, ink, .9), NOSE: mat('nose-' + name, nose, .7)}


# Closed eyes have to stay readable: dark lines on light fur, light lines on black. src/lib/shared/decor.ts has the same names.
COATS = {
    'grey': coat('grey', '#b3b0ae', '#77747a', '#6d6a70', '#f3efe8', '#3d3236', '#c07f80'),
    'black': coat('black', '#46403f', '#3a3433', '#342e2e', '#625856', '#e6cfae', '#cf938b'),
    'white': coat('white', '#f6ecdd', '#f1e5d3', '#f4e9d9', '#fffaf0', '#6b4a3c', '#e39a92'),
    'calico': coat('calico', '#fbf1e2', None, None, '#fffaf0', '#4a2f22', '#d98a80', (
        (((3.6, 16.4, 6.4), 6), '#4d4242'), (((14, 16.4, 6.4), 5.6), '#e0954f'), (((3.4, 13, -6), 5), '#4d4242'), (((-5.4, 15.4, -1), 5.6), '#e0954f'),
        (((-13.4, 9.4, 4), 5.4), '#4d4242'), (((-5.4, 4.6, 8.4), 3.4), '#e0954f'), (((-17, 2.8, 2.4), 4.4), '#e0954f'), (((-10.5, 2.6, 13), 3.4), '#4d4242')))
}


def dress_cat(name):
    for o in [o for o in scene.objects if o.get('group') == 'cat' and name in COATS]:
        o.data.materials[0] = COATS[name][o.data.materials[0]]

PETAL = leafmesh('petal', 3.4, 1.8, PINK, .2, .2)
TULIP = leafmesh('tulip', 17, 3.4, LEAF2, .3, .4)
MONSTERA = leafmesh('monstera', 30, 30, LEAF1, .3, .16, splits=5, heart=True)
FIG = leafmesh('fig', 22, 15, LEAF3, .22, .2)
POTHOS = leafmesh('pothos', 8.5, 7.5, LEAF2, .35, .25, heart=True)
SMALL = leafmesh('small', 6.5, 3.6, LEAF2, .3, .3)
FROND = leafmesh('frond', 5, 1.5, LEAF2, .15, .2)
BLADE = leafmesh('blade', 46, 7, LEAF3, .04, .4, tip=5)
OLIVE_BIG = leafmesh('olivebig', 12, 4.2, LEAF1, .2, .25)
OLIVE = leafmesh('olive', 7, 2.2, LEAF1, .15, .25)


def aim(o, at, to):
    o.location = P(*at)
    o.rotation_euler = (P(*to) - P(*at)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)


def light(kind, power, color, at, to, **more):
    l = bpy.data.lights.new(kind, kind)
    l.energy, l.color = power, color
    for k, v in more.items():
        setattr(l, k, v)
    o = bpy.data.objects.new(kind, l)
    o.visible_camera = False
    aim(o, at, to)


def shell():
    # floor boards, ragged along the open edges
    z = BACK - 6
    while z < FRONT + 12:
        x = LEFT - 8
        while x < RIGHT - 14:
            length = R.uniform(60, 130)
            end = x + length
            if end > RIGHT - 14:
                end = RIGHT + R.uniform(-3, 13)
            if not (z > FRONT - 4 and R.random() < .35):
                box((end - x - .5, 4, 12.9), ((x + end) / 2, FLOOR - 2 + R.uniform(-.12, .12), z + 6.7), FLOORW, .35)
            x = end
        z += 13.4
    box((RIGHT - LEFT + 6, 7, FRONT - BACK - 4), ((LEFT + RIGHT) / 2, FLOOR - 8, (FRONT + BACK) / 2), DARKW, .6)['covered'] = True

    thick = 13
    end = FRONT - 14  # where the left wall is cut open
    box((RIGHT - LEFT + thick, TOP - FLOOR, thick), ((LEFT + RIGHT - thick) / 2, (TOP + FLOOR) / 2, BACK - thick / 2), WALL, .4)
    # the left wall, built round the tall window
    z0, z1, y0, y1 = -62, 74, -34, 138
    for a, b, lo, hi in [(BACK, z0, FLOOR, TOP), (z1, end, FLOOR, TOP), (z0, z1, FLOOR, y0), (z0, z1, y1, TOP)]:
        box((thick, hi - lo, b - a), (LEFT - thick / 2, (lo + hi) / 2, (a + b) / 2), WALL2, 0)
    zc, yc, wide, high = (z0 + z1) / 2, (y0 + y1) / 2, z1 - z0, y1 - y0
    for y in (y0 + 2.5, y1 - 2.5):
        box((9, 5, wide), (LEFT - 5, y, zc), OAK)
    for q in (z0 + 2.5, z1 - 2.5):
        box((9, high, 5), (LEFT - 5, yc, q), OAK)
    for i in (1, 2):
        box((6, high, 4), (LEFT - 5, yc, z0 + wide * i / 3), OAK)
    for i in range(1, 5):
        box((4, 2.2, wide), (LEFT - 5, y0 + high * i / 5, zc), OAK, .4)
    box((22, 3.4, wide + 14), (LEFT + 6, y0 - 1, zc), OAK, .8)
    # skirting
    box((RIGHT - LEFT, 11, 2.4), ((LEFT + RIGHT) / 2, FLOOR + 5.5, BACK + 1.2), WHITE)
    box((2.4, 11, end - BACK), (LEFT + 1.2, FLOOR + 5.5, (end + BACK) / 2), WHITE)

    # bricks showing where the walls are cut
    def brick(size, at):
        tag(box(size, at, BRICK, .8, (0, R.uniform(-.03, .03), 0)), True)
    y, i = FLOOR, 0
    while y < TOP + 6:
        for k in (0, 1):
            off = R.uniform(-2.5, 2.5) + (5 if (i + k) % 2 else 0)
            brick((15, 7.2, thick * .52), (RIGHT + off - 2, y + 3.9, BACK - thick * (.25 + .5 * k)))
            brick((thick * .52, 7.2, 15), (LEFT - thick * (.25 + .5 * k), y + 3.9, end + off - 2))
        y += 7.9
        i += 1
    for row in range(3):
        shift = 7 + (row % 2) * 7.5
        h = TOP + 3.9 + row * 7.8
        for n in range(18):
            if row < 2 or R.random() < .55:
                x = LEFT - thick + shift + n * 15.4
                if x < RIGHT + 8:
                    brick((14.6, 7.2, thick + 1), (x, h, BACK - thick / 2))
            if row < 2 or R.random() < .55:
                z = BACK + 2 + shift + n * 15.4
                if z < end:
                    brick((thick + 1, 7.2, 14.6), (LEFT - thick / 2, h, z))
    # an oak beam to hang plants from
    box((RIGHT - LEFT + 2, 9, 10), ((LEFT + RIGHT) / 2, TOP - 9, -52), OAK, 1.2)


def curtains():
    n, k = 110, 26
    for z0, way in ((-78, 1), (90, -1)):
        v = []
        for i in range(n + 1):
            u = i / n
            for j in range(k + 1):
                t = j / k
                gather = 1 - .5 * math.exp(-((t - .42) / .16) ** 2)
                v.append(P(LEFT + 9 + 2.6 * math.sin(u * 44) * (.6 + .4 * t), 152 - t * 214, z0 + way * u * 30 * gather))
        tag(mesh('curtain', v, grid_faces(n, k), LINEN, True), True)
    tube([(LEFT + 9, 154, -90), (LEFT + 9, 154, 102)], 1.3, DARKW)


KNOB = [(0, 0), (.7, 0), (.7, 1), (1.7, 2), (1.2, 3), (0, 3.2)]


def desk():
    box((120, 4, 70), (0, -2, 0), OAK, 1.1)
    box((110, 11, 62), (0, -9.5, 0), OAK, .6)['covered'] = True
    for x in (-27, 27):
        box((50, 8.6, 2), (x, -9.4, 31.6), OAK, .7)
        facing(lathe(KNOB, (0, 0, 0), BRASS, 16), (x, -9.4, 32.6))
    for sx in (-1, 1):
        for sz in (-1, 1):
            lathe([(0, 0), (2, 0), (3.6, 50), (3.6, 55), (0, 55)], (sx * 53, FLOOR, sz * 28), OAK, 20)
    with group('mat'):
        box((74, .1, 42), (5, .05, 9), SAGE, .04)


def shelf():
    for y in (49, 21):
        box((118, 2.4, 22), (0, y, -86), OAK)
    for x in (-59, 59):
        box((2.4, 42, 22), (x, 29, -86), OAK)
    colors = ['#e8b4a0', '#f0c987', '#c6d89a', '#9fcfc0', '#a7c4e8', '#c4b2e6', '#eaa7c0', '#f2b27d', '#d9c36f', '#a9d1a0', '#8fb8d6', '#e48f84']
    for i, c in enumerate(colors):  # in the app these are live objects; here they only cast shadows
        x, y = (i % 6 - 2.5) * 18.5, (50.2, 22.2)[i // 6]
        m = mat('box%d' % i, c, .85, 'fabric', .7)
        box((15.6, 10.6, 15.6), (x, y + 5.3, -86), m)
        box((16.8, 2.4, 16.8), (x, y + 11.4, -86), m)
        if not BAKE:
            box((9.5, 4.6, .3), (x, y + 5, -78), PAPER, .1)
            facing(lathe([(0, 0), (.8, 0), (.8, .6), (0, .7)], (0, 0, 0), BRASS, 12), (x, y + 8.7, -78.2))


def lamp():
    at = (34, 0, -26)
    lathe([(0, 0), (6.5, 0), (6.8, .8), (5, 2), (6.6, 6), (7, 10), (5, 15), (1.6, 18), (1.2, 22), (0, 22)], at, CREAM)
    tag(lathe([(11.5 - 4.5 * i / 8, 21 + 14 * i / 8) for i in range(9)], at, SHADE, 80 if BAKE else 40), True)  # open at both ends
    for r, h in ((11.5, 21), (7, 35)):
        tag(lathe([(r - .2, h - .5), (r + .35, h - .5), (r + .35, h + .5), (r - .2, h + .5)], at, CREAM, 80 if BAKE else 40), True)
    lathe([(0, 22), (1.6, 23), (2.8, 27), (1.6, 30), (0, 30.6)], at, mat('bulb', '#ffd9a0', .5, emit=14))


def rattan_chair(at, turn):
    before = set(scene.objects)

    def angle(t):
        return math.pi * (-.08 + 1.16 * t)

    def rim(t):
        return Vector((math.cos(angle(t)) * 37, 48 + 30 * max(0, math.sin(math.pi * t)) ** 1.4, -math.sin(angle(t)) * 34))

    def base(t, r=30):
        return Vector((math.cos(angle(t)) * r, 34, -math.sin(angle(t)) * r))
    for y, r, w in ((1.5, 27, 1.5), (34, 30, 1.7)):
        tube([(math.cos(i / 16 * math.tau) * r, y, math.sin(i / 16 * math.tau) * r) for i in range(16)], w, RATTAN, True)
    tube([rim(i / 16) for i in range(17)], 2.2, RATTAN)
    out = lambda t: Vector((math.cos(angle(t)), 0, -math.sin(angle(t)))) * 1.6
    for i in range(41):
        t = i / 40
        tube([base(t), base(t).lerp(rim(t), .5) + out(t), rim(t)], .55, RATTAN, res=4)
    for level in (.25, .5, .75):
        tube([base(i / 20).lerp(rim(i / 20), level) + out(i / 20) for i in range(21)], .6, RATTAN)
    for i in range(12):
        a = i / 12 * math.tau
        tube([(math.cos(a) * 27, 1, math.sin(a) * 27), (math.cos(a + .5) * 30, 34, math.sin(a + .5) * 30)], .9, RATTAN)
    lathe([(0, 34), (28, 34), (30, 36), (30.5, 40), (27, 44), (0, 45.5)], (0, 0, 0), IVORY, 48)
    pillow((36, 34, 15), (-5, 60, -17), MUSTARD, (-.3, .12, .1))
    pillow((27, 25, 12), (12, 56, -9), ROSE, (-.38, -.25, -.12))
    bpy.context.view_layer.update()
    place = Matrix.Translation(P(*at)) @ Matrix.Rotation(turn, 4, 'Z')
    for o in set(scene.objects) - before:
        o.matrix_world = place @ o.matrix_world


def rug(at, rx, rz):
    x, y, z = at

    def ring(q, h, a):
        return (x + math.cos(a) * rx * q, h, z + math.sin(a) * rz * q)
    rings = 26
    for i in range(rings):
        m = IVORY if i in (8, 9, 15, 16, 17, 23) else ROSE if i in (11, 20) else JUTE
        tube([ring((i + 1) / rings, y + .8, j / 40 * math.tau) for j in range(40)], rx / rings * .56, m, True)
    for j in range(110):
        a = j / 110 * math.tau
        tube([ring(1.01, y + .7, a), ring(1.13, y + .4, a + R.uniform(-.03, .03))], .38, IVORY)


def melt(lumps, m, voxel=.006, soften=4, extra=None):
    """One soft shape from overlapping ellipsoids ((x, y, z), (half sizes)) in cm, plus loose (vertices, faces)."""
    v, f = [], []
    for (x, y, z), (a, b, c) in lumps:
        base = len(v)
        for i in range(13):
            for j in range(18):
                p, q = i / 12 * math.pi, j / 18 * math.tau
                v.append(P(x + a * math.sin(p) * math.cos(q), y + b * math.cos(p), z + c * math.sin(p) * math.sin(q)))
        f += [(base + i * 18 + j, base + i * 18 + (j + 1) % 18, base + (i + 1) * 18 + (j + 1) % 18, base + (i + 1) * 18 + j) for i in range(12) for j in range(18)]
    for ev, ef in extra or []:
        base = len(v)
        v += ev
        f += [tuple(base + q for q in face) for face in ef]
    o = tag(mesh('melt', v, f, m, True), True)
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', voxel, True
    o.modifiers.new('s', 'SMOOTH').iterations = soften
    if BAKE:
        o.modifiers.new('d', 'DECIMATE').ratio = .4
    return o


def cat(at, turn):
    """Asleep on its paws: arched back, round head, tail wrapped round the front. Separate parts, so none of it melts away."""
    before = set(scene.objects)
    melt([((-1, 8, -2), (11.5, 8, 8)), ((-8, 6.4, 1.5), (7.4, 6.6, 7)), ((6, 7, 0), (6.5, 6.6, 6.2))], TABBY)
    # head, a little turned and resting on the paws
    hx, hy, hz = 8.6, 9.6, 8
    ears = []
    for side in (-1, 1):
        x = hx + side * 4.1
        ears.append(([P(x - 3.5, hy + 2, hz - .2), P(x + 3.5, hy + 2, hz - .2), P(x, hy + 2, hz + 3), P(x, hy + 2, hz - 3.4), P(x + side * 1.1, hy + 11, hz - .3)],
                     [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (0, 3, 1, 2)]))
    melt([((hx, hy, hz), (7.2, 6.1, 6)), ((hx - 3.2, hy - 1.8, hz + 1.6), (3.8, 3.5, 3.8)), ((hx + 3.2, hy - 1.8, hz + 1.6), (3.8, 3.5, 3.8))], FUR, .0045, 2, ears)
    for side in (-1, 1):  # inside of the ears
        x = hx + side * 4.35
        tag(mesh('ear', [P(x - 1.5, hy + 4.7, hz + 2.25), P(x + 1.5, hy + 4.7, hz + 2.25), P(x + side * .7, hy + 8.2, hz + 1.05)], [(0, 1, 2)], NOSE), True)
    melt([((hx - 1.5, hy - 2.7, hz + 5.2), (2.3, 1.8, 1.7)), ((hx + 1.5, hy - 2.7, hz + 5.2), (2.3, 1.8, 1.7)), ((hx, hy - 4, hz + 4.4), (2.2, 1.5, 1.7))], CHEST, .004, 2)
    melt([((hx, hy - 1.5, hz + 6.7), (.95, .6, .5))], NOSE, .003, 1)
    for side in (-1, 1):  # closed eyes
        x = hx + side * 3.5
        tube([(x - 1.6, hy + .7, hz + 5.45), (x, hy - .7, hz + 6), (x + 1.6, hy + .7, hz + 5.45)], .3, INK)
    for k, dx in enumerate((-1.7, 0, 1.7)):  # forehead marks
        tube([(hx + dx, hy + 3.4 + (k == 1) * .4, hz + 5.05 - (k == 1) * .2), (hx + dx * .9, hy + 5.6, hz + 2.9)], .42, DARKFUR)
    melt([((hx - 2.6, 2, hz + 3.6), (2.6, 2.1, 4.4)), ((hx + 2.6, 2, hz + 3.8), (2.6, 2.1, 4.4)), ((hx, 2.6, hz - 1), (6, 3, 4))], CHEST, .0045, 2)
    # tail
    path = [Vector(p) for p in ((-13.5, 3.4, -5), (-17, 2.8, 1.5), (-15.5, 2.6, 8.5), (-9.5, 2.6, 13), (-2.5, 2.7, 13.6))]
    beads = []
    for i in range(25):
        q = i / 24 * (len(path) - 1)
        k = min(int(q), len(path) - 2)
        a, b, c, d = path[max(k - 1, 0)], path[k], path[k + 1], path[min(k + 2, len(path) - 1)]
        s = q - k
        p = .5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (3 * b - a - 3 * c + d) * s ** 3)
        beads.append((tuple(p), (2.5 - i * .015,) * 3))
    melt(beads[:20], TABBY, .005, 3)
    melt([(p, (r[0] + .12,) * 3) for p, r in beads[19:]], CHEST, .005, 3)
    bpy.context.view_layer.update()
    place = Matrix.Translation(P(*at)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(1.15, 4)
    for o in set(scene.objects) - before:
        o.matrix_world = place @ o.matrix_world


def books(at, spec, turn=0.0):
    """A stack of (width, height, depth, colour); returns the height of its top."""
    x, y, z = at
    for w, h, d, c in spec:
        t = turn + R.uniform(-.25, .25)
        m = mat('book' + c, c, .8, 'fabric', 1.4)
        box((w - 1, h - .9, d - .8), (x, y + h / 2, z), PAPER, .1, (0, t, 0))
        for k in (.25, h - .25):
            box((w, .5, d), (x, y + k, z), m, .15, (0, t, 0))
        spine = box((w, h, .7), (0, 0, 0), m, .2)
        spine.matrix_world = Matrix.Translation(P(x, y + h / 2, z)) @ Matrix.Rotation(t, 4, 'Z') @ Matrix.Translation(P(0, 0, d / 2))
        y += h
    return y


def picture(at, w, h, shapes, wood):
    """A framed print of flat ellipses: (dx, dy, half width, half height, colour)."""
    x, y, z = at
    box((w, h, 2), at, wood, .4)
    box((w - 3.5, h - 3.5, .4), (x, y, z + 1.1), PAPER, 0)
    for i, (dx, dy, a, b, c) in enumerate(shapes):
        facing(lathe([(1, 0), (0, 0)], (0, 0, 0), mat('art' + c, c, .9), 40, False), (x + dx, y + dy, z + 1.35 + i * .03), (a, b, 1))


def hanging_plant(x, y, z, m, drop):
    beam = TOP - 13
    r = 9
    for i in range(3):
        c, s = math.cos(i / 3 * math.tau), math.sin(i / 3 * math.tau)
        tube([(x, beam, z), (x, y + 34, z), (x + c * r, y + 11, z + s * r)], .3, IVORY)
        tube([(x + c * r, y + 11, z + s * r), (x + c * r * .8, y, z + s * r * .8), (x, y - 4, z), (x, y - 14, z)], .3, IVORY)
    c = pot((x, y - 1, z), r, 13, m, SOIL, 'round')
    for i in range(9):
        length = drop * R.uniform(.45, 1.05)
        k = R.uniform(11, 17)
        near, mid, far = [round_points(x, z, q, i) for q in (8, k, k + 2)]
        vine([c, (near[0], c[1] + 4, near[1]), (mid[0], c[1] - 6, mid[1]), (far[0], c[1] - length * .6, far[1]), (mid[0], c[1] - length, mid[1])], POTHOS, STEM)
    bush(c, POTHOS, 22, 14, 9)


def dress():
    with group('monstera'):
        monstera(pot((-112, FLOOR, -62), 19, 30, CREAM, SOIL, 'round'), MONSTERA, STEM, 14, 1.05)
    with group('figtree'):
        tree(pot((92, FLOOR, -66), 16, 27, TERRA, SOIL), 142, FIG, DARKW, 46)
    with group('blades'):
        snake(pot((96, FLOOR, -18), 11, 19, BLUE, SOIL, 'cyl'), BLADE, 12, 1.15)
    with group('fern'):
        fern(pot((-126, FLOOR, 104), 13, 34, OAK, SOIL, 'cyl'), FROND, STEM, 30, 36)
    # window sill
    sill = -33.3
    with group('sill-1'):
        bush(pot((-139, sill, -44), 6, 10, TERRA, SOIL), SMALL, 34, 13, 14)
    with group('sill-2'):
        bush(pot((-139, sill, -20), 5, 9, CREAM, SOIL, 'round'), OLIVE, 40, 12, 18)
    with group('sill-3'):
        snake(pot((-139, sill, 30), 5.5, 9, BLUE, SOIL, 'cyl'), BLADE, 9, .42)
    with group('sill-4'):
        bush(pot((-139, sill, 56), 6.5, 10, TERRA, SOIL), POTHOS, 28, 15, 12)
    # beam
    with group('hanging-1'):
        hanging_plant(-116, 92, -52, TERRA, 62)
    with group('hanging-2'):
        hanging_plant(-76, 114, -52, CREAM, 36)
    with group('hanging-3'):
        hanging_plant(88, 104, -52, CREAM, 50)
    # beside the month shelf
    box((26, 2.4, 20), (-84, 40, -89), OAK)
    fern(pot((-84, 41.2, -88), 7, 11, CREAM, SOIL, 'round'), FROND, STEM, 20, 20)
    # on the desk
    with group('plant-leafy'):
        bush(pot((54, 0, -25), 5.4, 9, TERRA, SOIL), SMALL, 40, 12, 15)
    if BAKE:
        with group('plant-cactus'):
            x, y, z = pot((54, 0, -25), 5.4, 9, CREAM, SOIL)
            body = [(0, 0), (3, 0), (3.5, 3), (3.6, 9), (2.9, 13), (1.4, 15), (0, 15.4)]
            lathe(body, (x, y, z), CACTUS, 28)
            for side, h, up in ((-1, 6, 5), (1, 3.6, 4)):
                tube([(x + side * 2.6, y + h, z), (x + side * 6, y + h, z), (x + side * 6.4, y + h + 1.4, z), (x + side * 6.4, y + h + up, z)], 1.35, CACTUS)
            for i in range(9):
                leaf(PETAL, (x, y + 15, z), i * .7, .75, .9)
        with group('plant-tulips'):
            x, y, z = pot((54, 0, -25), 5, 9.5, BLUE, SOIL, 'round')
            for i, m in enumerate((CORAL, BUTTER, PINK, CORAL, PINK, BUTTER, CORAL)):
                tx, tz, a = round_points(x, z, 0 if i == 0 else 5.4, i)
                h = 17 - (i % 3) * 2.2
                tube([(x, y, z), ((x * 2 + tx) / 3, y + h * .55, (z * 2 + tz) / 3), (tx, y + h, tz)], .35, STEM)
                lathe([(0, 0), (1.5, .5), (2, 2), (1.7, 3.8), (1.2, 4.8), (.9, 4.4), (0, 2)], (tx, y + h - .3, tz), m, 16)
                leaf(TULIP, (x, y, z), a + .5, 1.15, .8)
    with group('mug'):
        lathe([(0, 0), (5.6, 0), (6.4, .8), (0, .8)], (15, 0, -24), CREAM)
        lathe([(0, .8), (3, .8), (3.8, 3), (3.8, 8), (3.4, 8), (3.4, 7), (0, 7)], (15, 0, -24), RUST)
        tube([(11.6, 6.6, -24), (8.6, 6.4, -24), (8.6, 3.2, -24), (11.8, 2.6, -24)], .55, RUST)
        lathe([(3.4, 7.05), (0, 7.05)], (15, 0, -24), TEA)
    with group('candle'):
        lathe([(0, 0), (3.4, 0), (3.6, .8), (2.7, 1), (2.7, 7), (2.3, 7.2), (0, 6.6)], (-6, 0, -26), WAX)
    # the seat by the window
    with group('rug'):
        rug((-52, FLOOR, 74), 62, 46)
    with group('chair'):
        rattan_chair((-84, FLOOR, 66), .75)
    with group('cat'):
        cat((-81, FLOOR + 44.6, 69), .75)
    # drum side table: woven sides, wooden top
    with group('table'):
        for i in range(17):
            h = 1.2 + i * 2
            r = 13.2 + 1.6 * abs(h / 34 - .5) * 2
            tube([(-32 + math.cos(a) * r, FLOOR + h, 104 + math.sin(a) * r) for a in [j / 24 * math.tau for j in range(24)]], 1.15, RATTAN, True)
        lathe([(0, 33.5), (15.6, 33.5), (16, 34.2), (16, 35.4), (15.6, 36), (0, 36)], (-32, FLOOR, 104), OAK)
    with group('readings'):
        top = books((-34, FLOOR + 36, 103), [(20, 3, 14, '#5f7a63'), (17, 2.6, 13, '#d9905f')], .3)
        lathe([(0, 0), (3, 0), (3.6, 2.6), (3.6, 7), (3.2, 7), (3.2, 6), (0, 6)], (-33, top, 103), CREAM)
    with group('books'):
        books((6, FLOOR, 110), [(24, 3.6, 17, '#4f7f86'), (22, 3, 16, '#e0b25c'), (21, 4, 15, '#c9705a'), (17, 2.6, 13, '#efe2c6')], -.4)
    # watering can
    with group('can'):
        x, z = 58, 88
        lathe([(0, 0), (9, 0), (9.6, 1), (8, 17), (7.2, 18), (6.6, 17), (0, 16)], (x, FLOOR, z), ENAMEL)
        tube([(x + 8, FLOOR + 4, z), (x + 17, FLOOR + 9, z), (x + 24, FLOOR + 21, z)], 1.3, ENAMEL)
        lathe([(1.2, 0), (3.4, 4), (0, 4.4)], (x + 24, FLOOR + 20, z), ENAMEL)
        tube([(x - 7, FLOOR + 16, z), (x - 16, FLOOR + 17, z), (x - 17, FLOOR + 7, z), (x - 9, FLOOR + 3, z)], .9, ENAMEL)
    # more green: behind the chair, beside the desk, and a little shelf on the window wall
    with group('olive'):
        tree(pot((-128, FLOOR, 22), 12, 22, TERRA, SOIL), 74, OLIVE_BIG, DARKW, 40, 1.1)
    with group('pothos'):
        bush(pot((-76, FLOOR, -76), 12, 20, BLUE, SOIL, 'cyl'), POTHOS, 60, 24, 24, 1.5)
    with group('shrub'):
        bush(pot((62, FLOOR, -80), 10, 17, CREAM, SOIL, 'round'), SMALL, 70, 22, 30, 1.8)
    with group('monsterling'):
        monstera(pot((98, FLOOR, 34), 10, 17, CREAM, SOIL, 'round'), MONSTERA, STEM, 9, .5)
    box((17, 2.4, 34), (LEFT + 8.5, 62, 117), OAK)
    c = pot((LEFT + 9, 63.2, 124), 6, 10, TERRA, SOIL)
    bush(c, POTHOS, 22, 13, 9)
    for i in range(5):
        x, z, _ = round_points(LEFT + 11, 124, 8, i)
        x = max(x, LEFT + 5)
        vine([c, (x, 74, z), (x + 3, 62, z), (x + 3, 62 - R.uniform(14, 42), z)], POTHOS, STEM)
    snake(pot((LEFT + 9, 63.2, 107), 4.5, 7, BLUE, SOIL, 'cyl'), BLADE, 8, .36)
    # pictures over the shelf
    with group('picture-1'):
        picture((-18, 100, BACK + 1.5), 28, 36, [(0, 4, 8, 8, '#e6b06a'), (-3, -8, 8, 5, '#7f9a6c'), (4, -10, 6, 4, '#c9705a')], OAK)
    with group('picture-2'):
        picture((14, 94, BACK + 1.5), 22, 28, [(0, -3, 5, 7, '#7f9a6c'), (0, 5, 3.4, 3.4, '#d9856f')], DARKW)
    with group('picture-3'):
        picture((44, 101, BACK + 1.5), 24, 24, [(0, 0, 7.5, 7.5, '#5f8d94'), (2.6, 1.6, 5.4, 5.6, '#f8f0dc')], OAK)
    # fairy lights along the beam
    with group('lights'):
        fairy = mat('fairy', '#ffd68a', .5, emit=9)
        for s in range(6):
            x0 = LEFT + 3 + s * 44
            pts = [(x0 + 44 * t, TOP - 14 - 52 * t * (1 - t), -46) for t in [q / 8 for q in range(9)]]
            tube(pts, .18, DARKW)
            for px, py, pz in pts[:-1]:
                lathe([(0, -1), (.9, -.4), (.9, .4), (0, 1.2)], (px, py - 1.2, pz), fairy, 10)



# Where each movable piece stands, and what it stands on. src/lib/shared/pieces.ts holds the same numbers.
TABLE = FLOOR + 36
PIECES = {
    'chair': (-84, FLOOR, 66), 'table': (-32, FLOOR, 104), 'rug': (-52, FLOOR, 74), 'books': (6, FLOOR, 110), 'can': (58, FLOOR, 88),
    'monstera': (-112, FLOOR, -62), 'figtree': (92, FLOOR, -66), 'blades': (96, FLOOR, -18), 'fern': (-126, FLOOR, 104),
    'olive': (-128, FLOOR, 22), 'pothos': (-76, FLOOR, -76), 'shrub': (62, FLOOR, -80), 'monsterling': (98, FLOOR, 34),
    'sill-1': (-139, -33.3, -44), 'sill-2': (-139, -33.3, -20), 'sill-3': (-139, -33.3, 30), 'sill-4': (-139, -33.3, 56),
    'hanging-1': (-116, 92, -52), 'hanging-2': (-76, 114, -52), 'hanging-3': (88, 104, -52),
    'picture-1': (-18, 100, BACK), 'picture-2': (14, 94, BACK), 'picture-3': (44, 101, BACK),
    'mug': (15, 0, -24), 'candle': (-6, 0, -26), 'readings': (-32, TABLE, 104),
    'plant-leafy': (54, 0, -25), 'plant-cactus': (54, 0, -25), 'plant-tulips': (54, 0, -25),
}

shell()
curtains()
desk()
shelf()
lamp()
dress()

# Foliage outside the window: never seen, it only breaks up the sunlight.
for i in range(120):
    at = (LEFT - R.uniform(70, 175), R.uniform(40, 330), R.uniform(-110, 210))
    leaf(MONSTERA if i % 3 else FIG, at, R.uniform(0, 6), R.uniform(-1, 1), R.uniform(.7, 1.5)).visible_camera = False

import more  # noqa: E402  (last, so that nothing above changes)
more.make()


world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
nodes = world.node_tree.nodes
bg = next((n for n in nodes if n.type == 'BACKGROUND'), None)
if not bg:
    bg = nodes.new('ShaderNodeBackground')
    world.node_tree.links.new(bg.outputs[0], nodes.new('ShaderNodeOutputWorld').inputs[0])

# sun (power, colour, from), window glow, soft fill from the open side, lamp, fairy lights, chair, sky all round, sky in the window
TIMES = {
    'day': ((19, (1, .74, .44), (-215, 130, -18)), (40, (.8, .9, 1)), (40, (1, .9, .8)), 5, 0, 0, ('#f2d9c4', .34), ('#fff3dc', 1.7)),
    'gold': ((17, (1, .47, .17), (-262, 74, 10)), (26, (1, .72, .55)), (27, (1, .72, .52)), 13, .9, 3, ('#e8a587', .3), ('#ffc27a', 1.5)),
    'night': ((1.3, (.5, .64, 1), (-215, 130, -18)), (5, (.4, .55, 1)), (24, (.5, .55, 1)), 26, 2.6, 9, ('#4a5088', .5), ('#2b3a70', .5)),
}


def set_time(name):
    for o in [o for o in scene.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o)
    (sun, sun_color, sun_from), window, fill, lamp_power, fairy_power, chair_power, (air, air_power), _ = TIMES[name]
    light('SUN', sun, sun_color, sun_from, (20, FLOOR, 40), angle=.012)
    light('AREA', *window, (LEFT - 40, 70, 6), (0, -20, 0), size=1.6)
    light('AREA', *fill, (230, 260, 330), (-20, 10, 0), size=2.6)
    light('POINT', lamp_power, (1, .62, .3), (34, 28, -26), (34, 0, -26), shadow_soft_size=.04)
    if chair_power:
        light('POINT', chair_power, (1, .64, .32), (-70, 60, 30), (0, 0, 0), shadow_soft_size=.15)
    if fairy_power:
        for q in range(8):
            light('POINT', fairy_power, (1, .66, .32), (LEFT + 22 + q * 33, TOP - 26, -44), (0, 0, 0), shadow_soft_size=.08)
    bg.inputs[0].default_value = srgb(air)
    bg.inputs[1].default_value = air_power


scene.render.film_transparent = True  # the backdrop is a flat colour behind the picture

scene.render.engine = 'CYCLES'
scene.cycles.samples = arg('samples', 128)
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    prefs.compute_device_type = kind
    prefs.get_devices()
    if any(d.type == kind for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == kind
        scene.cycles.device = 'GPU'
        print('render device', kind)
        break

# ---------------------------------------------------------------- camera and render
if BAKE:
    import bake
    bake.run(scene, TIMES, set_time, os.path.abspath(arg('out', 'baked')), arg('samples', 768), {**PIECES, **more.MORE}, set(more.MORE), COATS)
    sys.exit()

time = arg('time', 'day')
set_time(time)
color, power = TIMES[time][-1]
sky = box((1, 230, 190), (LEFT - 12.5, 52, 6), mat('sky', color, 1, emit=power), 0)
if '--more' not in argv:
    for o in scene.objects:
        o.hide_render = o.get('group') in more.MORE
sky.visible_shadow = sky.visible_diffuse = sky.visible_glossy = False  # it must not block the sun
cam = bpy.data.cameras.new('cam')
cam.sensor_fit = 'VERTICAL'
co = bpy.data.objects.new('cam', cam)
if arg('view', 'room') == 'room':
    cam.angle = math.radians(34.5)
    aim(co, (430, 330, 610), (-18, 36, 12))
elif arg('view', 'room') == 'cat':
    cam.angle = math.radians(30)
    aim(co, (3, 48, 165), (-81, -16, 69))
else:
    cam.angle = math.radians(42)
    aim(co, (0, 150, 160), (0, 18, -14))
scene.camera = co


def clock_model():
    """The app draws the clock in code, so that it can tell the time. This one is only for its small picture."""
    with group('clock'):
        facing(lathe([(0, 0), (10.3, 0), (10.3, 1.4), (9, 1.6), (0, 1.6)], (0, 0, 0), mat('clockrim', '#b9704c', .8), 60), (0, 0, 0))
        facing(lathe([(9, 0), (0, 0)], (0, 0, 0), PAPER, 60, False), (0, 0, 1.7))
        for i in range(12):
            a = i / 12 * math.tau
            box((.7, 1.8 if i % 3 == 0 else 1, .2), (math.sin(a) * 7.4, math.cos(a) * 7.4, 1.8), INK, 0, (0, 0, -a))
        box((1.1, 4.8, .3), (-1.7, 1, 2.1), INK, .1, (0, 0, 1.05))
        box((.8, 7, .3), (1.6, 2.6, 2.4), CORAL, .1, (0, 0, -.55))


def close_up(name, folder, base=True):
    """One piece in the empty room, as big as it fits. 'globe+table' shows the table as well."""
    made = [o for o in scene.objects if 'group' in o.keys()]
    for o in made:
        o.hide_render = o['group'] not in (('base',) if base else ()) + tuple(name.split('+'))
    sky.hide_render = not base
    bpy.context.view_layer.update()
    own = [o for o in made if o['group'] == name.split('+')[0]]
    if name in more.MORE and more.MORE[name][2] < -35 and name != 'bunting':  # behind the desk: show it on the open floor
        for o in own:
            o.matrix_world = Matrix.Translation(P(-15, 0, 165)) @ o.matrix_world
        bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(c) for o in own for c in o.bound_box]
    low, high = [Vector([f(c[i] for c in corners) for i in range(3)]) for f in (min, max)]
    middle, r = (low + high) / 2, (high - low).length / 2
    cam.angle = math.radians(24)
    co.location = middle + Vector((.42, -.78, .46)).normalized() * r / math.sin(math.radians(11.5 if base else 13.5))
    co.rotation_euler = (middle - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(os.path.abspath(folder), name + '.png')
    bpy.ops.render.render(write_still=True)


scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .35
scene.render.resolution_x, scene.render.resolution_y = arg('width', 1080), arg('height', 1350)
scene.render.filepath = os.path.abspath(arg('out', 'look.png'))
dress_cat(arg('coat', ''))
if '--thumbs' in argv:
    clock_model()
    scene.render.resolution_x = scene.render.resolution_y = 240
    set_time('day')
    for o in scene.objects:
        if o.type == 'LIGHT':  # the sun comes over the viewer's shoulder here, so nothing is in its own shade
            o.data.energy *= .36 if o.data.type == 'SUN' else 1.4
    bpy.context.view_layer.update()
    for o in [o for o in scene.objects if o.get('group') == 'lights']:  # one swag is enough, or the bulbs are too small to see
        x = sum((o.matrix_world @ Vector(c)).x for c in o.bound_box) * 12.5
        if not LEFT + 91 < x < LEFT + 136:
            bpy.data.objects.remove(o)
    next(n for n in got('fairy').node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = .5
    for name in [n for n in (*PIECES, *more.MORE, 'cat', 'mat', 'lights', 'clock') if n not in ('plant-cactus', 'plant-tulips')]:
        close_up(name, os.path.join(arg('out', '.'), 'thumbs'), False)
    sys.exit()
if '--close' in argv:
    for name in arg('close', '').split(','):
        close_up(name, arg('out', '.'))
    sys.exit()
graph = bpy.context.evaluated_depsgraph_get()
print('triangles', sum(len(i.object.data.polygons) * 2 for i in graph.object_instances if i.object.type == 'MESH'))
bpy.ops.render.render(write_still=True)
