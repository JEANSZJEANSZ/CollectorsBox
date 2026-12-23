"""More pieces for the room. In the app they wait in the basket until someone takes them out.

They are made after everything else and have their own random numbers, so the room itself comes out the same without them."""
import kit
from kit import *  # noqa: F401,F403

R = kit.R = random.Random(23)

# Where each one starts, and what it stands on. src/lib/shared/pieces.ts holds the same numbers.
MORE = {
    'bookshelf': (24, FLOOR, -86), 'records': (-35, FLOOR, -81), 'floorlamp': (-128, FLOOR, 66), 'guitar': (-92, FLOOR, 126),
    'telescope': (98, FLOOR, 64), 'cushion': (-16, FLOOR, 60), 'kilim': (62, FLOOR, 100), 'games': (94, FLOOR, 104),
    'teaset': (-46, 0, 7), 'globe': (51, 0, 6), 'terrarium': (-140, -33.3, 5), 'bunting': (50, 122, BACK),
}

OAK, DARKW, CREAM, BRASS, PAPER, SOIL, STEM, IVORY, RATTAN = [got(n) for n in ('oak', 'darkwood', 'creampot', 'brass', 'paper', 'soil', 'stem', 'ivory', 'rattan')]
WALNUT = mat('walnut', '#9a6a45', .5, 'wood', 1, '#734a2d', vary=.05)
IRON = mat('iron', '#4b423d', .5)
MOSS = mat('moss', '#86a350', 1, 'leaf', 3, '#5f7f3c')
STRAW = mat('straw', '#e3bf72', .9)
BONE = mat('bone', '#fbf3e0', .5)


def glass():
    """See-through in the app (studio.ts). Here it only must not keep the light out."""
    m = mat('glass', '#eef6ee', .1)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    mix, clear = nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeBsdfTransparent')
    mix.inputs[0].default_value = .9
    links.new(next(n for n in nodes if n.type == 'BSDF_PRINCIPLED').outputs[0], mix.inputs[1])
    links.new(clear.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], next(n for n in nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    return m


GLASS = glass()
CLOTH = ['#c9705a', '#5f8d94', '#e0ad4e', '#8f9f78', '#efe2c6', '#b7808a', '#48636b', '#d99a6a', '#a9b99a', '#7a5a4a']


def cloth(c):
    return mat('cloth' + c, c, .85, 'fabric', 1.2, vary=.04)


def flat(c):
    return mat('flat' + c, c, .75)


def ball(r, at, m, squash=1.0, seg=20):
    n = 7 if BAKE else 14
    return lathe([(r * math.sin(i / n * math.pi), r * squash * (1 - math.cos(i / n * math.pi))) for i in range(n + 1)], (at[0], at[1] - r * squash, at[2]), m, seg)


def tube(points, radius, m, cyclic=False, res=6, taper=1.0):
    """As in kit.py, but a straight one gets rings along the way: its light is stored per ring, and the ends are often inside something."""
    if len(points) > 2:
        return kit.tube(points, radius, m, cyclic, res, taper)
    a, b = [Vector(p) for p in points]
    o = kit.tube([a.lerp(b, t) for t in (0, .1, .5, .9, 1)], radius, m, taper=taper)
    o.data.splines[0].type = 'POLY'
    return o


# ---------------------------------------------------------------- bookshelf
def tome(x, y, z, thick, high, deep, c, lean=0.0, bands=2):
    """A book standing with its spine to the front, its bottom left corner at x."""
    m = cloth(c)
    with moved((x, y, z), rz=lean):
        mid = thick / 2
        box((thick - .7, high - .8, deep - .9), (mid, high / 2, -.1), PAPER, 0)
        for side in (.22, thick - .22):
            box((.44, high, deep), (side, high / 2, 0), m, .12)
        lathe([(0, 0), (thick / 2, 0), (thick / 2, high), (0, high)], (mid, 0, deep / 2 - .1), m, 16).scale = (1, .3, 1)
        for i in range(bands):
            y0 = high * (.16, .84, .7)[i]
            lathe([(thick / 2 + .07, y0 - .3), (thick / 2 + .07, y0 + .3)], (mid, 0, deep / 2 - .1), BRASS if c == '#efe2c6' else BONE, 16).scale = (1, .33, 1)


def lying(at, spec, turn=0.0):
    """Books lying down, spines to the front; gives the height of the top."""
    x, y, z = at
    for w, h, d, c in spec:
        with moved((x, y, z), yaw=turn + R.uniform(-.16, .16)):
            m = cloth(c)
            box((w - .9, h - .7, d - .7), (0, h / 2, -.1), PAPER, 0)
            for k in (.22, h - .22):
                box((w, .44, d), (0, k, 0), m, .12)
            box((w, h, .5), (0, h / 2, d / 2 - .1), m, .15)
        y += h
    return y


def bookshelf():
    w, d = 52, 22
    for x in (-w / 2 + 1.2, w / 2 - 1.2):
        box((2.4, 50, d), (x, 5 + 25, 0), OAK, .7)
    box((w + 3, 2.6, d + 2), (0, 56.2, .4), OAK, .9)
    for y in (6.2, 30.8):
        box((w - 4, 2.2, d - 1), (0, y, .2), OAK, .5)
    box((w - 3, 49, .9), (0, 30.5, -d / 2 + .8), WALNUT, 0)
    box((w - 5, 3, 1.4), (0, 3.6, d / 2 - 2.4), OAK, .4)
    for x in (-1, 1):
        for z in (-1, 1):
            lathe([(0, 0), (1.3, 0), (2, 5.4), (0, 5.4)], (x * (w / 2 - 3), 0, z * (d / 2 - 3)), OAK, 14)

    def row(x, y, books):
        for thick, high, deep, c, *lean in books:
            if lean:
                x += high * math.sin(lean[0])
            tome(x, y, 1.2 - (17 - deep) / 2 + R.uniform(-.3, .6), thick, high, deep, CLOTH[c], lean[0] if lean else 0, 1 + (c + int(high)) % 2)
            x += thick + .12
    # upper shelf: books, two little houses, more books
    row(-22.8, 31.9, [(3.2, 19, 15, 1), (2.4, 17, 14, 4), (3.6, 20, 16, 0), (2.2, 16, 13, 3), (2.8, 18.4, 15, 2), (3.4, 19.4, 15, 6), (2.3, 15.4, 13, 7, .17)])
    houses((7.2, 31.9, 2))
    row(14.4, 31.9, [(2.6, 18, 15, 5), (3, 20, 16, 8), (2.2, 16.6, 13, 0)])
    # lower shelf: a woven basket, a small stack with a succulent, books
    basket((-14.6, 7.3, .6))
    top = lying((3.4, 7.3, 1.4), [(17, 3.4, 13, CLOTH[2]), (15.4, 2.6, 12, CLOTH[6]), (14, 2.8, 11, CLOTH[4])])
    rosette(pot((3.4, top, 1.6), 3.2, 4.4, got('terra'), SOIL), 3.4)
    row(12.8, 7.3, [(3, 19, 15, 3), (2.4, 17, 14, 0), (3.6, 20.6, 16, 9), (2.6, 18, 14, 1)])
    # on top: a jug of dried grasses, two books with a ball of yarn
    top = lying((13, 57.5, 0), [(18, 3, 13, CLOTH[0]), (16, 2.4, 12, CLOTH[8])], .1)
    yarn((11.6, top, .4), 2.8)
    vase((-15, 57.5, 0))


def yarn(at, r):
    wool, x, y, z = mat('yarn', '#e6b49c', .95, 'fabric', 3, '#d3927a'), at[0], at[1] + r * .92, at[2]
    ball(r, (x, y, z), wool, .92)
    for i in range(9):  # the thread, wound round every way
        a, b = i * .7, i * 1.3
        ux, uz = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)))
        tube([Vector((x, y, z)) + (ux * math.cos(q) + uz * math.sin(q)) * (r + .02) for q in [j / 14 * math.tau for j in range(14)]], .24, wool, True)


