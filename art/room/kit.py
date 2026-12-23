"""Materials, shapes and plants for the studio room.
Everything takes the app's coordinates: centimetres, y up, desk top at y = 0, back wall at z = -100."""
import bpy
import math
import random
import sys

import numpy as np
from mathutils import Matrix, Vector

R = random.Random(7)
BAKE = '--bake' in sys.argv  # lighter shapes, and materials that survive joining
_group = ['base']
FLOOR, BACK, LEFT, RIGHT, FRONT, TOP = -70, -100, -150, 118, 150, 170


class group:
    """Everything made inside `with group('rug'):` can be switched on and off in the app."""

    def __init__(self, name):
        self.name = name

    def __enter__(self):
        _group.append(self.name)

    def __exit__(self, *_):
        _group.pop()


def tag(o, by_vertex=False):
    """Notes the group, and whether light is stored per vertex (thin things) or in a picture (big surfaces)."""
    o['group'] = _group[-1]
    o['by_vertex'] = by_vertex
    return o


def P(x, y, z):
    """App centimetres to Blender metres."""
    return Vector((x / 100, -z / 100, y / 100))


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c] + [1]


# ---------------------------------------------------------------- materials
_mats = {}
_grain = {}


def mat(name, color, rough=.7, kind='plain', scale=1.0, color2=None, metal=0.0, emit=0.0, vary=0.0, translucent=0.0, axis=0, spots=()):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = 0 if BAKE else metal
    b.inputs['Base Color'].default_value = srgb(color)

    def noise(sc, detail=4, vec=None, dist=0.0):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = sc
        n.inputs['Detail'].default_value = detail
        n.inputs['Distortion'].default_value = dist
        if vec:
            L.new(vec, n.inputs['Vector'])
        return n

    def ramp(fac, a, c, p0=.3, p1=.7):
        r = N.new('ShaderNodeValToRGB')
        e = r.color_ramp.elements
        e[0].color, e[1].color = srgb(a), srgb(c)
        e[0].position, e[1].position = p0, p1
        L.new(fac, r.inputs['Fac'])
        return r

    def bump(h, strength, dist=.002):
        if BAKE:
            return
        u = N.new('ShaderNodeBump')
        u.inputs['Strength'].default_value = strength
        u.inputs['Distance'].default_value = dist
        L.new(h, u.inputs['Height'])
        L.new(u.outputs['Normal'], b.inputs['Normal'])

    def attribute(name, output):
        a = N.new('ShaderNodeAttribute')
        a.attribute_name = name
        return a.outputs[output]

    def own_random():
        return attribute('rnd', 'Fac') if BAKE else N.new('ShaderNodeObjectInfo').outputs['Random']

    tc = attribute('opos', 'Vector') if BAKE else N.new('ShaderNodeTexCoord').outputs['Object']
    out = None
    if kind == 'wood':
        mp = N.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = [(1.4 if i == axis else 22) * scale for i in range(3)]
        L.new(tc, mp.inputs['Vector'])
        mul = N.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        mul.inputs[1].default_value = 50
        L.new(own_random(), mul.inputs[0])
        cx = N.new('ShaderNodeCombineXYZ')
        for i in range(3):
            L.new(mul.outputs[0], cx.inputs[i])
        add = N.new('ShaderNodeVectorMath')
        L.new(mp.outputs[0], add.inputs[0])
        L.new(cx.outputs[0], add.inputs[1])
        n = noise(1.6, 8, add.outputs[0], 1.2)
        out = ramp(n.outputs[0], color2 or color, color, .32, .62).outputs[0]
        bump(n.outputs[0], .25)
    elif kind == 'plaster':
        n = noise(3.2, 8, tc)
        f = noise(60, 4, tc)
        out = ramp(n.outputs[0], color2 or color, color).outputs[0]
        bump(f.outputs[0], .18, .003)
    elif kind == 'fabric':
        waves = []
        for d in ('X', 'Z'):
            w = N.new('ShaderNodeTexWave')
            w.inputs['Scale'].default_value = 90 * scale
            w.bands_direction = d
            L.new(tc, w.inputs['Vector'])
            waves.append(w)
        mx = N.new('ShaderNodeMath')
        mx.operation = 'MAXIMUM'
        L.new(waves[0].outputs[1], mx.inputs[0])
        L.new(waves[1].outputs[1], mx.inputs[1])
        out = ramp(noise(9, 5, tc).outputs[0], color2 or color, color).outputs[0]
        bump(mx.outputs[0], .3)
        b.inputs['Sheen Weight'].default_value = .4
    elif kind == 'leaf':
        out = ramp(noise(14, 3, tc).outputs[0], color2 or color, color).outputs[0]
    elif kind == 'fur':
        w = N.new('ShaderNodeTexWave')
        w.inputs['Scale'].default_value = 7 * scale
        w.inputs['Distortion'].default_value = 1.1  # soft, nearly even stripes across the back
        w.inputs['Detail Scale'].default_value = 1.2
        L.new(tc, w.inputs['Vector'])
        out = ramp(w.outputs[1], color2 or color, color, .2, .38).outputs[0]
    elif kind == 'patches':  # each spot: ((x, y, z), radius) in cm round the thing's own middle, colour
        wobble = noise(16, 2, tc)
        for (at, r), c in spots:
            far = N.new('ShaderNodeVectorMath')
            far.operation = 'DISTANCE'
            L.new(tc, far.inputs[0])
            far.inputs[1].default_value = P(*at)
            edge = N.new('ShaderNodeMath')
            edge.operation = 'MULTIPLY_ADD'
            L.new(wobble.outputs[0], edge.inputs[0])
            edge.inputs[1].default_value = .05
            L.new(far.outputs['Value'], edge.inputs[2])
            inside = N.new('ShaderNodeMapRange')
            inside.interpolation_type = 'SMOOTHSTEP'
            inside.inputs['From Min'].default_value, inside.inputs['From Max'].default_value = r / 100 + .021, r / 100 + .029
            inside.inputs['To Min'].default_value, inside.inputs['To Max'].default_value = 1, 0
            L.new(edge.outputs[0], inside.inputs[0])
            mx = N.new('ShaderNodeMix')
            mx.data_type = 'RGBA'
            L.new(inside.outputs[0], mx.inputs[0])
            a, b_ = [i for i in mx.inputs if i.type == 'RGBA']
            a.default_value, b_.default_value = srgb(color), srgb(c)
            if out:
                L.new(out, a)
            out = next(o for o in mx.outputs if o.type == 'RGBA')
    elif kind == 'glaze':
        out = ramp(noise(26, 6, tc).outputs[0], color2 or color, color, .35, .5).outputs[0]
    if out:
        if vary:
            hs = N.new('ShaderNodeHueSaturation')
            mr = N.new('ShaderNodeMapRange')
            mr.inputs['To Min'].default_value = 1 - vary
            mr.inputs['To Max'].default_value = 1 + vary
            L.new(own_random(), mr.inputs[0])
            L.new(mr.outputs[0], hs.inputs['Value'])
            L.new(out, hs.inputs['Color'])
            out = hs.outputs[0]
        L.new(out, b.inputs['Base Color'])
    if emit:
        b.inputs['Emission Color'].default_value = srgb(color)
        b.inputs['Emission Strength'].default_value = emit
    if translucent:
        t = N.new('ShaderNodeBsdfTranslucent')
        t.inputs['Color'].default_value = srgb(color)
        if out:
            L.new(out, t.inputs['Color'])
        mix = N.new('ShaderNodeMixShader')
        mix.inputs[0].default_value = translucent
        o = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
        L.new(b.outputs[0], mix.inputs[1])
        L.new(t.outputs[0], mix.inputs[2])
        L.new(mix.outputs[0], o.inputs['Surface'])
    _mats[name] = m
    if kind == 'wood' and axis == 0:  # the same wood with its grain along the other two axes
        _grain[m] = [m] + [mat(name + a, color, rough, kind, scale, color2, metal, emit, vary, translucent, i) for i, a in ((1, 'y'), (2, 'z'))]
    return m


