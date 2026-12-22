"""Turns a Sculpt into a game-ready .glb: Blender (bpy) decimates, unwraps and bakes, everything else is numpy.
   quick=True skips Blender and writes the raw sculpt with vertex colours, for fast looks while modelling."""
import io, json, struct, sys, time, os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy import ndimage
from sculpt import *

def sculpt_mesh(sc, h, focus):
    P, Fc = sc.surface(h, focus); N = vnormals(P, Fc); a = sc.attrs(P)
    if sc.disp: P = P + N * sc.disp(P, N, a)[:, None]; N = vnormals(P, Fc)
    cav = cavity(P, Fc, N); C = sc.paint(P, N, a, cav) if sc.paint else a['color']; return P, Fc, N, np.clip(C, 0, 1), a

# ------------------------------------------------------------------ Blender
def _obj(bpy, name, V, Fc, color=None):
    m = bpy.data.meshes.new(name); m.vertices.add(len(V)); m.vertices.foreach_set('co', V.astype('f').ravel()); m.loops.add(len(Fc) * 3); m.loops.foreach_set('vertex_index', Fc.astype('i').ravel()); m.polygons.add(len(Fc)); m.polygons.foreach_set('loop_start', np.arange(0, len(Fc) * 3, 3, dtype='i')); m.polygons.foreach_set('loop_total', np.full(len(Fc), 3, 'i')); m.update(calc_edges=True); m.validate()
    m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    if color is not None: at = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[color, np.ones(len(color))].astype('f').ravel())
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def _tris(o):
    m = o.data; m.calc_loop_triangles(); T = np.empty(len(m.loop_triangles) * 3, 'i'); m.loop_triangles.foreach_get('vertices', T); L = np.empty(len(m.loop_triangles) * 3, 'i'); m.loop_triangles.foreach_get('loops', L); V = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', V); return V.reshape(-1, 3).astype(float), T.reshape(-1, 3), L.reshape(-1, 3)

