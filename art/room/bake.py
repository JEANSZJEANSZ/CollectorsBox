"""Turns the studio into something a phone can draw: a few joined meshes with their colour and light stored.

Big surfaces keep colour and light in pictures (atlas a: walls, floor, desk; atlas b: everything else;
atlas c: the pieces from more.py, so that these take no sharpness from the others).
Thin things (leaves, stems, rattan, bricks) keep them per vertex. Light is stored apart from colour,
once per time of day, so the app can recolour things and blend between times."""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix

SIZE = {'a': (4096, 3072), 'b': (2048, 2048), 'c': (2048, 1536)}  # colour, light
# Where the app's camera can be (app cm). Faces that turn away from all of these are never seen.
CAMERAS = [(430, 330, 610), (900, 640, 1250), (60, 330, 900), (1100, 500, 300), (0, 190, 150), (-60, 260, 260), (60, 260, 260), (0, 400, 400)]
# Pieces that move and turn can be seen from any side.
ALL_ROUND = [(1500 * math.cos(a / 12 * math.tau), up, 1500 * math.sin(a / 12 * math.tau)) for a in range(12) for up in (150, 700, 1600)]
TOGETHER = ('chair', 'cat')
SHADOW = 160  # pixels across one soft shadow
SEE_THROUGH = ('linen', 'shade', 'leaf', 'pink', 'glass', 'juicy')
TINTS = {'oak': 'wood', 'wall': 'wall', 'wall2': 'side', 'shade': 'shade', 'bulb': 'bulb', 'fairy': 'fairy', 'glass': 'glass'}


def tint_of(material):
    name = material.name
    if name[:-1] in TINTS and name[-1] in 'yz':
        name = name[:-1]
    return TINTS.get(name, '')


