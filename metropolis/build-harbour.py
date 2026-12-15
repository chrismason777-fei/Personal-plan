"""Model the Metropolis harbour kit in Blender 4.3 and export it as one GLB.

Uses metres in the city coordinate system (Y up, front toward +Z). Shapes are
joined by asset and material for renderer instancing. Run from the repo root.
"""
import math
import random
from collections import defaultdict
from mathutils import Vector
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau
MATS = {
    "limestone": ((.44,.34,.24),.0,.76),
    "trim": ((.70,.59,.44),.06,.48),
    "brick": ((.31,.109,.062),.0,.82),
    "concrete": ((.38,.39,.38),.05,.74),
    "steel": ((.15,.23,.27),.74,.32),
    "zinc": ((.16,.29,.28),.67,.39),
    "brass": ((.58,.29,.088),.73,.33),
    "black": ((.025,.032,.037),.27,.44),
    "glass": ((.043,.083,.108),.28,.12),
    "interior": ((.78,.45,.17),.04,.52),
    "shade": ((.41,.26,.14),.00,.66),
    "bark": ((.14,.091,.052),.0,.88),
    "leaf_a": ((.067,.105,.024),.0,.83),
    "leaf_b": ((.115,.15,.034),.0,.77),
    "leaf_c": ((.22,.235,.06),.0,.72),
    "leaf_d": ((.048,.095,.051),.0,.79),
    "leaf_e": ((.29,.115,.027),.0,.80),
}
materials = {}
for key, (color, metal, rough) in MATS.items():
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color,1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if key == "interior":
        shader.inputs["Emission Color"].default_value = (1,.49,.17,1)
        shader.inputs["Emission Strength"].default_value = .92
    materials[key] = m


class Model:
    def __init__(self, name):
        self.name = name
        self.parts = defaultdict(lambda: ([],[]))

    def mesh(self, mat, verts, faces):
        v, f = self.parts[mat]
        start = len(v)
        v.extend((a,-c,b) for a,b,c in verts)
        f.extend(tuple(start+i for i in face) for face in faces)

    def block(self, mat, x,y,z,w,h,d):
        a,b,c=w/2,h/2,d/2
        self.mesh(mat,[(x+i*a,y+j*b,z+k*c)
                       for k in [-1,1] for j in [-1,1] for i in [-1,1]],
                  [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)])

    def rod(self, mat, a,b,r0,r1=None,segments=8):
        p,q=Vector(a),Vector(b)
        axis=(q-p).normalized()
        u=axis.cross(Vector((1,0,0) if abs(axis.x)<.85 else (0,1,0))).normalized()
        v=axis.cross(u)
        r1=r0 if r1 is None else r1
        points=[tuple(center+rad*(u*math.cos(i*TAU/segments)+v*math.sin(i*TAU/segments)))
                for center,rad in ((p,r0),(q,r1)) for i in range(segments)]
        faces=[(i,(i+1)%segments,segments+(i+1)%segments,segments+i) for i in range(segments)]
        self.mesh(mat,points,faces+[tuple(reversed(range(segments))),tuple(range(segments,2*segments))])

    def profile(self, mat, section, z0, z1):
        n=len(section)
        points=[(x,y,z) for z in [z0,z1] for x,y in section]
        faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.mesh(mat,points,faces+[tuple(reversed(range(n))),tuple(range(n,2*n))])

    def lathe(self, mat, x,z,profile, sides=48):
        verts=[(x+r*math.cos(i*TAU/sides),y,z+r*math.sin(i*TAU/sides))
               for r,y in profile for i in range(sides)]
        faces=[(j*sides+i,(j+1)*sides+i,(j+1)*sides+(i+1)%sides,j*sides+(i+1)%sides)
               for j in range(len(profile)-1) for i in range(sides)]
        self.mesh(mat,verts,faces)

    def crown(self, mat, x,y,z, radius, seed):
        # Contoured leaf masses sit under the individual branch-tip foliage.
        n, rings=11, 6
        verts=[]
        for ring in range(rings+1):
            phi=math.pi*ring/rings
            for i in range(n):
                a=TAU*i/n
                grain=1+.17*math.sin(a*3+phi*3+seed)+.10*math.sin(a*5-phi*4)
                r=radius*math.sin(phi)*grain
                verts.append((x+r*math.cos(a),y+radius*.73*math.cos(phi),z+r*math.sin(a)))
        faces=[(k*n+i,(k+1)*n+i,(k+1)*n+(i+1)%n,k*n+(i+1)%n)
               for k in range(rings) for i in range(n)]
        self.mesh(mat,verts,faces)

    def flush(self):
        for key,(v,f) in self.parts.items():
            if not f:
                continue
            name=self.name+"__"+key
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(v,[],f)
            mesh.update()
            obj=bpy.data.objects.new(name,mesh)
            bpy.context.collection.objects.link(obj)
            mesh.materials.append(materials[key])
            if key.startswith("leaf") or key=="bark":
                for polygon in mesh.polygons:
                    polygon.use_smooth=True