def uv_islands(T, uv):
    """island number of every triangle (T: vertex ids, uv: per corner)"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(T); k = np.concatenate([T[..., None], np.round(uv * 65535)], 2).astype(np.int64); _, c = np.unique(k.reshape(-1, 3), axis=0, return_inverse=True); c = c.reshape(-1, 3); return connected_components(coo_matrix((np.ones(n * 3), (np.repeat(np.arange(n), 3), c.ravel() + n)), shape=(n + c.max() + 1,) * 2))[1][:n]
def soft_unwrap(V, T, scale=None, smooth_=0.45):
    """fewer, bigger uv islands than smart_project on crumpled surfaces: every triangle picks one of six directions to be projected along, agreeing with its neighbours. returns uv per corner"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(T); cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(cr, axis=1); N = cr / np.maximum(ar, 1e-12)[:, None]
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); f = np.tile(np.arange(n), 3); _, ei = np.unique(e, axis=0, return_inverse=True); M = coo_matrix((np.ones(len(f)), (f, ei.ravel()))).tocsr(); A = (M @ M.T).tocsr(); A.setdiag(0); A.eliminate_zeros(); A.data[:] = 1; deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    S = cr.copy()
    for _ in range(5): S = S + (A @ S) / deg
    S = norm(S); D = np.concatenate([np.eye(3), -np.eye(3)]); base = N @ D.T + 0.5 * (S @ D.T) - 3.0 * np.maximum(0.12 - N @ D.T, 0); lab = base.argmax(1); I = np.eye(6)
    for _ in range(25): lab = (base + smooth_ * 2 * (A @ I[lab]) / deg).argmax(1)
    def isles(lab): C = A.tocoo(); k = lab[C.row] == lab[C.col]; return connected_components(coo_matrix((np.ones(k.sum()), (C.row[k], C.col[k])), shape=(n, n)))[1]
    for lim in (3, 6, 10, 10, 10): # crumbs join whatever surrounds them
        isl = isles(lab); small = np.bincount(isl)[isl] <= lim; nb = A @ (I[lab] * ~small[:, None]); go = small & (nb.sum(1) > 0); lab[go] = (nb + 0.3 * base)[go].argmax(1)
    B = np.array([norm(np.stack([np.cross([0.0, 1, 0] if abs(d[1]) < 0.5 else [0.0, 0, 1], d), np.cross(d, np.cross([0.0, 1, 0] if abs(d[1]) < 0.5 else [0.0, 0, 1], d))])) for d in D]); uv = np.einsum('fkj,fcj->fck', B[lab], V[T]); dep = np.einsum('fj,fcj->fc', D[lab], V[T]); c2, cz = uv.mean(1), dep.mean(1); key = lab.copy()
    for _ in range(5): # an island must not lie on top of itself (a chest behind an open collar): the hidden part becomes its own island
        isl = isles(key); Q = np.c_[c2, isl * 50.0]; R = np.linalg.norm(uv - c2[:, None], axis=2).max(1) + 1e-6; near = cKDTree(Q).query_ball_point(Q, R); j = np.repeat(np.arange(n), [len(x) for x in near]); i = np.concatenate([np.array(x, int) for x in near]); k = i != j; i, j = i[k], j[k]
        a, b, c = uv[j, 0], uv[j, 1] - uv[j, 0], uv[j, 2] - uv[j, 0]; p = c2[i] - a; det = b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0]; det = np.where(np.abs(det) < 1e-14, 1e-14, det); s_ = (p[:, 0] * c[:, 1] - p[:, 1] * c[:, 0]) / det; t_ = (b[:, 0] * p[:, 1] - b[:, 1] * p[:, 0]) / det; k = (s_ > 0) & (t_ > 0) & (s_ + t_ < 1); i, j = i[k], j[k]; dz = cz[i] - (dep[j, 0] + s_[k] * (dep[j, 1] - dep[j, 0]) + t_[k] * (dep[j, 2] - dep[j, 0]))
        h = np.zeros(n); np.add.at(h, i[dz < -0.014], 1); np.add.at(h, j[dz > 0.014], 1); np.add.at(h, i[dz > 0.014], -1); np.add.at(h, j[dz < -0.014], -1); h = np.sign(h); q = h.copy()
        if (h > 0).sum() < 4: break
        for _ in range(4): q = np.clip(1.5 * h + 1.2 * (A @ q) / deg[:, 0] + 0.2 * q, -1, 1)
        key[q > 0.05] += 6
        for lim in (3, 6, 6): m = key.max() + 1; isl = isles(key); small = np.bincount(isl)[isl] <= lim; nb = A @ (np.eye(m)[key] * ~small[:, None]); go = small & (nb.sum(1) > 0); key[go] = nb[go].argmax(1)
        uv = np.einsum('fkj,fcj->fck', B[key % 6], V[T]); dep = np.einsum('fj,fcj->fc', D[key % 6], V[T]); c2, cz = uv.mean(1), dep.mean(1)
    isl = isles(key); lab = key % 6
    if scale is not None: uv *= (np.bincount(isl, scale * ar) / np.maximum(np.bincount(isl, ar), 1e-12))[isl][:, None, None]
    uv += np.stack([isl % 40, isl // 40], 1)[:, None] * 9.0; print(f'  soft unwrap: {isl.max() + 1} islands, {(np.einsum("fj,fj->f", N, D[lab]) < 0.05).mean() * 100:.1f}% folded', flush=True); return uv
def retopo_bake(P, Fc, C, low, tex, dens, ray=0.03, ext=0.012, ao_samples=24, uvscale=None, snap=None, uvangle=62):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.world = bpy.data.worlds.new('w')
    t = time.time(); hi = _obj(bpy, 'hi', P, Fc, C); lo = _obj(bpy, 'lo', P, Fc); bpy.context.view_layer.objects.active = lo; lo.select_set(True)
    def dec(ratio, grp):
        md = lo.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True
        if grp is not None: md.vertex_group = grp; md.invert_vertex_group = True; md.vertex_group_factor = 1.0
        bpy.ops.object.modifier_apply(modifier='d')
    if len(Fc) > low * 8: dec(low * 8 / len(Fc), None)
    grp = None
    if dens is not None: # more triangles where it matters (face, hands)
        V, _, _ = _tris(lo); w = np.clip(dens(V), 0, 1); vg = lo.vertex_groups.new(name='dens'); [vg.add([i], float(x), 'REPLACE') for i, x in enumerate(w) if x > 0.01]; grp = 'dens'  # by name: Blender moves the group itself when a modifier is applied
    for _ in range(3):
        n = len(lo.data.polygons)
        if n > low * 1.03: dec(low / n, grp)
    if snap: # decimation sometimes throws a corner off the surface: put it back
        V, _, _ = _tris(lo); d, i = cKDTree(P).query(V); V = np.where(d[:, None] > snap, P[i], V); lo.data.vertices.foreach_set('co', V.astype('f').ravel()); lo.data.update(); print(f'  snapped {(d > snap).sum()} corners, worst was {d.max():.3f} m off', flush=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(uvangle if uvangle != 'soft' else 66), island_margin=0.003, area_weight=0.3); bpy.ops.object.mode_set(mode='OBJECT')
    if uvangle == 'soft':
        V, T, L = _tris(lo); uv = np.empty((len(lo.data.loops), 2), 'f'); uv[L] = soft_unwrap(V, T, uvscale(V[T].mean(1)) if uvscale else None); lo.data.uv_layers.active.data.foreach_set('uv', uv.ravel())
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.004, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
    elif uvscale: # more texture where it matters: enlarge those islands, then pack again
        V, T, L = _tris(lo); ul = lo.data.uv_layers.active.data; uv = np.empty(len(lo.data.loops) * 2, 'f'); ul.foreach_get('uv', uv); uv = uv.reshape(-1, 2); isl = uv_islands(T, uv[L]); f = uvscale(V[T].mean(1)); sc_ = np.bincount(isl, f) / np.maximum(np.bincount(isl), 1); uv[L] *= sc_[isl][:, None, None]; ul.foreach_set('uv', uv.ravel())
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.004, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
    lo.data.polygons.foreach_set('use_smooth', np.ones(len(lo.data.polygons), bool)); lo.data.update()
    # materials: the sculpt glows with its own colour (so colour can be baked), the low mesh receives images
    mh = bpy.data.materials.new('hi'); mh.use_nodes = True; nt = mh.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'; nt.links.new(at.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs[0]); hi.data.materials.append(mh)
    ml = bpy.data.materials.new('lo'); ml.use_nodes = True; lo.data.materials.append(ml); node = ml.node_tree.nodes.new('ShaderNodeTexImage'); ml.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = 0 if callable(ext) else ext; b.max_ray_distance = ray; b.margin = 6; imgs = {}
    if callable(ext): # a cage that hugs the face but clears the shaggy parts
        V, T, _ = _tris(lo); cg = _obj(bpy, 'cage', V + vnormals(V, T) * ext(V)[:, None], T); cg.hide_render = True; b.use_cage = True; b.cage_object = cg
    for kind, typ, smp in (('color', 'EMIT', 4), ('normal', 'NORMAL', 4), ('ao', 'AO', ao_samples)):
        im = bpy.data.images.new(kind, tex, tex, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; node.image = im; sc.cycles.samples = smp
        if kind == 'ao': sc.world.light_settings.distance = 0.35
        bpy.ops.object.bake(type=typ, use_clear=True); a = np.empty(tex * tex * 4, 'f'); im.pixels.foreach_get(a); imgs[kind] = a.reshape(tex, tex, 4)[::-1, :, :3].copy()
    # texels whose ray missed the sculpt are filled in from their neighbours
    bad = (imgs['color'].sum(-1) < 0.004) | (np.abs(imgs['normal'] * 2 - 1).max(-1) < 0.02); near = ndimage.distance_transform_edt(bad, return_distances=False, return_indices=True)
    for k in imgs: imgs[k] = imgs[k][near[0], near[1]]
    n = imgs['normal'] * 2 - 1; n[..., 2] = np.maximum(n[..., 2], 0.35); imgs['normal'] = norm(n) * 0.5 + 0.5; imgs['ao'] = np.maximum(imgs['ao'], 0.22)  # tight folds must not turn into black chips
    V, T, L = _tris(lo); uv = np.empty(len(lo.data.loops) * 2, 'f'); lo.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); print(f'  blender: {len(T)} tris, {time.time() - t:.1f}s', flush=True)
    return V, T, uv[L], imgs

def fix_islands(T, UV, tex, minpx=40):
    """uv islands of only a few texels pick up somebody else's colour (dark shards). Their triangles borrow one point of a healthy neighbour instead"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(T); key = np.c_[T.ravel(), np.round(UV.reshape(-1, 2) * 1e5)].astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1
    lab = connected_components(coo_matrix((np.ones(n * 3), (np.repeat(np.arange(n), 3), n + inv)), shape=(n + m, n + m)), directed=False)[1][:n]; _, lab = np.unique(lab, return_inverse=True)
    a, b = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; px = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2 * tex * tex; bad = np.bincount(lab, px)[lab] < minpx; good = {}
    for t in np.argsort(px): # biggest triangle wins
        if not bad[t]:
            for c in range(3): good[T[t, c]] = UV[t, c]
    UV = UV.copy(); left = 0
    for t in np.nonzero(bad)[0]:
        u = next((good[v] for v in T[t] if v in good), None)
        if u is None: left += 1
        else: UV[t] = u
    print(f'  {bad.sum()} triangles in tiny uv islands, {left} left', flush=True); return UV

# ------------------------------------------------------------------ glb
class GLB:
    def __init__(s): s.bin = b''; s.views = []; s.acc = []; s.j = dict(asset=dict(version='2.0', generator='corlanes creatures'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], skins=[], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
    def view(s, data, target=None, stride=None):
        s.bin += b'\0' * (-len(s.bin) % 4); v = dict(buffer=0, byteOffset=len(s.bin), byteLength=len(data)); s.bin += data
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        s.views.append(v); return len(s.views) - 1
    CT = {'f4': 5126, 'u2': 5123, 'u1': 5121, 'i1': 5120, 'u4': 5125}
    def add(s, a, dt, typ, norm=False, target=34962, mm=False):
        a = np.asarray(a).astype(dt); st = None
        if target == 34962 and a.ndim == 2 and a.dtype.itemsize * a.shape[1] % 4: a = np.c_[a, np.zeros((len(a), (4 - a.dtype.itemsize * a.shape[1] % 4) // a.dtype.itemsize), a.dtype)]; st = a.dtype.itemsize * a.shape[1]
        r = dict(bufferView=s.view(a.tobytes(), target, st), componentType=s.CT[dt], count=len(a), type=typ)
        if norm: r['normalized'] = True
        if mm: r['min'], r['max'] = [float(x) for x in a.min(0)], [float(x) for x in a.max(0)]
        s.acc.append(r); return len(s.acc) - 1
    def image(s, arr, q): f = io.BytesIO(); Image.fromarray(arr).save(f, 'WEBP', quality=q, method=6); s.j.setdefault('images', []).append(dict(bufferView=s.view(f.getvalue()), mimeType='image/webp')); s.j.setdefault('textures', []).append(dict(extensions={'EXT_texture_webp': dict(source=len(s.j['images']) - 1)})); s.j['extensionsUsed'] += ['EXT_texture_webp'] if 'EXT_texture_webp' not in s.j['extensionsUsed'] else []; return len(s.j['textures']) - 1
    def write(s, path):
        s.j['bufferViews'] = s.views; s.j['accessors'] = s.acc; s.bin += b'\0' * (-len(s.bin) % 4); s.j['buffers'] = [dict(byteLength=len(s.bin))]; js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(s.bin)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(s.bin), 0x004E4942) + s.bin)

def weights4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w[w < 0.02] = 0; w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i, q
def s2l(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def hair_cards(sc, V, T, N, att, colat):
    out = []
    for cfg in sc.cards:
        rg = np.random.default_rng(cfg['seed'])
        if cfg.get('pts') is not None: p, n = cfg['pts'], cfg['nrm']; fl = cfg['flow'] - n * (cfg['flow'] * n).sum(1, keepdims=True); fl = norm(fl + rg.normal(0, 0.12, fl.shape)); f = np.ones(len(p)); Wc = np.zeros((len(p), len(sc.order))); Wc[:, sc.order.index(cfg['bone'])] = 1  # hung from given points
        else:
            tri = V[T]; ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2; ce = tri.mean(1); fu = att['fur'][T].mean(1); d = ar * np.where(fu > cfg['minfur'], fu, 0)
            if cfg['where']: d = d * np.clip(cfg['where'](ce, norm(N[T].mean(1))), 0, None)
            t = rg.choice(len(T), cfg['n'], p=d / d.sum()); r1, r2 = np.sqrt(rg.random(cfg['n'])), rg.random(cfg['n']); b = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
            p = (tri[t] * b[:, :, None]).sum(1); n = norm((N[T[t]] * b[:, :, None]).sum(1)); fl = (att['flow'][T[t]] * b[:, :, None]).sum(1); fl = norm(fl - n * (fl * n).sum(1, keepdims=True) + rg.normal(0, 0.12, (len(p), 3))); Wc = (att['W'][T[t]] * b[:, :, None]).sum(1); f = (att['fur'][T[t]] * b).sum(1)
        L = rg.uniform(*cfg['length'], cfg['n']) * np.clip(f, 0.35, 1); w = cfg['width'] * rg.uniform(0.7, 1.3, cfg['n']); side = norm(np.cross(fl, n)); ro = rg.normal(0, 0.5, cfg['n']); side = side * np.cos(ro)[:, None] + n * np.sin(ro)[:, None]
        base = (colat(p) if cfg.get('color') is None else np.tile(cfg['color'], (len(p), 1))) * rg.uniform(0.75, 1.25, cfg['n'])[:, None] * cfg['bright']; col = rg.integers(0, 4, cfg['n']); rows = 4; pos, dr = p - n * 0.012, norm(fl * (1 - cfg['lift']) + n * cfg['lift']); vs, ns, us, cs = [], [], [], []
        for k in range(rows):
            u = k / (rows - 1); ww = w * (1 - 0.35 * u)
            for sg, uu in ((-1, 0.02), (1, 0.98)): vs.append(pos + side * (sg * ww / 2)[:, None]); ns.append(norm(n + side * sg * 0.35 + dr * 0.2 + cfg.get('light', 0))); us.append(np.stack([(col + uu) / 4, np.full(len(p), u)], 1)); cs.append(np.clip(base * (0.55 + 0.6 * u), 0, 1))
            dr = norm(dr + np.array([0, -1, 0]) * cfg['droop'] * (0.35 + u)); pos = pos + dr * (L / (rows - 1))[:, None]
        vs, ns, us, cs = (np.stack(x, 1) for x in (vs, ns, us, cs)); m = len(p); o = np.arange(m)[:, None] * rows * 2; f_ = np.array([[k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2] for k in range(rows - 1)]).ravel(); out.append((vs.reshape(-1, 3), ns.reshape(-1, 3), us.reshape(-1, 2), cs.reshape(-1, 3), np.repeat(Wc, rows * 2, 0), (o + f_).reshape(-1, 3)))
    if not out: return None
    off = np.cumsum([0] + [len(o[0]) for o in out]); return [np.concatenate([o[i] for o in out]) for i in range(5)] + [np.concatenate([o[5] + off[i] for i, o in enumerate(out)])]

def build(sc, path, h=0.012, focus=None, low=9000, tex=1024, dens=None, quick=False, ao=0.75, qcolor=82, qnormal=80, rough=0.85, soft=0.03, weight_smooth=3, fix_weights=None, uvscale=None, ext=0.012, ray=0.03, snap=None, uvangle=62):
    """uvscale(P, fur) -> how much bigger (1..4) that skin should be in the texture, e.g. the face; ext = how far above the skin the bake rays start (m, or a function of (P, fur))"""
    t0 = time.time(); g = GLB(); J = g.j; order = sc.order; idx = {b: i for i, b in enumerate(order)}
    for b in order: pos, par = sc.bones[b]; q = pos - (sc.bones[par][0] if par else 0); J['nodes'].append(dict(name=b, translation=[round(float(x), 5) for x in q]))
    for b in order:
        if sc.bones[b][1]: J['nodes'][idx[sc.bones[b][1]]].setdefault('children', []).append(idx[b])
    ib = np.tile(np.eye(4, dtype='f4'), (len(order), 1, 1)); ib[:, 3, :3] = [-sc.bones[b][0] for b in order]; J['skins'].append(dict(joints=list(range(len(order))), inverseBindMatrices=g.add(ib.reshape(-1, 16), 'f4', 'MAT4', target=None))); J['scenes'][0]['nodes'] += [idx[b] for b in order if not sc.bones[b][1]]
    def node(name, prim): J['meshes'].append(dict(name=name, primitives=[prim])); J['nodes'].append(dict(name=name, mesh=len(J['meshes']) - 1, skin=0)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    def sk(W): i, w = weights4(W); return dict(JOINTS_0=g.add(i, 'u1', 'VEC4'), WEIGHTS_0=g.add(w, 'u1', 'VEC4', True))
    def geo(P, N, extra, W): return dict(POSITION=g.add(P, 'f4', 'VEC3', mm=True), NORMAL=g.add(np.round(norm(N) * 127), 'i1', 'VEC3', True), **extra, **sk(W))
    def tri(Fc, n): return g.add(Fc.ravel(), 'u2' if n < 65536 else 'u4', 'SCALAR', target=34963)
    def mat(**k): J['materials'].append(k); return len(J['materials']) - 1
    P, Fc, N, C, a = sculpt_mesh(sc, h, focus); tree = cKDTree(P)
    def lowdata(V, Fc_):
        b = sc.attrs(V, soft); A = adjacency(len(V), Fc_); W = b['W']
        for _ in range(weight_smooth): W = 0.5 * W + 0.5 * (A @ W)
        if 'jaw' in idx and 'head' in idx: # lips must part cleanly: no in-between vertices stretching across the mouth
            j, hd_ = idx['jaw'], idx['head']; t = W[:, j] + W[:, hd_]; q = smooth(0.3, 0.7, W[:, j] / np.maximum(t, 1e-9))
            if sc.mouth: # (centre, radii, tilt in degrees) of the mouth opening: above its middle belongs to the skull, below to the jaw, softer the further from the lips
                c, r, tilt = sc.mouth; Q = (V - c) @ rot(tilt); e = np.linalg.norm(Q / r, axis=1); d = np.maximum(e - 1, 0) * min(r); w = 0.0015 + 0.02 * min(r) + 0.55 * d; g_ = smooth(-w, w, -Q[:, 1]); q = mix(g_, q, smooth(1.5, 2.6, e))
            W[:, j], W[:, hd_] = t * q, t * (1 - q)
        b['W'] = fix_weights(V, W, idx) if fix_weights else W; return b
    if quick:
        b = lowdata(P, Fc); node('skin', dict(attributes=geo(P, N, dict(COLOR_0=g.add(np.round(s2l(C) * 255), 'u1', 'VEC3', True)), b['W']), indices=tri(Fc, len(P)), material=mat(name='skin', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough)))); Nl, Vl, Tl, bl = N, P, Fc, b
    else:
        V, T, UV, im = retopo_bake(P, Fc, C, low, tex, dens, uvangle=uvangle, snap=snap, ray=ray, ext=(lambda Q: ext(Q, sc.attrs(Q)['fur'])) if callable(ext) else ext, uvscale=uvscale and (lambda Q: uvscale(Q, sc.attrs(Q)['fur']))); Nl, Vl, Tl = vnormals(V, T), V, T; bl = lowdata(V, T)
        UV = fix_islands(T, UV, tex)
        # split vertices at uv seams
        key = np.c_[T.ravel(), np.round(UV.reshape(-1, 2) * 65535)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = key[first, 0]; uv = key[first, 1:]; uv[:, 1] = 65535 - uv[:, 1]
        comb = bl['flow'] - Nl * (bl['flow'] * Nl).sum(1, keepdims=True); comb = norm(comb); fd = np.c_[np.round(comb * 127), np.round(np.clip(bl['fur'], 0, 1) * 127)]
        aoi = np.clip(ndimage.gaussian_filter(ndimage.grey_closing(im['ao'].mean(-1), 9), 0.8)[..., None], 0, 1);  # closing removes stray dark specks
        col = np.clip(im['color'] * (1 - ao + ao * aoi ** 0.9), 0, 1); i8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype('u1')
        ok = np.ones(len(T), bool) if not uvscale else bl['fur'][T].mean(1) > 0.3 if (bl['fur'] > 0.3).any() else np.ones(len(T), bool); a3 = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)[ok].sum(); u1, u2 = (UV[:, 1] - UV[:, 0])[ok], (UV[:, 2] - UV[:, 0])[ok]; sc.meta['uvScale'] = round(float(math.sqrt(a3 / max(1e-9, np.abs(u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]).sum()))), 3)
        m = mat(name='skin', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=rough, baseColorTexture=dict(index=g.image(i8(col), qcolor))), normalTexture=dict(index=g.image(i8(im['normal']), qnormal)))
        node('skin', dict(attributes=geo(V[vi], Nl[vi], dict(TEXCOORD_0=g.add(uv, 'u2', 'VEC2', True), _FUR=g.add(fd[vi], 'i1', 'VEC4', True)), bl['W'][vi]), indices=tri(inv.reshape(-1, 3), len(vi)), material=m)); print('  verts', len(vi), flush=True)
    if sc.hard:
        off = 0; PV, NV, CV, WV, FV = [], [], [], [], []
        for b, V_, F_, C_, N_ in sc.hard: PV.append(V_); NV.append(N_); CV.append(C_); w = np.zeros((len(V_), len(order))); w[:, idx[b]] = 1; WV.append(w); FV.append(F_ + off); off += len(V_)
        node('hard', dict(attributes=geo(np.concatenate(PV), np.concatenate(NV), dict(COLOR_0=g.add(np.round(s2l(np.clip(np.concatenate(CV), 0, 1)) * 255), 'u1', 'VEC3', True)), np.concatenate(WV)), indices=tri(np.concatenate(FV), off), material=mat(name='hard', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.5)))); print('  hard tris', sum(len(x) for x in FV), flush=True)
    if sc.eyes:
        off = 0; PV, NV, CV, WV, FV = [], [], [], [], []
        for b, c, r, iris, scl, pup, ir, pr, slit, look in sc.eyes:
            th = np.array([0, pr * 0.96, pr, ir * 0.7, ir * 0.97, ir * 1.03, 1.0, 1.7, 2.6]); nu = 20; V_ = [[0, 0, 1.0]]; Co = [pup]
            for t in th[1:]:
                for k in range(nu):
                    p = k / nu * 2 * math.pi; st = math.sin(t); f = slit if t <= pr * 1.01 else 1; V_.append([st * math.cos(p) * f, st * math.sin(p), math.cos(t)]); sp = 0.8 + 0.35 * math.sin(p * 7 + math.sin(p * 3) * 2); Co.append(pup if t < pr * 0.99 else iris * 1.25 * sp if t < ir * 0.8 else iris * 0.75 * sp if t < ir else scl)
            nr = len(th) - 1; F_ = [[0, 1 + k, 1 + (k + 1) % nu] for k in range(nu)] + [q for i in range(nr - 1) for k in range(nu) for q in ([1 + i * nu + k, 1 + (i + 1) * nu + k, 1 + (i + 1) * nu + (k + 1) % nu], [1 + i * nu + k, 1 + (i + 1) * nu + (k + 1) % nu, 1 + i * nu + (k + 1) % nu])]
            V_ = np.array(V_); z = look; x = norm(np.cross([0, 1, 0], z)); y = np.cross(z, x); Rm = np.stack([x, y, z], 1); V_ = V_ @ Rm.T; PV.append(V_ * r + c); NV.append(V_); CV.append(np.array(Co)); w = np.zeros((len(V_), len(order))); w[:, idx[b]] = 1; WV.append(w); FV.append(np.array(F_) + off); off += len(V_)
        node('eyes', dict(attributes=geo(np.concatenate(PV), np.concatenate(NV), dict(COLOR_0=g.add(np.round(s2l(np.clip(np.concatenate(CV), 0, 1)) * 255), 'u1', 'VEC3', True)), np.concatenate(WV)), indices=tri(np.concatenate(FV), off), material=mat(name='eyes', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.08))))
    hc = hair_cards(sc, Vl, Tl, Nl, bl, lambda p: C[tree.query(p)[1]]) if sc.cards else None
    if hc: node('hair', dict(attributes=geo(hc[0], hc[1], dict(TEXCOORD_0=g.add(np.round(hc[2] * 65535), 'u2', 'VEC2', True), COLOR_0=g.add(np.round(s2l(hc[3]) * 255), 'u1', 'VEC3', True)), hc[4]), indices=tri(hc[5], len(hc[0])), material=mat(name='hair', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.9), alphaMode='MASK'))); print('  hair tris', len(hc[5]), flush=True)
    J['scenes'][0]['extras'] = sc.meta; g.write(path); print(f'  -> {path} {os.path.getsize(path) // 1024} KB, {time.time() - t0:.1f}s total', flush=True)