class Print:
    """A flat picture drawn in code: size in cm, dots per cm. The middle is (0, 0), y up."""

    def __init__(self, w, h, color, dots=12):
        self.w, self.h = w, h
        nx, ny = int(w * dots), int(h * dots)
        self.x, self.y = np.meshgrid((np.arange(nx) + .5) / nx * w - w / 2, (np.arange(ny) + .5) / ny * h - h / 2)
        self.soft = .6 / dots
        self.a = np.empty((ny, nx, 3), np.float32)
        self.a[:] = self.rgb(color)

    @staticmethod
    def rgb(h):
        return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]

    def cover(self, inside, color):
        """`inside` is a distance in cm to the edge, positive inside."""
        k = np.clip(inside / self.soft * .5 + .5, 0, 1)[..., None]
        self.a = self.a * (1 - k) + np.array(self.rgb(color), np.float32) * k
        return self

    def oval(self, x, y, a, b, color, turn=0.0):
        c, s = math.cos(turn), math.sin(turn)
        dx, dy = self.x - x, self.y - y
        q = np.hypot((dx * c + dy * s) / a, (dy * c - dx * s) / b)
        return self.cover((1 - q) * min(a, b), color)

    def ring(self, x, y, r, w, color):
        return self.cover(w / 2 - abs(np.hypot(self.x - x, self.y - y) - r), color)

    def rect(self, x, y, w, h, color, turn=0.0):
        c, s = math.cos(turn), math.sin(turn)
        dx, dy = self.x - x, self.y - y
        return self.cover(np.minimum(w / 2 - abs(dx * c + dy * s), h / 2 - abs(dy * c - dx * s)), color)

    def poly(self, points, color):
        inside = np.zeros(self.x.shape, bool)
        far = np.full(self.x.shape, 1e9)
        for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]):
            if y0 != y1:
                inside ^= ((y0 > self.y) != (y1 > self.y)) & (self.x < (x1 - x0) * (self.y - y0) / (y1 - y0) + x0)
            t = np.clip(((self.x - x0) * (x1 - x0) + (self.y - y0) * (y1 - y0)) / max((x1 - x0) ** 2 + (y1 - y0) ** 2, 1e-9), 0, 1)
            far = np.minimum(far, np.hypot(self.x - x0 - t * (x1 - x0), self.y - y0 - t * (y1 - y0)))
        return self.cover(np.where(inside, far, -far), color)


