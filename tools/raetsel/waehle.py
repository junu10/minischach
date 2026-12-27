# Wählt aus den gefundenen Stellungen die schönsten aus und schreibt 3d/raetsel.js. waehle.py <Dateien …>
import json,sys,os
D={'2':[],'3':[],'4':[]};da=set()
for p in sys.argv[1:]:
    for k,L in json.load(open(p)).items():
        for x in L:
            if x['t'] not in da:da.add(x['t']);D[k].append(x)
def aehnlich(a,b):return sum(x!=y for x,y in zip(a,b))<7
Z={'2':30,'3':45,'4':25};aus=[]
for k in '234':
    L=[]
    for x in sorted(D[k],key=lambda x:-x['note']):
        if len(L)>=Z[k]:break
        if any(aehnlich(x['t'],y['t']) for y in L):continue
        L.append(x)
    L.sort(key=lambda x:(x['opfer'],x['n']));print(k,'gefunden',len(D[k]),'genommen',len(L));aus.append([k+x['t'] for x in L])
# immer schwerer: erst nur 2 Züge, dann gemischt, zum Schluss 4
R=aus[0][:12];a,b,c=aus[0][12:],aus[1],aus[2]
while a or b or c:
    if b:R.append(b.pop(0))
    if a and len(R)%3==0:R.append(a.pop(0))
    if b:R.append(b.pop(0))
    if c and len(R)>40:R.append(c.pop(0))
    if not b and a:R.append(a.pop(0))
open(os.path.join(os.path.dirname(__file__),'../../3d/raetsel.js'),'w').write('// Rätsel: Zahl der Züge, dann das Brett von oben links nach unten rechts. Weiß zieht. Gesucht mit tools/raetsel\nexport const RAETSEL='+json.dumps(R,separators=(',',':')).replace(',',',\n')+';\n');print(len(R))
