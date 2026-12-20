"""List what figure.blend holds (collections, objects, bounding boxes). Short run.
./bl.sh --factory-startup --python avatar/free/bl_inspect.py"""
import bpy, mathutils
LIB = r'D:/fotmob/studio/blender/lib/figure.blend'
with bpy.data.libraries.load(LIB, link=False) as (src, dst):
    print('COLLECTIONS', list(src.collections))
    dst.collections = [c for c in src.collections if c == 'Figure_Light_stand']
coll = dst.collections[0]
bpy.context.scene.collection.children.link(coll)
dg = bpy.context.evaluated_depsgraph_get()
for ob in coll.all_objects:
    line = f'OBJ {ob.name!r} type={ob.type} parent={ob.parent.name if ob.parent else None}'
    if ob.type == 'MESH':
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        pts = [ob.matrix_world @ v.co for v in me.vertices]
        if pts:
            lo = mathutils.Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
            hi = mathutils.Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
            line += f' verts={len(me.vertices)} lo={tuple(round(x,3) for x in lo)} hi={tuple(round(x,3) for x in hi)}'
        line += f' mats={[m.name for m in ob.data.materials if m]} mods={[m.type for m in ob.modifiers]}'
        ev.to_mesh_clear()
    print(line)
print('DONE')