def printed(name, picture, axes='xy', rough=.8):
    """A material that shows a Print on a thing round its own middle. `axes` are the app axes the picture runs along, or 'globe'."""
    if name in _mats:
        return _mats[name]
    m = mat(name, '#ffffff', rough)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    h, w = picture.a.shape[:2]
    im = bpy.data.images.new(name, w, h)
    im.pixels.foreach_set(np.dstack([picture.a, np.ones((h, w))]).astype(np.float32).ravel())
    im.pack()
    t = N.new('ShaderNodeTexImage')
    t.image, t.extension = im, 'EXTEND'
    if BAKE:
        src = N.new('ShaderNodeAttribute')
        src.attribute_name = 'opos'
        src = src.outputs['Vector']
    else:
        src = N.new('ShaderNodeTexCoord').outputs['Object']
    parts = N.new('ShaderNodeSeparateXYZ')

    def maths(op, *args):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate(args):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]
    if axes == 'globe':  # longitude and latitude
        unit = N.new('ShaderNodeVectorMath')
        unit.operation = 'NORMALIZE'
        L.new(src, unit.inputs[0])
        L.new(unit.outputs[0], parts.inputs[0])
        uv = [maths('MULTIPLY_ADD', maths('ARCTAN2', parts.outputs[1], parts.outputs[0]), 1 / math.tau, .5),
              maths('MULTIPLY_ADD', maths('ARCSINE', parts.outputs[2]), 1 / math.pi, .5)]
    else:
        L.new(src, parts.inputs[0])
        index = {'x': (0, 1), 'y': (2, 1), 'z': (1, -1)}
        uv = [maths('MULTIPLY_ADD', parts.outputs[index[a][0]], index[a][1] * 100 / size, .5) for a, size in zip(axes.lower(), (picture.w, picture.h))]
        if axes[1] == 'Z':  # seen from above, the top of the picture points away
            uv[1] = maths('SUBTRACT', 1, uv[1])
    both = N.new('ShaderNodeCombineXYZ')
    L.new(uv[0], both.inputs[0])
    L.new(uv[1], both.inputs[1])
    L.new(both.outputs[0], t.inputs['Vector'])
    L.new(t.outputs[0], b.inputs['Base Color'])
    return m


