import bpy, math, os
from mathutils import Vector
from pathlib import Path
OUT = str(Path(__file__).resolve().parent)
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=96
sc.render.resolution_x=900; sc.render.resolution_y=1125; sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.58,.61,.66,1); sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5
char=bpy.data.collections.new('CHARACTER - Milo'); sc.collection.children.link(char); stage=bpy.data.collections.new('PREVIEW STAGE - hide for scene use'); sc.collection.children.link(stage)
def put(o,col=char):
 for c in list(o.users_collection): c.objects.unlink(o)
 col.objects.link(o); return o
def mat(n,c,r=.48):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; return m
skin=mat('Skin - peach',(.68,.38,.27),.5); hair=mat('Hair - chestnut',(.13,.046,.022),.42); hairlight=mat('Hair strand highlights',(.23,.09,.045),.45)
shirt=mat('Shirt - mustard and navy woven stripes',(.9,.62,.26),.68)
n=shirt.node_tree.nodes; l=shirt.node_tree.links; bs=n.get('Principled BSDF'); tc=n.new('ShaderNodeTexCoord'); wave=n.new('ShaderNodeTexWave'); wave.wave_type='BANDS'; wave.bands_direction='Z'; wave.inputs['Scale'].default_value=2.65; wave.inputs['Distortion'].default_value=0; ramp=n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position=0.0; ramp.color_ramp.elements[0].color=(.018,.045,.10,1); ramp.color_ramp.elements[1].position=.47; ramp.color_ramp.elements[1].color=(.018,.045,.10,1); stripe=ramp.color_ramp.elements.new(.53); stripe.color=(.95,.56,.14,1); end=ramp.color_ramp.elements.new(1.0); end.color=(.95,.56,.14,1); l.new(tc.outputs['Generated'],wave.inputs['Vector']); l.new(wave.outputs['Color'],ramp.inputs['Fac']); l.new(ramp.outputs['Color'],bs.inputs['Base Color'])
denim=mat('Overalls - deep blue denim',(.025,.085,.20),.78); seam=mat('Denim stitch - golden thread',(.64,.47,.27),.72); button=mat('Antique brass buttons',(.48,.32,.14),.35); red=mat('Sneakers - muted brick red',(.36,.035,.025),.60); ivory=mat('Sneaker rubber, laces and toe caps',(.92,.87,.77),.55); white=mat('Eye whites',(.98,.90,.79),.25); iris=mat('Brown irises',(.20,.072,.025),.22); pupil=mat('Pupils',(.018,.009,.006),.18); sparkle=mat('Eye catchlights',(.99,.96,.87),.12); mouth=mat('Smile',(.30,.085,.055),.5)
floor_mat=mat('Warm neutral studio',(.72,.70,.67),.85)
def orb(nm,loc,scal,m,seg=48,rings=32):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,radius=1,location=loc); o=bpy.context.object; o.name=nm; o.scale=scal; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return put(o)
def capsule(nm,a,b,rx,ry,matl):
 a,b=Vector(a),Vector(b); d=b-a; mid=(a+b)/2
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1,location=mid); o=bpy.context.object; o.name=nm; o.scale=(rx,ry,d.length*.60); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(matl)
 for f in o.data.polygons:f.use_smooth=True
 return put(o)
def curve(nm,pts,matl,w=.01,radii=None):
 cu=bpy.data.curves.new(nm,'CURVE'); cu.dimensions='3D'; cu.resolution_u=16; cu.bevel_depth=w; cu.bevel_resolution=4
 sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
 for i,(bp,p) in enumerate(zip(sp.bezier_points,pts)):
  bp.co=p; bp.handle_left_type='AUTO'; bp.handle_right_type='AUTO'; bp.radius=(radii[i] if radii else 1)
 o=bpy.data.objects.new(nm,cu); char.objects.link(o); o.data.materials.append(matl); return o