def vase(at):
    x, y, z = at
    lathe([(0, 0), (2.6, 0), (3.9, 2), (4, 4), (2.2, 6.6), (1.5, 8), (1.9, 9), (1.5, 9), (1.1, 8), (0, 7)], at, got('bluepot'), 28)
    dried = mat('dried', '#c98672', .9)
    for i in range(9):
        ex, ez, a = round_points(x, z, 1.2 + i * .62, i)
        top = y + 16 - i * .75
        tube([(x, y + 8, z), ((x + ex) / 2, y + 12, (z + ez) / 2), (ex, top, ez)], .13, STRAW)
        with moved((ex, top - .6, ez), yaw=a, rz=-.3):  # an ear of grass
            lathe([(0, 0), *[(r * (1 - k * .13), .5 + k * .95 + dy) for k in range(5) for r, dy in ((.66, 0), (.4, .5))], (0, 5.4)], (0, 0, 0), STRAW if i % 3 else dried, 12)


def houses(at):
    x, y, z = at
    for dx, dz, w, h, c, roof in ((-2.6, -.6, 5, 7.5, '#efe2c6', '#c9705a'), (2.4, 1.6, 4.2, 5.4, '#8fa9a4', '#7a5a4a')):
        with moved((x + dx, y, z + dz), yaw=.12 * dx):
            box((w, h, 4.4), (0, h / 2, 0), flat(c), .25)
            slab([(-w / 2 - .5, h), (w / 2 + .5, h), (0, h + w * .62)], 4.8, flat(roof), .15, -2.4)
            box((1.3, 2.4, .3), (-w * .18, 1.3, 2.2), flat('#7a5a4a'), 0)
            box((1.1, 1.1, .3), (w * .2, h * .62, 2.2), flat('#f0c26a'), 0)


