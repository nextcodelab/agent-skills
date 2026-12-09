import bpy
import math
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
character = bpy.data.collections.new("CHARACTER - Amara")
studio = bpy.data.collections.new("PREVIEW STAGE")
scene.collection.children.link(character)
scene.collection.children.link(studio)

def place(obj, collection):
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    collection.objects.link(obj)
    return obj

def material(name, color, roughness=.52):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat

skin = material('Warm umber skin', (.40,.165,.090))
skin.node_tree.nodes.get('Principled BSDF').inputs['Subsurface Weight'].default_value = .08
hair = material('Espresso hair', (.031,.013,.009), .37)
hair_lit = material('Chestnut hair highlights', (.060,.024,.013), .44)
linen = material('Deep teal dress linen', (.027,.205,.183), .78)
trim = material('Teal woven binding', (.017,.12,.11), .72)
stitch = material('Muted gold embroidery', (.65,.39,.14), .69)
thread = material('Soft sage embroidery', (.29,.47,.27), .71)
shoe = material('Brown leather flats', (.17,.065,.037))
sole = material('Dark shoe soles', (.056,.031,.021))
eye_white = material('Warm eye whites', (.88,.76,.65), .30)
iris = material('Hazel brown irises', (.27,.107,.027), .24)
pupil = material('Deep pupil', (.012,.006,.004), .2)
light_dot = material('Eye catchlight', (.99,.96,.87), .22)
lip = material('Warm rose lip', (.33,.090,.077))
smile = material('Smile line', (.145,.032,.026))
floor = material('Powder green backdrop', (.36,.48,.43), .86)

def orb(name, location, scale, mat, dest=character):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return place(obj, dest)

def line(name, points, mat, radius, scales=None, closed=False):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 14
    data.bevel_depth = radius
    data.bevel_resolution = 4
    spline = data.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    spline.use_cyclic_u = closed
    for i, (point, coords) in enumerate(zip(spline.bezier_points, points)):
        point.co = coords
        point.handle_left_type = point.handle_right_type = 'AUTO'
        if scales:
            point.radius = scales[i]
    obj = bpy.data.objects.new(name, data)
    data.materials.append(mat)
    character.objects.link(obj)
    return obj