class Joined:
    """Objects merged into one mesh, remembering where each part came from."""

    def __init__(self, name, objects, by_vertex, atlas, scene, turns=False):
        self.name, self.by_vertex, self.atlas = name, by_vertex, atlas
        graph = bpy.context.evaluated_depsgraph_get()
        co, opos, rnd, normal, loop_vert, poly_len, poly_mat, smooth, weight = [], [], [], [], [], [], [], [], []
        self.materials = []
        verts = 0
        cams = np.array([(x / 100, -z / 100, y / 100) for x, y, z in CAMERAS + (ALL_ROUND if turns else [])])
        for k, o in enumerate(objects):
            ev = o.evaluated_get(graph)
            me = ev.to_mesh()
            nv, nl, np_ = len(me.vertices), len(me.loops), len(me.polygons)
            if not np_:
                continue
            get = lambda seq, key, n, kind=np.float32: (lambda a: (seq.foreach_get(key, a), a)[1])(np.empty(n, kind))
            local = get(me.vertices, 'co', nv * 3).reshape(-1, 3)
            M = np.array(o.matrix_world)
            world = local @ M[:3, :3].T + M[:3, 3]
            n = get(me.corner_normals, 'vector', nl * 3).reshape(-1, 3) @ np.linalg.inv(M[:3, :3])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            face_normal = get(me.polygons, 'normal', np_ * 3).reshape(-1, 3) @ np.linalg.inv(M[:3, :3])
            center = get(me.polygons, 'center', np_ * 3).reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            seen = (np.einsum('cfk,fk->cf', cams[:, None] - center[None], face_normal) > 0).any(0)
            slots = [s.material for s in o.material_slots]
            for m in slots:
                if m not in self.materials:
                    self.materials.append(m)
            index = np.array([self.materials.index(m) for m in slots])[get(me.polygons, 'material_index', np_, np.int32)]
            if slots[0].name.startswith(SEE_THROUGH):
                seen[:] = True
            if 'covered' in o.keys():  # something always lies on top
                hidden = face_normal[:, 2] > .5 * np.linalg.norm(face_normal, axis=1)
            else:
                hidden = np.zeros(np_, bool)
            size = max(o.dimensions)
            on_desk = atlas == 'a' and abs(world[:, 2]).max() < .2 and size > .4
            w = np.where(seen, 2.3 if on_desk else 1.7 if size < .25 and atlas in ('b', 'c') else 1.0, 0.0)
            w = w * o.get('sharp', 1)
            w = np.where(hidden & seen, .15, w)  # only glimpsed between loose boards
            co.append(world); opos.append(local); rnd.append(np.full(nv, (k * .61803) % 1)); normal.append(n)
            loop_vert.append(get(me.loops, 'vertex_index', nl, np.int32) + verts)
            poly_len.append(get(me.polygons, 'loop_total', np_, np.int32))
            poly_mat.append(index); smooth.append(get(me.polygons, 'use_smooth', np_, bool)); weight.append(w)
            verts += nv
            ev.to_mesh_clear()
        cat = np.concatenate
        self.weight = cat(weight)
        lens = cat(poly_len)
        starts = np.concatenate([[0], np.cumsum(lens)[:-1]])
        me = bpy.data.meshes.new(name)
        me.vertices.add(verts)
        me.vertices.foreach_set('co', cat(co).astype(np.float32).ravel())
        me.loops.add(int(lens.sum()))
        me.loops.foreach_set('vertex_index', cat(loop_vert))
        me.polygons.add(len(lens))
        me.polygons.foreach_set('loop_start', starts.astype(np.int32))
        for m in self.materials:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', cat(poly_mat).astype(np.int32))
        me.polygons.foreach_set('use_smooth', np.ones(len(lens), bool))
        me.update(calc_edges=True)
        me.normals_split_custom_set(cat(normal).tolist())
        a = me.attributes.new('opos', 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', cat(opos).astype(np.float32).ravel())
        a = me.attributes.new('rnd', 'FLOAT', 'POINT')
        a.data.foreach_set('value', cat(rnd).astype(np.float32))
        self.object = bpy.data.objects.new(name, me)
        scene.collection.objects.link(self.object)
        if not by_vertex:
            me.uv_layers.new(name='bake')

    def corners(self, name):
        me = self.object.data
        if self.by_vertex:
            a = np.empty(len(me.vertices) * 4, np.float32)
            me.color_attributes[name].data.foreach_get('color', a)
            return a.reshape(-1, 4)[:, :3]


def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def unwrap(parts):
    select([p.object for p in parts])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for p in parts:  # sharper where it matters, almost nothing where it is never seen
        me = p.object.data
        lens = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('loop_total', lens)
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers['bake'].uv.foreach_get('vector', uv)
        uv = uv.reshape(-1, 2) * np.repeat(p.weight, lens)[:, None]
        me.uv_layers['bake'].uv.foreach_set('vector', uv.astype(np.float32).ravel())
        me.polygons.foreach_set('select', p.weight > 0)
    select([p.object for p in parts])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_mode(type='FACE')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0022 if parts[0].atlas == 'c' else .0012)
    bpy.ops.object.mode_set(mode='OBJECT')


def aim_materials(parts, image):
    """Cycles bakes into the active image node of every material."""
    for m in {m for p in parts for m in p.materials}:
        nodes = m.node_tree.nodes
        node = nodes.get('bake target') or nodes.new('ShaderNodeTexImage')
        node.name = 'bake target'
        node.image = image
        for n in nodes:
            n.select = False
        node.select = True
        nodes.active = node


def bake(part, what, scene, samples):
    """what: 'color', or a time of day whose lights are already set."""
    scene.cycles.samples = 8 if what.startswith('color') else samples
    kinds = {'COLOR'} if what.startswith('color') else {'DIRECT', 'INDIRECT'}
    select([part.object])
    me = part.object.data
    if part.by_vertex:
        a = me.color_attributes.get(what) or me.color_attributes.new(what, 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = a
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=kinds, target='VERTEX_COLORS')
    else:
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=kinds, target='IMAGE_TEXTURES', margin=6, use_clear=False)