def basket(at):
    """A woven basket with rolled blankets in it."""
    x, y, z = at
    square = lambda v: math.copysign(abs(v) ** .7, v)
    for i in range(9):
        t = i / 8
        r = .9 + .1 * math.sin(t * math.pi)
        tube([(x + square(math.cos(a)) * 8.6 * r, y + .8 + t * 11, z + square(math.sin(a)) * 7 * r) for a in [j / 24 * math.tau for j in range(24)]], .85, RATTAN if i not in (3, 4) else IVORY, True)
    wool = mat('blanket', '#8fa9a4', .95, 'fabric', 2, '#76938f')
    for i, dx in enumerate((-4.6, 0, 4.6)):
        m = IVORY if i == 1 else wool
        high = y + 10.4 + (i == 1) * .9
        lathe([(0, 0), (1.9, 0), (2.4, .5), (2.4, 10), (1.9, 10.5), (0, 10.5)], (0, 0, 0), m, 20).matrix_world = Matrix.Translation(P(x + dx, high, z + 5.5)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
        for q in (.6, 1.25, 1.85):
            facing(lathe([(q - .1, 0), (q + .1, 0)], (0, 0, 0), flat('#d9c7a4' if i == 1 else '#6b8884'), 20, False), (x + dx, high, z + 5.56))


_leaves = {}


def rosette(at, r):
    """A succulent."""
    x, y, z = at
    if 'juicy' not in _leaves:
        _leaves['juicy'] = leafmesh('juicy', 4.6, 2.7, mat('juicy', '#93bf92', .6, 'leaf', 1, '#6f9f86'), -.18, .32)
    for i in range(18):
        q = i / 18
        leaf(_leaves['juicy'], (x, y - .2 + q * 1.1, z), i * 2.4, .25 + q * 1.15, r / 4.6 * (1.15 - q * .55))


# ---------------------------------------------------------------- floor cushion, floor lamp
def cushion():
    """A round floor cushion with pleats that meet in a button."""
    n, k = (48, 9) if BAKE else (120, 24)
    r, h = 20.5, 15
    v = []
    for side in (1, -1):
        for i in range(n):
            a = i / n * math.tau
            pleat = (.5 + .5 * math.cos(a * 12)) ** 3
            for j in range(k + 1):
                t = j / k * math.pi / 2  # from the middle out to the seam
                out = math.sin(t) ** .62 * r
                high = max(0, math.cos(t)) ** .5 * h / 2
                dimple = 3.4 * math.exp(-(out / 4.2) ** 2)
                fold = 1.5 * (out / r) ** .6 * (1 - .55 * out / r) * pleat
                v.append(P(math.cos(a) * out, h / 2 + side * (high - dimple - fold * (1 if side > 0 else .3)), math.sin(a) * out))
    f = []
    for s in (0, 1):
        for i in range(n):
            for j in range(k):
                a, b = s * n * (k + 1) + i * (k + 1) + j, s * n * (k + 1) + (i + 1) % n * (k + 1) + j
                f.append((a, a + 1, b + 1, b) if s else (a, b, b + 1, a + 1))
    o = mesh('pouf', v, f, mat('pouf', '#6f97a0', .95, 'fabric', 1, '#5c848e'), True)
    o.modifiers.new('w', 'WELD').merge_threshold = .0006
    tube([(math.cos(j / 32 * math.tau) * (r + .45), h / 2, math.sin(j / 32 * math.tau) * (r + .45)) for j in range(32)], .55, IVORY, True)
    lathe([(0, 0), (1.9, 0), (1.9, .5), (1.2, 1.1), (0, 1.25)], (0, h - 3.6, 0), IVORY, 20)
    # a strap to carry it by
    tube([(3.5, h / 2 - .2, r - .2), (2.4, h / 2 - 1.4, r + 2.6), (-2.4, h / 2 - 1.6, r + 2.6), (-3.5, h / 2 - .4, r - .2)], .7, mat('strap', '#b9794f', .8))


def floorlamp():
    lathe([(0, 0), (9.6, 0), (9.9, .7), (9.3, 1.8), (3, 2.7), (1.6, 4), (0, 4)], (0, 0, 0), WALNUT, 48)
    lathe([(0, 0), (1.5, 0), (1.1, 1.6), (.72, 2.4), (.72, 126), (1.3, 126.6), (1.3, 128.4), (0, 128.4)], (0, 3.6, 0), BRASS, 16)
    for y in (46, 90):
        lathe([(.8, 0), (1.25, .3), (1.25, 1.5), (.8, 1.8)], (0, y, 0), BRASS, 16)
    # pleated shade, open at both ends
    n = 72 if BAKE else 288
    v = []
    for i in range(n):
        a = i / n * math.tau
        fold = 1 + .02 * (1 if i % 2 else -1) if BAKE else 1 + .022 * math.sin(a * 36)
        for r, y in ((13.6, 0), (12.8, 5), (11.7, 11), (10.4, 17), (9, 23)):
            v.append(P(math.cos(a) * r * fold, 122 + y, math.sin(a) * r * fold))
    tag(mesh('shade', v, [(i * 5 + j, i * 5 + j + 1, (i + 1) % n * 5 + j + 1, (i + 1) % n * 5 + j) for i in range(n) for j in range(4)], got('shade'), True), True)
    for r, y in ((13.6, 122), (9, 145)):
        tag(lathe([(r - .35, -.45), (r + .4, -.45), (r + .4, .45), (r - .35, .45)], (0, y, 0), CREAM, 80), True)
    for i in range(3):  # what holds the shade
        a = i / 3 * math.tau
        tube([(0, 130.6, 0), (math.cos(a) * 12.4, 126, math.sin(a) * 12.4)], .22, BRASS)
    lathe([(0, 0), (1.6, 1), (2.8, 5), (1.6, 8), (0, 8.6)], (0, 131, 0), got('bulb'))
    tube([(3, 127, 2.4), (3.1, 118, 2.5), (3.1, 112.6, 2.5)], .14, BRASS)
    ball(.85, (3.1, 112, 2.5), WALNUT, 1.3, 14)


# ---------------------------------------------------------------- music
def sleeve(kind):
    p = Print(14.4, 28, {'sun': '#e8a184', 'moon': '#48636b', 'leaf': '#efe2c6'}[kind], 14)
    if kind == 'sun':
        p.oval(0, 4, 5.6, 5.6, '#f6dfae').oval(0, 4, 3.8, 3.8, '#c9584a')
        for i in range(4):
            p.rect(0, -4 - i * 2.4, 14.4, 1.2, '#f6dfae')
    elif kind == 'moon':
        p.oval(1, 5, 5, 5, '#f0d9a0').oval(3.4, 6.2, 4.4, 4.4, '#48636b')
        for x, y in ((-5, 10), (-3, -4), (-5, -2), (4, -8), (-2, 12)):
            p.oval(x, y, .5, .5, '#f0d9a0')
    else:
        for i in range(-3, 4):
            p.oval(i * 1.6, 5 - abs(i) * 1.6, .9, 6, '#7f9a6c', -i * .2)
    return p


def label_disc():
    p = Print(24.6, 24.6, '#332d2f', 24)
    for i in range(16):
        p.ring(0, 0, 5.2 + i * .44, .16, '#4a4345' if i not in (5, 10) else '#5c5456')
    far = np.hypot(p.x, p.y)[..., None]
    for turn in (.7, .7 + math.pi):  # light caught by the grooves
        a = np.arctan2(p.y, p.x) - turn
        p.a = p.a + np.exp(-(np.arctan2(np.sin(a), np.cos(a)) / .3) ** 2)[..., None] * .2 * ((far > 4.6) & (far < 11.9))
    return p.oval(0, 0, 4, 4, '#d9785f').ring(0, 0, 3.2, .3, '#f3e2b8').rect(0, 1.6, 3.4, .5, '#f3e2b8').oval(0, 0, .5, .5, '#332d2f')


def records():
    """A record player on a stand full of records."""
    w, d, y0, y1 = 46, 36, 14, 47
    for y in (y0 + 1, y1 - 1.2):
        box((w, 2.4, d), (0, y, 0), OAK, .8)
    for x in (-w / 2 + 1.1, w / 2 - 1.1, 5):
        box((2.2 if x != 5 else 1.4, y1 - y0 - 3, d - .6), (x, (y0 + y1) / 2, 0), OAK, .5)
    box((w - 2, y1 - y0 - 3, .8), (0, (y0 + y1) / 2, -d / 2 + .8), WALNUT, 0)
    for x in (-1, 1):
        for z in (-1, 1):
            tube([(x * (w / 2 - 5), y0, z * (d / 2 - 6)), (x * (w / 2 - 2.4), .4, z * (d / 2 - 3))], 1.25, WALNUT)
    # spines on the left, a few covers facing out on the right
    x = -20.4
    while x < 3:
        thick = R.uniform(.7, 1.25)
        box((thick, R.uniform(27.4, 29), 29), (x + thick / 2, y0 + 16.6, R.uniform(-1.2, 1.4)), flat(R.choice(CLOTH)), 0, (0, 0, R.uniform(-.012, .012)))
        x += thick + .16
    with moved((13.8, y0 + 2.4, 2), rx=-.13):
        for i, kind in enumerate(('leaf', 'moon', 'sun')):
            box((14.4, 28 - i * 1.6, .5), (0, 14 - i * .8, i * 4.2), printed('sleeve-' + kind, sleeve(kind), 'xy'), 0)
    # the player
    y = y1 + .2
    for x in (-1, 1):
        for z in (-1, 1):
            lathe([(0, 0), (1.5, 0), (1.5, 1.4), (0, 1.4)], (x * 14, y, z * 11), IRON, 14)
    box((38, 5, 30), (0, y + 3.8, 0), WALNUT, .9)
    box((36.6, .5, 28.6), (0, y + 6.4, 0), CREAM, .2)
    px = -4.4
    lathe([(0, 0), (12.4, 0), (12.6, .4), (12.6, 1.2), (0, 1.2)], (px, y + 6.6, 0), BRASS, 60)
    lathe([(12.1, 0), (12.1, .35), (0, .35)], (px, y + 7.85, 0), printed('record', label_disc(), 'xZ', .4), 60)
    lathe([(0, 0), (.32, 0), (.32, 1.3), (0, 1.5)], (px, y + 8.1, 0), BRASS, 10)
    ax, az = 13.6, -9
    lathe([(0, 0), (2.7, 0), (2.7, 1), (1.5, 1.4), (1.5, 3.2), (0, 3.4)], (ax, y + 6.6, az), BONE, 24)
    tube([(ax + .6, y + 9.4, az - 4.6), (ax, y + 9.5, az), (ax + .3, y + 9.3, 2), (ax - 3.4, y + 8.9, 7.6)], .42, BRASS)
    lathe([(0, 0), (1.5, 0), (1.5, 2.4), (0, 2.4)], (ax + .6, y + 8.2, az - 5), IRON, 16)
    box((1.6, .9, 3), (ax - 4.2, y + 8.7, 8.4), IRON, .2, (0, -.55, 0))
    for x, r in ((13.4, 1.5), (9, 1)):
        lathe([(0, 0), (r, 0), (r * .9, 1.2), (0, 1.3)], (x, y + 6.6, 11.6), BRASS, 20)


def guitar():
    half = through([(0, 0), (9, .7), (16.2, 5.4), (18, 12.6), (15.8, 20.4), (11.6, 27), (11.7, 33), (12.9, 38), (10.6, 43.4), (5, 46), (0, 46.4)], 2 if BAKE else 5)
    outline = half + [(-x, y) for x, y in half[-2:0:-1]]
    spruce = mat('spruce', '#e8b670', .4, 'wood', 1.4, '#d59a50', axis=2)
    dark = mat('rosewood', '#6b4432', .5, 'wood', 1, '#523124')
    neck = mat('neckwood', '#b87a4c', .5, 'wood', 1, '#96592f')

    def grown(q):  # the same outline, a little bigger or smaller
        return [(x * (1 + q / 16), 23.2 + (y - 23.2) * (1 + q / 23)) for x, y in outline]
    with moved((0, 8.4, 2.6), rx=-.2):
        slab(grown(0), 8, mat('mahogany', '#a8623c', .45, 'wood', 1, '#874a2b'), .5, -4)
        n = len(outline)  # a pale edge round the top, and a little way down the side
        rings = [[P(x, y, z) for x, y in grown(q)] for q, z in ((.1, 3.1), (.1, 4.14), (-.8, 4.14))]
        mesh('binding', sum(rings, []), [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in (0, 1) for i in range(n)], BONE)
        slab(grown(-.7), .5, spruce, 0, 3.75)
        for r, c, z in ((5.6, '#6b4432', 4.28), (5.15, '#f3e2b8', 4.33), (4.75, '#7a5a4a', 4.38), (4.3, '#2f211b', 4.43)):
            facing(lathe([(r, 0), (0, 0)], (0, 0, 0), flat(c), 40, False), (0, 29.4, z))
        slab(through([(5.8, 26), (10.4, 24.6), (10.8, 19.6), (7.6, 17), (4.9, 20.6), (5.2, 24), (5.8, 26)], 3)[:-1], .22, flat('#7d4432'), 0, 4.25)
        slab([(-6.4, 11.6), (-5, 10.4), (5, 10.4), (6.4, 11.6), (5, 13), (-5, 13)], .9, dark, .2, 4.2)
        box((6.6, .5, .5), (0, 12.6, 5.3), BONE, 0)
        # neck, fingerboard, head
        box((5, 38, 3.2), (0, 61, 2.4), neck, 1)
        slab([(-2.9, 33.4), (2.9, 33.4), (2.4, 80), (-2.4, 80)], .8, dark, .15, 4.2)
        for i in range(15):
            y = 80 - 64 * (1 - .5 ** ((i + 1) / 12))
            if y > 34.4:
                box((5 + (80 - y) * .016, .24, .22), (0, y, 5.06), BRASS, 0)
            if i in (2, 4, 6, 8, 11):
                for dx in (0,) if i != 11 else (-1.1, 1.1):
                    facing(lathe([(.5, 0), (0, 0)], (0, 0, 0), BONE, 12, False), (dx, y + 1.2, 5.04))
        box((5, .5, 1.2), (0, 80.2, 4.6), BONE, 0)
        with moved((0, 80.2, 3.2), rx=-.2):
            slab([(-2.5, 0), (2.5, 0), (3.7, 3), (3.4, 14.4), (1.5, 15.6), (0, 14.8), (-1.5, 15.6), (-3.4, 14.4), (-3.7, 3)], 1.7, neck, .3, -.8)
            slab([(-2.3, .5), (2.3, .5), (3.4, 3), (3.1, 14), (1.4, 15.1), (0, 14.3), (-1.4, 15.1), (-3.1, 14), (-3.4, 3)], .25, dark, 0, .9)
            for s in (-1, 1):
                for k in range(3):
                    y = 4 + k * 3.8
                    tube([(s * 3.2, y, 0), (s * 5.2, y, 0)], .25, BRASS)
                    ball(.95, (s * 5.7, y, 0), BONE, .8, 12)
                    facing(lathe([(.45, 0), (.45, .8), (0, .9)], (0, 0, 0), BRASS, 10), (s * 1.9, y, 1.1))
        for i in range(6):
            q = (i - 2.5) / 2.5
            tube([(q * 2.7, 12.4, 5.62), (q * 1.95, 80.3, 5.4)], .085, BONE)
    # its stand: two feet, two padded arms, a rest for the neck
    for s in (-1, 1):
        tube([(s * 2, 12, -5.5), (s * 11.5, 1.2, 9)], 1, WALNUT)
        tube([(s * 7.6, 5.6, 3), (s * 8.4, 7.4, 6.5), (s * 8.8, 8, 9.4), (s * 8.8, 11, 10.2)], .8, IRON)
        ball(1.15, (s * 8.8, 11.2, 10.2), IRON, 1, 12)
        ball(1.15, (s * 11.6, 1.1, 9.2), IRON, .9, 12)
    tube([(0, 14, -6), (0, 1, -14.5)], 1, WALNUT)
    tube([(0, 11, -5.4), (0, 40, -10.6)], 1, WALNUT)
    tube([(-6, 40.4, -9.4), (0, 40.6, -10.4), (6, 40.4, -9.4)], .9, IRON)
    ball(1.8, (0, 12.4, -5.4), WALNUT, 1, 16)


# ---------------------------------------------------------------- small things
def teaset():
    lathe([(0, 0), (11, 0), (11.7, .5), (11.9, 2), (11.4, 2.1), (11, 1), (0, .9)], (0, 0, 0), OAK, 56)
    glaze = mat('teaglaze', '#a8bfae', .3, 'glaze', 1, '#86a392')
    x, y, z = -2.8, .9, -2.6
    lathe([(0, 0), (3, 0), (3.2, .5), (5, 2.4), (5.5, 4.6), (4.8, 6.8), (2.9, 8), (2.7, 8.3), (0, 8.3)], (x, y, z), glaze, 44)
    lathe([(0, 0), (2.9, 0), (2.9, .4), (1.7, 1.2), (.6, 1.5), (.5, 1.9), (0, 1.9)], (x, y + 8.1, z), glaze, 32)
    ball(.85, (x, y + 10.5, z), WALNUT, .9, 14)
    with moved((x, y, z), yaw=-.5):
        tube([(4, 2.6, 0), (7.4, 3, 0), (7.2, 6.2, 0), (10, 8.4, 0)], 1.5, glaze, taper=.5)
        ball(.62, (9.9, 8.35, 0), flat('#5f7a6b'), .8, 12)
        for q in (-1, 1):
            ball(.85, (q * 3.9, 7.3, 0), glaze, 1, 12)
        tube([(-3.9, 7.2, 0), (-5, 12.6, 0), (0, 15.6, 0), (5, 12.6, 0), (3.9, 7.2, 0)], .5, RATTAN)
    for cx, cz, m in ((4.4, 4.7, glaze), (-3.6, 6.7, CREAM)):
        lathe([(0, 0), (1.5, 0), (1.6, .4), (2.6, 1.6), (2.8, 3.6), (2.45, 3.6), (2.3, 2.9), (0, 2.9)], (cx, .9, cz), m, 28)
        lathe([(2.35, 2.95), (0, 2.95)], (cx, .9, cz), got('tea'), 24, False)
    # biscuits on a little plate
    lathe([(0, 0), (1.6, 0), (3.1, .7), (3, .9), (1.5, .4), (0, .4)], (6, .9, -3.6), CREAM, 28)
    biscuit = mat('biscuit', '#d9a25c', .9, 'plaster', 2, '#c2863f')
    for i, (dx, dz) in enumerate(((-.9, .3), (.9, -.4), (.1, .2))):
        lathe([(0, 0), (1.35, 0), (1.45, .25), (1.3, .5), (0, .55)], (6 + dx, 1.35 + (i == 2) * .52 + i * .03, -3.6 + dz), biscuit, 18)


def world_map():
    p = Print(360, 180, '#86aeb4', 3)
    land, green, sand, snow = '#e3cf9a', '#a9b97c', '#dcb277', '#f3ecdc'
    for c, pts in (
        (green, [(-168, 66), (-140, 70), (-110, 72), (-85, 70), (-62, 58), (-55, 50), (-70, 43), (-76, 35), (-81, 26), (-90, 30), (-97, 26), (-96, 18), (-88, 20), (-84, 10), (-79, 8), (-92, 14), (-106, 21), (-116, 31), (-124, 41), (-126, 50), (-142, 60), (-164, 58)]),
        (snow, [(-56, 82), (-20, 82), (-22, 70), (-43, 60), (-53, 68)]),
        (land, [(-78, 8), (-60, 10), (-50, 0), (-35, -7), (-40, -22), (-56, -36), (-65, -46), (-69, -54), (-74, -46), (-71, -20), (-81, -5)]),
        (sand, [(-17, 15), (-10, 30), (-5, 36), (10, 37), (25, 32), (34, 28), (43, 12), (51, 12), (40, -5), (38, -20), (30, -32), (19, -34), (12, -18), (9, 0), (5, 5), (-8, 5)]),
        (land, [(-9, 37), (-9, 44), (-1, 46), (4, 52), (10, 58), (6, 62), (18, 70), (40, 68), (60, 70), (100, 77), (140, 73), (178, 68), (163, 60), (156, 52), (140, 55), (130, 42), (122, 38), (120, 28), (108, 18), (105, 9), (100, 14), (95, 18), (88, 22), (80, 8), (73, 18), (66, 25), (57, 26), (57, 18), (44, 13), (35, 30), (36, 37), (27, 37), (20, 39), (13, 45), (5, 43), (-3, 37)]),
        (sand, [(114, -22), (130, -12), (137, -15), (142, -11), (153, -27), (148, -38), (135, -33), (116, -34)]),
    ):
        p.poly(through([*pts, pts[0]], 3)[:-1], c)  # soft coasts, as if cut out of paper
    for x, y, a, b in ((-3, 54, 4, 5), (47, -19, 3, 7), (138, 37, 3, 7), (114, 1, 8, 6), (102, -1, 3, 8), (141, -5, 9, 4), (173, -42, 3, 7), (-19, 65, 5, 3), (-78, 21, 6, 2)):
        p.oval(x, y, a, b, green)
    p.cover(-72 - p.y + 3 * np.sin(p.x / 20), snow).cover(p.y - 80, snow)
    for x in range(-180, 181, 30):
        p.a = p.a * (1 - .14 * (abs(p.x - x) < .6)[..., None])
    for y in (-60, -30, 0, 30, 60):
        p.a = p.a * (1 - .14 * (abs(p.y - y) < .6)[..., None])
    return p


def globe():
    lathe([(0, 0), (6.4, 0), (6.7, .5), (6.4, 1.3), (5, 1.8), (4.4, 2.6), (1.5, 3.2), (1, 4.2), (1.4, 5), (.9, 5.6), (.9, 6.6), (0, 6.6)], (0, 0, 0), WALNUT, 44)
    r, cy, n = 6.7, 15.2, 16
    with moved((0, cy, 0), yaw=.25, rz=-.41):
        lathe([(r * math.sin(i / n * math.pi), -r * math.cos(i / n * math.pi)) for i in range(n + 1)], (0, 0, 0), printed('worldmap', world_map(), 'globe', .55), 56).rotation_euler = (0, 0, -1.9)
        tube([(math.sin(a) * (r + 1.2), math.cos(a) * (r + 1.2), 0) for a in [i / 14 * math.pi for i in range(15)]], .42, BRASS)
        lathe([(0, 0), (.55, 0), (.55, 1.5), (.3, 1.9), (0, 2)], (0, r - .1, 0), BRASS, 12)
        lathe([(0, 0), (.4, .1), (.4, 1.6), (0, 1.6)], (0, -r - 1.5, 0), BRASS, 12)
    ball(1.1, (.6, 7, 0), BRASS, .8, 16)


def terrarium():
    """A little brass glasshouse with moss, a succulent and two toadstools."""
    def ring(r, y):
        return [(math.cos(i / 6 * math.tau) * r, y, math.sin(i / 6 * math.tau) * r) for i in range(6)]
    low, high, top = ring(5.6, 1), ring(6.3, 11.4), (0, 17.6, 0)
    lathe([(0, 0), (6, 0), (6.2, .4), (5.9, 1), (0, 1)], (0, 0, 0), BRASS, 24)

    def layer(r0, y0, r1, y1, m):
        mesh('layer', [P(*p) for p in ring(r0, y0) + ring(r1, y1)], [tuple(range(6, 12))[::-1]] + [(i, i + 6, (i + 1) % 6 + 6, (i + 1) % 6) for i in range(6)], m)
    layer(5.35, 1, 5.45, 2.3, mat('pebble', '#d8cbb4', .9, 'plaster', 6, '#a8977d'))
    layer(5.46, 2.3, 5.56, 4.2, SOIL)
    for x, z, r, h in ((-2.4, 1.8, 2.4, 1.5), (2.7, 2.2, 1.7, 1.1), (.4, -2.8, 2.6, 2.1), (-3.6, -1.4, 1.5, 1.2), (3.6, -.9, 1.4, 1)):
        lathe([(r, 0), (r * .92, h * .5), (r * .6, h * .88), (0, h)], (x, 4, z), MOSS, 18)
    rosette((-1.9, 5.2, 1.5), 3)
    grass = leafmesh('grass', 6.6, 1.1, got('leaf1'), .25, .25)
    for i in range(12):
        leaf(grass, (1.6 + math.cos(i * 2.4) * .5, 4.8, -1.6 + math.sin(i * 2.4) * .5), i * 2.4, 1.45 - (i % 4) * .2, .66 + (i % 3) * .14)
    for x, z, h, r in ((2.5, 2.2, 2.5, 1.35), (3.7, 1, 1.5, .85)):
        lathe([(0, 0), (.42, 0), (.3, h), (0, h)], (x, 4.6, z), BONE, 12)
        lathe([(0, .1), (r, 0), (r * .92, r * .45), (r * .5, r * .82), (0, r * .92)], (x, 4.5 + h, z), flat('#cf5a48'), 18)
        for i in range(5):
            a, q = i * 2.4, .3 if i == 0 else .72
            ball(.17 * r, (x + math.cos(a) * r * q, 4.5 + h + r * (.86 if i == 0 else .56), z + math.sin(a) * r * q), BONE, .5, 8)
    for a, b in [*zip(low, low[1:] + low[:1]), *zip(high, high[1:] + high[:1]), *zip(low, high), *[(h, top) for h in high]]:
        tube([a, b], .24, BRASS)
    for p in [(low[i], low[(i + 1) % 6], high[(i + 1) % 6], high[i]) for i in range(6)] + [(high[i], high[(i + 1) % 6], top) for i in range(6)]:
        tag(mesh('pane', [P(*q) for q in p], [tuple(range(len(p)))], GLASS), True)
    ball(.6, (0, 17.9, 0), BRASS, 1, 12)
    tube([(math.sin(a) * .8, 19.1 + math.cos(a) * .8, 0) for a in [i / 8 * math.tau for i in range(8)]], .17, BRASS, True)


def lid(kind):
    if kind == 'hills':
        p = Print(21, 15, '#8fb6ba', 14).oval(5, 3, 2.5, 2.5, '#f6dfae').oval(-6, -6, 10, 6, '#7f9a6c').oval(6, -8, 11, 7, '#a9b97c')
        p.poly([(-7, 0), (-3, 0), (-3, 3), (-7, 3)], '#efe2c6').poly([(-7.6, 2.8), (-5, 5.8), (-2.4, 2.8)], '#c9705a').rect(-5, .9, 1, 1.8, '#7a5a4a')
        return p
    p = Print(16.3, 11.9, '#c9705a', 14).rect(0, 0, 14.2, 9.8, '#f3e2b8')
    for i in range(6):
        for j in range(4):
            if (i + j) % 2:
                p.rect(-5.5 + i * 2.2, -3.3 + j * 2.2, 2.2, 2.2, '#7a5a4a')
    return p


def games():
    """Four boxes of games, with the pieces of one left on top."""
    y = 0
    for w, h, d, c, kind, turn, dx in ((23, 4.4, 16.6, '#48636b', None, .06, 0), (22, 3.8, 16, '#e0ad4e', None, -.1, .4), (21.7, 4.2, 15.7, '#7f9a6c', 'hills', .1, -.3), (17, 3, 12.6, '#c9705a', 'check', -.3, .6)):
        with moved((dx, y, 0), yaw=turn):
            box((w - .5, h * .5, d - .5), (0, h * .25 + .02, 0), PAPER, .1)
            box((w, h * .72, d), (0, h * .64, 0), mat('carton' + c, c, .7, 'plaster', 2), .25)
            if kind:
                box((w - .7, .12, d - .7), (0, h + .03, 0), printed('lid-' + kind, lid(kind), 'xZ'), 0)
            for s in (-1, 1):  # a label on the long sides
                box((w * .5, h * .34, .14), (-w * .12, h * .64, s * d / 2), PAPER, 0)
                box((w * .1, h * .34, .16), (w * .3, h * .64, s * d / 2), flat('#e0ad4e' if c == '#c9705a' else '#e8a184'), 0)
        y += h
    y += .1
    for x, z, c in ((4.3, 1.6, '#e0ad4e'), (5.9, -.6, '#48636b')):  # pawns
        lathe([(0, 0), (.95, 0), (.95, .3), (.4, 1.1), (.32, 1.6), (0, 1.6)], (x, y, z), flat(c), 16)
        ball(.62, (x, y + 2, z), flat(c), 1, 14)
    for x, z, turn, spots in ((-4.6, 2.6, .4, [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)]), (-2.4, 4, 1.1, [(-1, 1), (1, -1)])):  # dice
        with moved((x, y + .85, z), yaw=turn):
            box((1.7, 1.7, 1.7), (0, 0, 0), BONE, .25)
            for a, b in spots:
                lathe([(.17, 0), (0, 0)], (a * .42, .86, b * .42), IRON, 8, False)
            for a in (-.42, 0, .42):
                facing(lathe([(.17, 0), (0, 0)], (0, 0, 0), IRON, 8, False), (a, a, .86))


