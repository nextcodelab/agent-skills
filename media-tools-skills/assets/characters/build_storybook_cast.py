from pathlib import Path
import re
import subprocess
import bpy

library = Path(__file__).resolve().parent
profiles = [
    ('Rosa', 'Amara', (.42,.214,.125), (.26,.04,.092), 'silver', 'elder', 1.69),
    ('Mateo', 'Jonas', (.34,.148,.070), (.07,.19,.285), 'silver', 'elder', 1.73),
    ('Nia', 'Amara', (.24,.087,.043), (.24,.105,.34), 'puffs', 'teen', 1.52),
    ('Kai', 'Jonas', (.58,.329,.167), (.49,.25,.046), 'crop', 'teen', 1.57),
    ('Amina', 'Amara', (.35,.129,.061), (.12,.23,.085), 'wrap', 'adult', 1.83),
    ('Darius', 'Jonas', (.26,.096,.047), (.31,.052,.069), 'curls', 'adult', 1.91),
]
hair_code = """
def cap(name, loc, size, mat):
    return orb(name, loc, size, mat)

if HAIR == 'silver':
    cap('Silver crown',(0,.028,1.882),(.147,.119,.069),hair)
    cap('Silver nape',(0,.080,1.808),(.141,.093,.103),hair)
    if NAME == 'Rosa':
        cap('Low silver knot',(.019,.150,1.675),(.085,.078,.067),hair)
    for i in range(11):
        t=i/10
        line('Silver wave %02d' % i,[(.087-.036*t,.013,1.948-.012*t),
             (.024-.043*t,-.074,1.949-.019*t),(-.062-.046*t,-.102,1.927-.032*t),
             (-.126-.010*t,-.048,1.866-.052*t)],hair_lit,.009,[.26,1,.84,.08])
    for x in (-.058,.058):
        line('Reading glasses rim',[(x+.039*math.cos(i*math.tau/12),-.147,
             1.756+.030*math.sin(i*math.tau/12)) for i in range(12)],
             glasses,.004,closed=True)
        sign=1 if x>0 else -1
        line('Glasses temple',[(x+sign*.038,-.147,1.755),
             (sign*.139,-.060,1.762),(sign*.158,.021,1.755)],glasses,.003)
    line('Glasses bridge',[(-.019,-.149,1.758),(0,-.155,1.769),(.019,-.149,1.758)],glasses,.0035)
    if NAME == 'Mateo':
        line('Silver mustache',[(-.038,-.122,1.674),(-.018,-.147,1.678),(0,-.144,1.674),
             (.018,-.147,1.678),(.038,-.122,1.674)],hair,.009,[.34,1,.58,1,.34])
elif HAIR in ('puffs','curls'):
    cap('Textured hair base',(0,.028,1.883),(.142,.115,.080),hair)
    for j in range(5):
        for i in range(14):
            azimuth=i*math.tau/14+j*.20
            tilt=(j+.45)*.26
            radius=.023+.004*math.sin(i*6.7+j)
            cap('Coiled tuft %02d %02d' % (j,i),
                (.139*math.sin(tilt)*math.cos(azimuth),
                 .025+.111*math.sin(tilt)*math.sin(azimuth),1.856+.094*math.cos(tilt)),
                (radius,radius*.90,radius*.92),hair_lit if (i+j)%9==0 else hair)
    if HAIR == 'puffs':
        for side in (-1,1):
            cap('Side puff',(side*.151,.045,1.905),(.068,.076,.072),hair)
            for i in range(8):
                a=i*math.tau/8
                cap('Puff coil',(side*.150+.048*math.cos(a),.007,1.902+.051*math.sin(a)),
                    (.031,.035,.033),hair)
    else:
        line('Short beard outline',[(-.105,-.060,1.676),(-.088,-.090,1.621),
             (0,-.098,1.596),(.088,-.090,1.621),(.105,-.060,1.676)],
             hair,.014,[.04,.63,1,.63,.04])
elif HAIR == 'wrap':
    cap('Head wrap back',(0,.050,1.821),(.155,.130,.133),wrap)
    cap('Wrap crown',(0,.028,1.891),(.159,.132,.087),wrap)
    for i in range(6):
        shift=i*.008
        line('Fabric fold %d' % i,[(-.143,-.021,1.800+shift),
            (-.081,-.111,1.872+shift),(.020,-.109,1.916+shift),
            (.105,-.061,1.932+shift),(.133,.019,1.921+shift)],
            wrap_trim,.008,[.23,1,.8,.59,.19])
    cap('Tied wrap at nape',(.020,.164,1.713),(.070,.049,.055),wrap)
else:
    cap('Short hair cap',(0,.032,1.869),(.151,.123,.089),hair)
    for i in range(12):
        t=i/11
        line('Cropped fringe %02d' % i,[(.086-.19*t,-.026,1.933),
            (.102-.21*t,-.080,1.918),(.080-.21*t,-.110,1.873+.018*math.sin(t*math.pi))],
            hair_lit if i%4==0 else hair,.010,[.34,1,.11])
"""

