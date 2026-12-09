import bpy, math, os, random
from mathutils import Vector
OUT=r'C:\Users\Robel\Documents\GitHub\github-nextcode\agent-skills\media-tools-skills\assets\characters\Eli'
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
sc=bpy.context.scene
sc.render.engine='BLENDER_EEVEE'
sc.eevee.taa_render_samples=96
sc.render.resolution_x=1024; sc.render.resolution_y=1280; sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.48,.53,.60,1); sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.55
char=bpy.data.collections.new('CHARACTER - Eli'); sc.collection.children.link(char)
stage=bpy.data.collections.new('PREVIEW STAGE - hide for scene use'); sc.collection.children.link(stage)
def put(o,col=char):
 for c in list(o.users_collection): c.objects.unlink(o)
 col.objects.link(o); return o
def mat(n,c,r=.45,metal=0):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*c,1); bs.inputs['Roughness'].default_value=r; bs.inputs['Metallic'].default_value=metal; return m
skin=mat('Skin - warm medium brown',(.48,.205,.105),.52); hair=mat('Hair - deep espresso',(.045,.018,.012),.36); hair_hi=mat('Hair curl highlights',(.105,.042,.022),.4)
hoodie=mat('Hoodie - forest green',(.035,.16,.09),.72); hoodtrim=mat('Hoodie trim - soft sage',(.35,.55,.39),.56); pants=mat('Trousers - warm khaki',(.43,.32,.19),.76); stitch=mat('Clothing seams',(.72,.57,.34),.65)
shoe=mat('Sneakers - cream canvas',(.81,.77,.66),.55); sole=mat('Rubber soles',(.95,.91,.81),.72); lace=mat('Laces',(.99,.96,.87),.5)
eye=mat('Eyes - deep brown',(.035,.012,.008),.2); iris=mat('Iris - amber brown',(.24,.085,.025),.24); glint=mat('Eye catchlights',(.99,.91,.72),.14); mouth=mat('Smile',(.23,.055,.038),.52); lip=mat('Lip warmth',(.60,.22,.16),.6)
floor_mat=mat('Backdrop - warm ivory',(.81,.77,.69),.85)
def orb(n,loc,scale,m,seg=48,rings=32):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,radius=1,location=loc); o=bpy.context.object; o.name=n; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return put(o)
def capsule(n,a,b,rads,m):
 a,b=Vector(a),Vector(b); d=b-a; mid=(a+b)/2
 bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=28,radius=1,location=mid); o=bpy.context.object; o.name=n; o.scale=(rads[0],rads[1],d.length/2+rads[2]); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return put(o)
def curve(n,pts,m,w=.01,cyclic=False):
 cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='3D'; cu.resolution_u=16; cu.bevel_depth=w; cu.bevel_resolution=5
 sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
 for bp,v in zip(sp.bezier_points,pts): bp.co=v; bp.handle_left_type='AUTO'; bp.handle_right_type='AUTO'
 sp.use_cyclic_u=cyclic; o=bpy.data.objects.new(n,cu); char.objects.link(o); o.data.materials.append(m); return o
def rounded(n,loc,scale,m,bevel=.04):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=n; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); mod=o.modifiers.new('Tailored soft edges','BEVEL'); mod.width=bevel; mod.segments=5; o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL'); return put(o)
# Distinct child proportions, natural gently pear-shaped forms. Front faces camera at -Y.
bpy.ops.object.armature_add(location=(0,0,0)); rig=bpy.context.object; rig.name='Eli_Rig'; rig.data.name='Eli child armature'; bpy.ops.object.mode_set(mode='EDIT'); eb=rig.data.edit_bones; eb.remove(eb[0])
def bone(n,a,b,parent=None):
 q=eb.new(n); q.head=a; q.tail=b
 if parent:q.parent=eb[parent]
 return q
