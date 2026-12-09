import bpy, math, os
from mathutils import Vector, Matrix

OUT=r"C:\Users\Robel\Documents\GitHub\github-nextcode\agent-skills\media-tools-skills\assets\characters\Maya"
FRAMES=os.path.join(os.environ.get('TEMP',OUT),'everyday-crossroads-maya-preview-frames')
os.makedirs(OUT,exist_ok=True); os.makedirs(FRAMES,exist_ok=True)
# Clear scene
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for db in (bpy.data.materials,bpy.data.meshes,bpy.data.curves,bpy.data.armatures,bpy.data.actions):
    pass
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE' if bpy.app.version >= (5,0,0) else 'BLENDER_EEVEE_NEXT'; scene.eevee.taa_render_samples=8
scene.render.resolution_x=480; scene.render.resolution_y=854; scene.render.resolution_percentage=100
scene.render.fps=24; scene.frame_start=1; scene.frame_end=168
scene.render.image_settings.file_format='PNG'; scene.render.image_settings.color_mode='RGBA'; scene.render.filepath=os.path.join(FRAMES,'frame_')
scene.view_settings.view_transform='AgX'; scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.32,.38,.48,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.7

# One main reusable character collection, separate from preview lighting/camera.
char_col=bpy.data.collections.new('CHARACTER • Maya'); scene.collection.children.link(char_col)
stage_col=bpy.data.collections.new('PREVIEW STAGE • hide or remove for scene use'); scene.collection.children.link(stage_col)

def move_to_col(obj,col):
    for c in list(obj.users_collection): c.objects.unlink(obj)
    col.objects.link(obj)

def material(name,color,metal=0.0,rough=.42):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=rough
    return m
skin=material('Skin • warm brown',(.45,.205,.105),0,.46)
hair=material('Hair • deep chestnut',(.045,.018,.012),.03,.45)
shirt=material('Outfit • teal long tunic',(.025,.28,.29),.02,.48)
shirt_edge=material('Outfit • teal hem and collar',(.018,.18,.19),.04,.46)
pants=material('Outfit • full length slate trousers',(.075,.11,.19),.02,.5)
shoes=material('Shoes • dark cocoa',(.065,.034,.022),.02,.52)
sole=material('Shoe soles • warm cream',(.78,.64,.43),0,.58)
eye=material('Eyes • dark brown',(.025,.012,.008),0,.3)
white=material('Eye catchlights',(.96,.83,.61),0,.24)
smile=material('Smile',(.12,.037,.025),0,.48)
stage=material('Studio floor',(.68,.73,.75),0,.74)

def cube(name,loc,dims,mat,bevel=.045,col=char_col):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod=o.modifiers.new('Soft toy-like edges','BEVEL'); mod.width=bevel; mod.segments=3
        o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    move_to_col(o,col); return o

def sphere(name,loc,scale,mat,col=char_col):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1,location=loc); o=bpy.context.object; o.name=name; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth=True
    move_to_col(o,col); return o

def line_curve(name,pts,mat,thickness=.008,col=char_col):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.resolution_u=2; cu.bevel_depth=thickness; cu.bevel_resolution=3
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts): p.co=(*v,1)
    o=bpy.data.objects.new(name,cu); col.objects.link(o); o.data.materials.append(mat); return o

# Rig bones; this is an original block-avatar rig, not a Roblox marketplace export.
bpy.ops.object.armature_add(enter_editmode=True,location=(0,0,0)); rig=bpy.context.object; rig.name='Maya_R15_Style_Rig'; rig.data.name='Maya reusable armature'; rig.show_in_front=True
edit=rig.data.edit_bones; edit.remove(edit[0])
bones={}
def bone(name,head,tail,parent=None,roll_axis=(0,1,0)):
    b=edit.new(name); b.head=head; b.tail=tail
    if parent: b.parent=edit[parent]
    d=Vector(tail)-Vector(head)
    if d.length and abs(d.normalized().dot(Vector(roll_axis).normalized()))<.95:
        try: b.align_roll(Vector(roll_axis))
        except: pass
    bones[name]=b; return b
bone('root',(0,0,.83),(0,0,1.0))
bone('spine',(0,0,.92),(0,0,1.47),'root')
bone('neck',(0,0,1.45),(0,0,1.59),'spine')
bone('head',(0,0,1.59),(0,0,1.94),'neck')
for side,sgn in (('L',-1),('R',1)):
    bone('upper_arm.'+side,(sgn*.27,0,1.42),(sgn*.41,0,1.10),'spine')
    bone('forearm.'+side,(sgn*.41,0,1.10),(sgn*.44,0,.82),'upper_arm.'+side)
    bone('hand.'+side,(sgn*.44,0,.82),(sgn*.44,0,.70),'forearm.'+side)
    bone('thigh.'+side,(sgn*.145,0,.94),(sgn*.15,0,.53),'root')
    bone('shin.'+side,(sgn*.15,0,.53),(sgn*.15,0,.16),'thigh.'+side)
    bone('foot.'+side,(sgn*.15,0,.16),(sgn*.15,-.23,.10),'shin.'+side,roll_axis=(1,0,0))
