# Fertige Bilder für die Startseite: fuers_web.py <w.exr> <b.exr> <leer.exr> <Zielordner> [Breite] [_q fürs Querformat] [hochrechnen mal]
import sys,os,json,numpy as np,cv2
from PIL import Image
import zeichne as z
W,BL,LE,ZIEL=sys.argv[1:5];BR=int(sys.argv[5]) if len(sys.argv)>5 else 1200;NACH=sys.argv[6] if len(sys.argv)>6 else '';HOF={'hx':.66,'hy':.262,'hs':.4986} if NACH else {};os.makedirs(ZIEL,exist_ok=True);MAL=float(sys.argv[7]) if len(sys.argv)>7 else 1.;LEER=z.Bild(LE,MAL);rng=np.random.default_rng(3)
for art,p in(('w',W),('b',BL)):
    B=z.Bild(p,MAL);o={'bel':1.06,**HOF}
    for name,i in((art,z.fertig(B,art,o)),(art+'_draht',z.draht(B,LEER,art,o))):
        i=cv2.resize(i.astype(np.float32),(BR,round(i.shape[0]*BR/i.shape[1])),interpolation=cv2.INTER_AREA if BR<=i.shape[1] else cv2.INTER_CUBIC);i=i+(rng.random(i.shape[:2])[...,None]-.5+rng.random(i.shape[:2])[...,None]-.5)*1.1/255   # etwas Rauschen gegen Streifen in den Verläufen
        q=f'{ZIEL}/{name}{NACH}.webp';Image.fromarray((np.clip(i,0,1)*255+.5).astype(np.uint8)).save(q,quality=80,method=6);print(q,i.shape[:2],os.path.getsize(q))