def loft(name, rings, mat, pleats=0):
    count = 96 if pleats else 40
    vertices = []
    for x, y, z, rx, ry, folds in rings:
        for i in range(count):
            angle = i * math.tau / count
            ripple = 1 + folds * math.cos(pleats * angle + (z-.8)*.85)
            vertices.append((x+rx*ripple*math.cos(angle), y+ry*ripple*math.sin(angle), z))
    faces = [tuple(reversed(range(count)))]
    for row in range(len(rings)-1):
        for i in range(count):
            a = row*count+i
            b = row*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    faces.append(tuple(range(len(vertices)-count,len(vertices))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    character.objects.link(obj)
    sub = obj.modifiers.new('Smooth tailoring', 'SUBSURF')
    sub.levels = 2
    return obj

# A single dress shell runs from the floor-facing hem up to the collar.
loft('Long linen dress', [
    (0,0,.24,.347,.235,.042),(0,0,.255,.350,.238,.044),
    (0,0,.35,.335,.228,.043),(0,.004,.54,.298,.198,.040),
    (0,.009,.75,.253,.175,.027),(0,.007,.91,.204,.141,.012),
    (0,0,1.04,.170,.122,0),(0,-.006,1.15,.164,.122,0),
    (0,-.013,1.28,.191,.139,0),(0,-.005,1.38,.217,.131,0),
    (0,0,1.445,.185,.109,0),(0,0,1.492,.088,.081,0),
    (0,0,1.500,.079,.077,0)], linen, 11)
loft('Waist sash', [(0,0,1.032,.174,.129,0),(0,0,1.038,.179,.133,0),
    (0,0,1.078,.177,.131,0),(0,0,1.087,.170,.125,0)], trim)
line('Round neckline binding', [(x,y,1.491) for x,y in
     [(0,-.088),(.067,-.057),(.087,0),(.060,.060),(0,.084),(-.060,.060),(-.087,0),(-.067,-.057)]],
     trim,.008,closed=True)
for row, z in enumerate([.279,.304]):
    coords = []
    for i in range(96):
        a = i * math.tau/96
        size = 1+.038*math.cos(11*a+(z-.8)*.85)
        coords.append((.348*size*math.cos(a),.239*size*math.sin(a),z))
    line('Hem embroidery %d' % row,coords,stitch if row==0 else thread,.0025,closed=True)
for i in range(-4,5):
    x=i*.027
    z=1.390+abs(i)*.010
    y=-.140+.90*x*x
    line('Embroidered leaf %d' % i,[(x-.010,y,z-.012),(x,y-.002,z+.002),(x+.010,y,z+.012)],
         stitch,.003,[.4,1,.32])

for side in (-1,1):
    side_name = 'L' if side > 0 else 'R'
    loft('Long sleeve ' + side_name, [
        (side*.366,-.044,.921,.042,.045,0),(side*.363,-.041,.955,.048,.047,0),
        (side*.330,-.020,1.041,.051,.053,0),(side*.291,-.006,1.153,.058,.063,0),
        (side*.242,0,1.282,.071,.081,0),(side*.199,.002,1.372,.076,.081,0),
        (side*.169,.001,1.421,.050,.055,0)], linen)
    loft('Bound cuff ' + side_name, [
        (side*.370,-.044,.918,.043,.047,0),(side*.368,-.044,.924,.049,.050,0),
        (side*.364,-.042,.959,.050,.051,0),(side*.363,-.041,.965,.046,.048,0)], trim)
    orb('Hand ' + side_name,(side*.377,-.052,.888),(.037,.026,.053),skin)
    for finger in range(4):
        spread = (finger-1.5)*.014
        line('Finger %d %s' % (finger+1,side_name),
             [(side*.377+spread,-.052,.882),(side*.383+spread,-.063,.850),
              (side*.384+spread,-.071,.827+abs(spread)*.35)],skin,.010,[1,1,.68])
    line('Thumb ' + side_name,[(side*.354,-.053,.900),(side*.341,-.068,.878),
         (side*.344,-.075,.856)],skin,.013,[1,1,.65])
    orb('Ankle ' + side_name,(side*.122,.007,.199),(.052,.056,.099),skin)
    orb('Leather flat ' + side_name,(side*.122,-.060,.112),(.077,.133,.070),shoe)
    orb('Flat sole ' + side_name,(side*.122,-.060,.058),(.079,.136,.018),sole)
    line('Toe seam ' + side_name,[(side*.122-.055,-.148,.124),
         (side*.122,-.176,.143),(side*.122+.055,-.148,.124)],sole,.0024)

orb('Neck',(0,.006,1.528),(.074,.074,.113),skin)
loft('Sculpted adult head',[
    (0,-.047,1.570,.048,.046,0),(0,-.037,1.586,.068,.065,0),
    (0,-.016,1.625,.105,.098,0),(0,-.003,1.677,.136,.117,0),
    (0,.001,1.744,.148,.126,0),(0,.006,1.821,.148,.128,0),
    (0,.012,1.877,.127,.112,0),(0,.013,1.914,.068,.072,0),
    (0,.013,1.933,.026,.032,0)],skin)
ear_inner=material('Ear warmth',(.295,.091,.064))
for side in (-1,1):
    x=side*.139
    orb('Ear',(x,.007,1.733),(.030,.025,.049),skin)
    orb('Inner ear',(x+side*.006,-.014,1.733),(.014,.007,.027),ear_inner)
    ex=side*.058
    orb('Eye',(ex,-.108,1.754),(.038,.024,.028),eye_white)
    orb('Iris',(ex+.003,-.128,1.754),(.018,.008,.021),iris)
    orb('Pupil',(ex+.003,-.135,1.754),(.010,.004,.014),pupil)
    orb('Catchlight',(ex-.002,-.139,1.763),(.004,.002,.005),light_dot)
    line('Upper lash line',[(ex-.037,-.114,1.755),(ex-.018,-.128,1.777),
         (ex+.010,-.132,1.782),(ex+.037,-.111,1.758)],hair,.0036,[.42,1,1,.33])
    line('Soft brow',[(ex-.037,-.111,1.795),(ex-.012,-.123,1.809),
         (ex+.016,-.117,1.810),(ex+.036,-.105,1.799)],hair,.006,[.43,1,.78,.19])

orb('Nose bridge',(0,-.118,1.719),(.017,.018,.038),skin)
orb('Nose tip',(0,-.138,1.703),(.023,.018,.016),skin)
line('Lower lip',[(-.034,-.115,1.657),(0,-.127,1.644),(.034,-.115,1.657)],lip,.006,[.15,1,.15])
line('Gentle smile',[(-.038,-.113,1.661),(0,-.129,1.650),(.038,-.113,1.661)],smile,.003,[.18,1,.18])
for side in (-1,1):
    for i in range(5):
        orb('Freckle',(side*(.068+.008*i),-.117+.002*i,1.702+.008*math.sin(i*2)),
            (.002,.0015,.0019),ear_inner)

# Swept hair and a low bun frame the face and keep the ears visible.
orb('Back swept hair',(0,.067,1.816),(.154,.127,.163),hair)
orb('Crown',(.002,.022,1.905),(.152,.135,.079),hair)
orb('Low bun',(.028,.166,1.655),(.094,.084,.083),hair)
for i in range(14):
    t=i/13
    line('Sculpted swept fringe %02d' % i,[
        (.075+.016*t,-.019,1.966-.047*t),
        (.009-.036*t,-.088-.014*t,1.967-.074*t),
        (-.075-.051*t,-.103,1.935-.066*t),
        (-.138-.010*t,-.048,1.852-.058*t),
    ],hair_lit if i%4==0 else hair,.011,[.30,1,.9,.06])
for i in range(7):
    t=i/6
    line('Right swept hair %02d' % i,[
        (.057,-.028,1.971-.033*t),(.102+.018*t,-.073,1.936-.044*t),
        (.142+.008*t,-.054,1.876-.080*t),(.133+.013*t,.021,1.800-.029*t),
    ],hair_lit if i%3==0 else hair,.012,[.2,.87,1,.06])
for i in range(9):
    a=i*math.tau/9
    line('Bun groove %02d' % i,[(.028+.074*math.cos(a),.192,1.655+.068*math.sin(a)),
         (.028+.055*math.cos(a+.6),.234,1.655+.055*math.sin(a+.6)),
         (.031,.248,1.655)],hair_lit,.003,[.2,1,.05])

bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,.040))
ground=place(bpy.context.object,studio)
ground.name='Studio floor'
ground.data.materials.append(floor)

def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

def softbox(name, pos, power, size, color):
    light=bpy.data.lights.new(name,'AREA')
    light.energy=power
    light.shape='DISK'
    light.size=size
    light.color=color
    obj=bpy.data.objects.new(name,light)
    studio.objects.link(obj)
    obj.location=pos
    aim(obj,(0,0,1.08))

softbox('Warm key',(-2.1,-3.2,3.3),320,2.5,(1,.88,.76))
softbox('Soft front fill',(2.4,-2.4,1.9),130,2.8,(.75,.88,1))
softbox('Hair rim',(1.6,1.8,3.1),280,2.1,(1,.79,.61))
camera=bpy.data.objects.new('Portrait camera',bpy.data.cameras.new('Portrait camera'))
studio.objects.link(camera)
camera.location=(1.38,-5.3,1.64)
camera.data.type='ORTHO'
camera.data.ortho_scale=2.20
aim(camera,(0,0,1.01))
scene.camera=camera
scene.world=bpy.data.worlds.new('Studio atmosphere')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.35
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=900
scene.render.resolution_y=1150
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.render.filepath='//Amara_Preview.png'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Amara_Storybook_Woman.blend'))
bpy.ops.render.render(write_still=True)