def fill(image, least=0.0):
    """Points inside something else come out black, and so does the empty space between the parts. Both would show as dark
    lines along edges, so they take the colour of what is nearest. `least` is the darkest real light, compared with the middle."""
    w, h = image.size
    a = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    bright = a[..., :3].max(-1)
    good = (bright > max(1e-5, least * np.median(bright[bright > 1e-5]))).astype(np.float32)[..., None]
    steps = [(a[..., :3] * good, good)]
    while min(steps[-1][0].shape[:2]) % 2 == 0:
        steps.append(tuple(x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).sum((1, 3)) for x in steps[-1]))
    c, n = steps[-1]
    full = c / np.maximum(n, 1e-6)
    for c, n in steps[-2::-1]:
        full = full.repeat(2, 0).repeat(2, 1)
        for axis in (0, 1):  # soft steps, which also pack smaller
            full = (np.roll(full, 1, axis) + 2 * full + np.roll(full, -1, axis)) / 4
        full = np.where(n > 0, c / np.maximum(n, 1e-6), full)
    a[..., :3] = full
    image.pixels.foreach_set(a.ravel())
    image.update()


def fill_vertices(part, what, least=.04):
    """The same for light stored per vertex."""
    me = part.object.data
    light = me.color_attributes[what].data
    a = np.empty(len(me.vertices) * 4, np.float32)
    light.foreach_get('color', a)
    a = a.reshape(-1, 4)
    bright = a[:, :3].max(1)
    good = bright > max(1e-5, least * np.median(bright))
    edges = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', edges)
    ends = np.concatenate([edges.reshape(-1, 2), edges.reshape(-1, 2)[:, ::-1]])
    for _ in range(12):
        near = ends[good[ends[:, 1]] & ~good[ends[:, 0]]]
        if not len(near):
            break
        total, n = np.zeros((len(a), 3)), np.zeros(len(a))
        np.add.at(total, near[:, 0], a[near[:, 1], :3])
        np.add.at(n, near[:, 0], 1)
        a[n > 0, :3] = total[n > 0] / n[n > 0, None]
        good |= n > 0
    light.foreach_set('color', a.ravel())


