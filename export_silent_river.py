import subprocess, pathlib, os
from PIL import Image,ImageDraw,ImageFont
root=pathlib.Path.cwd()
out=root/'output'/'Silent_River_Clips'
out.mkdir(parents=True,exist_ok=True)
src=r'C:\Users\Robel\Videos\Studios\Assets\80a03ea5-a16d-4991-8202-b6c5c01c4dad.mp4'
ranges=[(1177,1232),(347,411),(2260,2284),(1093,1107),(3060,3174),(226,258),(2319,2351),(1631,1699),(812,835),(2677,2803)]
hooks=[("WHAT WAS IN","SILKY’S YOGURT?"),("SECRET FEELINGS","FOR RON?"),("ONE SWIPE.","WRONG STREAM."),("A CHILDHOOD","CONFESSION"),("WHY DIDN’T KAYSAN","JOIN CORE?"),("WOULD YOU LET","LACY BABYSIT?"),("ALL OF ONE PIECE","ON ONE FLIGHT?"),("WOULD YOU DATE","HIS SISTER?"),("DID THE 7-DAY","STUNT WORK?"),("WOULD YOU TAKE","A BULLET FOR CORE?")]
font=r'C:\Windows\Fonts\arialbd.ttf'
for i,((a,b),(l1,l2)) in enumerate(zip(ranges,hooks),1):
 dest=out/f'Clip_{i:02}.mp4'
 if dest.exists() and dest.stat().st_size>10000: continue
 bg=Image.new('RGB',(1080,1920),'#10141f')
 d=ImageDraw.Draw(bg)
 for txt,y,size,color in [(l1,360,90,'#f7f8fc'),(l2,470,100,'#ffdd43'),(f'LIE DETECTOR    /    {i:02}',1460,44,'#f7f8fc')]:
  f=ImageFont.truetype(font,size)
  while d.textlength(txt,font=f)>970:
   size-=2;f=ImageFont.truetype(font,size)
  d.text((540,y),txt,font=f,fill=color,anchor='mm')
 tmp=out/f'.layout_{i:02}.png'
 bg.save(tmp)
 partial=out/f'.Clip_{i:02}.partial.mp4'
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-loop','1','-framerate','30','-i',str(tmp),'-ss',str(a),'-i',src,'-filter_complex_threads','2','-filter_complex','[1:v]scale=1080:608:flags=lanczos,setsar=1,fps=30[v];[0:v][v]overlay=0:656:shortest=1,format=yuv420p[o]','-map','[o]','-map','1:a:0','-t',str(b-a),'-c:v','libx264','-preset','ultrafast','-crf','28','-threads','4','-c:a','aac','-b:a','128k','-movflags','+faststart',str(partial)]
 print('Encoding',i,flush=True)
 subprocess.run(cmd,check=True)
 os.replace(partial,dest)
 tmp.unlink()
 print('Completed',dest, dest.stat().st_size,flush=True)