def surround(model, radius, sill, spring, trim, z_front, center=0):
    """Voussoirs with real shadow gaps and layered stone profiles."""
    for j in range(13):
        a=(j+.025)*math.pi/13
        b=(j+.975)*math.pi/13
        section=[(center+r*math.cos(t),spring+r*math.sin(t))
                 for r,t in [(radius,a),(radius+trim,a),(radius+trim,b),(radius,b)]]
        model.profile("trim",section,z_front-.043,z_front+.008*(j==6))
    for side in (-1,1):
        model.block("trim",center+side*(radius+trim*.5),(sill+spring)/2,z_front-.020,
                    trim,spring-sill,.046)


def sash(model, cx, width, low, high, arch, divisions, pane):
    hw=width/2
    if arch:
        spring=high-hw
        wall=[(cx-hw,low),(cx+hw,low)]+[
            (cx+hw*math.cos(i*math.pi/14),spring+hw*math.sin(i*math.pi/14)) for i in range(15)]
        model.profile(pane,wall,-.047,-.037)
        surround(model,hw,low,spring,.048,.039,cx)
    else:
        model.block(pane,cx,(low+high)/2,-.040,width,high-low,.016)
        for side in [-1,1]:
            model.block("trim",cx+side*(hw+.019),(low+high)/2,.009,.037,high-low+.065,.09)
        model.block("trim",cx,high+.026,.016,width+.095,.052,.103)
    model.block("black",cx,(high+low)/2,-.025,.018,high-low,.029)
    for j in range(1,divisions):
        y=low+(high-low)*j/divisions
        model.block("brass",cx,y,-.018,width*.985,.016,.024)
    # A partially drawn interior shade gives the pane depth and asymmetry.
    model.block("shade",cx-width*.27,low+(high-low)*.185,-.029,width*.39,(high-low)*.37,.006)
    model.block("trim",cx,low-.027,.032,width+.115,.042,.142)


for style in range(6):
    model=Model(f"facade{style}")
    if style==3:
        # Sanctioned glass panels sit behind a curtain-wall frame and sun fins.
        for i in range(3):
            cx=(i-1)*.325
            model.block("interior" if i!=2 else "glass",cx,-.012,-.062,.30,.78,.022)
            model.block("glass",cx,-.26,-.037,.30,.20,.025)
            model.block("steel",cx-.151,.015,.027,.028,.90,.150)
            model.block("brass",cx-.155,.04,.101,.012,.86,.037)
        model.block("steel",.486,.015,.017,.027,.90,.13)
        for y in [-.48,-.366,.386,.47]:
            model.block("steel",0,y,.012,1,.054,.144)
    else:
        arr=["limestone","brick","concrete","steel","brick","zinc"]
        wall=arr[style]
        # Jambs are structural solids. No face covers the recessed glazing.
        for side in [-1,1]:
            model.block(wall,side*.434,0,-.006,.135,.99,.166)
            model.block("trim" if style in (0,2) else wall,side*.455,.042,.080,.075,.88,.063)
        for y in [-.431,.438]:
            model.block(wall,0,y,-.013,.77,.124,.166)
            model.block("trim",0,y+.035,.056,.997,.028,.173)
            model.block("trim",0,y-.021,.045,.993,.022,.154)
        model.block(wall,0,-.008,-.092,.96,1,.03)
        for j in range(8):
            for side in [-1,1]:
                model.block(wall,side*(.395+(j%2)*.016),j*.095-.332,.085,.10,.077,.022)
        if style==4:
            for cx in [-.227,.227]:
                sash(model,cx,.292,-.313,.29,True,2,"interior")
            model.block(wall,0,0,.02,.065,.75,.14)
        else:
            sash(model,0,.59 if style==5 else .64,-.319,.30,style==0,3 if style==1 else 2,"interior")
        if style in (1,2,5):
            for i in range(5):
                xx=(i-2)*.173
                model.block("trim",xx,.366,.070,.044,.064,.095)
        if style in (2,5):
            # Projecting cast-bronze balcony with a dense balustrade.
            model.block("trim",0,-.365,.129,.82,.050,.259)
            model.block("brass",0,-.173,.241,.79,.025,.027)
            for j in range(11):
                x=(j-5)*.073
                model.rod("black",(x,-.35,.235),(x,-.18,.235),.009,.006,5)
            for side in [-1,1]:
                model.block("brass",side*.38,-.173,.165,.022,.022,.15)
                model.block("trim",side*.25,-.43,.087,.06,.14,.14)
    model.flush()


