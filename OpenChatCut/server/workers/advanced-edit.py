"""Local media processing worker. Inputs are validated by the server; never uses a shell."""
import json, sys, math, subprocess, tempfile
from pathlib import Path

def run(args):
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y', '-threads','2', '-filter_threads','1', '-filter_complex_threads','1', *args], check=True)

def probe(src):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',src]))

def curve_time(knots, position, span):
    total = 0.
    for (a,r),(b,q) in zip(knots,knots[1:]):
        width = (b-a)*span
        x = min(max((position-a)*span,0),width)
        slope = (q-r)/width
        total += x/r if abs(slope)<1e-9 else math.log1p(slope*x/r)/slope
    return total

def speed(src,out,p):
    fps, start, span = p['fps'],p['start']/p['fps'],p['frames']/p['fps']
    knots = [(k['position'],k['rate']) for k in p['knots']]
    duration = curve_time(knots,1,span)
    frames = max(1,round(duration*fps))
    if duration>180: raise ValueError('Rendered curve exceeds 180 seconds; use a shorter clip or faster rates.')
    # Invert integral by using the source timestamp in the exact analytic expression.
    expr = str(duration)
    for (a,r),(b,q) in reversed(list(zip(knots,knots[1:]))):
        slope = (q-r)/((b-a)*span)
        x = f'(PTS*TB-{a*span:.12f})'
        part = f'{x}/{r}' if abs(slope)<1e-9 else f'log(1+({slope})*{x}/{r})/({slope})'
        expr = f'if(lt(PTS*TB,{b*span:.12f}),{curve_time(knots,a,span):.12f}+{part},{expr})'
    # High-resolution filter time base avoids quantizing the continuous timestamps.
    vf = f"[0:v]trim=start={start}:duration={span},setpts=PTS-STARTPTS,settb=AVTB,setpts='{expr}/TB',fps={fps},tpad=stop_mode=clone:stop_duration=1,trim=end_frame={frames},pad=ceil(iw/2)*2:ceil(ih/2)*2[v]"
    streams = probe(src)['streams']
    audio = any(s['codec_type']=='audio' for s in streams)
    args = ['-i',src]
    if audio:
        # Video has a continuous curve; pitch-preserving audio uses short time
        # intervals with the same integrated output duration.
        n = min(240,max(1,math.ceil(span/.25)))
        cuts = sorted(set([i/n for i in range(n+1)]+[a for a,_ in knots]))
        filters = [vf]
        for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
            rate = (b-a)*span/(curve_time(knots,b,span)-curve_time(knots,a,span))
            factors = []
            while rate>2: factors.append(2); rate/=2
            while rate<.5: factors.append(.5); rate*=2
            factors.append(rate)
            tempo = ','.join(f'atempo={r:.12f}' for r in factors)
            seconds=curve_time(knots,b,span)-curve_time(knots,a,span)
            filters.append(f'[0:a]atrim=start={start+a*span}:end={start+b*span},asetpts=PTS-STARTPTS,{tempo},apad,atrim=duration={seconds}[a{i}]')
        filters.append(''.join(f'[a{i}]' for i in range(len(cuts)-1))+f'concat=n={len(cuts)-1}:v=0:a=1,apad,atrim=duration={frames/fps}[a]')
        args += ['-filter_complex',';'.join(filters),'-map','[v]','-map','[a]','-c:a','aac']
    else:
        args += ['-filter_complex',vf,'-map','[v]','-an']
    run([*args,'-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','-t',str(frames/fps),out])
    rendered=next(s for s in probe(out)['streams'] if s['codec_type']=='video')
    if int(rendered.get('nb_frames',0))!=frames: raise ValueError('Source was too short to render the requested curve.')
    return {'durationInFrames':frames}

