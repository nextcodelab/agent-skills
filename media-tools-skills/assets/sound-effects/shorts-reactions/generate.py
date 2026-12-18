"""Generate original standalone reaction and motion cues using the Python standard library."""
from pathlib import Path
import math,random,wave,struct,json
ROOT=Path(__file__).resolve().parent
SR=48000
DURATIONS={'air-swipe-short':.26,'air-swipe-long':.65,'reverse-rise':.48,'bass-drop':.54,'dry-tap':.11,'double-tap':.34,'elastic-pop':.26,'comic-fall':.30,'impact-attack':.27,'muted-thud':.35,'digital-tick':.12,'bright-chime':.55}
def synth(name,d):
 rng=random.Random(71); lp=0; data=bytearray()
 for i in range(round(d*SR)):
  t=i/SR;u=t/d;noise=rng.uniform(-1,1);lp=.84*lp+.16*noise;high=noise-lp
  env=min(1,t/.006,(d-t)/.025)
  if name.startswith('air-swipe'):
   e=math.sin(math.pi*u)**1.6;v=(high*.55+lp*.7)*e
  elif name=='reverse-rise':
   v=(high*.4+lp*.8)*u**2*min(1,(d-t)/.025)
  elif name=='bass-drop':
   v=math.sin(2*math.pi*(100*t-65*t*t/d))*math.exp(-t*8)
  elif name=='dry-tap':
   v=(high*.6+.35*math.sin(2*math.pi*1400*t))*math.exp(-t*45)
  elif name=='double-tap':
   v=0
   for onset in (0,.19):
    q=t-onset
    if q>=0:v+=(high*.5+.3*math.sin(2*math.pi*1300*q))*math.exp(-q*44)*min(1,q/.002)
  elif name=='elastic-pop':
   v=math.sin(2*math.pi*(420*t-390*t*t/d))*math.exp(-t*10)
  elif name=='comic-fall':
   v=math.sin(2*math.pi*(850*t-720*t*t/(2*d)))*math.exp(-t*9)
  elif name=='impact-attack':
   v=(.65*math.sin(2*math.pi*(110*t-55*t*t/d))+.4*high)*math.exp(-t*19)
  elif name=='muted-thud':
   v=math.sin(2*math.pi*72*t)*math.exp(-t*15)+lp*.3*math.exp(-t*22)
  elif name=='digital-tick':
   v=(math.sin(2*math.pi*1800*t)+.35*math.sin(2*math.pi*2650*t))*math.exp(-t*48)
  else:
   v=sum(math.sin(2*math.pi*f*t)*math.exp(-t*4) for f in (880,1320,1760))/3
  v=max(-1,min(1,v*max(0,env)*.72))
  sample=round(v*32767);data.extend(struct.pack('<hh',sample,sample))
 return data
def main():
 for name,d in DURATIONS.items():
  with wave.open(str(ROOT/(name+'.wav')),'wb') as f:
   f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes(synth(name,d))
 print('Generated',len(DURATIONS),'original cues')
if __name__=='__main__':main()
