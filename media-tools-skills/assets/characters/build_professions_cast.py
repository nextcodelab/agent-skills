import bpy
import math
import subprocess
import sys
from pathlib import Path
from mathutils import Vector

LIBRARY = Path(__file__).resolve().parent
CAST = {
    'OfficerReyes': ('Jonas', 'officer', (.035,.093,.19), (.34,.148,.078), 'Police officer'),
    'PastorElias': ('Mateo', 'pastor', (.053,.043,.105), (.39,.190,.098), 'Pastor'),
    'StudentTala': ('Milo', 'student', (.08,.36,.32), (.45,.209,.113), 'School child'),
    'TeacherCelia': ('Rosa', 'teacher', (.095,.27,.39), (.47,.225,.113), 'Teacher'),
    'EngineerLena': ('Amina', 'engineer', (.105,.26,.17), (.32,.141,.072), 'Civil engineer'),
    'DoctorSantos': ('Darius', 'doctor', (.84,.83,.74), (.30,.125,.063), 'Doctor'),
    'ProgrammerSam': ('Kai', 'programmer', (.18,.114,.31), (.50,.249,.115), 'Programmer'),
    'FarmerBerto': ('Mateo', 'farmer', (.33,.18,.06), (.43,.212,.102), 'Farmer'),
    'TouristMira': ('Nia', 'tourist', (.42,.122,.17), (.36,.155,.08), 'Tourist'),
    'ChefAya': ('Amara', 'chef', (.64,.60,.51), (.51,.272,.155), 'Chef'),
    'LibrarianRemy': ('Jonas', 'librarian', (.18,.255,.103), (.48,.233,.134), 'Librarian'),
}

