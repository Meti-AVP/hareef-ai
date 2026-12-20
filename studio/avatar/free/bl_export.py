"""Export the athlete's chest-up body and shirt (mannequin head removed at the neck) to glTF for the avatar prototype.
./bl.sh --factory-startup --python avatar/free/bl_export.py -- [pose] [tone]
Writes avatar/free/assets/athlete_<pose>.glb and prints the neck seat (centre, radius, cut height) as JSON."""
import bpy, bmesh, sys, json, math, mathutils
LIB = r'D:/fotmob/studio/blender/lib/figure.blend'
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
POSE = argv[0] if argv else 'neutral'
SHIRT_T = int(argv[2]) if len(argv) > 2 else 30000
BODY_T = int(argv[3]) if len(argv) > 3 else 20000
SUFFIX = argv[4] if len(argv) > 4 else ''
TONE = argv[1] if len(argv) > 1 else 'Light'
OUT = rf'D:/fotmob/studio/avatar/free/assets/athlete_{POSE}{SUFFIX}.glb'

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)
name = f'Figure_{TONE}_{POSE}'
with bpy.data.libraries.load(LIB, link=False) as (src, dst):
    dst.collections = [c for c in src.collections if c == name]
coll = dst.collections[0]
bpy.context.scene.collection.children.link(coll)

body = next(o for o in coll.all_objects if o.name.endswith('_body'))
shirt = next(o for o in coll.all_objects if o.name.endswith('_shirt'))
keep = [body, shirt]
for o in list(coll.all_objects):
    if o not in keep:
        bpy.data.objects.remove(o)

# apply transforms so vertex coords are world coords
for o in keep:
    o.data = o.data.copy()
    o.data.transform(o.matrix_world)
    o.matrix_world = mathutils.Matrix.Identity(4)

bw = [v.co.copy() for v in body.data.vertices]
top = max(p.z for p in bw)

# neck: slice the body between top-0.40 and top-0.12; the narrowest slice is the neck
best = None
z = top - 0.29
slices = []
while z < top - 0.21:
    ring = [p for p in bw if abs(p.z - z) < 0.004]
    if len(ring) > 12:
        cx = sum(p.x for p in ring) / len(ring); cy = sum(p.y for p in ring) / len(ring)
        r = sum(math.hypot(p.x - cx, p.y - cy) for p in ring) / len(ring)
        slices.append((round(z, 3), round(r, 4), round(cx, 4), round(cy, 4)))
        if best is None or r < best[1]:
            best = (z, r, cx, cy)
    z += 0.01
print('SLICES', slices)
nz, nr, ncx, ncy = best
cut = nz - 0.011         # keep the mannequin's lower neck (skin-tinted); the new head's neck sleeves over it
low = top - 0.75         # chest-up crop

def crop(ob, zmin, zmax):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    dead = [v for v in bm.verts if v.co.z < zmin or v.co.z > zmax]
    bmesh.ops.delete(bm, geom=dead, context='VERTS')
    bm.to_mesh(ob.data); bm.free()

crop(body, low, cut)
crop(shirt, low, top)

def decimate(ob, target):
    n = len(ob.data.polygons)
    if n <= target: return
    m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = target / n
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name)

decimate(shirt, SHIRT_T)
decimate(body, BODY_T)
for o in keep:
    for p in o.data.polygons: p.use_smooth = True
print('COUNTS', {o.name: len(o.data.vertices) for o in keep})

# mannequin head size (for scale reference) from the original vertices above the neck
head = [p for p in bw if p.z > nz]
hb = {'minx': min(p.x for p in head), 'maxx': max(p.x for p in head), 'miny': min(p.y for p in head), 'maxy': max(p.y for p in head), 'minz': nz, 'maxz': top}
seat = {'pose': POSE, 'top': top, 'neck_z': nz, 'neck_r': nr, 'neck_c': [ncx, ncy], 'cut': cut, 'low': low, 'head_box': hb,
        'note': 'Blender Z-up, figure faces -Y; glTF export converts to Y-up, facing +Z (x stays, y_gltf = z, z_gltf = -y)'}
print('SEAT', json.dumps(seat))
with open(OUT.replace('.glb', '.json'), 'w') as f:
    json.dump(seat, f, indent=1)

bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                          export_normals=True, export_materials='PLACEHOLDER', export_texcoords=False)
print('DONE export', OUT)