for name, base, complexion, outfit, hairstyle, age, height in profiles:
    folder=library/name
    folder.mkdir(exist_ok=False)
    base_source=(library/base/f'build_{base.lower()}_character.py').read_text(encoding='utf-8-sig')
    source=base_source.replace(base,name)
    source=re.sub(r"\(\.(?:40,\.165,\.090|51,\.265,\.145)\)",str(complexion),source,count=1)
    source=re.sub(r"\(\.(?:027,\.205,\.183|44,\.095,\.043)\)",str(outfit),source,count=1)
    if hairstyle=='silver':
        source=source.replace('(.031,.013,.009)','(.43,.40,.35)').replace('(.060,.024,.013)','(.59,.55,.49)')
        source=source.replace('(.035,.020,.013)','(.35,.32,.28)').replace('(.075,.046,.025)','(.52,.49,.44)')
    if name == 'Nia':
        source=source.replace('(.347,.235,.042)','(.300,.213,.042)').replace('(.350,.238,.044)','(.303,.216,.044)')
        source=source.replace("for row, z in enumerate([.279,.304]):","for row, z in enumerate([]):")
    if name == 'Kai':
        source=source.replace("(.092,.123,.084)","(.041,.068,.115)")
        source=source.replace("(.31,.058,.026)","(.31,.142,.026)")
    start=source.index('# Swept hair' if base=='Amara' else '# Short, swept chestnut hair')
    end=source.index('bpy.ops.mesh.primitive_plane_add',start)
    palette=f"""
NAME = {name!r}
HAIR = {hairstyle!r}
glasses = material('Reading glasses frames', (.055,.029,.022), .45)
wrap = material('Sage head wrap', (.24,.37,.16), .79)
wrap_trim = material('Head wrap seams', (.33,.45,.24), .79)
"""
    factor=height/1.95
    width={'Rosa':1.05,'Mateo':1.04,'Nia':.90,'Kai':.90,'Amina':1.02,'Darius':1.10}[name]
    proportions=f"""
# Adjust body proportions while keeping the detailed head in scale with the cast.
bpy.context.view_layer.update()
root=bpy.data.objects.new('{name} character root',None)
character.objects.link(root)
for obj in list(character.objects):
    if obj != root:
        obj.parent=root
root.location.z={.04*(1-factor):.6f}
root.scale=({width},1,{factor})
"""
    source=source[:start]+palette+hair_code+proportions+'\n'+source[end:]
    source=source.replace(f"{name}_Storybook_Woman",f"{name}_Storybook").replace(f"{name}_Storybook_Man",f"{name}_Storybook")
    source=source.replace('scene.render.resolution_x=900','scene.render.resolution_x=680').replace('scene.render.resolution_y=1150','scene.render.resolution_y=860')
    source=source.replace('camera.data.ortho_scale=2.20',f'camera.data.ortho_scale={height+.22}')
    source=source.replace('aim(camera,(0,0,1.01))',f'aim(camera,(0,0,{height*.5+.025}))')
    source=source.replace("scene.render.engine='BLENDER_EEVEE'","scene.render.engine='BLENDER_EEVEE'\nscene.eevee.taa_render_samples=24")
    path=folder/f'build_{name.lower()}_character.py'
    path.write_text(source,encoding='utf-8')
    print('BUILD',name,flush=True)
    subprocess.run([bpy.app.binary_path, '--background', '--python-exit-code', '1', '--python', str(path)], check=True)