# ---------------------------------------------------------------- telescope
def telescope():
    navy = mat('navy', '#56707c', .4, 'plaster', 1, '#4a626d')
    hub = 66
    for i in range(3):
        a = math.radians(90 + i * 120)
        c, s = math.cos(a), math.sin(a)

        def on_leg(t, off=0.0):  # t from the hub down to the foot
            return (c * (2.4 + 15 * t) - s * off, hub - 2 - (hub - 2.6) * t, s * (2.4 + 15 * t) + c * off)
        for off in (-.95, .95):
            tube([on_leg(0, off), on_leg(.62, off)], .72, OAK)
        tube([on_leg(.4), on_leg(.97)], .8, WALNUT)
        tube([on_leg(.57), on_leg(.63)], 1.7, BRASS)
        tube([on_leg(.95), on_leg(1.02)], 1.05, BRASS)
        tube([on_leg(.5), (0, hub * .5, 0)], .35, BRASS)
    lathe([(0, 0), (4.6, 0), (4.9, .4), (4.6, .9), (0, .9)], (0, hub * .5 - .5, 0), WALNUT, 28)
    lathe([(0, 0), (3.4, 0), (3.8, 1), (3.8, 3), (2.4, 4.4), (1.8, 7), (0, 7)], (0, hub - 4, 0), BRASS, 28)
    with moved((0, hub + 6.4, 0), yaw=-.55, rz=.92):
        box((3.4, 6, 3.4), (0, -.5, 0), BRASS, .6)
        for s in (-1, 1):
            facing(lathe([(0, 0), (1.5, 0), (1.5, 1.2), (0, 1.3)], (0, 0, 0), WALNUT, 16), (0, -.5, s * 1.7), (1, 1, s))
        with moved((4.3, 0, 0)):  # the tube rides over the hub
            lathe([(0, -24), (3.4, -24), (3.4, 17), (3.7, 17.4), (3.7, 33), (3.3, 33), (3.3, 31)], (0, 0, 0), navy, 36)
            lathe([(3.4, 30.6), (0, 31.4)], (0, 0, 0), mat('lens', '#a9c7cf', .1), 28)
            for y, h in ((-24.6, 1.6), (-5, 1.4), (6, 1.4), (16.6, 1.6), (32, 1.6)):
                lathe([(3.3, 0), (3.95, .2), (3.95, h - .2), (3.3, h)], (0, y, 0), BRASS, 36)
            lathe([(0, 0), (1.5, 0), (1.5, 6), (2, 6.4), (2, 8), (0, 8)], (0, -32.4, 0), BRASS, 20)
            lathe([(0, 0), (1.6, 0), (1.7, 2.4), (1.3, 3.4), (0, 3.4)], (0, -35.2, 0), IRON, 20)
            for s in (-1, 1):
                facing(lathe([(0, 0), (1, 0), (1, 1.4), (0, 1.5)], (0, 0, 0), BRASS, 14), (0, -28, s * 1.6), (1, 1, s))
            with moved((4.6, -14, 1.2)):  # finder
                lathe([(0, 0), (.95, 0), (.95, 12), (1.25, 12.4), (1.25, 15), (0, 14.6)], (0, 0, 0), BRASS, 18)
                for y in (3, 10):
                    box((2.6, 1, .8), (-1.2, y, -.4), IRON, .15)