def denoise(image, scene, folder):
    """Runs a light picture through Open Image Denoise, using the compositor."""
    s = bpy.data.scenes.new('denoise')
    tree = bpy.data.node_groups.new('denoise', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    src, dn, dst = [tree.nodes.new(k) for k in ('CompositorNodeImage', 'CompositorNodeDenoise', 'NodeGroupOutput')]
    src.image = image
    tree.links.new(src.outputs[0], dn.inputs[0])
    tree.links.new(dn.outputs[0], dst.inputs[0])
    s.compositing_node_group = tree
    s.camera = scene.camera
    s.render.use_compositing = True
    s.render.resolution_x, s.render.resolution_y = image.size
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_depth = '16'
    s.render.filepath = os.path.join(folder, image.name + '.exr')
    bpy.ops.render.render(write_still=True, scene=s.name)
    clean = bpy.data.images.load(s.render.filepath)
    clean.colorspace_settings.name = 'Non-Color'
    bpy.data.scenes.remove(s)
    return clean


def soft_shadow(scene, parts, at, samples):
    """How much one piece darkens what it stands on or hangs from the wall by: (picture, width in cm).
    It has no direction, so it stays right wherever the piece goes and however it is turned."""
    x, y, z = at
    on_wall = z <= -100
    co = np.concatenate([np.array([v.co for v in p.object.data.vertices]) for p in parts])[:, [0, 2, 1]] * (100, 100, -100) - at
    near = co[co[:, 1] < 70] if not on_wall else co
    reach = np.abs(near[:, [0, 1 if on_wall else 2]]).max()
    half = float(min(reach, 60) + 14)
    v = [(-half, -half), (half, -half), (half, half), (-half, half)]
    if on_wall:
        corners = [(x + a, y + b, z + .05) for a, b in v]
    else:
        corners = [(x + a, y + .05, z - b) for a, b in v]
    me = bpy.data.meshes.new('catch')
    me.from_pydata([(a / 100, -c / 100, b / 100) for a, b, c in corners], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='bake')
    uv.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    m = bpy.data.materials.new('catch')
    m.use_nodes = True
    me.materials.append(m)
    o = bpy.data.objects.new('catch', me)
    scene.collection.objects.link(o)
    image = bpy.data.images.new('catch', SHADOW, SHADOW, float_buffer=True, is_data=True)
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    m.node_tree.nodes.active = node
    for other in scene.objects:
        other.hide_render = other is not o and other not in [p.object for p in parts]
    scene.cycles.samples = samples
    select([o])
    bpy.ops.object.bake(type='AO', target='IMAGE_TEXTURES', margin=0)
    a = np.empty(SHADOW * SHADOW * 4, np.float32)
    image.pixels.foreach_get(a)
    bpy.data.objects.remove(o)
    return a.reshape(SHADOW, SHADOW, 4)[::-1, :, 0].copy(), half * 2


def away_from_walls(parts):
    """Metres to move a piece along x and z so that no part of it is inside a wall or the desk."""
    co = np.concatenate([np.array([v.co for v in p.object.data.vertices]) for p in parts]) * (100, -100, 100)
    (left, back, _), (right, _, _) = co.min(0), co.max(0)
    x, z = max(0, -148 - left), max(0, -99.8 - back)
    if x > 25 or z > 25:  # too big for its corner: light it out on the open floor
        x, z = -148 - left, 38 - back
    if x or z:
        print('moved for its light', parts[0].group, round(x), round(z), flush=True)
    return x / 100, z / 100


def run(scene, times, set_time, out, samples, pieces, added, coats):
    os.makedirs(out, exist_ok=True)
    bpy.context.view_layer.update()
    made = [o for o in scene.objects if 'group' in o.keys()]
    live = [o for o in made if o.type == 'MESH' and o.active_material.name.startswith('box') or not o.visible_camera]
    groups = {}
    for o in made:
        if o in live:
            continue
        groups.setdefault((o['group'], bool(o['by_vertex'])), []).append(o)
    parts = []
    big = ('floorwood', 'oak', 'wall', 'paint', 'darkwood')
    for (g, by_vertex), objects in groups.items():
        if g == 'base' and not by_vertex:
            a = [o for o in objects if o.name.startswith('box') and o.active_material.name.startswith(big)]
            parts.append(Joined('base-a', a, False, 'a', scene))
            objects = [o for o in objects if o not in a]
            parts.append(Joined('base-b', objects, False, 'b', scene))
        else:
            parts.append(Joined(f'{g}-{"v" if by_vertex else "b"}', objects, by_vertex, None if by_vertex else 'c' if g in added else 'b', scene, g in pieces or g == 'cat'))
        parts[-1].group = g
        if g == 'base':
            for p in parts:
                p.group = getattr(p, 'group', 'base')
    for objects in groups.values():
        for o in objects:
            bpy.data.objects.remove(o)
    for atlas in 'abc':
        unwrap([p for p in parts if p.atlas == atlas])
    print('unwrapped', [(p.name, len(p.object.data.polygons)) for p in parts], flush=True)

    base = [p for p in parts if p.group == 'base']
    extras = [p for p in parts if p.group != 'base']

    def show(*names):
        for p in extras:
            p.object.hide_render = p.group not in names
    pictures = {}
    for what in ['color', *times]:
        for atlas in 'abc':
            s = SIZE[atlas][0 if what == 'color' else 1]
            pictures[atlas, what] = bpy.data.images.new(f'{atlas}-{what}', s, s, float_buffer=True, is_data=True)
    for what in ['color', *times]:
        if what != 'color':
            set_time(what)

        def go(todo):
            for p in todo:
                if p.atlas:
                    aim_materials([p], pictures[p.atlas, what])
                bake(p, what, scene, samples)
        show()  # extras can be switched off, so they must leave no shadow behind
        go(base)
        for name in sorted({p.group for p in extras}):
            show(*TOGETHER if name in TOGETHER else [name])  # pieces move apart, so none may keep another's shadow
            todo = [p for p in extras if p.group == name]
            # Leaves that reach into a wall would be stored as black, and stay black when the piece moves.
            step = away_from_walls(todo) if name in pieces else (0, 0)
            for p in todo:
                p.object.location = (step[0], -step[1], 0)
            go(todo)
            for p in todo:
                p.object.location = (0, 0, 0)
                if name in added and p.by_vertex and what != 'color':
                    fill_vertices(p, what)
        print('baked', what, flush=True)
    # The cat's other coats: only the colour, since light is stored apart from it.
    show('cat')
    for p in [p for p in extras if p.group == 'cat']:
        own = list(p.object.data.materials)
        for name, coat in coats.items():
            for i, m in enumerate(own):
                p.object.data.materials[i] = coat[m]
            bake(p, 'color-' + name, scene, samples)
        for i, m in enumerate(own):
            p.object.data.materials[i] = m

    scene.world.light_settings.distance = .45
    hidden = {o: o.hide_render for o in scene.objects}
    shadows = {g: soft_shadow(scene, [p for p in extras if p.group == g], np.array(at, float), max(samples, 256)) for g, at in pieces.items()}
    np.savez(os.path.join(out, 'shadows.npz'), **{g: a for g, (a, _) in shadows.items()})
    for o, h in hidden.items():
        o.hide_render = h
    print('baked shadows', flush=True)

    for (atlas, what), image in pictures.items():
        if what != 'color':
            image = denoise(image, scene, out)
        if atlas == 'c':  # after the noise is gone, or single dark specks count as hidden and leave grain behind
            fill(image, 0 if what == 'color' else .04)
        a = np.empty(image.size[0] * image.size[1] * 4, np.float32)
        image.pixels.foreach_get(a)
        np.save(os.path.join(out, f'{atlas}-{what}.npy'), a.reshape(image.size[1], image.size[0], 4)[::-1, :, :3].astype(np.float16))

    # geometry, split by what the app can recolour
    header, arrays = [], {}
    for p in parts:
        me = p.object.data
        me.calc_loop_triangles()
        n = len(me.loop_triangles)
        tri = np.empty(n * 3, np.int32)
        me.loop_triangles.foreach_get('loops', tri)
        poly = np.empty(n, np.int32)
        me.loop_triangles.foreach_get('polygon_index', poly)
        mats = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', mats)
        vert = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', vert)
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)[:, [0, 2, 1]] * (100, 100, -100)  # back to app centimetres
        uv = None
        if p.atlas:
            uv = np.empty(len(me.loops) * 2, np.float32)
            me.uv_layers['bake'].uv.foreach_get('vector', uv)
            uv = uv.reshape(-1, 2)
        names = [tint_of(m) for m in p.materials]
        for tint in sorted(set(names)):
            wanted = np.isin(mats[poly], [i for i, x in enumerate(names) if x == tint]) & (p.weight[poly] > 0)
            loops = tri.reshape(-1, 3)[wanted].ravel()
            if not len(loops):
                continue
            keys = np.column_stack([vert[loops], *((uv[loops] * 65535).round().astype(np.int64).T if p.atlas else ())])
            _, first, index = np.unique(keys, axis=0, return_index=True, return_inverse=True)
            key = f'{p.name}-{tint or "plain"}'
            arrays[key + '.position'] = co[vert[loops[first]]].astype(np.float32)
            arrays[key + '.index'] = index.ravel().astype(np.uint32)
            if p.atlas:
                arrays[key + '.uv'] = uv[loops[first]]
            else:
                for what in ['color', *times, *(f'color-{name}' for name in (coats if p.group == 'cat' else ()))]:
                    arrays[f'{key}.{what}'] = p.corners(what)[vert[loops[first]]]
            header.append({'key': key, 'group': p.group, 'tint': tint, 'atlas': p.atlas})
    np.savez(os.path.join(out, 'geometry.npz'), **arrays)
    with open(os.path.join(out, 'parts.json'), 'w') as fh:
        json.dump({'times': list(times), 'parts': header, 'pieces': {g: {'at': list(at), 'shadow': shadows[g][1]} for g, at in pieces.items()}}, fh)
    print('triangles', sum(len(v) // 3 for k, v in arrays.items() if k.endswith('.index')), 'vertices', sum(len(v) for k, v in arrays.items() if k.endswith('.position')))
