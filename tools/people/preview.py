import sys, numpy as np, bpy
def mesh(name, V, F, col=(0.8, 0.6, 0.5), smooth=True, x=0):
    m = bpy.data.meshes.new(name); m.from_pydata([(p[0] + x, -p[2], p[1]) for p in np.asarray(V).tolist()], [], np.asarray(F).tolist() if not isinstance(F, list) else F); m.update()
    if smooth: m.shade_smooth()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); mt = bpy.data.materials.new(name); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = 0.6; m.materials.append(mt); return o
def scene(): bpy.ops.wm.read_factory_settings(use_empty=True)
def shoot(path, at, dist, res=(1200, 900), yaw=0.35, fov=0.4, samples=12):
    import math
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = res; s.render.filepath = path
    for o in list(s.objects):
        if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
    c = bpy.data.cameras.new('c'); c.angle = fov; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; co.location = (at[0] + math.sin(yaw) * dist, -math.cos(yaw) * dist, at[1]); co.rotation_euler = (math.pi / 2, 0, yaw)
    for loc, e, sz in (((-2, -3, 3.5), 220, 1.2), ((3, -2, 2), 60, 2), ((0, 3, 3), 90, 1.5)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; lo = bpy.data.objects.new('l', l); lo.location = loc; s.collection.objects.link(lo); from mathutils import Vector; lo.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.55, 0.6, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.5; bpy.ops.render.render(write_still=True)