bone('root',(0,0,.10),(0,0,.26)); bone('pelvis',(0,0,.70),(0,0,.82),'root'); bone('spine',(0,0,.78),(0,0,1.12),'pelvis'); bone('neck',(0,0,1.10),(0,0,1.20),'spine'); bone('head',(0,0,1.20),(0,0,1.52),'neck')
for s,x in [('L',-.20),('R',.20)]:
 bone('upper_arm.'+s,(x,0,1.04),(x*1.7,0,.83),'spine'); bone('forearm.'+s,(x*1.7,0,.83),(x*2.05,0,.62),'upper_arm.'+s); bone('hand.'+s,(x*2.05,0,.62),(x*2.1,0,.54),'forearm.'+s)
 bone('thigh.'+s,(x*.65,0,.70),(x*.70,0,.40),'pelvis'); bone('shin.'+s,(x*.70,0,.40),(x*.70,0,.12),'thigh.'+s); bone('foot.'+s,(x*.70,0,.12),(x*.70,-.16,.08),'shin.'+s)
bpy.ops.object.mode_set(mode='OBJECT'); put(rig)
# Organic face: large rounded cheeks, visible ears, layered facial details.
head=orb('Head - softly sculpted silhouette',(0,0,1.40),(.265,.235,.285),skin)
orb('Neck',(0,.005,1.145),(.105,.11,.13),skin)
for x,s in [(-.257,'L'),(.257,'R')]:
 orb('Ear.'+s,(x,-.004,1.385),(.065,.052,.09),skin); orb('Ear inner.'+s,(x*1.13,-.048,1.39),(.026,.012,.046),lip)
# Smooth sculpted hair cap and layered swept locks, with an irregular hairline.
orb('Hair cap',(0,.018,1.586),(.281,.247,.17),hair)
for i in range(7):
 x=-.22+i*.073
 curve('Swept fringe lock %02d'%i,[(x+.07,-.155,1.69),(x+.035,-.224,1.655),(x-.025,-.237,1.60),(x-.07,-.215,1.55)],hair_hi if i in (2,5) else hair,.035)
for i in range(5):
 x=-.23+i*.115
 curve('Crown wave %02d'%i,[(x-.08,.018,1.61),(x-.04,-.045,1.73),(x+.04,-.04,1.75),(x+.11,.015,1.67)],hair,.027)
for x,s in [(-.091,'L'),(.091,'R')]:
 orb('Eye socket.'+s,(x,-.215,1.414),(.055,.025,.065),mat('Soft eyelid '+s,(.42,.17,.095),.5))
 orb('Eye white.'+s,(x,-.235,1.414),(.041,.019,.049),mat('Eye ivory '+s,(.98,.90,.76),.3))
 orb('Iris.'+s,(x+.002,-.252,1.413),(.026,.012,.031),iris)
 orb('Pupil.'+s,(x+.003,-.262,1.414),(.014,.008,.020),eye)
 orb('Catchlight.'+s,(x-.006,-.270,1.426),(.008,.005,.009),glint,24,16)
 curve('Expressive eyebrow.'+s,[(x-.035,-.226,1.481),(x,-.239,1.493),(x+.035,-.226,1.48)],hair,.009)
orb('Nose bridge',(0,-.218,1.36),(.022,.023,.048),skin); orb('Nose tip',(0,-.243,1.342),(.033,.026,.024),skin)
curve('Smile',[(-.056,-.224,1.30),(-.032,-.238,1.285),(0,-.243,1.282),(.032,-.238,1.285),(.056,-.224,1.30)],mouth,.008)
# Forest-green modest hooded sweatshirt, fully covers torso and arms.
orb('Hoodie torso',(0,0,.93),(.222,.155,.255),hoodie)
orb('Hood behind neck',(0,.095,1.12),(.145,.095,.14),hoodie)
orb('Hood opening',(0,-.139,1.115),(.09,.027,.095),hoodtrim)
# Integrated sweatshirt hem; no detached waistband trim.
for side,x in [('L',-.105),('R',.105)]:
 curve('Hood drawstring '+side,[(x*.35,-.158,1.10),(x*.50,-.17,1.00),(x*.58,-.168,.96)],lace,.006)
