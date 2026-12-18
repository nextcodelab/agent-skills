"""Generate original transparent SVG and PNG stickers. Requires Pillow."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import math,json,html
ROOT=Path(__file__).resolve().parent.parent
FONT=ROOT.parent/'fonts'/'barlowcondensed'/'BarlowCondensed-Black.ttf'
S=2;W=512;H=320
WHITE='#ffffff';DARK='#161820';YELLOW='#ffe135';RED='#ff3652';GREEN='#35ed82';CYAN='#31dcff'
items=[]
class Sticker:
 def __init__(self):self.im=Image.new('RGBA',(W*S,H*S));self.d=ImageDraw.Draw(self.im);self.svg=[]
 def poly(self,pts,fill,stroke=None,width=5):
  self.d.polygon([(x*S,y*S) for x,y in pts],fill=fill)
  if stroke:self.d.line([(x*S,y*S) for x,y in pts+[pts[0]]],fill=stroke,width=width*S,joint='curve')
  self.svg.append('<polygon points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="{fill}" stroke="{stroke or "none"}" stroke-width="{width}" stroke-linejoin="round"/>')
 def line(self,pts,color,width):
  self.d.line([(x*S,y*S) for x,y in pts],fill=color,width=width*S,joint='curve')
  self.svg.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>')
 def circle(self,x,y,r,fill,stroke=None,width=5):
  self.d.ellipse(((x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S),fill=fill,outline=stroke,width=width*S)
  self.svg.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke or "none"}" stroke-width="{width}"/>')
 def text(self,x,y,text,size,color=WHITE):
  font=ImageFont.truetype(str(FONT),size*S)
  self.d.text((x*S,y*S),text,font=font,anchor='mm',fill=color,stroke_width=3*S,stroke_fill=DARK)
  self.svg.append(f'<text x="{x}" y="{y}" text-anchor="middle" dominant-baseline="central" font-family="Barlow Condensed,Arial,sans-serif" font-weight="900" font-size="{size}" fill="{color}" stroke="{DARK}" stroke-width="6" paint-order="stroke">{html.escape(text)}</text>')
 def save(self,name,tags):
  sv=ROOT/'svg'/'shorts-motion';pn=ROOT/'png'/'shorts-motion';sv.mkdir(parents=True,exist_ok=True);pn.mkdir(parents=True,exist_ok=True)
  (sv/(name+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">' + ''.join(self.svg)+'</svg>\n',encoding='utf-8')
  self.im.resize((W,H),Image.Resampling.LANCZOS).save(pn/(name+'.png'))
  items.append(dict(id='shorts-'+name,svg='svg/shorts-motion/'+name+'.svg',png='png/shorts-motion/'+name+'.png',tags=tags,source='Original local vector and Pillow rendering',license='Original local creation'))
def build():
 for direction in ('right','left'):
  s=Sticker();pts=[(66,130),(305,130),(305,73),(448,160),(305,247),(305,190),(66,190)]
  if direction=='left':pts=[(W-x,y) for x,y in pts]
  s.poly(pts,YELLOW,DARK,9);s.save('arrow-'+direction,['point','direction'])
 s=Sticker();s.circle(232,139,78,'#202530',CYAN,10);s.line([(286,196),(364,266)],DARK,25);s.line([(286,196),(364,266)],CYAN,14)
 s.line([(198,139),(266,139)],WHITE,10);s.line([(232,105),(232,173)],WHITE,10);s.save('zoom-in',['zoom','motion'])
 s=Sticker();s.circle(256,160,96,'#241b20',RED,10);s.line([(216,120),(296,200)],RED,18);s.line([(296,120),(216,200)],RED,18);s.save('miss-cross',['miss','red','attempt'])
 s=Sticker();s.circle(256,160,96,'#142820',GREEN,10);s.line([(205,158),(243,196),(310,120)],GREEN,19);s.save('success-check',['success','green','attempt'])
 s=Sticker();pts=[]
 for i in range(24):
  a=math.pi*i/12;r=124 if i%2==0 else 74;pts.append((256+math.cos(a)*r*1.35,160+math.sin(a)*r))
 s.poly(pts,YELLOW,DARK,8);s.text(256,158,'!',98,RED);s.save('impact-burst',['impact','surprise'])
 s=Sticker()
 for i in range(7):
  a=math.pi*(.12+i*.125);x=256+math.cos(a)*85;y=210-math.sin(a)*85
  s.line([(x,y),(256+math.cos(a)*145,210-math.sin(a)*145)],YELLOW if i%2 else RED,12)
 s.save('shock-rays',['surprise','reaction'])
 s=Sticker();s.circle(256,160,91,'#212733',WHITE,8);s.line([(218,118),(218,202),(298,160),(218,118)],CYAN,13);s.save('replay',['replay','play'])
 s=Sticker()
 for y,x in [(105,60),(160,110),(215,45)]:s.line([(x,y),(405,y)],CYAN,12)
 s.save('speed-lines',['motion','speed'])
 for n in (1,2,3):
  s=Sticker();s.poly([(70,100),(430,100),(400,220),(40,220)],'#202530',YELLOW,8);s.text(253,158,'TRY '+str(n),66,YELLOW);s.save('try-'+str(n),['attempt','count','label'])
 for name,color,label in [('question',CYAN,'WHY?'),('surprise',RED,'WHAT?')]:
  s=Sticker();s.poly([(64,98),(446,98),(421,222),(40,222)],DARK,color,8);s.text(256,157,label,65,color);s.save(name,['reaction','question','label'])
 (ROOT/'shorts-motion'/'catalog.json').write_text(json.dumps({'pack':'shorts-motion','items':items},indent=2)+'\n',encoding='utf-8')
 print('Generated',len(items),'stickers')
if __name__=='__main__':build()
