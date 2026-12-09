import bpy, math, os
from mathutils import Vector, Matrix
OUT=r"C:\Users\Robel\Documents\GitHub\github-nextcode\agent-skills\media-tools-skills\assets\characters\Noah"
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE' if bpy.app.version >= (5,0,0) else 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples=24
sc.render.resolution_x=768; sc.render.resolution_y=1024; sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='AgX'
sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.33,.39,.47,1); sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
char=bpy.data.collections.new('CHARACTER - Noah'); sc.collection.children.link(char)
stage=bpy.data.collections.new('PREVIEW STAGE - optional'); sc.collection.children.link(stage)
def put(o,col=char):
    for c in list(o.users_collection): c.objects.unlink(o)
    col.objects.link(o); return o
def mat(n,c,r=.48,metal=0):
    m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=metal; return m
skin=mat('Skin - warm peach',(.64,.34,.22)); hair=mat('Hair - chestnut brown',(.16,.065,.025),.4); hairlite=mat('Hair ties - coral',(.82,.17,.12),.42)
top=mat('Shirt - golden and navy woven stripes',(.88,.55,.20));nd=top.node_tree.nodes; ln=top.node_tree.links; bs=nd.get('Principled BSDF'); tc=nd.new('ShaderNodeTexCoord'); wave=nd.new('ShaderNodeTexWave'); wave.wave_type='BANDS'; wave.bands_direction='Z'; wave.inputs['Scale'].default_value=2.2
ramp=nd.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color=(.07,.105,.17,1); ramp.color_ramp.elements[1].color=(.9,.59,.22,1); ln.new(tc.outputs['Generated'],wave.inputs['Vector']); ln.new(wave.outputs['Color'],ramp.inputs['Fac']); ln.new(ramp.outputs['Color'],bs.inputs['Base Color'])
topedge=mat('Collar and cuffs - warm cream',(.98,.78,.40)); pants=mat('Overalls and full-length trousers - denim blue',(.12,.25,.40),.01,.72); shoe=mat('Sneakers - brick red',(.62,.105,.085)); shoedetail=mat('Sneaker toe and laces - warm white',(.91,.87,.77)); eye=mat('Eyes - dark brown',(.025,.013,.012),.25); glint=mat('Eye glints',(.99,.91,.72),.2); mouth=mat('Smile',(.24,.065,.045))
floor_mat=mat('Studio floor',(.68,.72,.76),.8)
def rounded(n,loc,scale,m,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=n; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bevel:
        mod=o.modifiers.new('Soft rounded silhouette','BEVEL'); mod.width=bevel; mod.segments=5; o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return put(o)
def orb(n,loc,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=1,location=loc); o=bpy.context.object; o.name=n; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return put(o)
def curve(n,pts,m,w=.009):
    cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='3D'; cu.resolution_u=12; cu.bevel_depth=w; cu.bevel_resolution=4
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts): p.co=(*v,1)
    o=bpy.data.objects.new(n,cu); char.objects.link(o); o.data.materials.append(m); return o
# Child proportions: large friendly head, compact torso, short limbs, soft rounded forms.
bpy.ops.object.armature_add(location=(0,0,0)); rig=bpy.context.object; rig.name='Noah_Rig'; rig.data.name='Noah child armature'; bpy.ops.object.mode_set(mode='EDIT'); eb=rig.data.edit_bones; eb.remove(eb[0])
def bone(n,a,b,parent=None):
    q=eb.new(n); q.head=a; q.tail=b
    if parent:q.parent=eb[parent]
    return q
bone('root',(0,0,.70),(0,0,.82)); bone('spine',(0,0,.70),(0,0,1.00),'root'); bone('neck',(0,0,.98),(0,0,1.07),'spine'); bone('head',(0,0,1.07),(0,0,1.39),'neck')
for s,x in [('L',-.19),('R',.19)]:
    bone('upper_arm.'+s,(x,0,.94),(x*1.75,0,.75),'spine'); bone('forearm.'+s,(x*1.75,0,.75),(x*2.02,0,.57),'upper_arm.'+s); bone('hand.'+s,(x*2.02,0,.57),(x*2.06,0,.50),'forearm.'+s)
    bone('thigh.'+s,(x*.68,0,.70),(x*.72,0,.42),'root'); bone('shin.'+s,(x*.72,0,.42),(x*.75,0,.13),'thigh.'+s); bone('foot.'+s,(x*.75,0,.13),(x*.75,-.16,.08),'shin.'+s)
bpy.ops.object.mode_set(mode='OBJECT'); put(rig)
def bind(o,b):
    world=o.matrix_world.copy(); o.parent=rig; o.parent_type='BONE'; o.parent_bone=b; o.matrix_parent_inverse=Matrix.Identity(4); o.matrix_world=world
