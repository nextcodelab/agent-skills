import bpy
import math
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
character = bpy.data.collections.new("CHARACTER - Jonas")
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

skin = material('Warm umber skin', (.51,.265,.145))
skin.node_tree.nodes.get('Principled BSDF').inputs['Subsurface Weight'].default_value = .08
hair = material('Espresso hair', (.035,.020,.013), .37)
hair_lit = material('Chestnut hair highlights', (.075,.046,.025), .44)
shirt = material('Rust cotton overshirt', (.44,.095,.043), .74)
binding = material('Warm rust collar and cuffs', (.31,.058,.026), .75)
trousers = material('Dark olive trousers', (.092,.123,.084), .81)
buttons = material('Dark wooden buttons', (.13,.064,.028), .51)
undershirt = material('Oat cotton undershirt', (.79,.66,.49), .80)
shoe = material('Brown leather flats', (.17,.065,.037))
sole = material('Dark shoe soles', (.056,.031,.021))
eye_white = material('Warm eye whites', (.88,.76,.65), .30)
iris = material('Hazel brown irises', (.27,.107,.027), .24)
pupil = material('Deep pupil', (.012,.006,.004), .2)
light_dot = material('Eye catchlight', (.99,.96,.87), .22)
lip = material('Warm rose lip', (.33,.090,.077))
smile = material('Smile line', (.145,.032,.026))
floor = material('Powder green backdrop', (.52,.44,.35), .86)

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

# Tailored overshirt with a short open collar and patch pocket.
loft('Overshirt body',[
    (0,0,.89,.198,.125,0),(0,0,.914,.218,.133,0),
    (0,0,1.05,.215,.142,0),(0,0,1.20,.228,.151,0),
    (0,0,1.36,.264,.147,0),(0,0,1.427,.236,.126,0),
    (0,0,1.492,.099,.085,0),(0,0,1.505,.083,.080,0)
],shirt)
orb('Undershirt at neckline',(0,-.078,1.461),(.071,.037,.050),undershirt)
for side in (-1,1):
    line('Folded collar',[(side*.083,-.011,1.509),(side*.086,-.091,1.479),
         (side*.114,-.118,1.410),(side*.047,-.146,1.429)],binding,.014,[.55,1,.85,.29])
loft('Overshirt hem',[
    (0,0,.900,.197,.128,0),(0,0,.909,.212,.136,0),
    (0,0,.928,.220,.139,0),(0,0,.936,.215,.135,0)],binding)
line('Front placket',[(0,-.145,.921),(0,-.150,1.09),(0,-.159,1.28),(0,-.143,1.425)],binding,.011)
for index in range(5):
    height=.966+index*.105
    orb('Wooden button',(0,-.157-.004*index/4,height),(.010,.004,.010),buttons)
line('Chest pocket stitching',[(.081,-.144,1.301),(.082,-.147,1.225),(.130,-.142,1.215),
     (.177,-.120,1.229),(.177,-.117,1.301),(.081,-.144,1.301)],binding,.0035)

for side in (-1,1):
    side_name = 'L' if side > 0 else 'R'
    x = side*.119
    loft('Straight trouser leg ' + side_name,[
        (x,-.005,.143,.083,.101,0),(x,-.005,.161,.093,.107,0),
        (x,0,.255,.093,.108,0),(x,.007,.471,.098,.116,0),
        (x,.011,.672,.106,.125,0),(side*.105,0,.866,.115,.137,0),
        (side*.100,0,.968,.101,.119,0)],trousers)
    line('Trouser side seam ' + side_name,[(x+side*.081,-.046,.165),
         (x+side*.089,-.049,.48),(x+side*.101,-.056,.838)],trousers,.004)
    loft('Overshirt sleeve ' + side_name,[
        (side*.390,-.041,.916,.049,.047,0),(side*.384,-.038,.958,.053,.053,0),
        (side*.350,-.023,1.057,.060,.062,0),(side*.311,-.005,1.179,.066,.072,0),
        (side*.264,0,1.299,.084,.088,0),(side*.208,.001,1.413,.086,.086,0)
    ],shirt)
    loft('Wrist cuff ' + side_name,[
        (side*.394,-.042,.901,.047,.045,0),(side*.391,-.042,.910,.054,.053,0),
        (side*.382,-.038,.969,.056,.055,0),(side*.380,-.037,.973,.049,.048,0)
    ],binding)
    orb('Hand ' + side_name,(side*.401,-.052,.865),(.043,.033,.057),skin)
    for finger in range(4):
        shift=(finger-1.5)*.017
        line('Finger %d %s' % (finger+1,side_name),[
            (side*.403+shift,-.052,.853),(side*.410+shift,-.063,.820),
            (side*.409+shift,-.070,.790+abs(shift)*.32)],skin,.012,[1,1,.67])
    line('Thumb ' + side_name,[(side*.371,-.055,.881),
         (side*.359,-.070,.852),(side*.362,-.079,.832)],skin,.014,[1,1,.63])
    orb('Leather shoe ' + side_name,(x,-.066,.111),(.088,.155,.083),shoe)
    orb('Sole ' + side_name,(x,-.070,.055),(.092,.160,.018),sole)
    for lace in range(3):
        y=-.087-.021*lace
        line('Shoe lace %s %d' % (side_name,lace),
             [(x-.031,y,.169),(x,y-.005,.184),(x+.031,y-.011,.170)],sole,.0032)
orb('Neck',(0,.006,1.528),(.086,.080,.112),skin)
loft('Sculpted adult head',[
    (0,-.047,1.570,.048,.046,0),(0,-.037,1.586,.079,.067,0),
    (0,-.016,1.625,.121,.104,0),(0,-.003,1.677,.145,.117,0),
    (0,.001,1.744,.148,.126,0),(0,.006,1.821,.148,.128,0),
    (0,.012,1.877,.127,.112,0),(0,.013,1.914,.068,.072,0),
    (0,.013,1.933,.026,.032,0)],skin)
ear_inner=material('Ear warmth',(.295,.091,.064))
for side in (-1,1):
    x=side*.139
    orb('Ear',(x,.007,1.733),(.030,.025,.049),skin)
    orb('Inner ear',(x+side*.006,-.014,1.733),(.014,.007,.027),ear_inner)
    ex=side*.058
    orb('Eye',(ex,-.108,1.754),(.035,.024,.024),eye_white)
    orb('Iris',(ex+.003,-.128,1.754),(.016,.008,.018),iris)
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

# Short, swept chestnut hair with tapered sides and a curved hairline.
orb('Tapered back hair',(0,.072,1.827),(.151,.109,.116),hair)
orb('Short crown',(.004,.021,1.891),(.151,.127,.074),hair)
for i in range(15):
    t=i/14
    line('Swept hair ridge %02d' % i,[
        (.102-.040*t,.044,1.958-.011*t),
        (.039-.050*t,-.050,1.964-.018*t),
        (-.036-.051*t,-.101,1.945-.021*t),
        (-.123-.020*t,-.075,1.902-.037*t),
    ],hair_lit if i%4==0 else hair,.009,[.21,1,.87,.06])
for side in (-1,1):
    line('Short sideburn', [
        (side*.139,-.039,1.883),(side*.146,-.036,1.818),(side*.145,-.027,1.766)
    ],hair,.013,[.9,1,.06])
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
scene.render.filepath='//Jonas_Preview.png'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Jonas_Storybook_Man.blend'))
bpy.ops.render.render(write_still=True)