def make_scene(name):
    template, role, outfit, complexion, label = CAST[name]
    folder = LIBRARY / name
    source = (LIBRARY / template / f'build_{template.lower()}_character.py').read_text(encoding='utf-8-sig')
    # Run the modeling portion of the source scene, then dress and save the new character.
    cut = source.index('sc.render.filepath' if template == 'Milo' else 'scene.render.filepath')
    scope = {'__file__': str(folder / f'build_{name.lower()}_character.py'), '__name__': '__main__'}
    exec(compile(source[:cut], str(folder / '..' / template / f'build_{template.lower()}_character.py'), 'exec'), scope)
    scene = bpy.context.scene
    character = scope['char'] if template == 'Milo' else scope['character']
    character.name = f'CHARACTER - {name}'
    orb = scope['orb']
    loft = scope['loft']

    def tint(material, rgb):
        material.diffuse_color = (*rgb, 1)
        material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*rgb, 1)

    def material(label, rgb):
        mat = bpy.data.materials.new(label)
        mat.use_nodes = True
        tint(mat, rgb)
        mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .59
        return mat

    tint(scope['skin'], complexion)
    for key in ('linen', 'shirt', 'denim'):
        if key in scope and not (role == 'student' and key == 'shirt'):
            tint(scope[key], outfit)

    canvas = material('Tan canvas', (.42,.262,.106))
    gold = material('Brass and yellow', (.81,.43,.044))
    silver = material('Brushed silver', (.58,.62,.64))
    navy = material('Deep blue trim', (.025,.051,.10))
    black = material('Graphite', (.037,.034,.039))
    white = material('Warm white', (.87,.85,.75))
    red = material('Brick red', (.53,.045,.037))
    green = material('Plant leaves', (.11,.36,.08))
    safety = material('Reflective lime', (.78,.8,.25))

    def block(label, center, size, mat, bevel=.012):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center)
        obj=bpy.context.object
        obj.name=label
        obj.scale=size
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=obj.modifiers.new('Soft edges','BEVEL')
        mod.width=bevel
        mod.segments=4
        obj.modifiers.new('Corner normals','WEIGHTED_NORMAL')
        obj.data.materials.append(mat)
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        character.objects.link(obj)
        return obj

    def cord(label, points, mat, thickness=.01):
        data=bpy.data.curves.new(label,'CURVE')
        data.dimensions='3D'
        data.bevel_depth=thickness
        data.bevel_resolution=4
        spline=data.splines.new('BEZIER')
        spline.bezier_points.add(len(points)-1)
        for control, point in zip(spline.bezier_points,points):
            control.co=point
            control.handle_left_type=control.handle_right_type='AUTO'
        obj=bpy.data.objects.new(label,data)
        character.objects.link(obj)
        data.materials.append(mat)
        return obj

    def book(center, cover, label):
        x,y,z=center
        block(label,(x,y,z),(.15,.038,.20),cover)
        block('Page block',(x+.065,y-.001,z),(.028,.026,.177),white,.004)
        block('Cover inlay',(x-.012,y-.022,z+.045),(.069,.004,.007),gold,.002)

    def cap(color, style):
        orb(style + ' crown',(0,.005,1.941),(.184,.148,.064),color)
        orb(style + ' visor',(0,-.137,1.914),(.150,.094,.018),color)

    if role == 'officer':
        cap(navy,'Police cap')
        orb('Cap emblem',(0,-.137,1.951),(.025,.008,.026),gold)
        orb('Generic chest badge',(.112,-.147,1.319),(.022,.008,.028),gold)
        for side in (-1,1):
            block('Uniform shoulder tab',(side*.218,-.012,1.419),(.09,.080,.020),navy)
        block('Radio',(-.125,-.154,1.295),(.044,.039,.068),black)
        cord('Radio antenna',[(-.128,-.151,1.319),(-.139,-.151,1.386)],black,.004)
        block('Belt clasp',(0,-.150,.927),(.065,.023,.034),silver)

    elif role == 'pastor':
        book((.370,-.087,.865),navy,'Bible')
        block('Bible cross upright',(.356,-.112,.879),(.011,.004,.057),gold,.002)
        block('Bible cross arm',(.356,-.113,.890),(.039,.004,.010),gold,.002)
        block('White collar tab',(0,-.119,1.452),(.038,.016,.028),white,.003)

    elif role == 'student':
        block('School backpack',(0,.178,.937),(.33,.145,.32),navy,.045)
        for side in (-1,1):
            cord('School backpack strap',[(side*.121,-.163,.899),(side*.142,-.168,1.056),
                 (side*.137,0,1.116),(side*.118,.200,1.057)],navy,.020)
        block('Backpack pocket',(0,.256,.915),(.21,.027,.113),gold,.018)
        book((.485,-.074,.600),red,'School notebook')

    elif role == 'teacher':
        block('Teaching clipboard',(.374,-.076,.876),(.17,.036,.23),canvas)
        block('Worksheet',(.374,-.097,.875),(.145,.005,.184),white,.004)
        block('Clipboard clip',(.374,-.104,.970),(.055,.011,.024),silver,.004)
        for step in range(3):
            block('Worksheet rule',(.374,-.102,.925-step*.030),(.085,.003,.004),navy,.001)

    elif role == 'engineer':
        cap(gold,'Hard hat')
        block('Hard hat center ridge',(0,-.010,1.998),(.038,.114,.020),gold,.008)
        for side in (-1,1):
            cord('Safety vest front panel',[(side*.168,-.085,1.428),(side*.164,-.143,1.294),
                (side*.137,-.140,1.12),(side*.151,-.130,.940)],gold,.038)
            cord('Reflective vest strip',[(side*.168,-.123,1.428),(side*.164,-.181,1.294),
                (side*.137,-.178,1.12),(side*.151,-.166,.940)],safety,.010)
        orb('Rolled plans',(.371,-.072,.881),(.038,.039,.140),white)
        block('Plan roll wrap',(.371,-.064,.900),(.075,.080,.024),navy,.009)

    elif role == 'doctor':
        block('Clinic ID badge',(.124,-.161,1.321),(.056,.012,.045),navy,.005)
        cord('Stethoscope tube',[(-.086,-.099,1.486),(-.108,-.171,1.379),
             (-.072,-.176,1.271),(.028,-.173,1.257),(.087,-.156,1.357),(.080,-.094,1.480)],black,.008)
        orb('Stethoscope diaphragm',(.027,-.185,1.255),(.023,.009,.023),silver)
        block('Lab coat pocket',(-.122,-.148,1.134),(.101,.022,.087),white)

    elif role == 'programmer':
        block('Laptop case',(.361,-.113,.866),(.248,.047,.162),black)
        block('Laptop accent',(.360,-.140,.872),(.031,.004,.026),silver,.004)
        cord('Headphones', [(-.155,.018,1.773),(-.138,.037,1.896),(0,.032,1.970),
             (.138,.037,1.896),(.155,.018,1.773)],navy,.014)
        for side in (-1,1):
            orb('Padded earcup',(side*.157,.010,1.752),(.028,.039,.044),navy)

    elif role == 'farmer':
        orb('Straw hat brim',(0,.019,1.911),(.266,.215,.027),canvas)
        orb('Straw hat crown',(0,.020,1.953),(.160,.143,.094),canvas)
        orb('Hat band',(0,.020,1.941),(.164,.147,.029),red)
        block('Seed packet',(.370,-.080,.873),(.120,.025,.141),green)
        block('Seed label',(.370,-.095,.894),(.076,.004,.029),white,.004)

    elif role == 'tourist':
        cord('Camera neck strap',[(-.082,-.083,1.495),(-.099,-.152,1.327),
             (-.068,-.179,1.160),(.068,-.179,1.160),(.099,-.152,1.327),(.082,-.083,1.495)],navy,.007)
        block('Travel camera',(0,-.178,1.149),(.148,.070,.089),black)
        orb('Lens',(0,-.223,1.150),(.036,.029,.036),navy)
        orb('Lens glass',(0,-.250,1.150),(.024,.007,.025),silver)
        book((.369,-.090,.867),navy,'Folded visitor map')

    elif role == 'chef':
        orb('Chef hat base',(0,.017,1.963),(.141,.125,.065),white)
        for index in range(6):
            a=index*math.tau/6
            orb('Chef hat fold',(.088*math.cos(a),.016+.080*math.sin(a),2.026),
                 (.072,.069,.063),white)
        block('Apron front',(0,-.136,1.044),(.28,.038,.49),red,.026)
        cord('Apron neck loop',[(-.081,-.157,1.262),(-.088,-.086,1.472),
             (0,-.050,1.505),(.088,-.086,1.472),(.081,-.157,1.262)],red,.012)
        cord('Wooden spoon handle',[(.376,-.091,.842),(.365,-.080,1.014)],canvas,.011)
        orb('Spoon bowl',(.358,-.079,1.054),(.036,.016,.051),canvas)

    elif role == 'librarian':
        for x in (-.058,.058):
            cord('Round glasses',[(x+.040*math.cos(i*math.tau/16),-.147,
                1.755+.029*math.sin(i*math.tau/16)) for i in range(17)],black,.0035)
        cord('Glasses bridge',[(-.019,-.148,1.756),(0,-.154,1.768),(.019,-.148,1.756)],black,.003)
        book((.377,-.090,.863),red,'Library book')
        book((.346,-.136,.823),navy,'Second library book')

    # Shared sizing links role props to inherited character roots.
    roots=[obj for obj in character.objects if obj.type=='EMPTY' and obj.name.endswith('character root')]
    if roots:
        root=roots[0]
        for obj in character.objects:
            if obj != root and obj.parent is None:
                obj.parent=root
    script=folder/f'build_{name.lower()}_character.py'
    scene.render.resolution_x=600
    scene.render.resolution_y=760
    scene.eevee.taa_render_samples=24
    if scene.camera.data.type=='ORTHO':
        scene.camera.data.ortho_scale *= 1.055
    scene.render.filepath=f'//{name}_Preview.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'{name}.blend'))
    bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    names=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(CAST)
    for name in names:
        folder=LIBRARY/name
        folder.mkdir(exist_ok=True)
        builder=folder/f'build_{name.lower()}_character.py'
        source=Path(__file__).resolve()
        builder.write_text(
            "from pathlib import Path\nimport runpy\n"
            "library = Path(__file__).resolve().parents[1]\n"
            "build = runpy.run_path(str(library / 'build_professions_cast.py'))\n"
            f"build['make_scene']({name!r})\n",
            encoding='utf-8',
        )
        print(f'BUILD {name}',flush=True)
        subprocess.run([bpy.app.binary_path,'-b','--python-exit-code','1','--python',str(builder)],check=True)