bpy.ops.object.mode_set(mode='OBJECT'); move_to_col(rig,char_col)

# Rigidly parent block meshes to named rig bones so actions can be swapped quickly.
def bone_parent(obj,name):
    world=obj.matrix_world.copy(); obj.parent=rig; obj.parent_type='BONE'; obj.parent_bone=name; obj.matrix_parent_inverse=Matrix.Identity(4); obj.matrix_world=world

# Head and face. The face looks toward -Y.
head_obj=cube('Head • squared friendly face',(0,0,1.79),(.46,.37,.45),skin,.085)
bone_parent(head_obj,'head')
neck_obj=cube('Neck • covered by high collar',(0,0,1.535),(.22,.22,.16),skin,.035); bone_parent(neck_obj,'neck')
# Hair cap, side locks, and bun.
for name,loc,dims in (
 ('Hair • crown',(0,.015,1.99),(.50,.405,.17)),
 ('Hair • fringe', (0,-.157,1.91),(.46,.115,.13)),
 ('Hair • left lock',(-.205,-.015,1.77),(.085,.34,.29)),
 ('Hair • right lock',(.205,-.015,1.77),(.085,.34,.29))):
    obj=cube(name,loc,dims,hair,.06); bone_parent(obj,'head')
bun=sphere('Hair • gathered bun',(0,.20,1.98),(.15,.15,.15),hair); bone_parent(bun,'head')
# Eyes and catchlights as separate reusable facial pieces.
for x,side in ((-.095,'L'),(.095,'R')):
    o=sphere('Eye.'+side,(x,-.196,1.80),(.032,.018,.040),eye); bone_parent(o,'head')
    h=sphere('Eye highlight.'+side,(x-.009,-.214,1.813),(.009,.006,.012),white); bone_parent(h,'head')
    brow=cube('Eyebrow.'+side,(x,-.198,1.875),(.075,.022,.018),hair,.009); bone_parent(brow,'head')
sm= line_curve('Mouth • warm smile',[(-.064,-.197,1.714),(-.035,-.203,1.693),(0,-.205,1.688),(.035,-.203,1.693),(.064,-.197,1.714)],smile,.009)
bone_parent(sm,'head')

# Modest clothing: high-neck, long sleeves, longline tunic, full trousers and closed shoes.
obj=cube('Tunic • full torso',(0,0,1.205),(.60,.33,.66),shirt,.065); bone_parent(obj,'spine')
obj=cube('Tunic • high neckline',(0,-.002,1.515),(.34,.31,.10),shirt_edge,.035); bone_parent(obj,'spine')
obj=cube('Tunic • hem band',(0,0,.895),(.61,.34,.12),shirt_edge,.025); bone_parent(obj,'spine')
# Small modest front seam / buttons.
for z in (1.36,1.30,1.24):
    obj=sphere(f'Tunic button {z:.2f}',(0,-.171,z),(.014,.008,.014),sole); bone_parent(obj,'spine')
for side,sgn in (('L',-1),('R',1)):
    obj=cube('Sleeve upper.'+side,(sgn*.345,0,1.265),(.205,.255,.37),shirt,.055); bone_parent(obj,'upper_arm.'+side)
    obj=cube('Sleeve cuff.'+side,(sgn*.418,0,.905),(.19,.235,.345),shirt,.05); bone_parent(obj,'forearm.'+side)
    obj=cube('Hand.'+side,(sgn*.445,-.004,.735),(.16,.17,.16),skin,.048); bone_parent(obj,'hand.'+side)
    obj=cube('Trousers upper.'+side,(sgn*.145,0,.715),(.27,.29,.43),pants,.055); bone_parent(obj,'thigh.'+side)
    obj=cube('Trousers lower.'+side,(sgn*.15,0,.345),(.245,.265,.37),pants,.045); bone_parent(obj,'shin.'+side)
    obj=cube('Closed shoe upper.'+side,(sgn*.15,-.055,.115),(.255,.365,.16),shoes,.045); bone_parent(obj,'foot.'+side)
    obj=cube('Shoe sole.'+side,(sgn*.15,-.065,.035),(.27,.38,.055),sole,.018); bone_parent(obj,'foot.'+side)

# Small cloth color patch and simple ear details make the reusable avatar read clearly.
for x,side in ((-.245,'L'),(.245,'R')):
    obj=sphere('Ear.'+side,(x,-.005,1.78),(.06,.07,.085),skin); bone_parent(obj,'head')

# Build distinct saved animation actions. Each action starts from the neutral pose.
def build_action(name,end,keys):
    rig.animation_data_create(); rig.animation_data.action=None
    action=bpy.data.actions.new(name); rig.animation_data.action=action
    all_names=[pb.name for pb in rig.pose.bones]
    for fr,poses in keys:
        scene.frame_set(fr)
        for nm in all_names:
            pb=rig.pose.bones[nm]; pb.rotation_mode='XYZ'; pb.rotation_euler=(0,0,0)
        for nm,angles in poses.items(): rig.pose.bones[nm].rotation_euler=angles
        for nm in all_names:
            pb=rig.pose.bones[nm]; pb.keyframe_insert(data_path='rotation_euler',frame=fr,group=nm)
    action.frame_range=(1,end)
    return action
