"""Original fluted bronze and limestone pavilion for Metropolis."""
import math
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, color, metal, rough):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    pbr = mat.node_tree.nodes.get("Principled BSDF")
    pbr.inputs["Base Color"].default_value = (*color, 1)
    pbr.inputs["Metallic"].default_value = metal
    pbr.inputs["Roughness"].default_value = rough
    return mat

stone = material("Warm limestone", (.66,.53,.38), .04, .62)
bronze = material("Patinated bronze", (.19,.33,.26), .66, .34)
copper = material("Brushed champagne brass", (.60,.37,.17), .74, .31)

def lathe(name, profile, mat, points=96, flute=0):
    vertices = []
    for radius, z in profile:
        for i in range(points):
            angle = math.tau * i / points
            r = radius * (1 + flute * math.cos(16 * angle))
            vertices.append((r * math.cos(angle), r * math.sin(angle), z))
    faces = [(j*points+i, j*points+(i+1)%points, (j+1)*points+(i+1)%points, (j+1)*points+i)
             for j in range(len(profile)-1) for i in range(points)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    return obj

lathe("Three concentric limestone steps",[
    (0,0),(1.32,0),(1.32,.07),(1.24,.07),(1.24,.14),(1.16,.14),
    (1.16,.21),(1.08,.21),(1.08,.27),(0,.27)],stone)
for i in range(12):
    angle = math.tau * i / 12
    column = lathe("Fluted column with capital",[
        (.085,.27),(.085,.32),(.062,.35),(.051,.39),(.046,1.12),
        (.063,1.18),(.083,1.21),(.083,1.25)],stone,48,.10)
    column.location = (.91 * math.cos(angle), .91 * math.sin(angle), 0)

lathe("Carved entablature",[(.9,1.24),(1.04,1.24),(1.085,1.28),
    (1.10,1.35),(1.14,1.37),(1.14,1.41),(1.05,1.43),(.89,1.4)],stone)
dome = [(1.08,1.39),(1.15,1.42),(1.13,1.47)]
dome += [(1.1*math.cos(t),1.45+.64*math.sin(t))
         for t in [i*math.pi/40 for i in range(21)]]
lathe("Standing seam bronze dome",dome,bronze,128,.022)
lathe("Tiered finial",[(.17,2.04),(.15,2.12),(.08,2.15),(.06,2.22),(.10,2.25),(.065,2.29),(.022,2.36),(0,2.38)],copper)
bpy.ops.export_scene.gltf(filepath="metropolis/pavilion.glb",export_format="GLB")