# Lower triangle-count street fabric in the distance. The façades retain
# projecting sills, recessed reveals and individual panes.
for style in range(6):
    model=Model(f"context{style}")
    wall=["limestone","brick","concrete","steel","brick","zinc"][style]
    model.block(wall,0,0,-.07,1,1,.08)
    for side in [-1,1]:
        model.block(wall,side*.412,0,-.008,.178,.97,.135)
    for y in [-.42,.421]:
        model.block("trim",0,y,.018,1,.122,.17)
    pane="interior" if style%3!=1 else "glass"
    model.block(pane,0,.008,-.029,.63,.684,.02)
    model.block("black",0,.01,.002,.054,.64,.026)
    model.block("brass",0,.03,.008,.63,.032,.018)
    if style in (0,1,4):
        model.block("trim",0,.316,.067,.69,.058,.051)
        for i in range(3):
            model.block(wall,(i-1)*.19,.276,.057,.052,.08,.053)
    model.flush()

for variation in range(3):
    rng=random.Random(131+variation)
    model=Model(f"tree{variation}")
    deciduous=variation!=1
    trunk_h=2.35 if deciduous else 2.9
    root=(0,.02,0)
    trunk=[root,(.027,.66,-.05),(-.045,1.34,.016),(.012,2.05,.01),(.04,trunk_h,.032)]
    for j in range(len(trunk)-1):
        model.rod("bark",trunk[j],trunk[j+1],.070*(1-j/4),.070*(1-(j+.85)/4),8)
    for j in range(12):
        a=j*2.399+variation
        y=.88+j*.105 if deciduous else .65+j*.164
        radial=(.73 if deciduous else .82)*(1-.55*j/12)*(rng.uniform(.8,1.16))
        end=(math.cos(a)*radial,y+(.49 if deciduous else .19),math.sin(a)*radial)
        start=(0,y,0)
        model.rod("bark",start,end,.023 if deciduous else .018,.006,6)
        for twig in range(4):
            angle=a+(twig-1.5)*.37
            xx,yy,zz=end
            tip=(xx+math.cos(angle)*.23,yy+rng.uniform(.03,.31),zz+math.sin(angle)*.23)
            model.rod("bark",end,tip,.008,.003,5)
    model.flush()


clock=Model("beacon")
clock.lathe("limestone",0,0,[(0,0),(.82,0),(.82,.11),(.74,.11),(.74,.19),(.68,.19),(.68,.28),(0,.28)],32)
clock.lathe("brick",0,0,[(.65,.25),(.65,.50),(.53,.57),(.42,2.68),(.55,2.78),(.55,2.91)],16)
clock.lathe("trim",0,0,[(.53,2.65),(.55,2.73),(.65,2.76),(.65,2.79),(.61,2.89),(.61,2.92)],32)
clock.lathe("zinc",0,0,[(.60,3.40),(.61,3.47),(.54,3.59),(.38,3.68),(.24,3.85),(.07,4.15),(0,4.15)],32)
clock.lathe("brass",0,0,[(.09,4.13),(.105,4.18),(.051,4.23),(.041,4.36),(0,4.40)],20)
for i in range(16):
    a=i*TAU/16
    xx,zz=.478*math.cos(a),.478*math.sin(a)
    clock.rod("black",(xx,2.92,zz),(xx,3.43,zz),.024,.024,6)
    clock.rod("zinc",(.61*math.cos(a),3.45,.61*math.sin(a)),(.395*math.cos(a),3.68,.395*math.sin(a)),.009,.008,5)
clock.lathe("interior",0,0,[(.44,2.95),(.44,3.40)],32)
for side in [-1,1]:
    for y in [.66,1.06,1.46,1.86,2.26]:
        clock.block("trim",0,y,side*(.548-.037*y),.245,.29,.045)
        clock.block("glass",0,y,side*(.573-.037*y),.151,.217,.020)
clock.flush()

ferry=Model("ferry")
sections=[(-1.73,.025),(-1.35,.32),(-.72,.47),(.63,.48),(1.09,.40),(1.51,.15),(1.68,.045)]
verts=[(sign*w*scale,y,z) for scale,y in [(.68,-.17),(1,-.043),(.92,.12)] for z,w in sections for sign in [-1,1]]
n=len(sections)*2
faces=[]
for k in range(2):
    for j in range(len(sections)-1):
        for side in (0,1):
            i=j*2+side+k*n
            faces.append((i,i+2,i+2+n,i+n))