def got(name):
    """A material that was made before."""
    return _mats[name]


def grain(m, axis):
    return _grain[m][axis] if m in _grain else m


# ---------------------------------------------------------------- shapes
def link(o, m=None, smooth=False):
    bpy.context.scene.collection.objects.link(tag(o))
    if m:
        o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def mesh(name, verts, faces, m, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    return link(bpy.data.objects.new(name, me), m, smooth)


def grid_faces(n, k):
    """Quads for an (n + 1) by (k + 1) grid of vertices."""
    return [(i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j) for i in range(n) for j in range(k)]


def box(size, at, m, bev=.5, rot=(0, 0, 0)):
    """Rounded box. size, at and rot (radians) are in app axes x, y, z."""
    x, y, z = [s / 200 for s in size]
    v = [(sx * x, sz * z, sy * y) for sx in (-1, 1) for sz in (-1, 1) for sy in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    longest = max(range(3), key=lambda i: size[i])
    o = mesh('box', v, f, grain(m, (0, 2, 1)[longest]), bool(bev))
    o.location = P(*at)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    if bev:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = min(bev, min(size) * .45) / 100
        b.segments = 1 if BAKE else 3
        o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def lathe(profile, at, m, seg=40, smooth=True):
    """Spins [(radius, height)] in cm, listed bottom to top, round the vertical."""
    n = len(profile)
    if BAKE:
        seg = max(10, seg // 2)
    v = [(r / 100 * math.cos(i / seg * math.tau), r / 100 * math.sin(i / seg * math.tau), h / 100) for i in range(seg) for r, h in profile]
    f = [(i * n + j, (i + 1) % seg * n + j, (i + 1) % seg * n + j + 1, i * n + j + 1) for i in range(seg) for j in range(n - 1)]
    o = mesh('lathe', v, f, grain(m, 2), smooth)
    o.location = P(*at)
    return o


def facing(o, at, scale=(1, 1, 1)):
    """Turns a lathe so its top points at the viewer (app +z)."""
    o.matrix_world = Matrix.Translation(P(*at)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((*scale, 1))
    return o


def tube(points, radius, m, cyclic=False, res=6, taper=1.0):
    """`taper` is how thick the far end is, compared with the start."""
    c = bpy.data.curves.new('tube', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = radius / 100
    c.bevel_resolution = 3 if not BAKE else 1 if radius > .8 else 0
    c.resolution_u = res if not BAKE else 1 if len(points) > 9 else 2 if radius < .5 else 3
    c.use_fill_caps = True
    s = c.splines.new('NURBS' if len(points) > 2 else 'POLY')
    s.points.add(len(points) - 1)
    for i, (q, p) in enumerate(zip(s.points, points)):
        q.co = (*P(*p), 1)
        q.radius = 1 + (taper - 1) * i / (len(points) - 1)
    s.use_cyclic_u = cyclic
    if len(points) > 2:
        s.order_u = 3
        s.use_endpoint_u = not cyclic
    return tag(link(bpy.data.objects.new('tube', c), m), True)


class moved:
    """Everything made inside `with moved(...)` is made round (0, 0, 0), then turned (radians, app axes) and put at `at`."""

    def __init__(self, at=(0, 0, 0), yaw=0.0, rx=0.0, rz=0.0):
        self.matrix = Matrix.Translation(P(*at)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(-rz, 4, 'Y')

    def __enter__(self):
        self.before = set(bpy.context.scene.objects)

    def __exit__(self, *_):
        for o in set(bpy.context.scene.objects) - self.before:
            o.matrix_basis = self.matrix @ o.matrix_basis


def through(points, steps):
    """A smooth line through the points (2D or 3D)."""
    pts = [np.array(p, float) for p in points]
    out = []
    for k in range(len(pts) - 1):
        a, b, c, d = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
        for i in range(steps):
            s = i / steps
            out.append(tuple(.5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (3 * b - a - 3 * c + d) * s ** 3)))
    return out + [tuple(pts[-1])]


def slab(outline, depth, m, bev=.3, z=0.0):
    """A flat shape [(x, y)] standing up, `depth` thick, its back at `z`."""
    n = len(outline)
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
    pts = outline if area > 0 else outline[::-1]
    v = [P(x, y, z + d) for d in (0, depth) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh('slab', v, f, grain(m, 2), True)
    if bev:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bev / 100, 1 if BAKE else 3, 'ANGLE', .9
    o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def pillow(size, at, m, rot=(0, 0, 0)):
    w, h, d = size
    n = 10 if BAKE else 18
    v, f = [], []
    for s, side in enumerate((1, -1)):
        for i in range(n + 1):
            for j in range(n + 1):
                u, t = i / n * 2 - 1, j / n * 2 - 1
                puff = max(0, (1 - u ** 4) * (1 - t ** 4)) ** .5
                pu = 1 - .07 * (1 - t * t) * u ** 6  # sides pull in between the corners
                pt = 1 - .07 * (1 - u * u) * t ** 6
                v.append((u * w / 200 * pu, side * d / 200 * puff, t * h / 200 * pt))
        base = s * (n + 1) ** 2
        f += [tuple(base + q for q in (quad[::-1] if s else quad)) for quad in grid_faces(n, n)]
    o = mesh('pillow', v, f, m, True)
    o.location = P(*at)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    o.modifiers.new('w', 'WELD').merge_threshold = .0008
    return o


# ---------------------------------------------------------------- plants
def leafmesh(name, length, width, m, bend=.35, fold=.18, splits=0, heart=False, tip=1.6):
    """One leaf along +x, stored once and used many times."""
    n, k = 22, 8
    if BAKE:
        n, k = (18, 2) if splits else (6, 1) if length > 10 else (3, 1)
    v = []
    for i in range(n + 1):
        t = i / n
        w = max(0, math.sin(math.pi * t ** (.62 if heart else .85))) ** (.75 if heart else 1) * (1 - .25 * t ** tip)
        for j in range(-k, k + 1):
            s = j / k
            ww = w
            if splits and abs(s) > .3 and .18 < t < .92 and abs(math.sin(t * math.pi * splits)) < .34:
                ww = w * (1 - .62 * (abs(s) - .3) / .7)
            x = t * length - (abs(s) * w * length * .16 if heart else 0)
            y = s * ww * width / 2
            z = -bend * length * t * t + fold * abs(y) + .02 * length * math.sin(t * 9) * abs(s)
            v.append((x / 100, y / 100, z / 100))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], grid_faces(n, 2 * k))
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    return me


def leaf(me, at, yaw, pitch, scale=1.0, roll=0.0):
    o = tag(bpy.data.objects.new(me.name, me), True)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = (Matrix.Translation(P(*at)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-pitch, 4, 'Y')
                      @ Matrix.Rotation(roll, 4, 'X') @ Matrix.Scale(scale, 4))
    return o


def round_points(x, z, radius, i):
    """The i-th spot of an even spiral round (x, z), and its direction."""
    a = i * 2.4
    return x + math.cos(a) * radius, z - math.sin(a) * radius, a


def pot(at, r, h, m, soil, style='taper'):
    x, y, z = at
    lathe({
        'taper': [(0, 0), (r * .72, 0), (r * .95, h * .82), (r * 1.08, h * .83), (r * 1.08, h), (r * .92, h), (r * .88, h * .84), (0, h * .84)],
        'round': [(0, 0), (r * .6, 0), (r * .84, h * .12), (r * 1.02, h * .4), (r * 1.02, h * .62), (r * .84, h), (r * .74, h), (r * .8, h * .85), (0, h * .85)],
        'cyl': [(0, 0), (r * .95, 0), (r, h * .04), (r, h), (r * .9, h), (r * .9, h * .86), (0, h * .86)],
    }[style], at, m)
    lathe([(r * .86, h * .87), (0, h * .89)], at, soil, smooth=False)
    return (x, y + h * .87, z)


def monstera(at, me, stem, n=13, size=1.0):
    x, y, z = at
    for i in range(n):
        t = i / n
        reach = (12 + 34 * (1 - t) ** .8) * size
        ex, ez, a = round_points(x, z, reach, i)
        e = (ex, y + (28 + 78 * t) * size, ez)
        tube([at, (x + (ex - x) * .25, y + (e[1] - y) * .65, z + (ez - z) * .25), e], .7 * size, stem)
        leaf(me, e, a, R.uniform(-.35, .15), size * R.uniform(.85, 1.2), R.uniform(-.25, .25))


def tree(at, h, me, bark, n=34, trunk=1.5):
    x, y, z = at
    bend = R.uniform(-5, 5)
    tube([at, (x + bend, y + h * .4, z + 2), (x - bend * .3, y + h * .75, z), (x, y + h, z)], trunk, bark)
    for i in range(n):
        lx, lz, a = round_points(x, z, R.uniform(2, 8), i)
        leaf(me, (lx, y + h * (.42 + .6 * i / n) + R.uniform(-3, 3), lz), a, R.uniform(.05, .8), R.uniform(.75, 1.15), R.uniform(-.3, .3))


def vine(points, me, stem, step=4.6):
    tube(points, .28, stem)
    pts = [Vector(p) for p in points]
    for a, b in zip(pts, pts[1:]):
        n = max(1, int((b - a).length / step))
        for i in range(n):
            leaf(me, a.lerp(b, (i + R.random() * .6) / n), R.uniform(0, math.tau), R.uniform(-1.1, .2), R.uniform(.65, 1.15), R.uniform(-.5, .5))


def bush(at, me, n, r, up, scale=1.0):
    x, y, z = at
    for i in range(n):
        q = (i + .5) / n
        lx, lz, a = round_points(x, z, r * q ** .5 * .55, i)
        leaf(me, (lx, y + up * (1 - q) * R.uniform(.6, 1.1), lz), a, R.uniform(0, 1.1) * (1.1 - q), scale * R.uniform(.7, 1.2), R.uniform(-.3, .3))


def fern(at, me, stem, n=22, length=26):
    x, y, z = at
    for i in range(n):
        a = i * 2.4
        l = length * R.uniform(.7, 1.1)
        rise = R.uniform(.35, 1.0)
        pts = [(x + math.cos(a) * l * t, max(y + l * (rise * t - t * t * 1.05), FLOOR + 1), z - math.sin(a) * l * t) for t in [q / 7 for q in range(8)]]
        tube(pts, .16, stem, res=3)
        for q, p in enumerate(pts[1:], 1):
            for s in (-1, 1):
                leaf(me, p, a + s * 1.15, -.15, 1.25 * (1.1 - q / 9))


def snake(at, me, n=11, s=1.0):
    x, y, z = at
    for i in range(n):
        lx, lz, a = round_points(x, z, (1.5 + i * .45) * s, i)
        leaf(me, (lx, y, lz), a, math.pi / 2 - R.uniform(.03, .28), s * R.uniform(.6, 1.05), R.uniform(-1, 1))
