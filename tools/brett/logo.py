# Randabdunklung wie beim ersten Logo, dann alle Größen: logo.py <Aufnahme.png> <Zielordner>
import sys,numpy as np
from PIL import Image
a=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32);S=a.shape[0];y,x=np.mgrid[0:S,0:S]/S;r=np.hypot(x-.5,y-.47);a*=(1.04-.34*np.clip((r-.33)/.42,0,1)**1.3)[...,None];i=Image.fromarray(a.clip(0,255).astype(np.uint8))
for n in(512,192,180):i.resize((n,n),Image.LANCZOS).save(f'{sys.argv[2]}/{n}.png')
i.crop([round(S*k) for k in(.10,.07,.96,.93)]).resize((64,64),Image.LANCZOS).save(sys.argv[2]+'/reiter.png')