# Rounded head and friendly face looking toward -Y.
o=orb('Head',(0,0,1.22),(.255,.225,.275),skin); bind(o,'head')
o=orb('Neck',(0,0,1.005),(.105,.11,.105),skin); bind(o,'neck')
# Short swept chestnut hair with layered side locks.
for n,loc,size in [('Hair cap',(0,.006,1.425),(.275,.24,.15)),('Swept fringe',(-.035,-.179,1.365),(.245,.075,.105)),('Side lock L',(-.225,-.005,1.27),(.047,.13,.15)),('Side lock R',(.225,-.005,1.27),(.047,.13,.15))]:
    o=orb(n,loc,size,hair); bind(o,'head')
# Eyes, catchlights, brows, tiny nose, smile.
for x,s in [(-.09,'L'),(.09,'R')]:
    o=orb('Eye '+s,(x,-.211,1.245),(.034,.018,.043),eye); bind(o,'head')
    o=orb('Eye glint '+s,(x-.009,-.227,1.26),(.010,.006,.012),glint); bind(o,'head')
    o=rounded('Brow '+s,(x,-.213,1.307),(.071,.018,.014),hair,.006); bind(o,'head')
o=orb('Nose',(0,-.229,1.195),(.022,.018,.025),skin); bind(o,'head')
o=curve('Gentle smile',[(-.055,-.217,1.155),(-.028,-.229,1.143),(0,-.232,1.141),(.028,-.229,1.143),(.055,-.217,1.155)],mouth,.007); bind(o,'head')
# Opaque long-sleeve crewneck top, hem at hips, and full-length trousers.
o=rounded('Long sleeve top',(0,0,.835),(.43,.30,.39),top,.105); bind(o,'spine')
o=rounded('Crew neckline',(0,-.006,1.023),(.22,.275,.075),topedge,.032); bind(o,'spine')
# Denim overall bib, shoulder straps, patch pocket, and buttons over the striped shirt.
o=rounded('Denim overalls bib',(0,-.183,.91),(.30,.075,.22),pants,.035); bind(o,'spine')
o=rounded('Bib front pocket',(0,-.226,.875),(.135,.018,.085),pants,.012); bind(o,'spine')
for side,x in [('L',-.105),('R',.105)]:
    o=rounded('Overall strap '+side,(x,-.183,1.005),(.052,.065,.205),pants,.015); bind(o,'spine')
    o=orb('Overall button '+side,(x,-.221,.958),(.021,.012,.021),topedge); bind(o,'spine')
for s,x in [('L',-.245),('R',.245)]:
    o=orb('Sleeve upper '+s,(x,0,.855),(.135,.14,.19),top); bind(o,'upper_arm.'+s)
    o=orb('Sleeve forearm '+s,(x*1.65,0,.665),(.105,.115,.16),top); bind(o,'forearm.'+s)
    o=orb('Cream cuff '+s,(x*2.00,0,.575),(.108,.12,.055),topedge); bind(o,'forearm.'+s)
    o=orb('Hand '+s,(x*2.05,-.01,.515),(.085,.078,.082),skin); bind(o,'hand.'+s)
    o=rounded('Full-length overalls upper '+s,(x*.68,0,.565),(.205,.22,.29),pants,.06); bind(o,'thigh.'+s)
    o=rounded('Full-length overalls lower '+s,(x*.72,0,.285),(.185,.205,.27),pants,.06); bind(o,'shin.'+s)
    o=rounded('Sneaker '+s,(x*.75,-.045,.105),(.205,.29,.12),shoe,.045); bind(o,'foot.'+s)
    o=orb('White sneaker toe '+s,(x*.75,-.195,.115),(.073,.075,.053),shoedetail); bind(o,'foot.'+s)
    o=rounded('White shoelace '+s,(x*.75,-.246,.145),(.085,.012,.012),shoedetail,.005); bind(o,'foot.'+s)
# Parent meshes to a scale controller so library users can resize the character as one object.
controller=bpy.data.objects.new('Noah_Size_Controller - child scale',None); char.objects.link(controller); controller.empty_display_type='CIRCLE'; controller.empty_display_size=.15
for o in list(char.objects):
    if o is controller: continue
    if o.parent is None: o.parent=controller
controller.scale=(.94,.94,.94)
# Preview studio only, easy to hide/remove when appending CHARACTER collection.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015)); put(bpy.context.object,stage); bpy.context.object.name='Studio floor'; bpy.context.object.data.materials.append(floor_mat)
def light(n,pos,power,color,size,target):
    bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.name=n; o.data.energy=power; o.data.color=color; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler(); put(o,stage)
light('Key',(-2.8,-3.8,3.3),420,(1,.82,.66),3,(0,0,.75)); light('Fill',(3,-2,2.1),250,(.65,.8,1),2.5,(0,0,.75)); light('Rim',(0,2,2.8),450,(1,.58,.35),2,(0,0,.8))
bpy.ops.object.camera_add(location=(2.25,-5.3,1.72)); cam=bpy.context.object; cam.name='Preview camera'; cam.data.lens=58; cam.rotation_euler=(Vector((0,0,.77))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam; put(cam,stage)
# Leave a useful neutral full-body pose; the armature is ready for later animation in Blender.
sc.frame_set(1); sc.render.filepath=os.path.join(OUT,'Noah_Boy_Child_Preview.png'); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'Noah_Modest_Boy_Child_Rigged.blend'))