ferry.mesh("zinc",verts,faces+[tuple(n*2+j for j in range(0,n,2))+tuple(n*2+j for j in range(n-1,0,-2))])
ferry.block("trim",0,.225,-.20,.69,.25,1.38)
ferry.block("zinc",0,.378,-.21,.78,.053,1.49)
ferry.block("trim",0,.400,-.35,.53,.033,.94)
for side in [-1,1]:
    for j in range(6):
        ferry.block("interior",side*.353,.24,-.74+j*.205,.022,.128,.141)
    for j in range(12):
        z=-1.26+j*.215
        ferry.rod("brass",(side*.42,.091,z),(side*.42,.227,z),.011,.009,5)
    ferry.rod("brass",(side*.42,.223,-1.27),(side*.42,.223,1.18),.011,.010,5)
ferry.rod("steel",(0,.4,.44),(0,.806,.44),.020,.009,8)
ferry.rod("brass",(0,.67,.44),(.15,.67,.44),.012,.007,6)
ferry.flush()

# Copper cupola over the Romanesque nave. Rib geometry follows a meridian
# of the dome. Each clerestory window has a second, recessed inner order.
m=Model("cupola")
m.lathe('limestone',0,0,[(0,0),(1.52,0),(1.52,.17),(1.34,.24),(1.34,1.28),(1.48,1.36),(1.48,1.52),(0,1.52)],64)
for y,r,h in [(.14,1.56,.05),(.27,1.42,.07),(.99,1.38,.04),(1.22,1.43,.07),(1.39,1.55,.06),(1.48,1.52,.04)]:
    m.lathe("trim",0,0,[(r-.14,y),(r,y),(r,y+h),(r-.14,y+h)],64)
for j in range(32):
    a=j*TAU/32
    def point(r,y):return (r*math.cos(a),y,r*math.sin(a))
    if j%2:
        m.rod("trim",point(1.38,.26),point(1.38,1.33),.08,.068,10)
        for y in [.33,1.17]:m.rod("trim",point(1.38,y),point(1.38,y+.08),.106,.106,10)
    else:
        for r,w,mat in [(1.35,.162,'black'),(1.37,.127,'interior')]:
            verts=[(r*math.cos(a)-t*math.sin(a),y,r*math.sin(a)+t*math.cos(a)) for t,y in
                   [(-w,.42),(w,.42)]+[(w*math.cos(k*math.pi/12),.91+w*math.sin(k*math.pi/12)) for k in range(13)]]
            m.mesh(mat,verts,[tuple(reversed(range(len(verts))))])
        m.rod('brass',point(1.38,.4),point(1.38,1.04),.012)
    if not j%2:
        for k in range(16):
            def rib(t):return point(1.435*math.cos(t*1.34/16),1.51+1.73*math.sin(t*1.34/16))
            m.rod("brass",rib(k),rib(k+1),.027,.027,6)
m.lathe("zinc",0,0,[(1.426*math.cos(k*1.34/24),1.51+1.73*math.sin(k*1.34/24)) for k in range(25)],64)
m.lathe('trim',0,0,[(.37,3.17),(.42,3.23),(.41,3.28),(.26,3.32),(.26,3.73),(.34,3.76)],32)
m.lathe('zinc',0,0,[(.36,3.76),(.29,3.85),(.18,4.02),(.055,4.09),(.02,4.42)],32)
m.lathe('brass',0,0,[(.01,4.27),(.08,4.34),(.01,4.41)],16)
m.flush()

# Bake short-range ambient occlusion into the shared modular geometry.
from mathutils.bvhtree import BVHTree
for prefix in ['cupola']+['facade'+str(j) for j in range(6)]:
    meshes=[o.data for o in bpy.context.scene.objects if o.name.startswith(prefix+'__')]
    vs,fs=[],[]
    for mesh in meshes:
        fs.extend(tuple(len(vs)+i for i in p.vertices) for p in mesh.polygons)
        vs.extend(v.co.copy() for v in mesh.vertices)
    tree=BVHTree.FromPolygons(vs,fs)
    rays=[Vector((math.cos(k*2.4)*math.sqrt(1-z*z),math.sin(k*2.4)*math.sqrt(1-z*z),z)) for k in range(24) for z in [(k+.5)/12-1]]
    for mesh in meshes:
        attr=mesh.color_attributes.new(name="occlusion",type='FLOAT_COLOR',domain='POINT')
        for v in mesh.vertices:
            normal=v.normal
            occluded=0
            for ray in rays:
                weight=ray.dot(normal)
                if weight<=0:continue
                d=tree.ray_cast(v.co+normal*.001,ray,.22)[3]
                if d is not None:occluded+=weight*(1-d/.22)
            ao=max(.18,1-.14*occluded)
            attr.data[v.index].color=(ao,ao,ao,1)
bpy.ops.export_scene.gltf(filepath="metropolis/harbour.glb",export_format="GLB",export_vertex_color="ACTIVE")
