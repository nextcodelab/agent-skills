from pathlib import Path
from urllib.request import urlopen,Request
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
import json,hashlib,time
root=Path(__file__).resolve().parent
families={
 'anton':['Anton-Regular.ttf'],
 'bangers':['Bangers-Regular.ttf'],
 'bebasneue':['BebasNeue-Regular.ttf'],
 'barlowcondensed':['BarlowCondensed-ExtraBold.ttf','BarlowCondensed-ExtraBoldItalic.ttf','BarlowCondensed-Black.ttf'],
 'oswald':['Oswald[wght].ttf'],
 'robotocondensed':['RobotoCondensed[wght].ttf','RobotoCondensed-Italic[wght].ttf'],
 'poppins':['Poppins-ExtraBold.ttf','Poppins-BoldItalic.ttf'],
 'montserrat':['Montserrat[wght].ttf','Montserrat-Italic[wght].ttf'],
 'archivoblack':['ArchivoBlack-Regular.ttf'],
 'teko':['Teko[wght].ttf'],
 'leaguespartan':['LeagueSpartan[wght].ttf'],
 'lilitaone':['LilitaOne-Regular.ttf'],
 'righteous':['Righteous-Regular.ttf'],
 'barlow':['Barlow-Black.ttf','Barlow-BlackItalic.ttf'],
}
base='https://raw.githubusercontent.com/google/fonts/main/ofl/'
def fetch(url):
 for attempt in range(3):
  try:
   with urlopen(Request(url,headers={'User-Agent':'Local-Media-Toolkit'}),timeout=35) as r:return r.read()
  except Exception:
   if attempt==2:raise
   time.sleep(1+attempt)
def family(pair):
 name,files=pair; dest=root/name;dest.mkdir(exist_ok=True)
 licurl=base+name+'/OFL.txt'
 lic=fetch(licurl)
 if b'SIL OPEN FONT LICENSE' not in lic.upper():raise ValueError(name+' unexpected license')
 (dest/'OFL.txt').write_bytes(lic)
 items=[]
 for file in files:
  url=base+name+'/'+quote(file,safe='')
  data=fetch(url)
  if data[:4] not in (b'\x00\x01\x00\x00',b'OTTO',b'ttcf'):raise ValueError(name+' invalid font')
  (dest/file).write_bytes(data)
  items.append({'file':name+'/'+file,'source':url,'sha256':hashlib.sha256(data).hexdigest(),'license':'SIL OFL 1.1','license_file':name+'/OFL.txt'})
 return items
items=[]
with ThreadPoolExecutor(max_workers=5) as ex:
 for group in ex.map(family,families.items()):items.extend(group)
(root/'catalog.json').write_text(json.dumps({'version':1,'source':'Google Fonts official repository','items':items},indent=2)+'\n',encoding='utf-8')
print('Downloaded',len(items),'fonts in',len(families),'families')