def box(nm,loc,dim,m,bevel=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=nm; o.dimensions=dim; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); b=o.modifiers.new('Soft stitched tailoring','BEVEL'); b.width=bevel; b.segments=4; o.modifiers.new('Weighted normals','WEIGHTED_NORMAL'); return put(o)
def loft(name, rings, material):
    """Build a continuous, capped garment from elliptical cross sections."""
    vertices = []
    sides = 32
    for x, y, z, width, depth in rings:
        for index in range(sides):
            angle = math.tau * index / sides
            vertices.append((x + width * math.cos(angle),
                             y + depth * math.sin(angle), z))
    faces = [tuple(reversed(range(sides)))]
    for row in range(len(rings) - 1):
        base = row * sides
        for index in range(sides):
            a = base + index
            b = base + (index + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    last = len(vertices) - sides
    faces.append(tuple(range(last, len(vertices))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    obj = bpy.data.objects.new(name, mesh)
    char.objects.link(obj)
    modifier = obj.modifiers.new('Smooth garment silhouette', 'SUBSURF')
    modifier.levels = 2
    return obj
# Dedicated rig hierarchy; meshes remain separate for editability.
bpy.ops.object.armature_add(location=(0,0,0)); rig=bpy.context.object; rig.name='Milo_Rig'; rig.data.name='Milo child rig - neutral base'; bpy.ops.object.mode_set(mode='EDIT'); eb=rig.data.edit_bones; eb.remove(eb[0])
def bone(nm,a,b,par=None):
 q=eb.new(nm); q.head=a; q.tail=b
 if par:q.parent=eb[par]
for nm,a,b,par in [('root',(0,0,.06),(0,0,.18),None),('pelvis',(0,0,.68),(0,0,.82),'root'),('spine',(0,0,.78),(0,0,1.08),'pelvis'),('neck',(0,0,1.06),(0,0,1.18),'spine'),('head',(0,0,1.16),(0,0,1.48),'neck')]:bone(nm,a,b,par)
for s,x in [('L',-.19),('R',.19)]:
 bone('upper_arm.'+s,(x,0,1.02),(x*1.65,0,.82),'spine'); bone('forearm.'+s,(x*1.65,0,.82),(x*2.05,0,.61),'upper_arm.'+s); bone('hand.'+s,(x*2.05,0,.61),(x*2.12,0,.53),'forearm.'+s); bone('thigh.'+s,(x*.6,0,.72),(x*.65,0,.41),'pelvis'); bone('shin.'+s,(x*.65,0,.41),(x*.67,0,.12),'thigh.'+s); bone('foot.'+s,(x*.67,0,.12),(x*.67,-.16,.07),'shin.'+s)
bpy.ops.object.mode_set(mode='OBJECT'); put(rig)
# Shirted torso; overlap joins are deliberately soft and substantial.
orb('Shirt torso',(0,0,.92),(.235,.16,.245),shirt); orb('Neck',(0,0,1.115),(.09,.09,.11),skin); orb('Ribbed shirt collar',(0,-.006,1.105),(.118,.12,.045),shirt)
# Head shape, ears and cheeks, facing camera along -Y.
orb('Head',(0,0,1.39),(.272,.235,.285),skin)
for x,s in [(-.257,'L'),(.257,'R')]:
 orb('Ear.'+s,(x,-.004,1.37),(.061,.052,.085),skin); orb('Ear inner.'+s,(x*1.08,-.048,1.375),(.025,.01,.041),mat('Ear warmth '+s,(.50,.21,.16),.55))
# Soft chestnut hair cap and deliberately varied sweeping locks (no uniform grid clumps).
orb('Hair cap',(0,.016,1.585),(.286,.247,.17),hair)
locks=[([(-.23,-.15,1.63),(-.19,-.23,1.68),(-.10,-.245,1.67),(-.04,-.24,1.60)],[.25,1,.8,.05]),([(-.12,-.13,1.68),(-.08,-.22,1.73),(.02,-.24,1.69),(.08,-.24,1.59)],[.1,1,.9,.05]),([(0,-.15,1.69),(.08,-.22,1.74),(.17,-.22,1.68),(.13,-.24,1.59)],[.1,1,.7,.05]),([(.12,-.13,1.64),(.20,-.19,1.70),(.24,-.16,1.65),(.18,-.23,1.57)],[.1,.85,.8,.04]),([(-.25,-.07,1.55),(-.29,-.10,1.47),(-.27,-.12,1.37)],[.7,.9,.15]),([(.25,-.06,1.54),(.29,-.09,1.47),(.27,-.10,1.37)],[.7,.9,.15])]
for i,(pts,rs) in enumerate(locks):curve('Swept sculpted hair lock %02d'%i,pts,hairlight if i in (1,4) else hair,.018,rs)
# Facial expression: big but naturally layered eyes, brows, soft nose and smile.
for x,s in [(-.09,'L'),(.09,'R')]:
 orb('Eye surround.'+s,(x,-.208,1.397),(.057,.028,.067),mat('Warm eyelid '+s,(.55,.28,.20),.5)); orb('Eye white.'+s,(x,-.231,1.397),(.043,.021,.052),white); orb('Iris.'+s,(x+.004,-.25,1.397),(.027,.014,.033),iris); orb('Pupil.'+s,(x+.005,-.261,1.398),(.015,.009,.022),pupil); orb('Catchlight.'+s,(x-.006,-.269,1.414),(.008,.005,.010),sparkle,24,16)
 curve('Eyebrow.'+s,[(x-.04,-.216,1.476),(x,-.237,1.492),(x+.04,-.216,1.478)],hair,.012)
orb('Nose bridge',(0,-.224,1.34),(.022,.025,.046),skin); orb('Nose tip',(0,-.242,1.326),(.032,.025,.022),skin); curve('Gentle smile',[(-.055,-.215,1.285),(-.03,-.233,1.273),(0,-.239,1.27),(.03,-.233,1.273),(.055,-.215,1.285)],mouth,.006)
# Sleeves: striped shirt material continues down both complete sleeves.
for s,x in [('L',-.23),('R',.23)]:
    sleeve = loft('Continuous striped sleeve.' + s, [
        (x*2.03, -.015, .61, .061, .063),
        (x*1.96, -.015, .65, .066, .075),
        (x*1.68, -.008, .75, .076, .080),
        (x*1.43, -.005, .85, .091, .096),
        (x*1.11, 0, .98, .095, .104),
        (x*.76, 0, 1.06, .063, .074),
    ], shirt)
    orb('Mustard cuff.' + s, (x*2.01, -.015, .625), (.067,.073,.032),
        mat('Mustard knit cuff ' + s, (.88,.57,.22), .68))
    orb('Palm.' + s, (x*2.06,-.024,.567), (.045,.036,.061), skin)
    for digit in range(4):
        offset = (digit - 1.5) * .018
        capsule('Finger %d.%s' % (digit + 1, s),
                (x*2.06+offset, -.034,.553),
                (x*2.07+offset, -.041,.500+abs(offset)*.4), .011,.013,skin)
    capsule('Thumb.' + s, (x*1.95,-.034,.579), (x*1.87,-.045,.535), .014,.015,skin)
# Denim bib, straps, waist and tailored long trouser legs with seam details.
box('Denim bib',(0,-.16,.925),(.285,.075,.235),denim,.055); box('Bib pocket',(0,-.204,.90),(.102,.018,.076),denim,.012)
for s,x in [('L',-.104),('R',.104)]:
    curve('Shoulder strap.' + s, [
        (x,-.214,.937), (x,-.172,1.034), (x*1.17,-.02,1.128),
        (x*1.08,.119,1.049), (x*.76,.153,.901)
    ], denim, .028)
    orb('Brass strap button.' + s, (x,-.238,.957), (.017,.009,.017), button,24,16)
    box('Back patch pocket.' + s,(x*.96,.148,.706),(.12,.029,.105),denim,.016)
box('Back denim panel',(0,.114,.903),(.255,.079,.24),denim,.054)
curve('Bib pocket topstitch', [
    (-.046,-.215,.929),(-.045,-.216,.877),(0,-.216,.866),
    (.045,-.216,.877),(.046,-.215,.929)
], seam,.002)
# overall waist and front fly seam
box('Overall waist',(0,-.01,.765),(.39,.275,.12),denim,.045); curve('Front fly seam',[(0,-.162,.79),(0,-.166,.70),(0,-.15,.64)],seam,.003)
for s,x in [('L',-.108),('R',.108)]:
    center = x * 1.03
    loft('Continuous denim trouser leg.' + s, [
        (center,-.009,.134,.081,.087),
        (center,-.009,.16,.090,.098),
        (center,-.001,.22,.089,.102),
        (center,0,.36,.091,.105),
        (center,0,.44,.101,.11),
        (center,.007,.56,.108,.118),
        (center,.006,.68,.115,.126),
        (x*.84,.002,.758,.107,.122),
    ], denim)
    cuff = mat('Turned denim ' + s, (.06,.135,.22), .8)
    loft('Turned cuff.' + s, [
        (center,-.009,.137,.082,.091),(center,-.009,.143,.098,.107),
        (center,-.009,.183,.098,.107),(center,-.009,.19,.087,.100),
    ], cuff)
    curve('Outer leg topstitch.' + s, [
        (x*1.87,-.073,.67),(x*1.87,-.059,.46),(x*1.76,-.057,.20)
    ], seam,.0014)
# Child sneakers, white cup soles and toe panels, red canvas, visible laces.
for s,x in [('L',-.075),('R',.075)]:
 orb('Rubber sole.'+s,(x,-.045,.075),(.106,.17,.038),ivory); orb('Red sneaker upper.'+s,(x,-.035,.125),(.097,.15,.07),red); orb('White toe cap.'+s,(x,-.151,.131),(.072,.057,.046),ivory); orb('Tongue.'+s,(x,-.03,.188),(.038,.063,.023),ivory)
 for j in range(3):
  z=.177-j*.018; curve('Lace %s.%d'%(s,j),[(x-.027,-.076,z),(x+.027,-.081,z-.006)],ivory,.005)
# Minimal preview environment.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,.036)); floor=put(bpy.context.object,stage); floor.name='Studio floor'; floor.data.materials.append(floor_mat)
def light(nm,pos,power,color,size,target):
 bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.name=nm; o.data.energy=power; o.data.color=color; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler(); put(o,stage)
light('Softbox key',(-2.4,-3.3,3.0),420,(1,.83,.69),2.8,(0,0,.85)); light('Soft fill',(2.3,-2.6,2.1),280,(.75,.84,1),2.4,(0,0,.9)); light('Hair rim',(0,1.8,2.7),360,(1,.70,.48),2,(0,0,1))
bpy.ops.object.camera_add(location=(1.43,-4.40,1.36)); cam=bpy.context.object; cam.name='Full body preview camera'; cam.data.lens=58; cam.rotation_euler=(Vector((0,0,.87))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam; put(cam,stage)
sc.render.filepath=os.path.join(OUT,'Milo_Storybook_Boy_Preview.png'); sc.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'Milo_Storybook_Boy.blend')); bpy.ops.render.render(write_still=True)