# ---------------------------------------------------------------- cloth
def kilim():
    """A flat woven rug: the pattern is made of knots, the ribs and tassels are real."""
    w, d = 90, 60  # knots of 1 cm
    x, z = np.meshgrid(np.arange(w) - w / 2 + .5, np.arange(d) - d / 2 + .5)
    cream, teal, sage, gold, deep, pale = range(6)
    a = np.full(x.shape, cream)
    period = 26
    q = abs((x + period / 2) % period - period / 2) + abs(z) * 1.05  # diamonds in a row
    for size, c in ((17, pale), (14.5, teal), (11.5, cream), (9.5, sage), (6.5, gold), (3.5, deep)):
        a[q < size] = c
    s = abs(x % period - period / 2) + abs(abs(z) - 17) * 1.3  # small ones between them
    for size, c in ((6, gold), (3.5, teal)):
        a[s < size] = c
    side, end = abs(z), abs(x)
    a[side > 21] = teal
    a[(side > 22) & (side - 22 > abs((x + 3) % 6 - 3) * 1.5)] = cream
    a[side > 27] = deep
    a[end > 38] = cream
    a[(end > 39) & (end < 42)] = teal
    a[(end > 39) & (end < 42) & ((z + 60).astype(int) % 4 < 2)] = gold
    a[end > 43] = sage
    rng = np.random.default_rng(4)
    rgb = np.array([Print.rgb(c) for c in ('#efe2c6', '#4f7f86', '#8f9f78', '#e0ad4e', '#34545c', '#cfd3b4')], np.float32)[a]
    rgb = rgb * (1 + rng.uniform(-.045, .045, (d, w, 1))) * (1 + rng.uniform(-.03, .03, (d, 1, 1)))
    picture = Print(w, d, '#ffffff', 10)
    big = np.repeat(np.repeat(rgb, 10, 0), 10, 1)
    ii, jj = np.meshgrid(np.arange(w * 10), np.arange(d * 10))
    picture.a = (big * (1 - .1 * ((ii + jj * (1 - 2 * (jj // 5 % 2))) % 5 < 2))[..., None]).astype(np.float32)  # threads
    n, ribs, per = (24, 30, 2) if BAKE else (90, 30, 6)

    def lie(px, pz):  # nothing woven by hand is quite straight
        return px + .5 * math.sin(pz * .3), pz + .6 * math.sin(px * .09)
    v = []
    for i in range(n + 1):
        px = (i / n - .5) * w
        for j in range(ribs * per + 1):
            pz = (j / (ribs * per) - .5) * d
            sx, sz = lie(px, pz)
            v.append(P(sx, 1.1 + .28 * abs(math.sin(j / per * math.pi)) + .05 * math.sin(px * .11 + 1), sz))
    mesh('kilim', v, grid_faces(n, ribs * per), printed('kilim', picture, 'xZ', .95), True)

    def edge(points, r, m):
        tube([(sx, .7, sz) for sx, sz in [lie(*p) for p in points]], r, m)
    for s in (-1, 1):  # bound edges, so it has a thickness
        edge([((i / 24 - .5) * w, s * d / 2) for i in range(25)], .75, flat('#34545c'))
        edge([(s * w / 2, (i / 16 - .5) * d) for i in range(17)], .7, IVORY)
        for i in range(24):  # tassels
            x0, z0 = lie(s * w / 2, (i + .5) / 24 * d - d / 2)
            box((1.3, 1.1, 1.1), (x0 + s * .8, .75, z0), IVORY, .3)
            for k in (-1, 0, 1):
                tube([(x0 + s, .75, z0), (x0 + s * 3.4, .45, z0 + k * .5 + R.uniform(-.2, .2)), (x0 + s * 5.4, .3, z0 + k * .85 + R.uniform(-.35, .35))], .26, IVORY)


def flag_cloth(i):
    c, ink = [('#c9705a', '#f3e2b8'), ('#efe2c6', '#8f9f78'), ('#5f8d94', '#efe2c6'), ('#e0ad4e', '#f8f0dc'), ('#8f9f78', '#efe2c6'), ('#e8b7a4', '#c9705a')][i]
    p = Print(8.6, 11, c, 18)
    if i % 3 == 0:
        for a in range(-3, 4):
            for b in range(-4, 5):
                p.oval(a * 1.9 + (b % 2) * .95, b * 1.3, .36, .36, ink)
    elif i % 3 == 1:
        for a in range(-5, 6):
            p.rect(a * 1.5, 0, .55, 14, ink)
    else:
        for a in range(-2, 3):
            for b in range(-3, 4):
                x, y = a * 2.4 + (b % 2) * 1.2, b * 1.8
                p.oval(x, y + .45, .26, .62, ink).oval(x - .42, y, .26, .57, ink, .9).oval(x + .42, y, .26, .57, ink, -.9)
    return printed('flag%d' % i, p, 'xy', .95)


def bunting():
    """Cloth flags on a cord between two little pegs. (0, 0) is its middle on the wall."""
    n, w = 11, 90

    def cord(t):  # two gentle swags
        return t * w, 7 - 4.4 * abs(math.sin(t * math.tau)), 1.6
    tube([cord(i / 24 - .5) for i in range(25)], .32, IVORY)
    a, b = (8, 6) if BAKE else (14, 12)
    for i in range(n):
        t = (i + .5) / n - .5
        (x, y, z), (x0, y0, _), (x1, y1, _) = cord(t), cord(t - .03), cord(t + .03)
        v = []
        for j in range(b + 1):
            q = j / b
            half = 3.55 * (1 - q) + .35
            for k in range(a + 1):
                s = k / a * 2 - 1
                v.append(P(s * half, 5.2 - q * 10.4, .35 * math.sin(s * 3 + i) * (.3 + q) + .8 * q * (1 - q) + .15))
        with moved((x, y - 5.2, z - .4), rz=math.atan2(y1 - y0, x1 - x0) * .8):
            mesh('flag', v, [f[::-1] for f in grid_faces(b, a)], flag_cloth(i % 6), True)['sharp'] = 1.6
            box((7.7, 1, .5), (0, 5, .2), IVORY, .15)
    for s in (-1, 1):
        x, y, _ = cord(s * .5)
        facing(lathe([(0, 0), (.6, 0), (.6, 1.6), (1.1, 2), (1.1, 2.6), (0, 2.9)], (0, 0, 0), BRASS, 16), (x, y, 0))
        for k in (-1, 1):  # the ends of the cord, tied in a bow
            tube([(x, y, 2), (x + k * 1.6, y + 1.1, 2.2), (x + k * 2.2, y - .3, 2.2), (x, y, 2.1)], .26, IVORY)
            tube([(x, y, 2), (x + k * .7, y - 2.4, 2.1), (x + k * 1.1, y - 4.4, 1.6)], .26, IVORY)


def make():
    for name, build in dict(bookshelf=bookshelf, records=records, floorlamp=floorlamp, guitar=guitar, telescope=telescope, cushion=cushion,
                            kilim=kilim, games=games, teaset=teaset, globe=globe, terrarium=terrarium, bunting=bunting).items():
        with group(name), moved(MORE[name]):
            build()