Z=(0.0,0.0,0.0)
actions=[]
actions.append(build_action('Maya • Idle_Breath',24,[
 (1,{}),(12,{'spine':(.025,0,0),'head':(-.012,0,.018)}),(24,{})]))
actions.append(build_action('Maya • Wave_Hello',48,[
 (1,{}),(8,{'upper_arm.R':(0,0,-1.35),'forearm.R':(0,0,-.20)}),
 (16,{'upper_arm.R':(0,0,-1.35),'forearm.R':(0,0,-.20),'hand.R':(0,0,.45)}),
 (24,{'upper_arm.R':(0,0,-1.35),'forearm.R':(0,0,-.20),'hand.R':(0,0,-.45)}),
 (32,{'upper_arm.R':(0,0,-1.35),'forearm.R':(0,0,-.20),'hand.R':(0,0,.45)}),
 (40,{'upper_arm.R':(0,0,-1.35),'forearm.R':(0,0,-.20),'hand.R':(0,0,-.35)}),(48,{})]))
actions.append(build_action('Maya • Talk_Gestures',48,[
 (1,{}),(12,{'upper_arm.L':(0,0,.28),'upper_arm.R':(0,0,-.28),'forearm.L':(0,0,-.18),'forearm.R':(0,0,.18),'head':(0,0,.045)}),
 (24,{'upper_arm.L':(0,0,.16),'upper_arm.R':(0,0,-.16),'forearm.L':(0,0,.10),'forearm.R':(0,0,-.10),'head':(0,0,-.04)}),
 (36,{'upper_arm.L':(0,0,.28),'upper_arm.R':(0,0,-.28),'forearm.L':(0,0,-.18),'forearm.R':(0,0,.18)}),(48,{})]))
actions.append(build_action('Maya • Walk_Cycle',24,[
 (1,{'thigh.L':(.38,0,0),'thigh.R':(-.38,0,0),'upper_arm.L':(-.20,0,0),'upper_arm.R':(.20,0,0)}),
 (7,{'thigh.L':(0,0,0),'thigh.R':(0,0,0),'upper_arm.L':(0,0,0),'upper_arm.R':(0,0,0)}),
 (13,{'thigh.L':(-.38,0,0),'thigh.R':(.38,0,0),'upper_arm.L':(.20,0,0),'upper_arm.R':(-.20,0,0)}),
 (19,{'thigh.L':(0,0,0),'thigh.R':(0,0,0),'upper_arm.L':(0,0,0),'upper_arm.R':(0,0,0)}),
 (24,{'thigh.L':(.38,0,0),'thigh.R':(-.38,0,0),'upper_arm.L':(-.20,0,0),'upper_arm.R':(.20,0,0)})]))
# Put the reusable clips into separate NLA strips for a quick showcase preview.
rig.animation_data.action=None
track=rig.animation_data.nla_tracks.new(); track.name='SHOWCASE • Idle / Wave / Talk / Walk'
starts=(1,25,73,121)
for act,start in zip(actions,starts):
    st=track.strips.new(act.name,start,act); st.action_frame_start=1; st.action_frame_end=int(act.frame_range[1]); st.blend_type='REPLACE'; st.extrapolation='NOTHING'
    if act.name.endswith('Walk_Cycle'): st.repeat=2

# Studio preview set (in its own collection; delete/hide to append only the character).
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015)); floor=bpy.context.object; floor.name='Preview floor'; floor.data.materials.append(stage); move_to_col(floor,stage_col)
def area(name,loc,power,color,size,target):
    bpy.ops.object.light_add(type='AREA',location=loc); o=bpy.context.object; o.name=name; o.data.energy=power; o.data.color=color; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler(); move_to_col(o,stage_col)
area('Key light',(-3,-4,4),520,(1,.82,.65),4,(0,0,1))
area('Fill light',(3,-2,2.6),350,(.55,.78,1),3,(0,0,1))
area('Rim light',(0,2,3.5),600,(1,.66,.38),2,(0,0,1))
bpy.ops.object.camera_add(location=(2.75,-6.8,2.15)); cam=bpy.context.object; cam.name='Preview camera'; cam.data.lens=66; cam.rotation_euler=(Vector((0,0,1.00))-cam.location).to_track_quat('-Z','Y').to_euler(); scene.camera=cam; move_to_col(cam,stage_col)
# Save editable asset with all action clips and the showcase NLA track.
scene.frame_set(1)
blend=os.path.join(OUT,'Maya_Roblox_Style_Reusable_Character.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
# Preview a still in the wave pose (middle of the Wave strip) for the asset thumbnail.
scene.frame_set(44); scene.render.filepath=os.path.join(OUT,'Maya_Wave_Preview.png'); bpy.ops.render.render(write_still=True)
# Render the short motion showcase; the image sequence is converted to MP4 by FFmpeg.
scene.render.filepath=os.path.join(FRAMES,'frame_'); scene.frame_start=1; scene.frame_end=168; scene.frame_set(1); bpy.ops.render.render(animation=True)



