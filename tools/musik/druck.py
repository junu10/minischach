# Woraus besteht der Bass direkt nach dem Kick und zwischen den Kicks?
import sys,importlib;from studio import *
s,T,O=importlib.import_module(sys.argv[1]).bau()
def f(x,g=160):
    b=lp(x.mean(1),g);q=np.array([[np.sqrt((b[int((k+u)*SR):int((k+w)*SR)]**2).mean()) for u,w in((.005,.05),(.05,.10),(.12,.20),(.20,.30),(.30,.43))] for k,_ in s.kicks if 40*4*s.bt<k<48*4*s.bt]);return 20*np.log10(np.median(q,0)+1e-9)
for k in('trommeln','bass','acid','schlag','tuut'):
    x,l=T[k];y=pegel(s.rund(x),-14+l);print('%-9s'%k,' '.join('%6.1f'%v for v in f(y)),'  bis 350 Hz:',' '.join('%6.1f'%v for v in f(y,350)))
y,X=endmischung(s,T,**O);print('%-9s'%'ganz',' '.join('%6.1f'%v for v in f(y)),'  bis 350 Hz:',' '.join('%6.1f'%v for v in f(y,350)))
m=sum(pegel(s.rund(x),-14+l) for x,l in T.values());print('%-9s'%'roh',' '.join('%6.1f'%v for v in f(m)),'  bis 350 Hz:',' '.join('%6.1f'%v for v in f(m,350)),'Crest roh %.1f'%(20*np.log10(np.abs(m).max()/np.sqrt((m**2).mean()))))
