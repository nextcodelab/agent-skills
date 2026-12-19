"""Synthetic integration checks; run with Python, numpy, Pillow, ffmpeg and ffprobe."""
import json, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw
import sys
worker=Path(__file__).with_name('advanced-edit.py')
def ffmpeg(*args):
    subprocess.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)
def execute(mode,src,out,params):
    return json.loads(subprocess.check_output([sys.executable,str(worker),mode,str(src),str(out),json.dumps(params)]))
with tempfile.TemporaryDirectory() as temp:
    d=Path(temp); src=d/'original.mp4'; out=d/'speed.mp4'
    ffmpeg('-f','lavfi','-i','testsrc2=size=160x120:rate=30:duration=3','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-c:a','aac','-shortest',src)
    result=execute('speed',src,out,dict(fps=30,start=0,frames=90,knots=[dict(position=0,rate=1),dict(position=.5,rate=2),dict(position=1,rate=1)]))
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(out)]))['streams']
    assert result['durationInFrames']==62 and int(streams[0]['nb_frames'])==62
    assert abs(float(streams[1]['duration'])-62/30)<.05
    for i in range(30):
        im=Image.new('RGB',(160,120),'black');draw=ImageDraw.Draw(im);x=20+i*2
        draw.rectangle((x,30,x+19,49),fill='white');draw.rectangle((x+3,33,x+8,43),fill='gray');draw.rectangle((x+12,41,x+16,46),fill='black');im.save(d/f'move-{i:03}.png')
    move=d/'move.mp4'
    ffmpeg('-framerate','10','-i',d/'move-%03d.png','-c:v','libx264','-pix_fmt','yuv420p',move)
    result=execute('track',move,'',dict(fps=10,start=0,frames=30,stride=1,region=dict(x=.125,y=.25,width=.125,height=1/6),confidence=.6))
    assert result['complete'] and len(result['points'])==30
    assert abs(result['points'][-1]['x']-result['points'][0]['x']-58/160)<.02
    # Verify the alpha codec preserves actual per-pixel transparency.
    alpha=d/'alpha.png';Image.new('RGBA',(64,64),(255,0,0,0)).save(alpha)
    vid=d/'alpha.webm';decoded=d/'decoded.png'
    ffmpeg('-loop','1','-i',alpha,'-t','0.2','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-auto-alt-ref','0',vid)
    ffmpeg('-c:v','libvpx-vp9','-i',vid,'-frames:v','1',decoded)
    assert Image.open(decoded).convert('RGBA').getpixel((0,0))[3]==0
print('Continuous speed, audio duration, motion tracking, and VP9 alpha codec checks passed.')
