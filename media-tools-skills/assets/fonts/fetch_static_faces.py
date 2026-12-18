"""Fetch static Google Fonts faces for renderers with limited variable-font support."""
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.parse import urlencode
import re,json,hashlib
root=Path(__file__).resolve().parent
faces=[
 ('oswald','Oswald','0,700','Oswald-Bold.ttf'),
 ('robotocondensed','Roboto Condensed','0,800','RobotoCondensed-ExtraBold.ttf'),
 ('robotocondensed','Roboto Condensed','1,800','RobotoCondensed-ExtraBoldItalic.ttf'),
 ('montserrat','Montserrat','0,800','Montserrat-ExtraBold.ttf'),
 ('montserrat','Montserrat','1,800','Montserrat-ExtraBoldItalic.ttf'),
 ('teko','Teko','0,700','Teko-Bold.ttf'),
 ('leaguespartan','League Spartan','0,800','LeagueSpartan-ExtraBold.ttf'),
]
def get(url):
 with urlopen(Request(url,headers={'User-Agent':'curl/8.0'}),timeout=30) as r:return r.read()
def main():
 catalog=json.loads((root/'catalog.json').read_text());known={x['file'] for x in catalog['items']}
 for folder,family,axis,name in faces:
  cssurl='https://fonts.googleapis.com/css2?'+urlencode({'family':family+':ital,wght@'+axis})
  css=get(cssurl).decode();match=re.search(r'url\((https://[^)]+)\)\s*format\([\'"]truetype',css)
  if not match:raise RuntimeError('No TTF in '+cssurl)
  url=match.group(1);data=get(url)
  if data[:4] not in (b'\x00\x01\x00\x00',b'OTTO'):raise RuntimeError('Invalid font '+name)
  (root/folder/name).write_bytes(data);rel=folder+'/'+name
  if rel not in known:catalog['items'].append({'file':rel,'source':url,'stylesheet':cssurl,'sha256':hashlib.sha256(data).hexdigest(),'license':'SIL OFL 1.1','license_file':folder+'/OFL.txt','static':True})
 (root/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n')
 print('Downloaded',len(faces),'static faces')
if __name__=='__main__':main()