def background(src,out,p):
    from PIL import Image
    from rembg import new_session, remove
    if p['kind']=='image':
        session = new_session('u2netp')
        with Image.open(src) as image:
            remove(image.convert('RGB'),session=session).save(out)
    else:
        info=probe(src)
        duration=float(info['format']['duration'])
        fps=p['fps']
        if duration*fps>300: raise ValueError('Background removal supports uploaded sources up to 300 frames; trim/export a shorter source first.')
        session = new_session('u2netp')
        with tempfile.TemporaryDirectory() as d:
            directory=Path(d)
            run(['-i',src,'-an','-vf',f'fps={fps}','-frames:v','300',str(directory/'in-%05d.png')])
            for i,path in enumerate(sorted(directory.glob('in-*.png')),1):
                with Image.open(path) as image:
                    remove(image.convert('RGB'),session=session).save(directory/f'out-{i:05d}.png')
            run(['-framerate',str(fps),'-i',str(directory/'out-%05d.png'),'-an','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-auto-alt-ref','0','-crf','22','-b:v','0',out])
    return {}

def track(src,p):
    import numpy as np
    from PIL import Image
    # Downsample for CPU tracking. Search a bounded neighborhood using normalized
    # cross-correlation; retain the initial template and stop when confidence drops.
    with tempfile.TemporaryDirectory() as d:
        directory=Path(d)
        fps=p['fps']; stride=p['stride']
        run(['-ss',str(p['start']/fps),'-i',src,'-an','-t',str(p['frames']/fps),'-vf',f"fps={fps/stride},scale='min(480,iw)':-2",'-frames:v','301',str(directory/'frame-%05d.png')])
        paths=sorted(directory.glob('frame-*.png'))
        if not paths: raise ValueError('No frames extracted')
        def load(path):
            with Image.open(path) as im: return np.asarray(im.convert('L'),dtype=np.float32)
        first=load(paths[0]); h,w=first.shape
        region=p['region']; x,y=round(region['x']*w),round(region['y']*h)
        tw,th=min(w-x,round(region['width']*w)),min(h-y,round(region['height']*h))
        if min(tw,th)<5: raise ValueError('Tracking region is too small')
        template=first[y:y+th,x:x+tw].copy()
        template-=template.mean(); norm=np.linalg.norm(template)
        if norm<1: raise ValueError('Choose a textured tracking region')
        points=[{'frame':0,'x':(x+tw/2)/w,'y':(y+th/2)/h,'confidence':1}]
        for i,path in enumerate(paths[1:],1):
            image=load(path)
            radius=max(12,min(100,max(tw,th)*2))
            x0,y0=max(0,x-radius),max(0,y-radius)
            x1,y1=min(w,x+tw+radius),min(h,y+th+radius)
            search=image[y0:y1,x0:x1]
            shape=(search.shape[0]+th-1,search.shape[1]+tw-1)
            corr=np.fft.irfft2(np.fft.rfft2(search,s=shape,axes=(0,1))*np.fft.rfft2(template[::-1,::-1],s=shape,axes=(0,1)),s=shape,axes=(0,1))[th-1:search.shape[0],tw-1:search.shape[1]]
            def windows(a):
                sat=np.pad(a,((1,0),(1,0))).cumsum(0).cumsum(1)
                return sat[th:,tw:]-sat[:-th,tw:]-sat[th:,:-tw]+sat[:-th,:-tw]
            sums=windows(search.astype(np.float64))
            var=windows(search.astype(np.float64)**2)-sums*sums/(tw*th)
            scores=corr/(norm*np.sqrt(np.maximum(var,1e-6)))
            iy,ix=np.unravel_index(np.argmax(scores),scores.shape); confidence=float(np.clip(scores[iy,ix],-1,1))
            if confidence<p['confidence']: break
            x,y=x0+int(ix),y0+int(iy)
            points.append({'frame':min(p['frames']-1,i*stride),'x':(x+tw/2)/w,'y':(y+th/2)/h,'confidence':confidence})
        return {'points':points,'width':w,'height':h,'complete':len(points)==len(paths)}

if __name__=='__main__':
    mode,src,out,raw=sys.argv[1:]
    p=json.loads(raw)
    result={'speed':lambda:speed(src,out,p),'background':lambda:background(src,out,p),'track':lambda:track(src,p)}[mode]()
    print(json.dumps(result))
