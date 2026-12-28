# Aufnahmen aus aufnahme.mjs für die Seite packen: webp.py <Ordner mit png> <Ziel>
import sys,glob,os
from PIL import Image
for f in sorted(glob.glob(sys.argv[1]+'/*.png')):
    z=f'{sys.argv[2]}/{os.path.basename(f)[:-4]}.webp';i=Image.open(f).convert('RGB');i.save(z,quality=84,method=6);print(z,i.size,os.path.getsize(z)//1024,'KB')