# Arms at a relaxed slight outward angle, cuffs over wrists, fingers modeled as soft mitten fingers.
for s,x in [('L',-.23),('R',.23)]:
 shoulder=(x*.76,0,1.04); elbow=(x*1.38,-.005,.86); wrist=(x*1.93,-.02,.66)
 capsule('Sleeve upper.'+s,shoulder,elbow,(.095,.105,.035),hoodie); capsule('Sleeve lower.'+s,elbow,wrist,(.077,.083,.03),hoodie)
 capsule('Ribbed cuff.'+s,(x*1.87,-.02,.69),(x*1.98,-.02,.64),(.079,.082,.02),hoodtrim)
 orb('Hand.'+s,(x*2.04,-.015,.60),(.072,.052,.078),skin)
 for f in range(3): orb('Finger %s.%d'%(s,f),(x*(2.02+.025*f),-.03,.554+(.006 if f==1 else 0)),(.022,.027,.045),skin,24,16)
# Separate full-length khaki trouser legs with shaped knees and cuffs.
for s,x in [('L',-.112),('R',.112)]:
 # Natural joined trouser silhouette, roomy enough for child movement.
 capsule('Trouser thigh.'+s,(x*.48,0,.68),(x*.63,-.002,.40),(.102,.12,.025),pants)
 capsule('Trouser lower.'+s,(x*.63,-.002,.40),(x*.67,-.015,.14),(.082,.105,.022),pants)
 orb('Trouser cuff.'+s,(x*.67,-.015,.145),(.086,.108,.035),stitch)
 # pocket seam stitching at front
 curve('Pocket seam.'+s,[(x*.25,-.145,.72),(x*.72,-.145,.68),(x*.84,-.145,.61)],stitch,.003)
# Low-top cream sneakers with defined sole, toe cap, tongue, eyelets and crossed laces.
for s,x in [('L',-.075),('R',.075)]:
 orb('Sneaker sole.'+s,(x,-.045,.085),(.115,.185,.045),sole)
 orb('Sneaker upper.'+s,(x,-.035,.135),(.103,.16,.075),shoe)
 orb('Rounded toe cap.'+s,(x,-.157,.135),(.084,.064,.052),sole)
 orb('Tongue.'+s,(x,-.015,.195),(.045,.075,.025),lace)
 for j in range(3):
  z=.174-j*.018
  curve('Crossed lace %s %d'%(s,j),[(x-.036,-.087,z),(x+.035,-.09,z-.008)],lace,.006)
# Minimal articulated static-ready rig parent labels and keep meshes cleanly separate for later skinning.
for obj in list(char.objects):
 if obj is rig: continue
# stage
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.012)); floor=put(bpy.context.object,stage); floor.name='Preview floor'; floor.data.materials.append(floor_mat)
def light(n,pos,power,color,size,target):
 bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.name=n; o.data.energy=power; o.data.color=color; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler(); put(o,stage)
light('Large soft key',(-2.5,-3.8,3.2),480,(1,.82,.68),3,(0,0,.85)); light('Cool face fill',(2.8,-3,2.1),330,(.72,.83,1),2.8,(0,0,.9)); light('Hair rim',(0,2.4,2.8),520,(1,.67,.40),2.1,(0,0,1))
bpy.ops.object.camera_add(location=(1.72,-4.35,1.62)); cam=bpy.context.object; cam.name='Portrait full-body preview camera'; cam.data.lens=58; cam.rotation_euler=(Vector((0,0,.87))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.camera=cam; put(cam,stage)
sc.render.filepath=os.path.join(OUT,'Eli_Storybook_Boy_Preview.png'); sc.frame_set(1)
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'Eli_Storybook_Boy.blend'))



